import type { AnyCard, CardId, DeckCardEntry, HeroIdentityCard } from "@mc/content";
import type {
  CampaignDefinition,
  CampaignGrant,
  CampaignLog,
  CampaignSeat,
  HeroSwitchKeepGrants,
  HeroSwitchOffer,
  LogValue,
} from "../campaign.js";
import { cardLegalForIdentity, copiesUpToLimit, type CardPool } from "../deck.js";
import { EngineInvariantError } from "../errors.js";
import { cardsMatch, isUnique } from "../unique.js";
import { sameIdentity } from "./ops.js";

/** The hero switches a seat may still take (`CampaignOp offerHeroSwitch`), for the screen that offers them. */
export const heroSwitchOffersOf = (log: CampaignLog, seatNumber: number): readonly HeroSwitchOffer[] =>
  log.seats.find((seat) => seat.seatNumber === seatNumber)?.heroSwitchOffers ?? [];

/**
 * A seat takes an offered hero switch ("a player may switch their hero with Namor for the rest of the campaign"): the
 * seat's identity becomes the offered one and its deck the one built for it (`deck.identityCardId` is the offered
 * identity), which the caller has already checked as a legal deck without any campaign-added card. The offer's
 * `keepGrants` decides which of the seat's grants follow it (`HeroSwitchKeepGrants`, default `"legal"`); each kept one
 * is added to that deck as it was given. The per-seat fields belonged to the old hero, so they are cleared, then the
 * offer's `record` writes its fields (the booklet's "record 11"). Every offer the seat held is gone. Refused while a
 * game is composed (discard it first) or when no such offer is open. `pool` judges `"legal"`.
 */
export function switchSeatHero(
  definition: CampaignDefinition,
  log: CampaignLog,
  seatNumber: number,
  deck: CampaignSeat["deck"] & { readonly identityPrinting?: CardId },
  pool: CardPool,
): CampaignLog {
  if (log.attempt) throw new EngineInvariantError("discard the composed game before switching a hero");
  const seat = log.seats.find((candidate) => candidate.seatNumber === seatNumber);
  if (!seat) throw new EngineInvariantError(`campaign ${log.id} has no seat ${seatNumber}`);
  const offer = (seat.heroSwitchOffers ?? []).find((candidate) =>
    sameIdentity(candidate.identityCardId, deck.identityCardId as string),
  );
  if (!offer)
    throw new EngineInvariantError(`seat ${seatNumber} has no open offer to switch to ${deck.identityCardId}`);
  const fields: Record<string, LogValue> = {};
  for (const write of offer.record ?? []) {
    const declared = definition.logFields.find((field) => field.id === write.field);
    if (!declared || declared.scope !== "perSeat") {
      throw new EngineInvariantError(`hero switch records "${write.field}", which is not a per-seat field`);
    }
    fields[write.field] = logValueOf(declared.type.kind, write.value, write.field);
  }
  const kept = keptGrants(offer.keepGrants ?? "legal", seat.grants, deck, pool);
  const switched: CampaignSeat = {
    seatNumber: seat.seatNumber,
    identityCardId: offer.identityCardId as CardId,
    deck: { identityCardId: deck.identityCardId, aspects: deck.aspects, cards: kept.cards },
    // The chosen printing of the new hero (issue #1186) is the seat's for the rest of the campaign.
    ...(deck.identityPrinting !== undefined ? { identityPrinting: deck.identityPrinting } : {}),
    grants: kept.grants,
    fields,
  };
  return { ...log, seats: log.seats.map((candidate) => (candidate === seat ? switched : candidate)) };
}

function logValueOf(kind: string, value: number | string | boolean, field: string): LogValue {
  if (kind === "number" && typeof value === "number") return { kind: "number", value };
  if (kind === "flag" && typeof value === "boolean") return { kind: "flag", value };
  if (kind === "text" && typeof value === "string") return { kind: "text", value };
  if (kind === "choice" && typeof value === "string") return { kind: "choice", option: value };
  throw new EngineInvariantError(`hero switch records ${typeof value} "${String(value)}" in ${kind} field "${field}"`);
}

/**
 * The grants that follow a switching seat and the new deck holding them, in grant order so the copy limit fills from
 * the first reward on. An engine reading (no official source covers a mid-campaign switch; the pack chooses the mode).
 */
function keptGrants(
  mode: HeroSwitchKeepGrants,
  grants: readonly CampaignGrant[],
  deck: CampaignSeat["deck"],
  pool: CardPool,
): { readonly grants: readonly CampaignGrant[]; readonly cards: readonly DeckCardEntry[] } {
  let cards: DeckCardEntry[] = deck.cards.map((line) => ({ ...line }));
  if (mode === "none") return { grants: [], cards };
  const index = new Map((Array.isArray(pool) ? pool : Object.values(pool)).map((card: AnyCard) => [card.id, card]));
  const identityCard = index.get(deck.identityCardId);
  const identity = identityCard?.type === "hero_identity" ? identityCard : undefined;
  const kept: CampaignGrant[] = [];
  for (const grant of grants) {
    if (mode === "legal" && !grantLegalFor(index.get(grant.cardId), identity, cards, grant, pool)) continue;
    kept.push(grant);
    if (grant.leftOut) continue;
    cards = cards.some((line) => line.cardId === grant.cardId)
      ? cards.map((line) => (line.cardId === grant.cardId ? { ...line, quantity: line.quantity + 1 } : line))
      : [...cards, { cardId: grant.cardId, quantity: 1 }];
  }
  return { grants: kept, cards };
}

function grantLegalFor(
  card: AnyCard | undefined,
  identity: HeroIdentityCard | undefined,
  cards: readonly DeckCardEntry[],
  grant: CampaignGrant,
  pool: CardPool,
): boolean {
  if (!card || !identity) return false;
  // Given by the campaign rather than chosen in deckbuilding, so not bound to a hero or aspect: kept unless it is the
  // new hero itself (RRG 1.8 "Unique Icon", a deck may not hold a card matching its identity).
  if (card.type === "obligation" || ("specificTo" in card && card.specificTo !== undefined)) {
    return !(isUnique(card) && cardsMatch(identity, card));
  }
  // Another hero's card, a Team-Up for others, a unique match. Not the aspect: granted copies are exempt from the
  // deck's aspect restriction, as `validateDeck` judges them (MC27 p. 22, "from any aspect").
  if (!cardLegalForIdentity(card, identity)) return false;
  // A copy the player left out is not in the deck, so it takes no copy-limit slot.
  return grant.leftOut === true || copiesUpToLimit(cards, card.id, identity, pool) > 0;
}
