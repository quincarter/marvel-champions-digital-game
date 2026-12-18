/**
 * The deck-edit gate (docs/campaign-mode-design.md §10.2, `campaign-deck-edit-model.ts`): a campaign seat's deck,
 * as the builder screen shows it — wrapping `validateDeck(deck, pool, { campaign })` rather than re-deriving any
 * of its verdicts, and marking which rows are campaign grants and whether editing is frozen at all.
 *
 * **Assembling `CampaignDeckContext` is this module's other half.** `@mc/engine` holds neither a box name nor a
 * campaign log (design §8's own header: the engine "holds neither and never names a box"), so a caller supplies
 * the `@mc/content` `Campaign` record and the seat's `CampaignLog` column, and `campaignDeckContextOf` folds them
 * into the shape `validateDeck` reads. `frozenNonCampaignCards` (MC16 p. 5 / MC27 p. 6) has no generic source in
 * `CampaignLog` — it is a box's own rule about *when* a deck freezes, not campaign state — so it is an explicit,
 * optional input here; MC10 never freezes a deck, so its own tests never pass one.
 */
import {
  grantDeckSizesOf,
  includedGrantsOf,
  setCampaignGrantLeftOut,
  validateDeck,
  type CampaignDefinition,
  type CampaignDeckContext,
  type CampaignGrant,
  type CampaignLog,
  type DeckLiftSettings,
  type DeckValidation,
} from "@mc/engine";
import type { AnyCard, Campaign, CardId, DeckCardEntry, DeckContents } from "@mc/content";
import type { DeckStatus } from "./deck-status.js";

/** Assembles the campaign half of `DeckContext` from a `Campaign` content record and a seat's log column. */
export function campaignDeckContextOf(
  campaign: Campaign,
  log: CampaignLog,
  seatNumber: number,
  options: { readonly frozenNonCampaignCards?: readonly DeckCardEntry[] } = {},
): CampaignDeckContext {
  const seat = log.seats.find((candidate) => candidate.seatNumber === seatNumber);
  if (!seat) throw new Error(`campaign ${log.campaignId} has no seat ${seatNumber}`);
  // The run's other heroes, for the Team-Up replacement between scenarios (RRG 1.8 p. 50).
  const teammates = log.seats.filter((other) => other.seatNumber !== seatNumber).map((other) => other.identityCardId);
  return {
    campaignId: log.campaignId as string,
    campaignSetIds: [...campaign.campaignSetIds, ...(campaign.perSeatSetIds ?? [])],
    identityCardId: seat.identityCardId,
    ...(teammates.length > 0 ? { teammateIdentityIds: teammates } : {}),
    ...grantFieldsOf(seat.grants),
    removedFromCampaign: log.removedFromCampaign,
    ...(campaign.prohibited?.cardIds ? { prohibitedCardIds: campaign.prohibited.cardIds } : {}),
    ...(campaign.prohibited?.encounterSetIds ? { prohibitedEncounterSetIds: campaign.prohibited.encounterSetIds } : {}),
    ...(options.frozenNonCampaignCards ? { frozenNonCampaignCards: options.frozenNonCampaignCards } : {}),
  };
}

/**
 * The context fields that follow from a seat's grants: the copies the deck holds (a reward left out is none of them,
 * `includedGrantsOf`), the deck-size rules and the rewards the player may leave out. `campaignDeckContextOf` builds
 * them from the log; a builder screen that flips a reward rebuilds them from its own grants.
 */
function grantFieldsOf(
  grants: readonly CampaignGrant[],
): Pick<CampaignDeckContext, "grantedCardIds" | "grantDeckSizes" | "optionalGrantCardIds"> {
  const included = includedGrantsOf(grants);
  const optional = included.filter((grant) => grant.optional === true).map((grant) => grant.cardId);
  const sizes = grantDeckSizesOf(grants);
  return {
    grantedCardIds: included.map((grant) => grant.cardId),
    // MC45 p. 24: a reward that counts toward the 50 and not the 40 (owner decision, 2026-10-08) is told to
    // `validateDeck`; absent for every earlier box.
    ...(sizes.length > 0 ? { grantDeckSizes: sizes } : {}),
    // MC45 p. 24, "They may include 1 copy of that card in their deck": the copies the player may leave out.
    ...(optional.length > 0 ? { optionalGrantCardIds: optional } : {}),
  };
}

