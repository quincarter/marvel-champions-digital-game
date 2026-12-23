import { trait } from "@mc/content";
import type { AbilityRegistry } from "@mc/engine";
import {
  adjustBoostCount,
  alterEgoAction,
  anyOf,
  boost,
  constant,
  controllerOf,
  defeatingPlayer,
  defineAbilities,
  discard,
  each,
  engage,
  eventTarget,
  find,
  findCard,
  forcedInterrupt,
  forcedResponse,
  gainsKeyword,
  host,
  identityOf,
  ifThen,
  inForm,
  on,
  ownerOf,
  placeThreat,
  query,
  refMatches,
  revealCard,
  self,
  special,
  theMainScheme,
  whenDefeated,
  whenRevealed,
  yourIdentity,
} from "../../dsl/index.js";
import { resolveSettingSpecial, resolveSettingSpecialCost, SETTING } from "./setting.js";

const GENOSHA_TRAIT = trait("GENOSHA");
const ESCAPED_MUTANT = query("attachment", { name: "Escaped Mutant" });
const HAS_MUTANT = { hasAttachment: { name: "Escaped Mutant" } } as const;
const THIS_MINION = query("minion", { self: true });

/**
 * "Your ally": the defeated ally's player. The Mech is an encounter card, so `you` names nobody in its Forced Response;
 * the ally (a player card) is read by its owner. Not the ally's current controller: a stolen ally is the open edge.
 */
const allyOwner = ownerOf(eventTarget);

/** A real player (not "nobody") defeated the card: an encounter card's damage leaves no defeating player. */
const aPlayerDefeated = anyOf(inForm("hero", defeatingPlayer), inForm("alterEgo", defeatingPlayer));

/**
 * Modular encounter set `genosha` (Age of Apocalypse, docs/phase7-wave8.md §1.16, §2.8, §3.24, §3.25, §3.31, §4.1
 * Q15 and Q17): one of Dark Beast's three Setting sets, also a modular set. Setup, Patrol, Guard, Toughness and
 * Hinder 1 per hero are data keywords.
 *
 * Genosha's constant is a live steady grant on the villain. Its Special places 1 threat on the main scheme.
 *
 * Escaped Mutant is "attach to your identity" (data). Its quickstrike grant is read live: a Genosha minion engaged
 * with the host's controller has quickstrike, so Armored Unibike's engage (a Forced Interrupt on entering play, as
 * Dreadpool) is already in effect when it attacks. Armored Unibike with nobody holding the card engages as any minion
 * does (the revealing player). Magistrate's When Defeated finds the card wherever it is and attaches it to the
 * defeating player's identity (moving it from another identity); Police State reveals the found card where it is
 * (Q17 = A: an attached one stays). Both do nothing when no player defeated them.
 *
 * Escaped Mutant's Alter-Ego Action is "Resolve the 'Special' ability on the Setting environment -> discard this
 * card": the Special is the cost (§3.24, `resolveSettingSpecialCost`), so the action is not offered with no Setting
 * environment in play, and with several the player picks which one's Special pays it (Q15 = A).
 *
 * Cards (6):
 * - 45133 Genosha (environment)
 * - 45134 Magistrate (minion)
 * - 45135 Armored Unibike (minion)
 * - 45136 Genoshan Mech (minion)
 * - 45137 Escaped Mutant (attachment)
 * - 45138 Police State (side_scheme)
 */
export const GENOSHA: AbilityRegistry = defineAbilities({
  // Genosha — The villain gains steady.
  "45133.genosha-constant": constant(gainsKeyword({ name: "steady" }, query("villain"))),
  // Special: Place 1 threat on the main scheme.
  "45133.genosha-special": special(placeThreat(1, theMainScheme)),
  // When Revealed: Discard each other Setting environment in play.
  "45133.when-revealed": whenRevealed(discard(each(query("environment", { trait: SETTING, excluding: self })))),

  // Magistrate — Patrol (data). When Defeated: The defeating player finds Escaped Mutant and attaches it to their
  // identity.
  "45134.when-defeated": whenDefeated(
    ifThen(aPlayerDefeated, findCard(ESCAPED_MUTANT, { attachTo: identityOf(defeatingPlayer) })),
  ),
  // [star] Boost: If Escaped Mutant is attached to your identity, this card gains 3 boost icons.
  "45134.boost": boost(ifThen(refMatches(yourIdentity, HAS_MUTANT), adjustBoostCount(3))),

  // Armored Unibike — engages the player with Escaped Mutant attached, if able.
  "45135.armored-unibike-constant": forcedInterrupt(
    on.entersPlay("self"),
    ifThen(
      refMatches(find(query("identity", HAS_MUTANT)), {}, { anywhere: true }),
      engage(self, controllerOf(each(query("identity", HAS_MUTANT)))),
    ),
  ),
  // [star] Forced Response: After Armored Unibike attacks, resolve the Special on the Setting environment. The
  // attacked player resolves it (`usesAttackedPlayer`), but the text names no "you", so it also resolves after an attack
  // that eliminated them (no `againstYou`).
  "45135.armored-unibike-forced-response": forcedResponse(
    { ...on.enemyAttacks("self"), usesAttackedPlayer: true },
    ...resolveSettingSpecial(),
  ),

  // Genoshan Mech — Guard, Toughness (data). [star] Forced Response: After it attacks and defeats one of your allies,
  // resolve the Special twice.
  "45136.genoshan-mech-forced-response": forcedResponse(
    on.defeated(query("ally"), { byAttackFrom: THIS_MINION }),
    ...resolveSettingSpecial(allyOwner),
    ...resolveSettingSpecial(allyOwner),
  ),

  // Escaped Mutant — Each Genosha minion that engages you gains quickstrike.
  "45137.escaped-mutant-constant": constant(
    gainsKeyword(
      { name: "quickstrike" },
      query("minion", { trait: GENOSHA_TRAIT, engagedWithPlayer: controllerOf(host) }),
    ),
  ),
  // Alter-Ego Action: Resolve the Special on the Setting environment -> discard this card.
  "45137.escaped-mutant-action": alterEgoAction({ cost: resolveSettingSpecialCost }, discard(self)),

  // Police State — Hinder 1 per hero (data). When Defeated: The player who defeated this scheme finds the Escaped
  // Mutant attachment and reveals it (found where it is, Q17 = A).
  "45138.when-defeated": whenDefeated(ifThen(aPlayerDefeated, revealCard(find(ESCAPED_MUTANT), defeatingPlayer))),
});

export const GENOSHA_SKIPPED: Readonly<Record<string, string>> = {};
