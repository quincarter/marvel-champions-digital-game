/**
 * The host's checks on what a guest sends between scenarios (docs/online-campaigns.md §5.2, §5.3): an answer to a pending
 * choice, a deck / reward / hero-switch / freeze edit, and a mark on a proposal. Each returns `ok` (with what the host's
 * driver should apply) or a refusal the host sends back as `campaign-result`: `stale` (an old run id, revision or an
 * already answered question), `not-offered` (nothing like that is open), `illegal` (offered, but the pick or deck is not
 * legal) or `not-yours` (not the sender's seat).
 *
 * Rules are not re-derived here: an answer is judged by the Aftermath's own `offersAnswer`, a deck by `validateDeck` in the
 * campaign's context (the deck-edit model's `campaignDeckContextOf` / `frozenNonCampaignCardsOf`, which is what
 * `CampaignService.setSeatDeck`'s caller already ran), a hero switch by the seat's open `HeroSwitchOffer`s. This module
 * only routes the request to those and decides who may ask.
 */
import {
  heroSwitchOffersOf,
  validateDeck,
  type CampaignChoiceAnswer,
  type CampaignDefinition,
  type CampaignPendingChoice,
  type CardPool,
  type HeroSwitchOffer,
} from "@mc/engine";
import { cardId, type AnyCard, type Campaign, type DeckContents } from "@mc/content";
import { deckLiftSettingsProblem, type DeckLiftSettings } from "@mc/engine";
import { clampDeckLifts, maxDeckLifts } from "../packs/deck-availability.js";
import type { PackRuntime } from "../packs/pack-runtime.js";
import type { RoomDeck } from "@mc/sync-worker/room-protocol";
import type { SeatDeckSource } from "../campaign/seat-deck-source.js";
import type { CampaignRecord } from "../engine/campaign-storage.js";
import { offersAnswer } from "../view/campaign-aftermath-model.js";
import {
  campaignDeckContextOf,
  deckFreezePolicyOf,
  frozenNonCampaignCardsOf,
} from "../view/campaign-deck-edit-model.js";
import {
  betweenKeyOf,
  betweenOfferedChoice,
  betweenPromptsOf,
  betweenRevOf,
  type BetweenPendingEntry,
  type BetweenSeatHolder,
} from "./campaign-between.js";
import { campaignSeatId } from "./campaign-room.js";
import type { CampaignAnswerMsg, CampaignEditMsg, CampaignMarkMsg, CampaignRefusal } from "./campaign-between-types.js";

/** A refusal with the line the asking seat reads. */
export interface BetweenRefused {
  readonly ok: false;
  readonly refused: CampaignRefusal;
  readonly reason: string;
}
export type BetweenVerdict<T = Record<never, never>> = ({ readonly ok: true } & T) | BetweenRefused;

const refuse = (refused: CampaignRefusal, reason: string): BetweenRefused => ({ ok: false, refused, reason });

/** Judges a deck the campaign's way; returns the refusal line, or null when the deck is legal. */
export interface BetweenDeckJudge {
  /** A seat's own deck edit: the identity kept, the campaign's grants, removals, prohibitions and any deck freeze. */
  deck(seatNumber: number, deck: DeckContents, lifts?: DeckLiftSettings): string | null;
  /** The deck of a hero the seat switches to: judged in the campaign's context with that identity and no grants. */
  switched(seatNumber: number, deck: DeckContents, lifts?: DeckLiftSettings): string | null;
  /**
   * A guest's own deck builder lifts (issue #1443 §1) cut to what the campaign pool's packs could grant: the engine takes
   * a lift on any card id, so a claim on an official card is dropped. Absent: no lift is accepted.
   */
  clampLifts?(lifts: DeckLiftSettings | undefined): DeckLiftSettings | undefined;
}

const problemsLine = (verdict: ReturnType<typeof validateDeck>): string | null =>
  verdict.ok ? null : verdict.problems.map((problem) => problem.message).join(" ") || "This deck is not legal.";

