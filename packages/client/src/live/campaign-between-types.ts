/**
 * The wire payloads of the between-scenarios phase of an online campaign (docs/online-campaigns.md §5.3), as plain types.
 * The room's protocol (`@mc/sync-worker/room-protocol`) mirrors these as opaque, size-capped JSON; nothing here imports
 * the worker or the engine's runtime, so both sides can read the same shapes.
 *
 * Every message carries the `runId` of the run and the record `rev` it was made against. The host publishes
 * `CampaignBetweenState` (the only thing a guest renders); guests send answers, edits and marks; the host replies with a
 * `CampaignResultMsg`. The room stamps `seat` (a room seat id, `campaignSeatId`) from the sender, so a guest cannot act
 * for another seat.
 */
import type { RoomDeck } from "@mc/sync-worker/room-protocol";

export type CampaignBetweenStep = "aftermath" | "edit" | "briefing" | "done";

export type CampaignMark = "fine" | "wait";

/** Why the host turned a request down (§5.3 `campaign-result`). */
export type CampaignRefusal = "stale" | "not-offered" | "illegal" | "not-yours";

/** What kind of question a prompt is, as the engine's `CampaignPendingChoice.chooser` names it. */
export type CampaignPromptChooser = "eachSeat" | "group" | "firstPlayer";

/** A seat's status in the between state, for the page and the lobby ("who is holding it up"). */
export type CampaignSeatStatus = "done" | "deciding" | "waiting" | "away";

/**
 * One open or answered question for a seat (`chooser: "eachSeat"`), with nothing the rules hide: no sealed log value and
 * no card a `random` op will draw (a random choice's only option is the accept token).
 */
export interface CampaignBetweenPrompt {
  /** `campaignChoiceKey` of the question: what an answer names. */
  readonly key: string;
  readonly instructionId: string;
  readonly slot: string;
  /** The campaign seat asked (`CampaignSeat.seatNumber`). */
  readonly seatNumber: number;
  /** The room seat id of that seat (`campaignSeatId`). */
  readonly seat: string;
  readonly text: string;
  readonly citation: string;
  readonly options: readonly string[];
  readonly count: number;
  readonly optional: boolean;
  readonly minSelections: number;
  readonly maxSelections: number;
  /** One printed copy for the table: a pick changes what later seats see, so these open in seat order. */
  readonly exclusive: boolean;
  /** The choice is whether to take a random draw, not which card (the draw itself is never sent). */
  readonly random: boolean;
  /** Whether the seat may answer now: false while an earlier seat's exclusive prompt is still open. */
  readonly open: boolean;
  /** What the seat picked, once it has answered (everyone sees every seat's answer, owner default A). */
  readonly picked: readonly string[] | null;
}

/** A group (or first-player) question the host proposes; every seat sees it before it locks. */
export interface CampaignBetweenProposal {
  readonly key: string;
  readonly instructionId: string;
  readonly slot: string;
  readonly chooser: Exclude<CampaignPromptChooser, "eachSeat">;
  /** For a first-player question, the seat that answers it; otherwise null (the host proposes). */
  readonly seatNumber: number | null;
  readonly text: string;
  readonly citation: string;
  readonly options: readonly string[];
  readonly count: number;
  readonly optional: boolean;
  readonly minSelections: number;
  readonly maxSelections: number;
  readonly random: boolean;
  /** The host's current pick, or null before it has one. Final once `locked`. */
  readonly proposed: readonly string[] | null;
  /** Each seat's advisory mark, by `seatNumber` (absent: not marked). */
  readonly marks: Readonly<Record<number, CampaignMark>>;
  readonly locked: boolean;
}

/** A seat's row in the between state. */
export interface CampaignBetweenSeat {
  readonly seatNumber: number;
  readonly seat: string;
  /** The hero's identity card id. */
  readonly hero: string;
  /** The participant holding the seat, or null while nobody does. */
  readonly holder: string | null;
  readonly holderName: string | null;
  readonly status: CampaignSeatStatus;
  /** Hero switches the box still offers this seat (identity card ids). */
  readonly switchOffers: readonly string[];
  /** Whether this seat has opted into the Expert deck freeze (only a box whose freeze is optional offers it). */
  readonly freezeOffered: boolean;
  readonly frozen: boolean;
}

/** `campaign-between` (host to room): everything a guest renders. Kept latest per room. */
export interface CampaignBetweenState {
  readonly runId: string;
  readonly rev: number;
  /** The host's publish number, set on what the room echoes back (the host's proof the state was stored); not part of what a guest renders. */
  readonly seq?: number;
  readonly step: CampaignBetweenStep;
  readonly prompts: readonly CampaignBetweenPrompt[];
  readonly proposals: readonly CampaignBetweenProposal[];
  /** The keys of the proposals the host has locked (the worker's `locked`, at most 16). */
  readonly locked: readonly string[];
  readonly seats: readonly CampaignBetweenSeat[];
}

/** Fields every guest request carries. `ref` is echoed in the result so a guest can match it to its request. */
export interface CampaignRequestBase {
  readonly runId: string;
  readonly rev: number;
  /** The room seat id; the room stamps it from the sender. */
  readonly seat: string;
  /** The guest's own counter for the request, echoed in the result (an integer, as the worker's relay requires). */
  readonly ref: number;
}

/** `campaign-answer` (guest to host): the pick for one pending choice. */
export interface CampaignAnswerMsg extends CampaignRequestBase {
  readonly key: string;
  readonly picked: readonly string[];
}

/** `campaign-edit` (guest to host). A deck payload is the `RoomDeck` `seat-deck` uses. */
export type CampaignEditMsg = CampaignRequestBase &
  (
    | { readonly edit: "deck"; readonly payload: RoomDeck }
    | { readonly edit: "reward"; readonly payload: { readonly cardId: string; readonly included: boolean } }
    | { readonly edit: "switch"; readonly payload: RoomDeck }
    | { readonly edit: "freeze"; readonly payload?: null }
  );

/** `campaign-mark` (guest to host): advisory only; the host presses Lock. */
export interface CampaignMarkMsg extends CampaignRequestBase {
  readonly proposalKey: string;
  readonly mark: CampaignMark;
}

/** `campaign-result` (host to the asking seat): `refused` absent means done (the worker's shape). */
export interface CampaignResultMsg {
  readonly runId: string;
  readonly rev: number;
  readonly ref: number;
  readonly seat: string;
  readonly refused?: CampaignRefusal;
  readonly reason?: string;
}
