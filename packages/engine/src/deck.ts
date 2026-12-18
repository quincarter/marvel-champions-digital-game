/**
 * Deck legality ("is this a legal deck by the rules?") and playability ("can this build play
 * it?"). These are separate questions with separate functions.
 *
 * Source: Marvel Champions Rules Reference, version 1.8 (Jul 2026; FFG PDF
 * `docs/rules/mc_rulesreference_v18_compressed.pdf`), Appendix I "Deck Customization", p. 50:
 *
 *   "• A player must choose exactly one identity card.
 *    • A player's deck consists of a minimum of 40 cards and a maximum of 50 cards. The
 *      identity card and any cards with the permanent keyword are not counted as part of
 *      this number.
 *    • A player's deck must include each of the identity-specific cards associated with their
 *      chosen identity card. The exact quantity of each card included in that identity set
 *      must be included in the deck.
 *        [sub-bullet: the Team-Up replacement at setup; see the note on `validateDeck`]
 *    • A player may choose exactly one aspect (Justice, Aggression, Protection, or Leadership)
 *      to use for customization. The remainder of their deck is then customized with cards
 *      that belong to that aspect and/or basic cards.
 *    • No more than three copies (by title) of each non-unique card may be included in the deck.
 *    • A player deck cannot include multiple cards that are considered to 'match' under the
 *      rules for uniqueness (see Unique Icon). The identity is included in this evaluation.
 *    • Any 'deckbuilding requirements' on the player's identity card must be followed."
 *
 * The glossary entries this module also relies on are cited at each check. Community deck
 * rules (MarvelCDB's builder, Hall of Heroes) were not used as a source.
 */

import type {
  AbilityReference,
  AnyCard,
  CardId,
  CardLimitedTo,
  CardType,
  CopyLimit,
  CoreAspect,
  DeckCardEntry,
  DeckCardFilter,
  DeckContents,
  DeckLiftKind,
  HeroIdentityCard,
  IdentitySeparateDeck,
  OffAspectAllowance,
  PlayerCard,
  Trait,
} from "@mc/content";
import { DECK_LIFT_KINDS, withIdentityPrinting } from "@mc/content";
import type { EngineDeps } from "./abilities.js";
import type { CampaignCardFace, GrantDeckSizeRule } from "./campaign.js";
import { printedResources } from "./resources.js";
import { identityCardTitledAs } from "./titles.js";
import { cardsMatch, isUnique, uniqueLabel } from "./unique.js";

/**
 * The first separate deck this identity brings that the engine cannot build yet, or undefined (docs/phase7-wave2.md
 * §15). Two kinds of deck of player cards are built: Doctor Strange's, with its own discard pile, and Storm's Weather
 * deck, with no discard pile that stays empty once emptied (docs/phase7-wave6.md §3.46: `noDiscardPileDeckFor` sends
 * its cards back to it). One kind of deck of encounter cards is built: Hercules's Labor deck, with no discard pile,
 * never refilled (docs/phase7-wave10-hero-packs.md H3.1; RRG 1.8 FAQ "Labor Cards", p. 65: a Labor card that leaves
 * play goes to the victory display or the bottom of the Labor deck). An encounter deck with a discard pile of its own
 * has no printed rules to follow, so it is still refused.
 */
export function unbuildableSeparateDeck(identity: HeroIdentityCard): IdentitySeparateDeck | undefined {
  return (identity.separateDecks ?? []).find((deck) => {
    if ((deck.cardFamily ?? "player") === "encounter")
      return deck.discardPile !== "none" || deck.whenEmpty !== "stayEmpty";
    if (deck.discardPile === "own") return false;
    return deck.whenEmpty !== "stayEmpty";
  });
}

/**
 * Whether `card` is one this separate deck can hold: marked as that deck's (`separateDeck`), and of the deck's family.
 * A deck of player cards holds player deck cards; a deck of encounter cards (Hercules's Labor deck) holds encounter
 * card types, which no player deck or encounter set ever lists (docs/phase7-wave10-hero-packs.md H1.1).
 */
export function isSeparateDeckCard(card: AnyCard, deck: IdentitySeparateDeck): boolean {
  if (!("separateDeck" in card) || card.separateDeck !== deck.name) return false;
  return (deck.cardFamily ?? "player") === "encounter"
    ? !isPlayerDeckCard(card) && "encounterSetIds" in card
    : isPlayerDeckCard(card);
}

export type DeckProblemCode =
  /** A decklist line whose quantity is not a whole number of at least 1. */
  | "invalid_quantity"
  /** The same card code listed on two lines. */
  | "duplicate_entry"
  /** A card code (identity or deck card) that is not in the card pool at all. */
  | "unknown_card"
  /** The chosen identity is a real card but not a hero identity. */
  | "not_an_identity"
  /** An identity card in the card list. The identity is chosen separately and is never part of the list. */
  | "identity_in_deck"
  /** An encounter-side card (minion, treachery, obligation, nemesis card, villain, scheme). */
  | "not_a_player_card"
  /** RRG "Linked (Card Title)": cannot be included in any deck. */
  | "linked_card"
  /**
   * RRG 1.8 "Deck": a card of a separate deck an identity brings to the game (Doctor Strange's Invocation deck).
   * It is built at setup from the identity, so it is never listed and never counted toward deck size.
   */
  | "separate_deck_card"
  /**
   * RRG 1.8 "Campaign-Specific Card" (p. 11): "Campaign-specific cards can only be used during a campaign from the
   * same product (determined by that product's set icon)." Raised when the deck is not being built for a campaign at
   * all, or is being built for a campaign the card's set does not belong to.
   */
  | "campaign_card"
  /**
   * A campaign card of *this* campaign that the campaign has not given this player. The Rise of Red Skull rulebook
   * (p. 3), "Campaign-Only Cards": "These cards cannot be included in any player's deck unless they are playing The
   * Rise of Red Skull campaign **and the players were directed to add them to their decks**."
   */
  | "campaign_card_not_granted"
  /** RRG 1.8 Appendix I / MC10 p. 3: "Each player must use their chosen identity for the entire campaign." */
  | "campaign_identity_locked"
  /**
   * RRG 1.8 "Campaign" (p. 29): "If a card is removed from a campaign, that card can no longer be used during the
   * rest of the campaign, even if players retry the scenario wherein that card was removed."
   */
  | "campaign_removed_card"
  /** A card or modular set the box forbids *inside* its own campaign (MC27 p. 4; MC40 p. 6). */
  | "campaign_prohibited_card"
  /** Deck customization is frozen for the rest of the campaign (MC16 p. 5 mandatory; MC27 p. 6 optional). */
  | "campaign_deck_frozen"
  /**
   * A scenario-specific player card (RRG 1.8 "Scenario-Specific Card", p. 38): it belongs to a scenario's set and
   * enters the game through that scenario (Taskmaster's Captive allies), never through deckbuilding.
   */
  | "scenario_card"
  /**
   * A card used only in competitive (team-vs-team) mode: each Civil War leader's four basic player cards. The Civil War
   * rulebook (p. 3): "These leader-specific player cards are used only when playing in competitive mode." That mode is
   * not built (docs/phase7-wave2.md §6.3).
   */
  | "competitive_card"
  /**
   * The identity cannot be seated as chosen: a separate deck of a kind the engine cannot build (a deck of encounter
   * cards with a discard pile of its own; `unbuildableSeparateDeck`, docs/phase7-wave2.md §15), or a later version of a progressing identity
   * (docs/phase7-wave5.md §3.23).
   */
  | "unsupported_identity"
  /** The card data lacks a field legality needs, so the rule cannot be checked. Never guessed. */
  | "missing_card_data"
  /** A deckbuilding classification this build does not recognize (for example campaign-specific). */
  | "unrecognized_classification"
  /** The deck's chosen aspect(s) are not a legal choice for its identity. */
  | "aspect_choice"
  | "deck_size"
  /** An aspect card from an aspect the deck did not choose. */
  | "aspect_restriction"
  /** An identity-specific card belonging to a different identity. */
  | "other_identity_card"
  /** A signature (identity set) card missing, or present in a different quantity than the set has. */
  | "identity_set_mismatch"
  /** More copies of a title than the three-copy rule or a printed "Max X per deck" allows. */
  | "copy_limit"
  /** The deckbuilding half of the unique rule: two matching unique cards, the identity included. */
  | "unique_match"
  /** RRG "Team-Up": the identity is neither named character. */
  | "team_up_identity"
  /**
   * More than one card with the Starting keyword. The Fear No Evil rulebook (MC60 p. 3; RRG 1.8 has no entry): "Each
   * deck cannot include more than one card with starting." Two copies of one Starting card are two cards.
   */
  | "starting_limit"
  /** A deckbuilding requirement printed on the identity (modeled as data) is not met. */
  | "deckbuilding_requirement"
  /** The identity has a deckbuilding requirement this build cannot check yet. */
  | "unsupported_deckbuilding_requirement"
  /**
   * A warning, never a problem (`DeckValidation.warnings`; issue #1443 §1, the owner's call 3a): the deck breaks a limit
   * a pack setting would lift (`DeckContext.lifts.off`), but the setting is switched off. The deck stays playable and
   * nothing is removed; in a game the limit applies (a Team-Up name, a card's `limitedTo`, or the identity trait the
   * card needs to be played).
   */
  | "pack_setting_off"
  /**
   * A warning, never a problem: the deck holds a card whose pack limits it to a campaign or to identities
   * (`PlayerCard.limitedTo`) outside them, and no pack setting lifts that limit. The deck builder no longer offers
   * the card there (`cardOfferedToDeck`), but a deck that already holds it stays playable (issue #1443 §1, 3a).
   */
  | "pack_card_limited";

export interface DeckProblem {
  readonly code: DeckProblemCode;
  /** Player-readable, meant to be shown verbatim by the builder and import screens. */
  readonly message: string;
  /** The offending card(s), as listed or chosen. Empty for a whole-deck problem such as deck size. */
  readonly cardIds: readonly CardId[];
}

/**
 * The verdict. `warnings` (codes `pack_setting_off`, `pack_card_limited`) never make a deck illegal and never stop a
 * game from setting up (`requireLegalDecks`); a client shows them beside the deck. Present only when there is one, so
 * every verdict without a warning is exactly what it always was.
 */
export type DeckValidation =
  | { readonly ok: true; readonly warnings?: readonly DeckProblem[] }
  | { readonly ok: false; readonly problems: readonly DeckProblem[]; readonly warnings?: readonly DeckProblem[] };

/**
 * Per card id, the limits a pack setting lifts for that card (`DeckLiftKind`; the `deckBuilderAvailability` setting
 * effect, issue #1443 §1). Only the pack's own player cards appear, and only with limits the card has.
 */
export type DeckLifts = Readonly<Record<string, readonly DeckLiftKind[]>>;

/**
 * What the packs' `deckBuilderAvailability` settings say about a deck's cards (issue #1443 §1), as plain data a client
 * builds from the installed packs and the player's own setting values (`@mc/mod-sdk` `packDeckLifts`).
 *
 * - `on`: limits a switched-on setting lifts. A lifted Team-Up name or `limitedTo` stops counting for deckbuilding,
 *   and a lifted identity trait stops counting when the card is played (read from `PlayerState.deckLifts`).
 * - `off`: limits a setting would lift but is switched off. A deck breaking one is warned (`pack_setting_off`), never
 *   refused, so a saved deck built while the setting was on stays playable (the owner's call 3a).
 *
 * A game records each seat's own (`PlayerSetup.deckLifts`, cut to its deck by `deckLiftsForDeck`), so in an online room
 * each seat's lifts travel with its deck (call 4a) and a resume or replay never reads a live setting.
 */
