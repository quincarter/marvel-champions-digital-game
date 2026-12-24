/**
 * The small prompts a room game shows under the board's top bar (issue #881): what the host must decide or may do
 * (a seat's holder is away and the game waits on it, a returned holder to hand a seat back to, a request to undo or
 * change something) and what a seated guest hears back about their own request. Plain data from the room's state;
 * the board draws the first and says how many more wait. Nothing blocks: each is answered, or ignored, in its own time.
 */
import type { MessageKey, Params } from "../i18n/translate.js";
import { runsGame, seatOfPlayerIn, seatsOfMyTable, type RoomState } from "../live/room-state.js";
import { heroNameOf, type Acting } from "./whose-turn.js";
import { seatUndoPolicyOf } from "./room-ask-policy.js";
import { selfAnswered } from "./room-notices.js";
import type { HostPromptEntry } from "./room-host-prompt.js";

export type RoomPrompt =
  /** Host: the game waits on a seat whose holder is away. */
  | {
      readonly kind: "away";
      readonly seat: string;
      readonly name: string;
      readonly hero: string;
      /** Its holder left the seat (conceded) rather than dropping: nobody holds it. */
      readonly vacant: boolean;
      /** This device may seat someone else there: the room's host only, never another Epic table's. */
      readonly give: boolean;
    }
  /** Host: a seat it took over has its holder back. */
  | { readonly kind: "giveBack"; readonly seat: string; readonly name: string; readonly hero: string }
  /** Host: a seat holder asks for an undo or a change. */
  | {
      readonly kind: "request";
      readonly id: string;
      readonly name: string;
      readonly what: "undo" | "adjust";
      readonly note: string;
    }
  /** Any seat: the room's host is changing (#884): the host left, a hand-over, an offer to this device, "X is hosting now". */
  | { readonly kind: "host"; readonly host: HostPromptEntry }
  /** Guest: my own request, waiting or answered. */
  | {
      readonly kind: "answer";
      readonly what: "undo" | "adjust";
      readonly status: "waiting" | "accepted" | "declined";
      /** The room lets each player undo their own moves: nobody decided, the move just could not be taken back. */
      readonly own?: true;
    };

/** What a button on a prompt does. */
export type PromptActionId =
  | "take-over"
  | "give-back"
  | "accept"
  | "decline"
  | "dismiss"
  | "message"
  | "wait"
  | "give"
  | "host-claim"
  | "host-decline";

/**
 * Whether the host may take over or hand off a hero when its player leaves (the lobby's "Host can take over or hand off a
 * hero" setting, on unless the host turned it off).
 */
export const handoverOn = (room: Pick<RoomState, "settings">): boolean => room.settings?.handover !== false;

/** The room's chat is on (a room game's in-game chat follows the lobby's setting). */
export const roomChatOn = (room: Pick<RoomState, "settings">): boolean => room.settings?.chat !== false;

export interface PromptAction {
  readonly id: PromptActionId;
  readonly labelKey: MessageKey;
}

export interface PromptView {
  readonly prompt: RoomPrompt;
  readonly titleKey: MessageKey;
  readonly params: Params;
  /** The asker's note, when they wrote one; null otherwise. */
  readonly detail: string | null;
  readonly actions: readonly PromptAction[];
  /** Prompts waiting behind this one. */
  readonly more: number;
}

/** Every prompt for this device now, the most urgent first: a seat the game waits on, a seat to give back, requests, my own answer. */
export function roomPromptsOf(
  room: RoomState,
  acting: Acting | null,
  /** Seats the host chose to wait on: no prompt for them until they change. */
  waiting: ReadonlySet<string> = new Set(),
  /** The host notice (#884), from `view/room-host-prompt.ts`; null when the room is not changing hands. */
  hostNotice: HostPromptEntry | null = null,
): readonly RoomPrompt[] {
  const prompts: RoomPrompt[] = [];
  const ownUndo = seatUndoPolicyOf(room.settings) === "own";
  if (runsGame(room)) {
    const found = acting ? seatOfPlayerIn(room, acting.playerId) : null;
    if (found && (found.away || found.seat.holder === null) && !found.takenOver && !waiting.has(found.seat.id)) {
      prompts.push({
        kind: "away",
        seat: found.seat.id,
        name: found.holderName ?? "",
        vacant: found.seat.holder === null,
        give: room.role === "host",
        hero: heroNameOf(found.seat),
      });
    }
    for (const seat of seatsOfMyTable(room)) {
      // (My own, taken over before I became the host, is already mine to play.)
      if (seat.takenOver && !seat.away && !seat.mine && seat.holder !== null) {
        prompts.push({ kind: "giveBack", seat: seat.id, name: seat.holderName ?? "", hero: heroNameOf(seat) });
      }
    }
    for (const request of room.requests) {
      // A guest's own Undo under "each player" is done by this device at once (`selfAnsweredRequests`): nothing to ask.
      if (selfAnswered(room, request)) continue;
      prompts.push({ kind: "request", id: request.id, name: request.name, what: request.what, note: request.note });
    }
  } else if (room.myRequest && !(ownUndo && room.myRequest.what === "undo" && room.myRequest.status !== "declined")) {
    // Under "each player" an Undo needs no word back unless it could not be done.
    prompts.push({
      kind: "answer",
      what: room.myRequest.what,
      status: room.myRequest.status,
      ...(ownUndo && room.myRequest.what === "undo" ? { own: true as const } : {}),
    });
  }
  if (hostNotice) {
    // A notice with a button (Host this game, Decline) goes first: nobody is hosting, so it is the thing to answer. A bare
    // line (finding, handing over, "X is hosting now") waits behind what needs an answer.
    if (hostNotice.claim || hostNotice.decline) prompts.unshift({ kind: "host", host: hostNotice });
    else prompts.push({ kind: "host", host: hostNotice });
  }
  return prompts;
}