/** `context` again after the seat's grants changed (a reward put in or left out): only the grant-derived fields move. */
export function campaignDeckContextWithGrants(
  context: CampaignDeckContext,
  grants: readonly CampaignGrant[],
): CampaignDeckContext {
  const { grantedCardIds: _g, grantDeckSizes: _s, optionalGrantCardIds: _o, ...rest } = context;
  return { ...rest, ...grantFieldsOf(grants) };
}

/**
 * Which boxes freeze deck customization at all, and when (`docs/campaign-mode-design.md` §"Changes to the
 * existing checks": "MC16 p. 5 (mandatory) / MC27 p. 6 (optional)" — no generic signal in `CampaignLog` says this,
 * it is each box's own printed rule, so it stays a short lookup here rather than a per-campaign `if` in a scene.
 * `"mandatory"` freezes automatically once an expert-mode run has played its first scenario; a box with no entry
 * (MC10, and every box not yet in this table) never freezes. `"optional"` (MC27 p. 6, "(Optional) Once a player
 * starts an expert campaign, they cannot add, remove, or change …") only freezes once the seat has opted in
 * (`deckFreezeOptedIn`) — the printed rule is a group's own house-rule-shaped choice, not automatic, so a caller
 * must supply that choice; see `campaign/deck-freeze-choice.ts` for where the client persists it.
 */
const DECK_FREEZE_POLICY: Readonly<Record<string, "mandatory" | "optional">> = {
  gmw: "mandatory",
  sm: "optional",
};

/** Whether `log.campaignId` even has a deck-freeze rule (mandatory or optional) to ask about at all. */
export function deckFreezePolicyOf(campaignId: string): "mandatory" | "optional" | null {
  return DECK_FREEZE_POLICY[campaignId] ?? null;
}

/**
 * MC16 p. 5 (mandatory) / MC27 p. 6 (optional): "Once a player starts an expert campaign, they cannot add, remove,
 * or change the aspect and/or basic cards in their deck … for the remainder of the campaign." — snapshotted from
 * the stored run itself, never guessed: `history`'s very first entry's `logBefore` is the log exactly as it stood
 * before that node's own setup instructions ran (`CampaignHistoryEntry.logBefore`'s own doc comment), i.e. the deck
 * the seat started the campaign with, before any between-games edit ever touched it. Null when the box doesn't
 * freeze, the run isn't in expert mode, scenario 1 hasn't been attempted yet (nothing to freeze against), or
 * (`"optional"` policy only) the seat hasn't opted in.
 */
export function frozenNonCampaignCardsOf(
  definition: CampaignDefinition,
  log: CampaignLog,
  seatNumber: number,
  deckFreezeOptedIn = false,
): readonly DeckCardEntry[] | null {
  const policy = DECK_FREEZE_POLICY[log.campaignId as string];
  if (policy === undefined) return null;
  if (policy === "optional" && !deckFreezeOptedIn) return null;
  if (!log.modes.campaign?.expertCampaign) return null;
  const firstNodeId = definition.graph.kind === "linear" ? definition.graph.nodes[0]?.id : undefined;
  if (!firstNodeId) return null;
  const opening = log.history.find((entry) => entry.nodeId === firstNodeId);
  if (!opening) return null;
  const seat = opening.logBefore.seats.find((candidate) => candidate.seatNumber === seatNumber);
  return seat ? seat.deck.cards : null;
}

export interface CampaignDeckEditRow {
  readonly cardId: CardId;
  readonly quantity: number;
  /**
   * True for a line the campaign granted and the player must keep (MC10 p. 3): not editable in the sense the player
   * chose it. False for a reward the player may leave out (`rewardCopies`), whose line can be changed.
   */
  readonly locked: boolean;
  readonly lockedReason: string | null;
  /**
   * How many copies of a `locked` line are the campaign's must-keep grants (MC10 p. 3); the rest are the player's own and
   * can be cut (issue #1150: a loaded deck may hold its own copies of a granted title). Absent: the whole line, as a row
   * built before this field read.
   */
  readonly keptCopies?: number;
  /**
   * How many copies of this line are a campaign reward the player may leave out (MC45 p. 24, "They may include 1
   * copy of that card in their deck"); 0 for every other line. The other copies of the line are the player's own.
   */
  readonly rewardCopies: number;
  /** What a reward line says about itself (`REWARD_ROW_NOTE`), or null. */
  readonly rewardNote: string | null;
  /** True for a line RRG 1.8 p. 29 removed from the campaign, or one MC27 p. 4's `Campaign.prohibited.cardIds` names — refused, and the deck should say why. */
  readonly refused: boolean;
  /** `validateDeck`'s own `campaign_removed_card`/`campaign_prohibited_card` message for this card, or null when the line isn't refused. */
  readonly refusedReason: string | null;
  /**
   * The printed name of the face this grant is on (MC10 p. 12's "Improved" side, MC27 p. 22's Enhanced side),
   * or null for a grant still on its front face (every non-granted row, and most grants). `CampaignGrant.face`
   * straight through — this module never decides *which* face a card is on, only carries the log's own mark.
   */
  readonly face: string | null;
}