export interface DeckLiftSettings {
  readonly on?: DeckLifts;
  readonly off?: DeckLifts;
}

/** Whether `lifts` lifts limit `kind` for card `cardId`. Never throws on malformed input (a save, another device). */
export function deckLiftHas(lifts: DeckLifts | undefined, cardId: string, kind: DeckLiftKind): boolean {
  if (typeof lifts !== "object" || lifts === null || !Object.hasOwn(lifts, cardId)) return false;
  const kinds: unknown = lifts[cardId];
  return Array.isArray(kinds) && kinds.includes(kind);
}

/**
 * `settings` cut to the cards a deck lists (and only lists that name something), or undefined when nothing is left:
 * what a seat records in `PlayerSetup.deckLifts`, so a save holds no lift for a card the seat does not play.
 */
export function deckLiftsForDeck(
  settings: DeckLiftSettings | undefined,
  cardIds: Iterable<string>,
): DeckLiftSettings | undefined {
  if (!settings) return undefined;
  const wanted = new Set(cardIds);
  const cut = (lifts: DeckLifts | undefined): DeckLifts | undefined => {
    if (!lifts) return undefined;
    const kept = Object.entries(lifts).filter(([cardId, kinds]) => wanted.has(cardId) && kinds.length > 0);
    return kept.length > 0 ? Object.fromEntries(kept.map(([cardId, kinds]) => [cardId, [...kinds]])) : undefined;
  };
  const on = cut(settings.on);
  const off = cut(settings.off);
  if (!on && !off) return undefined;
  return { ...(on ? { on } : {}), ...(off ? { off } : {}) };
}

/**
 * Why a deck setup input's `deckLifts` is malformed (it may come from a save file or another device), or null: an
 * object of `on` / `off`, each a record of card id to a list of known `DeckLiftKind`s.
 */
export function deckLiftSettingsProblem(value: unknown): string | null {
  if (value === undefined) return null;
  if (typeof value !== "object" || value === null || Array.isArray(value)) return "must be an object { on, off }";
  for (const [key, lifts] of Object.entries(value as Record<string, unknown>)) {
    if (key !== "on" && key !== "off") return `has an unknown field ${key}`;
    if (lifts === undefined) continue;
    if (typeof lifts !== "object" || lifts === null || Array.isArray(lifts))
      return `${key} must be a record of card ids`;
    for (const [cardId, kinds] of Object.entries(lifts as Record<string, unknown>)) {
      if (!Array.isArray(kinds) || !kinds.every((kind) => DECK_LIFT_KIND_SET.has(kind as DeckLiftKind)))
        return `${key}.${cardId} must be a list of ${DECK_LIFT_KINDS.join(", ")}`;
    }
  }
  return null;
}

const DECK_LIFT_KIND_SET: ReadonlySet<DeckLiftKind> = new Set<DeckLiftKind>(DECK_LIFT_KINDS);

/**
 * Whether a card's pack limit (`PlayerCard.limitedTo`) is met by a deck for `identityId` built for `campaignId`: every
 * field it names must hold. A limit naming a campaign is not met outside every campaign.
 */
export function limitedToMet(
  limitedTo: CardLimitedTo | undefined,
  identityId: string | undefined,
  campaignId: string | undefined,
): boolean {
  if (!limitedTo) return true;
  if (limitedTo.campaign !== undefined && limitedTo.campaign !== campaignId) return false;
  if (limitedTo.identities !== undefined && (identityId === undefined || !limitedTo.identities.includes(identityId)))
    return false;
  return true;
}

/**
 * What a deck builder's per-card questions (`cardLegalForIdentity`, `cardOfferedToDeck`, `aspectOutsideDeck`,
 * `copiesUpToLimit`) need beyond the card and the identity, for the pack limits of issue #1443 §1. Absent: no lift, and
 * no campaign, so a card limited by its pack is offered only to the identities its limit names.
 */
export interface DeckCardOffer {
  /** The limits switched-on pack settings lift (`DeckLiftSettings.on`). */
  readonly lifts?: DeckLifts;
  /** The campaign the deck is built for (`Campaign.id`), read by a card's `limitedTo.campaign`. */
  readonly campaignId?: string;
}

/**
 * Where this deck is being built, when that changes what is legal (docs/campaign-mode-design.md §8).
 *
 * Absent — which is every caller that predates campaign mode — means "a standalone deck", and `validateDeck`
 * behaves and words itself exactly as it always has. An interface rather than the campaign context directly,
 * because competitive (team-vs-team) mode will want the same treatment for `competitive_card`.
 */
export interface DeckContext {
  readonly campaign?: CampaignDeckContext;
  /**
   * The identity card ids the **other** players chose at setup, when the deck is judged for a known table. RRG 1.8
   * Appendix I (p. 50): "If a player's deck includes an identity-specific card that is considered to 'match' ... an
   * identity chosen by another player during setup, that player may replace the matching card in their deck with a
   * card with the Team-Up keyword that names both their own identity and the other player's identity." Absent or
   * empty: no replacement is recognized, and the verdict is exactly what it was without a table.
   */
  readonly otherSeatIdentityIds?: readonly string[];
  /**
   * The pack settings' lifts for this deck (`DeckLiftSettings`, issue #1443 §1). Absent: no lift, and no limit a setting
   * would lift is known, so a Team-Up card for other characters is refused as it always was.
   */
  readonly lifts?: DeckLiftSettings;
}

/**
 * The campaign a deck is being built for. Supplied by the caller out of the `CampaignLog` and the `@mc/content`
 * `Campaign` record, because the engine holds neither and never names a box.
 */
export interface CampaignDeckContext {
  /** Opaque here; carried so a message can name the campaign the deck belongs to. */
  readonly campaignId: string;
  /**
   * The encounter sets whose cards are campaign-specific to *this* campaign — `Campaign.campaignSetIds` plus
   * `perSeatSetIds`. RRG 1.8 p. 11's "from the same product" is checked as membership of this list, because the
   * set icon is what the rule actually points at.
   */
  readonly campaignSetIds: readonly string[];
  /** MC10 p. 3: the identity is locked for the whole campaign. */
  readonly identityCardId: string;
  /**
   * The identities the campaign's other seats play, locked for the campaign like this one. They are the identities the
   * other players choose at each scenario's setup, so Appendix I's Team-Up replacement (RRG 1.8 p. 50; see
   * `DeckContext.otherSeatIdentityIds`) holds for the deck between scenarios too, as the campaign rulebooks' "following
   * the deck customization rules in the Rules Reference" reads (MC10 p. 3). Read together with `otherSeatIdentityIds`.
   */
  readonly teammateIdentityIds?: readonly string[];
  /**
   * One entry per granted **copy** (`CampaignSeat.grants`), so two copies of one title are two entries. Granted
   * cards are legal here and are exempt from minimum and maximum deck size (MC10 p. 3: "Cards added to the deck as
   * part of a campaign do not count toward a player's minimum or maximum deck size").
   */
  readonly grantedCardIds: readonly string[];
  /**
   * The granted copies that count toward deck size after all (`CampaignGrant.deckSize`, `grantDeckSizesOf`;
   * docs/phase7-wave8.md §3.45): one entry for each copy of `grantedCardIds` whose rule is not the exemption above.
   * `"maximumOnly"` (MC45 p. 24, "That card does not count against your minimum deck size") counts toward the maximum
   * only; `"counted"` toward both. Absent: every grant is exempt, the verdict and messages of every earlier box.
   */
  readonly grantDeckSizes?: readonly GrantDeckSizeRule[];
  /**
   * The granted copies the player may leave out of the deck (`CampaignGrant.optional`; MC45 p. 24, "They may include
   * 1 copy of that card in their deck"): one entry for each such copy of `grantedCardIds`. Read only to word a copy
   * limit problem, which then says the reward can be left out. Absent: every grant must be in the deck (MC10 p. 3).
   */
  readonly optionalGrantCardIds?: readonly string[];
  /**
   * RRG 1.8 p. 29 removals, **by face**: ruling April 30, 2026 (4) answer 2 keeps the other face of a
   * double-sided card available. A deck lists a card by its front face, so only a removal with no `face` refuses it.
   */
  readonly removedFromCampaign?: readonly CampaignCardFace[];
  /** Player cards the box forbids inside its own campaign (MC27 p. 4). */
  readonly prohibitedCardIds?: readonly string[];
  /** Sets the box forbids inside its own campaign (MC40 p. 6); a card of one of them is refused. */
  readonly prohibitedEncounterSetIds?: readonly string[];
  /**
   * The non-granted lines the deck is frozen to. MC16 p. 5: "players may not change their decks for the rest of the
   * campaign"; MC27 p. 6 makes the same freeze optional. Absent means customization is still open.
   */
  readonly frozenNonCampaignCards?: readonly DeckCardEntry[];
}

/**
 * **Decided 2026-09-25 by the user (docs/campaign-mode-design.md Q8): granted copies count toward the copy limit.**
 *
 * MC27 p. 22's Aspect Advantage adds "the maximum number of copies of that card, by title" and says those copies do
 * not count toward deck size, but says nothing about the copy limit when the deck already holds copies of that title.
 * The reading adopted is **community-sourced** (a BoardGameGeek thread reporting it as FAQ-backed): every
 * deckbuilding restriction still applies, so the copies of a title in the deck, granted plus the player's own, never
 * exceed the card's own limit (3, 1 if unique, or its printed "Max X per deck"). No FAQ entry or ruling saying so
 * was found in RRG 1.8's FAQ section or in the rulings transcribed since RRG 1.7 (checked 2026-09-25); replace this
 * citation with the primary one if it turns up. The grant itself tops a title up to the limit rather than past it
 * (`copiesUpToLimit`, and `grantCard`'s `copies: "maximum"`).
 *
 * Grants stay exempt from deck **size** (MC10 p. 3) and, because "from any aspect" says so, from the deck's aspect
 * restriction. Campaign-specific cards never reach the copy-limit check at all, so The Rise of Red Skull's grants
 * are unaffected.
 */
export const CAMPAIGN_GRANTS_COUNT_TOWARD_COPY_LIMIT = true;

/** Either the card list the engine is configured with or a card pool keyed by id (as in `GameState.cardPool`). */
export type CardPool = readonly AnyCard[] | Readonly<Record<string, AnyCard>>;

/** RRG 1.8 Appendix I: "a minimum of 40 cards and a maximum of 50 cards". */
export const DECK_MIN_CARDS = 40;
export const DECK_MAX_CARDS = 50;
/** RRG 1.8 Appendix I: "No more than three copies (by title) of each non-unique card". */
export const DECK_COPY_LIMIT = 3;

/**
 * The aspects a deck may choose. RRG 1.8 disagrees with itself here: Appendix I (p. 50)
 * lists four ("Justice, Aggression, Protection, or Leadership"), but the more specific
 * glossary entries list five. "Aspect Card" (p. 8) says "a player must choose one of the five
 * aspects (Aggression, Justice, Leadership, Protection, or 'Pool)", and "Classifications"
 * (p. 11) agrees. The FAQ "Crisis of Infinite Deadpools (#37)" (p. 62) also treats 'Pool as
 * a choosable aspect ("chooses the 'Pool aspect as (one of) their chosen aspect(s)").
 * Five is implemented, and the discrepancy is flagged for FFG.
 */
export const CHOOSABLE_ASPECTS: readonly CoreAspect[] = ["aggression", "justice", "leadership", "protection", "pool"];

