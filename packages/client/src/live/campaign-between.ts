/**
 * The between-scenarios model of an online campaign (docs/online-campaigns.md §5): plain logic the host's driver and the
 * guest's page share. From the run's record, the questions the host's campaign runner has open and the room's seat
 * holders it builds the `CampaignBetweenState` the host publishes (a prompt per seat, routed to that seat's holder; the
 * group proposals and their marks; each seat's status). The guest's requests are checked by `campaign-between-validate.ts`.
 *
 * Owner defaults used (§5.7, option A on each): the host locks group choices and marks are advisory; non-exclusive
 * `eachSeat` prompts open for every seat at once, exclusive ones in seat order; an away seat's step waits (the host may
 * answer or hand the hero on); everyone sees every prompt and answer.
 *
 * No DOM, no socket, no storage. The host stays the only writer of the record; nothing here applies anything.
 */
import { campaignChoiceKey, CAMPAIGN_ACCEPT, heroSwitchOffersOf, type CampaignPendingChoice } from "@mc/engine";
import type { CardPool } from "@mc/engine";
import type { CampaignRecord } from "../engine/campaign-storage.js";
import { deckFreezePolicyOf } from "../view/campaign-deck-edit-model.js";
import { campaignSeatId } from "./campaign-room.js";
import type {
  CampaignBetweenPrompt,
  CampaignBetweenProposal,
  CampaignBetweenSeat,
  CampaignBetweenState,
  CampaignBetweenStep,
  CampaignMark,
  CampaignSeatStatus,
} from "./campaign-between-types.js";

export * from "./campaign-between-types.js";

/** Who holds a campaign seat in the room right now. `away`: the holder is disconnected (the roster does not list them). */
export interface BetweenSeatHolder {
  readonly seatNumber: number;
  readonly holder: string | null;
  readonly holderName?: string | null;
  readonly away: boolean;
}

/** One question the host's runner has open, with the seat's answer once it has one (a group choice's answer is `proposed`). */
export interface BetweenPendingEntry {
  readonly choice: CampaignPendingChoice;
  readonly picked?: readonly string[] | null;
}

/** What the host keeps between publishes that the record does not hold: its proposals, the marks and the locks. */
export interface BetweenLocal {
  /** The host's pick for a group (or first-player) question, by `campaignChoiceKey`. */
  readonly proposed: Readonly<Record<string, readonly string[]>>;
  /** Advisory marks by proposal key, then by seat number. */
  readonly marks: Readonly<Record<string, Readonly<Record<number, CampaignMark>>>>;
  /** Proposal keys the host has locked. */
  readonly locked: readonly string[];
}

export const EMPTY_BETWEEN_LOCAL: BetweenLocal = { proposed: {}, marks: {}, locked: [] };

export interface BuildBetweenInput {
  readonly record: Pick<CampaignRecord, "id" | "revision" | "seats" | "campaignId" | "deckFreezeOptIns">;
  readonly step: CampaignBetweenStep;
  readonly pending: readonly BetweenPendingEntry[];
  readonly holders: readonly BetweenSeatHolder[];
  readonly local?: BetweenLocal;
  /** The card pool, so a hero switch to a hero another seat now plays is not offered (`heroSwitchOffersOf`). */
  readonly pool?: CardPool;
  /** The seat that answers a `firstPlayer` question (the first player's holder); absent: the host decides it. */
  readonly firstPlayerSeat?: number | null;
}

/** The record's revision as the room carries it (the counter the storage advances; a legacy record reads 0). */
export const betweenRevOf = (record: Pick<CampaignRecord, "revision">): number => record.revision ?? 0;

/** The key of a pending choice (`campaignChoiceKey`): what an answer or a mark names. */
export const betweenKeyOf = (choice: Pick<CampaignPendingChoice, "instructionId" | "slot" | "seatNumber">): string =>
  campaignChoiceKey(choice);

const minOf = (choice: CampaignPendingChoice): number =>
  choice.minSelections ?? (choice.optional ? 0 : Math.min(choice.count, choice.options.length));
const maxOf = (choice: CampaignPendingChoice): number =>
  choice.maxSelections ?? Math.min(choice.count, choice.options.length);

