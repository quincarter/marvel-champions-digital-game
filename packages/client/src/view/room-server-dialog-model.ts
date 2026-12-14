/**
 * The Room server dialog's state rules (issue #1395), kept out of the scene: what is chosen, the typed text, and the
 * check of that text. A check result is cleared when the text changes, Save waits for a passing check of the exact
 * current text, and a refused save asks to leave the room first. Every function returns a new state (the same object
 * when nothing changed).
 */
import { t } from "../i18n/translate.js";
import type { RoomServerAsks, RoomServerCheck } from "../live/room-server.js";
import type { RoomEntryFailure } from "../platform/room-server.js";
import { roomServerNotesOf, type CheckedRoomServer } from "./room-server-notes.js";
import type { RoomServerNote } from "../views/online/mc-room-server-dialog/mc-room-server-dialog.types.js";

export type RoomServerMode = "official" | "custom";

export interface RoomServerDialogState {
  readonly mode: RoomServerMode;
  /** The address as typed (the field is put back to it, never to a draft). */
  readonly value: string;
  readonly checked: CheckedRoomServer | null;
  /** Names a check in flight, so an answer to an older text is dropped. */
  readonly checkId: number;
  readonly leaveFirst: boolean;
  /** The password as typed, for a server that wants one. */
  readonly password: string;
  /** The password is with the server, or why it was not taken. */
  readonly entry: "asking" | RoomEntryFailure | null;
}

/** The dialog as it opens: on the saved server ("" is the official one). */
export function openRoomServerDialog(saved: string): RoomServerDialogState {
  return {
    mode: saved === "" ? "official" : "custom",
    value: saved,
    checked: null,
    checkId: 0,
    leaveFirst: false,
    password: "",
    entry: null,
  };
}

/**
 * The dialog as it opens on the way into a room (#1456): on Custom, with the address the link named (`address`) or, when
 * the code was not found, the saved one to correct.
 */
export function openRoomServerJoin(saved: string, address?: string): RoomServerDialogState {
  return { ...openRoomServerDialog(saved), mode: "custom", value: address ?? saved };
}

/** Custom is picked: show its field. Official is not a state to rest in, see `officialSaveOf`. */
export function chooseRoomServerMode(state: RoomServerDialogState, mode: RoomServerMode): RoomServerDialogState {
  if (mode === state.mode) return state;
  return { ...state, mode, leaveFirst: false };
}

/** The text changed: a check of any other text is dropped, and Save waits for a new one. */
export function typeRoomServerText(state: RoomServerDialogState, text: string): RoomServerDialogState {
  const next = { ...state, value: text };
  if (state.checked && state.checked.text !== text.trim())
    return { ...next, checked: null, checkId: state.checkId + 1, password: "", entry: null };
  return next;
}

/** Whether Check can run now: Custom, with text, and no check already running. */
export function canCheckRoomServer(state: RoomServerDialogState): boolean {
  return state.mode === "custom" && state.value.trim() !== "" && state.checked?.result !== null;
}

/** Starts a check of the typed text, or null when none can run. */
export function startRoomServerCheck(
  state: RoomServerDialogState,
): { readonly state: RoomServerDialogState; readonly text: string; readonly id: number } | null {
  if (!canCheckRoomServer(state)) return null;
  const text = state.value.trim();
  const id = state.checkId + 1;
  return {
    state: { ...state, checkId: id, leaveFirst: false, entry: null, checked: { text, result: null } },
    text,
    id,
  };
}

/** A check answered: kept only when it is still the one asked for. */
export function answerRoomServerCheck(
  state: RoomServerDialogState,
  id: number,
  result: RoomServerCheck,
): RoomServerDialogState {
  if (id !== state.checkId || !state.checked) return state;
  return { ...state, checked: { text: state.checked.text, result } };
}

/** Whether the typed text passed its check. */
export function roomServerCheckPassed(state: RoomServerDialogState): boolean {
  const checked = state.checked;
  return !!checked?.result?.ok && checked.text === state.value.trim();
}

/** Whether the checked server still wants its password from the player. */
export function roomServerWantsPassword(state: RoomServerDialogState): boolean {
  const result = state.checked?.result;
  return state.mode === "custom" && roomServerCheckPassed(state) && !!result?.ok && result.info.password === "needed";
}

/** What the checked server asks of the player besides its password, while it wants one. */
function roomServerAsksOf(state: RoomServerDialogState): RoomServerAsks | null {
  const result = state.checked?.result;
  return (roomServerWantsPassword(state) && result?.ok && result.info.asks) || null;
}