const ASPECT_NAMES: Readonly<Record<CoreAspect, string>> = {
  aggression: "Aggression",
  justice: "Justice",
  leadership: "Leadership",
  protection: "Protection",
  pool: "'Pool",
  basic: "Basic",
};

const aspectName = (aspect: string): string => ASPECT_NAMES[aspect as CoreAspect] ?? `"${aspect}"`;

/** RRG 1.8 "Player Deck" (p. 33): allies, events, player side schemes, resources, supports, and upgrades. */
const PLAYER_DECK_TYPES: ReadonlySet<AnyCard["type"]> = new Set<AnyCard["type"]>([
  "ally",
  "event",
  "support",
  "upgrade",
  "resource",
  "player_side_scheme",
]);

const isPlayerDeckCard = (card: AnyCard): card is PlayerCard => PLAYER_DECK_TYPES.has(card.type);

const isCardList = (pool: CardPool): pool is readonly AnyCard[] => Array.isArray(pool);

/**
 * Indexes are kept per pool object: a pool is never edited once built, and the deck list checks every deck against the
 * same pool, so re-indexing all its cards for each deck was most of the cost of opening Decks & Collection (#223).
 */
const poolIndexes = new WeakMap<object, ReadonlyMap<string, AnyCard>>();
const indexPool = (pool: CardPool): ReadonlyMap<string, AnyCard> => {
  let index = poolIndexes.get(pool);
  if (!index) {
    index = isCardList(pool) ? new Map(pool.map((card) => [card.id as string, card])) : new Map(Object.entries(pool));
    poolIndexes.set(pool, index);
  }
  return index;
};

const copies = (n: number): string => (n === 1 ? "1 copy" : `${n} copies`);

const typeName = (card: AnyCard): string => card.type.replace(/_/g, " ");
/** The type with its indefinite article: "an attachment", "a minion". */
const aTypeName = (card: AnyCard): string => `${/^[aeiou]/.test(card.type) ? "an" : "a"} ${typeName(card)}`;

const hasPlainKeyword = (card: PlayerCard, name: "permanent"): boolean => card.keywords.some((k) => k.name === name);

/**
 * A player card with the printed permanent keyword (RRG 1.8 "Permanent", p. 32): left out of the deck-size count here,
 * and set aside before setup step 1 by `createGame` (docs/phase7-wave6.md §3.74).
 */
export const isPermanentCard = (card: AnyCard): boolean => isPlayerDeckCard(card) && hasPlainKeyword(card, "permanent");

type TeamUp = { readonly names?: readonly [string, string] };
const teamUpOf = (card: PlayerCard): TeamUp | undefined =>
  card.keywords.find((k) => k.name === "teamUp") as TeamUp | undefined;
const isLinked = (card: PlayerCard): boolean => card.keywords.some((k) => k.name === "linked");

/**
 * Cards carrying the identity's set icon (`aspect: "hero:<identity id>"`, RRG 1.8
 * "Identity-Specific Card", p. 23) that are part of its set for deckbuilding. A linked card is
 * left out: it is part of the set but "cannot be included in any deck" ("Linked", p. 27; ruling
 * Aug 3, 2026 (4)). Separate-deck cards are still members; each caller decides what to do with them.
 */
const identitySetMembers = (identity: HeroIdentityCard, cards: ReadonlyMap<string, AnyCard>): readonly PlayerCard[] =>
  [...cards.values()].filter(
    (card): card is PlayerCard =>
      isPlayerDeckCard(card) &&
      card.aspect === `hero:${identity.id}` &&
      !isLinked(card) &&
      // A house-rule card for the identity (`PlayerCard.optionalForIdentity`, #890 item 13) may be in its deck, but is
      // not one of the set's required cards.
      card.optionalForIdentity !== true,
  );

/**
 * Whether a line is one of the identity set's required cards, whose exact set quantity governs it instead of the copy
 * rules (see "Copies by title" in `validateDeck`). A house rule's optional card for the identity
 * (`PlayerCard.optionalForIdentity`, #890 item 13) is not: like any other card, it is held to three copies by title and
 * its own deck limit.
 */
const exemptFromCopyLimit = (line: Line): boolean =>
  line.classification.kind === "identity" && line.card.optionalForIdentity !== true;

/**
 * The identity-set cards every deck for `identity` must hold, each at its exact set quantity
 * (Appendix I, p. 50: "The exact quantity of each card included in that identity set must be
 * included in the deck").
 *
 * Cards of the identity's separate decks are left out, because setup builds those decks. A card
 * whose data has no valid set quantity is left out too, and `validateDeck` reports it.
 *
 * The deck builder starts a new deck from this, so a player isn't made to add every signature
 * card by hand. `validateDeck` reads set membership from the same `identitySetMembers`, so the
 * two cannot disagree about which cards are required.
 */
export function requiredIdentitySet(identity: HeroIdentityCard, pool: CardPool): readonly DeckCardEntry[] {
  return identitySetMembers(identity, indexPool(pool))
    .filter(
      (card) => card.separateDeck === undefined && Number.isInteger(card.quantityInSet) && card.quantityInSet >= 1,
    )
    .map((card) => ({ cardId: card.id, quantity: card.quantityInSet }))
    .sort((a, b) => (a.cardId as string).localeCompare(b.cardId as string));
}

/** RRG 1.8 Appendix III, item 8 "Deckbuilding Classification": exclusive to a hero, an aspect, or basic. */
type Classification =
  | { readonly kind: "basic" }
  | { readonly kind: "aspect"; readonly aspect: CoreAspect }
  | { readonly kind: "identity"; readonly identityId: string }
  | { readonly kind: "unrecognized"; readonly raw: string };

function classify(card: PlayerCard): Classification {
  const raw = card.aspect as string;
  if (raw === "basic") return { kind: "basic" };
  if (raw.startsWith("hero:")) return { kind: "identity", identityId: raw.slice("hero:".length) };
  if (CHOOSABLE_ASPECTS.includes(raw as CoreAspect)) return { kind: "aspect", aspect: raw as CoreAspect };
  return { kind: "unrecognized", raw };
}

interface Line {
  readonly card: PlayerCard;
  readonly quantity: number;
  readonly classification: Classification;
}

/**
 * Lines grouped into copies of one card, keyed by a player-readable label. RRG 1.8 "Copy"
 * (p. 13): "A copy of a card is defined by title. A second copy of a card is any other card
 * that shares the same title and subtitle (if any), regardless of card's type, text, artwork,
 * or any other differing characteristics between the cards." So different card codes can be
 * copies of each other; Core's four "Wakanda Forever!" codes are one card.
 */
const byTitle = (lines: readonly Line[]): ReadonlyMap<string, readonly Line[]> => {
  const groups = new Map<string, Line[]>();
  for (const line of lines) {
    const label = uniqueLabel(line.card);
    groups.set(label, [...(groups.get(label) ?? []), line]);
  }
  return groups;
};

/**
 * The most copies of a title a deck may hold. The three-copy rule for a non-unique card is
 * lowered by the card's deck limit (MarvelCDB `deck_limit`, the data form of a printed "Max X
 * per deck"; RRG 1.8 "Max, Maximum", p. 28). A unique card is limited to one by the unique
 * rule. `null` means the data cannot say.
 */
function maxCopies(group: readonly Line[]): number | null {
  if (group.some((line) => isUnique(line.card))) return 1;
  let limit = DECK_COPY_LIMIT;
  for (const { card } of group) {
    if (!Number.isInteger(card.deckLimit) || card.deckLimit < 1) return null;
    limit = Math.min(limit, card.deckLimit);
  }
  return limit;
}

/**
 * Whether `card` may be put in a deck for `identity` at all: the per-card half of RRG 1.8 Appendix I, without the
 * deck's aspect choice or its quantities.
 *
 * A deckbuilding choice a campaign offers is bound by it (docs/campaign-mode-design.md Q8, decided 2026-09-25):
 * MC27 p. 22's Aspect Advantage choice of "an aspect card in their collection from any aspect" lifts the aspect
 * restriction and nothing else. So a card of an identity set (another hero's signature or hero-specific cards, and
 * this hero's own, whose quantity the identity set already fixes), a Team-Up card for other characters, a linked
 * card, a separate-deck card and every scenario-, campaign- or competitive-specific card are never offered.
 */
export function cardLegalForIdentity(
  card: AnyCard,
  identity: HeroIdentityCard | undefined,
  offer?: DeckCardOffer,
): boolean {
  if (!isPlayerDeckCard(card) || isLinked(card) || card.separateDeck !== undefined) return false;
  if (card.specificTo !== undefined) return false;
  const classification = classify(card);
  if (classification.kind === "identity" || classification.kind === "unrecognized") return false;
  // A pack's own limit (issue #1443 §1, call 1a): never offered outside it unless a switched-on setting lifts it.
  if (
    !deckLiftHas(offer?.lifts, card.id, "limitedTo") &&
    !limitedToMet(card.limitedTo, identity?.id, offer?.campaignId)
  )
    return false;
  const teamUp = teamUpOf(card);
  // A switched-on pack setting lifts the Team-Up name check for its own cards (call 2a); the names must still exist,
  // since `validateDeck` reports a Team-Up card without them as missing data.
  if (teamUp && deckLiftHas(offer?.lifts, card.id, "teamUp")) {
    if (!teamUp.names) return false;
  } else if (teamUp) {
    // RRG 1.8 "Team-Up" (p. 43), as the Team-Up check in `validateDeck` reads it.
    if (!teamUp.names || !identity) return false;
    if (!teamUp.names.some((name) => identityCardTitledAs(identity, name))) return false;
  }
  if (identity && isUnique(card) && cardsMatch(identity, card)) return false;
  return true;
}

/**
 * How many more copies of `cardId`'s title a deck holding `cards` may take before reaching the title's limit — the
 * number MC27 p. 22's "adds the maximum number of copies of that card, by title" adds, once granted copies count
 * toward the limit (docs/campaign-mode-design.md Q8, decided 2026-09-25; `CAMPAIGN_GRANTS_COUNT_TOWARD_COPY_LIMIT`).
 *
 * The limit is the one `validateDeck` enforces: 1 for a unique card (and 0 if the deck or identity already holds a
 * matching one, RRG 1.8 "Unique Icon", pp. 45–46), otherwise 3 lowered by the card's own deck limit and by the
 * identity's `maxCopiesPerTitle`. Copies already listed, granted or chosen, are counted by title (RRG 1.8 "Copy",
 * p. 13). 0 for a card that is not in the pool, is not legal for the identity, or whose data has no valid limit.
 */
export function copiesUpToLimit(
  cards: readonly DeckCardEntry[],
  cardId: string,
  identity: HeroIdentityCard | undefined,
  pool: CardPool,
  offer?: DeckCardOffer,
): number {
  const index = indexPool(pool);
  const card = index.get(cardId);
  if (!card || !isPlayerDeckCard(card) || !cardLegalForIdentity(card, identity, offer)) return 0;
  const listed: Line[] = [];
  for (const entry of cards) {
    const other = index.get(entry.cardId);
    if (!other || !isPlayerDeckCard(other)) continue;
    const line: Line = { card: other, quantity: entry.quantity, classification: classify(other) };
    // `validateDeck` counts copies outside the identity set's required cards only; mirror it.
    if (exemptFromCopyLimit(line)) continue;
    listed.push(line);
  }
  if (isUnique(card)) {
    return listed.some((line) => isUnique(line.card) && cardsMatch(line.card, card)) ? 0 : 1;
  }
  const label = uniqueLabel(card);
  const same = listed.filter((line) => uniqueLabel(line.card) === label);
  const printed = maxCopies([...same, { card, quantity: 0, classification: classify(card) }]);
  if (printed === null) return 0;
  const cap = lowest([
    identity?.deckbuilding?.maxCopiesPerTitle,
    filteredCopyCap(identity, [{ card, quantity: 0, classification: classify(card) }]),
  ]);
  const limit = cap === undefined ? printed : Math.min(printed, cap);
  const held = same.reduce((n, line) => n + line.quantity, 0);
  return Math.max(0, limit - held);
}