/**
 * The options a guest is shown. Every option of an ordinary choice is something the rules show the seat (a dealt card is
 * the seat's own offer). A `random` choice's only option is the accept token: the cards come from the campaign's rng
 * after the answer and are never part of a prompt, so anything else on such a choice is dropped.
 */
const shownOptionsOf = (choice: CampaignPendingChoice): readonly string[] =>
  choice.random === true ? choice.options.filter((option) => option === CAMPAIGN_ACCEPT) : [...choice.options];

/** The whitelisted fields of a question, so a field added to the engine's type later never rides a message by accident. */
function shapeOf(choice: CampaignPendingChoice) {
  return {
    key: betweenKeyOf(choice),
    instructionId: choice.instructionId,
    slot: choice.slot,
    text: choice.text,
    citation: choice.citation,
    options: shownOptionsOf(choice),
    count: choice.count,
    optional: choice.optional,
    minSelections: minOf(choice),
    maxSelections: maxOf(choice),
    random: choice.random === true,
  };
}

/** A `random` choice's accepted answer is shown as the token alone, never the draw. */
const shownPickOf = (choice: CampaignPendingChoice, picked: readonly string[]): readonly string[] =>
  choice.random === true ? picked.filter((pick) => pick === CAMPAIGN_ACCEPT) : [...picked];

/**
 * The `eachSeat` questions as prompts, with which of them a seat may answer now. A question is open until answered; an
 * `exclusive` group (one printed copy for the table) opens only its first unanswered seat in seat order, any other group
 * opens every unanswered seat at once. Groups are the choices sharing an instruction and a slot.
 */
export function betweenPromptsOf(
  pending: readonly BetweenPendingEntry[],
  seatOrder: readonly number[],
): readonly CampaignBetweenPrompt[] {
  const entries = pending.filter((entry) => entry.choice.chooser === "eachSeat" && entry.choice.seatNumber !== null);
  const groupOf = (entry: BetweenPendingEntry): string => `${entry.choice.instructionId}\u0000${entry.choice.slot}`;
  const orderOf = (entry: BetweenPendingEntry): number => {
    const at = seatOrder.indexOf(entry.choice.seatNumber as number);
    return at < 0 ? seatOrder.length : at;
  };
  // The first unanswered seat of each exclusive group, in seat order.
  const firstOpen = new Map<string, number>();
  for (const entry of [...entries].sort((a, b) => orderOf(a) - orderOf(b))) {
    const answered = entry.picked != null;
    if (answered || !entry.choice.exclusive) continue;
    const group = groupOf(entry);
    if (!firstOpen.has(group)) firstOpen.set(group, entry.choice.seatNumber as number);
  }
  return entries.map((entry): CampaignBetweenPrompt => {
    const { choice } = entry;
    const answered = entry.picked != null;
    const open = !answered && (!choice.exclusive || firstOpen.get(groupOf(entry)) === choice.seatNumber);
    return {
      ...shapeOf(choice),
      seatNumber: choice.seatNumber as number,
      seat: campaignSeatId(choice.seatNumber as number),
      exclusive: choice.exclusive === true,
      open,
      picked: answered ? shownPickOf(choice, entry.picked as readonly string[]) : null,
    };
  });
}

/** The `group` and `firstPlayer` questions as proposals, with the host's pick, the seats' marks and the lock. */
export function betweenProposalsOf(
  pending: readonly BetweenPendingEntry[],
  local: BetweenLocal,
  firstPlayerSeat: number | null,
): readonly CampaignBetweenProposal[] {
  return pending
    .filter((entry) => entry.choice.chooser !== "eachSeat")
    .map((entry): CampaignBetweenProposal => {
      const { choice } = entry;
      const key = betweenKeyOf(choice);
      const proposed = local.proposed[key] ?? entry.picked ?? null;
      return {
        ...shapeOf(choice),
        chooser: choice.chooser as "group" | "firstPlayer",
        seatNumber: choice.chooser === "firstPlayer" ? firstPlayerSeat : null,
        proposed: proposed ? shownPickOf(choice, proposed) : null,
        marks: { ...local.marks[key] },
        locked: local.locked.includes(key),
      };
    });
}