/** One reward the seat chose (an optional grant), in or out of the deck: what a "Rewards" strip shows and toggles. */
export interface CampaignDeckRewardRow {
  readonly cardId: CardId;
  /** Whether the copy is in the deck now (`CampaignGrant.leftOut` is not set). */
  readonly included: boolean;
  readonly status: string;
  /** The button that flips `included` through `setRewardIncluded`. */
  readonly toggleLabel: string;
}

export interface CampaignDeckEditModel {
  readonly validation: DeckValidation;
  readonly rows: readonly CampaignDeckEditRow[];
  /**
   * The seat's rewards, in grant order, whether or not each is in the deck: a reward left out has no row, so this is
   * the only place it can be put back. Empty for a box with no optional grant, or when `grants` was not passed.
   */
  readonly rewards: readonly CampaignDeckRewardRow[];
  /** True once `frozenNonCampaignCards` is set — MC16 p. 5 (mandatory) / MC27 p. 6 (optional). */
  readonly editingDisabled: boolean;
  readonly editingDisabledReason: string | null;
}

const GRANT_REASON = "Added by the campaign — does not count toward deck size";
/** MC45 p. 24 and the owner decisions of 2026-10-08: a reward is not one of the 40, is one of the 50, and is optional. */
export const REWARD_ROW_NOTE = "Campaign reward. Not one of your 40 cards; one of your 50.";
export const REWARD_STATUS_IN = "In your deck";
export const REWARD_STATUS_OUT = "Left out of your deck";
export const REWARD_LEAVE_OUT_LABEL = "Leave out";
export const REWARD_ADD_LABEL = "Add to deck";
const FROZEN_REASON = "Your deck is frozen for the rest of the campaign; only campaign-granted cards can change.";

/**
 * Card ids RRG 1.8 p. 29 removed from `context` **by face** (a removal naming the other face of a double-sided
 * card leaves the front, and so the deck line, usable — ruling April 30, 2026 (4) answer 2) — the same test
 * `validateDeck`'s own `isRemovedFromCampaign` applies, read here so a builder screen can keep a removed card out
 * of what it offers to *add*, not only flag it once it's already in the deck.
 */
export function removedFromCampaignCardIds(context: CampaignDeckContext): ReadonlySet<CardId> {
  return new Set(
    (context.removedFromCampaign ?? []).filter((face) => face.face === undefined).map((face) => face.cardId),
  );
}

/**
 * `context.prohibitedCardIds` (MC27 p. 4: Venom the ally 27190, Symbiote Suit 27191), read here for the same reason
 * `removedFromCampaignCardIds` is: so a builder screen can keep a prohibited card out of what it offers to *add*,
 * not only flag it once it is already in the deck (a stale save from before the campaign prohibited it, or one
 * imported from outside the campaign editor).
 */
export function prohibitedCampaignCardIds(context: CampaignDeckContext): ReadonlySet<CardId> {
  return new Set((context.prohibitedCardIds ?? []) as readonly CardId[]);
}