const lowest = (caps: readonly (number | undefined)[]): number | undefined => {
  const present = caps.filter((cap): cap is number => cap !== undefined);
  return present.length === 0 ? undefined : Math.min(...present);
};

/** Whether `line` is a card a `DeckCardFilter` names: an aspect card (not basic, not identity-specific), a trait, a type. */
const matchesDeckCardFilter = (line: Line, filter: DeckCardFilter): boolean =>
  (filter.anyAspect === undefined || filter.anyAspect === (line.classification.kind === "aspect")) &&
  (filter.trait === undefined || line.card.traits.includes(filter.trait)) &&
  (filter.cardType === undefined ||
    (typeof filter.cardType === "string"
      ? line.card.type === filter.cardType
      : filter.cardType.includes(line.card.type as CardType)));

/** The copy limits of the identity's `copyLimits` that cover a title (any of its lines), as their filter and cap. */
const filteredCopyLimits = (identity: HeroIdentityCard | undefined, group: readonly Line[]): readonly CopyLimit[] =>
  (identity?.deckbuilding?.copyLimits ?? []).filter((limit) =>
    group.some((line) => matchesDeckCardFilter(line, limit.filter)),
  );

const filteredCopyCap = (identity: HeroIdentityCard | undefined, group: readonly Line[]): number | undefined =>
  lowest(filteredCopyLimits(identity ?? undefined, group).map((limit) => limit.max));

/** "aspect TECH card", "ally card": what a copy limit's filter names, as a problem message says it. */
const filterKind = (filter: DeckCardFilter): string =>
  `${filter.anyAspect ? "aspect " : ""}${filter.trait === undefined ? "" : `${String(filter.trait)} `}${
    filter.cardType === undefined ? "" : `${[filter.cardType].flat().join(" or ").replace(/_/g, " ")} `
  }card`;

const matchesOffAspectPackage = (card: PlayerCard, p: { readonly cardType: string; readonly trait: Trait }): boolean =>
  card.type === p.cardType && card.traits.includes(p.trait);

/**
 * Whether the identity's off-aspect allowance covers `card`: its type, one of the traits when the allowance names
 * any, and at least one printed icon of the resource type when it names one ("events with a printed [energy] resource
 * icon", Simon Williams 58001b; docs/phase7-wave10-hero-packs.md §H3.15). A printed wild icon is wild only (RRG 1.8
 * "Printed", p. 35).
 */
const matchesOffAspectAllowance = (card: PlayerCard, allowance: OffAspectAllowance): boolean =>
  (allowance.cardType === undefined ||
    (typeof allowance.cardType === "string"
      ? card.type === allowance.cardType
      : allowance.cardType.includes(card.type as CardType))) &&
  (allowance.anyTrait === undefined || allowance.anyTrait.some((wanted) => card.traits.includes(wanted))) &&
  (allowance.printedResource === undefined || printedResources(card)[allowance.printedResource] > 0);

/** "event", "event or upgrade", or "player" for an allowance with no card type (any type). */
const allowanceTypes = (allowance: OffAspectAllowance): string => {
  const types = allowance.cardType === undefined ? [] : [allowance.cardType].flat();
  return types.length === 0 ? "player" : types.map((type) => type.replace(/_/g, " ")).join(" or ");
};

/**
 * The cards an allowance names, as a problem message says them: "ATTACK and/or THWART event cards", "event cards with
 * a printed energy resource".
 */
const allowanceKind = (allowance: OffAspectAllowance): string =>
  `${allowance.anyTrait ? `${allowance.anyTrait.join(" and/or ")} ` : ""}${allowanceTypes(allowance)} cards${
    allowance.printedResource ? ` with a printed ${allowance.printedResource} resource` : ""
  }`;

/**
 * The aspect of a card a deck builder's search may still show though the deck cannot hold it: a player aspect card the
 * identity could play in some other aspect's deck, which `chosenAspects` (and the identity's own off-aspect rule) leave
 * out. Null for a card the deck can hold, and for any card no deck could (an encounter card, another hero's card).
 */
export function aspectOutsideDeck(
  card: AnyCard,
  identity: HeroIdentityCard,
  chosenAspects: readonly CoreAspect[],
  offer?: DeckCardOffer,
): CoreAspect | null {
  if (!isPlayerDeckCard(card) || isLinked(card) || card.separateDeck !== undefined || card.specificTo !== undefined) {
    return null;
  }
  const classification = classify(card);
  if (classification.kind !== "aspect" || !cardLegalForIdentity(card, identity, offer)) return null;
  return cardOfferedToDeck(card, identity, chosenAspects, offer).offered ? null : classification.aspect;
}

/**
 * Whether a deck for `identity` choosing `chosenAspects` may hold `card` at all, and whether only the identity's own
 * deckbuilding rule (an off-aspect package or allowance) lets it in. The per-card reading of `validateDeck` for a deck
 * builder's list: the same predicates, no quantities. `via` is set only for a card the chosen aspects would refuse.
 */
export function cardOfferedToDeck(
  card: AnyCard,
  identity: HeroIdentityCard,
  chosenAspects: readonly CoreAspect[],
  offer?: DeckCardOffer,
): { readonly offered: boolean; readonly via?: "package" | "allowance" } {
  if (!isPlayerDeckCard(card) || isLinked(card) || card.separateDeck !== undefined || card.specificTo !== undefined) {
    return { offered: false };
  }
  const classification = classify(card);
  if (classification.kind === "identity") return { offered: classification.identityId === identity.id };
  if (classification.kind === "unrecognized" || !cardLegalForIdentity(card, identity, offer)) return { offered: false };
  if (classification.kind === "basic" || chosenAspects.includes(classification.aspect)) {
    return { offered: true };
  }
  const rules = identity.deckbuilding;
  if ((rules?.offAspectPackages ?? []).some((p) => matchesOffAspectPackage(card, p))) {
    return { offered: true, via: "package" };
  }
  if (rules?.offAspectAllowance && matchesOffAspectAllowance(card, rules.offAspectAllowance)) {
    return { offered: true, via: "allowance" };
  }
  return { offered: false };
}

/**
 * Whether `deck` is a legal player deck under RRG 1.8 Appendix I, judged against `pool`.
 *
 * `context` says where the deck is being built. **Without one — every caller that predates campaign mode — the
 * verdict and every message are exactly what they were before campaign mode existed.** With a campaign context the
 * rules that only exist inside a campaign apply: a campaign-specific card of that campaign's own product becomes
 * legal once the campaign has granted it (RRG 1.8 p. 11), granted cards stop counting toward deck size (MC10 p. 3),
 * the identity is locked (MC10 p. 3), a card removed from the campaign is refused (RRG 1.8 p. 29) while the minimum
 * deck size stays what it was (MC10 p. 12: "you must add a card to your deck"), the box's own
 * prohibitions apply (MC27 p. 4; MC40 p. 6), and a frozen deck cannot be edited (MC16 p. 5; MC27 p. 6).
 *
 * Every problem is reported, not just the first, in a fixed order. Checks that would only
 * repeat an earlier problem are skipped. For example, a deck whose aspect choice is
 * itself illegal is not also told that each of its aspect cards is off-aspect.
 *
 * Appendix I's Team-Up replacement ("If a player's deck includes an identity-specific card
 * that ... match[es] an identity chosen by another player during setup, that player may
 * replace the matching card in their deck with a card with the Team-Up keyword that names
 * both their own identity and the other player's identity") is a table-level rule: it is
 * recognized only when `context.otherSeatIdentityIds` says who else is seated.
 */
