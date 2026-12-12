/**
 * The Room server dialog's state rules (issue #1395), kept out of the scene: what is chosen, the typed text, and the
 * check of that text. A check result is cleared when the text changes, Save waits for a passing check of the exact
 * current text, and a refused save asks to leave the room first. Every function returns a new state (the same object
 * when nothing changed).
 */
import type { RoomServerCheck } from "../live/room-server.js";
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
}

/** The dialog as it opens: on the saved server ("" is the official one). */
export function openRoomServerDialog(saved: string): RoomServerDialogState {
  return { mode: saved === "" ? "official" : "custom", value: saved, checked: null, checkId: 0, leaveFirst: false };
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
    return { ...next, checked: null, checkId: state.checkId + 1 };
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
  return { state: { ...state, checkId: id, leaveFirst: false, checked: { text, result: null } }, text, id };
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

/** The address Save keeps ("" for Official), or null while Custom has no passing check of its text. */
export function roomServerSaveOf(state: RoomServerDialogState): string | null {
  if (state.mode === "official") return "";
  return roomServerCheckPassed(state) ? state.value.trim() : null;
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
  /** Save is off until the text has passed a check. */
  readonly saveBlocked: boolean;
}

export function roomServerDialogViewOf(
  state: RoomServerDialogState,
  gameVersion: string,
  leaveFirstText: string,
): RoomServerDialogView {
  const custom = state.mode === "custom";
  const notes = custom ? roomServerNotesOf(state.checked, gameVersion) : [];
  if (state.leaveFirst) notes.push({ tone: "error", text: leaveFirstText });
  return {
    notes,
    checkBlocked: state.value.trim() === "" ? "address" : state.checked?.result === null ? "checking" : null,
    saveBlocked: custom && !roomServerCheckPassed(state),
  };
}
