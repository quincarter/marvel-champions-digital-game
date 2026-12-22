/**
 * What the lobby scene keeps between draws: the room's state and the screen's own decisions (the tab, the open "give to"
 * list, the chat's window, what the host's last Start said). The room owns every fact on the screen; this is only what the
 * screen itself remembers.
 */
import type { PackLeases } from "../../art/pack-art.js";
import type { LobbyPanelId } from "../../components/room-lobby/room-lobby.types.js";
import type { KeepReport } from "../../live/campaign-copy-keeper.js";
import type { DeckRefusalCode, TeamId } from "../../live/room-state.js";
import { roomState, type RoomState } from "../../platform/room.js";
import type { HostChangedNote } from "../../view/host-handover-model.js";
import { ChatTranscript } from "../../view/room-chat-lines.js";
import type { EpicStartRetry } from "../../view/epic-start-retry.js";
import type { StartResultView } from "../../view/room-lobby-model.js";
import type { RoomApi } from "./lobby-api.js";

/** How long a note about what the room refused, or why a button is off, stays in the footer. */
export const NOTE_MS = 6000;

export interface LobbyNote {
  readonly text: string;
  readonly until: number;
}

export interface RefusedDeck {
  readonly seat: string;
  readonly code: DeckRefusalCode;
  readonly reason: string;
  readonly deckKey: string;
}

/** Why Continue online landed on the lobby with no run bound (`hostCampaignRun`'s refusals, or its load failing). */
export type BindFailure = "not-host" | "no-run" | "mods" | "server-mods" | "lobby" | "cloud-run" | "error";

export class LobbyState {
  room: RoomState = roomState();
  preview = false;
  tab: LobbyPanelId = "seats";
  /** The seat whose "give to" list is open. */
  picking: string | null = null;
  chatOpen = false;
  /** The chat is open in its own window. */
  popped = false;
  popBlocked = false;
  confirmLeave = false;
  note: LobbyNote | null = null;
  linkCopied = false;
  /** The host's listing pass is being fetched (#1598): a second press waits. */
  listing = false;
  starting = false;
  startResult: StartResultView | null = null;
  refused: readonly RefusedDeck[] = [];
  seatsDefaulted = false;
  opening = false;
  /** After a failed open of the room's game: no new try before this time (ms on the scene clock), and the next wait. */
  openAfter = 0;
  openBackoff = 3000;
  epicRetry: EpicStartRetry | null = null;
  /** The side a host with no seat speaks for. */
  hostPick: TeamId | null = null;
  /** How much of the screen's bottom the soft keyboard covers, in game pixels. */
  covered = 0;
  /** The chat field's accepted text (the draft). */
  draft = "";
  /** Changes when new chat arrived or the chat was opened: the list scrolls to its newest line. */
  chatToEnd = 0;
  /** What the Chat panel last drew (by line seq): whether new chat arrived is read from it, never from the count. */
  readonly chatWatch = new ChatTranscript();
  refusalSeen = 0;
  /**
   * What this device's copy of the bound run is doing, as the copy keeper last reported (guest side; set once the campaign room
   * module has loaded, so a plain room never has either).
   */
  keep: KeepReport | null = null;
  /** The keeper's latest store that kept no copy: the "no copy is kept" line. */
  notKept: KeepReport | null = null;
  /** Continue online could not bind its run: the lobby says why until a run is bound. */
  bindFailed: BindFailure | null = null;
  /**
   * The co-host order the host just sent, shown until the room answers: `from` is the order the room held when it was sent.
   * The picker reads the room's own order (`HostSlotView.order`); this only bridges the wait, and is dropped once the room's
   * order changes, a refusal arrives, or `until` (device clock, ms) passes.
   */
  coHostsSent: { readonly from: readonly string[]; readonly order: readonly string[]; readonly until: number } | null =
    null;
  /** "[Name] is hosting now", for a few seconds after the room said the host changed. */
  hostChanged: HostChangedNote | null = null;
  /** The host's activity line while it animates: its words without the dots, and the dots now. */
  activity: { readonly words: string; dots: string } | null = null;

  reset(preview: boolean, room: RoomState): void {
    this.preview = preview;
    this.room = room;
    this.tab = "seats";
    this.picking = null;
    this.popBlocked = false;
    this.confirmLeave = false;
    this.note = null;
    // Its reset timer belonged to the last visit, which cleared it on the way out.
    this.linkCopied = false;
    this.listing = false;
    this.starting = false;
    this.startResult = null;
    this.refused = [];
    this.seatsDefaulted = false;
    this.opening = false;
    this.openAfter = 0;
    this.openBackoff = 3000;
    this.draft = "";
    this.chatToEnd = 0;
    this.covered = 0;
    this.activity = null;
    this.coHostsSent = null;
    this.hostChanged = null;
    this.keep = null;
    this.notKept = null;
    this.bindFailed = null;
    this.chatWatch.prime(room.chat);
    this.refusalSeen = room.refusal?.seq ?? 0;
  }

  isHost(): boolean {
    return this.room.role === "host";
  }
}

let held: { readonly code: string | null; readonly st: LobbyState } | null = null;

/**
 * The screen's state for a visit to `room`'s lobby. What the screen itself remembers (the host's side pick, Epic's retry
 * state, the chat's window, "link copied") survives a trip to Set deck or the Mod Store and back, as it did when the scene
 * object lived on; a different room starts clean.
 */
export function lobbyStateFor(room: RoomState): LobbyState {
  const code = room.code ?? null;
  if (held && held.code === code) return held.st;
  held = { code, st: new LobbyState() };
  return held.st;
}

/** What the model builders and the flows need of the scene. */
export interface LobbyHost {
  readonly st: LobbyState;
  readonly api: RoomApi;
  readonly leases: PackLeases;
  /** The screen is up (a flow that awaited something checks it before it goes on). */
  alive(): boolean;
  /** Aborts when the lobby's visit ends: a flow hands it to work that must give up with the screen. */
  readonly signal?: AbortSignal;
  redraw(): void;
  /** A line in the footer for a few seconds. */
  say(text: string): void;
  /** The scene clock, in ms. */
  now(): number;
  /** Runs `fn` after `ms` of the scene clock. */
  later(ms: number, fn: () => void): void;
}
