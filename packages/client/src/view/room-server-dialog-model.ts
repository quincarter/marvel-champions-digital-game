/**
 * The Room server dialog's state rules (issue #1395), kept out of the scene: what is chosen, the typed text, and the
 * check of that text. A check result is cleared when the text changes, Save waits for a passing check of the exact
 * current text, and a refused save asks to leave the room first. Every function returns a new state (the same object
 * when nothing changed).
 */
import { t } from "../i18n/translate.js";
import type { RoomSignInFailure } from "../live/room-access.js";
import type { RoomServerCheck } from "../live/room-server.js";
import { roomServerNotesOf, type CheckedRoomServer } from "./room-server-notes.js";
import type { RoomServerNote } from "../views/online/mc-room-server-dialog/mc-room-server-dialog.types.js";

/** Why the password did not open the server; `storage`: this device could not keep the token. */
export type RoomServerEntryFailure = RoomSignInFailure | "storage";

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
  readonly entry: "asking" | RoomServerEntryFailure | null;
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

export function typeRoomServerPassword(state: RoomServerDialogState, password: string): RoomServerDialogState {
  // What was said about the last one stops applying; one on its way to the server is not changed under it.
  return state.entry === "asking" ? state : { ...state, password, entry: null };
}

/** Sends the typed password, or null when there is none to send. */
export function startRoomServerEntry(
  state: RoomServerDialogState,
): { readonly state: RoomServerDialogState; readonly url: string; readonly id: number } | null {
  const result = state.checked?.result;
  if (!roomServerWantsPassword(state) || !result?.ok || state.password.trim() === "" || state.entry === "asking")
    return null;
  const id = state.checkId + 1;
  return { state: { ...state, checkId: id, entry: "asking", leaveFirst: false }, url: result.url, id };
}

/** The server answered: in (`failure` null: no password is wanted any more), or why not. */
export function answerRoomServerEntry(
  state: RoomServerDialogState,
  id: number,
  failure: RoomServerEntryFailure | null,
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

/**
 * Whether saving `address` changes which server is in use. Not when the dialog only asked for the password of a room's
 * own server: that server may not be the one in use (a reload after another tab changed it), and stays the room's alone.
 */
export function roomServerSaveSwitches(
  address: string,
  join: { readonly address?: string; readonly locked?: boolean } | undefined,
): boolean {
  return !(join?.locked && address === join.address);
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
  readonly saveBlocked: "check" | "password" | "asking" | null;
  /** The password field shows. */
  readonly password: boolean;
}

export function roomServerDialogViewOf(
  state: RoomServerDialogState,
  gameVersion: string,
  leaveFirstText: string,
): RoomServerDialogView {
  const custom = state.mode === "custom";
  const notes = custom ? roomServerNotesOf(state.checked, gameVersion) : [];
  const password = roomServerWantsPassword(state);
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
        : state.entry === "asking"
          ? "asking"
          : password && state.password.trim() === ""
            ? "password"
            : null,
    password,
  };
}