/** `validateDeck` in campaign context, plus the row-level marks a builder screen needs but `DeckValidation` doesn't carry. */
export function campaignDeckEditModel(
  deck: DeckContents,
  pool: readonly AnyCard[] | Readonly<Record<string, AnyCard>>,
  context: CampaignDeckContext,
  /** This seat's own `CampaignGrant`s, for `CampaignDeckEditRow.face` — `CampaignDeckContext.grantedCardIds` is ids only (design: face is a display fact, not a legality one). Omit outside campaign mode or when no grant is ever flipped. */
  grants: readonly CampaignGrant[] = [],
  /** The verdict already worked out (the deck builder has the pool worker do it); omitted, it is worked out here. */
  verdict?: DeckValidation,
  /** The player's deck builder lifts the verdict is worked out under when it is not given (issue #1443 §1). */
  lifts?: DeckLiftSettings,
): CampaignDeckEditModel {
  const validation = verdict ?? validateDeck(deck, pool, { campaign: context, ...(lifts ? { lifts } : {}) });
  const countOf = (ids: readonly string[] | undefined, cardId: string): number =>
    (ids ?? []).filter((id) => id === cardId).length;
  /** The copies of a line that are a reward the player may leave out: never more than the line holds. */
  const rewardCopiesOf = (cardId: string, quantity: number): number =>
    Math.min(quantity, countOf(context.optionalGrantCardIds, cardId));
  /** The copies of a line the campaign granted and that must stay (MC10 p. 3): a line holding any is `locked`. */
  const mustKeepCopies = (cardId: string, quantity: number): number =>
    Math.min(
      quantity,
      Math.max(0, countOf(context.grantedCardIds, cardId) - countOf(context.optionalGrantCardIds, cardId)),
    );
  const faceByCardId = new Map(
    grants.filter((grant) => grant.face !== undefined).map((grant) => [grant.cardId, grant.face!]),
  );
  const refusedReasonByCardId = new Map<string, string>();
  if (!validation.ok) {
    for (const problem of validation.problems) {
      if (problem.code !== "campaign_removed_card" && problem.code !== "campaign_prohibited_card") continue;
      for (const cardId of problem.cardIds) refusedReasonByCardId.set(cardId as string, problem.message);
    }
  }
  const rows: readonly CampaignDeckEditRow[] = deck.cards.map((line) => {
    const refusedReason = refusedReasonByCardId.get(line.cardId as string) ?? null;
    const keptCopies = mustKeepCopies(line.cardId, line.quantity);
    const locked = keptCopies > 0;
    const rewardCopies = rewardCopiesOf(line.cardId, line.quantity - keptCopies);
    return {
      cardId: line.cardId,
      quantity: line.quantity,
      locked,
      lockedReason: locked ? GRANT_REASON : null,
      keptCopies,
      rewardCopies,
      rewardNote: rewardCopies > 0 ? REWARD_ROW_NOTE : null,
      refused: refusedReason !== null,
      refusedReason,
      face: faceByCardId.get(line.cardId) ?? null,
    };
  });
  const rewards: readonly CampaignDeckRewardRow[] = grants
    .filter((grant) => grant.optional === true)
    .map((grant) => {
      const included = grant.leftOut !== true;
      return {
        cardId: grant.cardId,
        included,
        status: included ? REWARD_STATUS_IN : REWARD_STATUS_OUT,
        toggleLabel: included ? REWARD_LEAVE_OUT_LABEL : REWARD_ADD_LABEL,
      };
    });
  const editingDisabled = context.frozenNonCampaignCards !== undefined;
  return { validation, rows, rewards, editingDisabled, editingDisabledReason: editingDisabled ? FROZEN_REASON : null };
}

/** A seat's deck and grants after a reward was put in or left out: what the campaign log is to store. */
export interface RewardInclusionEdit {
  readonly deck: DeckContents;
  readonly grants: readonly CampaignGrant[];
}

/**
 * Puts a reward in the deck or leaves it out (MC45 p. 24: "They may include 1 copy of that card in their deck for the
 * rest of the campaign"; owner decision, 2026-10-08: choosing the reward is mandatory, including it is not). The
 * grant stays in the log either way; `CampaignGrant.leftOut` and the deck line change together, so the list never
 * holds a reward the log says is out. Changes one optional grant of `cardId` at a time, and returns its inputs
 * unchanged when there is none in the other state.
 */
export function setRewardIncluded(
  deck: DeckContents,
  grants: readonly CampaignGrant[],
  cardId: CardId,
  included: boolean,
): RewardInclusionEdit {
  const index = grants.findIndex(
    (grant) => grant.cardId === cardId && grant.optional === true && (grant.leftOut === true) === included,
  );
  if (index < 0) return { deck, grants };
  // The engine changes the flag and the list together (and checks they agree); it reads a log, so give it a one-seat
  // log made of the pair. Taking a copy off needs a line to take it from.
  if (!included && !deck.cards.some((entry) => entry.cardId === cardId)) return { deck, grants };
  const edit = { id: "reward-edit", seats: [{ seatNumber: 0, deck, grants }] } as unknown as CampaignLog;
  const seat = setCampaignGrantLeftOut(edit, 0, index, !included).seats[0];
  return seat ? { deck: seat.deck, grants: seat.grants } : { deck, grants };
}

