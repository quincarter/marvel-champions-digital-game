import type { AbilityRegistry } from "@mc/engine";
import { trait } from "@mc/content";
import {
  action,
  activatesBeforeVillain,
  after,
  agile,
  attacksDealAdditionalDamage,
  boost,
  boostIconsCount,
  cannotBeAttachedUnlessInPlay,
  cannotEnterPlay,
  cannotHaveStatus,
  cannotMakeBasicDefenses,
  cannotMakeBasicThwarts,
  cannotSpendCards,
  constant,
  costModifier,
  discardThis,
  doubleStat,
  eitherCost,
  exhaustCardsCost,
  exhaustThis,
  flipCardsCost,
  forcedInterrupt,
  forcedResponse,
  gainsKeyword,
  generatesAmount,
  gets,
  heroAction,
  heroInterrupt,
  heroResponse,
  ignoreBoostAbilities,
  interrupt,
  minDamageTaken,
  on,
  onlyAbilityRemovesThreat,
  reduceDamageTakenFrom,
  reducesDamageTakenFrom,
  resource,
  resourcesGeneratedAsWild,
  response,
  rule,
  setAsideDestination,
  statCannotExceed,
  tagged,
  takeDamageCost,
  upgradesCannotBeRemoved,
} from "./abilities.js";
import {
  anAttackableEnemy,
  applyRuleUntil,
  attack,
  attacksDealAdditionalDamageUntil,
  basicPowerBy,
  blankTextBoxForPlayers,
  cancelBoostedActivation,
  cancelIt,
  cards,
  changeForm,
  chooseOne,
  choosePlayer,
  chooseTarget,
  dealDamage,
  discard,
  doubleNextCardSpent,
  draw,
  enemyActivates,
  enemyAttacksEnemy,
  findCard,
  gainKeywordUntil,
  gainTraitUntil,
  giveBasicPowerBoostCard,
  giveTough,
  ifThen,
  instead,
  loseKeywordUntil,
  loseTraitUntil,
  modifyAttack,
  modifyStat,
  moveCards,
  option,
  playFromHandReducingCost,
  putIntoPlayFacedown,
  ready,
  removeThreat,
  repeatTimes,
  replaceNextVillainPhaseWithPlayerPhase,
  resolveOneTagged,
  resolveTagged,
  retargetAttack,
  scenarioArea,
  selectCards,
  topOfDeck,
  useActionAbility,
  zone,
} from "./effects.js";
import { lastingAmountProblems, validateDefinition } from "./validate.js";
// Costs with a chosen or variable size (#1172).
import {
  alterEgoInterrupt,
  chooseTargetCost,
  chooseXCost,
  damageCardsCost,
  dealDamageToChosenCost,
  discardStatusesCost,
  reduceStatCost,
  removeAllCounters,
  removeCounter,
} from "./abilities.js";
import { canPlayFromHand, varOf } from "./values.js";
// The Focus keyword (#1169).
import { alterEgoAction, spendWithKeyword } from "./abilities.js";
import { paidWithOnlyKeyword } from "./values.js";
// Damage prevention (#1170, #1180).
import { preventsAttackDamageAtMost } from "./abilities.js";
import { eventAmount, hasStatus } from "./values.js";
// Deep's encounter deck count (#1199) and a basic thwart made with ATK (#1200).
import { heal, useAtkInsteadOfThw } from "./effects.js";
import { encounterDeckCount, valueAtMost } from "./values.js";
// Increase threat removed, damage dealt or healed by a card as it is played (#1171).
import { increaseAmount } from "./effects.js";
// A scenario deck's size (#1191).
import { scenarioDeckCountOf } from "./values.js";
// The bottom of the encounter discard pile as a find's and a defeat's destination (#1552).
import { setDefeatDestination } from "./effects.js";
import { whenDefeated } from "./abilities.js";
import {
  allOf,
  ANOTHER_CHARACTER_FOR_ENEMY_ATTACK,
  attackInProgress,
  canUseBasicPower,
  chosen,
  chosenPlayer,
  countOf,
  each,
  eachPlayer,
  eventPlayer,
  eventTarget,
  exists,
  hasTaggedAbility,
  highestBy,
  lastPlayedThisRound,
  lowestBy,
  min,
  not,
  overdefeated,
  perHero,
  query,
  scaled,
  self,
  statOf,
  taggedAbilitiesOn,
  theVillain,
  varAtLeast,
  you,
  youHaveTrait,
  YOUR_IDENTITY,
  yourIdentity,
} from "./values.js";
// What one played event did (#1202 Afterburn, #1203 Force Majeure).
import { addCounters, forEachCard, removeEachCounterFrom } from "./effects.js";
import { countersOn, playedDamagedEnemies, valueAtLeast } from "./values.js";
// An enemy attack on a card that is no character, which players may defend (#1201 Vibranium Vault, Break In).
import { enemyAttacksCard } from "./effects.js";
import { whenRevealed } from "./abilities.js";
import { shuffleInBoundModularSet } from "./effects.js";
import { named } from "./values.js";
// Campaign obligations kept in the villain's area, defeated at no threat (#1198).
import { defeatedWithoutThreat } from "./abilities.js";
import { putIntoPlay } from "./effects.js";
import { find } from "./values.js";
// A delayed effect tied to the card a payment is for (#1208 Magic and Technology).
import { afterThatCardPlayed } from "./effects.js";
// Who a "deal X damage to a character you control →" cost actually damaged (Twice the Genius, `powerhouse-dh`).
import { refMatches } from "./values.js";
// Incited Conflict (community pack Namor).
import { discardFromHand } from "./effects.js";
// Stolen Proto Spectrolyzer (#1216) and Neptune's Trident (#1219).
import { discardFacedownBoostCards, giveBoostCard } from "./effects.js";
import { boostCardsOf, eventSource } from "./values.js";
// Stolen Unstable Molecules (#1217) and Atlantis (#1218).
import { eachPlayerCost, giveStatusesCost } from "./abilities.js";
// Invisible Suckerpunch (#1221).
import { exhaust } from "./effects.js";
import { handCountOf } from "./values.js";
// Limitless Arsenal (#1228).
import { placeThreat } from "./effects.js";
// Find Invisible Components (#1230).
import { alterEgoResponse } from "./abilities.js";
import { eventPaidAmount } from "./values.js";
// #1827.
import { statusCounter } from "./abilities.js";
import { bindTargets, discardDebuff, empower, giveDebuff, removeStatusWithTrait, weaken } from "./effects.js";
import { statusTraitCount, withStatusTrait } from "./values.js";
// Moving damage between characters (#1827).
import { moveDamage } from "./effects.js";

/**
 * DSL shapes the engine supports that no base card uses yet, so the mod SDK's feature walk over the base registry
 * (`dslFeatures(PLAYABLE_DEPS.abilities)`, `SUPPORTED_DSL_FEATURES`) would not find them, and a custom-content pack that
 * uses them would be refused by a client that can run it (docs/custom-content-packs.md §6, §11.2). One small example
 * definition per primitive, built with the same builders a pack script uses; the SDK walks these with the base
 * registry. Never registered with the engine: no card id here is a real card, and nothing plays them.
 *
 * Add an entry with each engine primitive that lands for custom content before any base card uses it; it can go once a
 * base card does.
 */