/** A seat's status: `away` when its holder is gone while a question for it is still unanswered, never otherwise. */
export function betweenSeatStatus(input: {
  readonly hasOpenPrompt: boolean;
  readonly hasWaitingPrompt: boolean;
  readonly away: boolean;
}): CampaignSeatStatus {
  const blocking = input.hasOpenPrompt || input.hasWaitingPrompt;
  if (!blocking) return "done";
  if (input.away) return "away";
  return input.hasOpenPrompt ? "deciding" : "waiting";
}

/** The state the host publishes for the room (`campaign-between`). */
export function buildBetweenState(input: BuildBetweenInput): CampaignBetweenState {
  const { record, holders } = input;
  const local = input.local ?? EMPTY_BETWEEN_LOCAL;
  const seatOrder = record.seats.map((seat) => seat.seatNumber);
  const prompts = betweenPromptsOf(input.pending, seatOrder);
  const proposals = betweenProposalsOf(input.pending, local, input.firstPlayerSeat ?? null);
  const policy = deckFreezePolicyOf(record.campaignId as string);
  const seats = record.seats.map((seat): CampaignBetweenSeat => {
    const holder = holders.find((candidate) => candidate.seatNumber === seat.seatNumber);
    const own = prompts.filter((prompt) => prompt.seatNumber === seat.seatNumber && prompt.picked === null);
    // A first-player question blocks its seat until the host has a pick locked in.
    const firstPlayerOwed = proposals.some(
      (proposal) => proposal.chooser === "firstPlayer" && proposal.seatNumber === seat.seatNumber && !proposal.locked,
    );
    const frozen = (record.deckFreezeOptIns ?? []).includes(seat.seatNumber);
    return {
      seatNumber: seat.seatNumber,
      seat: campaignSeatId(seat.seatNumber),
      hero: seat.identityCardId as string,
      holder: holder?.holder ?? null,
      holderName: holder?.holderName ?? null,
      status: betweenSeatStatus({
        hasOpenPrompt: own.some((prompt) => prompt.open) || firstPlayerOwed,
        hasWaitingPrompt: own.some((prompt) => !prompt.open),
        away: holder === undefined || holder.holder === null || holder.away,
      }),
      switchOffers: heroSwitchOffersOf(record, seat.seatNumber, input.pool ?? []).map(
        (offer) => offer.identityCardId as string,
      ),
      freezeOffered: policy === "optional" && !frozen,
      frozen,
    };
  });
  return {
    runId: record.id as string,
    rev: betweenRevOf(record),
    step: input.step,
    prompts,
    proposals,
    locked: proposals.filter((proposal) => proposal.locked).map((proposal) => proposal.key),
    seats,
  };
}

/** The seat numbers holding the step up: those whose holder is away with a question unanswered (the lobby names them). */
export const betweenBlockers = (state: Pick<CampaignBetweenState, "seats">): readonly number[] =>
  state.seats.filter((seat) => seat.status === "away").map((seat) => seat.seatNumber);

// ----- The host's local state: marks, proposals and locks (pure updates) ----------------------------------------------

/** `local` with the host's pick for a proposal (refused as unchanged once the proposal is locked). */
export function withProposed(local: BetweenLocal, key: string, picked: readonly string[]): BetweenLocal {
  return local.locked.includes(key) ? local : { ...local, proposed: { ...local.proposed, [key]: [...picked] } };
}

/** `local` with a seat's advisory mark on a proposal (unchanged once it is locked). */
export function withMark(local: BetweenLocal, key: string, seatNumber: number, mark: CampaignMark): BetweenLocal {
  if (local.locked.includes(key)) return local;
  return { ...local, marks: { ...local.marks, [key]: { ...local.marks[key], [seatNumber]: mark } } };
}

/** `local` with the proposal locked: the host's decision alone, whatever the marks say (owner default A). */
export const withLock = (local: BetweenLocal, key: string): BetweenLocal =>
  local.locked.includes(key) ? local : { ...local, locked: [...local.locked, key] };

/** The seats that marked `wait` on a proposal, for a "n seats asked to wait" line (never a gate). */
export const waitingSeatsOf = (proposal: Pick<CampaignBetweenProposal, "marks">): readonly number[] =>
  Object.entries(proposal.marks)
    .filter(([, mark]) => mark === "wait")
    .map(([seat]) => Number(seat));