/**
 * The grants after the player edited the deck list by hand: a reward whose copy is no longer in the list is marked
 * left out, so the log agrees with the deck. A line holds its must-keep granted copies first, then its rewards; the
 * rewards the line is too short for are the ones left out. Never puts a reward back (`setRewardIncluded` does), and
 * returns `grants` itself when nothing changed.
 */
export function reconcileRewards(deck: DeckContents, grants: readonly CampaignGrant[]): readonly CampaignGrant[] {
  const room = new Map<string, number>();
  for (const line of deck.cards) room.set(line.cardId, (room.get(line.cardId) ?? 0) + line.quantity);
  for (const grant of grants) {
    if (grant.optional === true || grant.leftOut === true) continue;
    room.set(grant.cardId, (room.get(grant.cardId) ?? 0) - 1);
  }
  let changed = false;
  const next = grants.map((grant) => {
    if (grant.optional !== true || grant.leftOut === true) return grant;
    const left = room.get(grant.cardId) ?? 0;
    if (left > 0) {
      room.set(grant.cardId, left - 1);
      return grant;
    }
    changed = true;
    return { ...grant, leftOut: true as const };
  });
  return changed ? next : grants;
}

/** `model.rows` split into what counts toward deck size and what's pinned — MC10 p. 3: "Cards added to the deck as part of a campaign do not count toward a player's minimum or maximum deck size." */
export interface CampaignDeckSizeSplit {
  /** The sum of every non-granted line's quantity — what a player-facing "N cards" figure should read. */
  readonly counted: number;
  /** The sum of every granted line's quantity — cards pinned into the deck outside that count. */
  readonly pinned: number;
  /**
   * The reward copies in the deck (MC45 p. 24): not among `counted`, because a deck needs 40 cards besides them, and
   * not `pinned`, because the player may leave them out. They do count toward the 50 (owner decision, 2026-10-08).
   */
  readonly rewards: number;
}

/**
 * `model`'s deck-size split, the same way the Briefing's own "N cards + M pinned" reads it
 * (`campaign-briefing-model.ts`'s `deckRowsOf`): a whole line counts as pinned once its card is one the campaign
 * granted, never split copy-by-copy — so this screen's count always agrees with the Briefing's for the same seat.
 */
export function campaignDeckSizeSplit(model: CampaignDeckEditModel): CampaignDeckSizeSplit {
  let counted = 0;
  let pinned = 0;
  let rewards = 0;
  for (const row of model.rows) {
    // The campaign's must-keep copies are pinned; the player's own copies of the same title count (validateDeck agrees).
    const kept = row.locked ? (row.keptCopies ?? row.quantity) : 0;
    pinned += kept;
    counted += row.quantity - kept - row.rewardCopies;
    rewards += row.rewardCopies;
  }
  return { counted, pinned, rewards };
}

/**
 * A seat's stored deck split for the Briefing's and the Dossier's "N + M pinned": the cards that count toward the 40,
 * and the campaign's copies beside them, copy by copy as `validateDeck` counts them: each must-keep grant and each
 * reward (MC45 p. 24) still in the deck pins one copy, so the player's own copies of the same title still count (issue
 * #1150), and a reward left out of the deck pins nothing.
 */
export function seatDeckSizeSplit(seat: {
  readonly deck: Pick<DeckContents, "cards">;
  readonly grants: readonly CampaignGrant[];
}): { readonly counted: number; readonly pinned: number } {
  const included = includedGrantsOf(seat.grants);
  let counted = 0;
  let pinned = 0;
  for (const line of seat.deck.cards) {
    const campaignCopies = Math.min(line.quantity, included.filter((grant) => grant.cardId === line.cardId).length);
    pinned += campaignCopies;
    counted += line.quantity - campaignCopies;
  }
  return { counted, pinned };
}

/** What Deck check shows of a deck the campaign judges: its count in words, the cards that count, and the status. */
export interface CampaignDeckVerdict {
  readonly count: string;
  readonly counted: number;
  readonly status: DeckStatus;
}