/**
 * The judge the host builds from its own data: `validateDeck` with the campaign's deck context (`campaignDeckContextOf`,
 * plus the frozen cards when a freeze applies to the seat) for an edit, and without one for a switched-to hero.
 */
export function campaignDeckJudgeOf(input: {
  readonly record: CampaignRecord;
  readonly definition: CampaignDefinition;
  readonly content: Campaign;
  readonly pool: readonly AnyCard[] | Readonly<Record<string, AnyCard>>;
  /** The packs whose settings could grant a lift (the loaded packs and the run's own copies). */
  readonly liftPacks?: readonly PackRuntime[];
}): BetweenDeckJudge {
  const { record, definition, content, pool } = input;
  const maxLifts = maxDeckLifts(input.liftPacks ?? []);
  return {
    clampLifts: (lifts) => clampDeckLifts(lifts, maxLifts),
    deck(seatNumber, deck, lifts) {
      const optedIn = (record.deckFreezeOptIns ?? []).includes(seatNumber);
      const frozen = frozenNonCampaignCardsOf(definition, record, seatNumber, optedIn);
      const context = campaignDeckContextOf(
        content,
        record,
        seatNumber,
        frozen ? { frozenNonCampaignCards: frozen } : {},
      );
      return problemsLine(validateDeck(deck, pool, { campaign: context, ...(lifts ? { lifts } : {}) }));
    },
    switched(seatNumber, deck, lifts) {
      // As offline `builderTargetOf`: the switched identity's own context, with none of the old hero's grants.
      const checked = {
        ...record,
        seats: record.seats.map((seat) =>
          seat.seatNumber === seatNumber ? { ...seat, identityCardId: deck.identityCardId, grants: [] } : seat,
        ),
      };
      const context = campaignDeckContextOf(content, checked, seatNumber);
      return problemsLine(validateDeck(deck, pool, { campaign: context, ...(lifts ? { lifts } : {}) }));
    },
  };
}

