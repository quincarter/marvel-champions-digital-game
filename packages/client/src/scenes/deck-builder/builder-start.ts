/**
 * A new deck for the builder to edit: the identity's own cards (or a copy of a precon), on the printing "House rules on by
 * default" picks (issue #1443), and on aspects chosen before the builder opened (the Tinkerer's Create deck, #1558).
 */
import type { CardId, Deck, HeroIdentityCard, StarterDeck } from "@mc/content";
import { POOL_VERSION, currentPool } from "../../content/pool.js";
import { scopedLoadedPacks } from "../../packs/game-packs.js";
import { appSession } from "../../session.js";
import { presetAspectsFor, setAspects, setIdentityPrinting, startingDeckOf } from "../../view/deck-builder-model.js";
import { defaultPrintingFor } from "../../view/house-rules.js";

export function newBuilderDeck(
  identity: HeroIdentityCard,
  starter: StarterDeck | null,
  aspects: readonly string[] = [],
): Deck {
  const fresh = startingDeckOf(
    identity,
    starter,
    currentPool(),
    `deck-${crypto.randomUUID()}`,
    POOL_VERSION,
    new Date().toISOString(),
  );
  // "House rules on by default" (issue #1443): a NEW deck starts on that rule's printing of this hero, if it has one.
  const printing = defaultPrintingFor(identity, appSession().settings.houseRulesDefault, scopedLoadedPacks());
  const printed = printing === undefined ? fresh : setIdentityPrinting(fresh, printing as CardId);
  const preset = presetAspectsFor(identity, aspects);
  return preset.length > 0 ? setAspects(printed, preset) : printed;
}