/** `model`'s verdict for Deck check: the campaign's rules decide, not a loose deck's. */
export function campaignDeckVerdictOf(model: CampaignDeckEditModel): CampaignDeckVerdict {
  const split = campaignDeckSizeSplit(model);
  return {
    count: campaignDeckSizeLabel(split),
    counted: split.counted,
    status: model.validation.ok ? { text: "Legal", tone: "legal" } : { text: "Illegal", tone: "illegal" },
  };
}

/** Whether the campaign refuses adding this line's card, for any way of adding it: the pool's "+", or a suggestion. */
export function campaignRefusesAdd(row: CampaignDeckEditRow | null, frozen: boolean): boolean {
  return frozen || (row?.refused ?? false);
}

/** Whether the campaign refuses taking a copy off this line: only its must-keep granted copies are left, or a frozen deck. */
export function campaignRefusesCut(row: CampaignDeckEditRow | null, frozen: boolean): boolean {
  return frozen || (row !== null && row.locked && row.quantity <= (row.keptCopies ?? row.quantity));
}

/** The deck builder's count in words: "40 cards", "40 cards + 2 pinned", "40 cards + 1 reward". */
export function campaignDeckSizeLabel(split: CampaignDeckSizeSplit): string {
  const pinned = split.pinned > 0 ? ` + ${split.pinned} pinned` : "";
  const rewards = split.rewards > 0 ? ` + ${split.rewards} ${split.rewards === 1 ? "reward" : "rewards"}` : "";
  return `${split.counted} cards${pinned}${rewards}`;
}

/**
 * Another deck loaded over a campaign seat's deck between games (issue #1150): MC10 p. 3 lets each player "change aspects
 * and alter the contents of their deck" between scenarios, so the loaded deck's aspects and cards replace the seat's own.
 * The campaign's copies in `current` carry over on top of the loaded deck's own copies of their titles, because "Cards
 * added to the deck as part of a campaign" stay for the rest of the campaign (MC10 p. 3): one copy per included grant
 * (a must-keep grant or a reward still in the deck), never the player's own copies of that title, so a `thisGame` role
 * card (MC32 p. 5) expiring later never takes a loaded copy with it. A reward left out stays out. The identity is the
 * seat's, whatever `loaded` says (a campaign identity is locked).
 */
export function loadIntoCampaignSeat(
  current: DeckContents,
  loaded: Pick<DeckContents, "aspects" | "cards">,
  grants: readonly CampaignGrant[],
): DeckContents {
  return {
    identityCardId: current.identityCardId,
    aspects: [...loaded.aspects],
    cards: withCopies(loaded.cards, beforeLoadOf(current, grants).campaignCopies),
  };
}

/**
 * "My deck before the load" (issue #1150): the draft's own cards (`deck`, without the campaign's copies) and the
 * campaign's copies the draft held then (`campaignCopies`, one per included grant of the title, at most the copies it
 * had: an optional reward the player cut stays cut), with the grants as they stood (`grants`). Reward choices are
 * stored at once, so `campaignCopiesNow` follows any made since; the draft's other edits are only ever its own.
 */
export interface BeforeLoad<T extends Pick<DeckContents, "aspects" | "cards">> {
  readonly deck: T;
  readonly campaignCopies: readonly DeckCardEntry[];
  readonly grants: readonly CampaignGrant[];
  /** The campaign's copies the latest load put in the draft, and the grants then: what the next load carries on from. */
  readonly carried: Pick<BeforeLoad<T>, "campaignCopies" | "grants">;
  /**
   * Rewards the loads left out in the builder because the draft had cut them (`rewardsCutByLoad`), one entry per copy,
   * less any the player has put back since (`unmarkLoadCut`): only the builder holds these, and undo takes them back.
   */
  readonly loadCut: readonly CardId[];
}

const includedCounts = (grants: readonly CampaignGrant[]): Map<string, number> => {
  const counts = new Map<string, number>();
  for (const grant of includedGrantsOf(grants))
    counts.set(grant.cardId as string, (counts.get(grant.cardId as string) ?? 0) + 1);
  return counts;
};