export interface BetweenValidateContext {
  readonly runId: string;
  readonly record: Pick<CampaignRecord, "id" | "revision" | "seats" | "attempt" | "campaignId" | "deckFreezeOptIns">;
  /** The questions open now, as the state's last publish built them. */
  readonly pending: readonly BetweenPendingEntry[];
  /** The proposals the host has locked (`BetweenLocal.locked`). */
  readonly lockedProposals: readonly string[];
  readonly holders: readonly BetweenSeatHolder[];
  /** The room's host participant, who may also act for a seat whose holder is away. */
  readonly hostId: string | null;
  /** The seat that answers a first-player question; absent: only the host does. */
  readonly firstPlayerSeat?: number | null;
  readonly pool?: CardPool;
  readonly judge: BetweenDeckJudge;
  /** `optionalFreezeEligibleOf`: whether opting in would freeze the seat now. Absent: the box's policy alone decides. */
  readonly freezeEligible?: (seatNumber: number) => boolean;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isStringList = (value: unknown, max = 64): value is readonly string[] =>
  Array.isArray(value) && value.length <= max && value.every((item) => typeof item === "string");

/** Whether a guest's JSON has the fields of a `RoomDeck` the host reads (a guest's claim is never trusted). */
function isRoomDeckShape(value: unknown): value is RoomDeck {
  if (!isRecord(value)) return false;
  if (typeof value.hero !== "string" || !isStringList(value.aspects, 8)) return false;
  return (
    Array.isArray(value.cards) &&
    value.cards.length <= 400 &&
    value.cards.every(
      (line) =>
        isRecord(line) &&
        typeof line.cardId === "string" &&
        typeof line.quantity === "number" &&
        Number.isInteger(line.quantity) &&
        line.quantity >= 0 &&
        line.quantity <= 99,
    ) &&
    (value.identityPrinting === undefined || typeof value.identityPrinting === "string")
  );
}

/** Common checks: the run, the revision, and that `sender` may act for `seatId`. */
function authorise(
  ctx: BetweenValidateContext,
  sender: string,
  msg: { readonly runId: string; readonly rev: number; readonly seat: string },
): BetweenVerdict<{ readonly seatNumber: number }> {
  if (!isRecord(msg) || typeof msg.seat !== "string") return refuse("illegal", "That request is malformed.");
  if (msg.runId !== ctx.runId) return refuse("stale", "This message is for another campaign run.");
  if (msg.rev !== betweenRevOf(ctx.record)) return refuse("stale", "The campaign has moved on; reloading its state.");
  const seat = ctx.record.seats.find((candidate) => campaignSeatId(candidate.seatNumber) === msg.seat);
  if (!seat) return refuse("not-yours", "That seat is not in this campaign.");
  const holder = ctx.holders.find((candidate) => candidate.seatNumber === seat.seatNumber);
  const heldBySender = holder?.holder === sender;
  const hostCovers = ctx.hostId === sender && (holder === undefined || holder.holder === null || holder.away);
  if (!heldBySender && !hostCovers) return refuse("not-yours", "That seat belongs to another player.");
  return { ok: true, seatNumber: seat.seatNumber };
}

/** Whether the picks name each option at most once and stay inside the choice's bounds. */
const boundedPicks = (choice: CampaignPendingChoice, picked: readonly string[]): boolean => {
  if (new Set(picked).size !== picked.length) return false;
  const max = choice.maxSelections ?? Math.min(choice.count, choice.options.length);
  const min = choice.minSelections ?? (choice.optional ? 0 : Math.min(choice.count, choice.options.length));
  return picked.length >= min && picked.length <= max;
};

/** A guest's answer to a pending choice: an `eachSeat` question for its own seat, or a first-player question it holds. */
export function validateBetweenAnswer(
  ctx: BetweenValidateContext,
  sender: string,
  msg: CampaignAnswerMsg,
): BetweenVerdict<{ readonly answer: CampaignChoiceAnswer; readonly choice: CampaignPendingChoice }> {
  const who = authorise(ctx, sender, msg);
  if (!who.ok) return who;
  if (typeof msg.key !== "string" || !isStringList(msg.picked)) return refuse("illegal", "That answer is malformed.");
  const entry = ctx.pending.find((candidate) => betweenKeyOf(candidate.choice) === msg.key);
  if (!entry) return refuse("not-offered", "That question is not open.");
  // An exclusive question is judged on what this seat is offered: a pick another seat holds is gone (`takenByAnother`).
  const choice = betweenOfferedChoice(ctx.pending, entry);
  if (choice.chooser === "eachSeat") {
    if (choice.seatNumber !== who.seatNumber) return refuse("not-yours", "That question is another hero's.");
    if (entry.picked != null) return refuse("stale", "That question is already answered.");
    const open = betweenPromptsOf(
      ctx.pending,
      ctx.record.seats.map((seat) => seat.seatNumber),
    ).find((prompt) => prompt.key === msg.key);
    if (!open?.open) return refuse("not-offered", "That question is not open for your hero yet.");
  } else if (choice.chooser === "firstPlayer") {
    if (ctx.firstPlayerSeat !== who.seatNumber) return refuse("not-yours", "The first player answers that question.");
    if (ctx.lockedProposals.includes(msg.key)) return refuse("stale", "That question is already locked.");
  } else {
    return refuse("not-yours", "The host answers group questions.");
  }
  const answer: CampaignChoiceAnswer = {
    instructionId: choice.instructionId,
    slot: choice.slot,
    seatNumber: choice.seatNumber,
    picked: [...msg.picked],
  };
  if (!boundedPicks(choice, answer.picked) || !offersAnswer(choice, answer))
    return refuse("illegal", "That pick is not one of the options offered.");
  return { ok: true, answer, choice };
}

/** A guest's claimed lifts, checked for shape and cut to what a pack could grant; no claim (an older client) is none. */
function liftsOf(
  ctx: BetweenValidateContext,
  deck: RoomDeck,
): { readonly ok: true; readonly lifts?: DeckLiftSettings } | { readonly ok: false; readonly problem: string } {
  const claimed = (deck as { deckLifts?: unknown }).deckLifts;
  const problem = deckLiftSettingsProblem(claimed);
  if (problem !== null) return { ok: false, problem: `The deck's availability settings ${problem}.` };
  const lifts = ctx.judge.clampLifts?.(claimed as DeckLiftSettings | undefined);
  return lifts ? { ok: true, lifts } : { ok: true };
}

/** A `RoomDeck` as the engine's `DeckContents`. */
export function deckContentsOfRoomDeck(deck: RoomDeck): DeckContents & { readonly identityPrinting?: string } {
  return {
    identityCardId: cardId(deck.hero),
    aspects: deck.aspects as unknown as DeckContents["aspects"],
    cards: deck.cards.map((line) => ({ cardId: cardId(line.cardId), quantity: line.quantity })),
    ...(deck.identityPrinting ? { identityPrinting: deck.identityPrinting } : {}),
  } as DeckContents & { readonly identityPrinting?: string };
}

/**
 * The deck an edit was taken from, as its sender says: provenance for the seat holder's own stats, never a rule input.
 * `byHost`: the host covering an empty or away seat, with a deck of their own.
 */
const sourceOf = (deck: RoomDeck, byHost: boolean): SeatDeckSource | null => {
  const id: unknown = deck.deckId;
  const name: unknown = deck.name;
  if (typeof id !== "string" || id.length === 0 || id.length > 64) return null;
  return {
    deckId: id,
    ...(typeof name === "string" && name.length > 0 ? { deckName: name.slice(0, 80) } : {}),
    ...(byHost ? { fromHost: true as const } : {}),
  };
};

/** What the host applies for an accepted edit. */
export type BetweenEditApply =
  | {
      readonly kind: "deck";
      readonly seatNumber: number;
      readonly deck: DeckContents;
      /** The guest's accepted lifts, `{}` for none: what the host records on the seat (`CampaignRecord.seatLifts`). */
      readonly deckLifts: DeckLiftSettings;
      /** The deck the guest took it from, by the id and name it sent; null when it sent no id. */
      readonly source: SeatDeckSource | null;
    }
  | { readonly kind: "reward"; readonly seatNumber: number; readonly cardId: string; readonly included: boolean }
  | {
      readonly kind: "switch";
      readonly seatNumber: number;
      readonly deck: DeckContents;
      readonly offer: HeroSwitchOffer;
      readonly deckLifts: DeckLiftSettings;
      readonly source: SeatDeckSource | null;
    }
  | { readonly kind: "freeze"; readonly seatNumber: number };

/**
 * A guest's deck, reward, hero-switch or freeze edit. Refused while an issue is composed (as the service refuses), a deck
 * edit of another identity (MC10 p. 3), a switch the box did not offer the seat, a freeze the box does not offer. A legal
 * deck edit applies at once (owner default A); the host's driver calls `setSeatDeck` / `switchSeatHero` / the others.
 */
export function validateBetweenEdit(
  ctx: BetweenValidateContext,
  sender: string,
  msg: CampaignEditMsg,
): BetweenVerdict<{ readonly apply: BetweenEditApply }> {
  const who = authorise(ctx, sender, msg);
  if (!who.ok) return who;
  const seatNumber = who.seatNumber;
  const seat = ctx.record.seats.find((candidate) => candidate.seatNumber === seatNumber)!;
  if (ctx.record.attempt)
    return refuse("illegal", "An issue is already composed; edits wait until after it is played.");
  const payload: unknown = msg.payload;
  switch (msg.edit) {
    case "deck": {
      if (!isRoomDeckShape(payload)) return refuse("illegal", "That deck is malformed.");
      if (msg.payload.hero !== (seat.identityCardId as string))
        return refuse("illegal", "A campaign hero cannot change (MC10 p. 3).");
      const deck = deckContentsOfRoomDeck(msg.payload);
      const lifts = liftsOf(ctx, msg.payload);
      if (!lifts.ok) return refuse("illegal", lifts.problem);
      const problem = ctx.judge.deck(seatNumber, deck, lifts.lifts);
      return problem
        ? refuse("illegal", problem)
        : {
            ok: true,
            apply: {
              kind: "deck",
              seatNumber,
              deck,
              deckLifts: lifts.lifts ?? {},
              source: sourceOf(msg.payload, sender === ctx.hostId),
            },
          };
    }
    case "reward": {
      if (!isRecord(payload) || typeof payload.cardId !== "string" || typeof payload.included !== "boolean")
        return refuse("illegal", "That reward change is malformed.");
      const grant = seat.grants.find((candidate) => (candidate.cardId as string) === msg.payload.cardId);
      if (!grant || grant.optional !== true)
        return refuse("not-offered", "That card is not an optional reward of yours.");
      return {
        ok: true,
        apply: { kind: "reward", seatNumber, cardId: msg.payload.cardId, included: msg.payload.included },
      };
    }
    case "switch": {
      if (!isRoomDeckShape(payload)) return refuse("illegal", "That deck is malformed.");
      const offers = heroSwitchOffersOf(ctx.record as never, seatNumber, ctx.pool ?? []);
      const offer = offers.find((candidate) => (candidate.identityCardId as string) === msg.payload.hero);
      if (!offer) return refuse("not-offered", "The campaign does not offer that hero switch.");
      const deck = deckContentsOfRoomDeck(msg.payload);
      const lifts = liftsOf(ctx, msg.payload);
      if (!lifts.ok) return refuse("illegal", lifts.problem);
      const problem = ctx.judge.switched(seatNumber, deck, lifts.lifts);
      return problem
        ? refuse("illegal", problem)
        : {
            ok: true,
            apply: {
              kind: "switch",
              seatNumber,
              deck,
              offer,
              deckLifts: lifts.lifts ?? {},
              source: sourceOf(msg.payload, sender === ctx.hostId),
            },
          };
    }
    case "freeze":
      if (deckFreezePolicyOf(ctx.record.campaignId as string) !== "optional")
        return refuse("not-offered", "This campaign does not offer a deck freeze.");
      if ((ctx.record.deckFreezeOptIns ?? []).includes(seatNumber))
        return refuse("stale", "Your deck is already frozen.");
      if (ctx.freezeEligible && !ctx.freezeEligible(seatNumber))
        return refuse("not-offered", "A deck freeze is not offered yet.");
      return { ok: true, apply: { kind: "freeze", seatNumber } };
    default:
      return refuse("illegal", "That edit is not known.");
  }
}

/** A guest's advisory mark on an open, unlocked proposal. */
export function validateBetweenMark(
  ctx: BetweenValidateContext,
  sender: string,
  msg: CampaignMarkMsg,
): BetweenVerdict<{ readonly seatNumber: number }> {
  const who = authorise(ctx, sender, msg);
  if (!who.ok) return who;
  if (typeof msg.proposalKey !== "string") return refuse("illegal", "That mark is malformed.");
  const entry = ctx.pending.find((candidate) => betweenKeyOf(candidate.choice) === msg.proposalKey);
  if (!entry || entry.choice.chooser === "eachSeat") return refuse("not-offered", "That is not a group proposal.");
  if (ctx.lockedProposals.includes(msg.proposalKey)) return refuse("stale", "That proposal is already locked.");
  if (msg.mark !== "fine" && msg.mark !== "wait") return refuse("illegal", "A mark is fine or wait.");
  return { ok: true, seatNumber: who.seatNumber };
}