/** The first prompt in words and buttons, or null when there is none. */
export function promptViewOf(
  prompts: readonly RoomPrompt[],
  room: Pick<RoomState, "settings"> = { settings: null },
): PromptView | null {
  const prompt = prompts[0];
  if (!prompt) return null;
  const more = prompts.length - 1;
  switch (prompt.kind) {
    case "away":
      return {
        prompt,
        titleKey: prompt.vacant ? "prompt.vacant" : handoverOn(room) ? "prompt.away" : "prompt.awayWait",
        params: { name: prompt.name, hero: prompt.hero },
        detail: null,
        actions: [
          ...(handoverOn(room) ? [{ id: "take-over" as const, labelKey: "prompt.takeOver" as const }] : []),
          ...(handoverOn(room) && prompt.give ? [{ id: "give" as const, labelKey: "prompt.giveTo" as const }] : []),
          ...(roomChatOn(room) && !prompt.vacant
            ? [{ id: "message" as const, labelKey: "prompt.message" as const }]
            : []),
          { id: "wait", labelKey: "prompt.wait" },
        ],
        more,
      };
    case "giveBack":
      return {
        prompt,
        titleKey: "prompt.back",
        params: { name: prompt.name, hero: prompt.hero },
        detail: null,
        actions: [{ id: "give-back", labelKey: "prompt.giveBack" }],
        more,
      };
    case "request":
      return {
        prompt,
        titleKey: prompt.what === "undo" ? "prompt.asksUndo" : "prompt.asksChange",
        params: { name: prompt.name },
        detail: prompt.note === "" ? null : prompt.note,
        actions: [
          { id: "decline", labelKey: "prompt.decline" },
          { id: "accept", labelKey: "prompt.accept" },
        ],
        more,
      };
    case "host":
      return {
        prompt,
        titleKey: "prompt.host",
        params: { text: prompt.host.text },
        detail: prompt.host.detail,
        actions: [
          ...(prompt.host.decline
            ? [{ id: "host-decline" as const, labelKey: "room.host.banner.decline" as const }]
            : []),
          ...(prompt.host.claim ? [{ id: "host-claim" as const, labelKey: "room.host.banner.claim" as const }] : []),
        ],
        more,
      };
    case "answer": {
      const asked = prompt.what === "undo" ? "undo" : "change";
      const titleKey: MessageKey =
        prompt.status === "waiting"
          ? asked === "undo"
            ? "prompt.waitingUndo"
            : "prompt.waitingChange"
          : prompt.status === "accepted"
            ? asked === "undo"
              ? "prompt.acceptedUndo"
              : "prompt.acceptedChange"
            : asked === "undo"
              ? prompt.own
                ? "prompt.ownUndoFailed"
                : "prompt.declinedUndo"
              : "prompt.declinedChange";
      return {
        prompt,
        titleKey,
        params: {},
        detail: null,
        // A waiting ask can be dismissed too: the host may be slow, and the guest need not stare at it.
        actions: [{ id: "dismiss", labelKey: "prompt.dismiss" }],
        more,
      };
    }
  }
}

/** What a host prompt's button sends: the room command to post, or null when the press names nothing (no such button). */
export function hostPromptPress(
  prompt: RoomPrompt,
  action: PromptActionId,
): { readonly op: "claim" | "decline"; readonly slot: string; readonly gen: number } | null {
  if (prompt.kind !== "host") return null;
  if (action === "host-claim" && prompt.host.claim) return { op: "claim", ...prompt.host.claim };
  if (action === "host-decline" && prompt.host.decline) return { op: "decline", ...prompt.host.decline };
  return null;
}
