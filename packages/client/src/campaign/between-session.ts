/**
 * The seam between the Aftermath's fold (`scenes/campaign/aftermath/flow.ts`) and an online room's host driver
 * (`live/campaign-between-host.ts`, docs/online-campaigns.md section 5.6 task 3). Plain types only: the flow offers a
 * `BetweenSession` while a room-bound run is between scenarios, and the room wiring registers a `BetweenHostStarter`
 * (`campaign/room-binding.ts`) that turns a session into a running driver. Offline and single player register nothing, so
 * none of the driver's code is loaded for them.
 */
import type { CampaignChoiceAnswer, CampaignPendingChoice } from "@mc/engine";
import type { CampaignRecord } from "../engine/campaign-storage.js";
import type { BetweenHostRequest } from "../live/campaign-between-host.js";
import type { CampaignBetweenState } from "../live/campaign-between-types.js";
import type { BetweenVerdict } from "../live/campaign-between-validate.js";

/** Where the run is between scenarios: the fold's questions, the deck and hero edits after it, then done. */
export type BetweenSessionStep = "aftermath" | "edit" | "done";

/** What the host's screen is showing right now. */
export interface BetweenSessionView {
  readonly step: BetweenSessionStep;
  /** The question the fold is blocked on, or null when it asks nothing (the fold is done, or has not started). */
  readonly pending: CampaignPendingChoice | null;
  /** The run as the screen holds it, or null before it has loaded. */
  readonly record: CampaignRecord | null;
}

export interface BetweenSession {
  readonly runId: string;
  view(): BetweenSessionView;
  /** Calls `listener` after every change of the view; returns the unsubscribe. */
  onChange(listener: (view: BetweenSessionView) => void): () => void;
  /**
   * The driver wrote the run (a seat's deck, reward, switch or freeze edit): the screen takes that newer record in place of
   * its own, so what it shows and writes next is never older than the room's.
   */
  adoptRecord(record: CampaignRecord): void;
  /**
   * Feeds an answer to the pending question into the fold, as if it were picked on the host's screen. False when the
   * screen cannot take it now (nothing is pending, the answer is not for the pending question, or a fold is running).
   */
  answer(answer: CampaignChoiceAnswer): Promise<boolean>;
  /**
   * Why the last `answer` call that returned false was refused, in the host's language, when the screen knows (the fold
   * failed and the question is back); null otherwise. The driver may show it to the guest in place of its generic reason.
   */
  answerRefusal?(): string | null;
}

/** Starts the host driver for a session and returns its stop. Registered by the room wiring once the room is loaded. */
export type BetweenHostStarter = (session: BetweenSession) => () => void;

/**
 * What the host's own Aftermath reaches while a room-bound run is between scenarios (docs/online-campaigns.md section 5.6 task 6):
 * the running driver's between state and its propose, lock and answer-for-a-seat calls, plus the room's own seat hand-over. The room
 * wiring registers it (`campaign/room-binding.ts`) only on the room's host, so offline and single player never see one.
 */
export interface BetweenHostControls {
  /** The between state as it would be published now, or null while no driver runs. */
  state(): CampaignBetweenState | null;
  /** The room's host participant (this device), who holds its own seats. */
  hostId(): string | null;
  /** The host's pick for a group question, shown to every seat before it locks. */
  propose(key: string, picked: readonly string[]): BetweenVerdict;
  lock(key: string): Promise<BetweenVerdict>;
  /** The host answers for a seat whose holder is away (or nobody holds). */
  submitAsHost(request: BetweenHostRequest): Promise<BetweenVerdict>;
  /** Who the host could hand a seat to now (connected players). */
  candidates(): readonly { readonly id: string; readonly name: string }[];
  /** The room's seat hand-over: gives campaign seat `seatNumber` to `participant`. */
  handTo(seatNumber: number, participant: string): void;
  /** Calls `listener` after the between state or the room's roster changed; returns the unsubscribe. */
  onChange(listener: () => void): () => void;
}