export function validateDeck(
  deck: DeckContents & { readonly identityPrinting?: CardId },
  pool: CardPool,
  context?: DeckContext,
): DeckValidation {
  const cards = indexPool(pool);
  const problems: DeckProblem[] = [];
  const add = (code: DeckProblemCode, message: string, cardIds: readonly CardId[] = []): void => {
    problems.push({ code, message, cardIds });
  };
  /** Warnings never make the deck illegal (`DeckValidation.warnings`; issue #1443 §1, the owner's call 3a). */
  const warnings: DeckProblem[] = [];
  const warn = (code: DeckProblemCode, message: string, cardIds: readonly CardId[]): void => {
    warnings.push({ code, message, cardIds });
  };
  const liftsOn = context?.lifts?.on;
  const liftsOff = context?.lifts?.off;

  // ---- The campaign, if this deck belongs to one ----------------------------------------
  // Every campaign rule below is reached only through `campaign`, so a deck with no context is judged by exactly
  // the code — and worded by exactly the messages — it was before campaign mode existed.
  const campaign = context?.campaign;
  /** How many copies of a title the campaign gave this player (MC10 p. 3); 0 for everything it did not. */
  const grantedCopies = (cardId: string): number =>
    campaign === undefined ? 0 : campaign.grantedCardIds.filter((granted) => granted === cardId).length;
  /**
   * What a copy-limit problem adds when a campaign reward the player may leave out is among the copies: the reward
   * counts toward the title's limit like any copy (`CAMPAIGN_GRANTS_COUNT_TOWARD_COPY_LIMIT`), and the campaign offers
   * it even when the deck already holds the title (MC45 p. 24; owner decision, 2026-10-08), so the message says how
   * to fix the deck. Empty for every other deck.
   */
  const rewardAdvice = (cardIds: readonly string[], quantityOf: (cardId: string) => number): string => {
    const rewards = cardIds.reduce(
      (n, cardId) =>
        n +
        Math.min(
          quantityOf(cardId),
          grantedCopies(cardId),
          (campaign?.optionalGrantCardIds ?? []).filter((optional) => optional === cardId).length,
        ),
      0,
    );
    if (rewards === 0) return "";
    return ` ${rewards === 1 ? "1 of them is a campaign reward" : `${rewards} of them are campaign rewards`}: remove a copy of your own, or leave the reward out of the deck.`;
  };
  /**
   * RRG 1.8 p. 29, by face. A deck lists a card by its front face, so a removal that names the *other* face leaves
   * the card usable — ruling April 30, 2026 (4) answer 2, "Prelate versions of minions remain available … even if
   * their Overseer counterparts were crossed out of the campaign log".
   */
  const isRemovedFromCampaign = (cardId: string): boolean =>
    (campaign?.removedFromCampaign ?? []).some((face) => face.cardId === cardId && face.face === undefined);
  const isProhibited = (card: AnyCard): boolean => {
    if (!campaign) return false;
    if (campaign.prohibitedCardIds?.includes(card.id)) return true;
    const set = "specificTo" in card ? card.specificTo?.encounterSetId : undefined;
    return set !== undefined && (campaign.prohibitedEncounterSetIds?.includes(set) ?? false);
  };

  /**
   * What the campaign has taken away, reported once per line: RRG 1.8 p. 29's removal first, then the box's own
   * prohibition (MC27 p. 4; MC40 p. 6). Both are false with no campaign context, so a standalone deck never
   * reaches either.
   */
  const campaignTookAway = (card: AnyCard, name: string): boolean => {
    if (isRemovedFromCampaign(card.id)) {
      add(
        "campaign_removed_card",
        `${name} has been removed from this campaign and can no longer be used during the rest of it, even on a retry.`,
        [card.id],
      );
      return true;
    }
    if (isProhibited(card)) {
      add("campaign_prohibited_card", `${name} cannot be used during this campaign.`, [card.id]);
      return true;
    }
    return false;
  };

  // ---- The identity ---------------------------------------------------------------------
  // Appendix I: "A player must choose exactly one identity card." The shape of `Deck` allows
  // exactly one, so what is left to check is that it names a hero identity.
  const identityCard = cards.get(deck.identityCardId);
  let identity: HeroIdentityCard | null = null;
  if (!identityCard) {
    add("unknown_card", `The chosen identity (card code ${deck.identityCardId}) is not in the card pool.`, [
      deck.identityCardId,
    ]);
  } else if (identityCard.type !== "hero_identity") {
    add(
      "not_an_identity",
      `${uniqueLabel(identityCard)} is ${aTypeName(identityCard)} card, not an identity: a deck is built around exactly one hero identity.`,
      [deck.identityCardId],
    );
  } else {
    identity = identityCard;
    // docs/phase7-wave5.md §1.4, §3.23: a progressing identity (Ironheart) is chosen by its first version; the others are
    // set aside at setup and swapped in during the game.
    const progressing = identityCard.progressingIdentity;
    if (progressing !== undefined && progressing.versions[0] !== identityCard.id) {
      add(
        "unsupported_identity",
        `${uniqueLabel(identityCard)} is a later version of a progressing identity: a deck names its first version, and the others are set aside at setup.`,
        [identityCard.id],
      );
    }
    const unbuilt = unbuildableSeparateDeck(identityCard);
    if (unbuilt) {
      add(
        "unsupported_identity",
        `${uniqueLabel(identityCard)} brings a ${unbuilt.name} deck of a kind this build cannot play yet.`,
        [identityCard.id],
      );
    }
  }
  // MC10 p. 3: "Each player must use their chosen identity for the entire campaign." The seat's identity is a
  // campaign-log fact, so a deck naming a different one is refused rather than quietly reseating the player.
  if (campaign && deck.identityCardId !== campaign.identityCardId) {
    const locked = cards.get(campaign.identityCardId);
    add(
      "campaign_identity_locked",
      `This campaign is being played with ${locked ? uniqueLabel(locked) : `identity ${campaign.identityCardId}`}; a player must use their chosen identity for the entire campaign, so this deck's identity cannot change.`,
      [deck.identityCardId],
    );
  }
  const identityName = identity ? uniqueLabel(identity) : null;

  // ---- Each line of the list ------------------------------------------------------------
  const lines: Line[] = [];
  const listed = new Set<string>();
  /** Cards counted toward deck size (see the deck-size check). */
  let counted = 0;
  /**
   * Granted copies counted toward the maximum only (`GrantDeckSize "maximumOnly"`): added to `counted` for the upper
   * limit alone. 0 unless a campaign context states such a grant.
   */
  let countedForMaximumOnly = 0;
  const grantedWithRule = (cardId: string, rule: GrantDeckSizeRule["deckSize"]): number =>
    (campaign?.grantDeckSizes ?? []).filter((grant) => grant.cardId === cardId && grant.deckSize === rule).length;
  /**
   * Counts the granted copies of a line toward deck size where their grant says they count (`CampaignGrant.deckSize`,
   * docs/phase7-wave8.md §3.45): toward both limits, or toward the maximum alone (MC45 p. 24: "That card does not
   * count against your minimum deck size"). Never more copies than the line lists or the campaign granted; nothing
   * for a grant with no rule, which is exempt from both (MC10 p. 3). Returns how many granted copies the line holds.
   */
  const countGrantedCopies = (cardId: string, quantity: number): number => {
    const granted = Math.min(quantity, grantedCopies(cardId));
    const both = Math.min(granted, grantedWithRule(cardId, "counted"));
    counted += both;
    countedForMaximumOnly += Math.min(granted - both, grantedWithRule(cardId, "maximumOnly"));
    return granted;
  };
  for (const entry of deck.cards as readonly DeckCardEntry[]) {
    const card = cards.get(entry.cardId);
    const name = card ? uniqueLabel(card) : `Card code ${entry.cardId}`;
    if (!Number.isInteger(entry.quantity) || entry.quantity < 1) {
      add(
        "invalid_quantity",
        `${name} is listed with quantity ${String(entry.quantity)}; a quantity must be a whole number of at least 1.`,
        [entry.cardId],
      );
      continue;
    }
    if (listed.has(entry.cardId)) {
      add("duplicate_entry", `${name} is listed more than once; list each card once with its total quantity.`, [
        entry.cardId,
      ]);
      continue;
    }
    listed.add(entry.cardId);
    if (!card) {
      // Counted toward size: it is in the list, and an unknown card cannot be permanent.
      counted += entry.quantity;
      add("unknown_card", `Card code ${entry.cardId} is not in the card pool.`, [entry.cardId]);
      continue;
    }
    if (card.type === "hero_identity") {
      add(
        "identity_in_deck",
        `${name} is an identity card; the identity is chosen separately and is not part of the card list.`,
        [card.id],
      );
      continue;
    }
    if (card.type === "evidence") {
      // The Agents of S.H.I.E.L.D. rulebook, "Gathering Evidence" (p. 6): "Evidence cards are not added to any deck".
      counted += entry.quantity;
      add(
        "not_a_player_card",
        `${name} is an evidence card: evidence cards are kept in the A.I.M. and S.H.I.E.L.D. envelopes and are never added to a deck.`,
        [card.id],
      );
      continue;
    }
    if (card.type === "obligation" && grantedCopies(card.id) >= entry.quantity) {
      // The one encounter card a campaign may put in a player deck. MC10 p. 17, "Obligations in Player Decks":
      // "The obligations in the expert campaign sets have player-card backs because they are meant to be added to
      // player decks, but they are still encounter cards." Legal only because the campaign put it there — an
      // obligation is never a deckbuilding choice, so the exemption is exactly the copies the campaign granted,
      // and an ungranted copy falls through to the ordinary "encounter cards cannot be in a player deck" refusal
      // below. Like every grant it is exempt from deck size (MC10 p. 3) and reaches no further check, but the
      // campaign can still have taken it away (RRG 1.8 p. 29).
      campaignTookAway(card, name);
      continue;
    }
    if (!isPlayerDeckCard(card)) {
      // RRG 1.8 "Identity-Specific Card" (p. 23) and "Obligation" (p. 30): an identity's
      // obligation and nemesis set are identity-specific but are encounter cards. Setup adds
      // them (Appendix II steps 4–5); they are never in the player deck.
      counted += entry.quantity;
      add(
        "not_a_player_card",
        `${name} is ${aTypeName(card)} card, not a player card: encounter cards (including obligations and nemesis cards, which setup adds for you) cannot be in a player deck.`,
        [card.id],
      );
      continue;
    }
    if (isLinked(card)) {
      // RRG 1.8 "Linked (Card Title)" (p. 27): "cannot be included in any deck ... Linked cards
      // do not count toward the minimum or maximum deck size." Reaffirmed by FFG ruling Aug 3, 2026
      // (ruling 4): "Linked cards cannot be included in decks", even through campaign rewards.
      add(
        "linked_card",
        `${name} has the Linked keyword: linked cards cannot be included in a deck; they are set aside at setup by the card that brings them into play.`,
        [card.id],
      );
      continue;
    }
    if (card.separateDeck !== undefined) {
      // RRG 1.8 "Deck" (p. 15): "Certain identities or scenarios may add other decks to the game." The Doctor Strange
      // Hero Pack insert: "he begins each game with a special, five-card 'INVOCATION deck' in addition to his player
      // deck. To create the INVOCATION deck, shuffle all five of Doctor Strange's INVOCATION cards together". Its
      // contents are fixed by the identity, so the card is never part of a player deck and is not counted toward size.
      const set = classify(card);
      const owner = set.kind === "identity" ? cards.get(set.identityId) : undefined;
      add(
        "separate_deck_card",
        `${name} belongs to ${owner ? `${uniqueLabel(owner)}'s` : "an identity's"} ${card.separateDeck} deck, which setup builds from the identity; it is not part of a player deck, so it cannot be listed.`,
        [card.id],
      );
      continue;
    }
    // RRG 1.8 p. 29 and MC27 p. 4 / MC40 p. 6: gone for the rest of the campaign, or never allowed inside it.
    // Checked before everything below, so a removed card is reported once, as removed.
    if (campaignTookAway(card, name)) continue;
    if (card.specificTo !== undefined) {
      // Neither kind is a deckbuilding choice: a campaign adds campaign cards (and, in The Rise of Red Skull, rescued
      // Captive allies) to decks by its own instructions, "Cards added to the deck as part of a campaign do not count
      // toward a player's minimum or maximum deck size" (the Red Skull rulebook, p. 3). Not counted here either.
      if (card.specificTo.kind === "campaign") {
        // RRG 1.8 "Campaign-Specific Card" (p. 11): "Campaign-specific cards can only be used during a campaign from
        // the same product (determined by that product's set icon)." Inside that campaign the card is legal, but
        // only because the campaign put it there (the Red Skull rulebook, p. 3, "Campaign-Only Cards"). A legal one
        // falls through to no further checks, exactly as it always has: it is not counted toward deck size, and the
        // three-copy rule does not reach it.
        if (!campaign) {
          add(
            "campaign_card",
            `${name} is a campaign card: it can only be used during a campaign from the same product, and this deck is not being built for a campaign.`,
            [card.id],
          );
        } else if (!campaign.campaignSetIds.includes(card.specificTo.encounterSetId)) {
          add(
            "campaign_card",
            `${name} is a campaign card from a different product: a campaign-specific card can only be used during a campaign from its own product.`,
            [card.id],
          );
        } else if (grantedCopies(card.id) < entry.quantity) {
          add(
            "campaign_card_not_granted",
            `${name} is a campaign card: it can only be in this deck if the campaign directed the player to add it, and the campaign has added ${copies(grantedCopies(card.id))}.`,
            [card.id],
          );
        } else if (!hasPlainKeyword(card, "permanent")) {
          // Legal because every listed copy was granted: counted only where its grant says so (a campaign ally of
          // MC45 p. 24 "does not count against your minimum deck size", which is not MC10 p. 3's exemption).
          countGrantedCopies(card.id, entry.quantity);
        }
      } else if (card.specificTo.kind === "competitive") {
        add(
          "competitive_card",
          `${name} is used only in competitive (team-vs-team) mode. Competitive mode is coming soon.`,
          [card.id],
        );
      } else if (grantedCopies(card.id) < entry.quantity) {
        // A scenario-specific card is not a deckbuilding choice either — but a campaign instruction can still add
        // one to a deck, and then it is as legal as any other grant: MC10 p. 10, "Each player who rescued one or
        // more allies from the Taskmaster encounter set **adds those allies to their deck** and records their
        // names in the campaign log" (the same sentence's cards stay refused for every copy the campaign did not
        // grant, and for every deck that is not this campaign's). MC10 p. 12 then takes an unrescued one back out
        // through RRG 1.8 p. 29's removal, which `campaignTookAway` has already checked above.
        add(
          "scenario_card",
          `${name} belongs to a scenario's own set of cards and enters the game only through that scenario, so it cannot be put in a deck.`,
          [card.id],
        );
      } else if (!hasPlainKeyword(card, "permanent")) {
        countGrantedCopies(card.id, entry.quantity);
      }
      continue;
    }
    // RRG 1.8 "Permanent" (p. 32): "Permanent cards do not count towards a player's minimum or maximum deck size."
    // MC10 p. 3 exempts campaign grants the same way, so only the copies the player chose are counted.
    if (!hasPlainKeyword(card, "permanent")) {
      // The call adds to `counted` itself, so it is made before the player's own copies are added.
      const granted = countGrantedCopies(card.id, entry.quantity);
      counted += entry.quantity - granted;
    }
    const classification = classify(card);
    if (classification.kind === "unrecognized") {
      add(
        "unrecognized_classification",
        `${name} has the deckbuilding classification ${aspectName(classification.raw)}, which this build cannot check, so it cannot be put in a deck yet.`,
        [card.id],
      );
      continue;
    }
    lines.push({ card, quantity: entry.quantity, classification });
  }

  // ---- The identity's own deckbuilding requirements -------------------------------------
  const rules = identity?.deckbuilding;
  if (identity && rules?.unmodeled) {
    for (const text of rules.unmodeled) {
      add(
        "unsupported_deckbuilding_requirement",
        `${identityName} has a deckbuilding requirement this build cannot check yet: "${text}"`,
        [identity.id],
      );
    }
  }
  let aspectCount = 1;
  if (identity && rules?.aspectCount !== undefined) {
    if (Number.isInteger(rules.aspectCount) && rules.aspectCount >= 1) aspectCount = rules.aspectCount;
    else
      add(
        "missing_card_data",
        `${identityName}'s card data gives an invalid number of aspects to choose (${String(rules.aspectCount)}).`,
        [identity.id],
      );
  }

  // ---- Aspect choice --------------------------------------------------------------------
  // RRG 1.8 "Aspect Card" (p. 8): "a player must choose one of the five aspects ... to use for customization."
  let aspectChoiceOk = true;
  const chosen: CoreAspect[] = [];
  for (const aspect of deck.aspects) {
    if (aspect === "basic") {
      aspectChoiceOk = false;
      add(
        "aspect_choice",
        "Basic is not an aspect: basic cards may go in any deck, and a deck still chooses an aspect (Aggression, Justice, Leadership, Protection or 'Pool).",
      );
    } else if (!CHOOSABLE_ASPECTS.includes(aspect)) {
      aspectChoiceOk = false;
      add(
        "aspect_choice",
        `${aspectName(aspect)} is not an aspect a deck can choose; choose from Aggression, Justice, Leadership, Protection or 'Pool.`,
      );
    } else if (chosen.includes(aspect)) {
      aspectChoiceOk = false;
      add("aspect_choice", `${aspectName(aspect)} is chosen more than once; each chosen aspect must be different.`);
    } else {
      chosen.push(aspect);
    }
  }
  // A deck of only its identity set and basic cards has nothing an aspect would let in, and MarvelCDB records none for
  // it ("Back to the Basics", decklist 68313): with no aspect chosen it stands as built (issue #639). Any aspect card
  // still needs its aspect chosen, so the check below names the shortfall. An identity whose own rule names more than one
  // aspect (Spider-Woman's two, Adam Warlock's four) must still choose them all.
  const aspectless =
    aspectCount === 1 && chosen.length === 0 && !lines.some((line) => line.classification.kind === "aspect");
  if (aspectChoiceOk && !aspectless && chosen.length !== aspectCount) {
    aspectChoiceOk = false;
    const who = identityName ?? "This deck";
    const need = aspectCount === 1 ? "exactly one aspect" : `exactly ${aspectCount} different aspects`;
    const have = chosen.length === 0 ? "none" : chosen.map(aspectName).join(" and ");
    add(
      "aspect_choice",
      `${who === "This deck" ? who : `A deck for ${who}`} must choose ${need}; this deck chooses ${have}.`,
    );
  }

  // ---- Deck size ------------------------------------------------------------------------
  // A card the campaign removed changes what the deck holds, never the minimum: MC10 p. 12, "If this causes your deck
  // to fall below the minimum number of cards, then you must add a card to your deck." MC32 p. 12 is silent, so a
  // struck identity-set ally follows the same rule (owner ruling, 2026-10-05).
  if (countedForMaximumOnly === 0) {
    if (counted < DECK_MIN_CARDS || counted > DECK_MAX_CARDS) {
      add(
        "deck_size",
        `The deck has ${counted} cards; a deck must have between ${DECK_MIN_CARDS} and ${DECK_MAX_CARDS} (the identity and permanent cards do not count).`,
      );
    }
  } else {
    // The two limits read different counts once a grant counts toward the maximum alone (MC45 p. 24).
    const rewards = `${countedForMaximumOnly} campaign ${countedForMaximumOnly === 1 ? "card that does" : "cards that do"} not count against the minimum`;
    if (counted < DECK_MIN_CARDS) {
      add(
        "deck_size",
        `The deck has ${counted} cards besides ${rewards}; a deck must have at least ${DECK_MIN_CARDS} (the identity and permanent cards do not count).`,
      );
    }
    if (counted + countedForMaximumOnly > DECK_MAX_CARDS) {
      add(
        "deck_size",
        `The deck has ${counted + countedForMaximumOnly} cards, counting ${rewards}; a deck must have at most ${DECK_MAX_CARDS} (the identity and permanent cards do not count).`,
      );
    }
  }

  // ---- Identity-specific cards ----------------------------------------------------------
  // RRG 1.8 "Identity-Specific Card" (p. 23): "Identity-specific cards ... may only be used
  // alongside an identity if those cards share a set icon with that identity." Set-icon
  // membership is `aspect: "hero:<identity card id>"` in the card data.
  for (const line of lines) {
    if (line.classification.kind !== "identity" || !identity) continue;
    if (line.classification.identityId === identity.id) continue;
    const owner = cards.get(line.classification.identityId);
    const ownerName = owner ? uniqueLabel(owner) : `identity ${line.classification.identityId}`;
    add(
      "other_identity_card",
      `${uniqueLabel(line.card)} belongs to ${ownerName}'s identity set; identity-specific cards can only be used in that identity's deck.`,
      [line.card.id],
    );
  }
  if (identity) {
    // The identity's separate decks (RRG 1.8 "Deck", p. 15; the Doctor Strange Hero Pack insert). Their contents are
    // fixed by the identity and built at setup, so legality only checks that the data can build them: every listed card
    // is in the pool and is marked as belonging to that deck. Bad data is reported, never guessed around.
    for (const separate of identity.separateDecks ?? []) {
      for (const entry of separate.cards) {
        const card = cards.get(entry.cardId);
        if (!card) {
          add(
            "missing_card_data",
            `${identityName}'s ${separate.name} deck lists card code ${entry.cardId}, which is not in the card pool, so that deck cannot be built.`,
            [entry.cardId],
          );
        } else if (!isSeparateDeckCard(card, separate)) {
          add(
            "missing_card_data",
            `${identityName}'s ${separate.name} deck lists ${uniqueLabel(card)}, but that card's data does not mark it as part of the ${separate.name} deck, so that deck cannot be built.`,
            [card.id],
          );
        }
      }
    }
    const inDeck = new Map(lines.map((line) => [line.card.id as string, line.quantity]));
    // Appendix I's Team-Up replacement (RRG 1.8 p. 50): a copy of an identity-set card that matches (uniqueness rules,
    // `cardsMatch`, no table option) an identity another player chose may be missing, when the deck holds a Team-Up
    // card naming both this identity and that one in its place. Each Team-Up copy stands in for one missing copy.
    const self: HeroIdentityCard = identity;
    // The table's other seats, and in a campaign the run's other heroes (`CampaignDeckContext.teammateIdentityIds`).
    const otherIds = new Set([
      ...(context?.otherSeatIdentityIds ?? []),
      ...(context?.campaign?.teammateIdentityIds ?? []),
    ]);
    const otherIdentities = [...otherIds].flatMap((id) => {
      const other = cards.get(id);
      return other?.type === "hero_identity" && other.id !== self.id ? [other] : [];
    });
    const teamUpCopiesLeft = new Map<string, number>();
    const teamUpNames = new Map<string, readonly [string, string]>();
    for (const line of lines) {
      const names = teamUpOf(line.card)?.names;
      if (!names || otherIdentities.length === 0) continue;
      teamUpCopiesLeft.set(line.card.id, line.quantity);
      teamUpNames.set(line.card.id, names);
    }
    const namesBoth = (names: readonly [string, string], other: HeroIdentityCard): boolean =>
      (identityCardTitledAs(self, names[0]) && identityCardTitledAs(other, names[1])) ||
      (identityCardTitledAs(self, names[1]) && identityCardTitledAs(other, names[0]));
    /**
     * Whether Team-Up cards in the deck replace all `missing` copies of `card`. Spends those Team-Up copies only when
     * they do, so a shortfall leaves them for another card.
     */
    const replacedByTeamUp = (card: AnyCard, missing: number): boolean => {
      const uses = new Map<string, number>();
      let replaced = 0;
      for (const other of otherIdentities) {
        if (!cardsMatch(card, other)) continue;
        for (const [teamUpId, left] of teamUpCopiesLeft) {
          const names = teamUpNames.get(teamUpId);
          const free = left - (uses.get(teamUpId) ?? 0);
          if (replaced >= missing || free <= 0 || !names || !namesBoth(names, other)) continue;
          const used = Math.min(free, missing - replaced);
          uses.set(teamUpId, (uses.get(teamUpId) ?? 0) + used);
          replaced += used;
        }
      }
      if (replaced < missing) return false;
      for (const [teamUpId, used] of uses) teamUpCopiesLeft.set(teamUpId, (teamUpCopiesLeft.get(teamUpId) ?? 0) - used);
      return true;
    };
    // Membership is `identitySetMembers`, which `requiredIdentitySet` also uses, so the deck
    // builder's starting deck and this check agree on what the set requires.
    for (const card of identitySetMembers(identity, cards)) {
      if (card.separateDeck !== undefined) {
        // Part of the identity's set, but it goes into its separate deck at setup, not into the player deck.
        const listed = (identity.separateDecks ?? []).some(
          (d) => d.name === card.separateDeck && d.cards.some((e) => e.cardId === card.id),
        );
        if (!listed) {
          add(
            "missing_card_data",
            `${uniqueLabel(card)} is marked as part of ${identityName}'s ${card.separateDeck} deck, but the identity's data does not list it there, so that deck cannot be built.`,
            [card.id],
          );
        }
        continue;
      }
      // Removed from the campaign: it cannot be in the deck, so its absence is not a missing set card. The deck still
      // needs its full size (see the size check above), made up with another legal card. A removed card that is still
      // listed was already refused as `campaign_removed_card`.
      if (isRemovedFromCampaign(card.id)) continue;
      const need = card.quantityInSet;
      if (!Number.isInteger(need) || need < 1) {
        add(
          "missing_card_data",
          `${uniqueLabel(card)}'s card data has no valid quantity in ${identityName}'s identity set, so the required count cannot be checked.`,
          [card.id],
        );
        continue;
      }
      const have = inDeck.get(card.id) ?? 0;
      if (have === need) continue;
      if (have < need && replacedByTeamUp(card, need - have)) continue;
      add(
        "identity_set_mismatch",
        have === 0
          ? `${uniqueLabel(card)} is missing: a deck for ${identityName} must include every card in that identity's set, and this one needs ${copies(need)}.`
          : `${uniqueLabel(card)} has ${copies(have)}, but ${identityName}'s identity set has exactly ${copies(need)}, and a deck must include exactly that many.`,
        [card.id],
      );
    }
  }

  // ---- Aspect restriction, off-aspect packages, equal split ------------------------------
  // Appendix I: "The remainder of their deck is then customized with cards that belong to that
  // aspect and/or basic cards." Skipped when the choice itself was illegal (reported above).
  const packages = identity ? (rules?.offAspectPackages ?? []) : [];
  const allowance = identity ? rules?.offAspectAllowance : undefined;
  if (aspectChoiceOk) {
    const packageLines: Line[][] = packages.map(() => []);
    const allowanceLines: Line[] = [];
    for (const whole of lines) {
      if (whole.classification.kind !== "aspect" || chosen.includes(whole.classification.aspect)) continue;
      // Granted copies are exempt: MC27 p. 22's Aspect Advantage takes its card "from any aspect" (and MC32 p. 5's
      // role-building from the role's aspects), so only the copies the player chose are judged against the deck's
      // own aspect choice. They still count toward the copy limit below (Q8, `CAMPAIGN_GRANTS_COUNT_TOWARD_COPY_LIMIT`).
      const own = whole.quantity - Math.min(whole.quantity, grantedCopies(whole.card.id));
      if (own === 0) continue;
      const line: Line = own === whole.quantity ? whole : { ...whole, quantity: own };
      const index = packages.findIndex((p) => matchesOffAspectPackage(line.card, p));
      if (index >= 0) {
        packageLines[index]?.push(line);
        continue;
      }
      // "You may include up to 6 attack and/or thwart events … from aspects other than your chosen aspect" (Gamora;
      // `offAspectAllowance`, docs/phase7-wave3.md §1.5): counted below, not refused here.
      if (allowance && matchesOffAspectAllowance(line.card, allowance)) {
        allowanceLines.push(line);
        continue;
      }
      // An allowance by printed resource is refused by what the card prints, which a player cannot read off its
      // aspect: the message says what the identity's rule lets in (docs/phase7-wave10-hero-packs.md §H3.15).
      const hint =
        allowance?.printedResource === undefined
          ? ""
          : ` ${identityName}'s deckbuilding rule lets in only ${allowanceKind(allowance)} from other aspects, and this card is not one.`;
      add(
        "aspect_restriction",
        `${uniqueLabel(line.card)} is a ${aspectName(whole.classification.aspect)} card, but this deck's aspect is ${chosen.map(aspectName).join(" and ")}; beyond its identity set a deck may only use its chosen aspect and basic cards.${hint}`,
        [line.card.id],
      );
    }
    const allowed = allowanceLines.reduce((n, line) => n + line.quantity, 0);
    // No `maxCards` means no limit (Scott Summers: "X-Men allies from any aspect").
    if (allowance?.maxCards !== undefined && allowed > allowance.maxCards) {
      add(
        "deckbuilding_requirement",
        `${identityName}'s deckbuilding requirement: up to ${allowance.maxCards} ${allowanceKind(allowance)} from other aspects are allowed; this deck has ${allowed}.`,
        allowanceLines.map((line) => line.card.id),
      );
    }
    // Powerhouse: "up to 2 cards from each other aspect", counted per aspect.
    if (allowance?.maxCardsPerAspect !== undefined) {
      const perAspect = new Map<CoreAspect, Line[]>();
      for (const line of allowanceLines) {
        if (line.classification.kind !== "aspect") continue;
        perAspect.set(line.classification.aspect, [...(perAspect.get(line.classification.aspect) ?? []), line]);
      }
      for (const [aspect, taken] of perAspect) {
        const count = taken.reduce((n, line) => n + line.quantity, 0);
        if (count <= allowance.maxCardsPerAspect) continue;
        add(
          "deckbuilding_requirement",
          `${identityName}'s deckbuilding requirement: up to ${allowance.maxCardsPerAspect} ${allowanceKind(allowance)} from each other aspect are allowed; this deck has ${count} from ${aspectName(aspect)}.`,
          taken.map((line) => line.card.id),
        );
      }
    }
    for (const [index, pkg] of packages.entries()) {
      const taken = packageLines[index] ?? [];
      if (taken.length === 0) continue; // All or nothing: none is legal.
      const groups = byTitle(taken);
      const short = [...groups.entries()].filter(([, group]) => {
        const max = maxCopies(group);
        return max === null || group.reduce((n, line) => n + line.quantity, 0) !== max;
      });
      if (groups.size === pkg.titles && short.length === 0) continue;
      const kind = `${String(pkg.trait)} ${pkg.cardType.replace(/_/g, " ")}`;
      const detail =
        groups.size !== pkg.titles
          ? `this deck has ${groups.size} different ones`
          : `not at their maximum copies: ${short.map(([title]) => title).join(", ")}`;
      add(
        "deckbuilding_requirement",
        `${identityName}'s deckbuilding requirement: a ${kind} card from outside the chosen aspect is allowed only as the maximum copies of exactly ${pkg.titles} different titles, or none at all; ${detail}.`,
        taken.map((line) => line.card.id),
      );
    }
    if (identity && rules?.equalCardsPerAspect && chosen.length > 1) {
      // An identity-specific card that also prints an aspect (`printedAspect`) counts toward that aspect: FFG ruling
      // March 22, 2024 (#153, post-RRG 1.5), "Spider-Woman's identity-specific cards count as cards of their indicated
      // aspect", so Pheromones (x2, Leadership) makes 10 Leadership + 12 'Pool an equal split.
      const countsAs = (line: Line): CoreAspect | undefined =>
        line.classification.kind === "aspect"
          ? line.classification.aspect
          : line.classification.kind === "identity" && "printedAspect" in line.card
            ? line.card.printedAspect
            : undefined;
      const counts = chosen.map((aspect) =>
        lines.reduce(
          (n, line) =>
            countsAs(line) === aspect
              ? // Granted copies are not the player's own deckbuilding (MC32 p. 5's role-building, MC27 p. 22's Aspect
                // Advantage), so the equal-count requirement judges only the copies the player chose.
                n + line.quantity - Math.min(line.quantity, grantedCopies(line.card.id))
              : n,
          0,
        ),
      );
      if (new Set(counts).size > 1) {
        const summary = chosen.map((aspect, i) => `${counts[i]} ${aspectName(aspect)}`).join(" and ");
        add(
          "deckbuilding_requirement",
          `${identityName}'s deckbuilding requirement: the deck must include an equal number of cards from each chosen aspect; it has ${summary}.`,
          [identity.id],
        );
      }
    }
  }

  // ---- Allies sharing a trait ------------------------------------------------------------
  // Alicia Masters (community pack): "All non-identity-specific allies in your deck must share a trait."
  if (identity && rules?.alliesShareTrait) {
    const allies = lines.filter(
      (line) =>
        line.card.type === "ally" &&
        !(!rules.alliesShareTrait?.includeIdentitySpecific && line.classification.kind === "identity"),
    );
    const [firstAlly, ...otherAllies] = allies;
    if (firstAlly) {
      const shared = firstAlly.card.traits.filter((t) => otherAllies.every((line) => line.card.traits.includes(t)));
      if (shared.length === 0) {
        const named = allies.map(
          (line) => `${uniqueLabel(line.card)} (${line.card.traits.map(String).join(", ") || "no traits"})`,
        );
        add(
          "deckbuilding_requirement",
          `${identityName}'s deckbuilding requirement: all ${rules.alliesShareTrait.includeIdentitySpecific ? "" : "non-identity-specific "}allies in the deck must share a trait; the allies in this deck have none in common: ${named.join("; ")}.`,
          allies.map((line) => line.card.id),
        );
      }
    }
  }

  // ---- Copies by title (non-unique) -----------------------------------------------------
  // Applied to cards outside the identity set only. RRG 1.8 Appendix I requires "the exact
  // quantity of each card included in that identity set", and Core's verified Black Panther
  // precon holds 5 copies of "Wakanda Forever!" (4 codes), more than the three-copy rule
  // allows. The RRG does not reconcile the two bullets. The specific rule (identity set,
  // checked above as `identity_set_mismatch`) governs its own cards, and the general
  // three-copy rule governs the rest. Flagged for FFG.
  // An optional identity card (house rule) is not in the set, so the general rule governs it.
  for (const [title, group] of byTitle(lines.filter((line) => !exemptFromCopyLimit(line)))) {
    if (group.some((line) => isUnique(line.card))) continue; // The unique rule governs these (below).
    // `CAMPAIGN_GRANTS_COUNT_TOWARD_COPY_LIMIT` is the design's Q8 decision point; see its doc comment.
    const granted = CAMPAIGN_GRANTS_COUNT_TOWARD_COPY_LIMIT
      ? 0
      : group.reduce((n, line) => n + Math.min(line.quantity, grantedCopies(line.card.id)), 0);
    const total = group.reduce((n, line) => n + line.quantity, 0) - granted;
    // Adam Warlock's Avatar of Life (`mts` 21031b): "You cannot include more than 1 copy of any non-Adam Warlock card"
    // (`IdentityDeckbuilding.maxCopiesPerTitle`, docs/phase7-wave4.md §1.4) lowers every title outside the identity set.
    const printedLimit = maxCopies(group);
    const titleCap = identity?.deckbuilding?.maxCopiesPerTitle;
    // `IdentityDeckbuilding.copyLimits` (Infamous Iron Man) lowers only the titles its filter names.
    const filtered = filteredCopyLimits(identity ?? undefined, group);
    const filterCap = lowest(filtered.map((entry) => entry.max));
    const identityCap = lowest([titleCap, filterCap]);
    const limit =
      printedLimit === null || identityCap === undefined ? printedLimit : Math.min(printedLimit, identityCap);
    const ids = group.map((line) => line.card.id);
    if (limit === null) {
      add(
        "missing_card_data",
        `${title}'s card data has no valid deck limit, so its copy limit cannot be checked.`,
        ids,
      );
    } else if (total > limit) {
      const advice = rewardAdvice(ids, (cardId) => group.find((line) => line.card.id === cardId)?.quantity ?? 0);
      add(
        "copy_limit",
        (limit === DECK_COPY_LIMIT
          ? `${title} has ${copies(total)}; a deck may include no more than ${DECK_COPY_LIMIT} copies of a non-unique card (by title).`
          : filterCap !== undefined && limit === filterCap && titleCap !== filterCap && (printedLimit ?? 0) > filterCap
            ? `${title} has ${copies(total)}; ${identityName}'s deckbuilding allows no more than ${copies(limit)} of any ${filterKind(filtered.find((entry) => entry.max === filterCap)?.filter ?? {})}.`
            : identityCap !== undefined && limit === identityCap && (printedLimit ?? 0) > identityCap
              ? `${title} has ${copies(total)}; ${identityName}'s deckbuilding allows no more than ${copies(limit)} of any card outside the identity set.`
              : `${title} has ${copies(total)}, but its deck limit is ${limit}: no more than ${copies(limit)} may be in a deck.`) +
          advice,
        ids,
      );
    }
  }

  // ---- Unique: the deckbuilding half ----------------------------------------------------
  // RRG 1.8 "Unique Icon" (pp. 45–46): "During deckbuilding, a player cannot include multiple
  // matching cards in their deck. The identity is included in this evaluation." Two copies of
  // one unique card always match each other (`cardsMatch` is reflexive on unique cards).
  const uniques: { readonly card: AnyCard; readonly quantity: number }[] = [
    ...(identity ? [{ card: identity as AnyCard, quantity: 1 }] : []),
    ...lines
      .filter((line) => isUnique(line.card))
      .map((line) => ({ card: line.card as AnyCard, quantity: line.quantity })),
  ];
  for (const [i, a] of uniques.entries()) {
    if (a.quantity > 1) {
      add(
        "unique_match",
        `${uniqueLabel(a.card)} is unique, and a deck cannot include matching unique cards, so it may be included only once (this deck has ${a.quantity}).${rewardAdvice([a.card.id], () => a.quantity)}`,
        [a.card.id],
      );
    }
    for (const b of uniques.slice(i + 1)) {
      if (!cardsMatch(a.card, b.card)) continue;
      add(
        "unique_match",
        a.card === identity
          ? `${uniqueLabel(b.card)} matches the identity ${identityName}; a deck cannot include a unique card that matches its own identity.`
          : `${uniqueLabel(a.card)} and ${uniqueLabel(b.card)} match; a deck cannot include multiple matching unique cards.`,
        [a.card.id, b.card.id],
      );
    }
  }

  // ---- Team-Up --------------------------------------------------------------------------
  // RRG 1.8 "Team-Up" (p. 43): "You cannot include this card in your deck unless your alter-ego
  // or hero title matches name 1 or name 2."
  for (const line of lines) {
    const teamUp = teamUpOf(line.card);
    if (!teamUp) continue;
    if (!teamUp.names) {
      add(
        "missing_card_data",
        `${uniqueLabel(line.card)} has the Team-Up keyword, but its card data does not name the two characters, so it cannot be checked.`,
        [line.card.id],
      );
      continue;
    }
    if (!identity) continue;
    // Any of the identity's titles, or "Hero/Alter-ego" for both sides (docs/phase7-wave3.md §3.34, `titles.ts`).
    if (teamUp.names.some((name) => identityCardTitledAs(identity, name))) continue;
    // A pack setting lifts the name check for its own cards (issue #1443 §1, call 2a). Switched off, a deck that
    // holds such a card is warned and stays playable (call 3a): an engine reading of the pack's own house rule, not
    // the RRG, which knows no such setting.
    if (deckLiftHas(liftsOn, line.card.id, "teamUp")) continue;
    if (deckLiftHas(liftsOff, line.card.id, "teamUp")) {
      warn(
        "pack_setting_off",
        `${uniqueLabel(line.card)} is a Team-Up card for ${teamUp.names[0]} and ${teamUp.names[1]}; a pack setting lets other identities use it, but that setting is off.`,
        [line.card.id],
      );
      continue;
    }
    add(
      "team_up_identity",
      `${uniqueLabel(line.card)} is a Team-Up card for ${teamUp.names[0]} and ${teamUp.names[1]}; only a deck whose identity is one of them may include it.`,
      [line.card.id],
    );
  }

  // ---- Pack limits (issue #1443 §1) ------------------------------------------------------
  /**
   * The traits the deck's identity has as the game would seat it, on any of its faces: the printing the deck chose
   * (`identityPrinting`, a Lost Traits printing included) over the pool's record, which already carries a switched-on
   * house rule's trait additions. The play check (`traitsOf`) reads the face in play and gained traits too, which no
   * deck check can know, so a card is warned about only when no face of the identity has the trait.
   */
  let identityTraitsRead: readonly Trait[] | undefined;
  const identityTraits = (): readonly Trait[] => {
    if (identityTraitsRead) return identityTraitsRead;
    if (!identity) return (identityTraitsRead = []);
    const seated =
      (deck.identityPrinting !== undefined ? withIdentityPrinting(identity, deck.identityPrinting) : undefined) ??
      identity;
    identityTraitsRead = [
      ...seated.hero.traits,
      ...seated.alterEgo.traits,
      ...(seated.additionalHeroForms ?? []).flatMap((form) => form.traits),
    ];
    return identityTraitsRead;
  };
  // Not RRG rules: a pack's own limits (`PlayerCard.limitedTo`) and the identity trait a pack card needs to be played,
  // which a pack setting may lift. Breaking one only warns (call 3a): the deck builder stops offering the card, but a
  // deck that already holds it stays playable and nothing is removed.
  for (const line of lines) {
    const card = line.card;
    if (
      card.limitedTo !== undefined &&
      !deckLiftHas(liftsOn, card.id, "limitedTo") &&
      !limitedToMet(card.limitedTo, identity?.id, campaign?.campaignId)
    ) {
      const named = (id: string): string => {
        const owner = cards.get(id);
        return owner ? uniqueLabel(owner) : id;
      };
      const where = [
        card.limitedTo.campaign !== undefined ? "its campaign" : undefined,
        card.limitedTo.identities !== undefined
          ? `decks for ${card.limitedTo.identities.map(named).join(" or ")}`
          : undefined,
      ]
        .filter((part) => part !== undefined)
        .join(" and ");
      if (deckLiftHas(liftsOff, card.id, "limitedTo"))
        warn(
          "pack_setting_off",
          `${uniqueLabel(card)} is limited by its pack to ${where}; a pack setting lets other decks use it, but that setting is off.`,
          [card.id],
        );
      else
        warn(
          "pack_card_limited",
          `${uniqueLabel(card)} is limited by its pack to ${where}, and this deck is not one of them; it can stay in the deck.`,
          [card.id],
        );
    }
    const trait = card.playRestrictions?.requiresIdentityTrait;
    if (
      identity &&
      trait !== undefined &&
      deckLiftHas(liftsOff, card.id, "identityTrait") &&
      !deckLiftHas(liftsOn, card.id, "identityTrait") &&
      !identityTraits().includes(trait)
    )
      warn(
        "pack_setting_off",
        `${uniqueLabel(card)} can only be played by an identity with the ${String(trait)} trait; a pack setting lets any identity play it, but that setting is off.`,
        [card.id],
      );
  }

  // ---- Starting: one per deck ------------------------------------------------------------
  // MC60 p. 3 (RRG 1.8 has no entry): "Each deck cannot include more than one card with starting." Counted in cards,
  // the identity set's included (docs/phase7-wave11.md §3.6; hero-pack spec H3.17, HT12).
  const starting = lines.filter((line) => line.card.keywords.some((k) => k.name === "starting"));
  const startingCount = starting.reduce((n, line) => n + line.quantity, 0);
  if (startingCount > 1) {
    const names = starting.map((line) => (line.quantity > 1 ? `${line.card.name} ×${line.quantity}` : line.card.name));
    add(
      "starting_limit",
      `A deck may include only one card with the Starting keyword; this deck has ${startingCount} (${names.join(", ")}).`,
      starting.map((line) => line.card.id),
    );
  }

  // ---- The campaign's deck freeze -------------------------------------------------------
  // MC16 p. 5: after the first scenario "players may not change their decks for the rest of the campaign"; MC27
  // p. 6 prints the same freeze as an optional rule. Only the lines the *player* chose are frozen — the campaign
  // keeps adding its own cards, so granted copies are subtracted from both sides before they are compared.
  if (campaign?.frozenNonCampaignCards) {
    const frozen = new Map(campaign.frozenNonCampaignCards.map((entry) => [entry.cardId as string, entry.quantity]));
    const chosen = new Map<string, number>();
    for (const entry of deck.cards) {
      const own = entry.quantity - grantedCopies(entry.cardId);
      if (own > 0) chosen.set(entry.cardId, own);
    }
    for (const cardId of new Set([...frozen.keys(), ...chosen.keys()])) {
      const was = frozen.get(cardId) ?? 0;
      const now = chosen.get(cardId) ?? 0;
      if (was === now) continue;
      const card = cards.get(cardId);
      const label = card ? uniqueLabel(card) : `Card code ${cardId}`;
      add(
        "campaign_deck_frozen",
        was === 0
          ? `${label} cannot be added: deck customization is frozen for the rest of this campaign.`
          : now === 0
            ? `${label} cannot be removed: deck customization is frozen for the rest of this campaign.`
            : `${label} has ${copies(now)}, but deck customization is frozen for the rest of this campaign at ${copies(was)}.`,
        [cardId as CardId],
      );
    }
  }

  const warned = warnings.length > 0 ? { warnings } : {};
  return problems.length === 0 ? { ok: true, ...warned } : { ok: false, problems, ...warned };
}