/** The draft as it stands before a load, split into its own cards and the campaign's copies. */
export function beforeLoadOf<T extends Pick<DeckContents, "aspects" | "cards">>(
  deck: T,
  grants: readonly CampaignGrant[],
): BeforeLoad<T> {
  const granted = includedCounts(grants);
  const own: DeckCardEntry[] = [];
  const campaignCopies: DeckCardEntry[] = [];
  for (const line of deck.cards) {
    const kept = Math.min(line.quantity, granted.get(line.cardId as string) ?? 0);
    if (kept > 0) campaignCopies.push({ ...line, quantity: kept });
    if (line.quantity > kept) own.push({ ...line, quantity: line.quantity - kept });
  }
  return {
    deck: { ...deck, cards: own },
    campaignCopies,
    grants: [...grants],
    carried: { campaignCopies, grants: [...grants] },
    loadCut: [],
  };
}

/**
 * Another load over a draft already loaded once: the campaign's copies it carries are the last load's, moved by reward
 * choices since and capped at the copies the draft still holds (a reward cut after that load stays cut). Returns the
 * copies and the snapshot to keep, whose `deck` and `campaignCopies` (for "My deck before the load") never change.
 */
export function reloadCopies<T extends Pick<DeckContents, "aspects" | "cards">>(
  before: BeforeLoad<T>,
  draft: readonly DeckCardEntry[],
  grants: readonly CampaignGrant[],
): { readonly copies: DeckCardEntry[]; readonly before: BeforeLoad<T> } {
  const held = new Map<string, number>();
  for (const line of draft) held.set(line.cardId as string, (held.get(line.cardId as string) ?? 0) + line.quantity);
  const copies = campaignCopiesNow(before.carried, grants)
    .map((line) => ({ ...line, quantity: Math.min(line.quantity, held.get(line.cardId as string) ?? 0) }))
    .filter((line) => line.quantity > 0);
  return { copies, before: { ...before, carried: { campaignCopies: copies, grants: [...grants] } } };
}

/**
 * The campaign's copies a loaded or restored deck carries: the draft's own from before the load, moved by each reward
 * included (+1) or left out (-1) since, never below none.
 */
export function campaignCopiesNow(
  before: { readonly campaignCopies: readonly DeckCardEntry[]; readonly grants: readonly CampaignGrant[] },
  grants: readonly CampaignGrant[],
): DeckCardEntry[] {
  const then = includedCounts(before.grants);
  const now = includedCounts(grants);
  const copies = new Map<string, number>();
  for (const line of before.campaignCopies)
    copies.set(line.cardId as string, (copies.get(line.cardId as string) ?? 0) + line.quantity);
  for (const id of new Set([...then.keys(), ...now.keys()]))
    copies.set(id, Math.max(0, (copies.get(id) ?? 0) + (now.get(id) ?? 0) - (then.get(id) ?? 0)));
  return [...copies]
    .filter(([, quantity]) => quantity > 0)
    .map(([cardId, quantity]) => ({ cardId: cardId as CardId, quantity }));
}

/** `cards` with `extra` added on top, line by line. */
export function withCopies(cards: readonly DeckCardEntry[], extra: readonly DeckCardEntry[]): DeckCardEntry[] {
  const merged = new Map<string, number>();
  for (const line of [...cards, ...extra])
    merged.set(line.cardId as string, (merged.get(line.cardId as string) ?? 0) + line.quantity);
  return [...merged].map(([cardId, quantity]) => ({ cardId: cardId as CardId, quantity }));
}

/**
 * The rewards a loaded draft left out (issue #1150), one entry per copy: an included reward whose copy the draft cut
 * before or between loads, so `reloadCopies` carried none. The loaded deck may hold its own copy of that title, which
 * `reconcileRewards` alone would take for the reward on Save: these are marked left out first (`markRewardsLeftOut`).
 */
export function rewardsCutByLoad<T extends Pick<DeckContents, "aspects" | "cards">>(
  before: BeforeLoad<T>,
  draft: readonly DeckCardEntry[],
  grants: readonly CampaignGrant[],
): CardId[] {
  const carried = new Map<string, number>();
  for (const line of reloadCopies(before, draft, grants).copies) carried.set(line.cardId as string, line.quantity);
  const mustKeep = new Map<string, number>();
  const rewards = new Map<string, number>();
  for (const grant of includedGrantsOf(grants)) {
    const counts = grant.optional === true ? rewards : mustKeep;
    counts.set(grant.cardId as string, (counts.get(grant.cardId as string) ?? 0) + 1);
  }
  const cut: CardId[] = [];
  for (const [id, count] of rewards) {
    const held = Math.max(0, (carried.get(id) ?? 0) - (mustKeep.get(id) ?? 0));
    for (let n = held; n < count; n += 1) cut.push(id as CardId);
  }
  return cut;
}