/** "If it already has steady or stalwart", not counting what this card itself grants. */
const ALREADY_STEADY_OR_STALWART = query("villain", {
  hostOfSelf: true,
  anyOf: [
    { withKeyword: "steady", keywordNotFromSelf: true },
    { withKeyword: "stalwart", keywordNotFromSelf: true },
  ],
});

/** An aspect or basic card that is not a player side scheme (`engine-only.increase-amount-from-play`). */
const ASPECT_OR_BASIC_PLAYED = {
  anyOf: [{ classification: "aspect" }, { classification: "basic" }],
  not: { playerSideScheme: true },
} as const;

export const ENGINE_ONLY_DSL_EXAMPLES: AbilityRegistry = {
  // "Put each into play in the villain's game area" (`ff-campaign-cards-dh` booklet p. 10, #1198):
  // `putIntoPlay.villainArea`, an obligation no player holds, whose abilities any player may resolve.
  "engine-only.put-into-villain-area": action(
    putIntoPlay(find(query("obligation", { name: "Extinguish Fires" })), you, { villainArea: true }),
  ),
  // Extinguish Fires' "When Defeated: Flip this card." on an obligation that holds threat (#1198): defeated when its
  // last threat is removed, as a side scheme is (`RuleSpec defeatedWithoutThreat`).
  "engine-only.defeated-without-threat": constant(defeatedWithoutThreat()),
  // "After you play an Aerial or Fire event that damages an enemy, place 1 flame counter on that enemy. If they have 3
  // or more flame counters on them, remove each flame counter and deal 3 damage to them." (community pack
  // `ff-player-cards-dh`, Afterburn; #1202): `cardPlayed`'s `damagedEnemies` result, each enemy as `playedDamagedEnemies`.
  "engine-only.played-event-damaged": heroResponse(
    on.youPlayedEventThat(query("event", { anyTrait: [trait("Aerial"), trait("Fire")] }), { damagesEnemy: true }),
    forEachCard(
      "enemy",
      playedDamagedEnemies,
      addCounters("flame", 1, chosen("enemy")),
      ifThen(valueAtLeast(countersOn(chosen("enemy"), "flame"), 3), [
        removeEachCounterFrom(chosen("enemy"), "flame"),
        dealDamage(3, chosen("enemy")),
      ]),
    ),
  ),
  // "After you remove any amount of threat from 2 or more schemes with a single event" (community pack
  // `ff-player-cards-dh`, Force Majeure; #1203): `cardPlayed`'s `threatRemovedFromSchemes` result.
  "engine-only.played-event-schemes": heroResponse(
    on.youPlayedEventThat(query("event"), { threatRemovedFromAtLeast: 2 }),
    { cost: exhaustThis },
    giveTough(yourIdentity),
  ),
  // Agile X: "reduce damage taken from undefended villain and villainous attacks by X" (`reduceDamageTaken`'s
  // `onlyUndefended` and `onlyAttacker`).
  "engine-only.agile": constant(agile(1, { categories: ["hero"], controller: "you" })),
  // "First Player Action: Exhaust Enhanced Equipment → choose a player. Reduce the damage dealt by each minion engaged
  // with that player by 1 until the end of the round." (community pack `ff-campaign-cards-dh`; #1231): every damage
  // those minions deal, their attacks' and their abilities' alike (`reduceDamageTaken.fromSource`). Only the chosen
  // player is fixed; which minions are engaged with them is read live (RRG 1.8 "Lasting Effects", p. 26).
  "engine-only.reduce-damage-from-source": action(
    { cost: exhaustThis, firstPlayerOnly: true },
    choosePlayer("player"),
    applyRuleUntil(
      reduceDamageTakenFrom({}, 1, query("minion", { engagedWithPlayer: chosenPlayer("player") })),
      "endOfRound",
    ),
  ),
  // The same as a constant: "Reduce all damage your hero takes from minions by 1."
  "engine-only.reduces-damage-from-source": constant(reducesDamageTakenFrom(YOUR_IDENTITY, 1, query("minion"))),
  // "If the last card you played this round was a [title] event, reduce the cost to play this card by 1"
  // (`Predicate lastPlayedThisRound`).
  "engine-only.last-played": constant(
    costModifier({
      delta: -1,
      appliesTo: { self: true },
      activeIn: "hand",
      while: lastPlayedThisRound(query("event", { identitySetOf: you })),
    }),
  ),
  // "Each player who discarded … may treat this card's printed text box as if it were blank" (`blankTextBox`'s
  // `forPlayers`).
  "engine-only.per-player-blank": action(blankTextBoxForPlayers(self, eachPlayer, "endOfPhase")),
  // "When [your hero] uses a basic power, you may give him a boost card" (`giveBasicPowerBoostCard`).
  "engine-only.basic-power-boost": heroInterrupt(on.basicPowerUsing(YOUR_IDENTITY), giveBasicPowerBoostCard()),
  // "An ally you control uses a basic power ... it does not take consequential damage for this use." (community pack
  // `alicia-masters-est`, Clay; #1178): `BasicPowerTerms.character` as a query, and `noConsequentialDamage`.
  "engine-only.ally-basic-power-no-consequential": action(
    {
      while: canUseBasicPower(["attack", "thwart"], you, {
        character: query("ally", { controller: "you" }),
        noConsequentialDamage: true,
      }),
    },
    basicPowerBy(you, ["attack", "thwart"], {
      terms: { character: query("ally", { controller: "you" }), noConsequentialDamage: true },
    }),
  ),
  // A tagged ability with no trigger ("speech bubbles"; `AbilityTriggerSpec special.tag`): "Draw 1 card now".
  "engine-only.tagged": tagged("pinkBubble", draw(1)),
  // "Resolve whatever is written in a PINK BUBBLE in play" (`resolveSpecials` `tag` and `pick: "one"`).
  "engine-only.resolve-one-tagged": action(resolveOneTagged("pinkBubble")),
  // "Remove this card from the game → resolve all the PINK BUBBLES in play", its own included (`of` with `cards`).
  "engine-only.resolve-all-tagged": action(resolveTagged("pinkBubble", { of: self, bind: "bubbles" })),
  // "Deal X damage, where X equals the PINK BUBBLES you control" (`ValueSpec taggedAbilities`).
  "engine-only.tagged-count": action(dealDamage(taggedAbilitiesOn("pinkBubble", { controller: "you" }), theVillain)),
  // "Increase the cost of each card with a PINK BUBBLE you play by 2" (`TargetQuery hasTaggedAbility`).
  "engine-only.has-tagged": constant(
    costModifier({ delta: 2, appliesTo: query("upgrade", { controller: "you", ...hasTaggedAbility("pinkBubble") }) }),
  ),
  // "When the villain phase would begin, instead … start another player phase" (`replaceNextVillainPhaseWithPlayerPhase`).
  "engine-only.extra-player-phase": forcedInterrupt(
    on.phaseBeginning("villain"),
    cancelIt(),
    replaceNextVillainPhaseWithPlayerPhase(),
  ),
  // "[star] Boost: Cancel this activation" (`cancelBoostedActivation`; community pack `mephisto-nep`, Blackheart).
  "engine-only.boost-cancels-activation": boost(cancelBoostedActivation()),
  // "Ignore one keyword or trait on one card until the end of the round" (`grantKeywordUntil` / `grantTraitUntil`'s
  // `loses`).
  "engine-only.lose-keyword": action(loseKeywordUntil({ name: "guard" }, theVillain, "endOfRound")),
  "engine-only.lose-trait": action(loseTraitUntil(trait("ELITE"), theVillain, "endOfRound")),
  // "You cannot flip [a card] until the start of the next villain phase" (`applyRuleUntil` with a `cannotFlip` rule).
  "engine-only.lasting-flip-lock": action(
    applyRuleUntil({ kind: "cannotFlip", target: query("upgrade", { controller: "you" }) }, "nextVillainPhaseBegins"),
  ),
  // "After you discard a tough status card from The Thing, your attacks deal 1 additional damage until the end of the
  // phase" (community pack `the-thing-dh`, Take That!; #1182): a lasting `attacksDealExtraDamage` rule with `attacker`.
  "engine-only.attacks-deal-additional-damage-until": response(
    on.statusDiscarded("tough", YOUR_IDENTITY),
    attacksDealAdditionalDamageUntil(1, { target: query("enemy"), attacker: YOUR_IDENTITY }, "endOfPhase"),
  ),
  // "After you heal 4 or more damage from Ben Grimm, give him a tough status card" (community pack `the-thing-dh`,
  // Ever-Lovin' Blue-Eyed Thing; #1165): `on.healed` `byYou`, which hears your basic recovery's healing too. `byYou`
  // is for text that says "you heal"; for "after Ben Grimm heals" (any source) leave it out.
  "engine-only.healed": response(after.healed(YOUR_IDENTITY, { atLeast: 4, byYou: true }), giveTough(yourIdentity)),
  // "After you pay for an event using a [energy] resource, …" (community pack `namor-ody`, Neptune's Trident; #1175):
  // `on.youPaidFor`, a response after the costs are paid and before that event resolves.
  "engine-only.paid-for": response(after.youPaidFor(query("event"), { using: "energy" }), draw(1)),
  // "When Namor is targeted by another friendly character's Action, …" (community pack `namor-ody`, Arrogance; #1177):
  // `TriggerEvent targetChosen`, raised before the targeting effect resolves.
  "engine-only.targeted": interrupt(
    on.targeted("self", { byTiming: "action", byOther: true, byFriendly: true }),
    draw(1),
  ),
  // "The minion with the lowest SCH gets +1 ATK and +1 SCH" (community pack `the-thing-dh`, Pulling The Strings;
  // #1181): `TargetQuery.rankedBy`, a constant's target ranked by a stat among the cards in play.
  "engine-only.ranked-by": constant(
    gets("atk", 1, lowestBy(query("minion"), "sch")),
    gets("sch", 1, lowestBy(query("minion"), "sch")),
  ),
  // "The minion with the most remaining hit points engaged with each player gains villainous" (New York Villainy B,
  // community pack `ff-doctor-doom-dh`; #1223): `rankedBy` by remaining hit points, one per engaged player.
  "engine-only.ranked-by-remaining-hp-per-player": constant(
    gainsKeyword({ name: "villainous" }, highestBy(query("minion"), "remainingHp", { per: "engagedPlayer" })),
  ),
  // "Discard 1 upgrade you control at random" (`CardSelector ref.random`: a seeded random pick among cards in play).
  "engine-only.random-in-play": action(
    selectCards("upgrade", cards(each(query("upgrade", { controller: "you" })), undefined, { random: 1 })),
    discard(chosen("upgrade")),
  ),
  // "Muse attacks … If this attack defeats a character, heal 1 damage from Muse for each point of excess damage":
  // `enemyAttacksEnemy`'s `bind`, read as `<bind>.excessDealt` by what follows in the same replacement.
  "engine-only.enemy-attacks-enemy-bind": forcedInterrupt(
    on.enemyAttacks("self"),
    instead(enemyAttacksEnemy(self, theVillain, { bind: "hit" })),
  ),
  // "Put 1 card from the top of your deck facedown into Damnation" (`moveCards.facedown`, a `{ scenarioArea }`
  // destination; community pack `mephisto-nep`).
  "engine-only.facedown-into-area": action(
    moveCards(topOfDeck(1), { scenarioArea: "Damnation" }, undefined, { facedown: true }),
  ),
  // "Look at 1 card in Damnation → shuffle it back into its owner's deck" (`CardSelector scenarioArea.random`).
  "engine-only.random-from-area": action(moveCards(scenarioArea("Damnation", undefined, { random: 1 }), "deckShuffle")),
  // "When a card is set aside from a player's deck, put it facedown into Damnation instead" (`RuleSpec
  // setAsideDestination`).
  "engine-only.set-aside-destination": constant(setAsideDestination("Damnation", { facedown: true, from: ["deck"] })),
  // "Double the THW value of your identity" (`RuleSpec multiplyStat`).
  "engine-only.double-stat": constant(doubleStat("thw", YOUR_IDENTITY)),
  // "Namor's ATK cannot exceed 4." (Namor ally, community pack `ff-campaign-cards-dh` 34; `RuleSpec statCannotExceed`,
  // #1229).
  "engine-only.stat-cannot-exceed": constant(statCannotExceed({ self: true }, "atk", 4)),
  // "Your identity cannot take damage less than its DEF from each attack" (`RuleSpec minDamageTakenPerAttack`).
  "engine-only.min-damage-taken": constant(
    minDamageTaken(YOUR_IDENTITY, statOf({ kind: "slot", slot: "affected" }, "def")),
  ),
  // "Each resource you generate is considered a wild resource" (`RuleSpec resourcesGeneratedAsWild`).
  "engine-only.resources-as-wild": constant(resourcesGeneratedAsWild(you)),
  // "Put the top card of your discard pile facedown engaged with you as a Mystic minion" (`putIntoPlayFacedown.from`).
  "engine-only.facedown-from-discard": action(
    putIntoPlayFacedown(you, { kind: "minion", traits: [trait("MYSTIC")] }, 1, { from: "discard" }),
  ),
  // "Put the top card of the encounter discard pile into play facedown, engaged with you as a Lilin minion" (Lilith,
  // community pack `mephisto-nep` 1.2.6, #1552: `putIntoPlayFacedown.from: "encounterDiscard"`).
  "engine-only.facedown-from-encounter-discard": action(
    putIntoPlayFacedown(you, { kind: "minion", traits: [trait("LILIN")] }, 1, { from: "encounterDiscard" }),
  ),
  // "When a card is discarded from the top of the encounter deck, put that card into play facedown, engaged with you as
  // a Lilin minion" (Lilin Army, `mephisto-nep` 1.2.6, #1552: `putIntoPlayFacedown.cards`).
  "engine-only.facedown-named-cards": forcedResponse(
    on.discardedFromEncounterDeck(),
    putIntoPlayFacedown(you, { kind: "minion", traits: [trait("LILIN")] }, 1, {
      from: "encounterDiscard",
      cards: cards(eventTarget),
    }),
  ),
  // The same text as the interrupt it prints (#1552: `TriggerEvent encounterCardBeingDiscarded`), replacing the discard
  // with the card still on top of the encounter deck. (Limit once per player per round.)
  "engine-only.would-be-discarded-from-encounter-deck": forcedInterrupt(
    on.wouldBeDiscardedFromEncounterDeck(),
    { limit: { count: 1, period: "round", per: "eventPlayer" } },
    instead(putIntoPlayFacedown(you, { kind: "minion", traits: [trait("LILIN")] }, 1, { cards: cards(eventTarget) })),
  ),
  // "After a facedown Lilin minion is defeated, place that card at the bottom of the encounter discard pile" (Lilin
  // Army, #1552: `CardDestination "encounterDiscardBottom"`).
  "engine-only.encounter-discard-bottom": forcedResponse(
    on.defeated(query("minion", { facedown: true })),
    moveCards(cards(eventTarget), "encounterDiscardBottom"),
  ),
  // The same destination wherever a `CardDestination` is taken (#1552): a find, a defeated card's own When Defeated, a
  // constant defeat destination and one applied for a while.
  "engine-only.find-to-encounter-discard-bottom": action(findCard(query("minion"), "encounterDiscardBottom")),
  "engine-only.defeated-to-encounter-discard-bottom": whenDefeated(setDefeatDestination("encounterDiscardBottom")),
  "engine-only.defeat-rule-to-encounter-discard-bottom": constant(
    rule({ kind: "defeatDestination", target: query("minion", { facedown: true }), to: "encounterDiscardBottom" }),
  ),
  "engine-only.defeat-rule-until-to-encounter-discard-bottom": action(
    applyRuleUntil(
      { kind: "defeatDestination", target: query("minion", { facedown: true }), to: "encounterDiscardBottom" },
      "endOfRound",
    ),
  ),
  // "When a card is put into Damnation from a player's deck, put 1 additional card into Damnation from that player's
  // deck" (`TriggerEvent cardPutIntoScenarioArea`).
  "engine-only.put-into-area": forcedResponse(
    on.cardPutIntoScenarioArea("Damnation", { from: "deck", notFromSelf: true }),
    moveCards(topOfDeck(1, eventPlayer), { scenarioArea: "Damnation" }, undefined, { facedown: true }),
  ),
  // "Discard this card → Mephisto activates against you. Apply this card's boost icons for this activation as if it
  // were a boost card" (`enemyActivation.boostCards`).
  "engine-only.activation-boost-card": response(
    on.yourTurnBegins(),
    { cost: discardThis },
    enemyActivates(theVillain, { against: you, boostCards: self }),
  ),
  // "Yaka Arrow cannot be attached to cards unless it is in play" (`attachedOnlyWhileInPlay`; community pack `yondu-dh`).
  "engine-only.attached-only-in-play": constant(cannotBeAttachedUnlessInPlay),
  // "Attached villain gains steady. If it already has steady or stalwart, it gets +4[per_hero] hit points instead"
  // (Rose's Greenhouse, `the-rose-bf`): `TargetQuery.keywordNotFromSelf` leaves this card's own grant out of the check.
  "engine-only.keyword-not-from-self": constant(
    gainsKeyword({ name: "steady" }, query("villain", { hostOfSelf: true }), {
      while: not(exists(ALREADY_STEADY_OR_STALWART)),
    }),
    gets("hp", perHero(4), query("villain", { hostOfSelf: true }), { while: exists(ALREADY_STEADY_OR_STALWART) }),
  ),
  // "Response: After you ready your cards at the end of the player phase, for each 2 upgrades you readied this way,
  // deal 1 damage to an enemy or remove 1 threat from a scheme (to a maximum of 3)" (Web-Sling, `spider-punisher-tw`):
  // `TriggerEvent endPhaseCardsReadied`, its cards in slot `readied.cards`.
  "engine-only.cards-readied-at-phase-end": response(
    on.yourCardsReadiedAtPhaseEnd(),
    repeatTimes(
      min(scaled(countOf(query("upgrade", { inSlot: "readied.cards" })), { divide: { by: 2, round: "down" } }), 3),
      chooseOne(
        option("Deal 1 damage to an enemy", chooseTarget("enemy", query("enemy")), dealDamage(1, chosen("enemy"))),
        option(
          "Remove 1 threat from a scheme",
          chooseTarget("scheme", query("scheme")),
          removeThreat(1, chosen("scheme")),
        ),
      ),
    ),
  ),
  // "Hero Response: After you defend against an attack, exhaust this card → … or resolve an 'Action' ability on a card
  // you control" (War Machine Armor, `punisher-msp`): `EffectSpec useActionAbility`, its cost paid, out of turn.
  "engine-only.use-action-ability": heroResponse(
    after.defends(YOUR_IDENTITY),
    { cost: exhaustThis },
    useActionAbility(),
  ),
  // "When a character with one or more Exposed status cards is attacked, … that attack deals 1 additional damage for
  // each" (Sentinel's Expose insert, `sentinel-tw`): Exposed as `exposed` counters (`perCounterOnTarget`).
  "engine-only.extra-damage-per-counter": constant(
    attacksDealAdditionalDamage(1, { target: query("enemy"), perCounterOnTarget: "exposed" }),
  ),
  // "Hero Response: After you overdefeat a side scheme (remove more threat from it than it had), discard this card"
  // (Rose's Greenhouse, `the-rose-bf`): `ValueSpec defeatExcessThreat`, read by the DSL's `overdefeated`.
  "engine-only.overdefeated": response(
    on.schemeDefeated(query("sideScheme"), { byYou: true }),
    { while: overdefeated },
    discard(self),
  ),
  // "After the Yaka Arrow upgrade is removed from an enemy, deal 1 damage to that enemy" (`TriggerEvent cardUnattached`).
  "engine-only.card-unattached": response(
    on.cardUnattached(query("upgrade", { name: "Yaka Arrow" }), { from: query("enemy") }),
    dealDamage(1, eventTarget),
  ),
  // "After an identity-specific card is discarded by an ability, tuck that card under here from your discard pile"
  // ("Don't Make Me Angry!", `hulk-angry-bf`; #922): `TriggerEvent cardDiscardedFromHand`, a card an ability discards
  // from a hand. No base card hears it yet, so without this a pack using it was refused as needing an app update.
  "engine-only.card-discarded-from-hand": response(
    on.cardDiscardedFromHand({ card: query([], { classification: "identitySpecific" }), yours: true }),
    moveCards(cards(eventTarget), "hand"),
  ),
  // "After you spend this card, treat the next card you spend as if it has double the resources" until the end of the
  // round (`RuleSpec doubleNextCardSpent`; community pack `yondu-dh`, Jackpot!).
  "engine-only.double-next-card-spent": response(
    on.youSpendThis(),
    applyRuleUntil(doubleNextCardSpent(), "endOfRound"),
  ),
  // "Upgrades cannot be removed from Sav'rkk" (`RuleSpec cannotLeaveHost`).
  "engine-only.cannot-leave-host": constant(upgradesCannotBeRemoved()),
  // "Summon the Tahlei upgrade and add it to your hand": search everywhere in or out of play (`findCard.anywhere`).
  "engine-only.find-anywhere": action(
    findCard(query("upgrade", { name: "Tahlei" }), "hand", { owner: you, anywhere: true }),
  ),
  // The Punisher community scenario (`punisher-pk`). "Ignore each 'Boost' ability" during his attacks on minions, the
  // icons still counting (`RuleSpec ignoreBoost` `only: "abilities"`).
  "engine-only.ignore-boost-abilities": constant(
    ignoreBoostAbilities(
      { self: true },
      { while: attackInProgress({ attacker: { self: true }, target: query("minion") }) },
    ),
  ),
  // "Each boost icon counts twice during The Punisher's attacks against minions" (`RuleSpec boostIconsMultiplied`).
  "engine-only.boost-icons-multiplied": constant(
    boostIconsCount(2, query("villain"), {
      while: attackInProgress({ attacker: query("villain"), target: query("minion") }),
    }),
  ),
  // "During step 2 of the villain phase, Barracuda activates against you before The Punisher does" (`RuleSpec
  // activatesBeforeVillain`).
  "engine-only.activates-before-villain": constant(activatesBeforeVillain()),
  // "Minions cannot stun him" (`RuleSpec cannotHaveStatus` `from`).
  "engine-only.cannot-have-status-from": constant(cannotHaveStatus(["stunned"], { from: query("minion") })),
  // "When The Punisher attacks Jigsaw, give The Punisher an additional boost card for this attack": an interrupt to an
  // enemy's attack on this card (`on.thisIsAttacked`, heard on `enemyAttacksEnemy`) that gives it another boost card.
  "engine-only.attacked-by-enemy-extra-boost": forcedInterrupt(
    on.thisIsAttacked({ by: query("villain") }),
    modifyAttack({ extraBoostCards: 1 }),
  ),
  // "Deal 4 damage to an enemy. This attack ignores guard." (Hammer Throw, `throg-ptt`): the attack's own guard waiver
  // (`EffectSpec attack.ignores`).
  "engine-only.attack-ignores-guard": heroAction(
    { label: ["attack"] },
    anAttackableEnemy("enemy"),
    attack(4, chosen("enemy"), { ignores: ["guard"] }),
  ),
  // "Resource: Exhaust Avengers' Cache → generate a [wild] resource for a 'Pool card." (`punisher-msp`): a resource
  // usable only while paying for a card of one aspect (`generatesFor` with the query's `aspect`, read by `matchesQuery`).
  // "As an additional cost to play this event, exhaust or destroy Arms (Intact)" (Rocket Punch, `sentinel-tw`): destroy
  // flips the Component to its Destroyed side and deals 2 unpreventable damage (`AbilityCost.flipCards` beside
  // `takeDamageCost(2, { unpreventable: true })`, `AbilityCost.damageSelfUnpreventable`).
  "engine-only.flip-cards-cost": heroAction(
    {
      cost: eitherCost(exhaustCardsCost(query("upgrade", { name: "Arms (Intact)" })), [
        flipCardsCost(query("upgrade", { name: "Arms (Intact)" })),
        takeDamageCost(2, { unpreventable: true }),
      ]),
    },
    draw(1),
  ),
  // "Resource: … generate a [wild] resource for an upgrade ability" (With Great Firepower, `spider-punisher-tw`):
  // `AbilityDefinition.generatesForAbility`, only for an ability's cost on an upgrade, never to play one.
  "engine-only.generates-for-ability": resource(
    { wild: 1 },
    { cost: exhaustThis, generatesFor: query("upgrade"), forAbility: true },
  ),
  // "You can exhaust any number of Weapon or Tech upgrades you control to generate that many [wild] resources while
  // paying for this card" (Enhanced Combat Sense, `spider-punisher-tw`): a resource ability in hand (`activeIn: "hand"`)
  // that pays for its own card alone; "for each upgrade you exhausted" reads `paid.ability.<its id>`.
  "engine-only.hand-resource-for-itself": resource(
    generatesAmount("wild", countOf(query("upgrade", { inSlot: "exhausted" }))),
    {
      inHand: true,
      cost: exhaustCardsCost(query("upgrade", { controller: "you", anyTrait: [trait("Weapon"), trait("Tech")] }), {
        min: 1,
        slot: "exhausted",
      }),
    },
  ),
  // "Action: Exhaust Yancy Street Gang → deal 1 damage to a character. This damage gains piercing. If a tough status
  // card was discarded this way, ready Yancy Street Gang." (community pack `the-thing-dh`): damage that is no attack's
  // with piercing (`EffectSpec dealDamage.piercing`), and its `<bind>.toughDiscarded` result.
  "engine-only.piercing-damage": action(
    { cost: exhaustThis },
    chooseTarget("character", query("character")),
    dealDamage(1, chosen("character"), { piercing: true, bind: "hit" }),
    ifThen(varAtLeast("hit.toughDiscarded"), ready(self)),
  ),
  // "Play a card from your hand, reducing its cost by 1. If you do, …" (Matter Manipulation, community pack
  // `powerhouse-dh`; #1173): `playFromHand.bind`, `<bind>.count` 1 once a card is played.
  "engine-only.play-if-you-do": action(
    playFromHandReducingCost(1, you, { optional: true, bind: "played" }),
    ifThen(varAtLeast("played.count"), draw(1)),
  ),
  // "Change your form. Then, if you changed to [Invisible] …" (Spectral Shift, community pack `invisible-woman-dh`;
  // #1173): `changeForm.bind`, `<bind>.changed` 0 when the change was stopped.
  // The same play gated on whether one can be made: "play a card from your hand, reducing its cost by 1" is offered only
  // while a card could be played with that reduction (`canPlayFromHand` with `reduction`; Matter Manipulation,
  // community pack `powerhouse-dh`).
  "engine-only.play-if-playable-reduced": action(
    ifThen(
      canPlayFromHand(undefined, you, { kind: "const", value: 1 }, { ignoreActionTiming: true }),
      playFromHandReducingCost(1, you, { bind: "played" }),
    ),
  ),
  "engine-only.change-form-if-changed": action(
    changeForm(you, undefined, { bind: "shift" }),
    ifThen(allOf(varAtLeast("shift.changed"), youHaveTrait(trait("Invisible"))), draw(1)),
  ),
  // "Threat can only be removed from this scheme by Brainstorm's 'String Theory' ability." (Broad Theory, community
  // pack `brainstorm-dh`; #1168): `threatCannotBeRemoved` with `exceptAbility`, here naming the example above.
  "engine-only.only-ability-removes-threat": constant(
    onlyAbilityRemovesThreat({ self: true }, "engine-only.piercing-damage"),
  ),
  // "Interrupt: When an enemy attacks you, choose another character in play to be the target of that attack" (Change
  // of Plans, community pack `alicia-masters-est`; #1179): `retargetAttack` onto any character, an enemy included,
  // chosen with `TargetQuery.canTakeEnemyAttackInProgress`.
  "engine-only.retarget-enemy-attack": heroInterrupt(
    // "You" is your identity (FFG ruling November 17, 2026 - Ruling 2): an attack already moved is not redirected again.
    on.enemyAttacks({ categories: ["enemy"] }, { againstYourIdentity: true }),
    chooseTarget("newTarget", ANOTHER_CHARACTER_FOR_ENEMY_ATTACK),
    retargetAttack(chosen("newTarget")),
  ),
  // "Response: After you exhaust Valeria Richards, …" (community pack `brainstorm-dh`, Brainstorm; #1166):
  // `on.exhausted` `byYou`, heard after an exhaust cost, a basic power or an effect of yours.
  "engine-only.exhausted": response(after.exhausted("self", { byYou: true }), draw(1)),
  "engine-only.generates-for-aspect": resource(
    { wild: 1 },
    { cost: exhaustThis, generatesFor: query([], { aspect: "pool" }) },
  ),
  // "Attached character cannot use basic powers" (community pack `alicia-masters-est`, Bound; #1174): its thwart half,
  // `cannotThwart` with `basicOnly`; "(thwart)" abilities stay usable.
  "engine-only.cannot-basic-thwart": constant(cannotMakeBasicThwarts()),
  // Its defense half: `cannotDefend` with `basicOnly`; "(defense)" abilities stay usable.
  "engine-only.cannot-basic-defend": constant(cannotMakeBasicDefenses()),
  // "You cannot spend cards with a printed [wild] resource." (community pack `powerhouse-dh`, Restrained Wild Side;
  // #1174): the `cannotSpendCards` rule.
  "engine-only.cannot-spend-cards": constant(cannotSpendCards(you, { printedResource: "wild" })),
  // "Interrupt: When you discard The Silver Surfboard, …" (community pack `silver-surfer-dh`; #1176): discarded by you,
  // as a cost you pay, by a player card effect you resolve, or by an encounter effect you resolve that discards a card
  // you control however it was picked (a choice, a superlative such as "the upgrade you control with the lowest cost",
  // or a bound target; RRG v1.8 "You, Your", p. 49) (`EventPattern.discardedByYou`, `cardLeavesPlay.discardedBy`).
  "engine-only.discarded-by-you": interrupt(on.playerCardDiscardedFromPlay({ who: "self", by: "you" }), draw(1)),
  // "After you spend a [Superpower] card as a resource or discard it from your hand without it being played, return it
  // to your hand." (Mister Fantastic's Flexibility, community pack `mister-fantastic-dh`; #1176): `cardSpentFromHand`,
  // and `cardDiscardedFromHand` with the discard down to hand size (`how: "handSize"`).
  "engine-only.card-spent-from-hand": response(
    on.either(
      on.cardSpentFromHand({ card: query([], { trait: trait("Superpower") }), yours: true }),
      on.cardDiscardedFromHand({
        card: query([], { trait: trait("Superpower") }),
        yours: true,
        how: ["effect", "cost", "handSize"],
      }),
    ),
    moveCards(cards(eventTarget), "hand"),
  ),
  // "… shuffle the bottom-most 4 cards from your discard pile into your deck." (Atlantis, community pack `namor-ody`;
  // #1176): `zone` with `bottom`.
  "engine-only.zone-bottom": action(moveCards(zone("discard", you, { bottom: 4 }), "deckShuffle")),
  // "Deal X damage to a character you control → …" (Twice the Genius, community pack `powerhouse-dh`; #1172): X the
  // payer's pick (`chooseXCost`), dealt by a value-sized `damageCardsCost` and read by the effects.
  "engine-only.choose-x-damage": action(
    {
      cost: [chooseXCost({ max: 5 }), damageCardsCost(query(["identity", "ally"], { controller: "you" }), varOf("x"))],
    },
    draw(varOf("x")),
  ),
  // "Deal X damage to a character you control → … If a Genius was damaged this way, …" (Twice the Genius, community pack
  // `powerhouse-dh`): `damageCardsCost`'s `bindDamaged`, the characters that took the cost's damage after prevention
  // (slot `hit`) and the damage taken (`hit.amount`), read once the cost's damage has resolved.
  "engine-only.damage-cost-bind-damaged": action(
    {
      cost: [
        chooseXCost({ max: 5 }),
        damageCardsCost(query(["identity", "ally"], { controller: "you" }), varOf("x"), { bindDamaged: "hit" }),
      ],
    },
    ifThen(
      refMatches(chosen("hit"), query([], { trait: trait("Genius") }), { anywhere: true }),
      draw(varOf("hit.amount")),
      draw(1),
    ),
  ),
  // The same with the character picked by `dealDamageToChosenCost`.
  "engine-only.choose-x-deal-damage": action(
    { cost: [chooseXCost({ max: 5 }), dealDamageToChosenCost(query(["identity", "ally"]), varOf("x"))] },
    draw(varOf("x")),
  ),
  // "When you recover, reduce your REC by X → shuffle X Powerhouse cards …" (Franklin Richards, `powerhouse-dh`; #1172):
  // `reduceStatCost`, for that recovery only.
  "engine-only.reduce-stat": alterEgoInterrupt(
    on.basicRecovery(YOUR_IDENTITY),
    { cost: reduceStatCost("rec") },
    draw(varOf("x")),
  ),
  // "Discard any number of tough status cards from characters you control → (3 damage for each)" (Forceful, community
  // pack `invisible-woman-dh`; #1172): `discardStatusesCost`, the count bound.
  "engine-only.discard-statuses": action(
    { cost: discardStatusesCost("tough", query(["identity", "ally"], { controller: "you" }), { bind: "n" }) },
    draw(varOf("n")),
  ),
  // "Remove all flame counters from X enemies → … heal 1 damage for each flame counter removed this way" (Radiate,
  // community pack `human-torch-dh`; #1172): `chooseTargetCost` with a count, `removeAllCounters` summed over its slot.
  "engine-only.choose-targets-remove-all": action(
    {
      cost: {
        ...chooseTargetCost(query(["minion", "villain"], { hasCounter: "flame" }), "flamed", { bind: "n" }),
        ...removeAllCounters("flame", { from: chosen("flamed"), bind: "x" }),
      },
    },
    draw(varOf("x")),
  ),
  // "Remove all flame counters from X enemies →" on an event printed with cost X (Radiate's Action, community pack
  // `human-torch-dh`; review of #1172): the pick sized by the X paid (`count: varOf("x")`, `InPlayCostPick.count`).
  "engine-only.choose-targets-count-x": action(
    {
      minX: 1,
      cost: {
        ...chooseTargetCost(query(["minion", "villain"], { hasCounter: "flame" }), "flamed", { count: varOf("x") }),
        ...removeAllCounters("flame", { from: chosen("flamed"), bind: "removed" }),
      },
    },
    draw(varOf("removed")),
  ),
  // "Remove a counter from a [[Tech]] upgrade →" (Energy Surge, community pack `infamous-iron-man-aqt`; #1172): a
  // counter cost of any type, read off the upgrade the cost chooses.
  "engine-only.any-counter-cost": alterEgoAction(
    {
      cost: {
        ...chooseTargetCost(query("upgrade", { controller: "you", trait: trait("Tech") }), "tech"),
        ...removeCounter("any", 1, { from: chosen("tech") }),
      },
    },
    draw(1),
  ),
  // "Cards in your hand with the Tactic trait gain Focus." (Brainstorming, community pack `brainstorm-dh`; #1169): a
  // keyword grant to hand cards (`inHandOf`). The keyword's cost reduction is the engine's.
  "engine-only.focus-in-hand": constant(gainsKeyword({ name: "focus" }, { trait: trait("TACTIC"), inHandOf: you })),
  // "If you paid for this card using only Focus resources" (#1169): `paidWithOnlyKeyword`.
  "engine-only.paid-only-with-keyword": action(ifThen(paidWithOnlyKeyword("focus"), draw(1))),
  // "Alter-Ego Action: Spend 3 Focus resources → discard this obligation." (Strained Relationships, `brainstorm-dh`;
  // #1169): `spendWithKeyword`.
  "engine-only.spend-with-keyword": alterEgoAction({ cost: spendWithKeyword(3, "focus") }, draw(1)),
  // "When The Maker would take 3 or less damage from an attack, if he has a tough status card, prevent all of that
  // damage (he keeps the tough card)." (community pack `brainstorm-dh`; #1170): `preventsAttackDamageAtMost`.
  "engine-only.prevents-attack-damage-at-most": constant(
    preventsAttackDamageAtMost(3, { while: hasStatus(self, "tough") }),
  ),
  // "After Iron Man prevents any amount of damage, ... X is the amount of damage prevented" (The Iron Mage, community
  // pack `infamous-iron-man-aqt`; #1180): `on.damagePrevented`, whatever prevented it, with the total as `eventAmount`.
  "engine-only.damage-prevented": response(on.damagePrevented({ to: YOUR_IDENTITY }), draw(eventAmount)),
  // Deep: "While there are 15 or fewer cards remaining in the encounter deck, this card gains quickstrike" (community
  // pack Namor, Atlantean Wilds; #1199): `encounterDeckCount`, here of the deck this card belongs to.
  "engine-only.encounter-deck-count": constant(
    gainsKeyword({ name: "quickstrike" }, { self: true }, { while: valueAtMost(encounterDeckCount(self), 15) }),
  ),
  // "Heal 2 damage from each hero for each card remaining in the Stabilized Powers deck" (Super-Skrull, DesignHacker's
  // Fantastic Four; #1191): `scenarioDeckCountOf`, the deck the scenario's `separateDecks` declares.
  "engine-only.scenario-deck-count": action(heal(scaled(scenarioDeckCountOf("Stabilized Powers"), { times: 2 }), self)),
  // "Hero Interrupt: When a hero uses a basic power to thwart this scheme, they may use their ATK instead of their
  // THW." (Insectoid Ambush, community pack Annihilus; #1200): `useAtkInsteadOfThw`, `on.thwarts` with `target`.
  "engine-only.use-atk-instead-of-thw": heroInterrupt(
    on.thwarts(query("hero"), { basic: true, target: { self: true } }),
    useAtkInsteadOfThw(),
  ),
  // "The villain attacks the Vibranium Vault. If no attack was made this way, they activate instead." (Break In,
  // DesignHacker's Doom (Vibranium Heist); #1201): `enemyAttack.targetCard`, an enemy attack activation against a card
  // that is no character, which any player may defend; `<bind>.made` 0 when no attack was made.
  "engine-only.enemy-attacks-card": whenRevealed(
    enemyAttacksCard(theVillain, named("Vibranium Vault"), { bind: "vault" }),
    ifThen(not(varAtLeast("vault.made")), enemyActivates(theVillain)),
  ),
  // "When an aspect or basic card would remove threat, deal damage or heal, increase that amount by 1." (Empowerment,
  // community pack `powerhouse-dh`; #1171): `increaseAmount` on each pending event, heard through `fromPlayOf` (owner
  // ruling 2026-12-04: only what such a card does as it is played; player side schemes do not count).
  "engine-only.increase-amount-from-play": forcedInterrupt(
    on.either(
      on.threatRemoved(undefined, { fromPlayOf: ASPECT_OR_BASIC_PLAYED }),
      on.damage(query("character"), { fromPlayOf: ASPECT_OR_BASIC_PLAYED }),
      on.wouldHeal(query("character"), { fromPlayOf: ASPECT_OR_BASIC_PLAYED }),
    ),
    { wouldBeDealt: true },
    increaseAmount(1),
  ),
  // "When Revealed: Shuffle the selected modular set into the encounter deck." (a main scheme that set modular sets aside
  // with itself, DesignHacker's Doctor Doom; #1193): `shuffleInBoundModularSet`, the sets bound to this card.
  "engine-only.shuffle-in-bound-modular-set": whenRevealed(shuffleInBoundModularSet()),
  // "After a card is discarded from your deck by a card's ability" read by where it was discarded to (`eventIs: { at }`
  // on `cardDiscardedFromDeck`; community pack `hulk-angry-bf`, Don't Make Me Angry): a raw pattern, no builder reads it.
  "engine-only.deck-discard-at": response(
    { on: "cardDiscardedFromDeck", playerIs: "controller", eventIs: { at: "discard" } },
    draw(1),
  ),
  // "Hero Response: After you use this card to pay for an upgrade or event, place 1 all-purpose counter on each Tech
  // upgrade you control." once the paid card is in play (Magic and Technology, community pack `infamous-iron-man`;
  // #1208): `afterThatCardPlayed`, tied to the play of the card paid for rather than the next card played.
  "engine-only.after-that-card-played": heroResponse(
    on.youSpendThis({ toPlay: query(["upgrade", "event"]) }),
    afterThatCardPlayed(
      eventTarget,
      addCounters("allPurpose", 1, each(query("upgrade", { trait: trait("Tech"), controller: "you" }))),
    ),
  ),
  // "If no minions were put into play this way, Subterranean Packbeast gets +1 ATK and +1 SCH." (community pack
  // `ff-mole-man-dh`; #1213): a stat grant that lasts while the card stays in play (`modifyStat` `"whileInPlay"`).
  "engine-only.stat-while-in-play": whenRevealed(
    modifyStat("atk", 1, self, "whileInPlay"),
    modifyStat("sch", 1, self, "whileInPlay"),
  ),
  // The same duration on a keyword and a trait grant (`gainKeywordUntil` / `gainTraitUntil` `"whileInPlay"`).
  "engine-only.keyword-trait-while-in-play": whenRevealed(
    gainKeywordUntil({ name: "guard" }, self, "whileInPlay"),
    gainTraitUntil(trait("Elite"), self, "whileInPlay"),
  ),
  // "If no ally was discarded this way" (Incited Conflict, community pack Namor), not its printed text: discard every
  // ally (`discard`'s `bind`) and 1 random card from each player's hand (`discardFromHand`'s `bind`), then, if no ally
  // was really discarded (an "instead" elsewhere is not one), draw as many cards as were discarded from hands. Read
  // from the count of the ally-only discard, not the bound cards' type: a minion treated as an ally is a minion again
  // once discarded.
  "engine-only.discard-bind": whenRevealed(
    discard(each(query("ally")), { bind: "gone" }),
    discardFromHand(1, eachPlayer, { random: true, bind: "goneFromHand" }),
    ifThen(not(varAtLeast("gone.count")), draw(varOf("goneFromHand.count"))),
  ),
  // An ally's own attack (`attack`'s `attacker`): "Hero Action (attack): Exhaust Human Torch → deal 1 damage to the
  // villain" (Human Torch, community pack `ff-player-cards-dh`; #1211). The ally is the attacker, not your hero.
  "engine-only.ally-attack": heroAction(
    { cost: exhaustThis, label: ["attack"] },
    attack(1, theVillain, { attacker: self }),
  ),
  // "… Human Torch does not take consequential damage" on an ally's own attack (`attack`'s `noConsequentialDamage`):
  // without it the ally takes its consequential damage once the attack has finished (owner decision 2026-12-05,
  // PR #1210).
  "engine-only.ally-attack-no-consequential": heroAction(
    { cost: exhaustThis, label: ["attack"] },
    attack(1, theVillain, { attacker: self, noConsequentialDamage: true }),
  ),
  // "This card cannot enter play unless it is revealed." (Giganto, community pack `ff-mole-man-dh`; #1214): read from the
  // card while it is out of play; a reveal puts it into play, an effect that puts it into play does not.
  "engine-only.cannot-enter-play-unless-revealed": constant(
    rule(cannotEnterPlay({ self: true }, { exceptRevealed: true })),
  ),
  // "Forced Interrupt: When the villain activates, give it 1 additional boost card. Then, look at each of the villain's
  // facedown boost cards and discard the card with the fewest boost icons." (Stolen Proto Spectrolyzer, community pack
  // `ff-annihilus-dh`; #1216): `discardFacedownBoostCards` with `pick: "fewestBoostIcons"`; the first player
  // breaks a tie, seeing the tied cards face up.
  "engine-only.discard-fewest-boost-icons": forcedInterrupt(
    on.enemyActivating({ categories: ["villain"] }),
    giveBoostCard(eventSource),
    discardFacedownBoostCards(eventSource, 1, { pick: "fewestBoostIcons" }),
  ),
  // "Forced Interrupt: When Namor attacks with 3 or more boost cards, discard Neptune's Trident → that attack gains
  // ranged." (community pack `ff-namor-dh`; #1219): `boostCardsOf`, the boost cards on the enemy plus those its attack is
  // about to give it, read in the interrupt to the attack.
  "engine-only.boost-cards-of": forcedInterrupt(
    on.villainAttacks(),
    { cost: discardThis, while: valueAtLeast(boostCardsOf(theVillain), 3) },
    modifyAttack({ keywords: ["ranged"] }),
  ),
  // "Hero Action: Give your hero a tough status card. Then, stun and confuse your hero → discard this card." (Stolen
  // Unstable Molecules, community pack `ff-annihilus-dh`; #1217): several status cards as one cost, given in order,
  // offered only while the hero can take all three.
  "engine-only.give-statuses-cost": heroAction(
    { cost: [giveStatusesCost(yourIdentity, ["tough", "stunned", "confused"])] },
    discard(self),
  ),
  // "Hero Action: Each hero discards 2 cards from hand → discard this card." (Atlantis, community pack `ff-namor-dh`;
  // #1218): each player in hero form picks 2 cards from their own hand; offered only while every one of them can.
  // "Each hero" = players whose identity is in hero form only; alter-ego players neither pay nor block the cost (RRG
  // v1.8 "Form, Change Form" p. 20; "Identity" p. 22).
  "engine-only.each-player-discard-cost": heroAction(
    { cost: [eachPlayerCost({ discardFromHand: 2, heroesOnly: true })] },
    discard(self),
  ),
  // "Forced Interrupt: When a tough status card would be given to Doctor Doom while he already has a tough status
  // card, deal 1 damage to each friendly character in play instead." (Reflection Spell, community pack
  // `ff-doctor-doom-dh`; #1224): `on.wouldGainStatus` with `alreadyHas`, heard though no second card would be placed.
  "engine-only.would-gain-status-already-has": forcedInterrupt(
    on.wouldGainStatus(query("villain"), "tough", { alreadyHas: true }),
    instead(dealDamage(1, each(query("character", { not: { controller: "encounter" } })))),
  ),
  // "When Revealed: Deal 3 damage to your identity. If you would be defeated this way, you may discard your hand and
  // exhaust your identity instead." (Invisible Suckerpunch, community pack `ff-super-skrull-dh`; #1221):
  // `dealDamage`'s `ifWouldDefeat`. The damage is placed; the defeat is replaced, leaving the identity at 1 hit point.
  "engine-only.if-would-defeat-instead": whenRevealed(
    dealDamage(3, yourIdentity, {
      ifWouldDefeat: { instead: [discardFromHand(handCountOf(you), you), exhaust(yourIdentity)], optional: true },
    }),
  ),
  // "Forced Response: After you discard an attachment from Doctor Doom, place 2[per_hero] threat here." (Limitless
  // Arsenal B, community pack `ff-doctor-doom-dh`; #1228): `cardDiscardedFromPlay` `by: "you"`, `from` the villain
  // (`hostIs`, the host recorded as it left). Any attachment, a player's or an encounter card. A player using the
  // attachment's own "Hero Action: … → discard this card" discards it (RRG v1.8 "You, Your", p. 49), and on a side
  // scheme no player controls "you" is whoever discarded it; an encounter card's own effect discarding it is not heard.
  "engine-only.encounter-card-discarded-by-you": forcedResponse(
    on.cardDiscardedFromPlay({ who: query("attachment"), by: "you", from: query("villain") }),
    placeThreat(perHero(2), self),
  ),
  // "Alter-Ego Response: After you spend X [mental] resources on an upgrade, place X item counters here." (Find
  // Invisible Components, community pack `ff-campaign-cards-dh`; #1230): `on.youPaidFor`'s `amountOf` and
  // `eventPaidAmount`. A wild counts as [mental] only when its player declares it so (RRG 1.8 "Wild Resource", p. 48).
  "engine-only.paid-amount-of": alterEgoResponse(
    on.youPaidFor(query("upgrade"), { amountOf: "mental" }),
    addCounters("item", eventPaidAmount("mental")),
  ),
  // Core 2 PREVIEW statuses and the Buff / Debuff traits (#1827; wording to check against the printed cards): weakened
  // and empowered wherever a status is named, a pack's own status as a Debuff, and what reads the traits.
  "engine-only.status-counter": constant(statusCounter("exposed", "debuff", { name: "Exposed" })),
  "engine-only.weakened": heroAction(
    chooseTarget("enemy", query("enemy", withStatusTrait("debuff"))),
    weaken(chosen("enemy")),
    empower(yourIdentity, { bind: "buffed" }),
    giveDebuff(chosen("enemy")),
  ),
  "engine-only.status-trait-count": heroInterrupt(
    on.attacks(YOUR_IDENTITY, { basic: true }),
    bindTargets("foe", eventTarget),
    modifyStat("atk", statusTraitCount("debuff", chosen("foe")), yourIdentity, "endOfAttack"),
    dealDamage(statusTraitCount("debuff", eventTarget, { cards: true }), eventTarget),
  ),
  "engine-only.remove-status-with-trait": action(
    discardDebuff(yourIdentity, { chooser: you, bind: "gone" }),
    removeStatusWithTrait(each(query("enemy")), "buff", { each: true }),
  ),
  // Move 1 damage from one character to another (one of the things That Shouldn't Be There, community pack
  // `gwenpool-ptt`, can move; #1827), and the damage moved read back: `moveDamage`'s `bind`, which Daredevil (31014)
  // does not use.
  "engine-only.move-damage": action(
    chooseTarget("from", query("character")),
    chooseTarget("to", query("character")),
    moveDamage(chosen("from"), chosen("to"), { amount: 1, bind: "moved" }),
    ifThen(varAtLeast("moved.amount", 1), [draw(1)]),
  ),
};

/** Every example is a valid definition (checked by the DSL's own validator, as `defineAbilities` would). */
export const engineOnlyDslProblems = (): readonly string[] =>
  Object.entries(ENGINE_ONLY_DSL_EXAMPLES).flatMap(([id, definition]) =>
    [...validateDefinition(definition), ...lastingAmountProblems(definition)].map((problem) => `${id}: ${problem}`),
  );