/**
 * Every ability reference printed anywhere on a card: every identity face (including a three-sided identity's
 * `additionalHeroForms`), every villain stage, every main scheme side, and the other face of a double-sided card.
 */
export function abilityRefsOf(card: AnyCard): readonly AbilityReference[] {
  switch (card.type) {
    case "hero_identity":
      return [
        ...card.hero.abilities,
        ...card.alterEgo.abilities,
        ...(card.additionalHeroForms ?? []).flatMap((form) => form.abilities),
        ...(card.separatedIdentity
          ? [
              ...card.separatedIdentity.heroCardOtherSide.abilities,
              ...card.separatedIdentity.alterEgoCardOtherSide.abilities,
            ]
          : []),
      ];
    case "villain":
      return card.sides.flatMap((side) => side.stages.flatMap((stage) => stage.abilities));
    case "main_scheme":
      return card.stages.flatMap((stage) => [...stage.aSide.abilities, ...stage.abilities]);
    default:
      return "flipSide" in card && card.flipSide ? [...card.abilities, ...card.flipSide.abilities] : card.abilities;
  }
}

/**
 * Playability, kept separate from legality. Returns the cards a game seated with this deck
 * would use that reference an ability with no entry in `deps.abilities`.
 *
 * "Would use" is the identity, every listed card, and the identity's obligation and nemesis
 * set. Setup brings those into the game (RRG 1.8 Appendix II steps 4–5), so a deck whose
 * obligation is unscripted is no more playable than one whose ally is. Order: identity,
 * then the list in order, then the obligation and nemesis cards in pool order. Each id
 * appears once. A card code not in `pool` is skipped here; `validateDeck` reports it as
 * `unknown_card`.
 *
 * This checks registry coverage only. A card with no ability references at all is treated
 * as needing no script.
 *
 * A deck that seats an alternate identity printing (`identityPrinting`, issue #1186) is judged on that printing's
 * hero face, whose abilities replace the main one's. A printing the identity does not have reports the identity, since
 * setup refuses it.
 */