/** `grants` with one included reward of each `cut` entry marked left out (the last ones of a title first). */
export function markRewardsLeftOut(grants: readonly CampaignGrant[], cut: readonly CardId[]): readonly CampaignGrant[] {
  if (cut.length === 0) return grants;
  const next = [...grants];
  for (const cardId of cut) {
    for (let at = next.length - 1; at >= 0; at -= 1) {
      const grant = next[at]!;
      if (grant.cardId !== cardId || grant.optional !== true || grant.leftOut === true) continue;
      next[at] = { ...grant, leftOut: true };
      break;
    }
  }
  return next;
}

/** One entry per reward `draft` leaves out beyond what `stored` does, title by title: what Save still has to mark. */
export function rewardsLeftOutSince(stored: readonly CampaignGrant[], draft: readonly CampaignGrant[]): CardId[] {
  const leftOut = (grants: readonly CampaignGrant[]) => {
    const counts = new Map<string, number>();
    for (const grant of grants)
      if (grant.optional === true && grant.leftOut === true)
        counts.set(grant.cardId as string, (counts.get(grant.cardId as string) ?? 0) + 1);
    return counts;
  };
  const then = leftOut(stored);
  const cut: CardId[] = [];
  for (const [id, count] of leftOut(draft)) for (let n = then.get(id) ?? 0; n < count; n += 1) cut.push(id as CardId);
  return cut;
}

/**
 * A load over a campaign seat's draft (issue #1150): the loaded cards plus the campaign's copies carried on from the
 * draft (`reloadCopies`), the builder's grants with any reward the draft had cut left out (so a loaded deck's own copy
 * of the title is the player's, in the counts, the verdict and on Save), and the snapshot to keep for undo.
 */
export function loadOverDraft<T extends Pick<DeckContents, "aspects" | "cards">>(
  before: BeforeLoad<T> | null,
  draft: T,
  loaded: readonly DeckCardEntry[],
  grants: readonly CampaignGrant[],
): { readonly before: BeforeLoad<T>; readonly grants: readonly CampaignGrant[]; readonly cards: DeckCardEntry[] } {
  const start = before ?? beforeLoadOf(draft, grants);
  const cut = rewardsCutByLoad(start, draft.cards, grants);
  const marked = markRewardsLeftOut(grants, cut);
  const reload = reloadCopies(start, draft.cards, marked);
  return {
    before: { ...reload.before, loadCut: [...start.loadCut, ...cut] },
    grants: marked,
    cards: withCopies(loaded, reload.copies),
  };
}

/**
 * "My deck before the load": the loads' own left-out marks taken back (the reward choices the player made since are
 * kept, being stored already), and the draft's cards with the campaign's copies moved only by those choices.
 */
export function undoLoad<T extends Pick<DeckContents, "aspects" | "cards">>(
  before: BeforeLoad<T>,
  grants: readonly CampaignGrant[],
): { readonly grants: readonly CampaignGrant[]; readonly deck: T } {
  let restored = grants;
  for (const cardId of before.loadCut) {
    // The last left-out grant of the title, the one `markRewardsLeftOut` would have marked (several rewards of one title
    // are rare, and carry nothing else that differs between them).
    let at = restored.length - 1;
    while (
      at >= 0 &&
      !(restored[at]!.cardId === cardId && restored[at]!.optional === true && restored[at]!.leftOut === true)
    )
      at -= 1;
    if (at < 0) continue;
    const next = [...restored];
    const { leftOut: _leftOut, ...grant } = next[at]!;
    next[at] = grant;
    restored = next;
  }
  return {
    grants: restored,
    deck: { ...before.deck, cards: withCopies(before.deck.cards, campaignCopiesNow(before, restored)) },
  };
}

/** The player put a reward back after a load: one load-made mark of it is theirs to keep now, not undo's to take back. */
export function unmarkLoadCut<T extends Pick<DeckContents, "aspects" | "cards">>(
  before: BeforeLoad<T>,
  cardId: CardId,
): BeforeLoad<T> {
  const at = before.loadCut.indexOf(cardId);
  return at < 0 ? before : { ...before, loadCut: before.loadCut.filter((_, n) => n !== at) };
}