/** The server asks for a recovery code or an account this device doesn't have. */
export function roomServerLacks(state: RoomServerDialogState): RoomServerAsks["join"] | null {
  const asks = roomServerAsksOf(state);
  return asks?.with === null ? asks.join : null;
}

export function typeRoomServerPassword(state: RoomServerDialogState, password: string): RoomServerDialogState {
  // What was said about the last one stops applying; one on its way to the server is not changed under it.
  return state.entry === "asking" ? state : { ...state, password, entry: null };
}

/** Sends the typed password, or null when there is none to send. */
export function startRoomServerEntry(state: RoomServerDialogState): {
  readonly state: RoomServerDialogState;
  readonly url: string;
  /** The server's id, when it asks who the player is. */
  readonly server: string | undefined;
  readonly id: number;
} | null {
  const result = state.checked?.result;
  if (!roomServerWantsPassword(state) || !result?.ok || state.password.trim() === "" || state.entry === "asking")
    return null;
  if (roomServerLacks(state)) return null;
  const id = state.checkId + 1;
  const server = roomServerAsksOf(state)?.id;
  return { state: { ...state, checkId: id, entry: "asking", leaveFirst: false }, url: result.url, server, id };
}

/** The server answered: in (`failure` null: no password is wanted any more), or why not. */
export function answerRoomServerEntry(
  state: RoomServerDialogState,
  id: number,
  failure: RoomEntryFailure | null,
): RoomServerDialogState {
  const checked = state.checked;
  if (id !== state.checkId || !checked?.result?.ok) return state;
  if (failure) return { ...state, entry: failure };
  const info = { ...checked.result.info, password: "entered" as const };
  return { ...state, password: "", entry: null, checked: { ...checked, result: { ...checked.result, info } } };
}

/** The address Save keeps ("" for Official), or null while Custom has no passing check of its text. */
export function roomServerSaveOf(state: RoomServerDialogState): string | null {
  if (state.mode === "official") return "";
  return roomServerCheckPassed(state) && !roomServerWantsPassword(state) ? state.value.trim() : null;
}

/** A LAN game's server (#956), which has no password, once it passed its check: the address to use, or null. */
export function lanServerOf(state: RoomServerDialogState): string | null {
  const result = state.checked?.result;
  return state.mode === "custom" && roomServerCheckPassed(state) && result?.ok && result.info.open ? result.url : null;
}

/** Choosing Official is one tap back to the official server: it saves at once. */
export const OFFICIAL_ADDRESS = "";

/** The save was refused (this device is in a room): the dialog says to leave first and stays open. */
export function refuseRoomServerSave(state: RoomServerDialogState): RoomServerDialogState {
  return { ...state, leaveFirst: true };
}

/** What the dialog shows besides the typed text. */
export interface RoomServerDialogView {
  readonly notes: RoomServerNote[];
  /** Why Check is off, or null. */
  readonly checkBlocked: "address" | "checking" | null;
  /** Save is off until the text has passed a check and the server has a password to look at; what is missing, or null. */
  readonly saveBlocked: "check" | "join" | "password" | "asking" | null;
  /** The password field shows. */
  readonly password: boolean;
  /** What the player has to get first, instead of typing the password. */
  readonly lacks: RoomServerAsks["join"] | null;
  /** The player is about to show a code or an account: say what the server's owner sees of it. */
  readonly privacy: boolean;
}

export function roomServerDialogViewOf(
  state: RoomServerDialogState,
  gameVersion: string,
  leaveFirstText: string,
): RoomServerDialogView {
  const custom = state.mode === "custom";
  const notes = custom ? roomServerNotesOf(state.checked, gameVersion) : [];
  const asks = roomServerAsksOf(state);
  const lacks = roomServerLacks(state);
  const password = roomServerWantsPassword(state) && !lacks;
  if (asks?.with) notes.push({ tone: "info", text: t(`online.roomServerAsks.${asks.with}`) });
  if (state.entry !== null && state.entry !== "asking") {
    notes.push({ tone: "error", text: t(`online.roomServerEntry.${state.entry}`) });
  }
  if (state.leaveFirst) notes.push({ tone: "error", text: leaveFirstText });
  return {
    notes,
    checkBlocked: state.value.trim() === "" ? "address" : state.checked?.result === null ? "checking" : null,
    saveBlocked:
      custom && !roomServerCheckPassed(state)
        ? "check"
        : lacks
          ? "join"
          : state.entry === "asking"
            ? "asking"
            : password && state.password.trim() === ""
              ? "password"
              : null,
    password,
    lacks,
    privacy: asks !== null,
  };
}