export function unscriptedCards(
  deck: DeckContents & { readonly identityPrinting?: CardId },
  pool: CardPool,
  deps: EngineDeps,
): readonly CardId[] {
  const cards = indexPool(pool);
  const result: CardId[] = [];
  const seen = new Set<string>();
  const consider = (card: AnyCard | undefined): void => {
    if (!card || seen.has(card.id)) return;
    seen.add(card.id);
    if (abilityRefsOf(card).some((ref) => deps.abilities[ref.id] === undefined)) result.push(card.id);
  };
  const identity = cards.get(deck.identityCardId);
  if (deck.identityPrinting !== undefined && identity?.type === "hero_identity") {
    const printed = withIdentityPrinting(identity, deck.identityPrinting);
    if (printed) consider(printed);
    else {
      seen.add(identity.id);
      result.push(identity.id);
    }
  } else consider(identity);
  for (const entry of deck.cards) consider(cards.get(entry.cardId));
  if (identity?.type === "hero_identity") {
    // An identity's separate decks (the Invocation deck) are built at setup from the identity, so they are used too.
    for (const separate of identity.separateDecks ?? []) {
      for (const entry of separate.cards) consider(cards.get(entry.cardId));
    }
    consider(cards.get(identity.obligationCardId));
    for (const card of cards.values()) {
      if ("encounterSetIds" in card && card.encounterSetIds.includes(identity.nemesisEncounterSetId)) consider(card);
    }
  }
  return result;
}
