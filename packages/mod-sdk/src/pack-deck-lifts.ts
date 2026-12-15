/**
 * Deck builder availability (issue #1443 §1): what a toggle's `deckBuilderAvailability` effect (`PackSettingEffect`)
 * lifts, card by card, and the lifts every installed pack's settings give a deck. Data only and pure (the player's
 * setting values come in as an argument), so the validator, the deck builder and the engine's setup agree on it.
 *
 * The engine reads the result as `DeckContext.lifts` (deck legality and the deck builder's per-card questions) and, cut
 * to one deck by `deckLiftsForDeck`, as the seat's `PlayerSetup.deckLifts`, which the game keeps for its play checks.
 */
import { DECK_LIFT_KINDS, type AnyCard, type DeckLiftKind, type PackSetting } from "@mc/content";
import type { DeckLifts, DeckLiftSettings } from "@mc/engine";

/** RRG 1.8 "Player Deck" (p. 33): the card types a player deck holds. */
const PLAYER_DECK_TYPES: ReadonlySet<string> = new Set([
  "ally",
  "event",
  "support",
  "upgrade",
  "resource",
  "player_side_scheme",
]);

type CardRecord = Readonly<Record<string, unknown>>;

const isRecord = (value: unknown): value is CardRecord =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Whether `card` is a player-deck card a `deckBuilderAvailability` effect may name: a player card type, not an identity
 * set's card (`aspect: "hero:<id>"`, which only its own identity's deck holds anyway).
 */
export function isLiftablePlayerCard(card: unknown): boolean {
  if (!isRecord(card) || typeof card.type !== "string" || !PLAYER_DECK_TYPES.has(card.type)) return false;
  return !(typeof card.aspect === "string" && card.aspect.startsWith("hero:"));
}

/** The limits `card` has that a setting could lift (`DeckLiftKind`), in `DECK_LIFT_KINDS` order. Reads untrusted data. */
export function deckLimitsOf(card: unknown): readonly DeckLiftKind[] {
  if (!isRecord(card)) return [];
  const keywords = Array.isArray(card.keywords) ? (card.keywords as unknown[]) : [];
  const restrictions = isRecord(card.playRestrictions) ? card.playRestrictions : undefined;
  const has: Readonly<Record<DeckLiftKind, boolean>> = {
    teamUp: keywords.some((keyword) => isRecord(keyword) && keyword.name === "teamUp"),
    identityTrait: restrictions?.requiresIdentityTrait !== undefined,
    limitedTo: card.limitedTo !== undefined,
  };
  return DECK_LIFT_KINDS.filter((kind) => has[kind]);
}

/**
 * Per card id, the limits a toggle's `deckBuilderAvailability` effect lifts while it is on: the effect's `cards` (absent:
 * every liftable player card of the pack), each lifted only from the `lift` limits it has. Empty for any other setting.
 */
export function deckLiftsOfSetting(setting: PackSetting, pack: { readonly cards: readonly AnyCard[] }): DeckLifts {
  if (setting.kind !== "toggle" || setting.effect?.kind !== "deckBuilderAvailability") return {};
  const { cards: named, lift } = setting.effect;
  const out: Record<string, readonly DeckLiftKind[]> = {};
  for (const card of pack.cards) {
    if (!isLiftablePlayerCard(card)) continue;
    if (named !== undefined && !named.includes(card.id as string)) continue;
    const kinds = deckLimitsOf(card).filter((kind) => lift.includes(kind));
    if (kinds.length > 0) out[card.id as string] = kinds;
  }
  return out;
}

/** One pack as `packDeckLifts` reads it. */
export interface LiftingPack {
  readonly id: string;
  readonly settings?: readonly PackSetting[];
  readonly cards: readonly AnyCard[];
}

const merge = (into: Record<string, DeckLiftKind[]>, lifts: DeckLifts): void => {
  for (const [cardId, kinds] of Object.entries(lifts)) {
    const held = (into[cardId] ??= []);
    for (const kind of kinds) if (!held.includes(kind)) held.push(kind);
  }
};

/**
 * Every pack's `deckBuilderAvailability` lifts as the player has the settings (`values`: setting values by pack id,
 * then by setting id; a missing value reads as the setting's default): `on` from the toggles that are on, `off` from
 * the ones that are off. The deck builder passes it as `DeckContext.lifts` (and `on` as `DeckCardOffer.lifts`); a game's
 * seat records it cut to its deck (`deckLiftsForDeck`) as `CorePlayer.deckLifts`. Nothing on either side: undefined.
 */
export function packDeckLifts(
  packs: readonly LiftingPack[],
  values: Readonly<Record<string, Readonly<Record<string, unknown>> | undefined>>,
): DeckLiftSettings | undefined {
  const on: Record<string, DeckLiftKind[]> = {};
  const off: Record<string, DeckLiftKind[]> = {};
  for (const pack of packs) {
    for (const setting of pack.settings ?? []) {
      if (setting.kind !== "toggle" || setting.effect?.kind !== "deckBuilderAvailability") continue;
      const stored = values[pack.id]?.[setting.id];
      const isOn = typeof stored === "boolean" ? stored : setting.default;
      merge(isOn ? on : off, deckLiftsOfSetting(setting, pack));
    }
  }
  const hasOn = Object.keys(on).length > 0;
  const hasOff = Object.keys(off).length > 0;
  if (!hasOn && !hasOff) return undefined;
  return { ...(hasOn ? { on } : {}), ...(hasOff ? { off } : {}) };
}
