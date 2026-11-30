import { $n as JUBILEE_SCENARIOS, $t as TT_STARTER_DECKS, An as SILK_CARDS, Bn as MAGNETO_STARTER_DECKS, Bt as HERCULES_PACK, Fn as AOS_SCENARIOS, Ft as WONDER_MAN_PACK, Gn as MAGNETO_CARDS, Gt as SYNTHEZOID_PACK, Hn as MAGNETO_ENCOUNTER_SETS, Ht as SYNTHEZOID_SCENARIOS, In as AOS_ENCOUNTER_SETS, It as WONDER_MAN_CARDS, Jn as NCRAWLER_ENCOUNTER_SETS, Jt as CW_SCENARIOS, Kn as NCRAWLER_STARTER_DECKS, Kt as SYNTHEZOID_CARDS, Lt as HERCULES_STARTER_DECKS, Mn as BP_CARDS, Mt as WONDER_MAN_STARTER_DECKS, Nn as AOS_EVIDENCE_COMBINATIONS, Nt as WONDER_MAN_ENCOUNTER_SETS, Pc as trait, Pn as AOS_STARTER_DECKS, Qn as JUBILEE_STARTER_DECKS, Qt as CW_CARDS, Rc as cardId, Rn as AOS_PACK, Rt as HERCULES_ENCOUNTER_SETS, Sn as BP_ENCOUNTER_SETS, Tn as AOS_BOARD_MEMBER_LOG, Ut as SYNTHEZOID_ENCOUNTER_SETS, Vn as MAGNETO_SCENARIOS, Vt as HERCULES_CARDS, Wn as MAGNETO_PACK, Xn as NCRAWLER_PACK, Yt as CW_ENCOUNTER_SETS, Zn as NCRAWLER_CARDS, Zt as CW_PACK, _n as SILK_ENCOUNTER_SETS, an as WINTER_STARTER_DECKS, ar as ICEMAN_SCENARIOS, bn as BP_STARTER_DECKS, cr as ICEMAN_PACK, dn as FALCON_SCENARIOS, dr as AOA_STARTER_DECKS, en as TT_SCENARIOS, er as JUBILEE_ENCOUNTER_SETS, fn as FALCON_ENCOUNTER_SETS, fr as AOA_SCENARIOS, gn as SILK_SCENARIOS, gr as AOA_CARDS, hn as SILK_STARTER_DECKS, hr as AOA_PACK, in as TT_CARDS, ir as ICEMAN_STARTER_DECKS, jn as FALCON_CARDS, kn as WINTER_CARDS, ln as WINTER_PACK, lr as ICEMAN_CARDS, mn as FALCON_PACK, nr as JUBILEE_PACK, on as WINTER_SCENARIOS, or as ICEMAN_ENCOUNTER_SETS, pr as AOA_ENCOUNTER_SETS, qn as NCRAWLER_SCENARIOS, qt as CW_STARTER_DECKS, rn as TT_PACK, rr as JUBILEE_CARDS, sn as WINTER_ENCOUNTER_SETS, tn as TT_ENCOUNTER_SETS, un as FALCON_STARTER_DECKS, wn as BP_PACK, xn as BP_SCENARIOS, yn as SILK_PACK, zn as AOS_CARDS } from "./src-CjKF1qqL.js";
import { A as IRONHEART_ALLIES, B as STAR_LORD_KIT, D as GHOST_SPIDER_EVENTS_B, E as SPIDER_MAN_MORALES_EVENTS, F as ADAM_WARLOCK_PACK_CARDS, O as SILK_QUICK_QUIP, T as SPDR_EVENTS, _ as ANGEL_EVENTS, at as SPIDER_WOMAN_KIT, d as WAVE7_ABILITIES, dt as DRS_PACK_CARDS, et as DRAX_PACK_CARDS, ft as BKW_PACK_CARDS, g as ANGEL_PACK_CARDS, gt as onAbilityResolvedOf, h as ANGEL_SUPPORT_UPGRADES_ALLIES, it as ANT_PACK_CARDS, j as SPIDER_MAN_MORALES_PRECON_PLAYER_CARDS, k as NOVA_EVENTS, lt as THOR_PACK_CARDS, m as NEXT_EVOL_PRECON_CABLE_DECK, pt as PREPARATION_CARD, t as AOA_CAMPAIGN_ABILITIES, ut as MSM_PACK_CARDS, vt as theCardWithHighestCost, x as ROGUE_EVENTS, z as VENOM_KIT } from "./campaign-BkCTHFs4.js";
import { $a as declareDefender, $c as separateDeckCards, $f as paidWithResourceCard, $i as atEndOfPhase, $o as ifThen, $r as stateCheckFromEntering, $s as reduceDamageTo, $t as exhaustEachCost, $u as chosenVillain, A as additionalCostToReady, Aa as chooseNumber, Ac as resolveSpecials, Ad as eventDamageTaken, Af as min, Am as zoneCountOf, Ao as firstPlayerPicksFromHand, Ap as self, Ar as resolveForcedResponseCost, As as placeOnTopOrBottom, At as discardCardsCost, B as attackableAsMinion, Bc as revealHeldMinion, Bf as ofIdentitySetTitled, Bi as adjustBoostCount, Bl as victoryDisplayCards, Bn as losesKeyword, Bo as gainKeywordUntil, Bp as superlative, Br as setup, Bs as playTuckedCard, Bt as discardUpToTopOfDeckCost, Cc as resetHitPoints, Cd as encounterSetOf, Cf as isConfused, Ci as whenRevealedAlterEgo, Cn as healCost, Cp as resourceTypesOf, Cr as reducesAttackDamageTaken, Cs as moveCounters, Cu as attackingEnemy, D as action, Da as chooseCards, Dc as resolveForcedResponseOf, Dd as enemyTeamFirstPlayer, Dm as yourLeadersMainScheme, Dn as heroResource, Do as exhaust, Dp as scaled, Du as boostAreaIconsOn, Ec as resolveForcedInterruptOf, Ed as enemyTeamChooses, Ef as made, Ei as whileTucked, El as swapVillainByTrait, Em as yourLeader, En as heroInterrupt, Eo as engage, Er as removeThreatCost, Es as option, Et as dealDamageToChosenCost, Eu as basicPowerStatIs, F as alterEgoInterrupt, Fa as choosePlayerWithEngaged, Fc as retargetPlayerAttack, Fd as eventResult, Ff as not, Fi as addAccelerationToken, Fo as forEachPlayer, Fp as sharesTraitWithHeroOf, Fr as returnEachToHandCost, Fs as playFromDeckReducingCost, Ga as damageSharedVillain, Gc as rotateEngagement, Gd as find, Gi as anEnemy, Gl as FRIENDLY_CHARACTER$1, Go as giveStatus, Gp as theAccused, Gs as putIntoPlayFacedown, Gt as eachPlayerCost, Gu as canUseBasicPower, H as attacksGainKeywords, Hc as revealNextVillainStage, Hd as exists, Hl as zone, Hn as maxDamageTaken, Ho as gainTraitsOfUntil, Hr as spend, Hs as preventThreat, I as alterEgoResponse, Ia as chooseTarget, Id as eventSource, If as notMatching, Ii as addCounters, Il as tuckCards, In as interrupt, Io as forEachPlayerInChosenOrder, Ir as returnToHandCost, Is as playFromHandIgnoringCost, It as discardThis, Iu as canAttachTo, J as blanksTextBox, Ja as dealEncounterCard, Jc as searchAndReveal, Jf as paidType, Jn as oncePerPhase, Jo as grantOwnedCards, Jp as theMole, Jr as spendX, Ka as dealAsEncounterCard, Kf as ownerOf, Ki as andThen, Kl as PAID_CARDS, Kn as on, Ko as giveTough, Kp as theAffectedCard, Kr as spendSameType, Ks as putIntoPlayFromSetAside, Kt as eitherCost, L as anyNumberOfToughStatusCards, Lc as revealCard, Ld as eventSourceEnemy, Lf as notOfChosenCardType, Ll as tuckedUnder, Lp as statOf, Lr as rule, Ls as playFromHandReducingCost, Lt as discardTopOfDeckCost, Lu as canAttachToCategory, Ma as chooseOneBy, Mc as resolveWhenDefeatedOf, Md as eventDealt, Mf as named, Mi as aDifferentCard, Ml as thwartAScheme, Mo as flipCard, Mp as setAsideModularSetCount, Mr as resource, Ms as placeThreat, N as after, Na as chooseOptions, Nc as resolveWhenRevealedOf, Nd as eventKindIs, Ni as aScheme, Nl as toScenarioDeck, Nn as inHand, No as forAnIdentityNotInThisGame, Nr as response, Ns as placeThreatOnSharedScheme, Nt as discardFromHandCost, O as additionalAttackCost, Oa as chooseEncounterCardType, Oc as resolvePreparationsOf, Od as engagedPlayerOf, Oi as revealTopOfScenarioDeck, Ol as takeDamage, On as heroResponse, Or as removeThreatUpToCost, Os as passEncounterCard, Ot as dealEncounterCardsToChosenPlayerCost, P as alterEgoAction, Pa as choosePlayer, Pc as retargetAttack, Pd as eventPlayer, Pf as nextAfter, Pi as accuse, Pl as topOfDeck, Po as forEachCard, Pr as restrictedLimit, Pt as discardRandomFromHandCost, Q as cannotBeCanceled, Qa as dealtEncounterCards, Qd as handCountOf, Qi as atEndOfAttack, Ql as YOUR_IDENTITY, Qn as onlyCharacterRemovesThreat, Qo as identifyMole, Qp as thwartInProgress, Qr as stateCheck, Qt as exhaustCardsCost, Qu as chosenPlayer, Ra as confuse, Rc as revealEncounterCard, Rd as eventTarget, Ri as addToVictoryDisplay, Rp as statusCount, Rr as schemeThreatOn, Rt as discardTopOfEncounterDeckCost, Sf as isAttached$1, Si as whenRevealed, Sl as swapCards, Sm as you, Sn as grantsPreparation, So as enemyAttacksEnemy, Sp as remainingHpOf, St as coveredByEngineRule, T as mergeRegistries, Ta as changeVillainForm, Tc as resolveBoostAbilitiesOf, Td as enemyTeam, Tf as isStunned, Ti as whenSpentGenerate, Tm as yourIdentity, Tn as heroAction, Tr as removeCounter, Ts as oneCopyOf, Tt as dealDamageCost, Tu as basicPowerIs, U as attacksLoseKeywords, Ud as faceNamed, Ui as afterNextCardPlayed, Uo as giveBoostCard, Up as teamUpCharacters, Ur as spendChosen, Us as putIntoPlay, Uu as canRemoveThreatFrom, Vc as revealInstead, Vi as advanceMainScheme, Vl as yourLeadersSetAsideCards, Vo as gainTraitUntil, Vr as special, Vs as preventDamage, Vt as doesNotExhaustToDefend, Vu as canPayResources, Wa as damageAnEnemy, Wc as revealTopOfSeparateDeck, Wf as otherPlayers, Wi as anAttackableEnemy, Wp as thatPlayer, Ws as putIntoPlayAsHost, Wu as canTakeStatus, X as cannotActivate, Xa as dealIndirectDamage, Xd as grantedTo, Xl as TRAIT, Xn as oncePerRound, Xo as heroNoCharacterIsTitledAs, Xp as threatAtLeast, Xs as ready, Xt as excludedFromAllyLimit, Xu as chosen, Y as boost, Ya as dealHiddenPiles, Yc as searchCollection, Yf as paidTypeCount, Yi as applyRuleUntil, Yn as oncePerPhasePerEventPlayer, Yo as heal, Yp as theVillain, Ys as raiseMoment, Yt as entersPlayExhausted, Yu as choiceFoundNothing, Z as cannotAttach, Zc as selectCards, Zd as groupPlayerCount, Zf as paidWith, Zi as atEndOfActivation, Zl as YOUR_HERO, Zo as holdMinion, Zp as threatOn, Zr as spendableFromTucked, Zs as reduceCostOfCards, Zu as chosenGroup, _c as replaceAttachHost, _f as inMode, _i as tuckLimit, _o as encounterCards, _p as product, _r as printedResourcesOf, _s as modifyThwart, _t as costModifier, _u as attackTarget, aa as attackAnEnemy, ac as removeEachCounterFrom, ad as damagedAtLeast, af as hiddenPileCount, ai as takesConsequentialDamage, al as setVillainAside, an as forcedAction, ao as discardDeckUntil, at as cannotLeavePlay, ba as changeAdditionalForm, bd as eachPlayer, bl as stun, bn as giveStatusCost, bo as enemyActivates, bp as refMatches, br as readsPaymentTypesOf, bu as attackedBy, ca as blankTextBoxUntil, cf as host, cl as shuffleEncounterDeck, cm as tuckedUnderRef, cn as formChangeCost, cp as playersWhere, cr as playWithTopOfEncounterDeckFaceup, cu as anyIn, dc as removeThreatFromAScheme, dd as defeatingPlayer, df as inAdditionalForm, dm as valueAtLeast, dn as gainsKeyword, do as divide, dp as printedCostOf, ds as modifyBasicPower, ea as atEndOfRound, ec as reduceNextCardCost, ed as controllerOf, ef as hasAttachment, el as setActiveVillain, em as titled, en as exhaustThis, eo as defeat, ep as payingFor, er as onlyThwartsRemoveThreat, eu as accusationWrongGuesses, fa as cancelConsequentialDamage, ff as inCampaign, fi as treatAttachedAllyAsMinion, fm as valueAtMost, fn as gainsKeywordX, fo as draw, fp as printedForm, fs as modifyCardEffect, gc as repeatWhile, gd as duringPlayerPhase, gf as inForm$1, gm as varOf, gn as generatesAmount, gp as printsAbility, gs as modifyStatOf, gt as costIf, gu as attackResolvedLabeled, hc as repeatTimes, hd as distinctTraitsOf, hf as inEncounterSet, hi as treatAttachedVillainAsMinion, ho as eachGroupInPod, hp as printedStatOf, hs as modifyStat, ht as constant, hu as attackPreventedAmount, ia as attack, ic as removeCountersFrom, id as damageOn, if as hasTrait, il as setVar, im as totalPrintedResources, is as instead, iu as activationIs, j as additionalPowerCost, ja as chooseOne, jc as resolveSpecialsOf, jl as thwart, jp as separateDeckCountOf, jr as resolveSpecialCost, jt as discardChosenFromEncounterDeckCost, k as additionalCostToPlay, ka as chooseGroup, kd as eventAmount, kf as max, kl as takeIntoHand, km as yourTeam, kn as ignoreAbilities, ko as findCard, kr as removeUpToCounters, ks as placeDamage, ku as boostIconsOn, la as boostCardOf, lc as removeStatus, lf as identityOf, ll as shuffleInSetAsideModularSet, lm as undefendedAttack, ln as gainsAbility, lo as discardFromHand, lp as printedBoostAreaIconsOn, lu as anyOf, ma as cancelRevealedCard, mc as reorderCards, mf as inCompetitiveMode, mi as treatAttachedMinionAsAlly, mm as varAtLeast, mn as gainsTrait, mp as printedHpOf, mr as preventAllDamageTo, ms as modifyConsequentialDamage, mu as attackInProgress, na as atMost, nd as countOf, ni as takeAnyDamageCost, nl as setDefeatDestination, nm as topOfYourDeckHas, no as discard, np as playNote, oa as basicPowerBy, od as dealtEncounterCount, on as forcedInterrupt, oo as discardEncounterCards, or as playOnlyIf, os as lookAt, ot as cannotMakeBasicAttacks, ou as allOf, pa as cancelIt, pi as treatAttachedHeroAsMinion, pm as valueEquals, pn as gainsKeywordsOf, pp as printedHpNumeralOf, pr as preparation, ps as modifyCardEffectsUntil, pt as consideredToHaveHitPoints, qa as dealDamage, qc as scenarioDeck, qd as firstPlayer, qf as paidCards, qi as anyOfCards, ql as PAID_IN_PLAY_CARDS, qn as oncePerPaidCard, qp as theMainScheme, qs as putLinkedAllyIntoPlay, ra as attachCard, rc as removeCountersAmong, rd as countersOn, rf as hasStatus, ri as takeDamageCost, rl as setRemainingHitPoints, rn as firstRevealGainsSurge, ro as discardAtRandom, rr as partOf, rt as cannotEnterPlay, ru as activatingEnemy, sa as bindTargets, si as takesDamageOnlyFromAttacks, sl as shuffleDeck, sm as tuckedCount, sn as forcedResponse, so as discardEncounterUntil, sp as playerOrElse, sr as playWithTopOfDeckFaceup, ss as lookAtAndRearrange, ti as stillCountedByDiscarder, tl as setAside, tm as topOfEncounterDeckShowsNoIcons, tn as exhaustYourHero, to as detach, tp as perHero, ts as inGroup, tt as cannotChooseOption, tu as accusedWrong, ua as buildScenarioDeck, uc as removeThreat, uf as ifElse, un as gainsIcon, uo as discardStatusesTokensAndAttachments, ur as playableTopOfDeck, us as modifyAttack, va as cards, vf as inPlay, vl as spendResources, vm as victoryDisplayCount, vn as gets, vo as encounterSetAside, vp as query, vr as reachableFromPod, vs as moveActiveCounterToNextInRow, vt as costsPayableByAnyPlayer, vu as attackTotalAtk, w as defineAbilities, wc as resolveAttackAgainst, wd as enemyLeader, wf as isHero, wi as whenRevealedHero, wm as youHaveTrait, wo as enemyScheme, ws as moveThreat, wt as damageThisCardCost, wu as baseStatOf, xa as changeForm, xc as replaceTuckHost, xd as encounterCard, xf as isAlterEgo, xi as whenDefeated, xl as surge, xm as withFewestCounters, xn as grantingCard, xo as enemyAttack, xp as remainingHpCompare, xr as readyCardsCost, xs as moveCards, ya as cardsFrom, yc as replaceLeaveDestination, yd as each, yf as inPlayAreaOf, yi as when, yl as spendXResources, ym as villainStageNumberOf, yo as endGame, yp as refCount, yt as counterLimit, yu as attackUsedAtk, za as countBoostIcons, zc as revealFromSetAsideModularSet, zd as eventTargetsTogether, zf as ofClassification, zi as addVillain, zo as gainFromHiddenPile, zp as sum, zr as searchEncounterIntoPlayCost, zt as discardTuckedCost, zu as canEnterPlay } from "./setup-B2CYFpGG.js";
import { c as defineBuiltinPack, f as obligation, i as LEADERSHIP, l as ownScriptsOf, o as BASIC, u as discardThisObligation } from "./core-z89V8WXK.js";
import { a as wave10ScenarioRecord, c as WAVE10_CARDS, h as INFINITES, n as wave10CompetitiveScenario, t as WAVE10_GAME_ENCOUNTER_SETS } from "./setup-DBR9_Mxt.js";
// ../content/src/data/synthezoid/starterDecks.ts
var SYNTHEZOID_STARTER_DECKS = [];
// ../content/src/data/hercules/scenarios.ts
var HERCULES_SCENARIOS = [];
// ../content/src/data/wonder_man/scenarios.ts
var WONDER_MAN_SCENARIOS = [];
// ../cards/src/wave8/aoa/bishop/identity.ts
/** The name Bishop's "Energy Absorption" raises once it resolves (docs/phase7-wave8.md section 3.39, 3.52). */
var ENERGY_ABSORPTION_MOMENT = "energyAbsorption";
var TEMPORAL$1 = trait("TEMPORAL");
/**
* Bishop / Lucas Bishop identity (45001a hero face, 45001b alter-ego face): docs/phase7-wave8.md section 7.1, 3.52, 3.39.
*
* **Energy Absorption (45001a)** is a Response to damage Bishop takes from an attack: any attack of an enemy (a basic
* attack, an attack ability, overkill damage that reaches him), read after defense, prevention and a tough status card,
* so a fully stopped attack takes nothing and offers nothing (`taken`: at least 1 placed). Not retaliate, indirect
* damage, a treachery's damage or a cost, and not damage to an ally of his. The number of cards is the damage he took
* (the event's `amount` result, never the amount dealt). That many cards leave the top of his deck for his discard pile
* (a deck of fewer resets at the card that empties it, RRG p. 33), then each resource card among those discarded goes
* to his hand; the rest stay in the discard pile. It is a Response with no forced label, so the player may decline.
* The moment "energyAbsorption" is then raised once for Bishop's Uniform (45005). MC45 p. 22 drops "from an attack":
* the card (scan 45001a) has it and wins. Hero form only: the ability is printed on the hero face.
*
* **Temporally Displaced (45001b)**, Response: after he changes to this form, a TEMPORAL card of his discard pile goes
* to his hand (his choice; nothing happens with none there).
*
* Cards (1):
* - 45001a Bishop (hero_identity)
*/
var BISHOP_IDENTITY = defineAbilities({
	"45001a.energy-absorption": response(on.damage(YOUR_IDENTITY, {
		fromAttack: true,
		taken: true
	}), [
		moveCards(topOfDeck(eventResult("amount")), "discard", "absorbed"),
		moveCards(cards(chosen("absorbed"), query("resource")), "hand"),
		raiseMoment(ENERGY_ABSORPTION_MOMENT)
	]),
	"45001b.temporally-displaced": response(on.youChangeForm(), [chooseCards("temporal", zone("discard", you, { filter: { trait: TEMPORAL$1 } }), {
		min: 1,
		max: 1
	}), moveCards(cards(chosen("temporal")), "hand")])
});
// ../cards/src/wave8/aoa/bishop/events.ts
/**
* Bishop signature events (docs/phase7-wave8.md section 7.1, 3.51, 3.52). Every ref is registered; nothing is skipped.
*
* Concussive Blast and Command Authority read the payment: "if you paid for this event with a resource card" is
* `paidWithResourceCard()` (section 3.51, owner decision Q28 = A): true only when a resource card's resource actually
* went toward a cost of at least 1, so never at cost 0 and never for a resource a card in play generates. Concussive
* Blast is one attack (Q47 = A) and then readies Bishop; Command Authority removes the threat, then draws.
*
* Energy Conversion is a (defense) interrupt to any enemy attack: the label makes Bishop the defender when there is
* none, with no DEF applied (no basic defense was made). Each resource card in his discard pile is shuffled into his
* deck (with none, nothing moves and the deck is not shuffled), and "you cannot take more than 3 damage from this
* attack" is a lasting `maxDamageTakenPerAttack` on his identity until the attack ends (the excess is neither taken nor
* prevented, wave 6 Q9). An ally of his that defends is not "you".
*
* Cards (3):
* - 45007 Concussive Blast (event)
* - 45008 Command Authority (event)
* - 45009 Energy Conversion (event)
*/
var BISHOP_EVENTS = defineAbilities({
	"45007.concussive-blast-action": heroAction({ label: "attack" }, ...attackAnEnemy(6), ifThen(paidWithResourceCard(), ready(yourIdentity))),
	"45008.command-authority-action": heroAction({ label: "thwart" }, ...thwartAScheme(3), ifThen(paidWithResourceCard(), draw(1))),
	"45009.energy-conversion-interrupt": heroInterrupt(on.enemyAttacks(query("enemy")), { label: "defense" }, moveCards(zone("discard", you, { filter: query("resource") }), "deckShuffle"), applyRuleUntil({
		kind: "maxDamageTakenPerAttack",
		target: YOUR_IDENTITY,
		amount: 3
	}, "endOfAttack"))
});
// ../cards/src/wave8/aoa/bishop/support-upgrades-allies.ts
var A_RESOURCE_CARD = query("resource");
var RESOURCE_CARDS_IN_HAND = handCountOf(void 0, A_RESOURCE_CARD);
/**
* Bishop signature allies, upgrades and the resource Stored Energy (docs/phase7-wave8.md section 7.1, 3.52, 3.39).
* Every ref is registered; nothing is skipped.
*
* Malcolm and Randall: the cost is one resource card of the hand (discarded, bound to slot "discard"); the ally readies
* (an effect, so a ready ally is simply unchanged) and heals 1 only if the discarded card prints the named icon. The
* printed icon is read alone, so a wild icon heals nobody (Stored Energy prints energy and physical, so it heals
* either). Once per phase each.
*
* Bishop's Rifle: the attack deals 1 damage per resource card in hand as the attack resolves (0 in hand: an attack for
* 0), with ranged for this attack only. The enemy is chosen as the effect starts, as Deadpool's Katana does.
*
* Bishop's Uniform answers the moment "energyAbsorption", which Bishop raises after the resource cards are in his hand
* (so they are counted), for the player who used it only.
*
* Super-Charged: the Action puts 1 charge counter per printed icon of the discarded resource card (a wild counts 1).
* The Hero Interrupt on the player's own basic attack discards the card for +2 ATK per counter, at most +8, each copy
* on its own (RRG p. 28). The counters are read as the card is discarded as the cost (`self.counters.charge`, the
* snapshot every discard-this cost takes): read live afterward it would find the card out of play and give +0.
*
* Stored Energy (45010) has no text and no ability ref: it is data (a resource card, energy and physical, TEMPORAL).
*
* Cards (6):
* - 45002 Malcolm (ally)
* - 45003 Randall (ally)
* - 45004 Bishop's Rifle (upgrade)
* - 45005 Bishop's Uniform (upgrade)
* - 45006 Super-Charged (upgrade)
* - 45010 Stored Energy (resource)
*/
var BISHOP_SUPPORT_UPGRADES_ALLIES = defineAbilities({
	"45002.malcolm-action": action({
		cost: discardFromHandCost(1, 1, void 0, A_RESOURCE_CARD),
		limit: oncePerPhase
	}, ready(self), ifThen(valueAtLeast(totalPrintedResources(chosen("discard"), ["physical"]), 1), heal(1, self))),
	"45003.randall-action": action({
		cost: discardFromHandCost(1, 1, void 0, A_RESOURCE_CARD),
		limit: oncePerPhase
	}, ready(self), ifThen(valueAtLeast(totalPrintedResources(chosen("discard"), ["energy"]), 1), heal(1, self))),
	"45004.bishops-rifle-action": heroAction({
		label: "attack",
		cost: exhaustThis
	}, anAttackableEnemy(), attack(RESOURCE_CARDS_IN_HAND, chosen("enemy"), { keywords: ["ranged"] })),
	"45005.bishops-uniform-response": response(on.moment(ENERGY_ABSORPTION_MOMENT), { cost: exhaustThis }, heal(RESOURCE_CARDS_IN_HAND, yourIdentity)),
	"45006.super-charged-action": action({ cost: discardFromHandCost(1, 1, void 0, A_RESOURCE_CARD) }, addCounters("charge", totalPrintedResources(chosen("discard")))),
	"45006.super-charged-interrupt": heroInterrupt(on.attacks(YOUR_IDENTITY, { basic: true }), { cost: discardThis }, modifyStat("atk", scaled(varOf("self.counters.charge"), {
		times: 2,
		max: 8
	}), yourIdentity, "endOfAttack"))
});
// ../cards/src/wave8/aoa/bishop/obligation-nemesis.ts
var PORTAL = "Portal Through Time";
var TEMPORAL = trait("TEMPORAL");
var PORTAL_IN_PLAY = exists(query("sideScheme", { name: PORTAL }));
/**
* "If Portal Through Time is in play, place 2 threat on it. Otherwise, find it and reveal it." (Trevor Fitzroy, Bantam;
* docs/phase7-wave8.md section 3.1). `revealer` is who reveals the found card: the revealing player for Bantam, the
* player Trevor Fitzroy is engaged with for his Forced Response (an encounter card has no `ownerOf`).
*/
var portalOrFind = (revealer) => ifThen(PORTAL_IN_PLAY, placeThreat(2, named(PORTAL)), revealCard(find(query("sideScheme", { name: PORTAL })), revealer));
/** "After Trevor Fitzroy attacks and defeats an ally": the enemy attack's `defeated` result against an ally. */
var FITZROY_DEFEATS_ALLY = {
	...on.enemyAttacks("self"),
	targetIs: query("ally"),
	requireResults: { defeated: 1 }
};
/**
* Bishop's obligation and nemesis set (docs/phase7-wave8.md section 7.1, 3.52, 3.1, 3.60).
*
* Cards (5):
* - 45025 Fear the Future (obligation)
* - 45026 Trevor Fitzroy (minion)
* - 45027 Portal Through Time (side_scheme)
* - 45028 Bantam (minion)
* - 45029 Temporal Trickery (treachery)
*
* **Fear the Future (45025)**: Core's shared `obligation()` shape ("Give to the Lucas Bishop player" is engine data). The
* second option discards each resource card in hand and then the obligation; with none in hand (read before the
* discard) the card gains surge, the same shape as Burn Notice.
*
* **Trevor Fitzroy (45026)**: Quickstrike is data. Forced Response after he attacks and defeats an ally: 2 threat on
* Portal Through Time if it is in play, otherwise find it and reveal it (the engaged player reveals).
*
* **Bantam (45028)**: the same choice as a When Revealed.
*
* **Temporal Trickery (45029)**: the player discards a card in hand with the most printed resource icons (the hand is
* bound as a slot, `superlative` keeps every tied card), then each scheme in play (main and side) takes 1 threat per
* printed icon on it. An empty hand does nothing. A tie is the first player's to break (RRG 1.8 "First Player", p. 19),
* picking among the tied cards facedown when the hand is not theirs (p. 42, "Table Talk"; owner answer 211,
* docs/phase7-wave11-scenarios.md §4.1): `firstPlayerPicksFromHand`.
*
* **Portal Through Time (45027)**, "Forced Interrupt: When a TEMPORAL card is revealed, it gains surge. (Limit once per
* phase.)": a forced interrupt of the side scheme in play on the card being revealed, giving that card surge
* (`surge(eventTarget)`), limited by its own uses. A TEMPORAL card revealed before the Portal entered play that phase
* (Bantam, which finds it) used nothing, so the next TEMPORAL card revealed that phase gains surge.
*/
var BISHOP_OBLIGATION_NEMESIS = defineAbilities({
	"45025.obligation": obligation("Lucas Bishop", {
		label: "Discard each resource card from your hand",
		effects: [ifThen(valueAtLeast(handCountOf(you, query("resource")), 1), moveCards(zone("hand", you, { filter: query("resource") }), "discard"), surge())]
	}),
	"45026.trevor-fitzroy-forced-response": forcedResponse(FITZROY_DEFEATS_ALLY, portalOrFind(engagedPlayerOf(self))),
	"45027.portal-through-time-forced-interrupt": forcedInterrupt(on.encounterCardRevealed({ trait: TEMPORAL }), { limit: oncePerPhase }, surge(eventTarget)),
	"45028.when-revealed": whenRevealed(portalOrFind(you)),
	"45029.when-revealed": whenRevealed(selectCards("hand", zone("hand", you)), bindTargets("most", superlative("highest", chosen("hand"), totalPrintedResources(chosen("candidate")))), firstPlayerPicksFromHand("trickery", cards(chosen("most"))), moveCards(cards(chosen("trickery")), "discard"), placeThreat(totalPrintedResources(chosen("trickery")), each(query("scheme"))))
});
// ../cards/src/wave8/aoa/bishop/index.ts
/** Every scripted ability of this group, merged from its modules. Adding a module is an import and a line here. */
var BISHOP_HERO_ABILITIES = mergeRegistries(BISHOP_IDENTITY, BISHOP_EVENTS, BISHOP_SUPPORT_UPGRADES_ALLIES, BISHOP_OBLIGATION_NEMESIS);
// ../cards/src/wave8/aoa/magik/identity.ts
var SPELL = trait("SPELL");
/**
* Magik / Illyana Rasputin identity (45030a hero face, 45030b alter-ego face): docs/phase7-wave8.md section 7.1, 3.48,
* 3.49, 3.60; section 4.1 Q26 and Q27.
*
* **45030a.magik-constant**, "Play with the top card of your deck faceup": `playWithTopOfDeckFaceup()`. A constant of
* the hero face, so it is off in alter-ego form and the top card is hidden again (Q26 = B: a facedown top card
* satisfies no "the top card of your deck has" condition).
*
* **45030a.magik-constant-2**, "Once per phase, you may play the top card of your deck as if it was in your hand,
* reducing its resource cost by 1": `playableTopOfDeck({ costReduction: 1, limit: "phase" })` in its own constant
* (the limit is that ability's). It is played from the hand for every reader (RRG FAQ "Magik (#30A)", p. 64), both
* reductions apply when she plays it through another effect (Q27 = A).
*
* **45030b.illyana-rasputin-interrupt**, "Interrupt: When you change to hero form, choose a SPELL in your discard pile
* and put it on top of your deck. (Limit once per phase.)": an optional interrupt on her own identity's change to hero
* form, heard before the identity turns (`on.youWouldChangeIdentityForm("hero")`, the engine's `formChanging` window),
* while this alter-ego face is still live. The SPELL goes onto a facedown deck and is the card shown as the hero face
* turns up (docs/phase7-wave8.md section 7.1). An additional cost to change form is paid before the window opens.
*
* Cards (1):
* - 45030a Magik (hero_identity)
*/
var MAGIK_IDENTITY = defineAbilities({
	"45030a.magik-constant": constant(playWithTopOfDeckFaceup()),
	"45030a.magik-constant-2": constant(playableTopOfDeck({
		costReduction: 1,
		limit: "phase"
	})),
	"45030b.illyana-rasputin-interrupt": interrupt(on.youWouldChangeIdentityForm("hero"), { limit: oncePerPhase }, chooseCards("spell", zone("discard", you, { filter: { trait: SPELL } }), {
		min: 1,
		max: 1
	}), moveCards(cards(chosen("spell")), "deckTop"))
});
// ../cards/src/wave8/aoa/magik/events.ts
/**
* Magik signature events (docs/phase7-wave8.md section 7.1, 3.50, 3.60). Every ref is registered; nothing is skipped.
*
* **Scrying (45036)** is an Action (any player may use it; it is not a Hero Action): choose one of the top 3 cards to
* draw, then one of the 2 still on top to discard; the last stays on top. With fewer cards the same order runs and the
* later steps have fewer or no cards. The chooser's prompt is the look.
*
* **Stepping Disc (45037)** readies the hero, then puts a Magik card (the identity-specific set, `ofIdentitySetTitled`)
* not named Stepping Disc from the discard pile on top of the deck. Scrying and a spell can come back; a second Stepping
* Disc cannot.
*
* **Exorcism (45038)** and **Soul Strike (45039)** read "the top card of your deck" after the main effect resolved
* (`topOfYourDeckHas`, section 3.50): [mental] or [wild] confuses the villain; [physical] or [wild] stuns the enemy that
* took the damage. Soul Strike is an (attack)-labeled event that only deals damage: the natural `damageAnEnemy`, which
* the engine resolves as one attack by the identity (Q48 = A), the choice limited to enemies she may attack (Q49).
*
* **Magic Barrier (45040)** is a defense-labeled interrupt to any enemy attack: `modifyAttack({ preventDamage: 3 })`
* (Brazen Defense's shape), then 3 damage (not an attack) to the attacker if the top card has [energy] or [wild].
*
* Cards (5):
* - 45036 Scrying (event)
* - 45037 Stepping Disc (event)
* - 45038 Exorcism (event)
* - 45039 Soul Strike (event)
* - 45040 Magic Barrier (event)
*/
var MAGIK_EVENTS = defineAbilities({
	"45036.scrying-action": action(chooseCards("drawn", topOfDeck(3), {
		min: 1,
		max: 1
	}), moveCards(cards(chosen("drawn")), "deckTop"), draw(1), chooseCards("discarded", topOfDeck(2), {
		min: 1,
		max: 1
	}), moveCards(cards(chosen("discarded")), "discard")),
	"45037.stepping-disc-action": heroAction(ready(yourIdentity), chooseCards("spell", zone("discard", you, { filter: query([], {
		...ofIdentitySetTitled("Magik"),
		not: { name: "Stepping Disc" }
	}) }), {
		min: 1,
		max: 1
	}), moveCards(cards(chosen("spell")), "deckTop")),
	"45038.exorcism-action": heroAction({ label: "thwart" }, ...thwartAScheme(4), ifThen(topOfYourDeckHas("mental"), confuse(theVillain))),
	"45039.soul-strike-action": heroAction({ label: "attack" }, ...damageAnEnemy(4), ifThen(topOfYourDeckHas("physical"), stun(chosen("enemy")))),
	"45040.magic-barrier-interrupt": heroInterrupt(on.enemyAttacks(query("enemy")), { label: "defense" }, modifyAttack({ preventDamage: 3 }), ifThen(topOfYourDeckHas("energy"), dealDamage(3, eventSource)))
});
// ../cards/src/wave8/aoa/magik/support-upgrades-allies.ts
/** "Magik": the identity titled Magik, so only her hero face (the alter-ego is Illyana Rasputin). */
var MAGIK = titled("Magik");
/** "Swap a card in your hand with the top card of your deck": Domino's shape (wave 7 section 3.57). */
var swapHandWithTop = [
	chooseCards("handCard", zone("hand", you), {
		min: 1,
		max: 1
	}),
	chooseCards("top", topOfDeck(1), {
		min: 1,
		max: 1
	}),
	swapCards(chosen("handCard"), chosen("top"))
];
/**
* Magik signature ally, support and upgrades (docs/phase7-wave8.md section 7.1, 3.50, 3.56, 3.60).
*
* **Limbo (45032)**: a Response after the villain phase begins (`on.phaseBeginning("villain")`) and an Action, both
* exhausting Limbo to swap a card of the hand with the top card of the deck (the hand card goes on top of the deck, the
* deck card enters the hand; neither is drawn or discarded, RRG "Swap", p. 42).
*
* **Magik's Crown, Soulsword, Mystical Armor (45033 to 45035)**: each is two constants on the identity titled Magik:
* the keyword (steady; basic attacks gain piercing; retaliate 1) and a stat modifier (+1 THW, +1 ATK, +1 DEF) whose
* `while` is `topOfYourDeckHas(type)`, the top card faceup with that printed icon or a wild (section 3.50). Restricted
* (Soulsword) is card data. A modifier whose `while` reads the deck follows the top card with no ability resolving.
*
* **Colossus (45031)**: active in hand; when an enemy attacks you, play him from the hand paying his cost, then declare
* him the defender without exhausting him. The engine offers an in-hand interrupt that plays its own card only while
* the card can be played and paid for (RRG 1.8 "Initiating Abilities", p. 24, step 2), so with a hand that cannot pay
* his 3 it is not offered. Toughness is data. His play goes to the player's own area with no choice of place, mission
* in play or not (`ownAreaOnly`): owner answer Q32 (docs/phase7-wave8.md §4.1), "Colossus 45031's Interrupt plays him
* and makes him the defender, which the mission area cannot satisfy: that play goes to the player's own area only."
* Every other effect that plays an ally offers the mission area (MC45 p. 5; owner decision, 2026-10-08, row 60).
*
* Cards (5):
* - 45031 Colossus (ally)
* - 45032 Limbo (support)
* - 45033 Magik's Crown (upgrade)
* - 45034 Soulsword (upgrade)
* - 45035 Mystical Armor (upgrade)
*/
var MAGIK_SUPPORT_UPGRADES_ALLIES = defineAbilities({
	"45031.colossus-interrupt": inHand(interrupt(on.enemyAttacks({ categories: ["villain", "minion"] }, { againstYou: true }), playFromHandReducingCost(0, you, {
		filter: query("ally", { self: true }),
		ownAreaOnly: true
	}), declareDefender(self, { exhaust: false }))),
	"45032.limbo-response": response(on.phaseBeginning("villain"), { cost: exhaustThis }, ...swapHandWithTop),
	"45032.limbo-action": action({ cost: exhaustThis }, ...swapHandWithTop),
	"45033.magiks-crown-constant": constant(gainsKeyword({ name: "steady" }, MAGIK)),
	"45033.magiks-crown-constant-2": constant(gets("thw", 1, MAGIK, { while: topOfYourDeckHas("mental") })),
	"45034.soulsword-constant": constant(attacksGainKeywords(["piercing"], {
		attacker: MAGIK,
		basicOnly: true
	})),
	"45034.soulsword-constant-2": constant(gets("atk", 1, MAGIK, { while: topOfYourDeckHas("physical") })),
	"45035.mystical-armor-constant": constant(gainsKeyword({
		name: "retaliate",
		value: 1
	}, MAGIK)),
	"45035.mystical-armor-constant-2": constant(gets("def", 1, MAGIK, { while: topOfYourDeckHas("energy") }))
});
// ../cards/src/wave8/aoa/magik/obligation-nemesis.ts
var RULER = "Ruler of Limbo";
var BELASCO = "Belasco";
var LIMBO = trait("LIMBO");
var RULER_IN_PLAY = exists(query("sideScheme", { name: RULER }));
/**
* "The Illyana Rasputin player": the player whose identity is Magik in either form (the hero face is named Magik, the
* alter-ego Illyana Rasputin). An encounter card has no `ownerOf`, and Ruler of Limbo is not a minion, so the nemesis
* relation does not reach it; the identity is read instead.
*/
var ILLYANA_PLAYER = playersWhere(refMatches(identityOf(thatPlayer), query("identity", { anyOf: [query("identity", { name: "Magik" }), query("identity", { name: "Illyana Rasputin" })] })));
/** "After Witchfire attacks and defeats an ally": the attack's `defeated` result against an ally (read after the fact). */
var WITCHFIRE_DEFEATED_ALLY = allOf(eventDealt("defeated"), refMatches(eventTarget, query("ally"), { anywhere: true }));
/**
* Magik's obligation and nemesis set (docs/phase7-wave8.md section 7.1, 3.57, 3.60; section 4.1 Q31).
*
* Cards (6):
* - 45053 Darkchilde (obligation)
* - 45054 Belasco (minion)
* - 45055 Ruler of Limbo (side_scheme)
* - 45056 S'ym (minion)
* - 45057 Witchfire (minion)
* - 45058 Battle for Limbo (treachery)
*
* **Darkchilde (45053)**: Core's shared `obligation()` shape ("Give to the Illyana Rasputin player" is engine data). The
* second option deals 1 damage to each character the player controls (identity and allies), then discards the card.
*
* **Belasco (45054)**: Villainous is data. Forced Response after he activates against you (a scheme or an attack):
* discard the top 3 cards of your deck, bound as "milled"; with Ruler of Limbo in play they are attached to it facedown.
*
* **Ruler of Limbo (45055)**: amplify and 3 flat threat are data. Threat cannot be removed from it while Belasco is in
* play. When Revealed: the Illyana Rasputin player finds Limbo and attaches it facedown here. When Defeated: a Forced
* Interrupt on `schemeDefeated` (a `whenDefeated` runs after the scheme's attachments are already discarded) puts Limbo
* (the facedown card attached here, read by printed id: a facedown card has no name) into play under that player's
* control; nothing when there is none.
*
* **S'ym (45056)**: Guard is data. When Revealed: 2 threat on Ruler of Limbo if in play, otherwise on the main scheme.
*
* **Witchfire (45057)** (RAW pending FFG clarification (Q31)): Quickstrike is data. Built as printed: her Forced Response
* answers every attack of hers. If it defeated an ally, 1 threat on Ruler of Limbo (nothing when it is not in play);
* "Otherwise" (it hit an identity, or the ally survived) 1 threat on the main scheme.
*
* **Battle for Limbo (45058)**: When Revealed: each LIMBO minion in play activates against the player it is engaged
* with (an attack on a hero, a scheme against an alter-ego); with none activated this way the card gains surge. Boost:
* 2 threat on Ruler of Limbo if in play.
*/
var MAGIK_OBLIGATION_NEMESIS = defineAbilities({
	"45053.obligation": obligation("Illyana Rasputin", {
		label: "Deal 1 damage to each character you control",
		effects: [dealDamage(1, each(query("character", { controller: "you" })), { perTarget: true })]
	}),
	"45054.belasco-forced-response": forcedResponse(on.enemyActivates("self", { againstYou: true }), moveCards(topOfDeck(3, you), "discard", "milled"), ifThen(RULER_IN_PLAY, attachCard(chosen("milled"), named(RULER), { facedown: true }))),
	"45055.ruler-of-limbo-constant": constant(rule({
		kind: "threatCannotBeRemoved",
		target: { self: true },
		while: exists(query("minion", { name: BELASCO }))
	})),
	"45055.when-revealed": whenRevealed(bindTargets("limbo", find(query("support", { name: "Limbo" }), { owner: ILLYANA_PLAYER })), attachCard(chosen("limbo"), self, { facedown: true })),
	"45055.when-defeated": forcedInterrupt(on.schemeDefeated("self"), bindTargets("limbo", each(query([], {
		printedId: cardId("45032"),
		host: self,
		facedown: true
	}))), putIntoPlay(chosen("limbo"), ILLYANA_PLAYER)),
	"45056.when-revealed": whenRevealed(ifThen(RULER_IN_PLAY, placeThreat(2, named(RULER)), placeThreat(2, theMainScheme))),
	"45057.witchfire-forced-response": forcedResponse(on.enemyAttacks("self"), ifThen(WITCHFIRE_DEFEATED_ALLY, ifThen(RULER_IN_PLAY, placeThreat(1, named(RULER))), placeThreat(1, theMainScheme))),
	"45058.when-revealed": whenRevealed(enemyActivates(each(query("minion", { trait: LIMBO })), { bind: "act" }), ifThen(not(made("act")), surge())),
	"45058.boost": boost(ifThen(RULER_IN_PLAY, placeThreat(2, named(RULER))))
});
// ../cards/src/wave8/aoa/magik/index.ts
/** Every scripted ability of this group, merged from its modules. Adding a module is an import and a line here. */
var MAGIK_HERO_ABILITIES = mergeRegistries(MAGIK_IDENTITY, MAGIK_EVENTS, MAGIK_SUPPORT_UPGRADES_ALLIES, MAGIK_OBLIGATION_NEMESIS);
// ../cards/src/wave8/aoa/aspect-basic.ts
var X_MEN$4 = trait("X-MEN");
var X_FORCE$3 = trait("X-FORCE");
var ATTACK_EVENT$2 = query("event", { trait: trait("ATTACK") });
/** "Your sidekick": the ally you control carrying a Sidekick upgrade (docs/phase7-wave8.md section 3.53). */
var YOUR_SIDEKICK = query("ally", {
	hasAttachment: query("upgrade", { name: "Sidekick" }),
	controller: "you"
});
/** "An upgrade that can be attached to an ally": by the upgrade's own "attach to" text (section 3.59, Q30 = A). */
var UPGRADE_FOR_AN_ALLY = query("upgrade", canAttachToCategory("ally"));
var MILLED = {
	kind: "slot",
	slot: "milled"
};
/** The existing script of a card this one reprints, found by its ability id (docs/phase7-wave8.md section 3.81). */
function reprintOf$4(id) {
	const definition = WAVE7_ABILITIES[id];
	if (!definition) throw new Error(`reprint source ${id} is not scripted`);
	return definition;
}
/** "(...) a [type] printed resource: [action]" for Legion: one line per type the discarded card prints. */
var printsOnMilled = (type) => valueAtLeast(totalPrintedResources(MILLED, [type]), 1);
/**
* Age of Apocalypse pack aspect and basic player cards, docs/phase7-wave8.md section 7.1, 3.52 to 3.60.
*
* Cards (26):
* - 45011 Cable (ally)
* - 45012 X-23 (ally)
* - 45013 Team Training (support)
* - 45014 Advanced Suit (upgrade)
* - 45015 Sidekick (upgrade)
* - 45016 Side-by-Side (event)
* - 45017 Suit Up (event)
* - 45018 Lead from the Front (event)
* - 45019 The Power of Leadership (resource)
* - 45020 Legion (ally)
* - 45021 Marrow (ally)
* - 45022 Energy (resource)
* - 45023 Genius (resource)
* - 45024 Strength (resource)
* - 45041 Goldballs (ally)
* - 45042 Tempus (ally)
* - 45043 Blood Rage (upgrade)
* - 45044 Test the Defense (upgrade)
* - 45045 Full-Body Charge (event)
* - 45046 Clobber (event)
* - 45047 The Power of Aggression (resource)
* - 45048 Triage (ally)
* - 45049 Stepford Cuckoos (support)
* - 45050 Bloodgem (upgrade)
* - 45051 Basic Spell (event)
* - 45052 Spiritual Meditation (event)
*
* **Reprints, one script under two ids**: Team Training 45013 is `ncrawler`-era Core-cycle 04016's, Lead from the Front
* 45018 is 01070's, The Power of Leadership 45019 is 01072's, Clobber 45046 is 18012's, The Power of Aggression 45047 is
* 01055's and Spiritual Meditation 45052 is 15019's. Energy, Genius and Strength (45022 to 45024) print no ability.
*
* **Cable (45011)**, **X-23 (45012)**: the source is the ally herself or himself. Cable answers the side scheme his own
* thwart defeats (an event that removes the last threat is not his); X-23 answers an attack of her own that defeats
* the enemy.
*
* **Advanced Suit (45014)**: "attached ally defeats" is the ally as the source of the defeat (an attack or a thwart),
* and the heal counts the printed resource icons on the discarded card, a wild counted once (RRG 1.8 "Wild Resource",
* p. 48 and "Printed", p. 35; docs/phase7-wave8.md section 3.52). The card to discard is picked inside the response
* window (`chooseCostCards`, mode `discardFromHand`); with no card in hand the Response is not offered.
*
* **Sidekick (45015)**: the host qualification (an identity-specific ally you control, of any identity's set) is card
* data, read by the engine's attach-host resolver (`HostQualifiers.classification`, docs/phase7-wave8.md section
* 3.53), so an aspect or basic ally is refused; "your sidekick" is not state, it is the upgrade's presence. The two
* abilities are the +2 hit points and the heal after the controller's basic recovery.
*
* **Side-by-Side (45016)**: "Ready your sidekick" is the cost (`readyCardsCost`, docs/phase7-wave8.md section 3.54): it
* is payable only by an exhausted sidekick (Q29 = A), so with the sidekick ready, or with no Sidekick in play, the
* event cannot be played. "Both characters" are the hero and the ally the cost readied (slot `readied`). "Ready your
* hero" does nothing to a ready hero.
*
* **Suit Up (45017)**, as corrected (RRG 1.8 errata, p. 69: "Search your deck and discard pile for an ally and an
* upgrade that can be attached to an ally. Add them to your hand."): two optional picks over the deck and the discard
* pile, then one shuffle. Which upgrades qualify is read from each upgrade's own "attach to" text with no card in play
* consulted (`canAttachToCategory`, docs/phase7-wave8.md section 3.59, Q30 = A): Sidekick is offered with no
* identity-specific ally in play, and an upgrade with no "attach to" text (it goes by the identity) is not.
*
* **Legion (45020)**: one line per type the discarded card prints, in the printed order; a wild resolves none, two
* icons of one type resolve that line once.
*
* **Marrow (45021)**: "Play only if you have the X-FORCE or X-MEN trait" is `playOnlyIf` over the identity.
*
* **Goldballs (45041)**: "discard up to 3 cards from the top of your deck" is a cost of a size its controller chooses
* as it is paid, 1 to the smaller of 3 and the cards in the deck (`discardUpToTopOfDeckCost`, docs/phase7-wave8.md
* section 3.55; RRG 1.8 "Cost", p. 14: "up to" still means at least one, so not paying is not using the Interrupt). X
* is the number of cards the cost discarded (`cost.discardFromDeck`), added to the attack in progress.
*
* **Tempus (45042)**: a "would scheme" interrupt that cancels the activation, then deals her controller 1 facedown
* encounter card. Her "X-MEN identity only" line is card data (`playRestrictions`).
*
* **Blood Rage (45043)**: "defeat with a basic attack" is the identity's basic attack that defeated its target.
*
* **Full-Body Charge (45045)** and **Clobber (45046)**, **Basic Spell (45051)**: Full-Body Charge is an "(attack)"
* ability whose identity makes one `attack()` (Q47); the overkill is a branch on the hero's remaining hit points
* (the printed hit points halved, so twice the remaining is at most one less than the printed value).
*
* **Stepford Cuckoos (45049)**: any player's treachery. The treachery is canceled and discarded, then the revealing
* player reveals another encounter card. "Uses (3 psi counters)" is card data.
*
* **Bloodgem (45050)**: the 2 damage is a cost (unpaid if any of it is prevented, RRG 1.8 "Cost", p. 14).
*/
var AOA_ASPECT_BASIC = defineAbilities({
	"45011.cable-response": response({
		...on.schemeDefeated(query("sideScheme")),
		sourceIs: { self: true }
	}, draw(1)),
	"45012.x-23-response": response(on.attacks("self", { defeats: true }), ready(self)),
	"45013.team-training-constant": reprintOf$4("04016.team-training-constant"),
	"45014.advanced-suit-response": response({
		...on.defeats(query("ally", { hostOfSelf: true })),
		targetIs: query(["minion", "sideScheme"])
	}, { cost: discardFromHandCost(1, 1) }, heal(totalPrintedResources(chosen("discard")), host)),
	"45015.sidekick-constant": constant(gets("hp", 2, { hostOfSelf: true })),
	"45015.sidekick-response": response(on.basicRecovery(YOUR_IDENTITY), heal(2, host)),
	"45016.side-by-side-action": heroAction({ cost: readyCardsCost(YOUR_SIDEKICK) }, ready(yourIdentity), chooseOne(option("Heal 1 damage from both characters", heal(1, yourIdentity), heal(1, chosen("readied"))), option("Both characters get +1 THW and +1 ATK until the end of the phase", modifyStat("thw", 1, yourIdentity, "endOfPhase"), modifyStat("atk", 1, yourIdentity, "endOfPhase"), modifyStat("thw", 1, chosen("readied"), "endOfPhase"), modifyStat("atk", 1, chosen("readied"), "endOfPhase")))),
	"45017.suit-up-action": alterEgoAction(chooseCards("ally", zone(["deck", "discard"], you, { filter: query("ally") }), {
		min: 0,
		max: 1
	}), chooseCards("upgrade", zone(["deck", "discard"], you, { filter: UPGRADE_FOR_AN_ALLY }), {
		min: 0,
		max: 1
	}), moveCards(cards(chosen("ally")), "hand"), moveCards(cards(chosen("upgrade")), "hand"), shuffleDeck()),
	"45018.lead-from-the-front-action": reprintOf$4("01070.lead-from-the-front-action"),
	"45019.the-power-of-leadership-constant": reprintOf$4("01072.the-power-of-leadership-constant"),
	"45020.legion-response": response(on.basicPowerUsed("self"), moveCards(topOfDeck(1), "discard", "milled"), ifThen(printsOnMilled("energy"), [anEnemy(), dealDamage(2, chosen("enemy"))]), ifThen(printsOnMilled("mental"), removeThreatFromAScheme(2)), ifThen(printsOnMilled("physical"), heal(2, self))),
	"45021.marrow-constant": constant(playOnlyIf(anyOf(youHaveTrait(X_FORCE$3), youHaveTrait(X_MEN$4)))),
	"45021.marrow-response": response(on.entersPlay("self"), damageAnEnemy(2)),
	"45041.goldballs-interrupt": interrupt(on.attacks("self"), { cost: discardUpToTopOfDeckCost(3) }, modifyAttack({ atkBonus: varOf("cost.discardFromDeck") })),
	"45042.tempus-interrupt": interrupt(when.enemySchemes(query("villain")), {
		would: true,
		cost: discardThis
	}, cancelIt(), dealEncounterCard(you)),
	"45043.blood-rage-response": response(on.attacks(YOUR_IDENTITY, {
		basic: true,
		defeats: true
	}), { cost: [exhaustThis, takeDamageCost(1)] }, draw(1)),
	"45044.test-the-defense-response": response(on.youPlayedCard(ATTACK_EVENT$2), addCounters("test", 1), ifThen(valueAtLeast(countersOn(self, "test"), 5), [
		anEnemy(),
		discard(self),
		andThen(dealDamage(5, chosen("enemy")))
	])),
	"45045.full-body-charge-action": heroAction({ label: "attack" }, anAttackableEnemy(), ifThen(valueAtMost(product(remainingHpOf(yourIdentity), 2), sum(printedHpOf(yourIdentity), -1)), attack(8, chosen("enemy"), { overkill: true }), attack(8, chosen("enemy")))),
	"45046.clobber-action": reprintOf$4("18012.clobber-action"),
	"45047.the-power-of-aggression-constant": reprintOf$4("01055.the-power-of-aggression-constant"),
	"45048.triage-response": response(on.entersPlay("self"), chooseTarget("friend", query("character", { trait: X_MEN$4 })), heal(2, chosen("friend"))),
	"45049.stepford-cuckoos-interrupt": interrupt(when.encounterCardRevealed(query("treachery")), { cost: [exhaustThis, removeCounter("psi")] }, cancelRevealedCard(), andThen(revealEncounterCard(eventPlayer))),
	"45050.bloodgem-resource": resource({ wild: 1 }, { cost: [exhaustThis, takeDamageCost(2)] }),
	"45051.basic-spell-action": heroAction(chooseOne(option("Heal 3 damage from an identity", chooseTarget("identity", query("identity")), heal(3, chosen("identity"))), option("Remove 3 threat from a scheme", removeThreatFromAScheme(3)), option("Deal 3 damage to an enemy", damageAnEnemy(3)))),
	"45052.spiritual-meditation-action": reprintOf$4("15019.spiritual-meditation-action")
});
// ../cards/src/wave8/aoa/apocalypse.ts
var APOCALYPSE_NAME = named("Apocalypse");
var APOCALYPSE_VILLAIN = query("villain", { name: "Apocalypse" });
var PRELATE_MINION = query("minion", { trait: trait("PRELATE") });
var HOST_ENEMY$4 = query("enemy", { hostOfSelf: true });
var HOST_MINION$5 = query("minion", { hostOfSelf: true });
/**
* Scenario set `apocalypse` (Age of Apocalypse, docs/phase7-wave8.md §2.7, §3.18 to §3.22, §3.32) and the Apocalypse
* villain (four stages on 45101a to 45102b), main scheme 45103a/b. The five Prelates are `prelates.ts`.
*
* The Age of Apocalypse 1B: "X is the numeral in Apocalypse's printed hit point value" makes the target threat X
* per player, which is exactly his printed hit points scaled per player (`printedHpOf`, never modified), so the
* target is written with that. "Remove X threat" and The Apocalypse Solution's "discard the top X cards" are the bare
* numeral (`printedHpNumeralOf`, section 3.19).
*
* The chain (Heart of the Empire, The Towering Citadel, The Tyrant's Throne): each locks its threat while a
* [PRELATE] minion is in play, and its When Defeated has the first player reveal a random set-aside Prelate and deals
* each other player an encounter card, then moves on. The Tyrant's Throne also heals No Longer Worthy's 5[per_hero]
* here, after the flip attaches it: the printed "heal" sits in No Longer Worthy's constant ref, which cannot hold a
* one-time effect.
*
* Nothing is skipped (`APOCALYPSE_SKIPPED` is empty).
*
* Cards (12):
* - 45101a Apocalypse (villain)
* - 45103a The Age of Apocalypse (main_scheme)
* - 45104a Heart of the Empire (side_scheme)
* - 45104b The Towering Citadel (side_scheme)
* - 45105a The Tyrant's Throne (side_scheme)
* - 45105b No Longer Worthy (attachment)
* - 45106 Cyberpathy (attachment)
* - 45107 Biomorphing (attachment)
* - 45108 Molecular Control (attachment)
* - 45109 The Fittest (attachment)
* - 45110 Wolf Among Sheep (treachery)
* - 45111 The Apocalypse Solution (side_scheme)
*/
/** "The first player reveals a random set-aside [PRELATE] minion." */
var revealRandomPrelate = () => [selectCards("prelate", encounterSetAside(PRELATE_MINION, { random: 1 })), revealCard(chosen("prelate"), firstPlayer)];
/** "Threat cannot be removed from this scheme while a [PRELATE] minion is in play." */
var lockedWhilePrelate = () => constant(rule({
	kind: "threatCannotBeRemoved",
	target: { self: true },
	while: exists(PRELATE_MINION)
}));
/** Dreadpool's form: "[Name] engages the first player" is on each Prelate (`prelates.ts`). */
var attachToApocalypseBoost = () => boost(attachCard(self, APOCALYPSE_NAME));
/**
* Apocalypse I, II and III: "Forced Interrupt: When the main scheme is completed, remove all threat from it (ignoring
* any crisis icons). Flip this card and reveal Apocalypse (II)." (II: "Remove this card from the game and reveal
* Apocalypse (III)."; III: "Flip this card and reveal Apocalypse (IV).") Section 3.18: with the threat gone the stage
* is not completed, so nobody loses; the next stage enters at its full printed hit points with everything on him kept
* (Q11), and 1B's target follows it at once.
*/
var stageInterrupt = () => forcedInterrupt(on.mainSchemeCompleting(query("mainScheme")), removeThreat(threatOn(theMainScheme), theMainScheme, { ignoreCrisis: true }), revealNextVillainStage(theVillain));
var APOCALYPSE = defineAbilities({
	"45101a.apocalypse-forced-interrupt": stageInterrupt(),
	"45101b.apocalypse-forced-interrupt": stageInterrupt(),
	"45102a.apocalypse-forced-interrupt": stageInterrupt(),
	"45102b.apocalypse-constant": constant(gainsKeyword({ name: "overkill" }, { self: true })),
	"45102b.apocalypse-forced-interrupt": forcedInterrupt(on.mainSchemeCompleting(query("mainScheme")), endGame("loss", "mainSchemeCompleted")),
	"45103b.the-age-of-apocalypse-constant": constant(gets("targetThreat", printedHpOf(theVillain), { self: true }, { setBase: true })),
	"45103b.the-age-of-apocalypse-forced-interrupt": forcedInterrupt(on.defeated(APOCALYPSE_VILLAIN), { would: true }, instead(discard(each(query("attachment", { host: eventTarget }))), heal(damageOn(eventTarget), eventTarget)), removeThreat(printedHpNumeralOf(eventTarget), self, { ignoreCrisis: true })),
	"45103a.setup": setup(selectCards("heart", oneCopyOf(encounterCards(["deck"], { name: "Heart of the Empire" }))), revealCard(chosen("heart"), firstPlayer), ...revealRandomPrelate()),
	"45104a.heart-of-the-empire-constant": lockedWhilePrelate(),
	"45104a.when-defeated": whenDefeated(...revealRandomPrelate(), dealEncounterCard(otherPlayers(firstPlayer)), flipCard(self)),
	"45104b.the-towering-citadel-constant": lockedWhilePrelate(),
	"45104b.when-defeated": whenDefeated(...revealRandomPrelate(), dealEncounterCard(otherPlayers(firstPlayer)), selectCards("throne", encounterSetAside({ name: "The Tyrant's Throne" })), revealCard(chosen("throne"), firstPlayer), moveCards(cards(self), "removedFromGame")),
	"45105a.the-tyrants-throne-constant": lockedWhilePrelate(),
	"45105a.when-defeated": whenDefeated(...revealRandomPrelate(), dealEncounterCard(otherPlayers(firstPlayer)), flipCard(self, { reveal: true }), heal(perHero(5), APOCALYPSE_NAME)),
	"45105b.no-longer-worthy-constant": constant(rule({
		kind: "cannotTakeDamage",
		target: APOCALYPSE_VILLAIN,
		while: exists(PRELATE_MINION)
	})),
	"45105b.no-longer-worthy-constant-2": constant(ignoreAbilities(query("mainScheme"), ["45103b.the-age-of-apocalypse-forced-interrupt"])),
	"45105b.no-longer-worthy-forced-interrupt": forcedInterrupt(on.defeated("host"), endGame("win", "cardAbility")),
	"45106.cyberpathy-forced-response": forcedResponse(on.enemySchemes("host"), placeThreat(1, each(query("sideScheme")))),
	"45106.boost": attachToApocalypseBoost(),
	"45107.biomorphing-constant": constant(gainsKeyword({ name: "overkill" }, HOST_ENEMY$4)),
	"45107.boost": attachToApocalypseBoost(),
	"45108.molecular-control-constant": constant(gainsKeyword({
		name: "retaliate",
		value: 1
	}, HOST_ENEMY$4), gainsKeyword({ name: "stalwart" }, HOST_ENEMY$4)),
	"45108.boost": attachToApocalypseBoost(),
	"45109.the-fittest-constant": whenRevealed(ifThen(isAttached$1(self), giveTough(each(HOST_MINION$5))), ifThen(not(isAttached$1(self)), surge())),
	"45109.the-fittest-constant-2": constant(gets("hp", 5, HOST_ENEMY$4)),
	"45110.when-revealed": whenRevealed(ifThen(exists(PRELATE_MINION), enemyActivates(each(PRELATE_MINION), { against: you }), enemyActivates(theVillain, { against: you }))),
	"45110.boost": boost(ifThen(exists(PRELATE_MINION), giveTough(each(PRELATE_MINION)), giveTough(theVillain))),
	"45111.when-defeated": whenDefeated(discardEncounterCards(printedHpNumeralOf(APOCALYPSE_NAME)))
});
// ../cards/src/wave8/aoa/setting.ts
/**
* "The Setting environment" (Age of Apocalypse: The Savage Land 45127, Genosha 45133, Blue Area of the Moon 45139),
* shared by the Dark Beast scenario and the three Setting sets (docs/phase7-wave8.md §3.24).
*/
var SETTING = trait("SETTING");
var SETTING_ENVIRONMENT = query("environment", { trait: SETTING });
/**
* "Resolve the 'Special' ability on the Setting environment", by `who`: the resolving player chooses which Setting when
* several are in play (§4.1 Q15 = A) and is "you" inside the Special (the environment has no controller of its own).
* Nothing is asked and nothing resolves with no Setting environment in play.
*/
var resolveSettingSpecial = (who = you) => [chooseTarget("setting", SETTING_ENVIRONMENT, { chooser: who }), resolveSpecialsOf(chosen("setting"), who)];
/**
* "Resolve the 'Special' ability on the Setting environment →" as a cost (§3.24): the paying player is "you" inside
* the Special and picks which Setting when several are in play (Q15 = A, bound to "setting"). Not payable, so the
* ability is not offered, with no Setting environment in play or while its Special would change nothing (Q7 = A).
*/
var resolveSettingSpecialCost = resolveSpecialCost(each(SETTING_ENVIRONMENT), { choose: "setting" });
// ../cards/src/wave8/aoa/blue-moon.ts
var IMPERIAL_GUARD = trait("IMPERIAL GUARD");
var IMPERIAL_GUARD_MINION = query("minion", { trait: IMPERIAL_GUARD });
var TRIAL_BY_COMBAT = "Trial by Combat";
/**
* "If you were already [status]": read before the status is given, kept in a var so the effects still run in the
* order the text prints them (the status first, then the Special).
*/
var readAlready = (name, already) => setVar(name, ifElse(already, 1, 0));
/**
* Scenario or modular encounter set `blue_moon` (Age of Apocalypse, docs/phase7-wave8.md §1.16, §2.8, §3.23, §3.24,
* §4.1 Q14 = B and Q15): one of Dark Beast's three Setting sets, also a modular set. Setup, Teamwork (Imperial Guard)
* and Hinder 1 per hero are data keywords.
*
* The Setting environment's Special is resolved by the revealing player for Oracle, Manta, Earthquake and Warstar. For
* Imperial Guardsman it is the player who defeated the attached minion (Q14 = B), and nobody when no player did:
* the Special is resolved only if a defeating player exists, since an unnamed player would otherwise fall back to the
* engaged player. With several Setting environments in play the resolving player chooses which one (Q15 = A, a
* `chooseTarget` before the Special); no second Setting with a Special can be staged until the Savage Land and Genosha
* are scripted, so that choice stays unproven here.
*
* Imperial Guardsman's first ref is its "Otherwise, this card gains surge" half (a `cannotAttach` ability, as the
* Sinister Six attachments), the second is the +4 hit points and the trait.
*
* Cards (8):
* - 45139 Blue Area of the Moon (environment)
* - 45140 Gladiator (minion)
* - 45141 Oracle (minion)
* - 45142 Manta (minion)
* - 45143 Earthquake (minion)
* - 45144 Warstar (minion)
* - 45145 Imperial Guardsman (attachment)
* - 45146 Trial by Combat (side_scheme)
*/
var BLUE_MOON = defineAbilities({
	"45139.blue-area-of-the-moon-constant": constant(gainsKeyword({ name: "guard" }, query("minion"))),
	"45139.blue-area-of-the-moon-special": special(dealDamage(1, yourIdentity)),
	"45139.when-revealed": whenRevealed(discard(each(query("environment", {
		trait: SETTING,
		excluding: self
	})))),
	"45140.gladiator-constant": constant(rule({
		kind: "cannotTakeDamage",
		target: query("minion", { self: true }),
		while: inPlay(TRIAL_BY_COMBAT)
	})),
	"45140.boost": boost(ifThen(inPlay(TRIAL_BY_COMBAT), dealAsEncounterCard(self))),
	"45141.when-revealed": whenRevealed(readAlready("oracle.already", isConfused(yourIdentity)), confuse(yourIdentity), ifThen(varAtLeast("oracle.already"), resolveSettingSpecial())),
	"45142.when-revealed": whenRevealed(readAlready("manta.already", isStunned(yourIdentity)), stun(yourIdentity), ifThen(varAtLeast("manta.already"), resolveSettingSpecial())),
	"45143.when-revealed": whenRevealed(readAlready("earthquake.already", refMatches(yourIdentity, { exhausted: true })), exhaust(yourIdentity), ifThen(varAtLeast("earthquake.already"), resolveSettingSpecial())),
	"45144.when-revealed": whenRevealed(discardEncounterCards(1, { forEachDiscarded: {
		slot: "discarded",
		effects: [ifThen(refMatches(chosen("discarded"), IMPERIAL_GUARD_MINION, { anywhere: true }), revealCard(chosen("discarded")), resolveSettingSpecial())]
	} })),
	"45145.imperial-guardsman-constant": cannotAttach(surge()),
	"45145.imperial-guardsman-constant-2": constant(gets("hp", 4, query("minion", { hostOfSelf: true })), gainsTrait(IMPERIAL_GUARD, query("minion", { hostOfSelf: true }))),
	"45145.imperial-guardsman-forced-interrupt": forcedInterrupt(when.defeated("host"), ifThen(anyOf(inForm$1("hero", defeatingPlayer), inForm$1("alterEgo", defeatingPlayer)), resolveSettingSpecial(defeatingPlayer))),
	"45146.when-defeated": whenDefeated(moveCards(encounterCards(["discard"], IMPERIAL_GUARD_MINION), "encounterDeckShuffle"))
});
// ../cards/src/wave8/aoa/celestial-tech.ts
var CELESTIAL = trait("CELESTIAL");
var CELESTIAL_ON_VILLAIN = query("attachment", {
	trait: CELESTIAL,
	host: theVillain
});
var CELESTIAL_ATTACHMENT = query("attachment", { trait: CELESTIAL });
/**
* The milled card's printed resource has `type`: its own icon, or [wild] ("[wild] - Do all of the above"). A card with
* no resource icon matches none, so nothing resolves.
*/
var milled$1 = (type) => anyOf(varAtLeast(`tech.${type}`), varAtLeast("tech.wild"));
/**
* "Discard the top card of your deck": the card the encounter attachment's "you" (the player the event is about) loses
* from the top of their own deck; its printed resource icons are read from the slot (`tech.energy` etc.).
*/
var discardTop = moveCards(topOfDeck(1), "discard", "tech");
/**
* Modular encounter set `celestial_tech` (Age of Apocalypse, docs/phase7-wave8.md §1.16, §3.28). Attachments "attach to
* the villain" (data); the "you" of each Forced Interrupt is the player the villain's scheme or attack is against (an
* encounter card has no controller, so the event's player stands in).
*
* Armor and Weapon discard the top card of the player's deck, then each line resolves once if the card prints that
* resource, and all three for a [wild]. A card with no icon does nothing. "Discard this card" belongs to Armor's
* [mental] line and Weapon's [physical] line, after the other effect of that line, so a [wild] discards the card and
* still resolves the rest.
*
* Celestial Tech 45158: "For each [Celestial] attachment in play, resolve its effect as if the attached villain just
* schemed against you and attacked you" resolves each attachment's Forced Interrupt (`resolveForcedInterruptOf`, the
* two named by ref id) with the revealing player as "you" and the attachment as its source; nothing activates, so no
* boost card is dealt and nothing is logged as an attack or a scheme. Each discards its own card from the top of the
* player's deck, in an order the revealing player chooses. The second sentence is read after the first has resolved,
* as printed: if the first discarded the only Celestial attachment on the villain, the search runs and may bring that
* card back from the discard pile.
*
* Cards (3):
* - 45156 Celestial Armor (attachment)
* - 45157 Celestial Weapon (attachment)
* - 45158 Celestial Tech (treachery)
*/
var CELESTIAL_TECH = defineAbilities({
	"45156.celestial-armor-forced-interrupt": forcedInterrupt(on.enemySchemes("host"), discardTop, ...armorLines()),
	"45157.celestial-weapon-forced-interrupt": forcedInterrupt(on.enemyAttacks("host", { againstYou: true }), discardTop, ...weaponLines()),
	"45158.when-revealed": whenRevealed(resolveForcedInterruptOf(each(CELESTIAL_ATTACHMENT), { abilities: ["45156.celestial-armor-forced-interrupt", "45157.celestial-weapon-forced-interrupt"] }), ifThen(not(exists(CELESTIAL_ON_VILLAIN)), revealCard(find(CELESTIAL_ATTACHMENT))))
});
function armorLines() {
	return [
		ifThen(milled$1("energy"), heal(2, theVillain)),
		ifThen(milled$1("mental"), confuse(yourIdentity)),
		ifThen(milled$1("physical"), giveTough(theVillain)),
		ifThen(milled$1("mental"), discard(self))
	];
}
function weaponLines() {
	return [
		ifThen(milled$1("energy"), dealDamage(2, yourIdentity)),
		ifThen(milled$1("mental"), discardFromHand(1)),
		ifThen(milled$1("physical"), [stun(yourIdentity), discard(self)])
	];
}
// ../cards/src/wave8/aoa/clan-akkaba.ts
var ANCIENT_RITUAL = named("Ancient Ritual");
/**
* "Choose: Either place 3 threat on Ancient Ritual, or this card gains [boost][boost][boost]." (Ozymandias, Tyrant
* Worship.) Both options are always available: Ancient Ritual is permanent, so it is in play whenever the set is.
* The player the activation is against chooses.
*/
var RITUAL_OR_ICONS = chooseOne(option("Place 3 threat on Ancient Ritual", placeThreat(3, ANCIENT_RITUAL)), option("This card gains [boost][boost][boost]", adjustBoostCount(3)));
/**
* Modular encounter set `clan_akkaba` (Age of Apocalypse, docs/phase7-wave8.md §2.10, §3.29, §8.4): Ozymandias, Scarab,
* three Clan Akkaba Zealots, Tyrant Worship and the permanent, setup side scheme Ancient Ritual (5 threat flat).
* Toughness, Villainous, Quickstrike, Guard, Permanent and Setup are data keywords. Ancient Ritual checks once per
* placement, however much threat was placed; its removal is not a placement, so it does not check again. Ozymandias's
* scheme threat goes on Ancient Ritual (`schemeThreatOn`, as Dark Phoenix's on Consume the World).
*
* Cards (5):
* - 45159 Ozymandias (minion)
* - 45160 Scarab (minion)
* - 45161 Clan Akkaba Zealot (minion)
* - 45162 Tyrant Worship (treachery)
* - 45163 Ancient Ritual (side_scheme)
*/
var CLAN_AKKABA = defineAbilities({
	"45159.ozymandias-constant": constant(schemeThreatOn({ self: true }, ANCIENT_RITUAL)),
	"45159.boost": boost(RITUAL_OR_ICONS),
	"45160.scarab-forced-response": forcedResponse(on.enemyAttacks("self"), ifThen(eventDealt("defeated"), placeThreat(3, ANCIENT_RITUAL), placeThreat(1, ANCIENT_RITUAL))),
	"45161.when-defeated": whenDefeated(placeThreat(2, ANCIENT_RITUAL)),
	"45161.boost": boost(placeThreat(1, ANCIENT_RITUAL)),
	"45162.when-revealed": whenRevealed(placeThreat(5, ANCIENT_RITUAL)),
	"45162.boost": boost(RITUAL_OR_ICONS),
	"45163.ancient-ritual-forced-response": forcedResponse(on.threatPlaced("self"), ifThen(valueAtLeast(threatOn(self), 10), [removeThreat(5, self), dealEncounterCard(eachPlayer)]))
});
// ../cards/src/wave8/aoa/dark-beast.ts
var THE_BEAST = named("Dark Beast");
var HOST_MINION$4 = query("minion", { hostOfSelf: true });
/** A real player (not "nobody") defeated the card: an encounter card's damage leaves no defeating player. */
var aPlayerDefeated$1 = anyOf(inForm$1("hero", defeatingPlayer), inForm$1("alterEgo", defeatingPlayer));
/**
* High-Tech Goggles and Genetic Enhancement: "Hero Action: Exhaust your hero and resolve the 'Special' ability on the
* Setting environment -> discard this card." Both the exhaust and the Special are the cost (docs/phase7-wave8.md
* §3.24), so the action is not offered while the hero is exhausted, with no Setting environment in play, or while the
* Special would change nothing (§4.1 Q7 = A). The attachment is on Dark Beast; any player in hero form may use it.
*/
var goggleAction = () => heroAction({ cost: [exhaustYourHero, resolveSettingSpecialCost] }, discard(self));
/** "Deal each player an encounter card." (stages II and III) */
var dealEachPlayer = () => forEachPlayer(eachPlayer, dealEncounterCard(thatPlayer));
/** The Forced Interrupt every stage prints: the attacked player resolves the Setting environment's Special. */
var darkBeastInterrupt = () => forcedInterrupt(on.enemyAttacks("self", { againstYou: true }), ...resolveSettingSpecial());
/**
* Scenario set `dark_beast` (Age of Apocalypse, docs/phase7-wave8.md §1.16, §2.8, §3.12, §3.23, §3.24, §3.25, §3.32,
* §4.1 Q8, Q14, Q15): Dark Beast I to III, Dark Beast's Bogus Journey and the set's cards. The Savage Land, Genosha and
* Blue Moon sets are set aside whole by the scenario builder (`setAsideModularSets`, with `setAsideUntilCalled` so
* their setup keywords wait); Dark Beast's When Revealed reveals the Setting environment of a random one and
* shuffles the rest of that set in. Stages II and III also deal each player an encounter card.
*
* 45121a's Setup reveals High-Tech Goggles in expert mode, found in the encounter deck and attached to Dark Beast by the
* attachment's own "Attach to Dark Beast". "If this stage is completed, the players lose the game" is data.
*
* Evil Genius: the alter-ego half is Dark Beast scheming (the revealing player is in alter-ego form) and then the tough
* card; the hero half is Dark Beast attacking with one additional boost card (Q8 = A: the boost card is set up for the
* activation, the tough card follows it).
*
* Cruel Experiment's +1 ATK and +1 SCH are data statModifiers; the hit points and guard are constants of the host.
*
* The two Hero Actions (Goggles, Genetic Enhancement) pay the Setting environment's Special as part of their cost
* (`goggleAction`).
*
* Cards (7):
* - 45118 Dark Beast (villain)
* - 45121a Dark Beast's Bogus Journey (main_scheme)
* - 45122 High-Tech Goggles (attachment)
* - 45123 Genetic Enhancement (attachment)
* - 45124 Cruel Experiment (attachment)
* - 45125 Evil Genius (treachery)
* - 45126 Time-Travel Shenanigans (side_scheme)
*/
var DARK_BEAST = defineAbilities({
	"45118.dark-beast-forced-interrupt": darkBeastInterrupt(),
	"45118.when-revealed": whenRevealed(revealFromSetAsideModularSet(SETTING_ENVIRONMENT)),
	"45119.dark-beast-forced-interrupt": darkBeastInterrupt(),
	"45119.when-revealed": whenRevealed(revealFromSetAsideModularSet(SETTING_ENVIRONMENT), dealEachPlayer()),
	"45120.dark-beast-forced-interrupt": darkBeastInterrupt(),
	"45120.when-revealed": whenRevealed(revealFromSetAsideModularSet(SETTING_ENVIRONMENT), dealEachPlayer()),
	"45121a.setup": setup(ifThen(inMode("expert"), revealCard(find(query("attachment", { name: "High-Tech Goggles" }))))),
	"45122.high-tech-goggles-action": goggleAction(),
	"45122.boost": boost(attachCard(self, THE_BEAST)),
	"45123.genetic-enhancement-action": goggleAction(),
	"45123.boost": boost(attachCard(self, THE_BEAST)),
	"45124.cruel-experiment-constant": constant(gets("hp", 2, HOST_MINION$4), gainsKeyword({ name: "guard" }, HOST_MINION$4)),
	"45124.when-revealed": whenRevealed(discardEncounterUntil(query("minion"), "found"), revealCard(chosen("found")), attachCard(self, chosen("found"))),
	"45125.when-revealed-alter-ego": whenRevealedAlterEgo(enemyActivates(THE_BEAST, { against: you }), giveTough(THE_BEAST)),
	"45125.when-revealed-hero": whenRevealedHero(enemyActivates(THE_BEAST, {
		against: you,
		extraBoostCards: 1
	})),
	"45126.when-defeated": whenDefeated(ifThen(aPlayerDefeated$1, [discardEncounterUntil(query([], encounterSetOf(each(SETTING_ENVIRONMENT))), "found"), revealCard(chosen("found"), defeatingPlayer)]))
});
// ../cards/src/wave8/aoa/dark-riders.ts
var DARK_RIDERS_MINION = query("minion", { trait: trait("DARK RIDERS") });
var AFTER_ATTACKS_YOU = on.enemyAttacks("self", { againstYou: true });
/**
* Modular encounter set `dark_riders` (Age of Apocalypse, docs/phase7-wave8.md §2.10, §3.32, §8.4): five unique Dark
* Riders minions and The Dark Riders side scheme. Teamwork (Dark Riders) and Hinder 1 per hero are data keywords
* (wave 6 §3.1; Tusk prints SCH 0). Every Forced Response answers an attack against "you", the player the minion is
* engaged with. The scheme's toughness is a keyword grant read while it is in play, so a minion that enters later gets
* the tough status card too; its When Revealed is the same discard-until-and-reveal as Mutant Terrorists.
*
* Cards (6):
* - 45112 Gauntlet (minion)
* - 45113 Barrage (minion)
* - 45114 Hard-Drive (minion)
* - 45115 Tusk (minion)
* - 45116 Psynapse (minion)
* - 45117 The Dark Riders (side_scheme)
*/
var DARK_RIDERS = defineAbilities({
	"45112.gauntlet-forced-response": forcedResponse(AFTER_ATTACKS_YOU, chooseTarget("upgrade", query("upgrade", { controller: "you" }), { chooser: firstPlayer }), discard(chosen("upgrade"))),
	"45113.barrage-forced-response": forcedResponse(AFTER_ATTACKS_YOU, dealDamage(1, each(query("character", { controller: "you" })))),
	"45114.hard-drive-forced-response": forcedResponse(AFTER_ATTACKS_YOU, placeThreat(1, each(query("scheme")))),
	"45115.tusk-forced-response": forcedResponse(AFTER_ATTACKS_YOU, stun(yourIdentity)),
	"45115.boost": boost(stun(yourIdentity)),
	"45116.psynapse-forced-response": forcedResponse(AFTER_ATTACKS_YOU, confuse(yourIdentity)),
	"45116.boost": boost(confuse(yourIdentity)),
	"45117.the-dark-riders-constant": constant(gainsKeyword({ name: "toughness" }, DARK_RIDERS_MINION)),
	"45117.when-revealed": whenRevealed(discardEncounterUntil(DARK_RIDERS_MINION, "rider"), revealCard(chosen("rider")))
});
// ../cards/src/wave8/aoa/dystopian-nightmare.ts
/**
* Modular encounter set `dystopian_nightmare` (Age of Apocalypse, docs/phase7-wave8.md §2.4, §3.17, §8.4). Waits on no
* engine work: every card is existing vocabulary.
*
* Hunted is an obligation with no When Revealed text, so it stays in the play area of the player it was dealt to and
* carries its hazard icon (data) until its Alter-Ego Action discards it. "Already stunned" is read before this card
* stuns you, the convention of every earlier stun-or-damage card.
*
* Cards (3):
* - 45072 Hunted (obligation)
* - 45073 War-Weary (treachery)
* - 45074 Targeted for Extermination (side_scheme)
*/
var DYSTOPIAN_NIGHTMARE = defineAbilities({
	"45072.obligation": alterEgoAction({ cost: discardFromHandCost(1, 1) }, discardThisObligation),
	"45073.when-revealed": whenRevealed(ifThen(hasStatus(yourIdentity, "stunned"), takeDamage(2), stun(yourIdentity))),
	"45073.boost": boost(ifThen(hasStatus(yourIdentity, "stunned"), takeDamage(2), stun(yourIdentity))),
	"45074.when-defeated": whenDefeated(confuse(identityOf(defeatingPlayer)))
});
// ../cards/src/wave8/aoa/en-sabah-nur.ts
var BIOMORPH = trait("BIOMORPH");
var CYBERPATH = trait("CYBERPATH");
var GIANT = trait("GIANT");
var SUPERPOWER = trait("SUPERPOWER");
var POWER = "power";
/**
* "Change Apocalypse to [X] form" (MC45 p. 19: a flip, "NOT the same as 'defeating' or 'revealing' the villain"; spec
* section 3.26): `reveal: false`, so the face turns and its "after Apocalypse changes to this form" resolves with no
* reveal step. Every use below goes through this one helper.
*/
var changeToForm = (form) => changeVillainForm(theVillain, form, { reveal: false });
/** "If Apocalypse is in [X] form": the face showing has that trait. */
var inForm = (form) => hasTrait(theVillain, form);
/** "After Apocalypse changes to this form": the villain card flipped to this face (a stage change is a reveal, not a flip). */
var changesToThisForm = {
	on: "cardFlipped",
	selfIs: "target"
};
/** The Biomorph faces' "[star] Apocalypse's attacks gain overkill." */
var overkill = () => constant(gainsKeyword({ name: "overkill" }, { self: true }));
var biomorphResponse = (n) => forcedResponse(changesToThisForm, dealIndirectDamage(eachPlayer, n));
var cyberpathResponse = (n) => forcedResponse(changesToThisForm, placeThreat(n, each(query("scheme"))));
var giantResponse = (n) => forcedResponse(changesToThisForm, heal(n, theVillain));
/**
* "The first player ... discards cards from the top of the encounter deck until a [SUPERPOWER] card is discarded and
* reveals it." The first player is "you" on the revealed card. A deck with no such card is emptied, reset, and nothing is
* revealed (the empty bind reveals nothing).
*/
var revealSuperpower = () => [discardEncounterUntil({ trait: SUPERPOWER }, "superpower"), revealCard(chosen("superpower"), firstPlayer)];
/**
* Both main scheme stages' Forced Response: "After resolving step 1 of the villain phase, place 1 power counter here. If
* there are at least 4 power counters here, the first player removes 4 of them and ..." The threshold is read only here
* (a treachery that brings the count to 4 waits for the next step one).
*/
var powerCounters = () => forcedResponse(on.villainStepResolved(), addCounters(POWER, 1, theMainScheme), ifThen(valueAtLeast(countersOn(theMainScheme, POWER), 4), [removeCountersFrom(theMainScheme, POWER, 4), ...revealSuperpower()]));
/** The three treacheries: "If Apocalypse is in [X] form, he activates against you. Otherwise, change him and place 1 power counter." */
var formTreachery = (form) => whenRevealed(ifThen(inForm(form), enemyActivates(theVillain, { against: you }), [changeToForm(form), addCounters(POWER, 1, theMainScheme)]));
/** "[star] Boost: After this activation, change Apocalypse to [X] form." */
var formBoost = (form) => boost(atEndOfActivation(changeToForm(form)));
/** The three side schemes: "he activates against the player who defeated this scheme. Otherwise ... change ... and give him a tough status card." */
var formScheme = (form) => whenDefeated(ifThen(inForm(form), enemyActivates(theVillain, { against: defeatingPlayer }), [changeToForm(form), giveTough(theVillain)]));
/**
* The En Sabah Nur scenario (Age of Apocalypse, docs/phase7-wave8.md section 1.17, 1.18, 2.9, 3.26, 3.27, 4.1 Q16): the
* three-sided Apocalypse (45184a is the whole villain card, three sides on three stages: A Biomorph, B Cyberpath, C
* Giant), the main scheme En Sabah Nur's Pyramid / The Rise of Apocalypse (45147a, two stages) and the set's seven cards.
*
* A face's Forced Response answers its own flip (`cardFlipped` of itself): turning to Biomorph deals N indirect damage
* to each player, to Cyberpath places N threat on each scheme in play, to Giant heals N. The starting Biomorph face and a
* stage change (Q16 = A, the new stage keeps the form) are not flips and resolve none. Retaliate 1 and stalwart are
* data. The treacheries and side schemes only change the form through `changeToForm`.
*
* Nothing is skipped.
*
* Cards (9):
* - 45147a En Sabah Nur's Pyramid (main_scheme)
* - 45149 Staggering Strength (attachment)
* - 45150 Biomorphic Blast (treachery)
* - 45151 Technological Interface (treachery)
* - 45152 Giant-Sized Despot (treachery)
* - 45153 Source of Power (side_scheme)
* - 45154 Plugged In (side_scheme)
* - 45155 Giant Growth (side_scheme)
* - 45184a Apocalypse (villain)
*/
var EN_SABAH_NUR = defineAbilities({
	"45184a.apocalypse-constant": overkill(),
	"45184a.apocalypse-forced-response": biomorphResponse(1),
	"45185a.apocalypse-constant": overkill(),
	"45185a.apocalypse-forced-response": biomorphResponse(2),
	"45186a.apocalypse-constant": overkill(),
	"45186a.apocalypse-forced-response": biomorphResponse(3),
	"45184b.apocalypse-forced-response": cyberpathResponse(1),
	"45185b.apocalypse-forced-response": cyberpathResponse(2),
	"45186b.apocalypse-forced-response": cyberpathResponse(3),
	"45184c.apocalypse-forced-response": giantResponse(1),
	"45185c.apocalypse-forced-response": giantResponse(2),
	"45186c.apocalypse-forced-response": giantResponse(3),
	"45147a.setup": setup(dealEncounterCard(eachPlayer)),
	"45147b.en-sabah-nurs-pyramid-forced-response": powerCounters(),
	"45148b.the-rise-of-apocalypse-forced-response": powerCounters(),
	"45148a.when-revealed": whenRevealed(...revealSuperpower()),
	"45149.staggering-strength-constant": whenRevealed(changeToForm(GIANT)),
	"45149.staggering-strength-forced-interrupt": forcedInterrupt(on.enemyAttacks("host", { againstYou: true }), stun(yourIdentity), atEndOfActivation(discard(self))),
	"45149.boost": boost(atEndOfActivation(revealCard(self, firstPlayer))),
	"45150.when-revealed": formTreachery(BIOMORPH),
	"45150.boost": formBoost(BIOMORPH),
	"45151.when-revealed": formTreachery(CYBERPATH),
	"45151.boost": formBoost(CYBERPATH),
	"45152.when-revealed": formTreachery(GIANT),
	"45152.boost": formBoost(GIANT),
	"45153.when-defeated": formScheme(BIOMORPH),
	"45154.when-defeated": formScheme(CYBERPATH),
	"45155.when-defeated": formScheme(GIANT)
});
// ../cards/src/wave8/aoa/four-horsemen.ts
var HORSEMEN = [
	{
		title: "War",
		slug: "war",
		code: "45081"
	},
	{
		title: "Famine",
		slug: "famine",
		code: "45082"
	},
	{
		title: "Pestilence",
		slug: "pestilence",
		code: "45083"
	},
	{
		title: "Death",
		slug: "death",
		code: "45084"
	}
];
/** "[Name] cannot be defeated while another villain has at least 1 hit point." */
var cannotBeDefeatedWhileAnother = (title) => constant(rule({
	kind: "cannotBeDefeated",
	target: { self: true },
	while: anyOf(...HORSEMEN.filter((h) => h.title !== title).map((h) => valueAtLeast(remainingHpOf(named(h.title)), 1)))
}));
/** "[star] Forced Response: After [Name] attacks you, if [he/she] has at least 1 hit point, …". */
var afterAttackingYou = (...effects) => forcedResponse(on.enemyAttacks("self", { againstYou: true }), ifThen(valueAtLeast(remainingHpOf(self), 1), effects));
/**
* "Treat[s] [their] identity's text box as if it were blank (except for [TRAITS]) until the next villain phase begins"
* (Pestilence, Plague and Pestilence; docs/phase7-wave8.md §3.13). The whole identity card is blank, both faces and
* its keywords, with traits and the stat line kept (RRG 1.8 "Text Box", p. 44; "Traits", p. 45). Made in a villain
* phase it lasts through all of the next player phase; made in the player phase, to that round's villain phase.
*/
var blankIdentityOf = (player) => blankTextBoxUntil(identityOf(player), "nextVillainPhaseBegins");
/** The effect of each Horseman's Forced Response, the same on side A and side B. */
var FORCED_RESPONSE = {
	War: afterAttackingYou(chooseTarget("lost", query(["upgrade", "support"], { controller: "you" }), { chooser: firstPlayer }), discard(chosen("lost"))),
	Famine: afterAttackingYou(moveCards(topOfDeck(10, you), "discard")),
	Pestilence: afterAttackingYou(blankIdentityOf(you)),
	Death: afterAttackingYou(dealDamage(1, each(query("character", { controller: "you" }))))
};
var villainFace = (face) => {
	const refs = {};
	for (const { title, slug, code } of HORSEMEN) {
		refs[`${code}${face}.${slug}-forced-response`] = FORCED_RESPONSE[title];
		refs[`${code}${face}.${slug}-constant`] = cannotBeDefeatedWhileAnother(title);
	}
	return refs;
};
/** "Heal 2 damage from X and give [him/her] a tough status card. [He/She] activates against you." */
var horsemanWhenRevealed = (title) => whenRevealed(heal(2, named(title)), giveTough(named(title)), enemyActivates(named(title), { against: you }));
/** "[star] Boost: After this activation, X activates against you. Do not give X a boost card for that activation." */
var horsemanBoost = (title) => boost(enemyActivates(named(title), {
	against: you,
	afterCurrentActivation: true,
	noBoost: true
}));
/** A side scheme of this set still in the encounter deck. */
var HORSEMEN_SIDE_SCHEME = query("sideScheme", { inEncounterSet: "four_horsemen" });
var AERIAL$9 = trait("AERIAL");
/** "Attached villain". */
var ATTACHED_VILLAIN = query("villain", { hostOfSelf: true });
/**
* "Hero Response: After you attack attached villain, resolve its 'Forced Response' as if it just attacked you → discard
* this card." (Golden Horse; Metal Wings names Death, its only host.) "You attack" is the player's identity attacking
* (RRG 1.8 "You, Your", p. 49). The villain's printed Forced Response resolves as the cost, with that player as "you":
* no attack is made, so no boost card, no damage of an attack and no move of the active counter. Its own "if he has at
* least 1 hit point" is met by this card's constant. Not offered while it could change nothing (War with no upgrade or
* support to discard; docs/phase7-wave8.md §3.11, §4.1 Q7 = A).
*/
var resolveHostsForcedResponse = heroResponse(on.attacks(query("identity"), {
	byYou: true,
	target: ATTACHED_VILLAIN
}), { cost: resolveForcedResponseCost(host) }, discard(self));
/** "Resolve the 'Forced Response' on the active villain as if it has at least 1 hit point and attacked you." */
var RESOLVE_ACTIVE_VILLAINS_FORCED_RESPONSE = resolveForcedResponseOf(theVillain, { remainingHpAtLeast: 1 });
var ANY_UPGRADE_OR_SUPPORT_OF_DEFEATER = query(["upgrade", "support"], { controlledBy: defeatingPlayer });
var FOUR_HORSEMEN = defineAbilities({
	...villainFace("a"),
	...villainFace("b"),
	"45085a.setup": setup(selectCards("horsemen", encounterSetAside(query("villain"))), addVillain(chosen("horsemen"), { row: "shuffled" }), forEachPlayer(eachPlayer, selectCards("scheme", encounterCards(["deck"], HORSEMEN_SIDE_SCHEME, { random: 1 })), revealCard(chosen("scheme"), thatPlayer)), shuffleEncounterDeck()),
	"45085b.the-horsemen-of-apocalypse-forced-response": forcedResponse(on.enemyActivates(query("villain")), moveActiveCounterToNextInRow),
	"45086.when-defeated": whenDefeated(chooseTarget("lost", ANY_UPGRADE_OR_SUPPORT_OF_DEFEATER, { chooser: defeatingPlayer }), discard(chosen("lost"))),
	"45087.when-defeated": whenDefeated(moveCards(topOfDeck(10, defeatingPlayer), "discard")),
	"45088.when-defeated": whenDefeated(blankIdentityOf(defeatingPlayer)),
	"45089.when-defeated": whenDefeated(dealDamage(1, each(query("character", { controlledBy: defeatingPlayer })))),
	"45090.golden-horse-constant": constant(gainsTrait(AERIAL$9, ATTACHED_VILLAIN), consideredToHaveHitPoints(ATTACHED_VILLAIN)),
	"45090.golden-horse-response": resolveHostsForcedResponse,
	"45091.metal-wings-constant": constant(gainsKeyword({
		name: "retaliate",
		value: 1
	}, ATTACHED_VILLAIN), consideredToHaveHitPoints(ATTACHED_VILLAIN)),
	"45091.when-revealed": whenRevealed(setActiveVillain(named("Death"))),
	"45091.metal-wings-response": resolveHostsForcedResponse,
	"45092.when-revealed": horsemanWhenRevealed("War"),
	"45092.boost": horsemanBoost("War"),
	"45093.when-revealed": horsemanWhenRevealed("Famine"),
	"45093.boost": horsemanBoost("Famine"),
	"45094.when-revealed": horsemanWhenRevealed("Pestilence"),
	"45094.boost": horsemanBoost("Pestilence"),
	"45095.when-revealed": horsemanWhenRevealed("Death"),
	"45095.boost": horsemanBoost("Death"),
	"45096.when-revealed": whenRevealed(RESOLVE_ACTIVE_VILLAINS_FORCED_RESPONSE, moveActiveCounterToNextInRow, RESOLVE_ACTIVE_VILLAINS_FORCED_RESPONSE)
});
// ../cards/src/wave8/aoa/genosha.ts
var GENOSHA_TRAIT = trait("GENOSHA");
var ESCAPED_MUTANT = query("attachment", { name: "Escaped Mutant" });
var HAS_MUTANT = { hasAttachment: { name: "Escaped Mutant" } };
var THIS_MINION = query("minion", { self: true });
/**
* "Your ally": the defeated ally's player. The Mech is an encounter card, so `you` names nobody in its Forced Response;
* the ally (a player card) is read by its owner. Not the ally's current controller: a stolen ally is the open edge.
*/
var allyOwner = ownerOf(eventTarget);
/** A real player (not "nobody") defeated the card: an encounter card's damage leaves no defeating player. */
var aPlayerDefeated = anyOf(inForm$1("hero", defeatingPlayer), inForm$1("alterEgo", defeatingPlayer));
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
var GENOSHA = defineAbilities({
	"45133.genosha-constant": constant(gainsKeyword({ name: "steady" }, query("villain"))),
	"45133.genosha-special": special(placeThreat(1, theMainScheme)),
	"45133.when-revealed": whenRevealed(discard(each(query("environment", {
		trait: SETTING,
		excluding: self
	})))),
	"45134.when-defeated": whenDefeated(ifThen(aPlayerDefeated, findCard(ESCAPED_MUTANT, { attachTo: identityOf(defeatingPlayer) }))),
	"45134.boost": boost(ifThen(refMatches(yourIdentity, HAS_MUTANT), adjustBoostCount(3))),
	"45135.armored-unibike-constant": forcedInterrupt(on.entersPlay("self"), ifThen(refMatches(find(query("identity", HAS_MUTANT)), {}, { anywhere: true }), engage(self, controllerOf(each(query("identity", HAS_MUTANT)))))),
	"45135.armored-unibike-forced-response": forcedResponse(on.enemyAttacks("self", { againstYou: true }), ...resolveSettingSpecial()),
	"45136.genoshan-mech-forced-response": forcedResponse(on.defeated(query("ally"), { byAttackFrom: THIS_MINION }), ...resolveSettingSpecial(allyOwner), ...resolveSettingSpecial(allyOwner)),
	"45137.escaped-mutant-constant": constant(gainsKeyword({ name: "quickstrike" }, query("minion", {
		trait: GENOSHA_TRAIT,
		engagedWithPlayer: controllerOf(host)
	}))),
	"45137.escaped-mutant-action": alterEgoAction({ cost: resolveSettingSpecialCost }, discard(self)),
	"45138.when-defeated": whenDefeated(ifThen(aPlayerDefeated, revealCard(find(ESCAPED_MUTANT), defeatingPlayer)))
});
// ../cards/src/wave8/aoa/hounds.ts
var RELEASE_THE_HOUNDS = "Release the Hounds";
var A_HOUND = query("minion", { name: "Hound" });
/**
* Modular encounter set `hounds` (Age of Apocalypse, docs/phase7-wave8.md §2.4, §3.1, §3.16, §8.4). Ahab's find and
* reveal is engine task 2 (§3.1, commit 88f61ac0): a Release the Hounds in play takes his 3 threat instead, one out of
* play is found (the encounter deck, then its discard pile; a searched deck is shuffled) and revealed, and a Hound in
* play is not part of the search.
*
* Hound's "change your identity to hero form" is a card effect, so it does not use the once-per-round change. Release
* the Hounds' surge is the "first copy revealed each phase" rule (`firstRevealGainsSurge`), read while the scheme is in
* play. When it is defeated the player who defeated it chooses the Hound; the search covers the encounter deck and its
* discard pile, and the deck is shuffled afterwards.
*
* Ahab's Energy Spear attaches to Ahab, otherwise to the villain (data). Its "you" is the player attacked: the
* interrupt is forced and only answers an attack against that player.
*
* Cards (4):
* - 45097 Ahab (minion)
* - 45098 Hound (minion)
* - 45099 Ahab's Energy Spear (attachment)
* - 45100 Release the Hounds (side_scheme)
*/
var HOUNDS = defineAbilities({
	"45097.when-revealed": whenRevealed(ifThen(exists(query("sideScheme", { name: RELEASE_THE_HOUNDS })), placeThreat(3, named(RELEASE_THE_HOUNDS)), revealCard(find(query("sideScheme", { name: RELEASE_THE_HOUNDS })), you))),
	"45098.when-revealed": whenRevealed(ifThen(isHero(), enemyAttack(self, { against: you }), changeForm(you, "hero"))),
	"45099.ahabs-energy-spear-forced-interrupt": forcedInterrupt(on.enemyAttacks("host", { againstYou: true }), modifyAttack({ keywords: ["overkill", "piercing"] }), atEndOfAttack(discard(self))),
	"45100.release-the-hounds-constant": constant(firstRevealGainsSurge(A_HOUND, "phase")),
	"45100.when-defeated": whenDefeated(chooseCards("found", encounterCards(["deck", "discard"], A_HOUND), {
		min: 1,
		max: 1,
		chooser: defeatingPlayer
	}), dealAsEncounterCard(chosen("found"), defeatingPlayer), shuffleEncounterDeck())
});
// ../cards/src/wave8/aoa/prelates.ts
/**
* Scenario set `prelates` (Age of Apocalypse, docs/phase7-wave8.md §1.15, §3.22, §3.30, §3.32): the five [PRELATE]
* minions, the reverse faces of the Overseers. Never in the encounter deck; the Apocalypse scenario sets them aside
* and its main scheme and side schemes reveal them one at a time (`apocalypse.ts`).
*
* "X engages the first player" is Dreadpool's form (`deadpool` 44038): a forced interrupt on entering play that
* engages the first player. Every Prelate of this scenario is revealed by the first player, so it only restates what
* the reveal already did, and holds if another card reveals one. Abyss prints it on the same ref as his hit point
* line, and one ref is one trigger kind, so there it is true by construction (the scenario's reveals all name the
* first player) and the ref carries the hit points.
*
* Abyss's hit points count the facedown cards attached to him (`facedown: true`, host self); a facedown attached card
* is a blank, so the query names no category. When he leaves play the attached cards go to their owners' discard
* piles (RRG "Leaves Play").
*
* The Shadow King: no ally means no choice and nothing happens (RRG p. 12, "Choose"), hence the `andThen`.
*
* Cards (5):
* - 45179b Mister Sinister (minion)
* - 45180b The Shadow King (minion)
* - 45181b Abyss (minion)
* - 45182b Sugar Man (minion)
* - 45183b Mikhail Rasputin (minion)
*/
var engagesFirstPlayer = () => forcedInterrupt(on.entersPlay("self"), engage(self, firstPlayer));
/** "The ally you control with the highest THW", every tied ally a candidate. */
var HIGHEST_THW_ALLY = superlative("highest", each(query("ally", { controller: "you" })), statOf(chosen("candidate"), "thw"));
var PRELATES = defineAbilities({
	"45179b.mister-sinister-constant": engagesFirstPlayer(),
	"45180b.the-shadow-king-constant": engagesFirstPlayer(),
	"45180b.the-shadow-king-forced-response": forcedResponse(on.enemyAttacks("self", { againstYou: true }), bindTargets("highest", HIGHEST_THW_ALLY), chooseTarget("ally", { inSlot: "highest" }), andThen(chooseOne(option("Discard that ally", discard(chosen("ally"))), option("Place threat equal to its THW", placeThreat(statOf(chosen("ally"), "thw"), theMainScheme))))),
	"45181b.abyss-constant": constant(gets("hp", product(2, countOf({
		host: self,
		facedown: true
	})), { self: true })),
	"45181b.abyss-forced-response": forcedResponse(on.enemyActivates("self", { againstYou: true }), selectCards("top", topOfDeck(1)), attachCard(chosen("top"), self, { facedown: true })),
	"45182b.sugar-man-constant": engagesFirstPlayer(),
	"45182b.sugar-man-forced-interrupt": forcedInterrupt(when.enemyAttacks("self"), modifyAttack({ keywords: ["piercing"] }), atEndOfAttack(ifThen(allOf(eventDealt("defeated"), refMatches(eventTarget, query("character"), { anywhere: true })), heal(5, self)))),
	"45183b.mikhail-rasputin-constant": engagesFirstPlayer(),
	"45183b.mikhail-rasputin-forced-interrupt": forcedInterrupt(when.enemyAttacks("self", { againstYou: true }), dealDamage(1, identityOf(you)))
});
// ../cards/src/wave8/aoa/savage-land.ts
var THE_SAVAGE_LAND = "The Savage Land";
/**
* Scenario or modular encounter set `savage_land` (Age of Apocalypse, docs/phase7-wave8.md §1.16, §2.8, §2.10, §3.1,
* §3.23, §3.24, §4.1 Q15 = A): one of Dark Beast's three Setting sets, also a modular set. Setup, Guard and Hinder 1
* per hero are data keywords.
*
* The Savage Land's Special discards the top 3 cards of the resolving player's deck and binds them to the slot
* "discarded", which Land Out of Time reads through `resolveSpecialsOf`'s bind. Land Out of Time names The Savage Land,
* not "the Setting environment", so it resolves that card's Special directly (no Q15 choice); otherwise it finds The
* Savage Land wherever it is and reveals it (§3.1). Pterosaur resolves the Special for the revealing player, Giant Ape
* for the player who defeated it (nobody when no player did: the Special is resolved only if a defeating player
* exists), Village Under Attack for each player in player order. Each of those with several Settings in play lets the
* resolving player choose which one.
*
* Velociraptor discards the top card of its target's deck and takes +1 ATK for this attack for each printed resource
* icon of the discarded card, any type.
*
* Cards (6):
* - 45127 The Savage Land (environment)
* - 45128 Pterosaur (minion)
* - 45129 Velociraptor (minion)
* - 45130 Giant Ape (minion)
* - 45131 Land Out of Time (treachery)
* - 45132 Village Under Attack (side_scheme)
*/
var SAVAGE_LAND = defineAbilities({
	"45127.the-savage-land-constant": constant(gainsKeyword({
		name: "retaliate",
		value: 1
	}, query("villain"))),
	"45127.the-savage-land-special": special(moveCards(topOfDeck(3, you), "discard", "discarded")),
	"45127.when-revealed": whenRevealed(discard(each(query("environment", {
		trait: SETTING,
		excluding: self
	})))),
	"45128.when-revealed": whenRevealed(resolveSettingSpecial()),
	"45128.boost": boost(ifThen(inPlay(THE_SAVAGE_LAND), dealAsEncounterCard(self))),
	"45129.velociraptor-forced-interrupt": forcedInterrupt(on.enemyAttacks("self", { againstYou: true }), moveCards(topOfDeck(1, you), "discard", "discarded"), modifyAttack({ atkBonus: totalPrintedResources(chosen("discarded")) })),
	"45130.when-defeated": whenDefeated(ifThen(anyOf(inForm$1("hero", defeatingPlayer), inForm$1("alterEgo", defeatingPlayer)), resolveSettingSpecial(defeatingPlayer))),
	"45131.when-revealed": whenRevealed(ifThen(inPlay(THE_SAVAGE_LAND), [resolveSpecialsOf(named(THE_SAVAGE_LAND), you, { bind: "land" }), dealIndirectDamage(you, totalPrintedResources(chosen("land.discarded")))], revealCard(find(query("environment", { name: THE_SAVAGE_LAND })), you))),
	"45132.when-defeated": whenDefeated(forEachPlayer(eachPlayer, resolveSettingSpecial(thatPlayer)))
});
// ../cards/src/wave8/aoa/standard-iii.ts
var PURSUIT = "pursuit";
/** Pursued by the Past, on whichever face shows (both print the name). */
var PURSUED = named("Pursued by the Past");
var YOUR_NEMESIS_MINION = query("minion", { nemesisMinionOf: you });
/** "Each nemesis minion in play": any player's, the nemesis minion being the one of an identity's nemesis set. */
var EACH_NEMESIS_MINION = query("minion", { nemesisMinionOf: eachPlayer });
var YOUR_UPGRADES_AND_SUPPORTS = query(["upgrade", "support"], { controller: "you" });
/** "Place 1 pursuit counter on Pursued by the Past." */
var pursuit = (n = 1) => addCounters(PURSUIT, n, PURSUED);
/** "Then, if it has any counters on it" (the Forced Response above has already resolved, §4.1 Q2). */
var itHasCounters = valueAtLeast(countersOn(PURSUED, PURSUIT), 1);
/** "[star] Boost: After this activation resolves, place 1 pursuit counter on Pursued by the Past." */
var boostPursuit = () => boost(atEndOfActivation(pursuit()));
/** "After you flip to this side" (a card of two faces: only a flip reaches the back). */
var flipsToThisSide = {
	on: "cardFlipped",
	selfIs: "target"
};
defineAbilities({});
/**
* Standard III (Age of Apocalypse, docs/phase7-wave8.md §2.5, §3.6, §4.1 Q2, Q3), an alternative to the Standard set.
*
* Pursued by the Past counts pursuit counters. "You" is the player whose card placed the counter (the one revealing
* the treachery, the one a boost card's activation is against, the one whose turn began for Drawing Near). A counter a
* treachery's When Revealed places is placed there and then, but the Forced Response to it waits until the reveal has
* finished (RRG v1.8 p.38; owner decision 2026-10-16 (audit finding 18), reversing Q2 = A), so the treachery's "Then,
* if it has any counters" finds the counter and the reset follows the reveal. "The number of players" is the players in the game now (Q3 = A).
* Placing several counters at once is one placement and one check. The "remove each counter" arrow is read as the
* first effect: it is always payable, since the Forced Response only runs with at least 3 more counters than players.
*
* Side B (45075b) answers the flip to it. The flip names the player whose effect flipped the card (`cardFlipped.playerId`),
* and side A's Forced Response resolves as the player who placed the counter, so side B's "you" is that same player:
* their nemesis minion, their nemesis side scheme, their set. Environments flip, they are not revealed (ruling June 25,
* 2026 – Ruling 4 (3)), so neither flip is a reveal.
*
* Cards (6):
* - 45075a Pursued by the Past (environment)
* - 45076 Dark Designs (treachery)
* - 45077 Sinister Strike (treachery)
* - 45078 Evil Alliance (treachery)
* - 45079 Nowhere is Safe (treachery)
* - 45080 Drawing Near (obligation)
*/
var STANDARD_III = defineAbilities({
	"45075a.pursued-by-the-past-forced-response": forcedResponse(on.countersPlaced(PURSUIT, "self"), ifThen(valueAtLeast(countersOn(self, PURSUIT), perHero(1, 3)), [removeEachCounterFrom(self, PURSUIT), ifThen(exists(YOUR_NEMESIS_MINION), enemyActivates(each(YOUR_NEMESIS_MINION), { against: you }), flipCard(self))])),
	"45075b.pursued-by-the-past-forced-response": forcedResponse(flipsToThisSide, revealCard(find(YOUR_NEMESIS_MINION), you), selectCards("nemesisScheme", setAside(you, query("sideScheme", { nemesisSideSchemeOf: you }))), revealCard(chosen("nemesisScheme"), you), moveCards(setAside(you, { nemesisSetOf: you }), "encounterDeckShuffle"), flipCard(self)),
	"45076.when-revealed": whenRevealed(pursuit(), ifThen(itHasCounters, enemyScheme(theVillain))),
	"45076.boost": boostPursuit(),
	"45077.when-revealed-alter-ego": whenRevealedAlterEgo(pursuit(), ifThen(itHasCounters, surge())),
	"45077.when-revealed-hero": whenRevealedHero(pursuit(), ifThen(itHasCounters, enemyAttack(theVillain, { against: you }))),
	"45078.when-revealed": whenRevealed(ifThen(exists(EACH_NEMESIS_MINION), enemyActivates(each(EACH_NEMESIS_MINION), { against: you }), pursuit(3))),
	"45078.boost": boostPursuit(),
	"45079.when-revealed": whenRevealed(pursuit(), ifThen(itHasCounters, [chooseTarget("card", YOUR_UPGRADES_AND_SUPPORTS, { chooser: firstPlayer }), discard(chosen("card"))])),
	"45079.boost": boostPursuit(),
	"45080.obligation": coveredByEngineRule(),
	"45080.drawing-near-forced-response": forcedResponse(on.yourTurnBegins(), moveCards(topOfDeck(1, you), "discard", "milled"), ifThen(valueAtLeast(totalPrintedResources(chosen("milled")), 1), pursuit(totalPrintedResources(chosen("milled"))))),
	"45080.drawing-near-action": alterEgoAction({ cost: discardFromHandCost(1, 1, void 0, { identitySetOf: you }) }, discardThisObligation)
});
// ../cards/src/wave8/aoa/unus.ts
var GENE_POOL = named("Gene Pool");
var UNUS_VILLAIN = named("Unus");
var THIS_VILLAIN = query("villain", { self: true });
var INFINITE_MINION = query("minion", { trait: trait("INFINITE") });
var HOST_MINION$3 = query("minion", { hostOfSelf: true });
var HOST_VILLAIN$5 = query("villain", { hostOfSelf: true });
var atLeast = (n) => valueAtLeast(threatOn(GENE_POOL), n);
/**
* Scenario set `unus` (Age of Apocalypse, docs/phase7-wave8.md §2.2, §3.2 to §3.5, §3.12, §3.14), the Unus villain
* (stages I to III share one text) and Hunting Gene Traitors. Every card is existing vocabulary.
*
* Unus reads Gene Pool's threat live, so each cumulative tier (retaliate 1 at 3, stalwart at 6, an amplify icon
*   at 9) turns off when threat leaves Gene Pool.
* Hunting Gene Traitors 1A setup: Gene Pool is already in play from its own setup keyword (§2.2 step 5), so
*   "reveal" changes nothing; only the expert-mode facedown deal is scripted.
* Infinite Prelate: each bullet resolves BEFORE Unus' activation (owner decision 2026-11-15 (#525 item 9), replacing
*   wave 8 Q8; ruling Nov 19, 2024 (43)). The additional boost card is part of the activation, so it is the
*   activation's own `extraBoostCards`; the tough card and the heal come first, each tier read live when it resolves.
*
* Cards (8):
* - 45059 Unus (villain)
* - 45062a Hunting Gene Traitors (main_scheme)
* - 45063 Prelate Sidearm (attachment)
* - 45064 Prelate Armor (attachment)
* - 45065 Infinite Hunter (minion)
* - 45066 Genetic Experiments (attachment)
* - 45067 Infinite Prelate (treachery)
* - 45068 Endless Ranks (side_scheme)
*/
/** One stage of Unus: the three cumulative tiers, the same text on 45059, 45060 and 45061. */
var unusStage = (id) => ({
	[`${id}.unus-constant`]: constant(gainsKeyword({
		name: "retaliate",
		value: 1
	}, THIS_VILLAIN, { while: atLeast(3) })),
	[`${id}.unus-constant-2`]: constant(gainsKeyword({ name: "stalwart" }, THIS_VILLAIN, { while: atLeast(6) })),
	[`${id}.unus-constant-3`]: constant(gainsIcon("amplify", THIS_VILLAIN, { while: atLeast(9) }))
});
/** "After Unus attacks and defeats an ally." */
var unusDefeatsAlly = {
	...on.enemyAttacks("host"),
	targetIs: query("ally"),
	requireResults: { defeated: 1 }
};
var UNUS = defineAbilities({
	...unusStage("45059"),
	...unusStage("45060"),
	...unusStage("45061"),
	"45062a.setup": setup(ifThen(inMode("expert"), forEachPlayer(eachPlayer, dealEncounterCard(thatPlayer)))),
	"45062b.hunting-gene-traitors-forced-response": forcedResponse(on.villainStepResolved(), placeThreat(1, GENE_POOL)),
	"45063.prelate-sidearm-forced-response": forcedResponse(unusDefeatsAlly, placeThreat(1, GENE_POOL)),
	"45063.prelate-sidearm-response": response(on.attacks(query("hero"), {
		target: { hostOfSelf: true },
		basic: true
	}), { cost: spend({
		energy: 1,
		physical: 1
	}) }, discard(self)),
	"45064.prelate-armor-forced-response": forcedResponse(on.enemySchemes("host"), giveTough(each(HOST_VILLAIN$5))),
	"45064.prelate-armor-response": response(on.attacks(query("hero"), {
		target: { hostOfSelf: true },
		basic: true
	}), { cost: spend({
		mental: 1,
		physical: 1
	}) }, discard(self)),
	"45065.when-revealed": whenRevealed(chooseTarget("ally", query("ally", { controller: "you" }), { chooser: firstPlayer }), dealDamage(3, chosen("ally"))),
	"45065.boost": boost(chooseOne(option("Place 2 threat on Gene Pool", placeThreat(2, GENE_POOL)), option("Activating enemy gets +2 SCH and +2 ATK", modifyStat("sch", 2, activatingEnemy, "endOfAttack"), modifyStat("atk", 2, activatingEnemy, "endOfAttack")))),
	"45066.genetic-experiments-constant": whenRevealed(ifThen(not(isAttached$1(self)), surge())),
	"45066.genetic-experiments-constant-2": constant(gets("hp", 2, HOST_MINION$3)),
	"45066.genetic-experiments-forced-interrupt": forcedInterrupt(on.defeated("host"), placeThreat(2, GENE_POOL)),
	"45066.boost": boost(chooseTarget("host", INFINITE_MINION, { chooser: firstPlayer }), attachCard(self, chosen("host"))),
	"45067.when-revealed": whenRevealed(ifThen(atLeast(3), giveTough(UNUS_VILLAIN)), ifThen(atLeast(6), heal(3, UNUS_VILLAIN)), enemyActivates(UNUS_VILLAIN, {
		against: you,
		extraBoostCards: ifElse(atLeast(9), 1, 0)
	})),
	"45068.when-defeated": whenDefeated(placeThreat(3, GENE_POOL))
});
// ../cards/src/wave8/aoa/pack.ts
/**
* The `aoa` product as a built-in pack: its cards and every script they need.
*
* The Age of Apocalypse campaign box (Bishop, Magik, its scenarios, modular sets and campaign-only sets), scripted
* from per-group modules (`<hero>/{identity,events,support-upgrades-allies,obligation-nemesis}.ts` behind each hero's
* `index.ts`, `aspect-basic.ts`, one module per scenario and encounter set, and `campaign/` for the campaign-only
* sets). `../card-groups.ts` maps every module to its card ids. The campaign definition is `../../campaigns/aoa.ts`.
* See docs/phase7-wave8.md.
*/
var AOA_BUILTIN_PACK = defineBuiltinPack({
	manifest: {
		id: "aoa",
		kind: "campaign",
		name: AOA_PACK.name,
		product: AOA_PACK
	},
	cards: AOA_CARDS,
	encounterSets: AOA_ENCOUNTER_SETS,
	scenarios: AOA_SCENARIOS,
	decks: AOA_STARTER_DECKS,
	abilities: mergeRegistries(BISHOP_HERO_ABILITIES, MAGIK_HERO_ABILITIES, AOA_ASPECT_BASIC, APOCALYPSE, BLUE_MOON, CELESTIAL_TECH, CLAN_AKKABA, DARK_BEAST, DARK_RIDERS, DYSTOPIAN_NIGHTMARE, EN_SABAH_NUR, FOUR_HORSEMEN, GENOSHA, HOUNDS, INFINITES, PRELATES, SAVAGE_LAND, STANDARD_III, UNUS, AOA_CAMPAIGN_ABILITIES)
});
// ../cards/src/wave8/iceman/iceman/identity.ts
var FROSTBITE$2 = query("upgrade", { name: "Frostbite" });
var ICE = trait("ICE");
/** The name Iceman's "Freeze!" raises once a copy is attached (docs/phase7-wave8.md section 3.39, 3.61). */
var FREEZE_MOMENT = "freeze";
/** "Attach a set-aside copy of Frostbite to [enemy]", then the moment other cards answer. Nothing set aside: nothing. */
var freeze = (enemy) => [selectCards("frostbite", oneCopyOf(setAside(you, FROSTBITE$2))), ifThen(valueAtLeast(varOf("frostbite.count"), 1), [attachCard(chosen("frostbite"), enemy), raiseMoment(FREEZE_MOMENT)])];
/** One "shuffle 1 ICE card from your discard pile into your deck" per Frostbite in play, up to the six that exist. */
var coolOffStep = (n) => ifThen(valueAtLeast(countOf(FROSTBITE$2), n), [chooseCards(`ice${n}`, zone("discard", you, { filter: { trait: ICE } }), {
	min: 1,
	max: 1
}), moveCards(cards(chosen(`ice${n}`)), "deckShuffle")]);
/**
* Iceman / Bobby Drake (46001a/b): docs/phase7-wave8.md section 7.2, 3.61, 3.39, 4.1 Q35.
*
* Cards (1):
* - 46001a Iceman (hero_identity)
*
* **"Freeze!" (46001a)** is an Interrupt. A raised moment opens a response window only (never an interrupt window),
* so the Interrupt itself hangs off the two events it names: his basic attack (the `attack` event, basic, against an
* enemy; the enemy is the event's target) and his basic defense (his basic DEF use, inside the enemy attack; the
* enemy is the attacker). It attaches one set-aside copy of Frostbite to that enemy, before the attack's ATK or the
* attack's damage is read, and then raises the moment "freeze" for Cryokinetic Perception (46005) to answer as a
* response. Nothing set aside: nothing is attached, no moment is raised and the attack or defense resolves. An attack
* by an event or an ally, or a "(defense)" ability, is not a basic power of his and does not trigger it. Whether the
* copy is set aside again when the activation ends (Q35 = A) is Frostbite's own Forced Response (46002).
*
* **Bobby Drake begins the game with 6 Frostbite set aside (46001b)** is the permanent keyword's setup rule (wave 6
* section 3.74): the six copies are listed in the deck, set aside before step 1 and never drawn. No effect of its own.
*
* **Cool Off (46001b)**, Response: after he changes to this form, shuffle 1 ICE card from the discard pile into the
* deck per copy of Frostbite in play (attached to an enemy). The cards are chosen one per copy; with fewer ICE cards
* than copies the rest is skipped. Each card is shuffled into the deck.
*/
var ICEMAN_IDENTITY = defineAbilities({
	"46001a.freeze": interrupt(on.either(on.attacks(YOUR_IDENTITY, {
		basic: true,
		target: query("enemy")
	}), on.basicPowerUsing(YOUR_IDENTITY, { power: "defense" })), ifThen(basicPowerIs("defense"), freeze(attackingEnemy), freeze(eventTarget))),
	"46001b.bobby-drake-constant": coveredByEngineRule(),
	"46001b.cool-off": response(on.youChangeForm(), [
		1,
		2,
		3,
		4,
		5,
		6
	].map(coolOffStep))
});
// ../cards/src/wave8/iceman/iceman/events.ts
var FROSTBITE$1 = query("upgrade", { name: "Frostbite" });
/** An enemy Iceman may attack right now, and one of those with a copy of Frostbite attached. */
var ANY_TARGET = query("enemy", { attackableBy: yourIdentity });
var FROSTBITTEN_TARGET = query("enemy", {
	attackableBy: yourIdentity,
	hasAttachment: FROSTBITE$1
});
/** One copy of the owner's set-aside Frostbite, bound to `slot` (nothing bound, count 0, when none is set aside). */
var takeCopy = (slot, from = you) => selectCards(slot, oneCopyOf(setAside(from, FROSTBITE$1)));
var haveCopy = (slot) => valueAtLeast(varOf(`${slot}.count`), 1);
/**
* Ice Blast gives at most one copy per enemy named, and at most six copies exist, so six steps cover the villain and
* every minion: step k takes the next set-aside copy, asks for one of the named enemies that has not been given a copy
* in this resolution, and attaches it. A step with no copy left or no enemy left does nothing (RRG 1.8 "Resolve":
* do as much as you can). The named enemies are the villain and each minion engaged with the chosen player; a player
* with fewer copies than enemies picks which of them get one.
*/
var BLAST_STEPS = [
	0,
	1,
	2,
	3,
	4,
	5
];
var blastStep = (k) => [takeCopy(`copy${k}`), ifThen(haveCopy(`copy${k}`), [chooseTarget(`enemy${k}`, query([], {
	anyOf: [query("villain", { inSlot: "villain" }), query("minion", { engagedWithPlayer: chosenPlayer("player") })],
	excludeSlots: BLAST_STEPS.slice(0, k).map((i) => `enemy${i}`)
})), attachCard(chosen(`copy${k}`), chosen(`enemy${k}`))])];
/**
* Iceman signature events (docs/phase7-wave8.md section 7.2, 3.61, 3.67; Q35 = A, Q38 = A).
*
* Cards (3):
* - 46009 Arctic Attack (event)
* - 46010 Ice Blast (event)
* - 46011 Chill Out! (event)
*
* **Arctic Attack (46009)**, Hero Action (attack): choose one. Either deal 4 damage to an enemy and then attach a
* set-aside copy of Frostbite to it, or deal 6 damage to an enemy with Frostbite attached. It carries the "(attack)"
* label, so each option is an attack by his identity (RRG 1.8 "Attack", p. 7: guard and retaliate apply; he does not
* exhaust), made on an enemy he may attack. The first option attaches after the damage: an enemy the attack defeats
* has nothing to receive the copy, and the copy stays set aside. Its second option is offered only while an enemy he
* may attack has a copy attached, read when the choice is made (before the damage). With no copy set aside the first
* option just attacks.
*
* **Ice Blast (46010)**, Hero Action, not an attack: choose a player; attach a set-aside copy to the villain and to each
* minion engaged with that player (one copy each, `blastStep`), then deal 3 damage to each enemy with a copy attached
* (all of them, engaged with that player or not; an enemy with two copies takes 3 once). Plain damage: guard and
* retaliate do not apply. The "freeze" moment is not raised (only Iceman's identity ability raises it).
*
* **Chill Out! (46011)**, Hero Action (thwart): remove 3 threat from a scheme, then attach a set-aside copy of Frostbite
* to an enemy (any enemy, engaged or not). With no copy set aside the enemy is not asked for.
*/
var ICEMAN_EVENTS = defineAbilities({
	"46009.arctic-attack-action": heroAction({ label: "attack" }, chooseOne(option("Deal 4 damage to an enemy and attach a set-aside copy of Frostbite to it", { when: exists(ANY_TARGET) }, chooseTarget("enemy", ANY_TARGET), attack(4, chosen("enemy")), takeCopy("copy"), ifThen(haveCopy("copy"), [attachCard(chosen("copy"), chosen("enemy"))])), option("Deal 6 damage to an enemy with Frostbite attached", { when: exists(FROSTBITTEN_TARGET) }, chooseTarget("enemy", FROSTBITTEN_TARGET), attack(6, chosen("enemy"))))),
	"46010.ice-blast-action": heroAction(choosePlayerWithEngaged("player"), bindTargets("villain", theVillain), BLAST_STEPS.flatMap(blastStep), dealDamage(3, each(query("enemy", { hasAttachment: FROSTBITE$1 })))),
	"46011.chill-out-action": heroAction({ label: "thwart" }, aScheme("scheme"), thwart(3, chosen("scheme")), takeCopy("copy", eachPlayer), ifThen(haveCopy("copy"), [anEnemy("enemy"), attachCard(chosen("copy"), chosen("enemy"))]))
});
// ../cards/src/wave8/iceman/iceman/support-upgrades-allies.ts
var FROSTBITE = query("upgrade", { name: "Frostbite" });
var THE_HOST_ENEMY = { hostOfSelf: true };
/** "Iceman": the identity this upgrade is attached to, on his hero face (the alter-ego face is Bobby Drake). */
var HOST_ICEMAN = query("identity", {
	hostOfSelf: true,
	name: "Iceman"
});
/**
* "Attach a set-aside copy of Frostbite to [enemy]" (docs/phase7-wave8.md section 3.61): one copy from the resolving
* player's own set-aside area, nothing when none is set aside. The same lines as Iceman's "Freeze!" (identity.ts), which
* also raises the moment; Frozen Solid and Ice Wall attach without it ("Freeze!" is the identity's ability alone).
*/
var attachFrostbite = (enemy) => [selectCards("frostbite", oneCopyOf(setAside(you, FROSTBITE))), ifThen(valueAtLeast(varOf("frostbite.count"), 1), [attachCard(chosen("frostbite"), enemy)])];
/**
* Iceman's signature supports, upgrades and allies (docs/phase7-wave8.md section 7.2, 3.61, 3.65, 3.67; Q35 = A,
* Q38 = A).
*
* Cards (7):
* - 46002 Frostbite (upgrade)
* - 46003 Snow Clone (ally)
* - 46004 Power Belt (upgrade)
* - 46005 Cryokinetic Perception (upgrade)
* - 46006 Ice Slide (upgrade)
* - 46007 Frozen Solid (upgrade)
* - 46008 Ice Wall (support)
*
* **Frostbite (46002)** is a permanent upgrade attached to an enemy, from its owner's set-aside area. Its constant takes
* 1 from the host's SCH and ATK, once per copy, to the engine's floor of 0. Its Forced Response, "After attached enemy
* activates or leaves play, set this card aside", is `on.either(on.enemyActivates("host"), on.leavesPlay("host"))` with
* `moveCards(cards(self), "setAside")`. The activation half includes Q35 = A (a copy attached during an activation, by a
* basic defense or by Ice Wall, is set aside after that same activation: no grace activation). The leaves-play half:
* the permanent copy stays in play unattached when its host leaves (`staysWhenHostLeaves`; the RRG 1.8 "Permanent" rule
* would remove it from the game, p. 32, but the card and its rules insert set it aside), and the engine's
* `cardLeavesPlay` names the attachments it stranded, so the copy still reads the leaving card as its host and is set
* aside (section 3.61).
*
* **Snow Clone (46003)** cannot have upgrades attached (an encounter attachment can go on it). Its consequential damage
* is reduced by 1 after it attacks an enemy with Frostbite attached (`46003.snow-clone-constant-2`). The enemy is read
* live while it is in play and as it was when the attack was made once the attack has defeated it (Q38 = A; ruling
* February 8, 2026 - Ruling 1: the engine's last known information for an attack's target), so a defeating attack
* keeps the reduction although the Frostbite is no longer attached by then.
*
* **Power Belt (46004)**: +3 hit points on the identity it is attached to; a hero resource that generates a wild
* resource only for an ICE card.
*
* **Cryokinetic Perception (46005)**, Hero Response: after "Freeze!" resolves (the moment the identity raises once a
* copy is attached), exhaust this card to draw 1 card; if the card drawn has the ICE trait, ready Iceman. The draw
* binds the card it drew (section 3.70), read in hand by its printed traits. An empty deck and discard pile draw
* nothing and ready nothing.
*
* **Ice Slide (46006)**: +1 THW, ATK and DEF and the AERIAL trait for Iceman on his hero face; its Forced Response
* shuffles it into its controller's deck after they change to alter-ego form.
*
* **Frozen Solid (46007)**: Forced Interrupt when the attached enemy would activate: the activation is replaced by
* discarding Frozen Solid, then a set-aside Frostbite is attached to that enemy. The activation did not happen, so
* nothing answers "after it activates" and the new copy stays (section 3.61).
*
* **Ice Wall (46008)**: Forced Interrupt when an identity (any player's) would take damage from an attack: the damage
* is placed on Ice Wall instead. Then, at 8 or more damage on it, it is discarded and the enemy that just attacked gets
* a Frostbite (set aside again when that activation ends, Q35 = A).
*/
var ICEMAN_SUPPORT_UPGRADES_ALLIES = defineAbilities({
	"46002.frostbite-constant": constant(gets("sch", -1, THE_HOST_ENEMY), gets("atk", -1, THE_HOST_ENEMY)),
	"46002.frostbite-forced-response": {
		...forcedResponse(on.either(on.enemyActivates("host"), on.leavesPlay("host")), moveCards(cards(self), "setAside")),
		staysWhenHostLeaves: "leaves"
	},
	"46003.snow-clone-constant": constant(rule({
		kind: "cannotHaveAttachments",
		target: { self: true },
		from: "upgrade"
	})),
	"46003.snow-clone-constant-2": constant(rule(takesConsequentialDamage({ self: true }, -1, {
		from: "attack",
		if: refMatches(attackTarget(), query("enemy", { hasAttachment: FROSTBITE }), { anywhere: true })
	}))),
	"46004.power-belt-constant": constant(gets("hp", 3, YOUR_IDENTITY)),
	"46004.power-belt-resource": heroResource({ wild: 1 }, {
		cost: exhaustThis,
		generatesFor: query([
			"ally",
			"event",
			"support",
			"upgrade",
			"resource"
		], { trait: trait("ICE") })
	}),
	"46005.cryokinetic-perception-response": heroResponse(on.moment(FREEZE_MOMENT), { cost: exhaustThis }, draw(1, you, { bind: "drawn" }), ifThen(refMatches(chosen("drawn"), { trait: trait("ICE") }, { anywhere: true }), [ready(yourIdentity)])),
	"46006.ice-slide-constant": constant(gets("thw", 1, HOST_ICEMAN), gets("atk", 1, HOST_ICEMAN), gets("def", 1, HOST_ICEMAN), gainsTrait(trait("AERIAL"), HOST_ICEMAN)),
	"46006.ice-slide-forced-response": forcedResponse({
		...on.youChangeIdentityForm(),
		eventIs: {
			change: "identity",
			to: "alterEgo"
		}
	}, moveCards(cards(self), "deckShuffle")),
	"46007.frozen-solid-forced-interrupt": forcedInterrupt(on.enemyActivating("host"), instead(discard(self), andThen(attachFrostbite(eventTarget)))),
	"46008.ice-wall-forced-interrupt": forcedInterrupt(when.damage(query("identity"), {
		fromAttack: true,
		fromEnemy: true
	}), instead(placeDamage(eventAmount, self), andThen(ifThen(damagedAtLeast(self, 8), [discard(self), attachFrostbite(attackingEnemy)]))))
});
// ../cards/src/wave8/iceman/iceman/obligation-nemesis.ts
/** "[N] resource icons on the cards discarded" into `slot`: every printed icon counts once, a wild icon as one. */
var ICONS_DISCARDED = (slot) => totalPrintedResources(chosen(slot));
/**
* "After you make a basic recovery": the recovery has resolved, so `basicPowerUsed` narrowed to the recover power (the
* `basicRecovery` pattern is the "when", docs/phase7-wave6.md section 3.40, Q20).
*/
var YOU_RECOVER = {
	...on.basicPowerUsed(YOUR_IDENTITY),
	eventIs: { power: "recover" }
};
/**
* Iceman's obligation and nemesis set (46024-46028), docs/phase7-wave8.md section 7.2, 3.61, 3.65, 3.70.
*
* Cards (5):
* - 46024 Hot-Headed (obligation)
* - 46025 Pyro (minion)
* - 46026 Playing with Fire (side_scheme)
* - 46027 Pyro's Flamethrower (attachment)
* - 46028 Burn! (treachery)
*
* **Hot-Headed (46024)**: "Give to the Bobby Drake player" is engine data (`obligationCardId`). The Alter-Ego
* Response is registered: after a basic recovery the Bobby Drake player may discard it (optional, an alter-ego
* response, so refused in hero form). Its Forced Response, "after you attach a Frostbite upgrade to an enemy, take 1
* damage", hears the engine's `cardAttached` (an ability attached a card to a host): once per copy that lands on an
* enemy, by the Bobby Drake player's own "Freeze!", Ice Blast, Arctic Attack, Chill Out!, Frozen Solid or Ice Wall
* ("you attach": the player resolving the attaching ability). A copy another player's ability attached is not his.
*
* **Pyro (46025)**: Quickstrike is data. His attacks deal indirect damage (Starshark's constant): the attacked player
* divides his ATK, after Frostbite and boost icons, among the characters they control. Nothing in the card reads or
* moves a Frostbite or an ICE card.
*
* **Playing with Fire (46026)**: 3 threat regardless of the number of players, an acceleration icon, 3 boost icons (all
* data). When Defeated: the player who defeated it discards the top 3 cards of their deck and takes 1 indirect damage per
* resource icon on them (a wild icon is one icon; a short deck discards what it has).
*
* **Pyro's Flamethrower (46027)**: "Attach to Pyro" is data (`attachesTo`); with no Pyro in play it gains surge. The
* Forced Interrupt when its host attacks the player: that player discards the top card of their deck and the attack gets
* +1 ATK per resource icon on it (an empty deck discards nothing and adds 0).
*
* **Burn! (46028)**: When Revealed: the revealing player discards the top 2 cards of their deck (3 with a card titled
* Pyro in play) and takes 1 indirect damage per resource icon on them. Boost: the player the activation is against
* discards the top card of their deck and the card gets +1 boost icon per icon on it, for this count.
*/
var ICEMAN_OBLIGATION_NEMESIS = defineAbilities({
	"46024.obligation": coveredByEngineRule(),
	"46024.hot-headed-forced-response": forcedResponse(after.cardAttached(query("upgrade", { name: "Frostbite" }), {
		to: query("enemy"),
		by: "you"
	}), takeDamage(1)),
	"46024.hot-headed-response": alterEgoResponse(YOU_RECOVER, discard(self)),
	"46025.pyro-constant": constant(rule({
		kind: "attacksDealIndirectDamage",
		attacker: { self: true }
	})),
	"46026.when-defeated": whenDefeated(moveCards(topOfDeck(3, defeatingPlayer), "discard", "burned"), dealIndirectDamage(defeatingPlayer, ICONS_DISCARDED("burned"))),
	"46027.pyros-flamethrower-constant": cannotAttach(surge()),
	"46027.pyros-flamethrower-forced-interrupt": forcedInterrupt(when.enemyAttacks("host", { againstYou: true }), moveCards(topOfDeck(1, you), "discard", "flamed"), modifyAttack({ atkBonus: ICONS_DISCARDED("flamed") })),
	"46028.when-revealed": whenRevealed(ifThen(inPlay("Pyro"), moveCards(topOfDeck(3, you), "discard", "burned"), moveCards(topOfDeck(2, you), "discard", "burned")), dealIndirectDamage(you, ICONS_DISCARDED("burned"))),
	"46028.boost": boost(moveCards(topOfDeck(1, you), "discard", "burn"), adjustBoostCount(ICONS_DISCARDED("burn")))
});
// ../cards/src/wave8/iceman/iceman/index.ts
/** Every scripted ability of this group, merged from its modules. Adding a module is an import and a line here. */
var ICEMAN_HERO_ABILITIES = mergeRegistries(ICEMAN_IDENTITY, ICEMAN_EVENTS, ICEMAN_SUPPORT_UPGRADES_ALLIES, ICEMAN_OBLIGATION_NEMESIS);
// ../cards/src/wave8/iceman/aspect-basic.ts
var X_MEN$3 = trait("X-MEN");
var ATTACK_EVENT$1 = query("event", { trait: trait("ATTACK") });
/** "an enemy with an upgrade attached": any player's upgrade (docs/phase7-wave8.md section 3.67). */
var ENEMY_WITH_UPGRADE = query("enemy", hasAttachment(query("upgrade")));
/** The existing script of a card this one reprints, found by its ability id (docs/phase7-wave8.md section 3.81). */
function reprintOf$3(id) {
	const definition = WAVE7_ABILITIES[id];
	if (!definition) throw new Error(`reprint source ${id} is not scripted`);
	return definition;
}
/** The four icons Shadowcat's lasting effect removes, in the printed order. */
var SHADOWCAT_ICONS = [
	"acceleration",
	"amplify",
	"crisis",
	"hazard"
];
/**
* Iceman pack aspect and basic player cards, docs/phase7-wave8.md section 7.2, 3.67, 3.68, 3.70.
*
* Cards (12):
* - 46012 Shark-Girl (ally)
* - 46013 Glob (ally)
* - 46014 Suppressing Fire (upgrade)
* - 46015 Surprise Move (event)
* - 46016 Take That! (event)
* - 46017 Looking for Trouble (event)
* - 46018 Keep Up the Pressure (player_side_scheme)
* - 46019 Shadowcat (ally)
* - 46020 Beak (ally)
* - 46021 Team-Building Exercise (support)
* - 46022 Recuperation (event)
* - 46023 The Power in All of Us (resource)
*
* **Reprints, one script under two ids**: Looking for Trouble 46017 is `gmw` 16043's, Team-Building Exercise 46021 is
* `ant` 12024's, Recuperation 46022 is `scw` 15031's and The Power in All of Us 46023 is 13024's.
*
* **Keep Up the Pressure (46018)**: When Defeated, each player may take an ATTACK event from their deck or discard pile
* (the deck is shuffled either way), then until the end of the phase each ATTACK event deals 1 additional damage
* (`modifyCardEffectsUntil`): every instance of damage an event with the ATTACK trait deals while it lasts, whoever
* plays it (owner ruling Q53; RRG 1.8 "Attack (Player Ability Type)", p. 10, and "Event", p. 19), never an instance
* that is itself additional damage and never damage its own player takes.
*
* **Shark-Girl (46012)**: a constant on herself, live only while an attack of hers against an enemy is in progress, whose
* amount counts the upgrades attached to the enemy that attack is against (`attackedBy()`, read off the attack on the
* stack). An upgrade attached during the attack before its damage is dealt counts.
*
* **Glob (46013)**: the target is part of the Response, so with no enemy that has an upgrade attached he answers
* nothing. "Play only if your identity has the X-Men trait" is card data (`playRestrictions`).
*
* **Suppressing Fire (46014)**: "you" is the hero, so an ally's attack that defeats the minion does not count (as
* Change of Fortune, `ncrawler` 48014). It is an Interrupt to the defeat, so the heal resolves while the minion and the
* upgrade are still in play.
*
* **Surprise Move (46015)**: the target is checked when the card is played, so an upgrade attached by an earlier
* Interrupt to the same attack (Iceman's "Freeze!") counts: the interrupt window offers Surprise Move once "Freeze!"
* has resolved (the engine's `heardAtOpen`). "If this attack defeats that enemy" is read when the attack ends.
*
* **Take That! (46016)** is an "(attack)" ability that only deals damage: the engine makes it one attack by the
* identity (Q48 = A), so its damage is attack damage, guard limits the choice (Q49) and retaliate and "after you
* attack" answer it.
*
* **Shadowcat (46019)**: the chosen side scheme loses each of the four icons until the end of the round, as a lasting
* rule (docs/phase7-wave6.md section 3.38).
*/
var ICEMAN_ASPECT_BASIC = defineAbilities({
	"46012.shark-girl-constant": constant(gets("atk", countOf(query("upgrade", { host: attackedBy() })), { self: true }, { while: attackInProgress({
		attacker: { self: true },
		target: query("enemy")
	}) })),
	"46013.glob-response": response(on.entersPlay("self"), chooseTarget("enemy", ENEMY_WITH_UPGRADE), dealDamage(2, chosen("enemy"))),
	"46014.suppressing-fire-interrupt": heroInterrupt({
		...when.defeated(query("minion", { hostOfSelf: true }), { byYou: true }),
		sourceIs: YOUR_HERO
	}, heal(2, yourIdentity)),
	"46015.surprise-move-interrupt": heroInterrupt(on.attacks(YOUR_HERO, {
		basic: true,
		target: ENEMY_WITH_UPGRADE
	}), modifyStat("atk", 2, yourIdentity, "endOfAttack"), atEndOfAttack(ifThen(eventDealt("defeated"), ready(yourIdentity)))),
	"46016.take-that-action": heroAction({ label: "attack" }, chooseTarget("enemy", ENEMY_WITH_UPGRADE), dealDamage(7, chosen("enemy"))),
	"46017.looking-for-trouble-action": reprintOf$3("16043.looking-for-trouble-action"),
	"46018.when-defeated": whenDefeated(forEachPlayer(eachPlayer, chooseCards("found", zone(["deck", "discard"], thatPlayer, { filter: ATTACK_EVENT$1 }), {
		min: 0,
		max: 1,
		chooser: thatPlayer
	}), moveCards(cards(chosen("found")), "hand"), shuffleDeck(thatPlayer)), modifyCardEffectsUntil(ATTACK_EVENT$1, { damage: 1 }, "endOfPhase")),
	"46019.shadowcat-response": response(after.youPlayThisFromHand(), chooseTarget("scheme", query("sideScheme")), ...SHADOWCAT_ICONS.map((icon) => applyRuleUntil({
		kind: "gainsIcon",
		icon,
		target: { inSlot: "scheme" },
		loses: true
	}, "endOfRound"))),
	"46020.beak-response": response(after.youPlayThisFromHand(), chooseTarget("scheme", query("scheme")), removeThreat(countOf(query("ally", {
		trait: X_MEN$3,
		controller: "you"
	})), chosen("scheme"))),
	"46021.team-building-exercise-action": reprintOf$3("12024.team-building-exercise-action"),
	"46022.recuperation-action": reprintOf$3("15031.recuperation-action"),
	"46023.the-power-in-all-of-us-constant": reprintOf$3("13024.the-power-in-all-of-us-constant")
});
// ../cards/src/wave8/iceman/sauron.ts
/** Three cards at most are discarded and a card prints at most two icons of a type, so six is the most a type can reach. */
var MOST_ICONS = 6;
/**
* "For each [icon] discarded this way, <effect>": the effect once per icon of that type on the cards bound as `slot`
* (a wild icon is only wild, RRG p. 48). The DSL has no counted repeat, so it is one guarded copy per possible icon.
*/
var perIcon = (slot, icon, effect) => Array.from({ length: MOST_ICONS }, (_, i) => ifThen(valueAtLeast(totalPrintedResources(chosen(slot), [icon]), i + 1), effect()));
/**
* Modular encounter set `sauron` (Iceman pack, docs/phase7-wave8.md section 7.2, 3.70).
*
* **Sauron (46029)**: When Revealed searches the encounter deck and discard pile for Life Drain, reveals it and shuffles.
* Boost: heals 3 from the activating enemy and gives it a tough status card (healed first, so a tough card is kept
* even when there was nothing to heal).
*
* **Sauron Lives! (46030)**: 3 threat regardless of players, a crisis icon, 3 boost icons (data). When Defeated: the
* player who defeated it searches the encounter deck and discard pile for Sauron and deals him to themself facedown.
* Only those two zones are searched, so a Sauron already in play (or in the victory display) finds nothing.
*
* **Life Drain (46031)**: the host (the minion with the highest printed hit points) is data. Its first ref resolves
* when it is revealed: the host activates against the revealer (an attack in hero form, a scheme in alter-ego form);
* if no minion activated, the card gains surge. With no minion in play the card is discarded unattached and still
* gains surge. Forced Interrupt: when the host attacks you, you take 2 damage and it gets a tough status card.
*
* **The Eye of Sauron (46032)**: discard the top 2 cards of your deck (3 with Sauron in play), then per resource icon
* discarded, in the printed order: [energy] threat on the main scheme, [mental] discard from hand, [physical] damage
* to your identity, [wild] exhaust a character you control. Each icon is its own instruction.
*
* Cards (4):
* - 46029 Sauron (minion)
* - 46030 Sauron Lives! (side_scheme)
* - 46031 Life Drain (attachment)
* - 46032 The Eye of Sauron (treachery)
*/
var SAURON = defineAbilities({
	"46029.when-revealed": whenRevealed(...searchAndReveal("Life Drain")),
	"46029.boost": boost(heal(3, activatingEnemy), giveTough(activatingEnemy)),
	"46030.when-defeated": whenDefeated(selectCards("found", oneCopyOf(encounterCards(["deck", "discard"], { name: "Sauron" }))), dealAsEncounterCard(chosen("found"), defeatingPlayer), shuffleEncounterDeck()),
	"46031.life-drain-constant": whenRevealed(enemyActivates(host, {
		against: you,
		bind: "drained"
	}), ifThen(not(varAtLeast("drained.made")), surge())),
	"46031.life-drain-forced-interrupt": forcedInterrupt(when.enemyAttacks("host", { againstYou: true }), dealDamage(2, yourIdentity), giveTough(host)),
	"46032.when-revealed": whenRevealed(ifThen(inPlay("Sauron"), moveCards(topOfDeck(3, you), "discard", "eye"), moveCards(topOfDeck(2, you), "discard", "eye")), ...perIcon("eye", "energy", () => placeThreat(1, theMainScheme)), ...perIcon("eye", "mental", () => discardFromHand(1)), ...perIcon("eye", "physical", () => dealDamage(1, yourIdentity)), ...perIcon("eye", "wild", () => [chooseTarget("tired", query("character", { controller: "you" }), { chooser: firstPlayer }), exhaust(chosen("tired"))]))
});
// ../cards/src/wave8/iceman/pack.ts
/**
* The `iceman` product as a built-in pack: its cards and every script they need.
*
* The Iceman hero pack (with the Sauron modular set), scripted from per-group modules. See docs/phase7-wave8.md.
*/
var ICEMAN_BUILTIN_PACK = defineBuiltinPack({
	manifest: {
		id: "iceman",
		kind: "hero",
		name: ICEMAN_PACK.name,
		product: ICEMAN_PACK
	},
	cards: ICEMAN_CARDS,
	encounterSets: ICEMAN_ENCOUNTER_SETS,
	scenarios: ICEMAN_SCENARIOS,
	decks: ICEMAN_STARTER_DECKS,
	abilities: mergeRegistries(ICEMAN_HERO_ABILITIES, ICEMAN_ASPECT_BASIC, SAURON)
});
// ../cards/src/wave8/jubilee/jubilee/identity.ts
/**
* Jubilee / Jubilation Lee (47001a/b): docs/phase7-wave8.md section 7.3, 3.66, 3.70.
*
* Cards (1):
* - 47001a Jubilee (hero_identity)
*
* "Like, totally!" (47001a), Resource: exhaust Jubilee, generate a [wild] resource. The hero face's text only works
* while the identity is in hero form; exhausting her means she cannot also thwart, attack or defend with that exhaust,
* and in alter-ego form the ability is not there to use (so it cannot pay Grounded's cost).
*
* Mall Rat (47001b), Action, limit once per phase: search your deck for the Shopping Spree player side scheme and put it
* into play. Not a play, so it costs nothing. Deck only (a copy in hand or in the discard pile is not found). A search
* always ends in a shuffle (RRG "Search", p. 39), also when nothing is found, and the use is spent either way.
*/
var JUBILEE_IDENTITY = defineAbilities({
	"47001a.like-totally": resource({ wild: 1 }, { cost: exhaustThis }),
	"47001b.mall-rat": alterEgoAction({ limit: oncePerPhase }, chooseCards("found", zone("deck", you, { filter: { name: "Shopping Spree" } }), {
		min: 0,
		max: 1
	}), putIntoPlay(chosen("found"), you), shuffleDeck())
});
// ../cards/src/wave8/jubilee/jubilee/events.ts
/**
* Jubilee signature events (docs/phase7-wave8.md section 7.3, 3.62, 3.69; Q33 = B, Q34 = A). All four titles read the
* resource types that paid for them, so each ability is marked with exactly what it reads (`readsPaidTypes`): the
* engine then asks the paying player to declare what each wild was used as, and asks nothing when every declaration
* would read the same. A cost reduced to 0 pays nothing, so no type was used (the count is 0).
*
* Cards (8):
* - 47006 Blinding Flash (event)
* - 47007a Firecracker (event)
* - 47007b Firecracker (event)
* - 47007c Firecracker (event)
* - 47008a Flash of Light (event)
* - 47008b Flash of Light (event)
* - 47008c Flash of Light (event)
* - 47009 Grand Finale (event)
*
* The a/b/c versions of Firecracker and Flash of Light differ only in resource icon and collector line (section 3.69),
* so each title is one definition object registered under its three ability ids (`versions`).
*
* Blinding Flash (cost 3), Hero Action: choose X enemies, X the number of different types that paid (reads the count).
* Exactly X enemies, or every enemy when there are fewer (the engine asks for the largest legal set); with X = 0 nothing
* is chosen. Each chosen enemy is stunned, then confused. Not an attack: guard does not restrict the choice.
*
* Firecracker (cost 2), Hero Action (attack): 4 damage to an enemy as an attack; stun that enemy if 2 different types
* paid (reads at least 2). The stun is given to the enemy chosen, even when the attack defeated it (nothing is left to
* receive it then).
*
* Flash of Light (cost 2), Hero Action (thwart): remove 3 threat from a scheme as a thwart; if 2 different types paid
* (reads at least 2), confuse an enemy (any enemy, not only one she could attack).
*
* Grand Finale (cost 3), Hero Action (attack): one attack of 2 damage to an enemy; then, for each different type that
* paid (reads the count, at most the cost under Q34 = A, so 3 at its printed cost and 4 only with a cost of 4), choose
* an enemy and deal it 2 damage. RRG "Attack (Player Ability Type)" (p. 10, as transcribed in the rules reference):
* an ability labeled attack is a single attack even with several instances of damage; each "for each ... choose" is its
* own instance, and the same enemy may be chosen again. The instances are chosen among the enemies she may attack at
* that moment (RRG "For Each", p. 20: defeating a guard minion with one instance makes the villain a valid target for
* the next). The first instance is the `attack` effect (guard, the "when you attack" window); the rest are further
* damage of that attack, written as `dealDamage`: the engine makes a `dealDamage` to an enemy that follows an "(attack)"
* ability's `attack` that attack's (section 4.1 Q46 and Q47), so every instance is attack damage, each enemy dealt any
* is attacked once (one retaliate each, after the last instance) and "after you attack" answers the whole ability.
*/
var versions = (ids, slug, definition) => Object.fromEntries(ids.map((id) => [`${id}.${slug}`, definition]));
var BLINDING_FLASH = heroAction({ readsPaidTypes: { count: true } }, chooseTarget("victims", query("enemy"), { count: paidTypeCount() }), stun(chosen("victims")), confuse(chosen("victims")));
var TWO_TYPES = valueAtLeast(paidTypeCount(), 2);
var FIRECRACKER = heroAction({
	label: "attack",
	readsPaidTypes: { atLeast: 2 }
}, anAttackableEnemy("enemy"), attack(4, chosen("enemy")), ifThen(TWO_TYPES, stun(chosen("enemy"))));
var FLASH_OF_LIGHT = heroAction({
	label: "thwart",
	readsPaidTypes: { atLeast: 2 }
}, aScheme("scheme"), thwart(3, chosen("scheme")), ifThen(TWO_TYPES, [anEnemy("confused"), confuse(chosen("confused"))]));
/** Instance k (1 to 4) of Grand Finale's "for each different resource type": it exists while at least k types paid. */
var finaleInstance = (k) => ifThen(valueAtLeast(paidTypeCount(), k), [anAttackableEnemy(`more${k}`), dealDamage(2, chosen(`more${k}`))]);
var GRAND_FINALE = heroAction({
	label: "attack",
	readsPaidTypes: { count: true }
}, anAttackableEnemy("first"), attack(2, chosen("first")), finaleInstance(1), finaleInstance(2), finaleInstance(3), finaleInstance(4));
var JUBILEE_EVENTS = defineAbilities({
	"47006.blinding-flash-action": BLINDING_FLASH,
	...versions([
		"47007a",
		"47007b",
		"47007c"
	], "firecracker-action", FIRECRACKER),
	...versions([
		"47008a",
		"47008b",
		"47008c"
	], "flash-of-light-action", FLASH_OF_LIGHT),
	"47009.grand-finale-action": GRAND_FINALE
});
// ../cards/src/wave8/jubilee/jubilee/support-upgrades-allies.ts
/**
* Jubilee signature supports, upgrades, allies and resources (docs/phase7-wave8.md section 7.3, 3.62, 3.66, 3.68, 3.69;
* Q33 = B, Q34 = A, Q36 = A).
*
* Cards (7):
* - 47002 Wolverine (ally)
* - 47003 Shopping Spree (player_side_scheme)
* - 47004 Jubilee's Coat (upgrade)
* - 47005 Jubilee's Sunglasses (upgrade)
* - 47010a Plasmoid Energy (resource)
* - 47010b Plasmoid Energy (resource)
* - 47010c Plasmoid Energy (resource)
*
* Wolverine (ally, cost 4): his attacks (any attack he makes) gain piercing; Response, after you change to alter-ego
* form, heal 3 damage from him. The unique rule beside the Wolverine hero or another Wolverine ally is the engine's
* (section 3.68), not a ref.
*
* Shopping Spree (player side scheme, cost 0, starting threat 2): threat cannot be removed from it by heroes or allies
* (`threatCannotBeRemoved` excepting an identity in alter-ego form, so only a hero-form identity or an ally is barred,
* and a removal no character performs gets through: Q36 = A). Alter-Ego Action, any player may trigger it: exhaust your
* identity, remove 1 threat from it; the player who used it removes it, so they are the one who defeated it. When
* Defeated: that player searches their own deck and discard pile for an ITEM card and puts it into play under their
* control (one shuffle; an upgrade without an "attach to" line goes onto its controller's identity).
*
* Jubilee's Coat and Jubilee's Sunglasses (upgrades, cost 2, no "attach to" line, so on their controller's identity):
* +1 THW / +1 ATK for the hero face. The Hero Response reads the resource types that paid for an event of the printed
* trait the player just played. `readsPaymentTypesOf` (the constant) makes that payment one whose wilds the player
* declares (Q33 = B), and only while this upgrade is ready and its hero is in hero form, which is when its Response
* could be used: an exhausted upgrade or an alter-ego form makes the payment read nothing, so no prompt. The Response
* is not offered when no type paid (a cost of 0: `paidTypeCount` of the event is 0). Any THWART / ATTACK event of
* the controller counts, not only Jubilee's own (the text says no more). Labeled (thwart) / (attack): the removal is a
* thwart made by her identity (barred from Shopping Spree), the damage an attack made by her identity (guard applies).
*
* Plasmoid Energy 47010a/b/c are resource cards with no text and no ability refs: nothing is registered for them (the
* emitted data lists none); what they pay as is their printed icons.
*/
var THWART = trait("THWART");
var ATTACK$2 = trait("ATTACK");
var ITEM = trait("ITEM");
/** This upgrade is ready and its player is in hero form: the Response could be used. */
var COULD_RESPOND = allOf(isHero(), refMatches(self, { exhausted: false }));
var AT_LEAST_ONE_TYPE = valueAtLeast(paidTypeCount(eventTarget), 1);
var JUBILEE_SUPPORT_UPGRADES_ALLIES = defineAbilities({
	"47002.wolverine-constant": constant(attacksGainKeywords(["piercing"], { attacker: { self: true } })),
	"47002.wolverine-response": response({
		...on.youChangeIdentityForm(),
		eventIs: {
			change: "identity",
			to: "alterEgo"
		}
	}, heal(3, self)),
	"47003.shopping-spree-constant": constant(onlyCharacterRemovesThreat({ self: true }, query("alterEgo"))),
	"47003.shopping-spree-action": alterEgoAction({
		cost: exhaustYourHero,
		triggerableBy: eachPlayer
	}, removeThreat(1, self)),
	"47003.when-defeated": whenDefeated(chooseCards("found", zone(["deck", "discard"], defeatingPlayer, { filter: query(["upgrade", "support"], { trait: ITEM }) }), {
		min: 0,
		max: 1,
		chooser: defeatingPlayer
	}), putIntoPlay(chosen("found"), defeatingPlayer), shuffleDeck(defeatingPlayer)),
	"47004.jubilees-coat-constant": constant(gets("thw", 1, YOUR_IDENTITY, { while: isHero() }), readsPaymentTypesOf(query("event", { trait: THWART }), { while: COULD_RESPOND })),
	"47004.jubilees-coat-response": heroResponse(on.youPlayedCard(query("event", { trait: THWART })), {
		label: "thwart",
		cost: exhaustThis,
		while: AT_LEAST_ONE_TYPE
	}, aScheme("scheme"), thwart(paidTypeCount(eventTarget), chosen("scheme"))),
	"47005.jubilees-sunglasses-constant": constant(gets("atk", 1, YOUR_IDENTITY, { while: isHero() }), readsPaymentTypesOf(query("event", { trait: ATTACK$2 }), { while: COULD_RESPOND })),
	"47005.jubilees-sunglasses-response": heroResponse(on.youPlayedCard(query("event", { trait: ATTACK$2 })), {
		label: "attack",
		cost: exhaustThis,
		while: AT_LEAST_ONE_TYPE
	}, anAttackableEnemy("enemy"), attack(paidTypeCount(eventTarget), chosen("enemy")))
});
// ../cards/src/wave8/jubilee/jubilee/obligation-nemesis.ts
/** "If you cannot, this card gains surge" (Beguiled and Manipulated Mind's shape): whether `attachesTo` found a host. */
var isAttached = (of) => ({
	kind: "isAttached",
	of
});
var LOST_CHILD = "\"Lost\" Child";
var REGRESSED = trait("REGRESSED");
var AERIAL$8 = trait("AERIAL");
/**
* "The Jubilation Lee player": the player whose nemesis minion this card is. Encounter cards have no owner
* (`ownerOf(self)` names nobody), so the player is found by the nemesis relation (Nightcrawler's shape). Nanny may attack
* any player, but the nemesis set sits in the Jubilee player's set-aside area.
*/
var JUBILEE_PLAYER = playersWhere(refMatches(self, query("minion", { nemesisMinionOf: thatPlayer }), { anywhere: true }));
/**
* Jubilee's obligation and nemesis set (docs/phase7-wave8.md section 7.3, 3.63, 3.70; Q37).
*
* Cards (5):
* - 47023 Grounded (obligation)
* - 47024 Nanny (minion)
* - 47025 Naughty Children (side_scheme)
* - 47026 Battle Suit (attachment)
* - 47027 "Lost" Child (attachment)
*
* **Grounded (47023)**: "Give to the Jubilation Lee player" is engine data (`obligationCardId`). When Revealed: a forced
* change to alter-ego form (nothing in alter-ego form already; it does not use the once-per-round change). Response:
* after you play a Jubilee event (an event of her identity-specific set), remove this card from the game (an optional
* Response, "you" being the player whose play area holds it). The constant line is `RuleSpec formChangeCost` (section
* 3.63): 2 resources of the same type, a wild standing for any, to change to hero form on her own turn. The change-form
* option carries the payment and is refused unpaid; a change to alter-ego form, a change outside her turn and a change an
* encounter card forces are free (Q37 = A). It is hers alone to pay, from her hand: X-Gene generates only for an
* identity-specific event, and "Like, totally!" is on her hero face.
*
* **Nanny (47024)**: Toughness is data. Forced Response: after she attacks you, if you control an ally, search the
* encounter deck, discard pile and set-aside areas for 1 copy of "Lost" Child, shuffle the encounter deck (the search is
* over) and reveal it (the attacked player reveals it, so it engages and attaches for them). The nemesis set is in the
* Jubilee player's set-aside area, which is searched whoever Nanny attacked.
*
* **Naughty Children (47025)**: 2 threat (flat) and the crisis icon are data. When Revealed: 1 threat per different
* resource type among the cards in the revealing player's hand (a wild is its own type, section 3.70).
*
* **Battle Suit (47026)**: the superlative host (fewest remaining hit points) and +1 ATK are data. The attached minion
* gets +3 hit points and gains AERIAL. "Otherwise, this card gains surge" is `47026.when-revealed`: with no minion to attach to the card gains surge.
*
* **"Lost" Child (47027)**: the superlative host (highest printed cost without a "Lost" Child) and -1 SCH are data. The
* constant treats the attached ally as a REGRESSED minion with a blank text box, SCH from its printed THW and no
* consequential damage. When Revealed: the attached ally engages its controller; otherwise the card gains surge.
*/
var JUBILEE_OBLIGATION_NEMESIS = defineAbilities({
	"47023.obligation": constant(formChangeCost(you, spendSameType(2), {
		to: "hero",
		during: "ownTurn"
	})),
	"47023.when-revealed": whenRevealed(changeForm(you, "alterEgo")),
	"47023.grounded-response": response(after.youPlayedCard(query("event", ofIdentitySetTitled("Jubilee"))), moveCards(cards(self), "removedFromGame")),
	"47024.nanny-forced-response": forcedResponse(after.enemyAttacks("self", { againstYou: true }), ifThen(exists(query("ally", { controller: "you" })), [
		selectCards("lostChild", atMost(1, anyOfCards(encounterCards(["deck", "discard"], query("attachment", { name: LOST_CHILD })), setAside(JUBILEE_PLAYER, query("attachment", { name: LOST_CHILD })), encounterSetAside(query("attachment", { name: LOST_CHILD }))))),
		shuffleEncounterDeck(),
		revealCard(chosen("lostChild"), you)
	])),
	"47025.when-revealed": whenRevealed(selectCards("hand", zone("hand", you)), placeThreat(resourceTypesOf(chosen("hand")), self)),
	"47026.battle-suit-constant": constant(gets("hp", 3, query("minion", { hostOfSelf: true })), gainsTrait(AERIAL$8, query("minion", { hostOfSelf: true }))),
	"47026.when-revealed": whenRevealed(ifThen(isAttached(self), [], surge())),
	"47027.lost-child-constant": constant(treatAttachedAllyAsMinion([REGRESSED])),
	"47027.when-revealed": whenRevealed(ifThen(isAttached(self), engage(host, controllerOf(host)), surge()))
});
// ../cards/src/wave8/jubilee/jubilee/index.ts
/** Every scripted ability of this group, merged from its modules. Adding a module is an import and a line here. */
var JUBILEE_HERO_ABILITIES = mergeRegistries(JUBILEE_IDENTITY, JUBILEE_EVENTS, JUBILEE_SUPPORT_UPGRADES_ALLIES, JUBILEE_OBLIGATION_NEMESIS);
// ../cards/src/wave8/jubilee/aspect-basic.ts
var X_FORCE$2 = trait("X-FORCE");
var X_MEN$2 = trait("X-MEN");
/** The existing script of a card this one reprints, found by its ability id (docs/phase7-wave8.md §3.70). */
function reprintOf$2(id) {
	const definition = WAVE7_ABILITIES[id];
	if (!definition) throw new Error(`reprint source ${id} is not scripted`);
	return definition;
}
/** "Exhaust an [X-FORCE] character and an [X-MEN] character →" (Alliance): one card per slot, never one for both (Q40 = A). */
var XFORCE_AND_XMEN$1 = exhaustEachCost({
	xforce: query(["identity", "ally"], { trait: X_FORCE$2 }),
	xmen: query(["identity", "ally"], { trait: X_MEN$2 })
});
/** "A basic attack or thwart" (Cell Phone). */
var ATTACK_OR_THWART = ["attack", "thwart"];
/** Instance k (1 to 4) of Three Steps Ahead's "for each different resource type": it exists while at least k types paid. */
var stepInstance = (k) => ifThen(valueAtLeast(paidTypeCount(), k), [aScheme(`scheme${k}`), removeThreat(2, chosen(`scheme${k}`))]);
/**
* Jubilee pack aspect and basic player cards, docs/phase7-wave8.md §7.3, §3.62, §3.64, §3.67, §3.70; Q33 = B, Q34 = A,
* Q38 = A, Q40 = A, Q48.
*
* Cards (14):
* - 47011 Chamber (ally)
* - 47012 Husk (ally)
* - 47013 Disguise (upgrade)
* - 47014 Waylay (event)
* - 47015 Three Steps Ahead (event)
* - 47016 Generation X (player_side_scheme)
* - 47017 The Power of Justice (resource)
* - 47018 Synch (ally)
* - 47019 Cell Phone (upgrade)
* - 47020 X-Gene (upgrade)
* - 47021 Multitalented (event)
* - 47022 Unlikely Duo (event)
* - 47028 Mutant Mayhem (event)
* - 47029 Serve and Protect (event)
*
* **Reprints, one script under two ids**: The Power of Justice 47017 is Core 01062's, X-Gene 47020 is `rogue` 38019's
* (raw `duplicate_of_code`).
*
* **Data ids.** Husk 47012 lists `husk-interrupt` alone, and Multitalented 47021 lists `multitalented-constant` alone
* (it holds the whole Hero Action: the header line and its three bullets). Both are registered.
*
* **Chamber (47011)**: 1 less consequential damage after he attacks a confused enemy. The enemy is read live while it
* is in play and as it was when the attack was made once the attack has defeated it (Q38 = A, FFG ruling February 8,
* 2026 (1): the engine's last known information for an attack's target), so a defeating attack keeps the reduction.
*
* **Husk (47012)**: a resource cost of a chosen size, 1 to 3. More may be generated and is overpaid (owner decision,
* 2026-10-08, section 4.1 row 78; RRG p. 13), so each named type is read from the resources paid (Q34 = A), a wild as
* its player declared it (Q33 = B); when which three were paid changes a line, she says which (row 79). [energy] adds
* 1 to the power, [mental] heals 1 from her, [physical] readies her after the use: when the thwart or attack ends,
* which is before its consequential damage is dealt (pinned by the test "the order, as built").
*
* **Waylay (47014)** is an (attack)-labeled ability that only deals damage. Q48 = A makes it an attack: the engine
* resolves it as one attack by the identity (attack damage, retaliate, "after you attack"). Written the natural way,
* the target chosen among the enemies the identity may attack (guard).
* The 7 damage is read from the thwarted scheme: the thwart left it with no threat (a thwart's own event carries no
* `lastThreatRemoved`, which only the removal records).
*
* **Three Steps Ahead (47015)** is one (thwart)-labeled ability: every removal is an instance of the one thwart
* (RRG 1.8 "Thwart", p. 44), the same scheme may be chosen again.
*
* **Multitalented (47021)** is (attack)/(thwart) in one ability and resolves in the printed order: damage, threat,
* heal. Like Waylay its damage line is damage only, and is the ability's one attack (Q48). Whatever was paid it is an
* attack and a thwart by Jubilee (FFG ruling June 26, 2025; RRG 1.8 p. 26; contributor's rules call 2026-10-15
* (bluefireF5ran)): with no [physical] paid it is an attack on nobody (nothing retaliates; "after you attack" answers).
*
* **Unlikely Duo (47022)**: confuse an enemy, then attack a confused enemy (possibly another) for 4.
*
* **Serve and Protect (47029)**: any placement on the main scheme is prevented; the two characters that paid are given
* a tough status card each.
*
* **Cell Phone (47019)**, docs/phase7-wave8.md §3.64: choosing the player is part of the cost, so the Action is offered
* only while some player has a ready character with a legal basic attack or thwart (RRG 1.8 "Cost", p. 13), and only
* such a player can be chosen, the controller included. That player picks the character, the power and its target and
* makes the ordinary basic power (`basicPowerBy`) at +1 THW and +1 ATK for that use. The charge counters, and the
* discard when the last is spent, are the uses keyword's (card data).
*
* **Generation X (47016)** constant: each X-MEN character gets +1 THW while it is making a basic thwart against this
* scheme (`thwartInProgress`, §3.70): only the character thwarting, only against Generation X, only a basic thwart
* (an event's or ability's thwart is not a character's basic power; a basic thwart made with ATK gains nothing from a
* THW bonus).
*
* **Mutant Mayhem (47028)**, Alliance, Hero Action: the cost returns one X-FORCE ally and one X-MEN ally to their
* owners' hands (two picks, one card cannot be both; as an alliance card's cost any player's allies can pay, RRG 1.8
* "Alliance", p. 6); then each owner plays their ally from hand, ignoring its resource cost. With either ally missing
* the cost cannot be paid and the card cannot be played.
*/
var JUBILEE_ASPECT_BASIC = defineAbilities({
	"47011.chamber-constant": constant(rule(takesConsequentialDamage({ self: true }, -1, {
		from: "attack",
		if: refMatches(attackTarget(), query("enemy", { hasStatus: "confused" }), { anywhere: true })
	}))),
	"47012.husk-interrupt": interrupt(on.basicPowerUsing("self"), {
		cost: spendChosen(3),
		readsPaidTypes: { types: [
			"energy",
			"mental",
			"physical"
		] }
	}, ifThen(paidType("energy"), modifyBasicPower(1)), ifThen(paidType("mental"), heal(1, self)), ifThen(paidType("physical"), atEndOfActivation(ready(self)))),
	"47013.disguise-action": action({
		label: "thwart",
		cost: [exhaustThis, exhaustYourHero]
	}, aScheme("scheme"), thwart(2, chosen("scheme"))),
	"47014.waylay-response": heroResponse(on.thwarts(YOUR_HERO), { label: "attack" }, anAttackableEnemy("enemy"), dealDamage(ifElse(valueEquals(threatOn(eventTarget), 0), 7, 4), chosen("enemy"))),
	"47015.three-steps-ahead-action": heroAction({
		label: "thwart",
		readsPaidTypes: { count: true }
	}, stepInstance(1), stepInstance(2), stepInstance(3), stepInstance(4)),
	"47016.generation-x-constant": constant(gets("thw", 1, query(["hero", "ally"], { trait: X_MEN$2 }), { while: thwartInProgress({
		thwarter: theAffectedCard,
		scheme: { self: true },
		basic: true
	}) })),
	"47016.when-defeated": whenDefeated(forEachPlayer(eachPlayer, chooseCards("found", zone(["deck", "discard"], thatPlayer, { filter: query("event", { identitySetOf: thatPlayer }) }), {
		min: 0,
		max: 1,
		chooser: thatPlayer
	}), moveCards(cards(chosen("found")), "hand"), shuffleDeck(thatPlayer))),
	"47017.the-power-of-justice-constant": reprintOf$2("01062.the-power-of-justice-constant"),
	"47018.synch-interrupt": interrupt(on.basicPowerUsing(YOUR_IDENTITY), { cost: exhaustThis }, modifyBasicPower(1)),
	"47019.cell-phone-action": action({
		cost: [exhaustThis, removeCounter("charge", 1)],
		while: canUseBasicPower(ATTACK_OR_THWART, eachPlayer)
	}, choosePlayer("player", you, { among: playersWhere(canUseBasicPower(ATTACK_OR_THWART, thatPlayer)) }), basicPowerBy(chosenPlayer("player"), ATTACK_OR_THWART, { bonus: {
		thw: 1,
		atk: 1
	} })),
	"47020.x-gene-resource": reprintOf$2("38019.x-gene-resource"),
	"47021.multitalented-constant": heroAction({
		label: ["attack", "thwart"],
		readsPaidTypes: { types: [
			"physical",
			"mental",
			"energy"
		] }
	}, ifThen(paidType("physical"), [anAttackableEnemy("enemy"), dealDamage(2, chosen("enemy"))]), ifThen(paidType("mental"), [aScheme("scheme"), removeThreat(2, chosen("scheme"))]), ifThen(paidType("energy"), heal(2, yourIdentity))),
	"47022.unlikely-duo-action": heroAction({ label: "attack" }, anEnemy("confused"), confuse(chosen("confused")), chooseTarget("target", query("enemy", {
		attackableBy: yourIdentity,
		hasStatus: "confused"
	})), attack(4, chosen("target"))),
	"47029.serve-and-protect-interrupt": heroInterrupt(when.threatPlaced(query("mainScheme")), { cost: XFORCE_AND_XMEN$1 }, preventThreat(), giveTough(chosen("xforce")), giveTough(chosen("xmen"))),
	"47028.mutant-mayhem-action": heroAction({ cost: returnEachToHandCost({
		xforce: query("ally", { trait: X_FORCE$2 }),
		xmen: query("ally", { trait: X_MEN$2 })
	}) }, playFromHandIgnoringCost(ownerOf(chosen("xforce")), { card: chosen("xforce") }), playFromHandIgnoringCost(ownerOf(chosen("xmen")), { card: chosen("xmen") }))
});
// ../cards/src/wave8/jubilee/arcade.ts
var TRAP$1 = trait("TRAP!");
var A_TRAP_SCHEME = query("sideScheme", { trait: TRAP$1 });
/** The player who defeated the scheme, or under Elaborate Trap the player who revealed it. */
var defeater = identityOf(defeatingPlayer);
/** "Discard cards from the top of the encounter deck until a TRAP! side scheme is discarded and reveal it." */
var discardUntilTrapAndReveal = () => [discardEncounterUntil(A_TRAP_SCHEME, "found"), revealCard(chosen("found"))];
/**
* Modular encounter set `arcade` (Jubilee pack, docs/phase7-wave8.md §7.3, §3.70, §8.4). Waits on no engine work: every
* card is existing vocabulary, no "exists (verify)" row falls to this module.
*
* Hinder 1 per hero and each side scheme's threat are data. "Already stunned" and "already confused" are read before
* the status is given, the convention of every earlier card of this shape. Arcade's Funhouse's discard is of an ally or
* a non-permanent upgrade the defeating player controls (RRG p. 32: a permanent card is not discarded by an effect
* that does not name it). Under Elaborate Trap "the player who defeated this side scheme" is the player who revealed it.
*
* Cards (5):
* - 47030 Arcade (minion)
* - 47031 Welcome to Murderworld (side_scheme)
* - 47032 Arcade's Funhouse (side_scheme)
* - 47033 Hall of Mirrors (side_scheme)
* - 47034 Elaborate Trap (treachery)
*/
var ARCADE = defineAbilities({
	"47030.arcade-constant": constant(rule({
		kind: "cannotTakeDamage",
		target: query("minion", { self: true }),
		while: exists(A_TRAP_SCHEME)
	})),
	"47030.when-revealed": whenRevealed(...discardUntilTrapAndReveal()),
	"47031.when-defeated": whenDefeated(takeDamage(2, defeatingPlayer)),
	"47032.when-defeated": whenDefeated(ifThen(hasStatus(defeater, "stunned"), [chooseTarget("pick", {
		anyOf: [query("ally"), query("upgrade", { withoutKeyword: "permanent" })],
		controlledBy: defeatingPlayer
	}, { chooser: defeatingPlayer }), discard(chosen("pick"))], stun(defeater))),
	"47033.when-defeated": whenDefeated(ifThen(hasStatus(defeater, "confused"), placeThreat(2, theMainScheme), confuse(defeater))),
	"47034.when-revealed": whenRevealed(resolveWhenDefeatedOf(each(A_TRAP_SCHEME), { bind: "resolved" }), ifThen(not(varAtLeast("resolved.count")), discardUntilTrapAndReveal()))
});
// ../cards/src/wave8/jubilee/pack.ts
/**
* The `jubilee` product as a built-in pack: its cards and every script they need.
*
* The Jubilee hero pack (with the Arcade modular set), scripted from per-group modules. See docs/phase7-wave8.md.
*/
var JUBILEE_BUILTIN_PACK = defineBuiltinPack({
	manifest: {
		id: "jubilee",
		kind: "hero",
		name: JUBILEE_PACK.name,
		product: JUBILEE_PACK
	},
	cards: JUBILEE_CARDS,
	encounterSets: JUBILEE_ENCOUNTER_SETS,
	scenarios: JUBILEE_SCENARIOS,
	decks: JUBILEE_STARTER_DECKS,
	abilities: mergeRegistries(JUBILEE_HERO_ABILITIES, JUBILEE_ASPECT_BASIC, ARCADE)
});
// ../cards/src/wave8/magneto/magneto/identity.ts
var MAGNETIC$1 = trait("MAGNETIC");
/**
* Raised unconditionally by "Magnetic Pull" once its action is used: Old Grievances (49027, "Forced Response: After
* you use your 'Magnetic Pull' ability") answers it. Carries the slot `pulled`, every card the Pull discarded, read by
* answering abilities as `moment.pulled.count`, `moment.pulled.mental` and so on (docs/phase7-wave8.md section 3.71).
*/
var MAGNETIC_PULL_USED_MOMENT = "magneticPullUsed";
/**
* Raised only when the Pull resolved (a MAGNETIC card was found, Q41 = A): Magneto's Armor (49004) and Magneto's Cape
* (49005) ("After you resolve your 'Magnetic Pull' ability") answer it. Carries the same slot `pulled`.
*/
var MAGNETIC_PULL_MOMENT = "magneticPull";
/**
* Magneto / Erik Lehnsherr (49001a/b): docs/phase7-wave8.md section 7.5, 3.71; section 4.1 Q41 and Q42.
*
* **Magnetic Pull (49001a)**, an Action of the hero face, limit once per round (the limit persists across a flip).
* `discardDeckUntil` discards until a MAGNETIC card is discarded and binds every discarded card as `pulled` (the match
* included, so the found card counts as discarded for the Armor and Old Grievances: Q42 = A), the match as `found`.
* Its Then adds the found card to hand. Two moments follow: "used" is raised whatever happened (the discards stand and
* the round's use is spent, Q41 = A), "resolved" only when the Then went through, i.e. when a MAGNETIC card was found.
* With no MAGNETIC card in the deck: nothing added to hand, only the "used" moment.
*
* **Survivor (49001b)**, Response: after he changes to this form, shuffle the top 3 cards of the discard pile into the
* deck (fewer cards: all of them).
*
* Cards (1):
* - 49001a Magneto (hero_identity)
*/
var MAGNETO_IDENTITY = defineAbilities({
	"49001a.magnetic-pull": action({ limit: oncePerRound }, discardDeckUntil({ trait: MAGNETIC$1 }, "found", { bindAll: "pulled" }), andThen(moveCards(cards(chosen("found")), "hand")), raiseMoment(MAGNETIC_PULL_USED_MOMENT, you, ["pulled"]), andThen(raiseMoment(MAGNETIC_PULL_MOMENT, you, ["pulled"]))),
	"49001b.survivor": response(on.youChangeForm(), moveCards(zone("discard", you, { top: 3 }), "deckShuffle"))
});
// ../cards/src/wave8/magneto/magneto/events.ts
/**
* Magneto signature events (docs/phase7-wave8.md section 7.5, 3.76, 3.77, 3.81).
*
* **Metal Shards (49009)**: a Hero Action (attack): 7 damage to an enemy the hero may attack (guard applies); if that
* attack defeated it (`attack`'s `bind` reports `<bind>.defeated`), Magneto gains a tough status card.
*
* **Magnetic Missile (49010)**, as errata (RRG 1.8 p. 69, current text "Discard a minion with Wrapped in Metal
* attached. Then, deal 5 damage to an enemy and stun it."): the discard is the first effect, not a cost, and the damage
* waits on it (`andThen`). The minion is discarded, not defeated (`discard`); any player's wrapped minion will do. With
* no wrapped minion in play there is nothing to choose and the event cannot be played. It carries no label, so the 5
* damage is not an attack: guard does not stop it and retaliate does not answer.
*
* **Electromagnetic Blast (49008)**: a Hero Action (thwart): 3 threat off a scheme. "If this removes the last threat
* from that scheme" is read as the scheme having no threat left after the thwart, whether it removed 3 or fewer
* (section 3.77). Then the player may discard "an attachment with the text 'Hero Action' or 'Hero Response'": an
* encounter attachment (a player upgrade on an enemy is not one) that prints one of those two labels, read from the
* card's printed abilities (`printsAbility`), so a blanked attachment is still a choice and "Hero Interrupt", a plain
* "Action" and a Forced Response are not. It is a discard, not a defeat.
*
* Cards (3):
* - 49008 Electromagnetic Blast (event)
* - 49009 Metal Shards (event)
* - 49010 Magnetic Missile (event)
*/
var MAGNETO_EVENTS = defineAbilities({
	"49008.electromagnetic-blast-action": heroAction({ label: "thwart" }, aScheme(), thwart(3, chosen("scheme")), ifThen(not(threatAtLeast(chosen("scheme"), 1)), [chooseTarget("attachment", query("attachment", printsAbility(["action", "response"], "hero")), { optional: true }), discard(chosen("attachment"))])),
	"49009.metal-shards-action": heroAction({ label: "attack" }, anAttackableEnemy(), attack(7, chosen("enemy"), { bind: "hit" }), ifThen(varAtLeast("hit.defeated"), giveTough(yourIdentity))),
	"49010.magnetic-missile-action": heroAction(chooseTarget("wrapped", query("minion", { hasAttachment: { name: "Wrapped in Metal" } })), discard(chosen("wrapped")), andThen(anEnemy(), dealDamage(5, chosen("enemy")), stun(chosen("enemy"))))
});
// ../cards/src/wave8/magneto/magneto/support-upgrades-allies.ts
var MAGNETIC = trait("MAGNETIC");
var AERIAL$7 = trait("AERIAL");
/** "Magneto": the identity titled Magneto, so only his hero face (the alter-ego is Erik Lehnsherr). */
var MAGNETO = titled("Magneto");
var THE_HOST_MINION = query("minion", { hostOfSelf: true });
/**
* Magneto's supports, upgrades and resource (docs/phase7-wave8.md section 7.5, 3.71, 3.76, 3.81; Q41, Q42).
*
* **Asteroid M (49002)**: Alter-Ego Action, exhaust: shuffle the topmost MAGNETIC card of the discard pile (the pile's
* own order, newest first) into the deck and heal 1 from the identity; it heals with no card to shuffle and shuffles
* with no damage to heal.
*
* **Magneto's Helmet (49003)**: steady on the hero face; a Resource ability (exhaust) generating a wild resource only
* for a MAGNETIC card (`generatesFor`, as Power Belt).
*
* **Magneto's Armor (49004)**: a Response to the "resolved" Pull moment (raised only when a MAGNETIC card was found,
* Q41 = A), offered only if the Pull discarded at least one mental, physical or energy icon (the found card included,
* Q42 = A; a wild is none of the three, RRG p. 48). Each line is a stat bonus of +1 until the end of the round and
* resolves at most once. The data lists three further `-constant` ids that print nothing: they are not registered
* (`MAGNETO_SUPPORT_UPGRADES_ALLIES_SKIPPED`, card data fix 1 of section 7.5).
*
* **Magneto's Cape (49005)**: the AERIAL trait on the hero face; a Response to the same moment, exhausting the Cape to
* ready Magneto (the Pull does not exhaust him, so this gives a second basic power in a round).
*
* **Magnetic Bubble (49006)**: retaliate 1; Crossbones' Armor shape (section 3.65 on an upgrade): damage the identity
* would take, from any source, is placed here instead, then at 6 or more damage here it is discarded (all of the hit is
* placed, past 6).
*
* **Wrapped in Metal (49007)**: "Hero form only" and "non-ELITE minion" are card data. The host cannot activate and its
* printed text box is blank (keywords and icons of it included; traits, stats and boost icons stay).
*
* **Master of Magnetism (49011)** prints no text: nothing to register.
*
* Cards (7):
* - 49002 Asteroid M (support)
* - 49003 Magneto's Helmet (upgrade)
* - 49004 Magneto's Armor (upgrade)
* - 49005 Magneto's Cape (upgrade)
* - 49006 Magnetic Bubble (upgrade)
* - 49007 Wrapped in Metal (upgrade)
* - 49011 Master of Magnetism (resource)
*/
var MAGNETO_SUPPORT_UPGRADES_ALLIES = defineAbilities({
	"49002.asteroid-m-action": alterEgoAction({ cost: exhaustThis }, moveCards(zone("discard", you, {
		filter: { trait: MAGNETIC },
		topmostOnly: true
	}), "deckShuffle"), heal(1, yourIdentity)),
	"49003.magnetos-helmet-constant": constant(gainsKeyword({ name: "steady" }, MAGNETO)),
	"49003.magnetos-helmet-resource": resource({ wild: 1 }, {
		cost: exhaustThis,
		generatesFor: query([
			"ally",
			"event",
			"support",
			"upgrade",
			"resource"
		], { trait: MAGNETIC })
	}),
	"49004.magnetos-armor-response": response(on.moment(MAGNETIC_PULL_MOMENT), { while: anyOf(varAtLeast("moment.pulled.mental"), varAtLeast("moment.pulled.physical"), varAtLeast("moment.pulled.energy")) }, ifThen(varAtLeast("moment.pulled.mental"), modifyStatOf("thw", 1, YOUR_IDENTITY, "endOfRound")), ifThen(varAtLeast("moment.pulled.physical"), modifyStatOf("atk", 1, YOUR_IDENTITY, "endOfRound")), ifThen(varAtLeast("moment.pulled.energy"), modifyStatOf("def", 1, YOUR_IDENTITY, "endOfRound"))),
	"49005.magnetos-cape-constant": constant(gainsTrait(AERIAL$7, MAGNETO)),
	"49005.magnetos-cape-response": response(on.moment(MAGNETIC_PULL_MOMENT), { cost: exhaustThis }, ready(yourIdentity)),
	"49006.magnetic-bubble-constant": constant(gainsKeyword({
		name: "retaliate",
		value: 1
	}, MAGNETO)),
	"49006.magnetic-bubble-forced-interrupt": forcedInterrupt(when.damage(YOUR_IDENTITY), instead(placeDamage(eventAmount, self), ifThen(damagedAtLeast(self, 6), discard(self)))),
	"49007.wrapped-in-metal-constant": constant(cannotActivate(THE_HOST_MINION), blanksTextBox(THE_HOST_MINION))
});
// ../cards/src/wave8/magneto/magneto/obligation-nemesis.ts
var AN_ACOLYTE = query("minion", { trait: trait("ACOLYTE") });
/**
* Magneto's obligation and nemesis set (docs/phase7-wave8.md section 7.5, 3.71, 3.80, 3.81; Q41, Q42).
*
* **Old Grievances (49027)**: "Give to the Erik Lehnsherr player" is engine data (`obligationCardId`), and the card
* stays in the player's play area (it has no When Revealed). `49027.obligation` is the data's own name for that shape and
* is `coveredByEngineRule()`. The Forced Response answers the "used" moment of _Magnetic Pull_ (it is raised whether or
* not a MAGNETIC card was found, Q41 = A): the player takes 1 damage for each card the Pull discarded, the found card
* included (Q42 = A), as one instance of X (`takeDamage`: tough and Magnetic Bubble see the whole amount). The
* Alter-Ego Action exhausts the alter-ego and discards the card.
*
* **Exodus (49028)**: Steady, Toughness and Villainous are data. Forced Response: after he attacks you, discard cards
* from the top of your deck equal to "his total ATK for that attack" (errata RRG 1.8): his ATK with its modifiers and
* the boost icons counted for the attack (Villainous deals him a boost card), before the defender's DEF
* (`attackTotalAtk`). A defended attack discards as many as an undefended one.
*
* **Martyr for Mutants (49029)**: 3 threat per player, amplify and 3 boost icons are data. When Defeated: the defeating
* player discards the top 9 cards of their deck (a short deck discards what it has and resets, RRG p. 33).
*
* **Fabian Cortez (49030)**: Guard is data. When Defeated: the defeating player discards the top 4 cards of their deck.
* Boost: the player the activation is against discards the top 4 cards of their deck.
*
* **Frenzy (49031)**: Quickstrike is data. Forced Response: after she attacks you, discard the top 2 cards of your deck.
* Boost: discard the top 4 cards of your deck.
*
* **Angry Acolyte (49032)**: When Revealed: each ACOLYTE minion engaged with a player activates against that player
* (an attack on a hero, a scheme against an alter-ego); when none activated, encounter cards are discarded until an
* ACOLYTE minion is, and it is revealed (Off with His Head!, `crazy_gang`, is the same shape). A minion that cannot
* activate (Wrapped in Metal) counts as not activating.
*
* Cards (6):
* - 49027 Old Grievances (obligation)
* - 49028 Exodus (minion)
* - 49029 Martyr for Mutants (side_scheme)
* - 49030 Fabian Cortez (minion)
* - 49031 Frenzy (minion)
* - 49032 Angry Acolyte (treachery)
*/
var MAGNETO_OBLIGATION_NEMESIS = defineAbilities({
	"49027.obligation": coveredByEngineRule(),
	"49027.old-grievances-forced-response": forcedResponse(on.moment(MAGNETIC_PULL_USED_MOMENT), takeDamage(varOf("moment.pulled.count"))),
	"49027.old-grievances-action": alterEgoAction({ cost: exhaustYourHero }, discard(self)),
	"49028.exodus-forced-response": forcedResponse(after.enemyAttacks("self", { againstYou: true }), moveCards(topOfDeck(attackTotalAtk, you), "discard")),
	"49029.when-defeated": whenDefeated(moveCards(topOfDeck(9, defeatingPlayer), "discard")),
	"49030.when-defeated": whenDefeated(moveCards(topOfDeck(4, defeatingPlayer), "discard")),
	"49030.boost": boost(moveCards(topOfDeck(4, you), "discard")),
	"49031.frenzy-forced-response": forcedResponse(after.enemyAttacks("self", { againstYou: true }), moveCards(topOfDeck(2, you), "discard")),
	"49031.boost": boost(moveCards(topOfDeck(4, you), "discard")),
	"49032.when-revealed": whenRevealed(enemyActivates(each(AN_ACOLYTE), { bind: "activated" }), ifThen(not(varAtLeast("activated.made")), [discardEncounterUntil(AN_ACOLYTE, "found"), revealCard(chosen("found"))]))
});
// ../cards/src/wave8/magneto/magneto/index.ts
/** Every scripted ability of this group, merged from its modules. Adding a module is an import and a line here. */
var MAGNETO_HERO_ABILITIES = mergeRegistries(MAGNETO_IDENTITY, MAGNETO_EVENTS, MAGNETO_SUPPORT_UPGRADES_ALLIES, MAGNETO_OBLIGATION_NEMESIS);
// ../cards/src/wave8/magneto/aspect-basic.ts
var X_MEN$1 = trait("X-MEN");
var X_FORCE$1 = trait("X-FORCE");
var X_FACTOR = trait("X-FACTOR");
var MUTANT = trait("MUTANT");
var NEW = trait("NEW");
/** The existing script of a card this one reprints, found by its ability id (docs/phase7-wave8.md §3.81). */
function reprintOf$1(id) {
	const definition = WAVE7_ABILITIES[id];
	if (!definition) throw new Error(`reprint source ${id} is not scripted`);
	return definition;
}
/** "If you have the [MUTANT] or [X-MEN] trait": the controller's identity as it stands, gained traits included. */
var MUTANT_OR_XMEN = anyOf(youHaveTrait(MUTANT), youHaveTrait(X_MEN$1));
/** "Play only if your identity has the [X-FORCE] or [X-MEN] trait." (Breaking and Entering's shape, `gambit` 37015.) */
var XFORCE_OR_XMEN_IDENTITY = anyOf(youHaveTrait(X_FORCE$1), youHaveTrait(X_MEN$1));
/** The player's own nemesis minion (RRG 1.8 "Nemesis Encounter Set", p. 30), wherever it is. */
var NEMESIS_MINION = query("minion", { nemesisMinionOf: you });
/**
* Magneto pack aspect and basic player cards, docs/phase7-wave8.md §7.5, §3.78, §3.81.
*
* Cards (20):
* - 49012 M (ally)
* - 49013 Kid Omega (ally)
* - 49014 Phoenix (ally)
* - 49015 Cyclops (ally)
* - 49016 Won't Stay Down (support)
* - 49017 Squared Off (event)
* - 49018 Noble Sacrifice (event)
* - 49019 "You Got This!" (event)
* - 49020 New Recruits (player_side_scheme)
* - 49021 White Queen (ally)
* - 49022 Face the Past (event)
* - 49023 Deft Focus (upgrade)
* - 49024 Energy (resource)
* - 49025 Genius (resource)
* - 49026 Strength (resource)
* - 49033 Surge (ally)
* - 49034 Anole (ally)
* - 49035 Bling! (ally)
* - 49036 Indra (ally)
* - 49037 Children of the Atom (support)
*
* **Reprints, one script under two ids**: Deft Focus 49023 is `gmw` 16024's (raw `duplicate_of_code`; the Basic
* classification is an erratum already in the data). Energy, Genius and Strength print no ability.
*
* **M (49012)**, Response after she enters play: defeat a minion with fewer remaining hit points than she has, chosen
* among the minions the comparison allows (`remainingHpCompare`, §3.81; her own remaining hit points are read each time
* a minion is tested, so an M that entered play damaged compares with what she has left). With no such minion the
* Response is not offered. A defeat is not damage: a tough status card does not stop it.
*
* **Kid Omega (49013)**: each bullet is a spend, offered only to a player who can pay it (RRG 1.8 "Choose (Option)",
* p. 12), and the effect follows only a spend that was made.
*
* **Cyclops (49015)**: Q46 = A, the +1 applies to every instance of damage the enemy takes from an attack. The grant
* names the chosen enemy through its slot, lasts to the end of the phase and reaches every player's attacks.
*
* **"You Got This!" (49019)**, Hero Response after the hero exhausts for a basic thwart or attack: the cost discards
* an ally the player controls and records its THW, ATK and DEF as they stood in play (`stats`, §3.81: Surge with her
* bonus adds 3 to an attack, though the card in the discard pile reads 2); the matching power is added to the hero's
* for this use and the hero is readied. With no ally to discard it is not offered. "Matching" is the stat powering
* the basic power (§4.1 Q54 = B): an attack adds ATK, a thwart THW, and a thwart made with ATK (a scheme with assault,
* RRG 1.8 p. 8) adds the ally's ATK, as Sisterly Bond 43007 does.
*
* **New Recruits (49020)**: Victory 0, 2 threat per player and "Play only if your identity has the X-Men trait" are
* data. Its When Defeated is each player's own choice among the set-aside NEW allies (the linked allies, set aside
* ownerless at setup) and the chosen ally is taken into that player's hand, who owns it from then on (RRG 1.8
* "Linked (Card Title)", p. 27).
*
* **Surge, Anole, Bling! and Indra (49033 to 49036)**: Linked is data. While the controller's identity has the MUTANT
* or X-MEN trait as it stands (Children of the Atom can give X-MEN), the ally has its bonus and is left out of the ally
* limit; Bling! has toughness, so she enters play with her tough status card only if the condition holds then.
*
* **White Queen (49021)**: the "Play only if" line names two traits, which `playRestrictions` cannot hold, so it is the
* constant. The Response lets the player pick the character and then which status card of it to discard.
*
* **Face the Past (49022)**: searches the three areas the card names (not a find: a nemesis minion in play is out of
* reach), so it is playable only while one is there. In The Wrecking Crew only the active villain's encounter deck
* exists (ruling January 17, 2026 - Ruling 5), which the encounter selectors already read, and the revealed minion goes
* to that deck's discard pile when it is defeated. "You cannot attack the villain this phase" is a lasting rule on the
* player, so it covers the identity and every ally the player controls (docs/phase7-wave8.md §3.81).
*/
var MAGNETO_ASPECT_BASIC = defineAbilities({
	"49012.m-response": response(on.entersPlay("self"), chooseTarget("minion", query("minion", remainingHpCompare("lt", remainingHpOf(self)))), defeat(chosen("minion"))),
	"49013.kid-omega-response": response(on.entersPlay("self"), chooseOne(option("Spend an energy resource: 1 damage to each enemy", { when: canPayResources({ energy: 1 }) }, spendResources({ energy: 1 }, "spent"), ifThen(made("spent"), dealDamage(1, each(query("enemy"))))), option("Spend a mental resource: remove 1 threat from each scheme", { when: canPayResources({ mental: 1 }) }, spendResources({ mental: 1 }, "spent"), ifThen(made("spent"), removeThreat(1, each(query("scheme"))))))),
	"49014.phoenix-response": response(on.entersPlay("self"), chooseTarget("xmen", query("ally", { trait: X_MEN$1 })), ready(chosen("xmen")), heal(1, chosen("xmen"))),
	"49015.cyclops-response": response(on.entersPlay("self"), chooseTarget("enemy", query("enemy")), applyRuleUntil({
		kind: "increaseDamageTaken",
		target: query("enemy", { inSlot: "enemy" }),
		amount: 1,
		fromAttack: true
	}, "endOfPhase")),
	"49016.wont-stay-down-constant": constant(playOnlyIf(XFORCE_OR_XMEN_IDENTITY)),
	"49016.wont-stay-down-action": alterEgoAction({ cost: discardThis }, chooseCards("back", zone("discard", you, { filter: query("ally", { anyTrait: [X_FORCE$1, X_MEN$1] }) }), {
		min: 1,
		max: 1
	}), moveCards(cards(chosen("back")), "hand")),
	"49017.squared-off-action": heroAction(discardEncounterUntil(query("minion"), "found"), putIntoPlay(chosen("found"), void 0, { bind: "entered" }), ifThen(valueAtLeast(varOf("entered.count"), 1), playFromHandReducingCost(3, you, { filter: query("ally") }))),
	"49018.noble-sacrifice-action": heroAction({ cost: discardCardsCost(query("ally", { controller: "you" })) }, heal(printedHpOf(chosen("discarded")), yourIdentity), giveTough(yourIdentity)),
	"49019.you-got-this-response": heroResponse(on.basicPowerUsing(YOUR_HERO, { power: ["attack", "thwart"] }), { cost: discardCardsCost(query("ally", { controller: "you" }), { stats: true }) }, ifThen(basicPowerStatIs("atk"), modifyBasicPower(varOf("discarded.atk")), modifyBasicPower(varOf("discarded.thw"))), ready(yourIdentity)),
	"49020.when-defeated": whenDefeated(forEachPlayerInChosenOrder(eachPlayer, chooseCards("taken", encounterSetAside(query("ally", { trait: NEW })), {
		min: 1,
		max: 1,
		chooser: thatPlayer
	}), grantOwnedCards(cards(chosen("taken")), "hand", thatPlayer))),
	"49021.white-queen-constant": constant(playOnlyIf(XFORCE_OR_XMEN_IDENTITY)),
	"49021.white-queen-response": response(on.entersPlay("self"), chooseTarget("who", query("character", { hasAnyStatus: true })), chooseOne(option("Discard the stunned status", { when: hasStatus(chosen("who"), "stunned") }, removeStatus(chosen("who"), "stunned", { count: 1 })), option("Discard the confused status", { when: hasStatus(chosen("who"), "confused") }, removeStatus(chosen("who"), "confused", { count: 1 })), option("Discard the tough status", { when: hasStatus(chosen("who"), "tough") }, removeStatus(chosen("who"), "tough", { count: 1 })))),
	"49022.face-the-past-action": heroAction({ while: allOf(valueAtLeast(refCount(find(NEMESIS_MINION)), 1), not(exists(NEMESIS_MINION))) }, selectCards("nemesis", atMost(1, anyOfCards(encounterCards(["deck", "discard"], NEMESIS_MINION), setAside(you, NEMESIS_MINION), encounterSetAside(NEMESIS_MINION)))), shuffleEncounterDeck(), revealCard(chosen("nemesis")), ready(yourIdentity), draw(3), applyRuleUntil({
		kind: "cannotAttack",
		target: query("villain"),
		player: you
	}, "endOfPhase"), moveCards(cards(self), "removedFromGame")),
	"49023.deft-focus-action": reprintOf$1("16024.deft-focus-action"),
	"49033.surge-constant": constant(gets("atk", 1, { self: true }, { while: MUTANT_OR_XMEN }), excludedFromAllyLimit({ self: true }, { while: MUTANT_OR_XMEN })),
	"49034.anole-constant": constant(gets("thw", 1, { self: true }, { while: MUTANT_OR_XMEN }), excludedFromAllyLimit({ self: true }, { while: MUTANT_OR_XMEN })),
	"49035.bling-constant": constant(gainsKeyword({ name: "toughness" }, { self: true }, { while: MUTANT_OR_XMEN }), excludedFromAllyLimit({ self: true }, { while: MUTANT_OR_XMEN })),
	"49036.indra-constant": constant(gets("hp", 2, { self: true }, { while: MUTANT_OR_XMEN }), excludedFromAllyLimit({ self: true }, { while: MUTANT_OR_XMEN })),
	"49037.children-of-the-atom-constant": constant(...[
		X_FACTOR,
		X_FORCE$1,
		X_MEN$1
	].map((t) => gainsTrait(t, query(["identity", "ally"], {
		controller: "you",
		anyTrait: [
			X_FACTOR,
			X_FORCE$1,
			X_MEN$1
		]
	}))))
});
// ../cards/src/wave8/magneto/hellfire.ts
var HELLFIRE_TRAIT = trait("HELLFIRE");
/**
* Modular encounter set `hellfire` (the Magneto pack's modular set, docs/phase7-wave8.md §7.5, §3.79, §8.4). Waits on
* no engine work.
*
* Hellfire Pawn 49040 is Mutant Genesis 32058 with a reminder text added and is not marked a duplicate in the data, so
* its Boost registers the very same definition object as 32058's (found by ability id in the wave 7 registry). The
* data keeps the card text as "Forced Response" for Sebastian Shaw, whose scan misprints the header as "Forced
* Respone".
*
* Cards (5):
* - 49038 Sebastian Shaw (minion)
* - 49039 Selene (minion)
* - 49040 Hellfire Pawn (minion)
* - 49041 The Inner Circle (side_scheme)
* - 49042 Power and Decadence (treachery)
*/
var pawnBoost = WAVE7_ABILITIES["32058.boost"];
if (!pawnBoost) throw new Error("reprint source 32058.boost is not scripted");
var HELLFIRE = defineAbilities({
	"49038.sebastian-shaw-forced-response": forcedResponse(on.thisIsAttacked(), giveBoostCard(self), applyRuleUntil({
		kind: "cannotAttack",
		target: query("minion", { name: "Sebastian Shaw" })
	}, "endOfPhase")),
	"49039.selene-constant": constant(rule({
		kind: "cannotAttack",
		target: query("minion", { name: "Selene" }),
		attacker: query("ally")
	})),
	"49039.boost": boost(chooseTarget("ally", query("ally", { controller: "you" }), { chooser: firstPlayer }), ifThen(exists(query("ally", { controller: "you" })), discard(chosen("ally")))),
	"49040.boost": pawnBoost,
	"49041.when-revealed": whenRevealed(placeThreat(product(2, countOf(query([], { trait: HELLFIRE_TRAIT }))), self)),
	"49042.when-revealed": whenRevealed(giveTough(theVillain), giveBoostCard(theVillain, { card: self })),
	"49042.boost": boost(enemyActivates(activatingEnemy, {
		against: you,
		afterCurrentActivation: true,
		noBoost: true
	}))
});
// ../cards/src/wave8/magneto/pack.ts
/**
* The `magneto` product as a built-in pack: its cards and every script they need.
*
* The Magneto hero pack (with the Hellfire modular set), scripted from per-group modules. See docs/phase7-wave8.md.
*/
var MAGNETO_BUILTIN_PACK = defineBuiltinPack({
	manifest: {
		id: "magneto",
		kind: "hero",
		name: MAGNETO_PACK.name,
		product: MAGNETO_PACK
	},
	cards: MAGNETO_CARDS,
	encounterSets: MAGNETO_ENCOUNTER_SETS,
	scenarios: MAGNETO_SCENARIOS,
	decks: MAGNETO_STARTER_DECKS,
	abilities: mergeRegistries(MAGNETO_HERO_ABILITIES, MAGNETO_ASPECT_BASIC, HELLFIRE)
});
// ../cards/src/wave8/ncrawler/nightcrawler/identity.ts
/** "a copy of Bamf!": the upgrade by printed name (48006, three copies in his deck). */
var BAMF$2 = query("upgrade", { name: "Bamf!" });
/**
* Nightcrawler / Kurt Wagner (48001a/b): docs/phase7-wave8.md §7.4, §3.72. Bamf! (48006) itself is the support module's.
*
* Cards (1):
* - 48001a Nightcrawler (hero_identity)
*
* **Rapid Teleportation (48001a)**, Action: spend 1 resource of any type (a resource cost of 1, `spend(1)`, paid like
* any other) to return a copy of Bamf! from your discard pile to your hand; once per phase. Nothing is played, so no
* play permission is involved.
*
* **Kurt Wagner (48001b)**, Action: search your deck (only) for a copy of Bamf! and add it to your hand; once per
* round. A searched deck is shuffled afterward, found or not (RRG 1.8 "Search", p. 39). Both faces print a plain
* "Action:", so each is `action`, not `heroAction` / `alterEgoAction`: the face that shows decides which is available.
*/
var NIGHTCRAWLER_IDENTITY = defineAbilities({
	"48001a.rapid-teleportation": action({
		cost: spend(1),
		limit: oncePerPhase
	}, chooseCards("copy", zone("discard", you, { filter: BAMF$2 }), {
		min: 1,
		max: 1
	}), moveCards(cards(chosen("copy")), "hand")),
	"48001b.kurt-wagner-action": action({ limit: oncePerRound }, moveCards(oneCopyOf(zone("deck", you, { filter: BAMF$2 })), "hand"), shuffleDeck())
});
// ../cards/src/wave8/ncrawler/nightcrawler/support-upgrades-allies.ts
/** "a copy of Bamf!": the upgrade by printed name (48006, three copies in his deck). */
var BAMF$1 = query("upgrade", { name: "Bamf!" });
/** "Nightcrawler" / "Kurt Wagner": the hero by title, so each stat line follows the face that is showing. */
var NIGHTCRAWLER = query("identity", { name: "Nightcrawler" });
var KURT_WAGNER = query("identity", { name: "Kurt Wagner" });
/** The name Bamf!'s ability raises once it has resolved, for Tally Ho! (48011) to answer (docs/phase7-wave8.md section 3.39, 3.72). */
var BAMF_MOMENT = "bamf";
/**
* Nightcrawler signature supports, upgrades, allies and resources (docs/phase7-wave8.md section 7.4, 3.72, 3.73, 3.39).
*
* Cards (5):
* - 48002 Daytripper (ally)
* - 48003 Kurt's Chapel (support)
* - 48004 Kurt's Cutlasses (upgrade)
* - 48005 Prehensile Tail (upgrade)
* - 48006 Bamf! (upgrade)
*
* **Bamf! (48006)**: Hero Interrupt (defense) when the attached enemy attacks, anyone: discard it (a cost) and declare
* Nightcrawler the defender without exhausting him (`declareDefender`, the effect Shieldmaiden uses), then raise the
* moment `"bamf"` with the discarded copy as its source. Attach to an enemy and the max of 1 per enemy are card data.
*
* **Daytripper (48002)**: Response after she enters play: one copy of Bamf! from the deck or discard pile (one choice),
* attached to an enemy that can hold it (no copy on it, not Azazel), then one shuffle for the searched deck, then 1
* damage to each enemy with a copy attached, hers or not. A copy that has no legal enemy stays where it was. The
* `attach` effect does not read "max 1 per enemy", so the host choice excludes an enemy that already has a copy.
*
* **Kurt's Chapel (48003)**: +1 REC for Kurt Wagner; Alter-Ego Response after a basic recovery, exhaust it and choose
* a player, who draws 1.
*
* **Kurt's Cutlasses (48004)**: the "counts as 2 restricted cards" sentence is data (`restrictedWeight: 2`), so the
* script is the stat line: Nightcrawler gets +1 ATK, +1 DEF and retaliate 1.
*
* **Prehensile Tail (48005)**: room for 1 additional upgrade with the restricted keyword (the form Side Holster has,
* narrowed to keyword upgrades, so the Cutlasses cannot use it) and a [wild] resource for an event.
*/
var NIGHTCRAWLER_SUPPORT_UPGRADES_ALLIES = defineAbilities({
	"48002.daytripper-response": response(on.entersPlay("self"), chooseCards("copy", zone(["deck", "discard"], you, { filter: BAMF$1 }), {
		min: 1,
		max: 1
	}), shuffleDeck(), chooseTarget("enemy", query("enemy", {
		not: { hasAttachment: BAMF$1 },
		canHaveAttached: chosen("copy")
	})), attachCard(chosen("copy"), chosen("enemy")), dealDamage(1, each(query("enemy", { hasAttachment: BAMF$1 })))),
	"48003.kurts-chapel-constant": constant(gets("rec", 1, KURT_WAGNER)),
	"48003.kurts-chapel-response": alterEgoResponse(on.basicRecovery(YOUR_IDENTITY), { cost: exhaustThis }, choosePlayer("friend"), draw(1, chosenPlayer("friend"))),
	"48004.kurts-cutlasses-constant": constant(gets("atk", 1, NIGHTCRAWLER), gets("def", 1, NIGHTCRAWLER), gainsKeyword({
		name: "retaliate",
		value: 1
	}, NIGHTCRAWLER)),
	"48005.prehensile-tail-constant": constant(restrictedLimit(1, { cards: query("upgrade", { withKeyword: "restricted" }) })),
	"48005.prehensile-tail-resource": resource({ wild: 1 }, {
		cost: exhaustThis,
		generatesFor: query("event")
	}),
	"48006.bamf-interrupt": heroInterrupt(on.enemyAttacks("host"), {
		label: "defense",
		cost: discardThis
	}, declareDefender(yourIdentity), raiseMoment(BAMF_MOMENT))
});
// ../cards/src/wave8/ncrawler/nightcrawler/events.ts
/** "a copy of Bamf!": the upgrade by printed name (48006, three copies in his deck). */
var BAMF = query("upgrade", { name: "Bamf!" });
/**
* Nightcrawler signature events (docs/phase7-wave8.md section 7.4, 3.72, 3.39).
*
* Cards (5):
* - 48007 'Port and Punch (event)
* - 48008 Teleport Drop (event)
* - 48009 Scout Ahead (event)
* - 48010 'Port Away (event)
* - 48011 Tally Ho! (event)
*
* **'Port and Punch (48007)**, Hero Action (attack): an attack of 3 on an enemy he may attack, then 3 damage to each
* enemy with a copy of Bamf! attached (Star-Lord's Ricochet Shot is the same shape: the attack, then damage to others).
* An enemy with a copy that is also the target takes both. The ability is one attack, so the second part is damage from
* that attack and each enemy it reaches is attacked (section 4.1 Q47): the engine makes a `dealDamage` to an enemy that
* follows an "(attack)" ability's `attack` that attack's, so it is written as plain `dealDamage`.
*
* **Scout Ahead (48009)**, Hero Action (thwart): remove 3 threat from a scheme; then, if another scheme is in play, he
* may discard a copy of Bamf! from his hand (a choice of at least 0 cards, so declining is allowed) and, only if one
* was discarded, remove 3 threat from another scheme. With one scheme in play the copy is not asked for.
*
* **'Port Away (48010)**, Action (either form): discard a copy of Bamf! from hand (a cost) to change forms and ready
* his identity. Changing form by an effect does not use the round's one voluntary change.
*
* **Tally Ho! (48011)**, Hero Response (defense) to the moment "bamf" (raised by Bamf!'s ability with the discarded
* copy as its source and its controller as the player): that copy goes from the discard pile to hand, then 3 damage to
* the attacking enemy. The damage is not an attack.
*
* **Teleport Drop (48008)**, Hero Action (attack): the cost discards one copy of Bamf! he controls that is attached
* to an enemy he may attack (RRG 1.8 "Guard", p. 21: the enemy the copy is on is the attack's target, so a copy on an
* enemy he cannot attack cannot pay), and names that enemy for the effects (`hosts`, section 3.72): an attack of 8 on
* it, then a stun. The copy is lost as the cost, before the attack: nothing that stops the attack brings it back.
*/
var NIGHTCRAWLER_EVENTS = defineAbilities({
	"48007.port-and-punch-action": heroAction({ label: "attack" }, anAttackableEnemy("enemy"), attack(3, chosen("enemy")), dealDamage(3, each(query("enemy", { hasAttachment: BAMF })))),
	"48008.teleport-drop-action": heroAction({
		label: "attack",
		cost: discardCardsCost(query("upgrade", {
			name: "Bamf!",
			host: each(query("enemy", { attackableBy: yourIdentity }))
		}), { hosts: "enemy" })
	}, attack(8, chosen("enemy")), stun(chosen("enemy"))),
	"48009.scout-ahead-action": heroAction({ label: "thwart" }, aScheme("scheme"), thwart(3, chosen("scheme")), ifThen(exists(query("scheme", { excluding: chosen("scheme") })), [
		chooseCards("copy", zone("hand", you, { filter: BAMF }), {
			min: 0,
			max: 1
		}),
		moveCards(cards(chosen("copy")), "discard", "discarded"),
		ifThen(varAtLeast("discarded.count", 1), [aScheme("other", { excluding: chosen("scheme") }), thwart(3, chosen("other"))])
	])),
	"48010.port-away-action": action({ cost: discardFromHandCost(1, 1, void 0, BAMF) }, changeForm(), ready(yourIdentity)),
	"48011.tally-ho-response": heroResponse(on.moment(BAMF_MOMENT), { label: "defense" }, moveCards(cards(eventSource), "hand"), dealDamage(3, attackingEnemy))
});
// ../cards/src/wave8/ncrawler/nightcrawler/obligation-nemesis.ts
var AZAZEL = "Azazel";
/**
* "The Kurt Wagner player": the player whose nemesis minion this card is. Encounter cards have no owner (`ownerOf(self)`
* names nobody: the nemesis set is set aside per player but its instances are the scenario's), so the player is found
* by the nemesis relation, which holds in either form of the identity and whoever is being attacked.
*/
var KURT_WAGNER_PLAYER = playersWhere(refMatches(self, query("minion", { nemesisMinionOf: thatPlayer }), { anywhere: true }));
/** "Each Attack and Defense event": the two printed event types are traits (ATTACK, DEFENSE) in the card data. */
var ATTACK_OR_DEFENSE_EVENT = query("event", { anyTrait: [trait("ATTACK"), trait("DEFENSE")] });
/**
* Nightcrawler's obligation and nemesis set (docs/phase7-wave8.md section 7.4, 3.1, 3.75, 3.72, 3.81).
*
* Cards (5):
* - 48026 Crisis of Faith (obligation)
* - 48027 Azazel (minion)
* - 48028 Brimstone Dimension (side_scheme)
* - 48029 Azazel's Sword (attachment)
* - 48030 Brimstone Strike (treachery)
*
* **Crisis of Faith (48026)**: Core's shared `obligation()` shape: "Give to the Kurt Wagner player" is engine data
* (`obligationCardId`); the player may flip to alter-ego form (a card effect, not the once-per-round form change), then
* chooses: exhaust Kurt Wagner to remove it from the game, or discard each Attack and Defense event from their hand and
* discard the obligation. The second option may be chosen with no such event in hand (section 3.81).
*
* **Azazel (48027)**: Quickstrike is data. "Azazel cannot have upgrades attached" is `cannotHaveAttachments` narrowed
* to upgrades, so Bamf!, Under Control and every other upgrade is refused as an attach target (an encounter attachment,
* Azazel's Sword, is still legal). The Boost deals the boost card itself to the Kurt Wagner player (the nemesis set's own
* player, found by the nemesis relation: an encounter card has no `ownerOf`), whoever is being attacked, as a facedown encounter card.
*
* **Brimstone Dimension (48028)**: 5 threat whatever the player count and a hazard icon are data. When Defeated: the
* defeating player finds Azazel wherever a find reaches and deals him to themself facedown. A copy in play leaves play
* undefeated through the ordinary leave (section 3.75 (a)) and is revealed as a fresh card in the next reveal step.
*
* **Azazel's Sword (48029)**: "Attach to Azazel. Otherwise, attach to the villain." and its +1 ATK are data. The star
* constant gives the attached enemy's attacks piercing. Hero Response: after the attached enemy attacks you, discard 1
* random card from your hand (the cost) to discard this card.
*
* **Brimstone Strike (48030)**: When Revealed (Alter-Ego): find Azazel, reveal him (he engages the revealing player),
* then he schemes (nothing to scheme when he was found nowhere). When Revealed (Hero): the find and reveal only.
*/
var NIGHTCRAWLER_OBLIGATION_NEMESIS = defineAbilities({
	"48026.obligation": obligation("Kurt Wagner", {
		label: "Discard each Attack and Defense event from your hand",
		effects: [moveCards(zone("hand", you, { filter: ATTACK_OR_DEFENSE_EVENT }), "discard")]
	}),
	"48027.azazel-constant": constant(rule({
		kind: "cannotHaveAttachments",
		target: { self: true },
		from: "upgrade"
	})),
	"48027.boost": boost(dealAsEncounterCard(self, KURT_WAGNER_PLAYER)),
	"48028.when-defeated": whenDefeated(dealAsEncounterCard(find(query("minion", { name: AZAZEL })), defeatingPlayer)),
	"48029.azazels-sword-constant": constant(attacksGainKeywords(["piercing"], { attacker: query("enemy", { hostOfSelf: true }) })),
	"48029.azazels-sword-response": heroResponse(after.enemyAttacks("host", { againstYou: true }), { cost: discardRandomFromHandCost(1) }, discard(self)),
	"48030.when-revealed-alter-ego": whenRevealedAlterEgo(revealCard(find(query("minion", { name: AZAZEL })), you), enemyScheme(named(AZAZEL))),
	"48030.when-revealed-hero": whenRevealedHero(revealCard(find(query("minion", { name: AZAZEL })), you))
});
// ../cards/src/wave8/ncrawler/nightcrawler/index.ts
/** Every scripted ability of this group, merged from its modules. Adding a module is an import and a line here. */
var NIGHTCRAWLER_HERO_ABILITIES = mergeRegistries(NIGHTCRAWLER_IDENTITY, NIGHTCRAWLER_EVENTS, NIGHTCRAWLER_SUPPORT_UPGRADES_ALLIES, NIGHTCRAWLER_OBLIGATION_NEMESIS);
// ../cards/src/wave8/ncrawler/aspect-basic.ts
var X_MEN = trait("X-MEN");
var X_FORCE = trait("X-FORCE");
var ELITE$7 = trait("ELITE");
/** "during the villain phase": any step of it. */
var IN_VILLAIN_PHASE = {
	kind: "gameStep",
	phase: "villain"
};
/** The existing script of a card this one reprints, found by its ability id (docs/phase7-wave8.md §3.81). */
function reprintOf(id) {
	const definition = WAVE7_ABILITIES[id];
	if (!definition) throw new Error(`reprint source ${id} is not scripted`);
	return definition;
}
/** "Exhaust an [X-FORCE] character and an [X-MEN] character →" (Alliance): one card per slot, never one for both (Q40 = A). */
var XFORCE_AND_XMEN = exhaustEachCost({
	xforce: query(["identity", "ally"], { trait: X_FORCE }),
	xmen: query(["identity", "ally"], { trait: X_MEN })
});
/**
* Nightcrawler pack aspect and basic player cards, docs/phase7-wave8.md §7.4, §3.74, §3.81.
*
* Cards (16):
* - 48012 Rogue (ally)
* - 48013 Northstar (ally)
* - 48014 Change of Fortune (upgrade)
* - 48015 Under Control (upgrade)
* - 48016 "Come Get Me, Bub!" (event)
* - 48017 Powerful Punch (event)
* - 48018 Riposte (event)
* - 48019 The Power of Protection (resource)
* - 48020 Astonishing X-Men (player_side_scheme)
* - 48021 Gambit (ally)
* - 48022 Moira MacTaggert (support)
* - 48023 Energy (resource)
* - 48024 Genius (resource)
* - 48025 Strength (resource)
* - 48031 Combine Forces (event)
* - 48032 Gunboat Diplomacy (event)
*
* **Reprints, one script under two ids**: Powerful Punch 48017 is `mut_gen` 32014's, The Power of Protection 48019 is
* Core 01079's and Moira MacTaggert 48022 is `rogue` 38018's (raw `duplicate_of_code`, aliased as wave 7 aliased its
* own). Energy, Genius and Strength print no ability.
*
* **Rogue (48012)**, Action, once per round: the cost deals 1 damage to another friendly character, a character of any
* player's that she picks (`dealDamageToChosenCost`, §3.74), and dealing is paid even if the damage is prevented
* (RRG 1.8 "Cost", p. 14), so a tough status card on the target is spent and she copies anyway. Until the end of the
* round she has each of that character's traits and adds its base THW and ATK to her own (errata RRG 1.8: "base", not
* "printed"). Both are read from the character continuously (Q43 = A): if it leaves play, the 1 damage defeating it
* included, she has neither.
*
* **Gambit (48021)** reads the boost icons printed on the card tucked under him as the base of both powers (a star is
* no icon, an amplify icon in play adds none because the card is never turned faceup as a boost card). The Response is
* a choice among the top three encounter cards; the two not chosen stay where they are, in order. With no card
* under him X is 0.
*
* **Change of Fortune (48014)**: "you" is the identity (RRG 1.8 "You, Your", p. 49), so the defeat must come from the
* identity or a card of the controller that is not an ally: an ally's attack does not count. It is read in any step of
* the villain phase.
*
* **Come Get Me, Bub! (48016)**: the discard and the putting into play are the cost (the arrow), so heal and tough
* follow only if a minion entered play. The minion is not revealed: no When Revealed, no surge.
*
* **Northstar (48013)** answers any boost card turned faceup during any enemy's attack. As with Attacrobatics (FAQ,
* RRG 1.8 p. 59) a card with no icons to cancel is no reason to take the damage, so it is not offered then.
*/
var NCRAWLER_ASPECT_BASIC = defineAbilities({
	"48012.rogue-action": action({
		cost: dealDamageToChosenCost(query(["identity", "ally"], { excluding: self }), 1, "friend"),
		limit: oncePerRound
	}, gainTraitsOfUntil(chosen("friend"), self, "endOfRound"), modifyStat("thw", baseStatOf(chosen("friend"), "thw"), self, "endOfRound"), modifyStat("atk", baseStatOf(chosen("friend"), "atk"), self, "endOfRound")),
	"48013.northstar-interrupt": interrupt({
		on: "boostCardTurnedFaceup",
		activation: "attack",
		eventAtLeast: { boostIcons: 1 }
	}, { cost: damageThisCardCost(1) }, { kind: "cancelBoostIcons" }),
	"48014.change-of-fortune-response": response(on.defeated(query("enemy"), { byYou: true }), {
		cost: exhaustThis,
		while: IN_VILLAIN_PHASE
	}, draw(2)),
	"48015.under-control-response": response({
		...on.defends(query("hero"), { takingNoDamage: true }),
		sourceIs: query("minion", { hostOfSelf: true })
	}, dealDamage(4, host)),
	"48016.come-get-me-bub-action": heroAction(discardEncounterUntil(query("minion"), "found"), putIntoPlay(chosen("found"), void 0, { bind: "entered" }), ifThen(valueAtLeast(varOf("entered.count"), 1), [heal(3, yourIdentity), giveTough(yourIdentity)])),
	"48017.powerful-punch-constant": reprintOf("32014.powerful-punch-constant"),
	"48018.riposte-interrupt": heroInterrupt(on.defends(YOUR_HERO), { label: "defense" }, modifyStat("def", 2, yourIdentity, "endOfAttack"), atEndOfAttack(ifThen(not(eventDealt("damage")), dealDamage(3, eventSourceEnemy)))),
	"48019.the-power-of-protection-constant": reprintOf("01079.the-power-of-protection-constant"),
	"48020.astonishing-x-men-response": response(on.defends(query(["hero", "ally"], { trait: X_MEN }), {
		takingNoDamage: true,
		againstEnemy: true
	}), removeThreat(1, self)),
	"48020.when-defeated": whenDefeated(stun(each(query("enemy"))), confuse(each(query("enemy")))),
	"48021.gambit-constant": constant(gets("thw", boostIconsOn(tuckedUnderRef(self)), { self: true }, { setBase: true }), gets("atk", boostIconsOn(tuckedUnderRef(self)), { self: true }, { setBase: true })),
	"48021.gambit-response": response(on.entersPlay("self"), chooseCards("tucked", encounterCards(["deck"], void 0, 3), {
		min: 1,
		max: 1
	}), tuckCards(cards(chosen("tucked")), self)),
	"48022.moira-mactaggert-response": reprintOf("38018.moira-mactaggert-response"),
	"48031.combine-forces-action": heroAction({ cost: XFORCE_AND_XMEN }, chooseTarget("minion", query("minion", { withoutTrait: ELITE$7 })), defeat(chosen("minion"))),
	"48032.gunboat-diplomacy-constant": heroAction({
		label: ["attack", "thwart"],
		cost: XFORCE_AND_XMEN
	}, divide("threat", sum(statOf(chosen("xforce"), "thw"), statOf(chosen("xmen"), "thw")), query("scheme")), divide("damage", sum(statOf(chosen("xforce"), "thw"), statOf(chosen("xmen"), "thw")), query("enemy")))
});
// ../cards/src/wave8/ncrawler/crazy-gang.ts
var ELITE$6 = trait("ELITE");
var A_MINION = query("minion");
/**
* Modular encounter set `crazy_gang` (Nightcrawler pack, docs/phase7-wave8.md §7.4, §3.75, §3.81, Q44). Waits on no
* engine work now: §3.75's `dealAsEncounterCard` of a card in play and `passEncounterCard` / `nextAfter` are in.
*
* Starting threat 2 per player, the acceleration icon and each minion's SCH 0 / boost icons are data (Tweedledope has
* 1 boost icon and no star, Q44 = B). "Already confused / stunned" is read before the status is given, the convention of
* Arcade's Funhouse and Hall of Mirrors. A permanent upgrade is not a legal pick for Tweedledope's discard (RRG p. 32),
* so the pick excludes one. Queen of Hearts tests "already in play" before searching, since a revealed Crazy Gang would
* otherwise be in play by then; her search finds nothing in that case. The card's closing "(Shuffle.)" comes last, so
* the facedown card is the top card of the unshuffled deck.
*
* Executioner: the lowest remaining hit points among every identity and ally of every player; the first player breaks
* a tie (RRG p. 19). "An ally this attack defeats" (the target or a defender) goes to the removed-from-game area
* instead of the discard pile: a `defeatDestination` rule lasting to the end of exactly the attack this ability
* initiates, so Executioner's later villain-phase attacks are untouched.
*
* Cards (6):
* - 48033 The Crazy Gang (side_scheme)
* - 48034 Queen of Hearts (minion)
* - 48035 Jester (minion)
* - 48036 Executioner (minion)
* - 48037 Tweedledope (minion)
* - 48038 "Off with His Head!" (treachery)
*/
var CRAZY_GANG = defineAbilities({
	"48033.the-crazy-gang-forced-response": forcedResponse(on.enemySchemes({
		categories: ["minion"],
		withoutTrait: ELITE$6
	}), dealAsEncounterCard(eventSource, eventPlayer), passEncounterCard(eventSource, eventPlayer, nextAfter(eventPlayer))),
	"48034.when-revealed": whenRevealed(ifThen(exists(query("sideScheme", { name: "The Crazy Gang" })), [dealEncounterCard(), shuffleEncounterDeck()], searchAndReveal("The Crazy Gang"))),
	"48035.when-revealed": whenRevealed(ifThen(hasStatus(identityOf(), "confused"), [chooseTarget("pick", query("support", { controller: "you" }), { chooser: firstPlayer }), discard(chosen("pick"))], confuse(identityOf()))),
	"48036.when-revealed": whenRevealed(bindTargets("fewest", superlative("lowest", each(query(["identity", "ally"])), remainingHpOf(chosen("candidate")), { ties: "all" })), chooseTarget("victim", { inSlot: "fewest" }, { chooser: firstPlayer }), applyRuleUntil({
		kind: "defeatDestination",
		target: query("ally"),
		to: "removedFromGame"
	}, "endOfAttack", void 0, { attack: "initiated" }), enemyAttack(self, { targetCharacter: chosen("victim") })),
	"48037.when-revealed": whenRevealed(ifThen(hasStatus(identityOf(), "stunned"), [chooseTarget("pick", query("upgrade", {
		controller: "you",
		withoutKeyword: "permanent"
	}), { chooser: firstPlayer }), discard(chosen("pick"))], stun(identityOf()))),
	"48038.when-revealed": whenRevealed(enemyActivates(each(A_MINION), { bind: "activated" }), ifThen(not(varAtLeast("activated.made")), [discardEncounterUntil(A_MINION, "found"), revealCard(chosen("found"))]))
});
// ../cards/src/wave8/index.ts
/** Wave 8's products as built-in packs (`../builtin-packs/define.ts`), in the order their scripts merge. */
var WAVE8_BUILTIN_PACKS = [
	AOA_BUILTIN_PACK,
	ICEMAN_BUILTIN_PACK,
	JUBILEE_BUILTIN_PACK,
	defineBuiltinPack({
		manifest: {
			id: "ncrawler",
			kind: "hero",
			name: NCRAWLER_PACK.name,
			product: NCRAWLER_PACK
		},
		cards: NCRAWLER_CARDS,
		encounterSets: NCRAWLER_ENCOUNTER_SETS,
		scenarios: NCRAWLER_SCENARIOS,
		decks: NCRAWLER_STARTER_DECKS,
		abilities: mergeRegistries(NIGHTCRAWLER_HERO_ABILITIES, NCRAWLER_ASPECT_BASIC, CRAZY_GANG)
	}),
	MAGNETO_BUILTIN_PACK
];
/**
* Every scripted ability in the wave 8 pool: every earlier wave's script, then each wave 8 pack's scripts
* (`WAVE8_BUILTIN_PACKS`; the wave has no reprint aliases to take out).
*/
var WAVE8_ABILITIES = mergeRegistries(WAVE7_ABILITIES, ...WAVE8_BUILTIN_PACKS.map((pack) => pack.abilities));
// ../cards/src/wave9/aos/aim-abduction.ts
var SCHEME_NAME = "Abduct Superhumans";
var SCHEME = named(SCHEME_NAME);
/** "If Abduct Superhumans is not in play, find it and put it into play." (the encounter deck is shuffled after a search) */
var findSchemeIfAbsent = () => ifThen(not(inPlay(SCHEME_NAME)), [
	selectCards("scheme", encounterCards(["deck", "discard"], query("sideScheme", { name: SCHEME_NAME }))),
	putIntoPlay(chosen("scheme")),
	shuffleEncounterDeck()
]);
/**
* Modular encounter set `a.i.m._abduction` (Agents of S.H.I.E.L.D.; docs/phase7-wave9.md section 3.20). Surge on the side
* scheme, its starting threat (2 per player) and the boost icons are data.
*
* **Reading of the order in 50080 and 50082.** Both print "If Abduct Superhumans is not in play, find it and put it into
* play" (50080 last, 50082 first). Nothing can be tucked under, or given threat on, a scheme that is not there, so
* 50080 finds the scheme before it tucks (otherwise the card would do nothing exactly when the set first appears).
* Putting a scheme into play is not revealing it: no surge.
*
* **A.I.M. Abductor (50080)**: When Revealed: the revealing player's ally with the most remaining hit points (they pick
* among a tie) is tucked under Abduct Superhumans. The tuck makes the ally leave play, so Abduct Superhumans's own Forced
* Interrupt places the threat and the acceleration token; this script places neither. Without an ally the player
* controls, 2 threat go on Abduct Superhumans.
*
* **Abduct Superhumans (50081)**: Forced Interrupt to any ally leaving play (defeat, discard, return to hand or deck):
* the ally ends tucked here instead, and threat equal to its printed cost goes here. "Then, place 1 acceleration token"
* follows only a tuck that happened: the threat is joined with "and", so an ally that cannot be tucked (Victory,
* Permanent, cannot leave play) still adds its threat but no token. When Defeated: each ally tucked here enters play
* ready and undamaged under its owner's control.
*
* **Nabbed! (50082)**: When Revealed: the revealing player discards from the top of their deck until an ally is
* discarded, which is tucked from the discard pile (it never was in play, so the Forced Interrupt does not answer); this
* script places threat equal to its printed cost and 1 acceleration token. With no ally in the deck, nothing is tucked
* and no threat is placed; the token still is (nothing printed ties it to the ally).
*
* Cards (3):
* - 50080 A.I.M. Abductor (minion)
* - 50081 Abduct Superhumans (side_scheme)
* - 50082 Nabbed! (treachery)
*/
var AIM_ABDUCTION = defineAbilities({
	"50080.when-revealed": whenRevealed(findSchemeIfAbsent(), ifThen(exists(query("ally", { controller: "you" })), [
		bindTargets("mostHp", superlative("highest", each(query("ally", { controller: "you" })), remainingHpOf(chosen("candidate")))),
		chooseTarget("victim", { inSlot: "mostHp" }, { chooser: firstPlayer }),
		tuckCards(cards(chosen("victim")), SCHEME)
	], placeThreat(2, SCHEME))),
	"50081.abduct-superhumans-forced-interrupt": forcedInterrupt(on.leavesPlay(query("ally")), replaceLeaveDestination({ tuckedUnder: self }), placeThreat(printedCostOf(eventTarget), self), andThen(addAccelerationToken(self))),
	"50081.when-defeated": whenDefeated(forEachCard("tucked", tuckedUnderRef(self), putIntoPlay(chosen("tucked"), ownerOf(chosen("tucked"))))),
	"50082.when-revealed": whenRevealed(findSchemeIfAbsent(), discardDeckUntil(query("ally"), "ally", you), tuckCards(cards(chosen("ally")), SCHEME), placeThreat(printedCostOf(chosen("ally")), SCHEME), addAccelerationToken(SCHEME))
});
// ../cards/src/wave9/aos/aim-science.ts
var SCIENTIST = "A.I.M. Scientist";
/**
* Modular encounter set `aim-science` (Agents of S.H.I.E.L.D.; docs/phase7-wave9.md sections 3.1, 3.33 and 3.35).
* Surge, Vulnerable (the engine's keyword rule, section 3.1), Patrol, Hinder 2 per hero, the acceleration icon on the
* Scientist and on Mad Science, and the boost icons are data.
*
* **A.I.M. Scientist (50083)**: cannot be attacked (by any attacker) while the engaged player is engaged with another
* minion.
*
* **A.I.M. Soldier (50084)**: When Revealed: find the Scientist and put it into play engaged with you; one already in
* play engages you instead (RRG 1.8 "Engage", p. 18), and then it did not enter play, so the threat goes on the main
* scheme just as when it is nowhere to be found. The encounter deck is shuffled after the search.
*
* **Mad Science (50085)**: each A.I.M. minion gains 1 acceleration icon.
*
* Cards (3):
* - 50083 A.I.M. Scientist (minion)
* - 50084 A.I.M. Soldier (minion)
* - 50085 Mad Science (side_scheme)
*/
var AIM_SCIENCE = defineAbilities({
	"50083.aim-scientist-constant": constant(rule({
		kind: "cannotAttack",
		target: { self: true },
		while: exists(query("minion", {
			engagedWithPlayer: engagedPlayerOf(self),
			self: false
		}))
	})),
	"50084.when-revealed": whenRevealed(ifThen(inPlay(SCIENTIST), [engage(named(SCIENTIST), you), placeThreat(1, theMainScheme)], [
		selectCards("scientist", encounterCards(["deck", "discard"], query("minion", { name: SCIENTIST }))),
		putIntoPlay(chosen("scientist"), you, { bind: "entered" }),
		shuffleEncounterDeck(),
		ifThen(valueEquals(varOf("entered.count"), 0), placeThreat(1, theMainScheme))
	])),
	"50085.mad-science-constant": constant(gainsIcon("acceleration", query("minion", { trait: trait("A.I.M.") })))
});
// ../cards/src/wave9/aos/aspect-basic.ts
var SHIELD$8 = trait("S.H.I.E.L.D.");
var TECH$4 = trait("TECH");
/** A Preparation card you control, as it leaves play (Practiced Plan). */
var YOUR_PREPARATION_CARD = {
	trait: trait("PREPARATION"),
	controller: "you"
};
/** "A Tech card" in a player's deck (any player card type). */
var TECH_CARD = { trait: TECH$4 };
/** The cost of Jemma Simmons and Leo Fitz: 2 less while your identity has the S.H.I.E.L.D. trait. */
var SHIELD_COST_BREAK = constant(costModifier({
	delta: -2,
	appliesTo: query("support", { self: true }),
	while: youHaveTrait(SHIELD$8),
	activeIn: "hand"
}));
/** "A S.H.I.E.L.D. support", whoever controls it. */
var SHIELD_SUPPORTS$1 = query("support", { trait: SHIELD$8 });
/** "S.H.I.E.L.D. cards you control" (Dum Dum Dugan, `sm` 27047's own query): any card type, identity included. */
var YOUR_SHIELD_CARDS = {
	trait: SHIELD$8,
	controller: "you"
};
/** A suit form upgrade (Assault / Stealth, 50035a/b), whoever controls it. */
var SUIT_FORMS = query("upgrade", printedForm("suit"));
/** True while no character you control lacks the S.H.I.E.L.D. trait: "if each of your characters has it". */
var EACH_OF_YOUR_CHARACTERS_IS_SHIELD = valueEquals(countOf(query("character", {
	controller: "you",
	withoutTrait: SHIELD$8
})), 0);
/** One unit of Super Spies: an all-purpose counter or a threat token, on a S.H.I.E.L.D. support or a suit form upgrade. */
var superSpiesPlacement = (n) => {
	const support = `support${n}`;
	const suit = `suit${n}`;
	return chooseOne(option("Place an all-purpose counter on a S.H.I.E.L.D. support", chooseTarget(support, SHIELD_SUPPORTS$1), addCounters("allPurpose", 1, chosen(support)), { when: exists(SHIELD_SUPPORTS$1) }), option("Place a threat token on a S.H.I.E.L.D. support", chooseTarget(support, SHIELD_SUPPORTS$1), placeThreat(1, chosen(support)), { when: exists(SHIELD_SUPPORTS$1) }), option("Place an all-purpose counter on a suit form upgrade", chooseTarget(suit, SUIT_FORMS), addCounters("allPurpose", 1, chosen(suit)), { when: exists(SUIT_FORMS) }), option("Place a threat token on a suit form upgrade", chooseTarget(suit, SUIT_FORMS), placeThreat(1, chosen(suit)), { when: exists(SUIT_FORMS) }));
};
/** One "give a status card of your choice" on the card in `slot`. */
var giveStatusOfChoice = (slot) => chooseOne(option("Stunned", giveStatus(chosen(slot), "stunned")), option("Confused", giveStatus(chosen(slot), "confused")), option("Tough", giveStatus(chosen(slot), "tough")));
/**
* Wave 9 scripting module `aos/aspect-basic` (docs/phase7-wave9.md section 8.4, 3.1, 3.6, 3.7, 3.10, 3.12, 3.35).
* `card-groups.ts` maps this module to the ids below; keep the two in step.
*
* **50012.victoria-hand-response**: "ready a S.H.I.E.L.D. support" (any player's, the text does not say "you control").
*
* **50013.slingshot-action**: a printed Action that works from the hand (`inHand`): spend an [energy] resource, choose a
* player, put her into play under that player's control; at the end of the phase, if she is still in play, return her
* to her owner's hand.
*
* **50015.agents-of-shield-constant**: "If each of your characters has the S.H.I.E.L.D. trait, this card gains:
* 'Interrupt: ...'" is the interrupt itself with a `while` on that condition ("this card gains" is an ability of the
* card, spec section 3.3). "When you reveal" is the revealing player (`playerIs: "controller"`).
*
* **50016 / 50017 / 50018 / 50019 / 50020**: Uses supports; the Uses counters are data, the cost of each action is
* exhausting and removing one counter. Removing the last one discards the card (RRG 1.8 "Uses", p. 46). The three
* vehicles' "choose a player" choices are made by the card's controller; The Circe's ally is put into play by the
* chosen player. The Pericles gives its two status cards to different kinds of card, so the ally-or-minion half is
* guarded by a `while` (an action with two required targets is only checked for its first at initiation).
*
* **50021.dum-dum-dugan-interrupt**: the same card as `sm` 27047 (a reprint under a new code): "exhaust up to 3" is a
* cost of 1 to 3 (RRG 1.8 "Cost", p. 14), so declining the interrupt is how to exhaust none.
*
* **50022**: "cannot defend" is a constant rule; the Forced Response asks whether to spend a [mental] resource and, if
* the player does not (or cannot), deals her ATK to the player's hero and removes her from the game.
*
* **50023.melinda-may-response**: looks at the top card of the encounter deck and may discard it.
*
* **50024.super-spies-action**: three placements, each an all-purpose counter or a threat token, each on a S.H.I.E.L.D.
* support or a suit form upgrade, any player's. Team-Up and "Max 1 per deck" are data.
*
* **50028.front-organization-interrupt**: "When an encounter card effect would discard a card you control, discard
* Front Organization instead of discarding that card." A replacement (RRG 1.8 "Replacement Effect", p. 37) on the
* discard of a card you control, heard only when an encounter card's effect is what discards it
* (`on.cardYouControlDiscarded({ by: "encounterCard" })`): a treachery's When Revealed, a Boost, a minion's or scheme's
* ability. Not offered for a player card's effect, a cost (RRG 1.8 "Cost", p. 13), a defeat by damage from any source
* ("Defeat", p. 15: the game discards the defeated ally, not the card that dealt the damage), an attachment going with
* its discarded host ("Leaves Play", p. 27) or a uses card emptied. There is no arrow, so discarding Front Organization
* is the replacement's effect, not a cost; it is optional (a plain Interrupt), and "you" is whoever controls it ("Play
* under any player's control" is data). Its own discard is not offered to it.
* **In play, in your hand and in your deck** (the owner's decision, spec §4.1 Q20 = B): the card says "a card you
* control", not "in play", and RRG 1.8 "Ownership and Control" (p. 31) has a player control "the cards in their own
* out-of-play areas (such as the hand, the deck, and the discard pile)". A card in play is heard as it leaves play
* (`cardLeavesPlay.by`), a card in your hand or deck as `cardBeingDiscarded`, and the replaced card stays where it
* was: in the hand, or on the deck in its place. A random discard from hand picks its card first; each card of
* "discard N cards" is its own discard, and Front Organization, discarded by the first it answers, is not offered
* the rest. The hand-size discard at the end of the phase is the game's rule, and "discard cards from the top of your
* deck until …" is not announced by the engine; neither is offered.
*
* **Second half (50047 to 50058).** Reprints under a new code alias the source card's script (checked against the
* source's data in the tests): Agent Coulson 50047 (`bkw` 08011), Quake 50048 (08012), Global Logistics 50049 (`sm`
* 27043), Under Surveillance 50053 (Core 06031's "Increase the target threat value" constant; the attach half is data),
* Sky-Destroyer 50057 (`sm` 27055).
*
* **50050.informant-interrupt**: "When a minion schemes" (the villain's scheme is not a minion's) with the activation
* removing threat instead of placing it (`modifyAttack({ removesThreat })`). No label: unlike Psychic Manipulation's
* "(thwart)", this is not a thwart.
*
* **50052.prism-dust-response**: "Hero Response (attack): After a minion enters play" (any minion, engaged with anyone,
* revealed or put into play): confuse it and deal 2 damage to it. A Vulnerable minion is discarded by the status
* before the damage lands (spec 3.1, engine rule), so it is not defeated.
*
* **50054.nick-fury-sr-forced-response**: the three modes are an option each; the end-of-round discard is part of the
* same Forced Response (queued whichever mode was chosen) and only discards him if he is still in play.
*
* **50055 / 50056**: the cost reduction is a hand-active cost modifier read while the playing player's identity has
* the S.H.I.E.L.D. trait. Jemma's resource ability generates [mental] for a Tech card only (`generatesFor`). Fitz's
* Alter-Ego Action searches the deck (only), may find nothing, and shuffles.
*
* **50051.intelligence-response**: "After a player is dealt an encounter card, discard Intelligence → look at each
* encounter card dealt to each player and the top card of the encounter deck. You may swap any number of those cards."
* "A player" is any player (`on.aPlayerIsDealtAnEncounterCard()`, `encounterCardDealt`), in either form (a plain
* Response). Each dealt card is a triggering condition, but the cards one step deals share one response window (RRG
* 1.8 "Triggering Condition", p. 45), so in step three it is offered once, after every player's card and the hazard
* cards are dealt and before any is revealed; a card ability's deal and a deck that ran out offer it too. So does the
* card the surge keyword deals (the owner's decision, spec §4.1 Q19 = B; RRG 1.8 "Surge", p. 42: the player "deals
* themself a facedown encounter card"): offered when that card is dealt, before it is revealed, and a card swapped
* into its place is the card the surge reveals. "Reveal the top card of the encounter deck" deals nothing and is not
* heard. Discarding it is the cost, so each copy answers one deal; the card prints no limit ("Max 1 per player" is
* data). The look and the swap are §3.12's `lookAtAndRearrange`: its controller alone sees the cards, every position
* keeps a card, and the arrangement that swaps nothing is allowed.
*
* **50058.practiced-plan-response**: "After you discard a Preparation card you control": a card you control leaving
* play to the discard pile (`cardLeavesPlay`, `to: discard`). Returns that card from the discard pile to your hand.
*
* **50014.organizational-support-interrupt**: "Interrupt: When you spend this card, exhaust up to 3 allies and/or
* supports you control that share a Trait with your identity -> generate the printed resources on each card exhausted
* this way." The card's own text as it is spent from hand (RRG 1.8 "Resource Card", p. 37), so it is `whenSpentGenerate`:
* used only by the payment entry that spends the card, the spender's cards pay it, and what it generates joins that
* payment and may overpay it ("Cost", p. 13). "Up to 3" is 1 to 3 (p. 14); "your identity" is the side that is up
* (`sharesTraitWith: identityOf(you)`), so Maria Hill's hero-side trait grant to her allies counts in hero form only.
*
* 50025 Energy, 50026 Genius and 50027 Strength print no ability (Max 1 per deck is data).
*
* Cards (29):
* - 50012 Victoria Hand (ally)
* - 50013 Slingshot (ally)
* - 50014 Organizational Support (resource)
* - 50015 Agents of S.H.I.E.L.D. (support)
* - 50016 Command Team (support)
* - 50017 The Circe (support)
* - 50018 The Bellerophon (support)
* - 50019 The Douglass (support)
* - 50020 The Pericles (support)
* - 50021 Dum Dum Dugan (ally)
* - 50022 Grant Ward (ally)
* - 50023 Melinda May (ally)
* - 50024 Super Spies (event)
* - 50025 Energy (resource)
* - 50026 Genius (resource)
* - 50027 Strength (resource)
* - 50028 Front Organization (support)
* - 50047 Agent Coulson (ally)
* - 50048 Quake (ally)
* - 50049 Global Logistics (event)
* - 50050 Informant (upgrade)
* - 50051 Intelligence (upgrade)
* - 50052 Prism Dust (upgrade)
* - 50053 Under Surveillance (upgrade)
* - 50054 Nick Fury, Sr. (ally)
* - 50055 Jemma Simmons (support)
* - 50056 Leo Fitz (support)
* - 50057 Sky-Destroyer (support)
* - 50058 Practiced Plan (upgrade)
*/
var AOS_ASPECT_BASIC = defineAbilities({
	"50012.victoria-hand-response": response(on.entersPlay("self"), chooseTarget("support", SHIELD_SUPPORTS$1), ready(chosen("support"))),
	"50013.slingshot-action": inHand(action({ cost: spend({ energy: 1 }) }, choosePlayer("controller"), putIntoPlay(self, chosenPlayer("controller")), atEndOfPhase(ifThen(exists({ self: true }), moveCards(cards(self), "hand"))))),
	"50014.organizational-support-interrupt": whenSpentGenerate(printedResourcesOf(query(["ally", "support"], { inSlot: "exhausted" })), { cost: exhaustCardsCost(query(["ally", "support"], { sharesTraitWith: identityOf(you) }), { max: 3 }) }),
	"50015.agents-of-shield-constant": interrupt({
		...when.encounterCardRevealed(),
		playerIs: "controller"
	}, {
		cost: exhaustThis,
		while: EACH_OF_YOUR_CHARACTERS_IS_SHIELD
	}, cancelRevealedCard(), andThen(revealEncounterCard(you))),
	"50016.command-team-action": action({ cost: [exhaustThis, removeCounter("command")] }, chooseTarget("ally", query("ally")), ready(chosen("ally"))),
	"50017.the-circe-action": action({ cost: [exhaustThis, removeCounter("deploy")] }, choosePlayer("player"), chooseCards("ally", zone("hand", chosenPlayer("player"), { filter: query("ally") }), {
		min: 1,
		max: 1,
		chooser: chosenPlayer("player")
	}), putIntoPlay(chosen("ally"), chosenPlayer("player"))),
	"50018.the-bellerophon-action": action({ cost: [exhaustThis, removeCounter("missile")] }, choosePlayerWithEngaged("player"), removeStatus(theVillain, "tough"), removeStatus(each(query("minion", { engagedWithPlayer: chosenPlayer("player") })), "tough"), dealDamage(3, theVillain), dealDamage(3, each(query("minion", { engagedWithPlayer: chosenPlayer("player") })))),
	"50019.the-douglass-action": action({ cost: [exhaustThis, removeCounter("operation")] }, removeThreat(2, each(query("scheme")), { ignoreCrisis: true })),
	"50020.the-pericles-action": action({
		cost: [exhaustThis, removeCounter("supply")],
		while: valueAtLeast(countOf(query(["ally", "minion"])), 1)
	}, chooseTarget("first", query(["hero", "villain"])), giveStatusOfChoice("first"), chooseTarget("second", query(["ally", "minion"])), giveStatusOfChoice("second")),
	"50021.dum-dum-dugan-interrupt": interrupt(on.basicPowerUsing("self"), { cost: exhaustCardsCost(YOUR_SHIELD_CARDS, {
		min: 1,
		max: 3,
		bind: "n"
	}) }, modifyBasicPower(varOf("n"))),
	"50022.grant-ward-constant": constant({ rules: [{
		kind: "cannotDefend",
		target: { self: true }
	}] }),
	"50022.grant-ward-forced-response": forcedResponse(on.youRevealEncounterCard(query("treachery")), chooseOne(option("Spend a [mental] resource", spendResources({ mental: 1 }, "paid")), option("Do not spend a resource")), ifThen(not(made("paid")), [takeDamage(statOf(self, "atk")), moveCards(cards(self), "removedFromGame")])),
	"50023.melinda-may-response": response(after.basicPowerUsed("self"), lookAt(encounterCards(["deck"], void 0, 1), { bind: "top" }), ifThen(valueAtLeast(varOf("top.count"), 1), chooseOne(option("Discard that card", discardEncounterCards(1)), option("Leave it on top")))),
	"50024.super-spies-action": heroAction(superSpiesPlacement(1), superSpiesPlacement(2), superSpiesPlacement(3)),
	"50047.agent-coulson-response": BKW_PACK_CARDS["08011.agent-coulson-response"],
	"50048.quake-response": BKW_PACK_CARDS["08012.quake-response"],
	"50049.global-logistics-action": SPIDER_MAN_MORALES_EVENTS["27043.global-logistics-action"],
	"50053.under-surveillance-constant": THOR_PACK_CARDS["06031.under-surveillance-constant"],
	"50057.sky-destroyer-response": SPIDER_MAN_MORALES_PRECON_PLAYER_CARDS["27055.sky-destroyer-response"],
	"50050.informant-interrupt": interrupt(on.enemySchemes(query("minion")), { cost: discardThis }, modifyAttack({ removesThreat: true })),
	"50052.prism-dust-response": heroResponse(on.entersPlay(query("minion")), {
		label: "attack",
		cost: discardThis,
		while: anyOf(refMatches(eventTarget, query("minion")), isStunned(yourIdentity))
	}, confuse(eventTarget), dealDamage(2, eventTarget)),
	"50054.nick-fury-sr-forced-response": forcedResponse(on.entersPlay("self"), chooseOne(option("Remove 3 threat from a scheme", removeThreatFromAScheme(3)), option("Draw 2 cards", draw(2)), option("Give a S.H.I.E.L.D. character a tough status card", chooseTarget("character", query("character", { trait: SHIELD$8 })), giveStatus(chosen("character"), "tough"), { when: exists(query("character", { trait: SHIELD$8 })) })), atEndOfRound(ifThen(exists({ self: true }), discard(self)))),
	"50055.jemma-simmons-constant": SHIELD_COST_BREAK,
	"50055.jemma-simmons-resource": resource({ mental: 1 }, {
		cost: exhaustThis,
		generatesFor: query([
			"ally",
			"event",
			"support",
			"upgrade"
		], { trait: TECH$4 })
	}),
	"50056.leo-fitz-constant": SHIELD_COST_BREAK,
	"50056.leo-fitz-action": alterEgoAction({ cost: exhaustThis }, chooseCards("found", zone("deck", you, { filter: TECH_CARD }), {
		min: 0,
		max: 1
	}), moveCards(cards(chosen("found")), "hand"), shuffleDeck()),
	"50028.front-organization-interrupt": interrupt(on.cardYouControlDiscarded({
		who: {
			controller: "you",
			self: false
		},
		by: "encounterCard"
	}), { would: true }, instead(discard(self))),
	"50051.intelligence-response": response(on.aPlayerIsDealtAnEncounterCard(), { cost: discardThis }, lookAtAndRearrange(anyOfCards(dealtEncounterCards(), encounterCards(["deck"], void 0, 1)))),
	"50058.practiced-plan-response": response({
		on: "cardLeavesPlay",
		targetIs: YOUR_PREPARATION_CARD,
		eventIs: { to: "discard" }
	}, { cost: discardThis }, moveCards(cards(eventTarget), "hand"))
});
// ../cards/src/wave9/aos/baron-zemo.ts
var BOARD_MEMBER$1 = trait("BOARD MEMBER");
var ELITE$5 = trait("ELITE");
/** "Board Member environment": the environment face only (every removal, 1B's Response). */
var BOARD_MEMBER_ENVIRONMENTS$1 = query("environment", { trait: BOARD_MEMBER$1 });
/** "Board Member card": either face, in play (50165b / 50166b, 50168b step 2). */
var BOARD_MEMBER_CARDS$1 = query([], { trait: BOARD_MEMBER$1 });
/** "Board Member attachment" (50169b). */
var BOARD_MEMBER_ATTACHMENTS$1 = query("attachment", { trait: BOARD_MEMBER$1 });
/** "A Board Member environment that has no secret counters on it" (50167b). */
var BARE_BOARD_MEMBER_ENVIRONMENTS = query("environment", {
	trait: BOARD_MEMBER$1,
	not: { hasCounter: "secret" }
});
var BARON_ZEMOS_SWORD = query("attachment", { name: "Baron Zemo's Sword" });
/** The two hidden evidence piles, dealt by 50167a Setup (docs/phase7-wave9.md section 3.29). */
var AIM_PILE = "aim";
var SHIELD_PILE = "shield";
/**
* "Forced Interrupt: When Baron Zemo would be defeated, reset his hit points to N instead. Remove 3 secret counters
* from among Board Member environments." The card says Forced Interrupt; MC50 p. 18 says Forced Response. The printed
* card wins (docs/phase7-wave9.md section 1, rules conflicts). The first player splits the removal (RRG 1.8 "First
* Player", p. 19; owner decision Q28 = A).
*/
var zemoForcedInterruptA = (to) => forcedInterrupt(on.defeated("self"), { would: true }, instead(resetHitPoints(self, { to })), removeCountersAmong("secret", 3, BOARD_MEMBER_ENVIRONMENTS$1, { chooser: firstPlayer }));
/**
* "[star] Forced Interrupt: When Baron Zemo activates against you, either place N secret counter(s) on a Board Member
* card or give Baron Zemo an additional boost card for this activation." The first player chooses, and
* names the card (a Board Member card is either face).
*/
var zemoForcedInterruptB = (counters) => forcedInterrupt(when.enemyActivates("self", { againstYou: true }), chooseOne(option(`Place ${counters} secret counter${counters === 1 ? "" : "s"} on a Board Member card`, chooseTarget("board", BOARD_MEMBER_CARDS$1, { chooser: firstPlayer }), addCounters("secret", counters, chosen("board"))), option("Give Baron Zemo an additional boost card for this activation", modifyAttack({ extraBoostCards: 1 }))));
/**
* "Place N secret counters on the Board Member environment with the fewest secret counters" (50170, 50172, 50176): a
* card holding none is the fewest, and a tie goes to the first player (RRG 1.8 "First Player", p. 19; docs/phase7-wave9.md
* section 3.27).
*/
var placeOnFewest = (counters) => [
	bindTargets("fewest", withFewestCounters(each(BOARD_MEMBER_ENVIRONMENTS$1), "secret")),
	chooseTarget("board", { inSlot: "fewest" }, { chooser: firstPlayer }),
	addCounters("secret", counters, chosen("board"))
];
/** "Remove 1[per_hero] secret counters from among Board Member environments" (the When Defeated of 50173 and 50174). */
var removePerHero = () => whenDefeated(removeCountersAmong("secret", perHero(1), BOARD_MEMBER_ENVIRONMENTS$1, { chooser: firstPlayer }));
/**
* The Sword's Hero Action: "Spend [physical][physical][physical] or [energy][energy][energy] -> remove 1 secret counter
* from a Board Member environment. Discard this card." The payment is the ability's own cost (`eitherCost`), so a player
* who can make neither is not offered it and cannot initiate it (RRG 1.8 "Cost", p. 13; "Initiating Abilities" step 5,
* p. 49). The environment must hold a counter to be targeted (RRG 1.8 "Target", p. 42).
*/
var swordAction = () => heroAction({ cost: eitherCost(spend({ physical: 3 }), spend({ energy: 3 })) }, chooseTarget("board", query("environment", {
	trait: BOARD_MEMBER$1,
	hasCounter: "secret"
})), removeCountersFrom(chosen("board"), "secret", 1), discard(self));
/**
* Baron Zemo, the scenario frame (MC50 pp. 18 to 19; docs/phase7-wave9.md sections 3.26, 3.29 (a) and (b), 4.1 Q1, Q28
* and Q30). The encounter cards 50170 to 50177 follow the frame below.
*
* **The villain**: each of the two cards (A for standard, B for expert) has a masked face, whose Forced Interrupt
* resets his hit points (12, 16) and removes 3 secret counters from among the Board Member environments, and an Unmasked
* face (the main scheme's 3A flips him, 50169a), whose Forced Interrupt makes each activation against a player cost
* either secret counters (1, 2) on a Board Member card or an additional boost card. Steady is data.
*
* **Zemo's Manipulations (50167a / 50167b)**: Setup deals the two hidden evidence piles (`aim`: one card of each kind;
* `shield`: the other six) and places 2 secret counters on each Board Member environment (the Setup keyword already put
* them into play). The Response is two independent offers to the first player: place 2 secret counters on a Board
* Member environment with none, to gain 2 cards from the `shield` pile (Q30 = A: not offered while the pile is empty);
* and advance to stage 2A. The campaign branches (docs/phase7-wave9.md section 3.75) are in the same scripts: in a
* campaign game (`inCampaign`) Setup deals no piles and places no counters (the log's envelopes and recorded counters
* arrive through the campaign definition) and the Response gains 1 card instead of 2.
*
* **The Accusation (50168a / 50168b)**: 2A asks the first player for a combination not crossed out. 2B's When Revealed
* is four steps in order: identify the mole (the `aim` pile turns faceup; no `revealHiddenPile` first), 1 secret
* counter on each Board Member card (either face) per wrong guess, 3 more on the accused when the accused is not the
* mole, advance to stage 3A. The four `-constant` refs the data lists are those numbered steps, not abilities.
*
* **Fighting Zemo (50169a / 50169b)**: 3A flips Zemo to his Unmasked face, resets his hit points to its printed value
* and finds Baron Zemo's Sword for him. 3B flips the mole (its environment face; the 2B penalties can already have
* flipped it) to its attachment face, which keeps its secret counters (Q1 = A), and places 1[per_hero] threat per
* secret counter on each Board Member attachment, one placement per attachment.
*
* **The encounter deck (50170 to 50177)**: the Sword's Forced Response answers an attack by its host that defeats a
* character; S.H.I.E.L.D. Agent's Forced Interrupt answers its own activation or defeat; Undermine Support taxes
* readying a support; both side schemes remove 1[per_hero] secret counters when defeated; Might Makes Right and The
* Ends Justify the Means finish with secret counters removed from among the Board Member environments (the first
* player splits them, Q28 = A). Reluctant Foe is the §3.30 hero-as-minion kit (below); `BARON_ZEMO_SKIPPED` is empty.
*
* Cards (11):
* - 50165a Baron Zemo (villain)
* - 50166a Baron Zemo (villain)
* - 50167a Zemo's Manipulations (main_scheme)
* - 50170 Baron Zemo's Sword (attachment)
* - 50171 Reluctant Foe (attachment)
* - 50172 S.H.I.E.L.D. Agent (minion)
* - 50173 Divided Loyalties (side_scheme)
* - 50174 Undermine Support (side_scheme)
* - 50175 Battle of Wits (treachery)
* - 50176 Might Makes Right (treachery)
* - 50177 The Ends Justify the Means (treachery)
*/
var BARON_ZEMO = defineAbilities({
	"50165a.baron-zemo-forced-interrupt": zemoForcedInterruptA(12),
	"50165b.baron-zemo-forced-interrupt": zemoForcedInterruptB(1),
	"50166a.baron-zemo-forced-interrupt": zemoForcedInterruptA(16),
	"50166b.baron-zemo-forced-interrupt": zemoForcedInterruptB(2),
	"50167a.setup": setup(ifThen(not(inCampaign), [dealHiddenPiles("executive_board_evidence", {
		onePerGroupTo: AIM_PILE,
		restTo: SHIELD_PILE
	})]), ifThen(not(inCampaign), [addCounters("secret", 2, each(BOARD_MEMBER_ENVIRONMENTS$1))])),
	"50167b.zemos-manipulations-response": response(on.phaseEnding("player"), { firstPlayerOnly: true }, ifThen(allOf(exists(BARE_BOARD_MEMBER_ENVIRONMENTS), valueAtLeast(hiddenPileCount(SHIELD_PILE), 1)), chooseOneBy(firstPlayer, option("Place 2 secret counters on a Board Member environment with none to gain 2 evidence cards", chooseTarget("environment", BARE_BOARD_MEMBER_ENVIRONMENTS, { chooser: firstPlayer }), addCounters("secret", 2, chosen("environment")), gainFromHiddenPile(SHIELD_PILE, ifElse(inCampaign, 1, 2))), option("Do not gain evidence"))), chooseOneBy(firstPlayer, option("Advance to stage 2A to make the accusation", advanceMainScheme({ to: { stageNumber: 2 } })), option("Do not advance"))),
	"50168a.when-revealed": whenRevealed(accuse(AOS_EVIDENCE_COMBINATIONS)),
	"50168b.when-revealed": whenRevealed(identifyMole(AIM_PILE, AOS_EVIDENCE_COMBINATIONS), addCounters("secret", accusationWrongGuesses, each(BOARD_MEMBER_CARDS$1)), ifThen(accusedWrong, addCounters("secret", 3, each(theAccused))), advanceMainScheme({ to: { stageNumber: 3 } })),
	"50168b.the-accusation-constant": coveredByEngineRule(),
	"50168b.the-accusation-constant-2": coveredByEngineRule(),
	"50168b.the-accusation-constant-3": coveredByEngineRule(),
	"50168b.the-accusation-constant-4": coveredByEngineRule(),
	"50169a.when-revealed": whenRevealed(flipCard(theVillain), resetHitPoints(theVillain), findCard(BARON_ZEMOS_SWORD, { attachTo: theVillain })),
	"50169b.when-revealed": whenRevealed(flipCard(each({
		...theMole,
		categories: ["environment"]
	}), { keepCounters: ["secret"] }), forEachCard("member", each(BOARD_MEMBER_ATTACHMENTS$1), placeThreat(product(perHero(1), countersOn(chosen("member"), "secret")), theMainScheme))),
	"50170.baron-zemos-sword-forced-response": forcedResponse({
		...on.enemyAttacks("host"),
		requireResults: { defeated: 1 }
	}, ...placeOnFewest(1)),
	"50170.baron-zemos-sword-action": swordAction(),
	"50172.shield-agent-forced-interrupt": forcedInterrupt(on.either(when.enemyActivates("self"), on.defeated("self")), ...placeOnFewest(1)),
	"50171.reluctant-foe-constant": constant(treatAttachedHeroAsMinion([ELITE$5]), gainsKeyword({ name: "villainous" }, { hostOfSelf: true }), gainsAbility("50171.when-defeated", { to: { hostOfSelf: true } })),
	"50171.when-defeated": whenDefeated(moveCards(cards(each(query("attachment", {
		name: "Reluctant Foe",
		host: self
	}))), "removedFromGame"), moveCards(cards(self), "removedFromGame")),
	"50171.when-revealed": whenRevealed(searchCollection(heroNoCharacterIsTitledAs, "hero"), putIntoPlayAsHost(chosen("hero"))),
	"50173.divided-loyalties-constant": constant(additionalPowerCost(query("ally"), [
		"attack",
		"thwart",
		"defend"
	], 1)),
	"50173.when-defeated": removePerHero(),
	"50174.undermine-support-constant": constant(additionalCostToReady(query("support"), 1)),
	"50174.when-defeated": removePerHero(),
	"50176.when-revealed-alter-ego": whenRevealedAlterEgo(...placeOnFewest(2)),
	"50176.when-revealed-hero": whenRevealedHero(enemyAttack(theVillain, {
		against: you,
		bind: "attack"
	}), ifThen(allOf(made("attack"), not(varAtLeast("attack.damage"))), removeCountersAmong("secret", 3, BOARD_MEMBER_ENVIRONMENTS$1, { chooser: firstPlayer }))),
	"50175.when-revealed": whenRevealed(enemyScheme(theVillain, { wouldPlaceThreat: [spendXResources({ mental: 1 }, eventAmount, "paid"), ifThen(made("paid"), [preventThreat(varOf("paid.amount")), removeCountersAmong("secret", varOf("paid.amount"), BOARD_MEMBER_ENVIRONMENTS$1, { chooser: firstPlayer })])] })),
	"50177.when-revealed": whenRevealed(chooseOne(option("Baron Zemo defeats the minion with the fewest remaining hit points and schemes", { when: exists(query("minion")) }, bindTargets("fewest", superlative("lowest", each(query("minion")), remainingHpOf(chosen("candidate")))), chooseTarget("minion", { inSlot: "fewest" }, { chooser: firstPlayer }), defeat(chosen("minion")), enemyScheme(theVillain)), option("Discard an ally or support you control to remove secret counters equal to its printed cost", { when: exists(query(["ally", "support"], { controller: "you" })) }, chooseTarget("card", query(["ally", "support"], { controller: "you" }), { chooser: firstPlayer }), discard(chosen("card")), removeCountersAmong("secret", printedCostOf(chosen("card")), BOARD_MEMBER_ENVIRONMENTS$1, { chooser: firstPlayer }))))
});
// ../cards/src/wave9/aos/batroc.ts
var ALERT_LEVEL = named("Alert Level");
var RESCUED_CAPTIVE = query("ally", { name: "Rescued Captive" });
var BATROC_VILLAIN = query("villain", { name: "Batroc" });
/** "If Alert Level is on its High side": false with no Alert Level in play. */
var alertIsHigh = () => hasTrait(ALERT_LEVEL, trait("HIGH"));
/**
* "Forced Interrupt: When Batroc would be defeated, reset his hit points to N instead. Then, remove 6 threat from the
* main scheme." The villain is never defeated (MC50 p. 4, "Non-Scaling Villain HP": the interrupt replaces the defeat),
* so nothing that reads a defeat answers. The removal is the villain's own (not a thwart, no crisis check) and can take
* the last threat of a stage (the stage's own "last threat removed" answer then advances it). The reset sets the printed
* number (8, 12 in expert mode), not his maximum (owner decision Q3 = A; no card of his scenario modifies his hit points).
*/
var batrocForcedInterrupt = (to) => forcedInterrupt(on.defeated("self"), { would: true }, instead(resetHitPoints(self, { to })), removeThreat(6, theMainScheme));
/** "[star] Forced Response: After Batroc attacks, place 1 threat on Alert Level." */
var batrocForcedResponse = () => forcedResponse(after.enemyAttacks("self"), placeThreat(1, ALERT_LEVEL));
/** Both faces of Alert Level: "Forced Response: After a character is defeated except by consequential damage, place 1 threat here." */
var alertForcedResponse = () => forcedResponse(on.defeated({ categories: [
	"ally",
	"minion",
	"identity"
] }, { consequential: false }), placeThreat(1, self));
/** Both faces of Alert Level: "Hero Action: Spend 1 resource of any type -> remove 1 threat from here." */
var alertAction = () => heroAction({ cost: spend(1) }, removeThreat(1, self));
/** "At least 4[per_hero] threat here": the threshold of both faces. */
var atAlertThreshold = () => threatAtLeast(self, perHero(4));
/**
* Batroc (MC50 p. 11; docs/phase7-wave9.md section 2.3, 3.5, 3.13 to 3.16), first half: the villain 50086a (standard,
* 8 hit points) and 50086b (expert, 12; hit points are fixed, not per player), the three main scheme stages
* 50087a/b to 50089a/b and the Alert Level environment 50090a/b. Second half: see "Second half" below.
*
* **Stage advances.** "When the last threat is removed from this scheme" is scripted as a forced response to the
* removal (`on.lastThreatRemoved`), the reading `gmw/escape-the-museum.ts` documents: the removal must have applied
* before "the last threat" is true. Stage 1 and 2 are left that way, never by completion (`completionLoses` is data).
* Stage 2B puts a set-aside Rescued Captive into play exhausted under a player the first player chooses, then the
* first player chooses between advancing and 3[per_hero] threat more. With no captive left set aside none enters.
* Stage 3B redirects every enemy attack to a Rescued Captive the first player chooses (a state check ends the game
* with none in play, and a win at no threat).
*
* **Alert Level.** Threat on an environment is only tokens (section 3.7 (a)). Both faces hold threat, flip at 4
* [per_hero] (Low) or lose the game at it (High), and gain threat from any ally or minion defeated except by its own
* consequential damage. The flip keeps every token (RRG "Flip", p. 20) and is not a reveal.
*
* **Second half** (50091 to 50097). Vulnerable on the Embassy Guard / Patrol is the engine's keyword rule (section 3.1),
* so a stun or a confuse discards them without a defeat: their When Defeated and Alert Level do not answer. Their
* High-side surge / incite 1 is a constant keyword grant to the card itself, `while` Alert Level shows its High trait
* (a revealed minion has it before it enters play). Rescued Captive does not count against the ally limit and no card
* ability removes it (damage still defeats it, Victory -1). Heightened Reflexes: the interrupt to damage Batroc would
* take prevents 2 and removes a leap counter; its boost attaches it to Batroc, and a card attached from out of play
* enters play by it, so it arrives with its 4 leap counters. Leaping Kick: the first player picks among the allies tied
* for the most remaining hit points (RRG "First Player", p. 19); the attack is an ordinary enemy attack on that ally,
* so Batroc's own "After Batroc attacks" answers it (owner decision Q5 = A). Security Cameras (Hero) resolves once per
* character the player controls (`forEachCard`), each exhausted or paid for with threat on Alert Level.
*
* Cards (10):
* - 50086a Batroc (villain)
* - 50087a Infiltrate A.I.M. Island Embassy (main_scheme)
* - 50090a Alert Level (environment)
* - 50091 Rescued Captive (ally)
* - 50092 Heightened Reflexes (attachment)
* - 50093 Embassy Guard (minion)
* - 50094 Embassy Patrol (minion)
* - 50095 Commandeer Security Office (side_scheme)
* - 50096 Leaping Kick (treachery)
* - 50097 Security Cameras (treachery)
*/
var BATROC$1 = defineAbilities({
	"50086a.batroc-forced-response": batrocForcedResponse(),
	"50086a.batroc-forced-interrupt": batrocForcedInterrupt(8),
	"50086b.batroc-forced-response": batrocForcedResponse(),
	"50086b.batroc-forced-interrupt": batrocForcedInterrupt(12),
	"50087a.setup": setup(selectCards("alert", encounterCards(["deck"], { name: "Alert Level" })), putIntoPlay(chosen("alert"), firstPlayer), shuffleEncounterDeck(), ifThen(inMode("expert"), placeThreat(perHero(2), ALERT_LEVEL))),
	"50087b.infiltrate-aim-island-embassy-forced-interrupt": forcedResponse(on.lastThreatRemoved("self"), advanceMainScheme({ to: { stageNumber: 2 } })),
	"50088b.locate-missing-person-forced-interrupt": forcedResponse(on.lastThreatRemoved("self"), selectCards("captive", encounterSetAside({ name: "Rescued Captive" }, { random: 1 })), choosePlayer("controller", firstPlayer), putIntoPlay(chosen("captive"), chosenPlayer("controller")), exhaust(chosen("captive")), chooseOneBy(firstPlayer, option("Advance to stage 3A", advanceMainScheme({ to: { stageNumber: 3 } })), option("Do not advance: place 3[per_hero] threat here", placeThreat(perHero(3), self)))),
	"50089a.when-revealed": whenRevealed(ifThen(hasTrait(ALERT_LEVEL, trait("HIGH")), dealEncounterCard(eachPlayer), [removeThreat(threatOn(ALERT_LEVEL), ALERT_LEVEL), flipCard(ALERT_LEVEL)]), ifThen(inMode("expert"), placeThreat(perHero(2), ALERT_LEVEL))),
	"50089b.extract-captives-constant": constant(gainsKeyword({ name: "quickstrike" }, query("minion"), { while: inMode("expert") })),
	"50089b.extract-captives-forced-interrupt": forcedInterrupt({ on: "enemyAttack" }, ifThen(exists(RESCUED_CAPTIVE), [chooseTarget("captive", RESCUED_CAPTIVE, { chooser: firstPlayer }), retargetAttack(chosen("captive"))])),
	"50089b.extract-captives-constant-2": stateCheck(not(threatAtLeast(self, 1)), endGame("win")),
	"50089b.extract-captives-constant-3": stateCheckFromEntering(not(exists(RESCUED_CAPTIVE)), endGame("loss")),
	"50090a.alert-level-constant": stateCheck(atAlertThreshold(), removeThreat(threatOn(self), self), flipCard(self)),
	"50090a.alert-level-forced-response": alertForcedResponse(),
	"50090a.alert-level-action": alertAction(),
	"50090b.alert-level-constant": constant(gets("sch", 1, BATROC_VILLAIN), gets("atk", 1, BATROC_VILLAIN)),
	"50090b.alert-level-constant-2": stateCheck(atAlertThreshold(), endGame("loss")),
	"50090b.alert-level-forced-response": alertForcedResponse(),
	"50090b.alert-level-action": alertAction(),
	"50091.rescued-captive-constant": constant(excludedFromAllyLimit({ self: true }), cannotLeavePlay({ self: true }, { by: "cardAbilities" })),
	"50091.rescued-captive-action": heroAction({ cost: exhaustThis }, removeThreat(perHero(1), theMainScheme)),
	"50092.heightened-reflexes-forced-interrupt": forcedInterrupt(on.damage("host"), preventDamage(2), removeCountersFrom(self, "leap", 1)),
	"50092.boost": boost(attachCard(self, theVillain)),
	"50093.embassy-guard-constant": constant(gainsKeyword({ name: "surge" }, { self: true }, { while: alertIsHigh() })),
	"50093.when-defeated": whenDefeated(placeThreat(1, ALERT_LEVEL)),
	"50094.embassy-patrol-constant": constant(gainsKeyword({
		name: "incite",
		value: 1
	}, { self: true }, { while: alertIsHigh() })),
	"50094.when-defeated": whenDefeated(placeThreat(1, ALERT_LEVEL)),
	"50095.when-revealed": whenRevealed(ifThen(alertIsHigh(), addAccelerationToken(self))),
	"50095.when-defeated": whenDefeated(removeThreat(perHero(1), ALERT_LEVEL)),
	"50096.when-revealed-alter-ego": whenRevealedAlterEgo(enemyScheme(theVillain)),
	"50096.when-revealed-hero": whenRevealedHero(ifThen(exists(query("ally")), [
		bindTargets("mostHp", superlative("highest", each(query("ally")), remainingHpOf(chosen("candidate")))),
		chooseTarget("victim", { inSlot: "mostHp" }, { chooser: firstPlayer }),
		enemyAttack(theVillain, {
			targetCharacter: chosen("victim"),
			keywords: ["overkill"]
		})
	], enemyAttack(theVillain, { against: you }))),
	"50097.when-revealed-alter-ego": whenRevealedAlterEgo(removeThreat(1, ALERT_LEVEL), surge()),
	"50097.when-revealed-hero": whenRevealedHero(forEachCard("character", each(query("character", { controller: "you" })), chooseOne(option("Exhaust that character", { when: exists(query("character", {
		inSlot: "character",
		exhausted: false
	})) }, exhaust(chosen("character"))), option("Place 1 threat on Alert Level (2 on its High side)", placeThreat(ifElse(alertIsHigh(), 2, 1), ALERT_LEVEL)))))
});
// ../cards/src/wave9/aos/batrocs-brigade.ts
var MERCENARY = trait("MERCENARY");
var ELITE$4 = trait("ELITE");
var WEAPON$1 = trait("WEAPON");
var MERCENARY_MINION = query("minion", { trait: MERCENARY });
/**
* Modular encounter set `batrocs_brigade` (Agents of S.H.I.E.L.D.; docs/phase7-wave9.md sections 3.1, 3.20, 3.33 and
* 3.35). Surge, Vulnerable (the engine's keyword rule, section 3.1), boost icons, the unique icons and the side
* scheme's starting threat are data.
*
* **Machete (50098)**: his attacks gain piercing. When Defeated: he is shuffled into the encounter deck. A Vulnerable
* discard (a stun or a confuse) is not a defeat, so that ability does not resolve and he goes to the discard pile.
*
* **Rapido (50099)**: his attacks gain ranged and deal indirect damage. When Revealed and Boost: deal 1 damage to each
* character you control (in a Boost, "you" is the player the activation is against).
*
* **Zaran (50100)**: When Revealed: tuck a Weapon upgrade you control under him (the player chooses among several),
* otherwise the top card of your deck, faceup (RRG 1.8 "Tuck", p. 45). He gets +X ATK, X the printed cost of the card
* tucked under him (read live; an event, a card with no cost or nothing tucked is 0).
*
* **Batroc's Brigade (50101)**: each minion gains toughness, so a minion revealed while this is in play enters play
* with a tough status card; When Revealed gives each enemy in play one. Hero Interrupt: when you reveal a non-Elite
* minion, spend 3 resources of any type to cancel its effects and discard it.
*
* **Soldiers of Fortune (50102)**: When Revealed: choose to spend 3 resources of any type (an option only a player who
* can pay may choose, Q51 of docs/phase7-wave6.md) or to find a Mercenary minion and reveal it (the player picks among
* the Mercenaries in play, the encounter deck and its discard pile; the deck is shuffled after); a Mercenary already in
* play engages you instead, which is not entering play, so this card gains surge unless a minion entered play (the
* minion count is read before and after). Boost: either spend 1 resource of any type or this card gains 3 boost icons.
*
* Cards (5):
* - 50098 Machete (minion)
* - 50099 Rapido (minion)
* - 50100 Zaran (minion)
* - 50101 Batroc's Brigade (side_scheme)
* - 50102 Soldiers of Fortune (treachery)
*/
var BATROCS_BRIGADE = defineAbilities({
	"50098.machete-constant": constant(attacksGainKeywords(["piercing"], { attacker: { self: true } })),
	"50098.when-defeated": whenDefeated(moveCards(cards(self), "encounterDeckShuffle")),
	"50099.rapido-constant": constant(attacksGainKeywords(["ranged"], { attacker: { self: true } }), rule({
		kind: "attacksDealIndirectDamage",
		attacker: { self: true }
	})),
	"50099.when-revealed": whenRevealed(dealDamage(1, each(query("character", { controller: "you" })))),
	"50099.boost": boost(dealDamage(1, each(query("character", { controller: "you" })))),
	"50100.zaran-constant": constant(gets("atk", printedCostOf(tuckedUnderRef(self)), { self: true })),
	"50100.when-revealed": whenRevealed(ifThen(exists(query("upgrade", {
		controller: "you",
		trait: WEAPON$1
	})), [chooseTarget("weapon", query("upgrade", {
		controller: "you",
		trait: WEAPON$1
	}), { chooser: firstPlayer }), tuckCards(cards(chosen("weapon")), self)], tuckCards(topOfDeck(1, you), self))),
	"50101.batrocs-brigade-constant": constant(gainsKeyword({ name: "toughness" }, query("minion"))),
	"50101.when-revealed": whenRevealed(giveTough(each(query("enemy")))),
	"50101.batrocs-brigade-interrupt": heroInterrupt(on.encounterCardRevealed(query("minion", { withoutTrait: ELITE$4 })), { cost: spend(3) }, cancelRevealedCard()),
	"50102.when-revealed": whenRevealed(chooseOne(option("Spend 3 resources of any type", spendResources({ generic: 3 }, "paid")), option("Find a Mercenary minion and reveal it", setVar("minionsBefore", countOf(query("minion"))), chooseCards("mercenary", anyOfCards(cards(each(MERCENARY_MINION)), encounterCards(["deck", "discard"], MERCENARY_MINION)), {
		min: 1,
		max: 1
	}), revealCard(chosen("mercenary"), you), shuffleEncounterDeck(), ifThen(valueAtMost(countOf(query("minion")), varOf("minionsBefore")), surge())))),
	"50102.boost": boost(chooseOne(option("Spend 1 resource of any type", spendResources({ generic: 1 }, "paid")), option("This card gains 3 boost icons", adjustBoostCount(3))))
});
// ../cards/src/wave9/aos/black-widow.ts
/** The id of the ability Night Vision Goggles gives other cards: in the registry, listed on no card (section 3.3). */
var GOGGLES_GRANTED_PREPARATION = "50070.night-vision-goggles-granted-preparation";
/** The id of the ability Automated Defenses gives other cards: in the registry, listed on no card (section 3.3). */
var DEFENSES_GRANTED_PREPARATION = "50074.automated-defenses-granted-preparation";
/**
* "When a character you control attacks Black Widow" (hero or ally, basic or labeled): the attack event's target is her.
* The attacker must be a player's: an enemy's attack on her (`enemyAttacksEnemy`, which "when this card is attacked"
* also hears: `patternHearsKind`) is by no player's character.
*/
var ATTACKS_BLACK_WIDOW = {
	on: "attack",
	selfIs: "target",
	sourceIs: { not: { controller: "encounter" } }
};
/**
* "Remove 1 threat from the main scheme → discard the top card of the encounter deck and resolve each 'Preparation'
* ability on that card." The removal is the villain's own, not a thwart, and is not stopped by a crisis icon (RRG 1.8
* "Crisis Icon", p. 14: abilities on encounter cards are not affected). If no threat is removed the rest of the ability
* does not resolve (MC50 p. 9). The attacking player discards and resolves.
*/
var forcedInterruptOnAttack = () => forcedInterrupt(ATTACKS_BLACK_WIDOW, removeThreat(1, theMainScheme, { bind: "removed" }), ifThen(varAtLeast("removed.amount", 1), [discardEncounterCards(1, { bind: "top" }), resolvePreparationsOf(chosen("top"), {
	bind: "prep",
	player: eventPlayer
})]));
/**
* Black Widow's villain set (MC50 pp. 8-9; docs/phase7-wave9.md sections 3.2, 3.3 and 3.4), first half: the villain
* (50064 to 50066, one record with three stages), The Widow's Web (50067a/b) and the four attachments (50068 to
* 50071). Hit points, ATK/SCH, keywords, boost icons and the Gauntlet's +1 ATK / Night Vision Goggles' +1 SCH are data.
*
* **Black Widow I-III**: a Forced Interrupt to any attack on her; the three stages behave alike (stage I's "ignoring any
* crisis icons" is a reminder, see above). Stages II and III place 2 and 3 per hero threat on the main scheme when
* revealed.
*
* **The Widow's Web**: Setup: each player searches the encounter deck for a minion and puts it into play engaged with
* them (not revealed), in player order, then one shuffle. The acceleration is X per hero, X the villain's stage number
* (`printedX`).
*
* **Attachments**: "Preparation" is a label of its own, resolved only by the villain's interrupt, never as a boost.
* The Gauntlet attaches itself to the villain from the discard pile; Grappling Hook has the attacker discard an event
* from hand; Night Vision Goggles attach themselves and give every encounter card that prints no Preparation a granted
* one (`GOGGLES_GRANTED_PREPARATION`, registry-only); Stun Net attaches to the attacking character after the attack.
*
* Cards (14):
* - 50064 Black Widow (villain)
* - 50067a The Widow's Web (main_scheme)
* - 50068 Black Widow's Gauntlet (attachment)
* - 50069 Grappling Hook (attachment)
* - 50070 Night Vision Goggles (attachment)
* - 50071 Stun Net (attachment)
* - 50072 A.I.M. Commando (minion)
* - 50073 A.I.M. Grunt (minion)
* - 50074 Automated Defenses (side_scheme)
* - 50075 Destroy Evidence (side_scheme)
* - 50076 Attacrobatics (treachery)
* - 50077 Covert Ops (treachery)
* - 50078 Dance of Death (treachery)
* - 50079 Widow's Bite (treachery)
*/
var BLACK_WIDOW$1 = defineAbilities({
	"50064.black-widow-forced-interrupt": forcedInterruptOnAttack(),
	"50065.when-revealed": whenRevealed(placeThreat(perHero(2), theMainScheme)),
	"50065.black-widow-forced-interrupt": forcedInterruptOnAttack(),
	"50066.when-revealed": whenRevealed(placeThreat(perHero(3), theMainScheme)),
	"50066.black-widow-forced-interrupt": forcedInterruptOnAttack(),
	"50067a.setup": setup(forEachPlayerInChosenOrder(eachPlayer, chooseCards("minion", encounterCards(["deck"], query("minion")), {
		min: 1,
		max: 1,
		chooser: thatPlayer
	}), putIntoPlay(chosen("minion"), thatPlayer)), shuffleEncounterDeck()),
	"50067b.the-widows-web-constant": constant(gets("acceleration", product(villainStageNumberOf(theVillain), perHero(1)), { self: true }, { setBase: true })),
	"50068.black-widows-gauntlet-constant": constant(gainsKeyword({
		name: "retaliate",
		value: 1
	}, {
		categories: ["villain"],
		hostOfSelf: true
	})),
	"50068.black-widows-gauntlet-response": heroResponse(on.attacks({ categories: ["identity", "ally"] }, {
		byYou: true,
		target: { hostOfSelf: true }
	}), ifThen(not(attackResolvedLabeled("preparation")), discard(self))),
	"50068.preparation": preparation(attachCard(self, theVillain)),
	"50069.grappling-hook-forced-interrupt": forcedInterrupt({
		on: "cardBeingPlayed",
		targetIs: query("event")
	}, cancelIt(), andThen(discard(self))),
	"50069.preparation": preparation(discardFromHand(1, you, { filter: query("event") })),
	"50070.night-vision-goggles-constant": constant(grantsPreparation(GOGGLES_GRANTED_PREPARATION)),
	[GOGGLES_GRANTED_PREPARATION]: preparation(modifyAttack({ preventAllDamage: true }), discard(grantingCard)),
	"50070.preparation": preparation(attachCard(self, theVillain)),
	"50071.stun-net-constant": constant(rule({
		kind: "cannotAttack",
		target: query("enemy"),
		attacker: { hostOfSelf: true }
	})),
	"50071.stun-net-action": heroAction({
		cost: exhaustCardsCost(query(["identity", "ally"])),
		triggerableBy: eachPlayer
	}, discard(self)),
	"50071.preparation": preparation(atEndOfAttack(attachCard(self, eventSource))),
	"50072.preparation": preparation(atEndOfAttack(putIntoPlay(self, you))),
	"50073.preparation": preparation(putIntoPlay(self, you), retargetPlayerAttack(self)),
	"50074.automated-defenses-constant": constant(grantsPreparation(DEFENSES_GRANTED_PREPARATION)),
	[DEFENSES_GRANTED_PREPARATION]: preparation(dealDamage(1, eventSource)),
	"50075.destroy-evidence-constant": constant(gainsKeywordX("incite", 1, encounterCard({ self: false }))),
	"50076.when-revealed": whenRevealed(ifThen(isAlterEgo(), changeForm(you, "hero")), enemyAttack(theVillain, {
		against: you,
		extraBoostCards: 1
	})),
	"50076.preparation": preparation(modifyAttack({
		preventAllDamage: true,
		bind: "prevented"
	}), ifThen(inMode("expert"), atEndOfAttack(dealDamage(attackPreventedAmount("prevented"), eventSource)))),
	"50077.when-revealed": whenRevealed(confuse(yourIdentity), enemyScheme(theVillain, { against: you })),
	"50077.preparation": preparation(placeThreat(1, each(query(["mainScheme", "sideScheme"])))),
	"50078.when-revealed": whenRevealed(chooseTarget("first", query("character", { controller: "you" }), { chooser: firstPlayer }), dealDamage(1, chosen("first")), chooseTarget("second", query("character", {
		controller: "you",
		excluding: chosen("first")
	}), { chooser: firstPlayer }), dealDamage(2, chosen("second")), chooseTarget("third", {
		...query("character", {
			controller: "you",
			excluding: chosen("first")
		}),
		not: { not: { excluding: chosen("second") } }
	}, { chooser: firstPlayer }), dealDamage(3, chosen("third"))),
	"50078.preparation": preparation(dealDamage(1, each(query("character", { controller: "you" })))),
	"50079.when-revealed": whenRevealed(setVar("bite", ifElse(isStunned(yourIdentity), 2, 1)), stun(yourIdentity), takeDamage(varOf("bite"))),
	"50079.preparation": preparation(atEndOfAttack(stun(eventSource)))
});
// ../cards/src/wave9/aos/campaign/executive-board-evidence.ts
/** "A Board Member environment": the environment face only, the card the cost puts its counter on. */
var BOARD_MEMBER_ENVIRONMENTS = query("environment", { trait: trait("BOARD MEMBER") });
/**
* The nine evidence cards, by card id: the aspect and the card type each one's Setup names (MC50 p. 6; docs/phase7-wave9.md
* section 1.16 item 2). Means are allies, motives upgrades and opportunities supports; the aspects run Protection,
* Justice, Aggression within each.
*/
var EVIDENCE_SETUPS = {
	"50185": {
		aspect: "protection",
		type: "ally"
	},
	"50186": {
		aspect: "justice",
		type: "ally"
	},
	"50187": {
		aspect: "aggression",
		type: "ally"
	},
	"50188": {
		aspect: "protection",
		type: "upgrade"
	},
	"50189": {
		aspect: "justice",
		type: "upgrade"
	},
	"50190": {
		aspect: "aggression",
		type: "upgrade"
	},
	"50191": {
		aspect: "protection",
		type: "support"
	},
	"50192": {
		aspect: "justice",
		type: "support"
	},
	"50193": {
		aspect: "aggression",
		type: "support"
	}
};
var article = (aspect) => aspect === "aggression" ? "an" : "a";
/**
* An evidence card's Setup (MC50 pp. 6 and 11 to 19; docs/phase7-wave9.md section 3.77), as the effects the campaign's
* `evidenceSetup` instruction resolves after mulligans, once for each card in the log's `evidence` in the order gained:
*
* "Each player may add 1 secret counter to a Board Member environment to search their collection for a different
* <Aspect> <type> and shuffle it into their deck. Each player may add 1 threat to the main scheme to search their deck
* for <a> <Aspect> <type> and add it to their hand. (Shuffle.)"
*
* Two sentences, each "each player": the first is offered to every player in player order, then the second. Each offer
* is the player's to take or decline (a "may" with a cost). The first needs a Board Member environment in play to put
* the counter on and is not offered without one; its counter can flip that environment (the card's own state check),
* and a third flip ends the game before the search. A search may find nothing (RRG 1.8 "Search", p. 39), and the cost
* stays paid. "A different" is a title not among the searching player's own cards (owner decision Q12 = A); a linked
* card is left out of every collection search by the engine (ruling August 3, 2026 - Ruling 4).
*/
var evidenceSetupEffects = (aspect, type) => {
	const label = `${aspect[0].toUpperCase()}${aspect.slice(1)} ${type}`;
	const inDeck = query(type, { aspect });
	return [forEachPlayerInChosenOrder(eachPlayer, chooseOneBy(thatPlayer, option(`Add 1 secret counter to a Board Member environment to search your collection for a different ${label} and shuffle it into your deck`, { when: exists(BOARD_MEMBER_ENVIRONMENTS) }, chooseTarget("board", BOARD_MEMBER_ENVIRONMENTS, { chooser: thatPlayer }), addCounters("secret", 1, chosen("board")), searchCollection({
		categories: [type],
		aspects: [aspect],
		...aDifferentCard
	}, "found", thatPlayer), moveCards({
		kind: "ref",
		ref: chosen("found")
	}, "deckShuffle")), option("Do not add a secret counter"))), forEachPlayerInChosenOrder(eachPlayer, chooseOneBy(thatPlayer, option(`Add 1 threat to the main scheme to search your deck for ${article(aspect)} ${label} and add it to your hand`, placeThreat(1, theMainScheme), chooseCards("fetched", zone("deck", thatPlayer, { filter: inDeck }), {
		min: 0,
		max: 1,
		chooser: thatPlayer
	}), moveCards({
		kind: "ref",
		ref: chosen("fetched")
	}, "hand"), shuffleDeck(thatPlayer)), option("Do not add a threat")))];
};
/** The Setup effect list of one evidence card, by card id (`"50186"`). */
var evidenceSetupOf = (id) => {
	const named = EVIDENCE_SETUPS[id];
	if (!named) throw new Error(`${id} is not an evidence card of the Executive Board`);
	return evidenceSetupEffects(named.aspect, named.type);
};
/**
* Executive Board Evidence (Agents of S.H.I.E.L.D.; docs/phase7-wave9.md section 3.77, module
* `aos/campaign/executive-board-evidence`). Each of the nine cards prints one "Setup:" ability that applies in the
* campaign only: a card is never in play, so the campaign's `evidenceSetup` instruction resolves `evidenceSetupOf(id)`,
* and the registry entries `50185.setup` to `50193.setup` hold the same lists so the coverage guard counts them. In a
* standalone Baron Zemo game the cards sit in hidden piles and are never in play: MC50 p. 18 says to ignore the text,
* and the engine resolves a Setup ability only of the cards that are put in play (the tests pin that no offer is made).
*
* Cards (9):
* - 50185 Medical Records (evidence)
* - 50186 Wiretap (evidence)
* - 50187 Security Scanner (evidence)
* - 50188 Money (evidence)
* - 50189 Blackmail (evidence)
* - 50190 Ideology (evidence)
* - 50191 Security Clearance (evidence)
* - 50192 Travel (evidence)
* - 50193 Authority (evidence)
*/
var EXECUTIVE_BOARD_EVIDENCE = defineAbilities(Object.fromEntries(Object.keys(EVIDENCE_SETUPS).map((id) => [`${id}.setup`, setup(...evidenceSetupOf(id))])));
// ../cards/src/wave9/aos/executive-board.ts
var BOARD_MEMBER = trait("BOARD MEMBER");
/** "Each Board Member card": either face, in play (the environments and the attachments). */
var BOARD_MEMBER_CARDS = query([], { trait: BOARD_MEMBER });
/** "Board Member attachments". */
var BOARD_MEMBER_ATTACHMENTS = query("attachment", { trait: BOARD_MEMBER });
/**
* "If there are 4 or more secret counters here (3 or more instead in expert mode), flip this card." The flip puts the
* attachment face up attached to the villain (its `attachesTo` and `statModifiers` are data). Owner answer Q1 = A: the
* secret counters stay on the card through the flip, though RRG 1.8 "Flip" (p. 20) discards every token on a change of
* card type; `AOS_BOARD_MEMBER_LOG.secretsStayOnFlip` keeps that decision in one place.
*/
var flipAtSecrets = () => stateCheck(valueAtLeast(countersOn(self, "secret"), ifElse(inMode("expert"), AOS_BOARD_MEMBER_LOG.flipAtSecrets.expert, AOS_BOARD_MEMBER_LOG.flipAtSecrets.standard)), flipCard(self, { keepCounters: AOS_BOARD_MEMBER_LOG.secretsStayOnFlip ? [AOS_BOARD_MEMBER_LOG.counter] : [] }));
/** "If there are 3 Board Member attachments in play, the players lose the game." */
var lossAtThree = () => stateCheck(valueAtLeast(countOf(BOARD_MEMBER_ATTACHMENTS), AOS_BOARD_MEMBER_LOG.attachmentsToLose), endGame("loss", "cardAbility"));
/** "After a secret counter is placed here": a forced response answering the placing once (RRG 1.8 "Forced Response"). */
var afterSecretPlacedHere = on.countersPlaced("secret", "self");
/**
* "Place 1 secret counter on each Board Member card. You may spend X [type] resources to prevent X of these counters
* from being placed." The revealing player chooses X once, from 0 to the number of Board Member cards and no more than
* the resources of the type they could pay, and pays X in one payment (`spendXResources`), so a card that generates
* two of the type covers 2. They then name the X cards that get no counter (no question when X is every card), and
* each other Board Member card gets its counter, one card at a time. A player with nothing of the type to spend is
* not asked (docs/phase7-wave9.md section 3.28).
*/
var placeSecrets = (type) => [spendXResources({ [type]: 1 }, countOf(BOARD_MEMBER_CARDS), "prevented"), ifThen(not(valueAtLeast(varOf("prevented.amount"), countOf(BOARD_MEMBER_CARDS))), [ifThen(made("prevented"), chooseTarget("spared", BOARD_MEMBER_CARDS, { count: varOf("prevented.amount") })), forEachCard("member", each(query([], {
	trait: BOARD_MEMBER,
	excluding: chosen("spared")
})), addCounters("secret", 1, chosen("member")))])];
/**
* S.H.I.E.L.D. Executive Board (Agents of S.H.I.E.L.D.; docs/phase7-wave9.md sections 3.26 to 3.28, owner answers Q1
* and Q11 of section 4.1). Setup, Permanent, Incite 1, the attachment faces' "Attach to the villain" and their stat
* boxes (+1 ATK, +1 SCH, +1 ATK) are data.
*
* **Board Member environments (50181a to 50183a)**: a state check flips the card at 4 secret counters (3 in expert
* mode) to its attachment face, which keeps its secret counters (Q1 = A). The Hero Action spends two resources of the
* card's type, removes a secret counter, and only then (RRG 1.8 "'Then'", p. 44) does its effect: heal 1 damage from a
* friendly character, remove 2 threat from a scheme, deal 2 damage to an enemy.
*
* **Board Member attachments (50181b to 50183b)**: a Forced Response answers each placing of secret counters here
* once, however many were placed. The first player chooses on an encounter card's behalf (RRG 1.8 "First Player",
* p. 19). The last paragraph is a state check: 3 Board Member attachments in play lose the game.
*
* **A.I.M. Interference (50184a to 50184c)**: When Revealed places 1 secret counter on each Board Member card; the
* revealing player may first spend X [type] resources, X chosen once and paid in one payment, to prevent X of those
* placings (`placeSecrets`). The boost resolves the card's When Revealed abilities, Incite 1 included (FFG ruling,
* September 22, 2026; owner decision 2026-10-20, revising docs/phase7-wave4.md §4 Q23), in the order the first player
* chooses (RRG 1.8 "Simultaneous Resolution", p. 40).
*
* Cards (9):
* - 50181a Chief Medical Officer (environment)
* - 50181b Medical Officer's Aid (attachment)
* - 50182a Chief Surveillance Officer (environment)
* - 50182b Surveillance Officer's Aid (attachment)
* - 50183a Chief Tactical Officer (environment)
* - 50183b Tactical Officer's Aid (attachment)
* - 50184a A.I.M. Interference ([energy]) (treachery)
* - 50184b A.I.M. Interference ([mental]) (treachery)
* - 50184c A.I.M. Interference ([physical]) (treachery)
*/
var EXECUTIVE_BOARD = defineAbilities({
	"50181a.chief-medical-officer-constant": flipAtSecrets(),
	"50181a.chief-medical-officer-action": heroAction({ cost: spend({ energy: 2 }) }, removeCountersFrom(self, "secret", 1), andThen(chooseTarget("friend", FRIENDLY_CHARACTER$1), heal(1, chosen("friend")))),
	"50181b.medical-officers-aid-forced-response": forcedResponse(afterSecretPlacedHere, chooseOneBy(firstPlayer, option("Heal 2 damage from the villain", heal(2, theVillain)), option("Deal 1 damage to the friendly character with the fewest remaining hit points", bindTargets("fewest", superlative("lowest", each(FRIENDLY_CHARACTER$1), remainingHpOf(chosen("candidate")))), chooseTarget("target", { inSlot: "fewest" }, { chooser: firstPlayer }), dealDamage(1, chosen("target"))))),
	"50181b.medical-officers-aid-constant": lossAtThree(),
	"50182a.chief-surveillance-officer-constant": flipAtSecrets(),
	"50182a.chief-surveillance-officer-action": heroAction({ cost: spend({ mental: 2 }) }, removeCountersFrom(self, "secret", 1), andThen(chooseTarget("scheme", query("scheme")), removeThreat(2, chosen("scheme")))),
	"50182b.surveillance-officers-aid-forced-response": forcedResponse(afterSecretPlacedHere, placeThreat(2, theMainScheme)),
	"50182b.surveillance-officers-aid-constant": lossAtThree(),
	"50183a.chief-tactical-officer-constant": flipAtSecrets(),
	"50183a.chief-tactical-officer-action": heroAction({ cost: spend({ physical: 2 }) }, removeCountersFrom(self, "secret", 1), andThen(chooseTarget("enemy", query("enemy")), dealDamage(2, chosen("enemy")))),
	"50183b.tactical-officers-aid-forced-response": forcedResponse(afterSecretPlacedHere, chooseTarget("target", FRIENDLY_CHARACTER$1, { chooser: firstPlayer }), dealDamage(2, chosen("target"))),
	"50183b.tactical-officers-aid-constant": lossAtThree(),
	"50184a.when-revealed": whenRevealed(...placeSecrets("energy")),
	"50184a.boost": boost(resolveWhenRevealedOf(self)),
	"50184b.when-revealed": whenRevealed(...placeSecrets("mental")),
	"50184b.boost": boost(resolveWhenRevealedOf(self)),
	"50184c.when-revealed": whenRevealed(...placeSecrets("physical")),
	"50184c.boost": boost(resolveWhenRevealedOf(self))
});
// ../cards/src/wave9/aos/gravitational-pull.ts
var AERIAL$6 = trait("AERIAL");
var MOONSTONE = "Moonstone";
var ALLY_OR_SUPPORT_YOU_CONTROL = query(["ally", "support"], { controller: "you" });
/**
* Modular encounter set `gravitational_pull` (Agents of S.H.I.E.L.D., a Thunderbolt set; docs/phase7-wave9.md section
* 3.35). Villainous and Victory 1 are data keywords.
*
* **Moonstone (50139)**: Forced Response after she activates (an attack or a scheme, from the villain phase or from a
* card): she gets a tough status card.
*
* **Rule the Skies (50140)**: the constant is +1 ATK to every Aerial character (heroes and allies included). The Boost
* is `modifyAttack({ extraBoostCards: 1 })`, "for this activation" (the validator refuses `giveBoostCard` inside a
* Boost); it applies to a scheme activation as well as an attack, and only when the activating enemy is Aerial.
*
* **Gravitational Pull (50141)**: `revealCard(find(Moonstone))` reveals her from the encounter deck or discard pile and
* engages the revealing player when she is already in play. She then activates against the revealing player (an attack
* on a hero, a scheme against an alter-ego); when she did not activate (not found, or she cannot activate), this card
* gains surge. The Boost exhausts a character the player (the one the activation is against) controls.
*
* **Psychological Manipulation (50142)**: Alter-Ego: discard a chosen ally or support the player controls, otherwise
* surge. Hero: X damage, X the revealing player's hero's current ATK, to the friendly character (any player's identity
* or ally) with the fewest remaining hit points; a tie is the revealing player's pick.
*
* Cards (4):
* - 50139 Moonstone (minion)
* - 50140 Rule the Skies (side_scheme)
* - 50141 Gravitational Pull (treachery)
* - 50142 Psychological Manipulation (treachery)
*/
var GRAVITATIONAL_PULL = defineAbilities({
	"50139.moonstone-forced-response": forcedResponse(after.enemyActivates("self"), giveTough(named(MOONSTONE))),
	"50140.rule-the-skies-constant": constant(gets("atk", 1, query("character", { trait: AERIAL$6 }))),
	"50140.boost": boost(ifThen(refMatches(activatingEnemy, { trait: AERIAL$6 }), modifyAttack({ extraBoostCards: 1 }))),
	"50141.when-revealed": whenRevealed(revealCard(find(query("minion", { name: MOONSTONE })), you), enemyActivates(named(MOONSTONE), {
		against: you,
		bind: "activated"
	}), ifThen(not(varAtLeast("activated.made")), surge())),
	"50141.boost": boost(chooseTarget("character", query("character", { controller: "you" }), { chooser: firstPlayer }), exhaust(chosen("character"))),
	"50142.when-revealed-alter-ego": whenRevealedAlterEgo(ifThen(exists(ALLY_OR_SUPPORT_YOU_CONTROL), [chooseTarget("card", ALLY_OR_SUPPORT_YOU_CONTROL, { chooser: firstPlayer }), discard(chosen("card"))], surge())),
	"50142.when-revealed-hero": whenRevealedHero(bindTargets("fewest", superlative("lowest", each(query(["identity", "ally"])), remainingHpOf(chosen("candidate")))), chooseTarget("target", { inSlot: "fewest" }, { chooser: firstPlayer }), dealDamage(statOf(yourIdentity, "atk"), chosen("target")))
});
// ../cards/src/wave9/aos/hard-sound.ts
var SONGBIRD = "Songbird";
/** The enemy a Solid Sound Constructs is attached to ("attached enemy"). */
var HOST_ENEMY$3 = query("enemy", { hostOfSelf: true });
/**
* Modular encounter set `hard_sound` (Agents of S.H.I.E.L.D., a Thunderbolt set; docs/phase7-wave9.md sections 3.25,
* 3.33, 3.35). Villainous and Victory 1 are data keywords; so are Solid Sound Constructs' amplify icon and its
* "Attach to Songbird. Otherwise, attach to the villain."
*
* **Songbird (50143)**: Forced Interrupt: when she activates (an attack or a scheme), she gets 1 additional boost card
* for that activation, `modifyAttack({ extraBoostCards: 1 })` (the validator refuses `giveBoostCard` in an interrupt
* of an activation, which is a card dealt for the next one).
*
* **Solid Sound Constructs (50144)**: the attached enemy loses stalwart (`losesKeyword`, so it beats a printed or
* granted stalwart), and when it would gain a confused or stunned status card this card is discarded instead
* (`on.wouldGainStatus`, interrupt only). A give the enemy has no room for opens no window, which is why the card
* prints "loses stalwart": with stalwart the enemy would be immune and the attachment would never go.
*
* **Hard Sound Bindings (50145)**: attached to a player's identity. Forced Interrupt: when that identity would attack,
* the attack is replaced: discard this card, then the identity is stunned. Boost: the player's identity is stunned; if
* it already was, the activating enemy gets an additional boost card for this activation.
*
* **Sonic Bubble (50146)**: Forced Interrupt: when any amount of damage would be dealt to an enemy, the same amount of
* threat is removed from here instead (all of the damage, even when less threat is here; the scheme is defeated at 0).
*
* **Hard Sound (50147)**: finds and reveals Songbird (when in play she engages the revealing player), who activates
* against that player; surge when nobody activated. Boost: the activating enemy gets an additional boost card.
*
* Cards (5):
* - 50143 Songbird (minion)
* - 50144 Solid Sound Constructs (attachment)
* - 50145 Hard Sound Bindings (attachment)
* - 50146 Sonic Bubble (side_scheme)
* - 50147 Hard Sound (treachery)
*/
var HARD_SOUND = defineAbilities({
	"50143.songbird-forced-interrupt": forcedInterrupt(on.enemyActivates("self"), modifyAttack({ extraBoostCards: 1 })),
	"50144.solid-sound-constructs-constant": constant(losesKeyword({ name: "stalwart" }, HOST_ENEMY$3)),
	"50144.solid-sound-constructs-forced-interrupt": forcedInterrupt(on.wouldGainStatus("host", ["confused", "stunned"]), { would: true }, instead(discard(self))),
	"50145.hard-sound-bindings-forced-interrupt": forcedInterrupt(on.attacks("host"), { would: true }, instead(discard(self), andThen(stun(yourIdentity)))),
	"50145.boost": boost(ifThen(isStunned(yourIdentity), modifyAttack({ extraBoostCards: 1 })), stun(yourIdentity)),
	"50146.sonic-bubble-forced-interrupt": forcedInterrupt(on.damage(query("enemy")), { wouldBeDealt: true }, instead(removeThreat(eventAmount, self))),
	"50147.when-revealed": whenRevealed(revealCard(find(query("minion", { name: SONGBIRD })), you), enemyActivates(named(SONGBIRD), {
		against: you,
		bind: "activated"
	}), ifThen(not(varAtLeast("activated.made")), surge())),
	"50147.boost": boost(modifyAttack({ extraBoostCards: 1 }))
});
// ../cards/src/wave9/aos/maria-hill/identity.ts
var SHIELD$7 = trait("S.H.I.E.L.D.");
/** Every S.H.I.E.L.D. support in play, whoever controls it ("a S.H.I.E.L.D. support"). */
var SHIELD_SUPPORTS = query("support", { trait: SHIELD$7 });
var SHIELD_SUPPORT_WITH_COUNTER = query("support", {
	trait: SHIELD$7,
	hasCounter: "any"
});
/**
* Both targets are required, but the engine only checks the first when an action is initiated, so a Maria Hill with a
* lone S.H.I.E.L.D. support would spend her once-per-round limit on nothing. The ability is only usable while a
* S.H.I.E.L.D. support holds a counter and a second S.H.I.E.L.D. support exists (RRG 1.8 "Target", p. 43).
*/
var CAN_REASSIGN = allOf(valueAtLeast(countOf(SHIELD_SUPPORT_WITH_COUNTER), 1), valueAtLeast(countOf(SHIELD_SUPPORTS), 2));
/**
* Wave 9 scripting module `aos/maria-hill/identity` (docs/phase7-wave9.md section 8.4, 3.6, 3.10).
*
* Cards (1 card, 2 faces):
* - 50001a Maria Hill (hero_identity) / 50001b Maria Hill (alter ego)
*
* **50001a.maria-hill-constant**: "Each ally you control gains the S.H.I.E.L.D. trait." Printed on the hero face, so it
* holds only while Maria Hill is in hero form.
*
* **50001a.reassignment**: "Action: Move 1 all-purpose counter from a S.H.I.E.L.D. support to another S.H.I.E.L.D.
* support. (Limit once per round.)" Only a S.H.I.E.L.D. support holding a counter can be the source and the
* destination is a different S.H.I.E.L.D. support. The counter is retyped by the card it lands on, and a uses support
* emptied by the move is discarded (RRG 1.8 "All-Purpose Counter", p. 6; "Uses", p. 46; docs/phase7-wave9.md 3.6).
* With no source holding a counter, or no second support, the ability has no legal target and cannot be initiated, so
* the once-per-round limit is not spent.
*
* **50001b.maria-hill-action**: "Action: Exhaust Maria Hill -> search your deck for a S.H.I.E.L.D. support and add
* it to your hand." The whole deck is searched and shuffled afterward, also when none is found (RRG 1.8 "Search", p.
* 39).
*
* **50001b.maria-hill-constant** is her deck-building rule ("You may include the maximum number of copies of 3
* S.H.I.E.L.D. supports ... from aspects other than your chosen aspect"). It is carried entirely by card data
* (`deckbuilding.offAspectPackages`, checked in `engine/src/deck.ts`; docs/phase7-wave9.md 3.10), not by an ability.
*/
var MARIA_HILL_IDENTITY = defineAbilities({
	"50001b.maria-hill-constant": coveredByEngineRule(),
	"50001a.maria-hill-constant": constant(gainsTrait(SHIELD$7, query("ally", { controller: "you" }))),
	"50001a.reassignment": action({
		limit: oncePerRound,
		while: CAN_REASSIGN
	}, chooseTarget("from", SHIELD_SUPPORT_WITH_COUNTER, { prompt: "choicePrompt.reassignmentFrom" }), chooseTarget("to", query("support", {
		trait: SHIELD$7,
		excludeSlots: ["from"]
	}), { prompt: "choicePrompt.reassignmentTo" }), moveCounters(chosen("from"), chosen("to"), "any", 1)),
	"50001b.maria-hill-action": action({ cost: exhaustYourHero }, chooseCards("found", zone("deck", you, { filter: query("support", { trait: SHIELD$7 }) }), {
		min: 1,
		max: 1
	}), moveCards(cards(chosen("found")), "hand"), shuffleDeck())
});
// ../cards/src/wave9/aos/maria-hill/events.ts
var SHIELD$6 = trait("S.H.I.E.L.D.");
/** Exhausted S.H.I.E.L.D. supports, whoever controls them (the cards do not say "you control"). */
var EXHAUSTED_SHIELD_SUPPORTS = query("support", {
	trait: SHIELD$6,
	exhausted: true
});
/**
* Wave 9 scripting module `aos/maria-hill/events` (docs/phase7-wave9.md section 8.4, 3.6, 3.11).
* `card-groups.ts` maps this module to the ids below; keep the two in step.
*
* **50003.all-points-bulletin-action**: "Hero Action: For each S.H.I.E.L.D. support you control, choose: Remove 1
* threat from a scheme. Deal 1 damage to an enemy." One choice per support, counted once as the event resolves, each
* its own instance of 1 threat or 1 damage. Nothing makes the choices differ: MC50 p. 22, "Q. How many schemes or
* enemies can be chosen as targets for All-Points Bulletin? A. You can choose a different scheme or enemy to target for
* each S.H.I.E.L.D. support you control", gives a permission, and RRG 1.8 "'For Each'" (p. 20) says "each iteration of
* that choice is considered a separate instance of that effect, even if the same target is chosen multiple times". So
* the same enemy or scheme may be chosen every time. With no S.H.I.E.L.D. support it resolves to nothing.
*
* **50004.on-the-double-action**: "Action: Ready any number of S.H.I.E.L.D. supports with a combined printed cost of 6
* or less." Any player's supports. Section 3.11: it cannot be played while no S.H.I.E.L.D. support is exhausted
* (nothing would change), so the action carries that as its `while` gate. Only exhausted supports are offered, which
* changes nothing a ready one could (readying a ready card does nothing).
*
* **50005.reinforcements-action**: "Action: Choose any number of S.H.I.E.L.D. supports with a combined printed cost of
* 6 or less. Place 1 all-purpose counter on each of those supports." Zero picks is legal ("any number"). Each counter
* takes the type its support defines (RRG 1.8 "All-Purpose Counter", p. 6; MC50 p. 4).
*
* **50006.the-hard-call-action**: "Hero Action: Discard a S.H.I.E.L.D. support you control -> deal X damage to each
* enemy, where X is the printed cost of the discarded support." The discard is the cost, so the event cannot be played
* without one, and X is read off the discarded card's printed cost (RRG 1.8 "Printed", p. 35).
*
* **50007.special-funding-response**: "Response: After you spend this card to pay for a S.H.I.E.L.D. support, place 1
* all-purpose counter on that support after it enters play." The response fires while the support is still being paid
* for, so it binds that support and defers the counter to the end of that play (the `afterNextCardPlayed` timing point
* is after the card has entered play).
*
* Cards (5):
* - 50003 All-Points Bulletin (event)
* - 50004 On the Double (event)
* - 50005 Reinforcements (event)
* - 50006 The Hard Call (event)
* - 50007 Special Funding (resource)
*/
var MARIA_HILL_EVENTS = defineAbilities({
	"50003.all-points-bulletin-action": heroAction(repeatTimes(countOf(query("support", {
		trait: SHIELD$6,
		controller: "you"
	})), chooseOne(option("Remove 1 threat from a scheme", aScheme(), removeThreat(1, chosen("scheme"))), option("Deal 1 damage to an enemy", anEnemy(), dealDamage(1, chosen("enemy")))))),
	"50004.on-the-double-action": action({ while: valueAtLeast(countOf(EXHAUSTED_SHIELD_SUPPORTS), 1) }, chooseCards("readied", cards(each(EXHAUSTED_SHIELD_SUPPORTS)), {
		min: 0,
		max: 99,
		maxTotalPrintedCost: 6
	}), ready(chosen("readied"))),
	"50005.reinforcements-action": action(chooseCards("reinforced", cards(each(SHIELD_SUPPORTS)), {
		min: 0,
		max: 99,
		maxTotalPrintedCost: 6
	}), addCounters("allPurpose", 1, chosen("reinforced"))),
	"50006.the-hard-call-action": heroAction({ cost: discardCardsCost(query("support", {
		trait: SHIELD$6,
		controller: "you"
	})) }, dealDamage(printedCostOf(chosen("discarded")), each(query("enemy")))),
	"50007.special-funding-response": response(on.youSpendThis({ toPlay: SHIELD_SUPPORTS }), bindTargets("funded", eventTarget), afterNextCardPlayed(you, SHIELD_SUPPORTS, addCounters("allPurpose", 1, chosen("funded"))))
});
// ../cards/src/wave9/aos/maria-hill/obligation-nemesis.ts
var CONTROLLED = trait("CONTROLLED");
var CONTROLLED_MINIONS = query("minion", { trait: CONTROLLED });
var FACEDOWN_CONTROLLED = query("minion", {
	trait: CONTROLLED,
	facedown: true
});
/** "a support" with an all-purpose counter to take (a support without one cannot have one removed). */
var SUPPORT_WITH_COUNTER = query("support", { hasCounter: "any" });
/** "Put the top card of your deck into play facedown, engaged with you as a Controlled minion." */
var controlledFromDeck = putIntoPlayFacedown(you, {
	kind: "minion",
	traits: [CONTROLLED]
});
/**
* Wave 9 scripting module `aos/maria-hill/obligation-nemesis` (docs/phase7-wave9.md section 8.4, 3.6, 3.32).
*
* Cards (5):
* - 50029 Press Conference (obligation)
* - 50030 Controller (minion)
* - 50031 Army of the Controlled (side_scheme)
* - 50032 Controlled Innocents (environment)
* - 50033 Diabolical Discs (treachery)
*
* **Press Conference (50029)**: "Give to the Maria Hill player" is data and engine rule. Forced Response after the
* player phase ends: 1 all-purpose counter of any type comes off each support its holder controls (a uses support
* emptied is discarded, RRG p. 46). Alter-Ego Action: exhaust the identity to discard it.
*
* **Controller (50030)**: Forced Response after it activates against you (attack or scheme): remove 1 all-purpose
* counter from a support (any support holding one; nothing to choose is nothing to remove), then, with Controlled
* Innocents in play, a facedown Controlled minion engaged with you.
*
* **Army of the Controlled (50031)**: When Revealed finds Controlled Innocents (encounter deck, discard pile or set
* aside) and puts it into play. When Defeated: each Controlled minion is discarded (a discard is not a defeat, so
* Controlled Innocents places no threat), and for each one the Maria Hill player places 1 all-purpose counter on a
* support of their choice (counter by counter, so they may be spread). Written as a loop over the minions left in
* play because the DSL has no "once per card discarded" count.
*
* **Controlled Innocents (50032)**: facedown Controlled minions have base SCH, ATK and hit points of 1. Forced
* Response: "After a Controlled minion is defeated, place that card in its owner's discard pile and place 1 threat on
* the main scheme." The defeat is matched against what the card was in play (a minion with the Controlled trait; by
* the response it is a player card in a discard pile again, engine `characterDefeated.asDefeated`, section 3.32), once
* per defeated minion. Only a defeat answers it: a discard (Army of the Controlled) is not one. "Place that card in
* its owner's discard pile" is the engine's rule for a facedown top-of-deck card leaving play.
*
* **Diabolical Discs (50033)**: Surge is data. When Revealed: remove 1 all-purpose counter from a support (when one
* holds any), then with Controlled Innocents in play, a facedown Controlled minion engaged with you.
*/
var MARIA_HILL_OBLIGATION_NEMESIS = defineAbilities({
	"50029.obligation": coveredByEngineRule(),
	"50029.press-conference-forced-response": forcedResponse(on.phaseEnding("player"), removeCountersFrom(each(query("support", { controller: "you" })), "any", 1)),
	"50029.press-conference-action": alterEgoAction({ cost: exhaustYourHero }, discard({ kind: "self" })),
	"50030.controller-forced-response": forcedResponse(after.enemyActivates("self", { againstYou: true }), chooseTarget("support", SUPPORT_WITH_COUNTER, { chooser: firstPlayer }), removeCountersFrom(chosen("support"), "any", 1), ifThen(inPlay("Controlled Innocents"), controlledFromDeck)),
	"50031.when-revealed": whenRevealed(selectCards("innocents", atMost(1, anyOfCards(encounterCards(["deck", "discard"], { name: "Controlled Innocents" }), setAside(eachPlayer, { name: "Controlled Innocents" }), encounterSetAside({ name: "Controlled Innocents" })))), shuffleEncounterDeck(), putIntoPlay(chosen("innocents"))),
	"50031.when-defeated": whenDefeated(ifThen(exists(CONTROLLED_MINIONS), repeatWhile(exists(CONTROLLED_MINIONS), selectCards("minion", atMost(1, cards(each(CONTROLLED_MINIONS)))), discard(chosen("minion")), chooseTarget("support", query("support"), { chooser: firstPlayer }), addCounters("allPurpose", 1, chosen("support"))))),
	"50032.controlled-innocents-constant": constant(gets("sch", 1, FACEDOWN_CONTROLLED, { setBase: true }), gets("atk", 1, FACEDOWN_CONTROLLED, { setBase: true }), gets("hp", 1, FACEDOWN_CONTROLLED, { setBase: true })),
	"50032.controlled-innocents-forced-response": forcedResponse(on.defeated(CONTROLLED_MINIONS), placeThreat(1, theMainScheme)),
	"50033.when-revealed": whenRevealed(chooseTarget("support", SUPPORT_WITH_COUNTER, { chooser: firstPlayer }), removeCountersFrom(chosen("support"), "any", 1), ifThen(inPlay("Controlled Innocents"), controlledFromDeck))
});
// ../cards/src/wave9/aos/maria-hill/support-upgrades-allies.ts
var SHIELD$5 = trait("S.H.I.E.L.D.");
/**
* Wave 9 scripting module `aos/maria-hill/support-upgrades-allies` (docs/phase7-wave9.md section 8.4, 3.6, 3.35).
* `card-groups.ts` maps this module to the ids below; keep the two in step.
*
* **50002.nick-fury-response**: "After Nick Fury uses a basic power, place 1 all-purpose counter on a S.H.I.E.L.D.
* support." The counter takes the type the support defines (RRG 1.8 "All-Purpose Counter", p. 6; MC50 p. 4).
*
* **50008.support-staff-resource**: "Resource: Exhaust Support Staff and remove 1 staff counter from it -> generate a
* [wild] resource for a player whose identity has the S.H.I.E.L.D. trait." `forAnyPlayer` lets another player pay with
* it and the `while` gate (read with "you" as the player spending it) is that player's identity trait.
* Removing the last staff counter discards the card (RRG 1.8 "Uses", p. 46).
*
* **50009.the-iliad-action**: the cost is exhausting and removing 1 mission counter; the three modes are plain
* (non-attack, non-thwart) damage, threat removal and healing, so no Guard, Retaliate or "after you thwart" is read.
*
* **50010.life-model-decoy-interrupt**: "When an enemy attacks you, discard this -> prevent all damage from that
* attack." Set at the attack's initiation (`modifyAttack.preventAllDamage`, Mockingbird's shape).
*
* **50011.shield-director-action**: "Exhaust S.H.I.E.L.D. Director -> place 1 all-purpose counter on a S.H.I.E.L.D.
* support."
*
* Cards (5):
* - 50002 Nick Fury (ally)
* - 50008 Support Staff (support)
* - 50009 The Iliad (support)
* - 50010 Life Model Decoy (upgrade)
* - 50011 S.H.I.E.L.D. Director (upgrade)
*/
var MARIA_HILL_SUPPORT_UPGRADES_ALLIES = defineAbilities({
	"50002.nick-fury-response": response(after.basicPowerUsed("self"), chooseTarget("support", SHIELD_SUPPORTS), addCounters("allPurpose", 1, chosen("support"))),
	"50008.support-staff-resource": resource({ wild: 1 }, {
		cost: [exhaustThis, removeCounter("staff")],
		forAnyPlayer: true,
		while: hasTrait(identityOf(you), SHIELD$5)
	}),
	"50009.the-iliad-action": action({ cost: [exhaustThis, removeCounter("mission")] }, chooseOne(option("Deal 5 damage to an enemy", anEnemy("enemy"), dealDamage(5, chosen("enemy"))), option("Remove 4 threat from a scheme", ...removeThreatFromAScheme(4)), option("Heal 3 damage from an identity", chooseTarget("identity", query("identity")), heal(3, chosen("identity"))))),
	"50010.life-model-decoy-interrupt": interrupt(when.enemyAttacks({ categories: ["enemy"] }, { againstYou: true }), { cost: discardThis }, modifyAttack({ preventAllDamage: true })),
	"50011.shield-director-action": action({ cost: exhaustThis }, chooseTarget("support", SHIELD_SUPPORTS), addCounters("allPurpose", 1, chosen("support")))
});
// ../cards/src/wave9/aos/modok.ts
/**
* Wave 9 scripting module `aos/modok` (docs/phase7-wave9.md section 8.4). `card-groups.ts` maps this module to the ids
* below; keep the two in step.
*
* **The reset and the "+5 hit points" attachment (owner decision Q3 = A).** M.O.D.O.K.'s interrupt resets his hit
* points to the printed 10 (14) with `resetHitPoints(self, { to })`: with Automated Mobile Unit's +5 on him that is 10
* of 15. Each attachment then answers "After M.O.D.O.K.'s hit points are reset" by leaving, and the +5 ending lowers
* the dial by 5 (RRG 1.8 "Hit Points", p. 22), so he ends at 5 (9) of 10 (14). With no such attachment he ends at 10 (14).
*
* **Reverse Engineering (50119)**: X (the printed cost of the card tucked here) is added to both ATK and SCH
* (provenance: the scan prints +X SCH and +X ATK); the data carries no flat modifier for it.
*
* **A.I.M. Jailer (50120)**: the first player picks among the Rescued allies tied for the fewest remaining hit points
* (RRG 1.8 "First Player", p. 19); the attack is an ordinary enemy attack on that ally, answered for the ally's
* controller (owner decision Q5 = A); the hostage below is no candidate. **Hostage Situation (50121)**: the first
* player attaches a Rescued ally a player controls (`attachCard` with `as: "captive"`): it stays in play on the scheme
* under no player's control, used and readied by nobody, until the defeating player takes control of it. The card's
* constant protects M.O.D.O.K. only: the hostage can still be damaged and defeated (it then returns to the Holding
* Cell deck by its own Forced Response).
*
* Cards (26):
* - 50103a M.O.D.O.K. (villain)
* - 50104a Upgrading Adaptoids (main_scheme)
* - 50105a Holding Cell (environment)
* - 50105b Flying Inhuman (ally)
* - 50106a Holding Cell (environment)
* - 50106b Psionic Inhuman (ally)
* - 50107a Holding Cell (environment)
* - 50107b Sarah Garza (ally)
* - 50108a Holding Cell (environment)
* - 50108b Strong Inhuman (ally)
* - 50109 Flying Upgrade (environment)
* - 50110 Psionic Upgrade (environment)
* - 50111 Sarah Garza Upgrade (environment)
* - 50112 Strong Upgrade (environment)
* - 50113 Adaptoid (minion)
* - 50114 Automated Mobile Unit (attachment)
* - 50115 Focusing Crystal (attachment)
* - 50116 Nanobots (attachment)
* - 50117 Psionic Force Field (attachment)
* - 50118 Psionic Machetes (attachment)
* - 50119 Reverse Engineering (attachment)
* - 50120 A.I.M. Jailer (minion)
* - 50121 Hostage Situation (side_scheme)
* - 50122 Psionic Enhancement (side_scheme)
* - 50123 "It's Alive!" (treachery)
* - 50124 Psionic Blast (treachery)
*/
var HOLDING_CELL = named("Holding Cell");
var HOLDING_CELL_DECK = "Holding Cell";
/** "Each Adaptoid": every minion titled Adaptoid (the upgrade environments carry the Adaptoid trait, not the title). */
var ADAPTOID = query("minion", { name: "Adaptoid" });
/** "Adaptoid environment": the four upgrade environments, which have the Adaptoid trait. */
var ADAPTOID_ENVIRONMENT = query("environment", { trait: trait("ADAPTOID") });
/**
* "Forced Interrupt: When M.O.D.O.K. would be defeated, if a Holding Cell is in play, remove 2 lock counters from it and
* reset M.O.D.O.K.'s hit points to N instead. Otherwise, the players win the game." The villain is never defeated while
* a cell is in play (MC50 p. 4, "Non-Scaling Villain HP"); with no cell in play the defeat stands and the players win.
*/
var modokForcedInterrupt = (to) => forcedInterrupt(on.defeated("self"), { would: true }, ifThen(exists(query("environment", { name: "Holding Cell" })), [instead(resetHitPoints(self, { to })), removeCountersFrom(HOLDING_CELL, "lock", 2)], endGame("win")));
/** Holding Cell, all four: "Enters play with 2[per_hero] lock counters on it." (put into play, never revealed) */
var cellEntersPlay = () => forcedResponse(after.entersPlay("self"), addCounters("lock", perHero(2)));
/** Holding Cell, all four: the first player chooses who controls the freed ally (MC50 p. 13: "any player's control"). */
var cellFreed = () => forcedInterrupt(when.lastCounterRemoved("lock"), choosePlayer("freer", firstPlayer), flipCard(self, { controller: chosenPlayer("freer") }));
/** Holding Cell, all four: "Hero Action: Spend [two of a type] resources or 3 resources of any type -> remove 1 lock counter." */
var cellAction = (twoOfAType) => heroAction({ cost: eitherCost(spend(twoOfAType === "wild" ? { wild: 1 } : { [twoOfAType]: 2 }), spend(3)) }, removeCountersFrom(self, "lock", 1));
/** The Inhuman allies: "Does not count against your ally limit." */
var inhumanLimit = () => constant(excludedFromAllyLimit({ self: true }));
/** The Inhuman allies: "Forced Response: After this card leaves play, flip it and place it on the bottom of the Holding Cell deck." */
var inhumanLeaves = () => forcedResponse(after.leavesPlay("self"), moveCards(cards(self), toScenarioDeck(HOLDING_CELL_DECK, "bottom")));
/** The card an attachment is attached to: "attached enemy", "M.O.D.O.K." (the attachments attach to him by data). */
var HOST_ENEMY$2 = query("enemy", { hostOfSelf: true });
/**
* The Rescued allies a player controls: a friendly-character query (identity or ally) never matches an ally no player
* controls, such as the hostage of Hostage Situation (`isCaptiveAlly`; ruling Jun 25, 2026 (4) #5), and no identity has
* the Rescued trait.
*/
var RESCUED_CONTROLLED = query(["identity", "ally"], { trait: trait("RESCUED") });
/** "Forced Response: After M.O.D.O.K.'s hit points are reset, discard this card." (50114, 50115, 50116, 50118, 50119) */
var discardAfterReset = () => forcedResponse(on.hitPointsReset("host"), discard(self));
/**
* M.O.D.O.K. (MC50 p. 13; docs/phase7-wave9.md sections 2.4, 3.5, 3.15, 3.17, 3.18), first half. The villain's hit
* points are fixed data (10, 14). The Holding Cell deck is built by 1A Setup; its top cell enters play (engine task 13)
* and places 2[per_hero] lock counters on itself. Freeing a cell flips it to its Inhuman ally under a player the first
* player chooses; the ally leaving play goes back under the deck as a cell (an empty deck puts it into play at once).
*/
var MODOK = defineAbilities({
	"50103a.modok-forced-interrupt": modokForcedInterrupt(10),
	"50103b.modok-forced-interrupt": modokForcedInterrupt(14),
	"50104a.setup": setup(buildScenarioDeck(HOLDING_CELL_DECK), selectCards("upgrades", encounterSetAside(ADAPTOID_ENVIRONMENT, { random: ifElse(inMode("expert"), 2, 1) })), putIntoPlay(chosen("upgrades"), firstPlayer), forEachPlayer(eachPlayer, selectCards("found", oneCopyOf(encounterCards(["deck"], ADAPTOID))), revealCard(chosen("found"), thatPlayer)), shuffleEncounterDeck()),
	"50104b.upgrading-adaptoids-forced-interrupt": forcedInterrupt(on.mainSchemeCompleting("self"), instead(selectCards("upgrade", encounterSetAside(ADAPTOID_ENVIRONMENT, { random: 1 })), putIntoPlay(chosen("upgrade"), firstPlayer)), selectCards("left", encounterSetAside(ADAPTOID_ENVIRONMENT)), ifThen(valueEquals(varOf("left.count"), 0), endGame("loss"), [removeThreat(threatOn(self), self), moveCards(encounterCards(["discard"], ADAPTOID), "encounterDeckShuffle")])),
	"50105a.holding-cell-constant": cellEntersPlay(),
	"50105a.holding-cell-forced-interrupt": cellFreed(),
	"50105a.holding-cell-action": cellAction("energy"),
	"50105b.flying-inhuman-constant": inhumanLimit(),
	"50105b.flying-inhuman-response": response(after.thwarts("self"), chooseTarget("scheme", query("scheme", { excluding: eventTarget })), removeThreat(1, chosen("scheme"))),
	"50105b.flying-inhuman-forced-response": inhumanLeaves(),
	"50106a.holding-cell-constant": cellEntersPlay(),
	"50106a.holding-cell-forced-interrupt": cellFreed(),
	"50106a.holding-cell-action": cellAction("mental"),
	"50106b.psionic-inhuman-constant": inhumanLimit(),
	"50106b.psionic-inhuman-response": response(after.thwarts("self"), removeCountersFrom(HOLDING_CELL, "lock", 1)),
	"50106b.psionic-inhuman-forced-response": inhumanLeaves(),
	"50107a.holding-cell-constant": cellEntersPlay(),
	"50107a.holding-cell-forced-interrupt": cellFreed(),
	"50107a.holding-cell-action": cellAction("wild"),
	"50107b.sarah-garza-constant": inhumanLimit(),
	"50107b.sarah-garza-constant-2": constant(attacksGainKeywords(["overkill", "ranged"], { attacker: { self: true } })),
	"50107b.sarah-garza-forced-response": inhumanLeaves(),
	"50108a.holding-cell-constant": cellEntersPlay(),
	"50108a.holding-cell-forced-interrupt": cellFreed(),
	"50108a.holding-cell-action": cellAction("physical"),
	"50108b.strong-inhuman-constant": inhumanLimit(),
	"50108b.strong-inhuman-forced-response": inhumanLeaves(),
	"50109.flying-upgrade-constant": constant(gets("sch", 1, ADAPTOID), gainsKeyword({
		name: "incite",
		value: 1
	}, ADAPTOID), gainsTrait(trait("AERIAL"), ADAPTOID)),
	"50110.psionic-upgrade-constant": constant(gainsKeyword({ name: "villainous" }, ADAPTOID), gainsTrait(trait("PSIONIC"), ADAPTOID)),
	"50111.sarah-garza-upgrade-constant": constant(gainsTrait(trait("ELITE"), ADAPTOID)),
	"50111.sarah-garza-upgrade-constant-2": constant(gets("atk", 1, ADAPTOID), attacksGainKeywords(["overkill", "ranged"], { attacker: ADAPTOID })),
	"50112.strong-upgrade-constant": constant(gets("atk", 1, ADAPTOID), gainsKeyword({ name: "toughness" }, ADAPTOID), gainsTrait(trait("BRUTE"), ADAPTOID)),
	"50113.when-defeated": whenDefeated(chooseTarget("environment", query("environment", { hasCounter: "any" }), { chooser: firstPlayer }), removeCountersFrom(chosen("environment"), "any", 1)),
	"50113.boost": boost(atEndOfActivation(moveCards(cards(self), "encounterDeckShuffle"))),
	"50114.automated-mobile-unit-constant": constant(gets("hp", 5, HOST_ENEMY$2)),
	"50114.automated-mobile-unit-forced-response": discardAfterReset(),
	"50115.focusing-crystal-forced-response": discardAfterReset(),
	"50116.nanobots-forced-response": forcedResponse(on.enemyActivates("host"), heal(1, host)),
	"50116.nanobots-forced-response-2": discardAfterReset(),
	"50117.psionic-force-field-constant": constant(gainsKeyword({ name: "stalwart" }, HOST_ENEMY$2)),
	"50117.psionic-force-field-forced-interrupt": forcedInterrupt(when.damage("host"), instead(placeDamage(eventAmount, self), andThen(ifThen(damagedAtLeast(self, 5), discard(self))))),
	"50117.boost": boost(attachCard(self, activatingEnemy)),
	"50118.psionic-machetes-constant": constant(attacksGainKeywords(["piercing"], { attacker: HOST_ENEMY$2 })),
	"50118.psionic-machetes-forced-response": discardAfterReset(),
	"50118.boost": boost(ifThen(activationIs("attack"), modifyAttack({ keywords: ["piercing"] }))),
	"50119.reverse-engineering-constant": constant(gets("atk", printedCostOf(tuckedUnderRef(self)), HOST_ENEMY$2), gets("sch", printedCostOf(tuckedUnderRef(self)), HOST_ENEMY$2)),
	"50119.when-revealed": whenRevealed(ifThen(exists(query("upgrade", { controller: "you" })), [chooseTarget("upgrade", query("upgrade", { controller: "you" }), { chooser: firstPlayer }), tuckCards(cards(chosen("upgrade")), self)], tuckCards(topOfDeck(1, you), self))),
	"50119.reverse-engineering-forced-response": discardAfterReset(),
	"50120.when-revealed": whenRevealed(ifThen(exists(RESCUED_CONTROLLED), [
		bindTargets("fewest", superlative("lowest", each(RESCUED_CONTROLLED), remainingHpOf(chosen("candidate")))),
		chooseTarget("victim", { inSlot: "fewest" }, { chooser: firstPlayer }),
		enemyAttack(self, { targetCharacter: chosen("victim") })
	], addCounters("lock", 1, HOLDING_CELL))),
	"50121.hostage-situation-constant": constant(preventAllDamageTo(query("villain", { name: "M.O.D.O.K." }))),
	"50121.when-revealed": whenRevealed(chooseTarget("hostage", RESCUED_CONTROLLED, { chooser: firstPlayer }), attachCard(chosen("hostage"), self, { as: "captive" })),
	"50121.when-defeated": whenDefeated(detach(each(query("ally", { host: self })), defeatingPlayer)),
	"50122.boost": boost(modifyAttack({ extraBoostCards: 1 })),
	"50123.when-revealed": whenRevealed(forEachPlayer(eachPlayer, selectCards("found", oneCopyOf(encounterCards(["deck", "discard"], ADAPTOID))), ifThen(valueEquals(varOf("found.count"), 0), [shuffleEncounterDeck(), dealEncounterCard(thatPlayer)], [revealCard(chosen("found"), thatPlayer), shuffleEncounterDeck()]))),
	"50124.when-revealed-alter-ego": whenRevealedAlterEgo(confuse(yourIdentity), enemyScheme(theVillain)),
	"50124.when-revealed-hero": whenRevealedHero(dealIndirectDamage(you, statOf(theVillain, "sch"), { bind: "blast" }), andThen(confuse(chosen("blast.damaged"))))
});
// ../cards/src/wave9/aos/nick-fury/identity.ts
/** "Your suit form upgrade": the Assault / Stealth upgrade (50035a/b) this player controls, whichever face shows. */
var YOUR_SUIT_FORM = each(query("upgrade", {
	...printedForm("suit"),
	controller: "you"
}));
/**
* Wave 9 scripting module `aos/nick-fury/identity` (docs/phase7-wave9.md section 8.4, 3.7, 3.8).
*
* Cards (1):
* - 50034a Nick Fury (hero_identity) / 50034b Nick Fury (alter ego)
*
* **50034a (hero face)**: "Gather Intel - Response: After Nick Fury makes a basic thwart, place 1 threat on your suit
* form upgrade." Optional, and only for a basic thwart by his identity (not an ally's, not a thwart event). The threat
* is a token on a card that is not a scheme (section 3.7). "Break Cover - Forced Interrupt: When you attack, change to
* Assault suit form." Fires on a basic attack and on an attack event, before the attack's own interrupts, so Assault's
* "When you attack" is offered afterwards. A change to the form already showing changes nothing (RRG 1.8 "Form, Change
* Form", p. 21; MC50 p. 3: it is not the once-per-turn hero/alter-ego flip).
*
* **50034b (alter-ego face)**: "Suit Up - Setup: Put your suit form upgrade into play, Assault side faceup." The
* upgrade is Permanent, so it was set aside before setup (RRG 1.8 "Permanent", p. 32) and is taken from there.
* "Infiltrate - Action: Change to Stealth suit form." Free, no limit; with Stealth already showing it changes nothing.
*/
var NICK_FURY_IDENTITY = defineAbilities({
	"50034a.star-gather-intel": response(after.thwarts(YOUR_IDENTITY, { basic: true }), placeThreat(1, YOUR_SUIT_FORM)),
	"50034a.break-cover": forcedInterrupt(when.attacks(YOUR_IDENTITY), changeAdditionalForm("suit", { toName: "Assault" })),
	"50034b.suit-up": setup(putIntoPlayFromSetAside("suit", query("upgrade", { name: "Assault" }), { attachTo: yourIdentity })),
	"50034b.infiltrate": alterEgoAction(changeAdditionalForm("suit", { toName: "Stealth" }))
});
// ../cards/src/wave9/aos/nick-fury/events.ts
/**
* Wave 9 scripting module `aos/nick-fury/events` (docs/phase7-wave9.md section 8.4, 3.7, 3.8).
*
* Cards (3):
* - 50037 Concentrated Fire (event): "Hero Action (attack): Deal 4 damage to an enemy. This attack gains ranged. If
*   this attack defeats an enemy, choose: place threat on your suit form upgrade equal to that enemy's printed SCH, or
*   change to Stealth suit form." The attack is the labeled attack (guard applies); the choice follows only a defeat
*   by it. The printed SCH is read off the defeated enemy (modifiers ignored; "-" reads 0, so a 0 SCH places nothing).
* - 50038 Covert Surveillance (event): "Hero Action (thwart): Remove 2 threat from a scheme. If you are in Stealth suit
*   form, you may place that threat on your suit form upgrade. Otherwise, you may change to Stealth suit form." "That
*   threat" is what the thwart actually removed (a scheme with 1 threat gives 1). The two "may" branches are one
*   either-or on the form you were in when the thwart finished.
* - 50039 Spray Fire (event): "Hero Action (attack): Choose a player. Deal 3 damage to the villain and each minion
*   engaged with that player. This attack gains ranged." One attack (docs/phase7-wave9.md section 4.1 Q4, default A):
*   the villain is the attack's target and each engaged minion takes the same attack's damage (RRG 1.8 "Attack (Player
*   Ability Type)", p. 10).
*/
var NICK_FURY_EVENTS = defineAbilities({
	"50037.concentrated-fire-action": heroAction({ label: "attack" }, anAttackableEnemy(), attack(4, chosen("enemy"), {
		keywords: ["ranged"],
		bind: "hit"
	}), ifThen(varAtLeast("hit.defeated"), chooseOne(option("Place threat on your suit form upgrade", placeThreat(printedStatOf(chosen("enemy"), "sch"), YOUR_SUIT_FORM)), option("Change to Stealth suit form", changeAdditionalForm("suit", { toName: "Stealth" }))))),
	"50038.covert-surveillance-action": heroAction({ label: "thwart" }, aScheme(), thwart(2, chosen("scheme"), { bind: "removed" }), ifThen(inAdditionalForm("suit", "Stealth"), chooseOne(option("Place that threat on your suit form upgrade", placeThreat(varOf("removed.amount"), YOUR_SUIT_FORM)), option("Decline", [])), chooseOne(option("Change to Stealth suit form", changeAdditionalForm("suit", { toName: "Stealth" })), option("Decline", [])))),
	"50039.spray-fire-action": heroAction({ label: "attack" }, choosePlayerWithEngaged("player"), attack(3, theVillain, { keywords: ["ranged"] }), dealDamage(3, each(query("minion", { engagedWithPlayer: chosenPlayer("player") }))))
});
// ../cards/src/wave9/aos/nick-fury/obligation-nemesis.ts
/** "Nick Fury" the identity, whoever controls it (Acquire Infinity Formula is an encounter card). */
var NICK_FURY = query("identity", { name: "Nick Fury" });
var FURY_PLAYER = controllerOf(each(NICK_FURY));
var LEVIATHAN_MINION = query("minion", { trait: trait("LEVIATHAN") });
var orionQuery = query("minion", { name: "Orion" });
/**
* Wave 9 scripting module `aos/nick-fury/obligation-nemesis` (docs/phase7-wave9.md section 8.4, 3.7, 3.8, 3.33).
*
* Cards (5):
* - 50059 Discovered (obligation)
* - 50060 Orion (minion)
* - 50061 Acquire Infinity Formula (side_scheme)
* - 50062 Leviathan Soldier (minion)
* - 50063 Cold Storage (treachery)
*
* **Discovered (50059)**: "Give to the Nick Fury player" is data and engine rule (`discovered-constant` is that line,
* covered by the engine). When Revealed: change to Assault (threat stays, section 3.7), then no threat on the suit form
* is surge; otherwise the holder chooses 1 damage per threat on the suit form, or removes each threat. "In either
* case, discard this card": it is discarded whether it surged or the choice was made.
*
* **Orion (50060)**: Toughness is data. He can hold any number of tough status cards; Forced Response: after he takes
* any amount of damage (damage placed, so a tough card that absorbs it is not "taking"), give him a tough status card.
*
* **Acquire Infinity Formula (50061)**: Forced Response: after Nick Fury takes damage, give Orion a tough status card
* (nothing if he is not in play), then if Orion is not in play find him (encounter deck and discard pile, and the Nick
* Fury player's set-aside area where the nemesis set waits) and put him into play engaged with the Nick Fury player.
* Entering with Toughness he holds one tough status card.
*
* **Leviathan Soldier (50062)**: Toughness is data. [star] Forced Response: after he schemes, he deals 1 damage to the
* engaged player's identity.
*
* **Cold Storage (50063)**: When Revealed: search the encounter deck and discard pile for a Leviathan minion and put it
* into play engaged with you, then shuffle; with none to find, take 2 damage. [star] Boost: take 1 damage.
*/
var NICK_FURY_OBLIGATION_NEMESIS = defineAbilities({
	"50059.discovered-constant": coveredByEngineRule(),
	"50059.when-revealed": whenRevealed(changeAdditionalForm("suit", { toName: "Assault" }), ifThen(valueAtLeast(threatOn(YOUR_SUIT_FORM), 1), chooseOne(option("Take 1 damage for each threat on your suit form upgrade", takeDamage(threatOn(YOUR_SUIT_FORM))), option("Remove each threat from your suit form upgrade", removeThreat(threatOn(YOUR_SUIT_FORM), YOUR_SUIT_FORM))), surge()), discard(self)),
	"50060.orion-constant": constant(anyNumberOfToughStatusCards({ self: true })),
	"50060.orion-forced-response": forcedResponse(after.damage("self", { taken: true }), giveTough(self)),
	"50061.acquire-infinity-formula-forced-response": forcedResponse(after.damage(NICK_FURY, { taken: true }), giveTough(named("Orion")), ifThen(not(inPlay("Orion")), [
		selectCards("orion", atMost(1, anyOfCards(encounterCards(["deck", "discard"], orionQuery), setAside(eachPlayer, orionQuery), encounterSetAside(orionQuery)))),
		shuffleEncounterDeck(),
		putIntoPlay(chosen("orion"), FURY_PLAYER)
	])),
	"50062.leviathan-soldier-forced-response": forcedResponse(after.enemySchemes("self"), dealDamage(1, identityOf(engagedPlayerOf(self)))),
	"50063.when-revealed": whenRevealed(chooseCards("leviathan", encounterCards(["deck", "discard"], LEVIATHAN_MINION), {
		min: 1,
		max: 1
	}), shuffleEncounterDeck(), putIntoPlay(chosen("leviathan")), ifThen(choiceFoundNothing(), takeDamage(2))),
	"50063.boost": boost(takeDamage(1))
});
// ../cards/src/wave9/aos/nick-fury/support-upgrades-allies.ts
/** "After you resolve the ability of a Preparation card you control" (errata'd "trigger" to "resolve", RRG 1.8 p. 66). */
var YOU_RESOLVE_PREPARATION = {
	on: "abilityResolved",
	playerIs: "controller",
	sourceIs: {
		categories: [
			"ally",
			"event",
			"support",
			"upgrade"
		],
		trait: trait("PREPARATION")
	}
};
/**
* Wave 9 scripting module `aos/nick-fury/support-upgrades-allies` (docs/phase7-wave9.md section 8.4, 3.7, 3.8, 3.9).
* `card-groups.ts` maps this module to the ids below; keep the two in step.
*
* **50035a.assault-interrupt** (the suit form's front face): "Interrupt: When you attack, remove up to 3 threat from
* here -> this attack deals 1 additional damage for each threat removed this way." The cost is a chosen amount from 1
* to the smaller of 3 and the threat here (RRG 1.8 "Cost", p. 14: "up to" in a cost needs at least one), so it is not
* offered with 0 threat. The amount paid is `varOf("cost.removeThreat")`; `modifyAttack.extraDamage` adds it to the
* attack in progress (basic, "(attack)" ability or event). Break Cover (50034a), a forced interrupt to the same
* attack, resolves first (RRG 1.8 "Forced", p. 20), so an attack that breaks cover from Stealth can spend its banked
* threat.
*
* **50035b.stealth-forced-interrupt** (the back face): "Forced Interrupt (Hero): When an enemy would attack you, it
* schemes instead. Place 1 threat from that activation here instead of on the main scheme if there is 5 or less threat
* on this card." Only when the enemy would attack Nick Fury himself (an ally he controls, or another player, is not
* "you": ruling December 17, 2025 (3); an attack he is declared the defender of has already initiated). The
* replacement is `enemyScheme` with `divert` (section 3.9), `would` so it resolves before other interrupts to the
* attack; the activation is an ordinary scheme, so a confused or stunned enemy and "after [enemy] schemes" work as
* for any scheme (MC50 p. 22; RRG 1.8 "'Would'", p. 48).
*
* **50036.maria-hill-interrupt**: "[star] Interrupt: When Maria Hill thwarts, place the removed threat on your suit
* form upgrade." The thwart still removes its threat; the same amount is placed on the suit. Read in the interrupt
* window, `eventAmount` is the thwart's amount before it resolves, capped at the threat on the scheme (the same
* reading as Overwatch 30019: "the removed threat" is only what is there to remove). A thwart a crisis icon stops
* removes nothing but this still places (see the module's hand-off note).
*
* **50040.furys-flying-car-action**: "Hero Action: Exhaust Fury's Flying Car and remove 1 threat from your suit form
* upgrade -> ready Nick Fury. He gains the Aerial trait until the end of the round." Not usable with 0 threat on the
* suit (or with the suit not in play).
*
* **50041.safe-house-221-action**: "Alter-Ego Action: Exhaust Safe House #221 -> choose: heal 2 damage from Nick Fury,
* or place 1 threat on your suit form upgrade."
*
* **50042.em-shield-interrupt**: "Interrupt (defense): When you would take any amount of damage from an attack,
* discard EM Shield -> prevent all of that damage." Booster Boots' pattern (`damage` of your identity from an
* attack); only your identity, not an ally.
*
* **50043.eyepatch-camera-interrupt**: "Hero Interrupt: When any amount of threat would be placed on the main scheme,
* discard Eyepatch Camera -> place up to 3 of that threat on your suit form upgrade instead." The player chooses how
* many (0 to the smaller of 3 and the threat that would be placed; "up to" in an effect may be 0); that much is
* prevented on the scheme and placed on the suit, the rest still goes on the scheme.
*
* **50044.furys-watch-resource**: "Resource: Exhaust Fury's Watch and remove up to 2 threat from your suit form
* upgrade -> generate a [mental] resource for each threat you removed this way." No form word, so it pays in either
* form. The amount is 1 to the smaller of 2 and the threat on the suit (RRG 1.8 "Cost", p. 14), named in the payment
* (`ResourceAbilityUse.costSelection.removeThreat`; unnamed, the most), so the payment is priced with what it will
* generate; with 0 threat on the suit it is not a payment source. Overpaying is legal as for any generator (p. 13).
*
* **50045.intelligence-analysis-interrupt**: "Interrupt: When you reveal a treachery, discard Intelligence Analysis and
* remove 1 threat from your suit form upgrade -> cancel the effects of that treachery and discard it."
*
* **50046.secret-agent-response**: "Hero Response: After you resolve the ability of a Preparation card you control,
* move 1 threat from a scheme to your suit form upgrade." A scheme that holds threat is chosen; the threat moves
* under the scheme's own rules (a crisis icon stops it).
*
* Cards (9):
* - 50035a Assault (upgrade) / 50035b Stealth
* - 50036 Maria Hill (ally)
* - 50040 Fury's Flying Car (support)
* - 50041 Safe House #221 (support)
* - 50042 EM Shield (upgrade)
* - 50043 Eyepatch Camera (upgrade)
* - 50044 Fury's Watch (upgrade)
* - 50045 Intelligence Analysis (upgrade)
* - 50046 Secret Agent (upgrade)
*/
var NICK_FURY_SUPPORT_UPGRADES_ALLIES = defineAbilities({
	"50035a.assault-interrupt": interrupt(on.attacks(YOUR_IDENTITY), { cost: removeThreatUpToCost(self, 3) }, modifyAttack({ extraDamage: varOf("cost.removeThreat") })),
	"50035b.stealth-forced-interrupt": forcedInterrupt({
		on: "enemyAttack",
		targetIs: {
			categories: ["identity"],
			controller: "you"
		}
	}, {
		would: true,
		while: isHero()
	}, instead(enemyScheme(eventSource, { divert: {
		to: self,
		if: valueAtMost(threatOn(self), 5)
	} }))),
	"50036.maria-hill-interrupt": interrupt(on.thwarts("self"), placeThreat(min(eventAmount, threatOn({ kind: "eventTarget" })), YOUR_SUIT_FORM)),
	"50040.furys-flying-car-action": heroAction({ cost: [exhaustThis, removeThreatCost(YOUR_SUIT_FORM, 1)] }, ready(yourIdentity), gainTraitUntil(trait("AERIAL"), yourIdentity, "endOfRound")),
	"50041.safe-house-221-action": alterEgoAction({ cost: exhaustThis }, chooseOne(option("Heal 2 damage from Nick Fury", heal(2, yourIdentity)), option("Place 1 threat on your suit form upgrade", placeThreat(1, YOUR_SUIT_FORM)))),
	"50042.em-shield-interrupt": interrupt(on.damage(YOUR_IDENTITY, { fromAttack: true }), {
		label: "defense",
		cost: discardThis
	}, preventDamage()),
	"50043.eyepatch-camera-interrupt": heroInterrupt(on.threatPlaced(query("mainScheme")), { cost: discardThis }, chooseNumber("moved", min(eventAmount, 3)), preventThreat(varOf("moved.amount")), placeThreat(varOf("moved.amount"), YOUR_SUIT_FORM)),
	"50044.furys-watch-resource": resource(generatesAmount("mental", varOf("cost.removeThreat")), { cost: [exhaustThis, removeThreatUpToCost(YOUR_SUIT_FORM, 2)] }),
	"50045.intelligence-analysis-interrupt": interrupt({
		on: "encounterCardRevealing",
		playerIs: "controller",
		targetIs: { categories: ["treachery"] }
	}, { cost: [discardThis, removeThreatCost(YOUR_SUIT_FORM, 1)] }, cancelRevealedCard()),
	"50046.secret-agent-response": heroResponse(YOU_RESOLVE_PREPARATION, chooseTarget("scheme", query("scheme", { hasThreat: true })), moveThreat(chosen("scheme"), YOUR_SUIT_FORM, { amount: 1 }))
});
// ../cards/src/wave9/aos/pale-little-spider.ts
var BLACK_WIDOW = "Black Widow";
var PREPARATION$1 = trait("PREPARATION");
/** "After Black Widow schemes against you": a scheme is always against the player it is resolved against. */
var SCHEMES_AGAINST_YOU = {
	...after.enemySchemes("self"),
	playerIs: "controller"
};
/**
* Modular encounter set `pale_little_spider` (Agents of S.H.I.E.L.D., a Thunderbolt set; docs/phase7-wave9.md section
* 3.35, 3.25). Retaliate 1, Villainous and Victory 1 are data, and so is Handspring's "Attach to Black Widow.
* Otherwise, attach to the villain."
*
* **Black Widow (50148)**: Forced Response after she schemes against you: search the encounter deck and discard pile
* for a copy of Handspring and attach it to her (shuffle); when none is there, you are confused.
*
* **Handspring (50149)**: Forced Interrupt: damage from an attack that the attached enemy would take is dealt to the
* attacking character instead (the attack's damage, replaced; the attacker is not "attacked"), then it is discarded.
* Retaliate and any other ability of the attack still resolve.
*
* **Pride of the Red Room (50150)**: When Revealed: 1 additional threat for each Preparation card in play (any
* controller, attached to an enemy included).
*
* **Pale Little Spider (50151)**: reveals Black Widow (found, or engaged with the revealing player when in play), who
* activates against the revealing player; surge when nobody activated. Boost: confuse you; when already confused, 1
* threat on the main scheme.
*
* Cards (4):
* - 50148 Black Widow (minion)
* - 50149 Handspring (attachment)
* - 50150 Pride of the Red Room (side_scheme)
* - 50151 Pale Little Spider (treachery)
*/
var PALE_LITTLE_SPIDER = defineAbilities({
	"50148.black-widow-forced-response": forcedResponse(SCHEMES_AGAINST_YOU, selectCards("handspring", oneCopyOf(encounterCards(["deck", "discard"], { name: "Handspring" }))), ifThen(varAtLeast("handspring.count"), [attachCard(chosen("handspring"), self), shuffleEncounterDeck()], [shuffleEncounterDeck(), confuse(yourIdentity)])),
	"50149.handspring-forced-interrupt": forcedInterrupt(when.damage("host", { fromAttack: true }), instead(dealDamage(eventAmount, eventSource), discard(self))),
	"50150.when-revealed": whenRevealed(placeThreat(countOf(query([], { trait: PREPARATION$1 })), self)),
	"50151.when-revealed": whenRevealed(revealCard(find(query("minion", { name: BLACK_WIDOW })), you), enemyActivates(named(BLACK_WIDOW), {
		against: you,
		bind: "activated"
	}), ifThen(not(varAtLeast("activated.made")), surge())),
	"50151.boost": boost(ifThen(isConfused(yourIdentity), placeThreat(1, theMainScheme)), confuse(yourIdentity))
});
// ../cards/src/wave9/aos/power-of-the-atom.ts
var RADIOACTIVE_MAN = "Radioactive Man";
var GAMMA = trait("GAMMA");
/**
* Modular encounter set `power_of_the_atom` (Agents of S.H.I.E.L.D., a Thunderbolt set; docs/phase7-wave9.md sections
* 3.25, 3.34 and 3.35). Villainous and Victory 1 are data, and so is Radiation Exposure's stat box (-1 ATK, and -1 THW:
* RRG 1.8 erratum, p. 69, whose printed "SCH" box "should be a 'THW' modifier"; docs/phase7-wave9.md section 1.14
* item 3).
*
* **Radioactive Man (50152)**: Forced Response after he activates against you (an attack or a scheme): 1 damage to
* each character you control (your identity and your allies).
*
* **Radiation Exposure (50153)**: the star on the ATK box: "If attached identity has the Gamma trait, this attachment
* gives +1 ATK instead", so the data's -1 ATK becomes +1 with a constant +2 while the identity is Gamma (THW stays
* -1). Forced Response after you recover: discard 1 card from your hand (the cost), then discard this card; an empty
* hand pays nothing and keeps it.
*
* **Runaway Nuclear Reaction (50154)**: Forced Response after Radioactive Man is dealt any amount of damage: that
* amount of threat here (damage dealt, which a tough status card does not reduce: dealt-vs-taken audit), then at 10
* or more threat, 10 damage to each character (enemies included, RRG 1.8 "Character", p. 11) and it is discarded.
*
* **Power of the Atom (50155)**: reveals Radioactive Man (found, or engaged with the revealing player when in play),
* who activates against the revealing player; surge when nobody activated. Boost: 2 indirect damage to you.
*
* Cards (4):
* - 50152 Radioactive Man (minion)
* - 50153 Radiation Exposure (attachment)
* - 50154 Runaway Nuclear Reaction (side_scheme)
* - 50155 Power of the Atom (treachery)
*/
var POWER_OF_THE_ATOM = defineAbilities({
	"50152.radioactive-man-forced-response": forcedResponse(after.enemyActivates("self", { againstYou: true }), dealDamage(1, each(query("character", { controller: "you" })))),
	"50153.radiation-exposure-constant": constant(gets("atk", 2, { hostOfSelf: true }, { while: hasTrait(host, GAMMA) })),
	"50153.radiation-exposure-forced-response": forcedResponse(on.basicRecovery("host"), { cost: discardFromHandCost(1, 1) }, discard(self)),
	"50154.runaway-nuclear-reaction-forced-response": forcedResponse(on.damage(query("minion", { name: RADIOACTIVE_MAN }), { dealt: true }), placeThreat(eventAmount, self), ifThen(threatAtLeast(self, 10), [discard(self), dealDamage(10, each(query("character")))])),
	"50155.when-revealed": whenRevealed(revealCard(find(query("minion", { name: RADIOACTIVE_MAN })), you), enemyActivates(named(RADIOACTIVE_MAN), {
		against: you,
		bind: "activated"
	}), ifThen(not(varAtLeast("activated.made")), surge())),
	"50155.boost": boost(dealIndirectDamage(you, 2))
});
// ../cards/src/wave9/aos/scientist-supreme.ts
var AIM = trait("A.I.M.");
/** "Each A.I.M. minion in the victory display": the victory display is out of play, so it is counted, not queried. */
var AIM_MINIONS_IN_VICTORY_DISPLAY = victoryDisplayCount(query("minion", { trait: AIM }));
/**
* Modular encounter set `scientist_supreme` (Agents of S.H.I.E.L.D.; docs/phase7-wave9.md sections 3.1 and 3.35).
* Victory -1, Villainous, Vulnerable (the engine's keyword rule, section 3.1), Surge on Diplomatic Sanctions, boost
* icons, the acceleration icon and the side scheme's starting threat are data.
*
* **Scientist Supreme (50125)**: his attacks gain piercing and ranged.
*
* **Monica Rappaccini (50126)**: gains villainous while Scientist Supreme is in the victory display. The scan prints
* only "Victory -1. Vulnerable." (docs/phase7-wave9.md section 1.14 item 2), so the keyword is not printed.
*
* **Diplomatic Immunity (50127)**: When Revealed: places 1 acceleration token on this side scheme for each A.I.M.
* minion in the victory display.
*
* **Diplomatic Sanctions (50128)**: When Revealed: the revealing player discards 1 card from their hand for each A.I.M.
* minion in the victory display. Boost: this card gains 1 boost icon for each of them.
*
* Cards (4):
* - 50125 Scientist Supreme (minion)
* - 50126 Monica Rappaccini (minion)
* - 50127 Diplomatic Immunity (side_scheme)
* - 50128 Diplomatic Sanctions (treachery)
*/
var SCIENTIST_SUPREME = defineAbilities({
	"50125.scientist-supreme-constant": constant(attacksGainKeywords(["piercing", "ranged"], { attacker: { self: true } })),
	"50126.monica-rappaccini-constant": constant(gainsKeyword({ name: "villainous" }, { self: true }, { while: valueAtLeast(victoryDisplayCount(query("minion", { name: "Scientist Supreme" })), 1) })),
	"50127.when-revealed": whenRevealed(addAccelerationToken(self, AIM_MINIONS_IN_VICTORY_DISPLAY)),
	"50128.when-revealed": whenRevealed(discardFromHand(AIM_MINIONS_IN_VICTORY_DISPLAY)),
	"50128.boost": boost(adjustBoostCount(AIM_MINIONS_IN_VICTORY_DISPLAY))
});
// ../cards/src/wave9/aos/shield.ts
var SHIELD_TRAIT = trait("S.H.I.E.L.D.");
/** "1 S.H.I.E.L.D. ally or support they control", for the player the Trooper was engaged with. */
var TROOPER_VICTIMS = query(["ally", "support"], {
	trait: SHIELD_TRAIT,
	controlledBy: engagedPlayerOf(self)
});
var SHIELD_MINION$1 = query("minion", { trait: SHIELD_TRAIT });
/**
* Wave 9 scripting module `aos/shield` (docs/phase7-wave9.md section 8.4, 3.1, 3.35): the S.H.I.E.L.D. encounter set.
* Patrol, Vulnerable (the engine's keyword rule), the boost icons, Disavowed's hazard icon and Arrest Warrant's
* acceleration icon are data.
*
* **S.H.I.E.L.D. Trooper (50178)**: When Defeated: the engaged player discards 1 S.H.I.E.L.D. ally or support they
* control (their choice); if they control none, 2 threat go on the main scheme. A Vulnerable discard is not a defeat, so
* this does not resolve then.
*
* **Arrest Warrant (50179)**: an obligation that stays in play under the player it was dealt to. Alter-Ego Action:
* exhaust your identity or 1 S.H.I.E.L.D. ally, support or upgrade you control (two alternatives of one cost pick),
* then search the encounter deck and discard pile for a S.H.I.E.L.D. minion, shuffle, and the acting player reveals it
* (it engages them). "Discard this card" follows however the search ended (no minion to find included).
*
* **Disavowed (50180)**: each S.H.I.E.L.D. card costs 1 more to play, whoever plays it, while the scheme is in play.
* When Revealed: 1 threat here for each S.H.I.E.L.D. card in play, on top of its printed starting threat. The scheme
* does not count itself: it prints no trait line (the "S.H.I.E.L.D." in its footer is the encounter set name).
*
* Cards (3):
* - 50178 S.H.I.E.L.D. Trooper (minion)
* - 50179 Arrest Warrant (obligation)
* - 50180 Disavowed (side_scheme)
*/
var SHIELD$4 = defineAbilities({
	"50178.when-defeated": whenDefeated(ifThen(exists(TROOPER_VICTIMS), [chooseCards("victim", cards(each(TROOPER_VICTIMS)), {
		min: 1,
		max: 1,
		chooser: firstPlayer
	}), discard(chosen("victim"))], placeThreat(2, theMainScheme))),
	"50179.obligation": alterEgoAction({ cost: [exhaustCardsCost(query([
		"identity",
		"ally",
		"support",
		"upgrade"
	], { anyOf: [{ categories: ["identity"] }, { trait: SHIELD_TRAIT }] }))] }, chooseCards("minion", encounterCards(["deck", "discard"], SHIELD_MINION$1), {
		min: 1,
		max: 1
	}), shuffleEncounterDeck(), revealCard(chosen("minion")), discard(self)),
	"50180.disavowed-constant": constant(costModifier({
		delta: 1,
		appliesTo: query([], { trait: SHIELD_TRAIT })
	})),
	"50180.when-revealed": whenRevealed(placeThreat(countOf(query([], { trait: SHIELD_TRAIT })), self))
});
// ../cards/src/wave9/aos/supersonic.ts
var MACH_IV = "MACH-IV";
var AERIAL$5 = trait("AERIAL");
/**
* Modular encounter set `supersonic` (Agents of S.H.I.E.L.D., a Thunderbolt set; docs/phase7-wave9.md sections 3.25,
* 3.26, 3.34 and 3.35). Villainous, Victory 1, Hinder, Uses (4 missile counters), the attachments' hosts ("Attach to
* MACH-IV. Otherwise, ...") and Blasters' +1 ATK box are data.
*
* **MACH-IV (50156)**: RRG 1.8 erratum (p. 69; docs/phase7-wave9.md section 1.14 item 4): the scan's "cannot make basic
* defenses against MACH-IV's attacks" now reads "Each character without the Aerial trait cannot defend against
* MACH-IV's attacks", so no such character (ally, identity, or one an ability would declare the defender) is a
* legal defender; an Aerial one still is.
*
* **Blasters (50157)**: the attached enemy's attacks gain overkill and ranged (the star on its +1 ATK box). Hero
* Response after you attack and damage the attached enemy: spend two energy resources to discard it.
*
* **Heat-Seeking Missiles (50158)**: Forced Response after the attached enemy attacks you: remove 1 missile counter
* from here (the last one discards the card, Uses) and take 2 indirect damage.
*
* **Aerial Dogfight (50159)**: each Aerial character (an enemy or a player's) takes 2 less from each attack, unless
* the attacking character is Aerial, the card whose ability makes the attack is Aerial ("the attack has the Aerial
* trait": the RRG gives an attack no traits of its own, RRG 1.8 "Traits", p. 45), or the attack has ranged, printed
* on the attacker or granted to the attack. Damage that is not an attack's is not reduced.
*
* **Supersonic (50160)**: reveals MACH-IV (found, or engaged with the revealing player when in play), who activates
* against the revealing player; surge when nobody activated. Boost: an attack gains overkill and ranged.
*
* Cards (5):
* - 50156 MACH-IV (minion)
* - 50157 Blasters (attachment)
* - 50158 Heat-Seeking Missiles (attachment)
* - 50159 Aerial Dogfight (side_scheme)
* - 50160 Supersonic (treachery)
*/
var SUPERSONIC = defineAbilities({
	"50156.mach-iv-constant": constant(rule({
		kind: "cannotDefend",
		target: query("character", notMatching({ trait: AERIAL$5 })),
		attacker: { self: true }
	})),
	"50157.blasters-constant": constant(attacksGainKeywords(["overkill", "ranged"], { attacker: query("enemy", { hostOfSelf: true }) })),
	"50157.blasters-response": heroResponse(on.attacks(query("identity"), {
		target: { hostOfSelf: true },
		damages: true,
		byYou: true
	}), { cost: spend({ energy: 2 }) }, discard(self)),
	"50158.heat-seeking-missiles-forced-response": forcedResponse(after.enemyAttacks("host", { againstYou: true }), removeCountersFrom(self, "missile", 1), dealIndirectDamage(you, 2)),
	"50159.aerial-dogfight-constant": constant(reducesAttackDamageTaken(query("character", { trait: AERIAL$5 }), 2, {
		exceptAttacker: { trait: AERIAL$5 },
		exceptAttackCard: { trait: AERIAL$5 },
		exceptAttackKeyword: "ranged"
	})),
	"50160.when-revealed": whenRevealed(revealCard(find(query("minion", { name: MACH_IV })), you), enemyActivates(named(MACH_IV), {
		against: you,
		bind: "activated"
	}), ifThen(not(varAtLeast("activated.made")), surge())),
	"50160.boost": boost(ifThen(activationIs("attack"), modifyAttack({
		overkill: true,
		keywords: ["ranged"]
	})))
});
// ../cards/src/wave9/aos/the-leaper.ts
var BATROC = "Batroc";
/**
* Modular encounter set `the_leaper` (Agents of S.H.I.E.L.D., a Thunderbolt set; docs/phase7-wave9.md sections 3.24,
* 3.35). Villainous and Victory 1 are data.
*
* **Batroc (50161)**: Forced Interrupt: when he engages a player (revealed into play, found, moved by a card), that
* player discards 1 card from their hand. The ability is on an encounter card, so the player is `eventPlayer`.
*
* **Coup de Foudre (50162)**: Forced Interrupt: when any minion engages a player, that player discards the top X
* cards of their deck, X the boost icons on that minion (counted as a card effect counts them, so Crest and Chaos
* Control apply), then 1 threat is placed here for each printed energy resource among the discarded cards.
*
* **Batroc the Leaper (50163)**: finds and reveals Batroc (when in play he engages the revealing player), who
* activates against that player; surge when nobody activated. Boost: discard 1 card from your hand.
*
* **Parcours du Combattant (50164)**: Surge (data). When Revealed: every player engages the minions engaged with the
* player clockwise from them, all at once. Boost: after this attack resolves, engage a minion in play that is not
* engaged with you.
*
* Cards (4):
* - 50161 Batroc (minion)
* - 50162 Coup de Foudre (side_scheme)
* - 50163 Batroc the Leaper (treachery)
* - 50164 Parcours du Combattant (treachery)
*/
var THE_LEAPER = defineAbilities({
	"50161.batroc-forced-interrupt": forcedInterrupt({
		on: "minionEngaged",
		selfIs: "target"
	}, discardFromHand(1, eventPlayer)),
	"50162.coup-de-foudre-forced-interrupt": forcedInterrupt({ on: "minionEngaged" }, countBoostIcons(eventTarget, "icons"), moveCards(zone("deck", eventPlayer, { top: varOf("icons.boostIcons") }), "discard", "discarded"), placeThreat(totalPrintedResources(chosen("discarded"), ["energy"]), self)),
	"50163.when-revealed": whenRevealed(revealCard(find(query("minion", { name: BATROC })), you), enemyActivates(named(BATROC), {
		against: you,
		bind: "activated"
	}), ifThen(not(varAtLeast("activated.made")), surge())),
	"50163.boost": boost(discardFromHand(1, you)),
	"50164.when-revealed": whenRevealed(rotateEngagement()),
	"50164.boost": boost(ifThen(activationIs("attack"), atEndOfActivation(chooseTarget("minion", query("minion", notMatching({ engagedWithPlayer: you })), { chooser: firstPlayer }), engage(chosen("minion"), you))))
});
// ../cards/src/wave9/aos/thunderbolts.ts
/**
* Wave 9 scripting module `aos/thunderbolts` (docs/phase7-wave9.md sections 2.5, 3.21 to 3.24; MC50 p. 15): the
* Thunderbolts scenario, Citizen V, the main scheme, the Justice, Like Lightning environment and the set's cards.
* `card-groups.ts` maps this module to the ids below; keep the two in step.
*
* **Setup (50130a).** The scenario builder sets 1 + 1[per_hero] modular sets aside whole (`setAsideModularSets`, from
* the ten sets with an Elite, Thunderbolt minion). The Setup shuffles every one of them into the encounter deck, then
* takes each Elite, Thunderbolt minion back out to the set-aside area (a shuffled-in set cannot leave its minion
* behind: the engine shuffles whatever is still set aside) and reveals Justice, Like Lightning. Jolt is not Elite and
* stays in the deck.
*
* **Justice, Like Lightning (50131a).** Each player reveals a random set-aside Thunderbolt minion (it engages them);
* the remaining one is revealed too and held by the environment: it is in play, engaged with nobody (owner questions
* 25 to 27 of the wave 9 spec: a held minion that leaves engagement is engaged like any other; "reveal and attach" is
* a reveal, so its When Revealed resolves, Q26 = B; the minion is discarded undefeated if the environment leaves
* play). The card names no player for that reveal, so the first player resolves it (RRG 1.8 "First Player", p. 19):
* "you" in the held minion's When Revealed is the first player, and a surge deals them a facedown card. It engages
* nobody, so its quickstrike has no one to attack (RRG 1.8 "Quickstrike", p. 36). In expert mode each of them gets a
* tough status card.
*
* **Thunderbolt Backup (50131b), the end-of-round swap.** "When the round ends" is the villain phase ending, after
* step five has already passed the first player token, so "the first player chooses" among tied minions is the NEW
* first player (MC50 p. 22 FAQ: ties, including no damage, are the first player's choice).
*
* **Citizen V (50129a/b).** The engine checks a stun or confuse status before "would activate", so a stunned or
* confused Citizen V discards the status and the interrupt never runs: he does not heal (owner decision Q2 = A, MC50
* p. 22). Step two is `gameStep enemyActivations`; Citizen V's Sword and Tap In activate him outside it, so he
* activates normally.
*
* **Apprehending Rogue Agents 1B (50130b).** The "engages that player" response checks the attacked minion is still in
* play: one the attack defeated is in the victory display and engages nobody.
*
* **Citizen V's Sword (50132).** The data's `attachesTo` is `{ namedCard, "Citizen V. He activates against you" }` (the
* sentence's tail is in the name), so the card finds no host and is discarded when revealed until the content package
* says `{ kind: "villain" }`; the tests run on the card with that one field corrected. Tap In (50138): the revealing
* player breaks a tie for "the least damage" (the Backup's FAQ names the first player for 131B only).
*
* **Down but Not Out (50137).** The random Thunderbolt minion is revealed by the player who revealed the treachery, so
* it enters play engaged with them like any revealed minion (RRG 1.8 "Reveal", p. 38, step 2), its When Revealed and
* quickstrike included; it is not held by the environment. It comes back with no damage and takes placed damage
* (not dealt: a tough status card stays) down to 5 remaining hit points, none if it has 5 or fewer. It leaves the
* victory display, so Citizen V's count drops with it. "Then, remove this card from the game" happens in both cases
* (owner decision Q29 = B, over RRG 1.8 "'Then'", p. 44; worth official clarification): with no Thunderbolt minion in
* the display nothing is revealed, the treachery is still removed from the game, and, as printed ("If no minion
* entered play this way, this card gains surge"), it gains surge: its player is dealt a facedown encounter card.
*
* Cards (10):
* - 50129a Citizen V (villain)
* - 50130a Apprehending Rogue Agents (main_scheme)
* - 50131a Justice, Like Lightning (environment)
* - 50132 Citizen V's Sword (attachment)
* - 50133 Jolt (minion)
* - 50134 Innocent Bystanders (obligation)
* - 50135 The Coming Storm (side_scheme)
* - 50136 Rumbling Thunder (side_scheme)
* - 50137 Down but Not Out (treachery)
* - 50138 Tap In (treachery)
*/
var THUNDERBOLT = trait("THUNDERBOLT");
/** "Thunderbolt minion": a minion in play with the trait, a held one included. */
var THUNDERBOLT_MINIONS = query("minion", { trait: THUNDERBOLT });
var ELITE_THUNDERBOLT_MINIONS = query("minion", {
	trait: trait("ELITE"),
	anyTrait: [THUNDERBOLT]
});
var CITIZEN_V = "Citizen V";
var JUSTICE = "Justice, Like Lightning";
/** The minion attached here (the environment's held minion). */
var HELD_HERE = {
	kind: "attachmentsOf",
	of: self,
	filter: query("minion")
};
/** The minion attached here, other than the one chosen as the most damaged. */
var HELD_HERE_OTHER_THAN_MOST = {
	kind: "attachmentsOf",
	of: self,
	filter: query("minion", { excluding: chosen("most") })
};
/** "During step two of the villain phase" (activate the villain against each player, then their minions). */
var duringStepTwo = {
	kind: "gameStep",
	phase: "villain",
	step: "enemyActivations"
};
/**
* Citizen V, both faces: "cannot be defeated unless there are at least 1[per_hero] Thunderbolt minions in the victory
* display" (a rule that holds while the count is short), and the interrupt that gives up a step-two activation against
* a player engaged with a Thunderbolt minion to heal instead (4, or 6 on the B face).
*/
var citizenVConstant = () => constant(rule({
	kind: "cannotBeDefeated",
	target: { self: true },
	while: not(valueAtLeast(victoryDisplayCount(THUNDERBOLT_MINIONS), perHero(1)))
}));
var citizenVInterrupt = (healed) => forcedInterrupt(on.enemyActivating("self"), ifThen(allOf(duringStepTwo, exists(query("minion", {
	trait: THUNDERBOLT,
	engagedWithPlayer: eventPlayer
}))), [cancelIt(), heal(healed, self)]));
/** The 50135 / 50136 When Revealed. */
var rotate = () => whenRevealed(rotateEngagement());
var THUNDERBOLTS = defineAbilities({
	"50129a.citizen-v-constant": citizenVConstant(),
	"50129a.citizen-v-forced-interrupt": citizenVInterrupt(4),
	"50129b.citizen-v-constant": citizenVConstant(),
	"50129b.citizen-v-forced-interrupt": citizenVInterrupt(6),
	"50130a.setup": setup(repeatTimes(setAsideModularSetCount, shuffleInSetAsideModularSet()), moveCards(encounterCards(["deck"], ELITE_THUNDERBOLT_MINIONS), "encounterSetAside"), shuffleEncounterDeck(), selectCards("environment", encounterCards(["deck"], { name: JUSTICE })), revealCard(chosen("environment"), firstPlayer)),
	"50130b.apprehending-rogue-agents-constant": constant(gainsKeyword({ name: "guard" }, THUNDERBOLT_MINIONS)),
	"50130b.apprehending-rogue-agents-forced-response": forcedResponse({
		on: "characterAttacked",
		targetIs: THUNDERBOLT_MINIONS
	}, ifThen(refMatches(eventTarget, THUNDERBOLT_MINIONS), engage(eventTarget, eventPlayer))),
	"50131a.when-revealed": whenRevealed(forEachPlayer(eachPlayer, selectCards("minion", encounterSetAside(THUNDERBOLT_MINIONS, { random: 1 })), revealCard(chosen("minion"), thatPlayer), ifThen(inMode("expert"), giveStatus(chosen("minion"), "tough"))), selectCards("held", encounterSetAside(THUNDERBOLT_MINIONS, { random: 1 })), revealHeldMinion(chosen("held"), firstPlayer), ifThen(inMode("expert"), giveStatus(chosen("held"), "tough")), flipCard(self)),
	"50131b.thunderbolt-backup-forced-interrupt": forcedInterrupt(on.roundEnding(), bindTargets("tied", superlative("highest", each(THUNDERBOLT_MINIONS), damageOn(chosen("candidate")))), chooseTarget("most", { inSlot: "tied" }, { chooser: firstPlayer }), engage(HELD_HERE_OTHER_THAN_MOST, engagedPlayerOf(chosen("most"))), holdMinion(chosen("most")), heal(perHero(1), HELD_HERE), ifThen(inMode("expert"), [heal(perHero(1), HELD_HERE), giveStatus(HELD_HERE, "tough")])),
	"50132.when-revealed": whenRevealed(enemyActivates(theVillain, { against: you })),
	"50132.citizen-vs-sword-response": heroResponse(after.attacks(query("identity"), {
		byYou: true,
		target: { hostOfSelf: true },
		damages: true
	}), { cost: spend({ physical: 2 }) }, discard(self)),
	"50133.when-defeated": whenDefeated(placeThreat(3, theMainScheme)),
	"50133.jolt-action": heroAction({ cost: exhaustYourHero }, addCounters("parley", 1), ifThen(valueAtLeast(countersOn(self, "parley"), 3), moveCards(cards(self), "removedFromGame"))),
	"50134.innocent-bystanders-constant": constant(),
	"50134.innocent-bystanders-forced-response": forcedResponse(on.either(after.attacks(query("identity"), {
		byYou: true,
		target: query("enemy")
	}), after.enemyAttacks(query("enemy"), { againstYou: true })), chooseOne(option("Spend 1 resource of any type", spendResources({ generic: 1 }, "spent")), option("Place threat on the main scheme", placeThreat(ifElse(inMode("expert"), 2, 1), theMainScheme))), removeCountersFrom(self, "bystander", 1)),
	"50135.when-revealed": rotate(),
	"50136.when-revealed": rotate(),
	"50137.when-revealed": whenRevealed(selectCards("minion", victoryDisplayCards(THUNDERBOLT_MINIONS, { random: 1 })), revealCard(chosen("minion"), you), placeDamage(max(0, sum(remainingHpOf(chosen("minion")), -5)), chosen("minion")), moveCards(cards(self), "removedFromGame"), ifThen(not(varAtLeast("minion.count")), surge())),
	"50138.when-revealed": whenRevealed(bindTargets("least", superlative("lowest", each(query("minion", {
		trait: THUNDERBOLT,
		not: query("minion", { engagedWith: "you" })
	})), damageOn(chosen("candidate")))), chooseTarget("minion", { inSlot: "least" }, { chooser: firstPlayer }), engage(chosen("minion"), you), enemyActivates(chosen("minion"), {
		against: you,
		bind: "activated"
	}), ifThen(not(made("activated")), enemyActivates(named(CITIZEN_V), { against: you })))
});
// ../cards/src/wave9/aos/pack.ts
/**
* The `aos` product as a built-in pack: its cards and every script they need.
*
* The Agents of S.H.I.E.L.D. campaign box (Maria Hill, Nick Fury, its scenarios, modular sets and the Executive Board
* evidence campaign set), scripted from per-group modules. `../card-groups.ts` maps every module to its card ids. The
* campaign definition is `../../campaigns/aos.ts`. See docs/phase7-wave9.md.
*/
var AOS_BUILTIN_PACK = defineBuiltinPack({
	manifest: {
		id: "aos",
		kind: "campaign",
		name: AOS_PACK.name,
		product: AOS_PACK
	},
	cards: AOS_CARDS,
	encounterSets: AOS_ENCOUNTER_SETS,
	scenarios: AOS_SCENARIOS,
	decks: AOS_STARTER_DECKS,
	abilities: mergeRegistries(AIM_ABDUCTION, AIM_SCIENCE, AOS_ASPECT_BASIC, BARON_ZEMO, BATROC$1, BATROCS_BRIGADE, BLACK_WIDOW$1, EXECUTIVE_BOARD_EVIDENCE, EXECUTIVE_BOARD, GRAVITATIONAL_PULL, HARD_SOUND, MARIA_HILL_EVENTS, MARIA_HILL_IDENTITY, MARIA_HILL_OBLIGATION_NEMESIS, MARIA_HILL_SUPPORT_UPGRADES_ALLIES, MODOK, NICK_FURY_EVENTS, NICK_FURY_IDENTITY, NICK_FURY_OBLIGATION_NEMESIS, NICK_FURY_SUPPORT_UPGRADES_ALLIES, PALE_LITTLE_SPIDER, POWER_OF_THE_ATOM, SCIENTIST_SUPREME, SHIELD$4, SUPERSONIC, THE_LEAPER, THUNDERBOLTS)
});
// ../cards/src/wave9/bp/black-panther/identity.ts
/** The Black Panther upgrades this player controls: the cards "the 'Special' ability on 1 Black Panther upgrade you control" names. */
var YOUR_BLACK_PANTHER_UPGRADES = query("upgrade", {
	controller: "you",
	trait: TRAIT.BLACK_PANTHER
});
/**
* The shared body of 51001a and T'Challa 51002: choose 1 Black Panther upgrade you control, resolve its "Special".
* With no such upgrade nothing is asked and nothing resolves. Resolving a Special is not a basic power, so no response
* chains off it (RRG 1.8 "Special", p. 40).
*/
var RESOLVE_ONE_SPECIAL = [chooseTarget("upgrade", YOUR_BLACK_PANTHER_UPGRADES), resolveSpecialsOf(chosen("upgrade"))];
/**
* Wave 9 scripting module `bp/black-panther/identity` (docs/phase7-wave9.md section 8.4, 3.36, 3.37).
*
* Cards (1):
* - 51001a Black Panther (hero_identity) / 51001b Shuri
*
* **51001a (hero face)**: "Response: After Black Panther uses a basic power, resolve the 'Special' ability on 1
* Black Panther upgrade you control." An optional response to his own basic attack, thwart or defense (hero form only:
* the ability is printed on the hero face). Alter-ego Shuri has no basic power response.
*
* **51001b (alter-ego face)**: "Inventor — Action: Exhaust Shuri → search your deck for a Black Panther or Tech
* upgrade and play it, reducing its resource cost by 2. (Limit once per round.)" The whole deck is searched and only an
* upgrade with either trait (of any aspect) that she may play now and can pay for after the reduction is offered; the
* rest of its cost is paid as for any play, and it is played, so "after you play" responses answer. The deck is
* shuffled once the upgrade has entered play, or at once when none was played (RRG 1.8 "Search", p. 39). With nothing
* to find the action can still be used (RRG 1.8 "Target", p. 43: "An ability with a search effect requires only a
* searchable game area in order to initiate"): Shuri exhausts and the deck is shuffled.
*/
var BLACK_PANTHER_IDENTITY = defineAbilities({
	"51001a.black-panther-response": response(after.basicPowerUsed("self"), ...RESOLVE_ONE_SPECIAL),
	"51001b.inventor": alterEgoAction({
		cost: exhaustYourHero,
		limit: oncePerRound
	}, playFromDeckReducingCost(2, you, { filter: query("upgrade", { anyTrait: [TRAIT.BLACK_PANTHER, TRAIT.TECH] }) }))
});
// ../cards/src/wave9/bp/aspect-basic.ts
var ELITE$3 = trait("ELITE");
var DORA_MILAJE = trait("DORA MILAJE");
var WAKANDA$1 = trait("WAKANDA");
var REDEEMED = trait("REDEEMED");
/**
* Wave 9 scripting module `bp/aspect-basic` (docs/phase7-wave9.md section 8.4), (51014 to 51030, 51036 to 51038). `card-groups.ts` maps this module to the ids
* below; keep the two in step.
*
* **51014.manifold-response**: the chosen player (any, the first of the two in the text being the controller's choice)
* searches their own deck and discard pile for a player side scheme; the search is compulsory when one exists (owner
* ruling), the card goes to that player's hand and their deck is shuffled.
*
* **51015.infiltration-action**: the number and the discard are before the arrow, so they are the cost
* (`discardChosenFromEncounterDeckCost`, docs/phase7-wave9.md section 3.43 (a)). The player may choose more than the
* deck holds: the deck's cards are discarded, the deck is reset with an acceleration token and the cost is paid (RRG
* 1.8 "Encounter Deck", p. 17), and "for each card discarded this way" counts the cards that were discarded. The
* threat is one thwart of that size against one scheme, as Legal Practice 01023's same sentence is. "Put 1 minion
* discarded this way into play" is mandatory when a minion was discarded, the player choosing among several; the
* minion is taken from where it is, the new deck included when the discard emptied the old one (as Hammer Throw's
* minion is; no ruling, reported as an open question).
*
* **51016.when-defeated**: "the defeating player" looks at, chooses and orders. A card is "scenario-specific" when it
* belongs to the encounter set of the scenario's main scheme (RRG 1.8 "Scenario-Specific Card", p. 39); a card from the
* victory display is out of the deck, the rest go back on the top and/or bottom in any order.
*
* **51017.show-of-empathy-forced-interrupt**: the threat being removed (`eventAmount`) lands as tokens on a non-Elite
* minion chosen by the player who removed it, else by the scheme's controller. Then, once, if that minion's threat
* is at least its remaining hit points, the scheme goes to the victory display and 1 set-aside Redemption attaches to
* the minion. Redemption's own "take control ... Redeemed ally" text is 51036's constant.
*
* **51018.the-raft-response**: the tuck is printed before the arrow (a cost), and a cost that cannot be paid stops
* the ability being initiated (RRG 1.8 "Cost", p. 13). The engine has no tuck cost, so the trigger hears only a minion
* that left play for the encounter discard pile (`eventIs: { to: "encounterDiscard" }`): one that went to the victory
* display (Victory X), was removed from the game or was dealt to a player is not offered. The tuck is then the first
* effect, and the rest stays guarded on the minion being tucked, for a minion an earlier response moved out of the
* discard pile. Only then are threat removed (the tucked minion's printed SCH) and, at 4 or more tucked minions, 1
* random one dealt facedown to a player the controller picks; that deal is heard by "when a player would be dealt an
* encounter card" (docs/phase7-wave9.md section 3.45), and replaced, the minion stays tucked.
*
* **51019.invisibility-gear-interrupt**: the mirror of Ready for a Fight (52019); "would attack you" is replaced by
* that enemy's scheme. **51020.sonic-rifle-action**: a reprint of Venom's 20015, aliased.
*
* **51021.sting-operation-response**: the minion is discarded, not defeated.
*
* **51022.aneka-response / 51022.aneka-special**: "another Dora Milaje ally" is any player's, resolved with Aneka's
* controller as "you". The Special removes 1 threat from a scheme.
*
* **51023.ayo-response / 51024.okoye-response**: the same as Aneka's. **51023.ayo-special**: 1 damage to an enemy (not
* an attack). **51024.okoye-special**: a Wakanda hero or ally, any player's, gets +1 THW and +1 ATK until the end of
* the phase. Whoever controls the Special's ally chooses (the engine resolves a Special for its own card's controller).
*
* **51025.heart-of-the-panther-action**: the search is compulsory when a Black Panther upgrade is in the deck or discard
* pile; the card is put into play (as an upgrade, on its controller's identity) and the deck shuffled; then up to 4
* Black Panther upgrades the player controls, the new one too, are chosen and their Specials resolved in an order the
* player picks. Team-Up and "Max 1 per deck" are data.
*
* **51026.when-defeated**: a reprint of 40027, aliased.
*
* **51030.dora-milaje-constant**: the whole printed cost is ignored while your identity has the Wakanda trait (a
* reduction by the printed cost read from the hand, so an increase such as T'Challa's Shadow still applies).
* **51030.dora-milaje-action**: the Special of 1 Dora Milaje ally, then heal 1 from that ally.
*
* **51036.redemption-constant**: Mind Control's rule (34009) with the Redeemed trait. The controller of Redemption is the
* controller of the minion.
*
* **51037.white-wolf-forced-response**: after White Wolf attacks, 1 threat on the main scheme.
*
* **51038.target-spotter-interrupt**: when a minion would engage any player, the minion cannot activate until the end
* of the phase, and engages the player who used the card instead (RRG 1.8 FAQ "Target Spotter (#38)", p. 65).
*
* Cards (20):
* - 51014 Manifold (ally)
* - 51015 Infiltration (event)
* - 51016 Going Undercover (player_side_scheme)
* - 51017 Show of Empathy (player_side_scheme)
* - 51018 The Raft (support)
* - 51019 Invisibility Gear (upgrade)
* - 51020 Sonic Rifle (upgrade)
* - 51021 Sting Operation (upgrade)
* - 51022 Aneka (ally)
* - 51023 Ayo (ally)
* - 51024 Okoye (ally)
* - 51025 Heart of the Panther (event)
* - 51026 Build Support (player_side_scheme)
* - 51027 Energy (resource)
* - 51028 Genius (resource)
* - 51029 Strength (resource)
* - 51030 Dora Milaje (support)
* - 51036 Redemption (upgrade)
* - 51037 White Wolf (ally)
* - 51038 Target Spotter (support)

*/
var BP_ASPECT_BASIC = defineAbilities({
	"51014.manifold-response": response(after.entersPlay("self"), choosePlayer("player"), chooseCards("found", zone(["deck", "discard"], chosenPlayer("player"), { filter: query("sideScheme") }), {
		min: 1,
		max: 1,
		chooser: chosenPlayer("player")
	}), moveCards(cards(chosen("found")), "hand"), {
		kind: "shuffleDeck",
		player: chosenPlayer("player")
	}),
	"51015.infiltration-action": heroAction({
		label: "thwart",
		cost: discardChosenFromEncounterDeckCost("discarded", {
			min: 1,
			max: 5
		})
	}, thwartAScheme(varOf("discarded.count")), chooseCards("minion", cards(chosen("discarded"), query("minion")), {
		min: 1,
		max: 1
	}), putIntoPlay(chosen("minion"), you)),
	"51016.when-defeated": whenDefeated(lookAt(encounterCards(["deck"], void 0, 5), {
		bind: "looked",
		viewer: defeatingPlayer
	}), chooseCards("kept", cards(chosen("looked"), query([], { scenarioSpecific: false })), {
		min: 0,
		max: 1,
		chooser: defeatingPlayer
	}), addToVictoryDisplay(cards(chosen("kept"))), andThen(placeOnTopOrBottom(cards(chosen("looked"), { excludeSlots: ["kept"] }), defeatingPlayer))),
	"51017.show-of-empathy-forced-interrupt": forcedInterrupt({
		on: "removeThreat",
		selfIs: "target"
	}, chooseTarget("minion", query("minion", { withoutTrait: ELITE$3 }), { chooser: playerOrElse(eventPlayer, you) }), ifThen(exists(query("minion", { inSlot: "minion" })), [placeThreat(min(eventAmount, threatOn(self)), chosen("minion"), { ofRemovedThreat: true }), ifThen(valueAtLeast(threatOn(chosen("minion")), remainingHpOf(chosen("minion"))), [
		selectCards("redemption", encounterSetAside(query("upgrade", { name: "Redemption" }), { random: 1 })),
		addToVictoryDisplay(cards(self)),
		putIntoPlay(chosen("redemption"), playerOrElse(eventPlayer, you)),
		attachCard(chosen("redemption"), chosen("minion"))
	])])),
	"51018.the-raft-response": response({
		...after.leavesPlay(query("minion")),
		eventIs: { to: "encounterDiscard" }
	}, bindTargets("left", eventTarget), tuckCards(encounterCards(["discard"], { inSlot: "left" }), self), ifThen(valueAtLeast(tuckedCount(self, { inSlot: "left" }), 1), [removeThreatFromAScheme(printedStatOf(chosen("left"), "sch")), ifThen(valueAtLeast(tuckedCount(self, query("minion")), 4), [
		selectCards("loose", tuckedUnder(self, {
			random: 1,
			filter: query("minion")
		})),
		choosePlayer("dealt"),
		dealAsEncounterCard(chosen("loose"), chosenPlayer("dealt"))
	])])),
	"51019.invisibility-gear-interrupt": interrupt(on.enemyAttacks(query("enemy"), { againstYou: true }), {
		cost: discardThis,
		would: true
	}, instead(enemyScheme(eventSource))),
	"51020.sonic-rifle-action": VENOM_KIT["20015.sonic-rifle-action"],
	"51021.sting-operation-response": response(after.enemySchemes(query("minion", { withoutTrait: ELITE$3 })), { cost: discardThis }, discard(eventSource)),
	"51022.aneka-response": response(after.basicPowerUsed("self"), chooseTarget("ally", query("ally", {
		trait: DORA_MILAJE,
		not: { self: true }
	})), resolveSpecialsOf(chosen("ally"), you)),
	"51022.aneka-special": special(...removeThreatFromAScheme(1)),
	"51023.ayo-response": response(after.basicPowerUsed("self"), chooseTarget("ally", query("ally", {
		trait: DORA_MILAJE,
		not: { self: true }
	})), resolveSpecialsOf(chosen("ally"), you)),
	"51023.ayo-special": special(chooseTarget("enemy", query("enemy")), dealDamage(1, chosen("enemy"))),
	"51024.okoye-response": response(after.basicPowerUsed("self"), chooseTarget("ally", query("ally", {
		trait: DORA_MILAJE,
		not: { self: true }
	})), resolveSpecialsOf(chosen("ally"), you)),
	"51024.okoye-special": special(chooseTarget("character", query(["hero", "ally"], { trait: WAKANDA$1 })), modifyStat("thw", 1, chosen("character"), "endOfPhase"), modifyStat("atk", 1, chosen("character"), "endOfPhase")),
	"51025.heart-of-the-panther-action": heroAction(chooseCards("found", zone(["deck", "discard"], you, { filter: query("upgrade", { trait: TRAIT.BLACK_PANTHER }) }), {
		min: 1,
		max: 1
	}), putIntoPlay(chosen("found"), you), shuffleDeck(), chooseCards("specials", cards(each(YOUR_BLACK_PANTHER_UPGRADES)), {
		min: 1,
		max: 4
	}), resolveSpecialsOf(chosen("specials"), you)),
	"51026.when-defeated": NEXT_EVOL_PRECON_CABLE_DECK["40027.when-defeated"],
	"51030.dora-milaje-constant": constant(costModifier({
		delta: scaled(printedCostOf(self), { times: -1 }),
		appliesTo: query("support", { self: true }),
		while: youHaveTrait(WAKANDA$1),
		activeIn: "hand"
	})),
	"51030.dora-milaje-action": action({ cost: exhaustThis }, chooseTarget("ally", query("ally", { trait: DORA_MILAJE })), resolveSpecialsOf(chosen("ally"), you), heal(1, chosen("ally"))),
	"51036.redemption-constant": constant(treatAttachedMinionAsAlly([REDEEMED], 1)),
	"51037.white-wolf-forced-response": forcedResponse(after.attacks("self"), placeThreat(1, theMainScheme)),
	"51038.target-spotter-interrupt": interrupt({ on: "minionEngaged" }, { cost: removeCounter("target") }, bindTargets("minion", eventTarget), applyRuleUntil({
		kind: "cannotActivate",
		target: query("minion", { inSlot: "minion" })
	}, "endOfPhase"), engage(chosen("minion"), you))
});
// ../cards/src/wave9/bp/black-panther/events.ts
/**
* Wave 9 scripting module `bp/black-panther/events` (docs/phase7-wave9.md section 8.4, 3.36).
*
* Cards (4):
* - 51003 Clawed Strike (event): "Hero Action (attack): Deal 4 damage to an enemy. Resolve the 'Special' ability on 1
*   Black Panther upgrade you control." The 4 damage is an attack (the "(attack)" label), so guard applies to the
*   chosen enemy; the Special follows it as a separate step, and with no such upgrade nothing is asked.
* - 51004 On the Prowl (event): the same with "(thwart): Remove 3 threat from a scheme".
* - 51005 Wakanda Forever! (event): Core's 01043 wording, "each Black Panther upgrade you control in any order".
* - 51006 Vibranium (resource): no text; it only produces its two wild icons, so it has no ability ref.
*/
var BLACK_PANTHER_EVENTS = defineAbilities({
	"51003.clawed-strike-action": heroAction({ label: "attack" }, attackAnEnemy(4), ...RESOLVE_ONE_SPECIAL),
	"51004.on-the-prowl-action": heroAction({ label: "thwart" }, thwartAScheme(3), ...RESOLVE_ONE_SPECIAL),
	"51005.wakanda-forever-action": heroAction(resolveSpecials(YOUR_BLACK_PANTHER_UPGRADES))
});
// ../cards/src/wave9/bp/black-panther/obligation-nemesis.ts
/** The exact printed name of a Black Panther card, read from its data so no script repeats the string. */
var nameOf = (code) => {
	const card = BP_CARDS.find((c) => c.id === code);
	if (!card) throw new Error(`no bp card ${code}`);
	return card.name;
};
var MUSIC = nameOf("51034");
var MANIPULATED_MUSIC = nameOf("51033");
/** "Find [a card named X]": the encounter deck and discard pile and the set-aside areas, at most one card. */
var findNamed = (slot, type, name) => selectCards(slot, atMost(1, anyOfCards(encounterCards(["deck", "discard"], query(type, { name })), setAside(you, query(type, { name })), encounterSetAside(query(type, { name })))));
/**
* Black Panther's (Shuri) obligation and nemesis set (51031 to 51035), docs/phase7-wave9.md section 7, 3.52.
*
* Cards (5):
* - 51031 T'Challa's Shadow (obligation)
* - 51032 Klaw (minion)
* - 51033 Manipulated M.U.S.I.C. (side_scheme)
* - 51034 M.U.S.I.C. (minion)
* - 51035 The Scream (treachery)
*
* **T'Challa's Shadow (51031)**: "Give to the Shuri player", Uses (4 doubt counters) and Victory 0 are data (the
* obligation enters its holder's play area when revealed and stays there). Each card its holder plays costs 1 more; its
* Forced Response removes 1 doubt counter after the holder (their identity, not an ally) thwarts, attacks or defends.
* Nothing printed happens at 0 counters, and nothing here invents it.
*
* **Klaw (51032)**: Forced Interrupt, when he attacks, `giveBoostCard` to himself: an extra facedown boost card for
* that activation (his normal one is dealt as for any villainous minion).
*
* **Manipulated M.U.S.I.C. (51033) / M.U.S.I.C. (51034)**: each finds the other (encounter deck and discard pile,
* set-aside areas) and puts it into play, not reveals it, so neither's When Revealed loops. M.U.S.I.C. enters engaged
* with the revealing player. The searched encounter deck is shuffled after (RRG 1.8 "Search", p. 39).
*
* **The Scream (51035)**: When Revealed: each character the revealing player controls that is already stunned takes
* 1 damage, and then every one is stunned (the two are simultaneous in the text, so already-stunned is read first).
* Boost: the attacked player, if already stunned, takes 1 damage, and is stunned.
*/
var BLACK_PANTHER_OBLIGATION_NEMESIS = defineAbilities({
	"51031.tchallas-shadow-constant": constant(costModifier({
		delta: 1,
		appliesTo: { controller: "you" }
	})),
	"51031.tchallas-shadow-forced-response": forcedResponse(on.either(on.thwarts(YOUR_IDENTITY), on.youAttackOrDefend()), removeCountersFrom(self, "doubt", 1)),
	"51032.klaw-forced-interrupt": forcedInterrupt(when.enemyAttacks("self"), giveBoostCard(self, 1)),
	"51033.when-revealed": whenRevealed(findNamed("music", "minion", MUSIC), shuffleEncounterDeck(), putIntoPlay(chosen("music"), you)),
	"51033.when-defeated": whenDefeated(discard(find(query("minion", { name: MUSIC })))),
	"51034.when-revealed": whenRevealed(findNamed("manipulated", "sideScheme", MANIPULATED_MUSIC), shuffleEncounterDeck(), putIntoPlay(chosen("manipulated"), you)),
	"51034.when-defeated": whenDefeated(moveThreat(find(query("sideScheme", { name: MANIPULATED_MUSIC })), theMainScheme)),
	"51035.when-revealed": whenRevealed(dealDamage(1, each(query("character", {
		controller: "you",
		hasStatus: "stunned"
	}))), stun(each(query("character", { controller: "you" })))),
	"51035.boost": boost(ifThen(isStunned(yourIdentity), takeDamage(1)), stun(yourIdentity))
});
// ../cards/src/wave9/bp/black-panther/support-upgrades-allies.ts
var WAKANDA = trait("Wakanda");
/**
* Wave 9 scripting module `bp/black-panther/support-upgrades-allies` (docs/phase7-wave9.md section 8.4). `card-groups.ts` maps this module to the ids below; keep the two in step.
*
* Every upgrade's "You may discard this card to ..." is an effect, not a cost (the first sentence has already
* resolved): a `chooseOne` whose first option discards the card and does the rest, with a decline option. The
* Specials carry no "final step" bonus (unlike Core's four).
*
* Panther Claws: "deal 2 damage ... discard this card to deal 3 additional damage to that enemy. If you do, this
* attack gains piercing" is one instance of 5 damage with piercing (docs/phase7-wave9.md section 3.36), so the choice
* to discard comes before the attack is made: 5 with piercing, or 2.
*
* The Elephant's Trunk: "Exhaust The Elephant's Trunk and up to 2 other Wakanda allies and/or supports you control"
* is one pick of 1 to 3 Wakanda allies and supports that always holds the Trunk (`includingThis`), not `exhaustThis`
* plus a pick of others: RRG 1.8 FAQ p. 65 rules that exhausting only the Trunk pays, because it is itself a Wakanda
* support and so meets the minimum of one (RRG 1.8 "Cost", p. 14). It draws 1 card per card exhausted, itself included.
*
* Cards (8):
* - 51002 T'Challa (ally)
* - 51007 The Elephant's Trunk (support)
* - 51008 Queen Ramonda (support)
* - 51009 Aja-Adanna (upgrade)
* - 51010 Kimoyo Beads (upgrade)
* - 51011 Panther Claws (upgrade)
* - 51012 Spider Bites (upgrade)
* - 51013 Vibranium Suit (upgrade)
*/
var BLACK_PANTHER_SUPPORT_UPGRADES_ALLIES = defineAbilities({
	"51002.tchalla-response": heroResponse(after.basicPowerUsed("self"), ...RESOLVE_ONE_SPECIAL),
	"51007.the-elephants-trunk-action": alterEgoAction({ cost: exhaustCardsCost(query(["ally", "support"], { trait: WAKANDA }), {
		includingThis: true,
		max: 3,
		bind: "exhausted"
	}) }, draw(varOf("exhausted"))),
	"51008.queen-ramonda-action": alterEgoAction({ cost: exhaustThis }, chooseTarget("alterEgo", query("alterEgo", { trait: WAKANDA })), heal(statOf(chosen("alterEgo"), "rec"), chosen("alterEgo"))),
	"51009.aja-adanna-action": action({ cost: exhaustThis }, chooseCards("found", zone("discard", you, { filter: query([
		"ally",
		"event",
		"support",
		"upgrade",
		"resource"
	], ofClassification("identitySpecific")) }), {
		min: 1,
		max: 1
	}), moveCards(cards(chosen("found")), "deckShuffle")),
	"51010.kimoyo-beads-special": special({ label: "thwart" }, thwartAScheme(1), chooseOne(option("Discard Kimoyo Beads to confuse an enemy", discard(self), anEnemy("confused"), confuse(chosen("confused"))), option("Do not discard Kimoyo Beads"))),
	"51011.panther-claws-special": special({ label: "attack" }, anAttackableEnemy("enemy"), chooseOne(option("Discard Panther Claws to deal 3 additional damage with piercing", discard(self), attack(5, chosen("enemy"), { keywords: ["piercing"] })), option("Do not discard Panther Claws: deal 2 damage", attack(2, chosen("enemy"))))),
	"51012.spider-bites-special": special(choosePlayerWithEngaged("player"), dealDamage(1, theVillain), dealDamage(1, each(query("minion", { engagedWithPlayer: chosenPlayer() }))), chooseOne(option("Discard Spider Bites to stun each of those enemies", discard(self), stun(theVillain), stun(each(query("minion", { engagedWithPlayer: chosenPlayer() })))), option("Do not discard Spider Bites"))),
	"51013.vibranium-suit-special": special({ label: "attack" }, ...attackAnEnemy(1, { moveDamageFrom: yourIdentity }), chooseOne(option("Discard Vibranium Suit to give your hero a tough status card", discard(self), giveTough(yourIdentity)), option("Do not discard Vibranium Suit")))
});
// ../cards/src/wave9/bp/extreme-risk.ts
var JOYSTICK = "Joystick";
/** "When Joystick activates against you": the activation's player is the one the ability's controller is. */
var JOYSTICK_ACTIVATES_AGAINST_YOU = {
	...on.enemyActivating("self"),
	playerIs: "controller"
};
/**
* Modular encounter set `extreme_risk` (Black Panther (Shuri), a Thunderbolt set; docs/phase7-wave9.md section 3.49,
* 3.52, 7.9). Villainous and Victory 1 on Joystick, Energy Truncheon's "Attach to Joystick. Otherwise, attach to the
* villain." and Playing for Keeps' threat are data.
*
* **Joystick (51039)**: Forced Interrupt when she activates against you: choose to give her 1 additional boost card for
* this activation and draw 1 card, or give her a tough status card. The interrupt runs before the activation's own
* boost step, so a boost card given then (`giveBoostCard`, the spec's choice for 51041) is flipped in this activation,
* ahead of and in addition to the automatic one (RRG 1.8 "Boost, Boost Icon", p. 11); `modifyAttack` has no activation
* yet to change at that timing.
*
* **Energy Truncheon (51040)**: the attached enemy's attacks gain piercing. Hero Action: the attached enemy attacks you;
* after the attack, discard this card and draw 1 card. The Fixer redirect of section 3.49 is not this set's.
*
* **Playing for Keeps (51041)**: each identity gets +1 hand size; Forced Interrupt when any enemy activates: it gets 1
* additional boost card for that activation.
*
* **Extreme Risk (51042)**: finds and reveals Joystick (engaging you when already in play), who activates against you;
* surge when nobody activated. Boost: you may give the activating enemy an additional boost card; if you do, draw 1.
*
* Cards (4):
* - 51039 Joystick (minion)
* - 51040 Energy Truncheon (attachment)
* - 51041 Playing for Keeps (side_scheme)
* - 51042 Extreme Risk (treachery)
*/
var EXTREME_RISK = defineAbilities({
	"51039.joystick-forced-interrupt": forcedInterrupt(JOYSTICK_ACTIVATES_AGAINST_YOU, chooseOne(option("Give her 1 additional boost card and draw 1 card", giveBoostCard(self), draw(1)), option("Give her a tough status card", giveTough(self)))),
	"51040.energy-truncheon-constant": constant(attacksGainKeywords(["piercing"], { attacker: query("enemy", { hostOfSelf: true }) })),
	"51040.energy-truncheon-action": heroAction(enemyAttack(host, { against: you }), discard(self), draw(1)),
	"51041.playing-for-keeps-constant": constant(gets("handSize", 1, query("identity"))),
	"51041.playing-for-keeps-forced-interrupt": forcedInterrupt(on.enemyActivating(), giveBoostCard(eventTarget)),
	"51042.when-revealed": whenRevealed(revealCard(find(query("minion", { name: JOYSTICK })), you), enemyActivates(named(JOYSTICK), {
		against: you,
		bind: "activated"
	}), ifThen(not(varAtLeast("activated.made")), surge())),
	"51042.boost": boost(chooseOne(option("Give the activating enemy an additional boost card and draw 1 card", modifyAttack({ extraBoostCards: 1 }), draw(1)), option("Do not give an additional boost card")))
});
// ../cards/src/wave9/bp/pack.ts
/**
* The `bp` product as a built-in pack: its cards and every script they need.
*
* The Black Panther/Shuri hero pack (with the Extreme Risk modular set), scripted from per-group modules. See
* docs/phase7-wave9.md.
*/
var BP_BUILTIN_PACK = defineBuiltinPack({
	manifest: {
		id: "bp",
		kind: "hero",
		name: BP_PACK.name,
		product: BP_PACK
	},
	cards: BP_CARDS,
	encounterSets: BP_ENCOUNTER_SETS,
	scenarios: BP_SCENARIOS,
	decks: BP_STARTER_DECKS,
	abilities: mergeRegistries(BP_ASPECT_BASIC, BLACK_PANTHER_EVENTS, BLACK_PANTHER_IDENTITY, BLACK_PANTHER_OBLIGATION_NEMESIS, BLACK_PANTHER_SUPPORT_UPGRADES_ALLIES, EXTREME_RISK)
});
// ../cards/src/wave9/falcon/aspect-basic.ts
var AERIAL$4 = trait("AERIAL");
/** The id of Flight Squadron's gained response, registered under no card's own abilities (see the module header). */
var FLIGHT_SQUADRON_GRANTED_RESPONSE = "53020.flight-squadron-granted-response";
/**
* The id of Spectrum's "Response: After you play Spectrum, tuck 1 card used to pay for her under her", registered
* under no card's own abilities (see the module header).
*/
var SPECTRUM_GRANTED_RESPONSE = "53018.spectrum-granted-response";
/** The warning Spectrum's tuck choice carries (RRG 1.8 "Tuck", p. 45; "In Play and Out of Play", p. 23). */
var SPECTRUM_TUCK_NOTE = "A tucked card is out of play: its text stops working, and it is discarded when Spectrum leaves play.";
/** Spectrum herself, for her own constant. */
var SPECTRUM_SELF = query("ally", { self: true });
/** "If that card's printed resource has [type]", and "[wild] – All of the above": a card tucked under her prints it. */
var tuckedPrints = (type) => valueAtLeast(tuckedCount(self, { anyPrintedResource: [type] }), 1);
/** "If each of your allies has the Aerial trait": true with no allies, as Avengers Tower 03024 reads the same wording. */
var EACH_OF_YOUR_ALLIES_IS_AERIAL = not(exists(query("ally", {
	controller: "you",
	withoutTrait: AERIAL$4
})));
/**
* "Captain America's Shield": Steve Rogers' 03009 and the linked 53034 share the title. The find offers every copy it
* reaches (RRG 1.8 "Find", p. 19), the player picking one.
*/
var CAPTAINS_SHIELD = query("upgrade", { name: "Captain America's Shield" });
/**
* Wave 9 scripting module `falcon/aspect-basic` (docs/phase7-wave9.md section 8.4): 53014 to 53028 and 53034 to 53037.
* `card-groups.ts` maps this module to the ids below; keep the two in step.
*
* **53014.adam-warlock-response / 53016.cloud-9-action**: reprints of Adam Warlock 17011 (`stld`) and Cloud 9 29014
* (`ironheart`), same cost, stats, traits and text; aliased. 17011's other four refs are an ingestion artifact of the
* bulleted lines (`partOf` the response); 53014's data lists only the response.
*
* **53015.aero-action**: Cloud 9's text with ATK. Exhausting Aero is the cost (before the arrow); the player is chosen
* on resolution, and every Aerial character that player controls (allies, and an identity with the trait) gets +1 ATK
* until the end of the phase.
*
* **53017.hugin-and-munin-response**: the search of the top 10 cards of the encounter deck is compulsory when a minion
* is there (owner ruling: a search with no "may"); the minion enters play engaged with you, then one character you
* control is readied for each icon (star and boost) printed in its boost area (section 3.43: `boostIcons + starIcons`;
* amplify adds nothing). The search and the entry are "before the arrow", so they are costs by the rules, but the cost
* vocabulary has no search of the encounter deck (`chooseCard` reads the payer's hand, discard and decks only), so they
* are the first effects: with no minion in the top 10 the response is still offered and does nothing, instead of not
* being offered. Each readied character is its own choice (RRG "'For Each'", p. 20), so one may be named twice.
*
* **53018.spectrum-response / 53018.spectrum-granted-response**: the data keeps one ref for the whole text, which
* is two things: the response that tucks, and the bonuses, which last "only … while a card remains tucked under her"
* (ruling June 2, 2026 - Ruling 2 (2)) and so are a constant read from the tucked card, not a lasting effect of the
* response (section 3.46 (b)). The printed ref is that constant, and it gives her the response under the registry-only
* id `SPECTRUM_GRANTED_RESPONSE` (`gainsAbility`, as Flight Squadron's), with no condition: she always has it. The
* response answers her own play only ("After you play Spectrum": put into play another way she tucks nothing) and is
* offered when a card paid for her: engine slot `paid.cards` (cards discarded from a hand, another player's too, or
* spent from under a Resource Reserve; never an overpaid card) or `paid.inPlayCards` (a card in play whose "Resource"
* ability paid; owner decision 2026-11-15 (#525 item 11), replacing wave 9 §3.46 (b) on this point; ruling Aug 22,
* 2025, Q2: "you can use a resource ability to pay for Spectrum and then tuck that card under her"). The player picks
* 1 of those still in a discard pile, or an in-play payer still in play or in a discard pile (owner decision
* 2026-11-15, #525 item 11; a permanent one is never bound, RRG 1.8 "Permanent", p. 32), whoever owns it; the choice
* warns that a tucked card is out of play (`SPECTRUM_TUCK_NOTE`). An in-play card leaves play as it is tucked (its text
* stops, its
* attachments are handled as for any card leaving play). It is tucked faceup and stays its owner's. Each
* bonus reads the printed resources of what is tucked under her: [mental] +2 THW, [physical] +2 ATK, [energy] +2 hit
* points, each once however many icons, and a printed [wild] gives all three. A card of any type can be tucked (the
* ruling's example is Captain America's Shield, a [wild]). When the tucked card leaves, the bonuses end at once; with
* the hit points gone, damage of 3 or more defeats her.
*
* **53020.flight-squadron-constant / 53020.flight-squadron-granted-response**: "If each of your allies has the Aerial
* trait, increase your ally limit by 1 and this card gains: 'Response: ...'". One condition (no ally you control
* lacks the trait; true with no allies) over both halves of the constant: the ally limit (+1), and the grant of the
* quoted response to the card itself (`gainsAbility`; RRG 1.8 "'Gains'", p. 21). The response is registered under the
* registry-only id `FLIGHT_SQUADRON_GRANTED_RESPONSE`, as Night Vision Goggles 50070 registers its granted
* Preparation (the data keeps one ref per constant, packages/content/src/data/wave9.test.ts), and carries no
* condition of its own: while the constant's holds the card has it, with its cost (exhaust this card) its own.
*
* **53021.resource-reserve-constant / 53021.resource-reserve-action**: "Any player may spend the resource card tucked
* here as if it were in their hand" is the engine rule `spendableFromTucked` (section 3.46 (c)): the tucked resource
* card is offered to every player with their hand cards, generates what it would from the spender's hand (a wild is a
* wild; The Power of Flight 53028 doubles for an Aerial card), counts as a card that paid, and is discarded from under
* the support to its owner's discard pile. Only spending: it is not a card in hand for a discard cost and cannot be
* played. The Action (any form, the controller's) exhausts the support as its cost and tucks 1 card of the resource
* card type from the controller's hand (RRG 1.8 "Resource Card", p. 37: a card type, not any card with a resource
* icon); "(to a maximum of 1)" refuses the action while a card is tucked. "Max 1 per player" is data. When the support
* leaves play the card under it is discarded (RRG 1.8 "Tuck", p. 45).
*
* **53022.the-triskelion-constant / 53028.the-power-of-flight-constant**: reprints of Core's The Triskelion 01073 and
* Angel's The Power of Flight 42022, same cost, icons, traits and text; aliased.
*
* **53023.captain-america-constant / 53023.captain-america-action**: "Play only if you are the Bucky Barnes or Sam
* Wilson player" names an identity card by both sides ("Falcon/Sam Wilson", "Winter Soldier/Bucky Barnes"; RRG 1.8
* "Identity", p. 23), so it holds in either form. The Hero Action's cost is exhausting the upgrade and spending a
* [physical] resource. The find offers every "Captain America's Shield" it reaches (RRG 1.8 "Find", p. 19: the linked
* 53034 set aside, and with Steve Rogers in the game his 03009, ruling June 25, 2026 - Ruling 4 (2)); the player picks
* and must pick one. The shield goes to the player's hand and stays its owner's (ruling June 25, 2026 - Ruling 1: "If
* discarded, it returns to Steve's discard pile"); the linked copy, owned by nobody, becomes the player's. "If it
* leaves play this way" is true only for a shield that was in play, then 4 damage to an enemy of the player's choice.
* Not done: the owner's deck is not shuffled when the chosen shield was in it (a find of a deck card shuffles that
* deck, RRG 1.8 "Search", p. 39); the choice among copies is made apart from `findCard`, which takes the first.
*
* **53024.wingman-interrupt**: another Aerial ally's consequential damage, 1 of it prevented; the cost exhausts the
* attached ally (it cannot pay while exhausted).
*
* **53034.captain-americas-shield-constant**: Core's shield (03009) for "your hero": +1 DEF and retaliate 1 while the
* controller is in hero form. Linked and Restricted are data.
*
* **53035.winter-soldier-response**: "attacks and defeats an enemy", 2 threat from a scheme of the player's choice.
*
* **53036.misty-knight-interrupt**: looks at the top 2 cards of the encounter deck and discards 1 (compulsory); the
* thwart then removes 1 additional threat per icon (star and boost) printed in the discarded card's boost area
* (`modifyThwart`, as Silk's Outwit 52010 reads "gets +X THW for this thwart"). The look and the discard follow no
* arrow, so they are effects. Not tested, no ruling read: an encounter deck of fewer than 2 cards (the look takes the
* cards there; the deck is not reset first).
*
* **53037.ops-room-interrupt**: "while defending" is the defender of the attack being the character that takes the
* damage (`attackInProgress.defender` against the event's target), so overkill spilling onto another character of a
* defended attack and an undefended attack are not answered. Removing the counter is the cost; the threat removal is a
* plain removal (not a thwart) from a scheme of the player's choice.
*
* **53019.strength-in-diversity-action**: "for each different Trait on friendly characters in play" is the number of
* distinct traits among the identity and allies in play (`distinctTraitsOf`, section 3.48); one choice per trait. The
* choices are made one after another, each re-reading the board.
*
* Nothing is skipped.
*
* Cards (19):
* - 53014 Adam Warlock (ally)
* - 53015 Aero (ally)
* - 53016 Cloud 9 (ally)
* - 53017 Hugin & Munin (ally)
* - 53018 Spectrum (ally)
* - 53019 Strength in Diversity (event)
* - 53020 Flight Squadron (support)
* - 53021 Resource Reserve (support)
* - 53022 The Triskelion (support)
* - 53023 Captain America (upgrade)
* - 53024 Wingman (upgrade)
* - 53025 Energy (resource)
* - 53026 Genius (resource)
* - 53027 Strength (resource)
* - 53028 The Power of Flight (resource)
* - 53034 Captain America's Shield (upgrade)
* - 53035 Winter Soldier (ally)
* - 53036 Misty Knight (ally)
* - 53037 Ops Room (support)
*/
var FALCON_ASPECT_BASIC = defineAbilities({
	"53014.adam-warlock-response": STAR_LORD_KIT["17011.adam-warlock-response"],
	"53015.aero-action": heroAction({ cost: exhaustThis }, choosePlayer(), modifyStatOf("atk", 1, query("character", {
		trait: AERIAL$4,
		controlledBy: chosenPlayer()
	}), "endOfPhase")),
	"53016.cloud-9-action": IRONHEART_ALLIES["29014.cloud-9-action"],
	"53017.hugin-and-munin-response": response(after.entersPlay("self"), chooseCards("found", encounterCards(["deck"], query("minion"), 10), {
		min: 1,
		max: 1
	}), putIntoPlay(chosen("found")), repeatTimes(sum(boostIconsOn(chosen("found")), {
		kind: "starIcons",
		cards: chosen("found")
	}), chooseTarget("character", query("character", { controlledBy: you })), ready(chosen("character")))),
	"53018.spectrum-response": constant(gets("thw", 2, SPECTRUM_SELF, { while: tuckedPrints("mental") }), gets("atk", 2, SPECTRUM_SELF, { while: tuckedPrints("physical") }), gets("hp", 2, SPECTRUM_SELF, { while: tuckedPrints("energy") }), gets("thw", 2, SPECTRUM_SELF, { while: tuckedPrints("wild") }), gets("atk", 2, SPECTRUM_SELF, { while: tuckedPrints("wild") }), gets("hp", 2, SPECTRUM_SELF, { while: tuckedPrints("wild") }), gainsAbility(SPECTRUM_GRANTED_RESPONSE)),
	[SPECTRUM_GRANTED_RESPONSE]: response(after.youPlayThis(), { while: anyOf(valueAtLeast(refCount(paidCards), 1), valueAtLeast(countOf(query([], { inSlot: PAID_IN_PLAY_CARDS })), 1), valueAtLeast(zoneCountOf("discard", eachPlayer, { inSlot: PAID_IN_PLAY_CARDS }), 1)) }, chooseCards("tucked", anyOfCards(zone("discard", eachPlayer, { filter: { inSlot: PAID_CARDS } }), cards(each(query([], { inSlot: PAID_IN_PLAY_CARDS }))), zone("discard", eachPlayer, { filter: { inSlot: PAID_IN_PLAY_CARDS } })), {
		min: 1,
		max: 1,
		note: SPECTRUM_TUCK_NOTE
	}), tuckCards(cards(chosen("tucked")), self)),
	"53019.strength-in-diversity-action": heroAction(repeatTimes(distinctTraitsOf(each(query(["identity", "ally"]))), chooseOne(option("Remove 1 threat from a scheme", aScheme(), removeThreat(1, chosen("scheme"))), option("Deal 1 damage to an enemy", anEnemy(), dealDamage(1, chosen("enemy")))))),
	"53020.flight-squadron-constant": constant(rule({
		kind: "allyLimit",
		amount: 1,
		while: EACH_OF_YOUR_ALLIES_IS_AERIAL
	}), gainsAbility(FLIGHT_SQUADRON_GRANTED_RESPONSE, { while: EACH_OF_YOUR_ALLIES_IS_AERIAL })),
	[FLIGHT_SQUADRON_GRANTED_RESPONSE]: response(after.youPlayedCard(query([], { trait: AERIAL$4 })), { cost: exhaustThis }, chooseTarget("ally", query("ally", { controller: "you" })), ready(chosen("ally"))),
	"53021.resource-reserve-constant": constant(spendableFromTucked()),
	"53021.resource-reserve-action": action({
		cost: exhaustThis,
		while: valueAtMost(tuckedCount(self), 0)
	}, chooseCards("tucked", zone("hand", you, { filter: query("resource") }), {
		min: 1,
		max: 1
	}), tuckCards(cards(chosen("tucked")), self)),
	"53022.the-triskelion-constant": LEADERSHIP["01073.the-triskelion-constant"],
	"53023.captain-america-constant": constant(playOnlyIf(refMatches(yourIdentity, titled("Falcon/Sam Wilson", "Winter Soldier/Bucky Barnes")))),
	"53023.captain-america-action": heroAction({ cost: [exhaustThis, spend({ physical: 1 })] }, chooseCards("shield", cards(find(CAPTAINS_SHIELD)), {
		min: 1,
		max: 1
	}), ifThen(refMatches(chosen("shield"), query("upgrade")), [
		takeIntoHand(cards(chosen("shield")), you, { keepOwner: true }),
		chooseTarget("enemy", query("enemy")),
		dealDamage(4, chosen("enemy"))
	], takeIntoHand(cards(chosen("shield")), you, { keepOwner: true }))),
	"53024.wingman-interrupt": interrupt(when.damage(query("ally", {
		trait: AERIAL$4,
		excluding: host
	}), { consequential: true }), { cost: exhaustCardsCost(query("ally", { hostOfSelf: true })) }, preventDamage(1)),
	"53028.the-power-of-flight-constant": ANGEL_SUPPORT_UPGRADES_ALLIES["42022.the-power-of-flight-constant"],
	"53034.captain-americas-shield-constant": constant(gets("def", 1, YOUR_HERO), gainsKeyword({
		name: "retaliate",
		value: 1
	}, YOUR_HERO)),
	"53035.winter-soldier-response": response(after.attacks("self", {
		target: query("enemy"),
		defeats: true
	}), removeThreatFromAScheme(2)),
	"53036.misty-knight-interrupt": interrupt(when.thwarts("self"), chooseCards("discarded", encounterCards(["deck"], void 0, 2), {
		min: 1,
		max: 1
	}), moveCards(cards(chosen("discarded")), "discard"), modifyThwart({ extraThreat: sum(boostIconsOn(chosen("discarded")), {
		kind: "starIcons",
		cards: chosen("discarded")
	}) })),
	"53037.ops-room-interrupt": interrupt({ ...when.damage(query(["identity", "ally"]), { fromAttack: true }) }, {
		cost: removeCounter("alert"),
		while: attackInProgress({ defender: query(["identity", "ally"], { not: { excluding: eventTarget } }) })
	}, preventDamage(1), removeThreatFromAScheme(1))
});
// ../cards/src/wave9/falcon/falcon/events.ts
/**
* Wave 9 scripting module `falcon/falcon/events` (docs/phase7-wave9.md section 8.4, 3.42 to 3.44). `card-groups.ts` maps
* this module to the ids below; keep the two in step.
*
* Cards (3):
* - 53003 Bird of Prey (event)
* - 53004 Bird's-Eye View (event)
* - 53005 Up, Up, and Away (event)
*
* **53003.bird-of-prey-action** (Hero Action, attack): "Deal 4 damage to an enemy. You may discard the top card of the
* encounter deck to deal 1 additional damage to that enemy for each icon (star and boost) in the discarded card's boost
* area." One attack: the enemy is chosen (guard applies, the damage is an attack), then a `chooseOne` between the
* discard (the attack is 4 plus the discarded card's boost icons and star, the top card read where it now is) and
* declining (4). The discard happens before the damage because the damage is one instance of 4 + X, not two hits. The
* star counts as one icon, as printed (RRG "Star Icon", p. 40); an amplify icon adds nothing (it applies only to a boost
* card turned faceup in an enemy activation, RRG p. 7).
*
* **53004.birds-eye-view-action** (Hero Action, thwart): the same shape with "Remove 3 threat from a scheme" as a thwart
* (confused and crisis apply) and the additional threat removed from that same scheme.
*
* **Q6 = A (docs/phase7-wave9.md section 4.1 row 6; the owner's answer of 2026-10-10).** When the top card is faceup
* (Falcon's player phase) and prints no icon at all, the "you may discard the top card" option is NOT offered, so only
* "Do not discard" remains (the chooseOne with one legal option is skipped and the plain 4 or 3 resolves). Ruling January
* 26, 2026 - Ruling 6 (1) (docs/rulings/marvel-champions-rulings-post-rrg-1-7.md), which names both cards: with no boost icons on the
* top card the optional discard has no effect and cannot be initiated. The star counts as an icon (the card says "icon
* (star and boost)"), so a star-only top card still offers the discard, for 1 additional. A FACEDOWN top card is unknown
* to the player, so `topOfEncounterDeckShowsNoIcons` is false for it and the discard is still offered (ruling March 19,
* 2026 - Ruling 5). The choice lives in ONE place, `DISCARD_OPTION_OFFERED_WHEN` below, used by both cards.
*
* **53005.up-up-and-away-response** (Hero Response, defense): "After an attacking enemy is given a facedown boost card,
* look at that card and the top card of the encounter deck. You may swap those cards. Draw 1 card for each printed icon
* (star and boost) in the (current) boost card's boost area." `on.boostCardGiven({ activation: "attack" })` (a scheme's
* boost card does not answer); the look is the acting player's only, `bindAt: ["boost", "top"]` names each position so
* the draw reads whichever card is the boost card after the optional swap, by its printed icons (no amplify, no
* modifier). The (defense) label makes the hero the attack's defender at the give-boost step; the declare-defender step
* still offers a basic defense. Owner question 34 = A: two copies may each answer the same boost card.
*/
/**
* Q6 = A: the discard option is offered unless the faceup top card shows no icons (a facedown top card is offered, the
* predicate is false for it).
*/
var DISCARD_OPTION_OFFERED_WHEN = not(topOfEncounterDeckShowsNoIcons);
var FALCON_EVENTS = defineAbilities({
	"53003.bird-of-prey-action": heroAction({ label: "attack" }, anAttackableEnemy(), chooseOne(option("Discard the top card of the encounter deck", { when: DISCARD_OPTION_OFFERED_WHEN }, discardEncounterCards(1, { bind: "top" }), attack(sum(4, boostAreaIconsOn(chosen("top"))), chosen("enemy"))), option("Do not discard", attack(4, chosen("enemy"))))),
	"53004.birds-eye-view-action": heroAction({ label: "thwart" }, aScheme(), chooseOne(option("Discard the top card of the encounter deck", { when: DISCARD_OPTION_OFFERED_WHEN }, discardEncounterCards(1, { bind: "top" }), thwart(sum(3, boostAreaIconsOn(chosen("top"))), chosen("scheme"))), option("Do not discard", thwart(3, chosen("scheme"))))),
	"53005.up-up-and-away-response": heroResponse(on.boostCardGiven({ activation: "attack" }), { label: "defense" }, lookAtAndRearrange(anyOfCards(cards(eventTarget), encounterCards(["deck"], void 0, 1)), { bindAt: ["boost", "top"] }), draw(printedBoostAreaIconsOn(chosen("boost"))))
});
// ../cards/src/wave9/falcon/falcon/identity.ts
var AERIAL$3 = trait("AERIAL");
var BIRD = trait("BIRD");
/**
* Wave 9 scripting module `falcon/falcon/identity` (docs/phase7-wave9.md section 8.4, 3.42, 3.43).
*
* Cards (1):
* - 53001a Falcon (hero_identity)
*
* The card's other face is 53001b Sam Wilson (alter ego).
*
* **53001a.falcon-constant** (hero face): "During the player phase, play with the top card of the encounter deck
* faceup." On the hero face only, so it is off in alter-ego form; it holds in the player phase only, so the card is
* facedown again when the villain phase begins. Nothing is written on the card and nothing triggers (the encounter
* deck's order is unchanged); each new top card is logged (`encounterTopShown`).
*
* **53001a.eagle-eyed** (hero face): "Response: After you play an Aerial card, discard the top card of the encounter
* deck." An optional response (RRG 1.8 "Response", p. 37) to a card the identity's controller plays (an Aerial card of
* any type; putting one into play without playing it does not answer). The discard is an effect, not a cost, with no
* limit; a discard that empties the encounter deck is fulfilled and the deck is reset (RRG p. 17). The discarded card
* is bound to slot `discarded` for Talon Line 53012 ("After you resolve Falcon's 'Eagle-Eyed' ability").
*
* **53001b.birds-of-a-feather** (alter-ego face): "Action: Discard 1 card from your hand -> search your deck and
* discard pile for a Bird card and add it to your hand. (Limit once per round.)" The discard is the cost. The limit
* belongs to the card and survives flipping (ruling January 26, 2026 - Ruling 6 (2)). The search is compulsory when a
* Bird card is there (no "may"); the deck is shuffled afterwards, also when nothing is found (RRG 1.8 "Search", p. 39).
*/
var FALCON_IDENTITY = defineAbilities({
	"53001a.falcon-constant": constant(playWithTopOfEncounterDeckFaceup({ while: duringPlayerPhase })),
	"53001a.eagle-eyed": response(after.youPlayedCard(query([], { trait: AERIAL$3 })), discardEncounterCards(1, { bind: "discarded" })),
	"53001b.birds-of-a-feather": alterEgoAction({
		cost: discardFromHandCost(1, 1),
		limit: oncePerRound
	}, chooseCards("found", zone(["deck", "discard"], you, { filter: query([], { trait: BIRD }) }), {
		min: 1,
		max: 1
	}), moveCards(cards(chosen("found")), "hand"), shuffleDeck())
});
// ../cards/src/wave9/falcon/falcon/obligation-nemesis.ts
var SERPENT_SOCIETY = trait("SERPENT SOCIETY");
var SERPENT_MINION = query("minion", { trait: SERPENT_SOCIETY });
/**
* Wave 9 scripting module `falcon/falcon/obligation-nemesis` (docs/phase7-wave9.md section 8.4, 3.43 (b)).
*
* Cards (5):
* - 53029 Harlem's Protector (obligation)
* - 53030 Viper (minion)
* - 53031 Serpent Solutions (side_scheme)
* - 53032 Serpent Soldier (minion)
* - 53033 Adder-tisement (treachery)
*
* **Harlem's Protector (53029)**: "Give to the Sam Wilson player", Uses (3 emergency counters) and Victory 0 are data
* and engine rule (the obligation enters its holder's play area when revealed and stays there), so the constant is
* covered by the engine. It has no When Revealed and nothing printed happens at 0 counters. Alter-Ego Action: spend
* 1 resource of any type (a required cost, paid in full) to remove 1 emergency counter from it.
*
* **Viper (53030)**: Quickstrike is data. Forced Response after Viper activates (attack or scheme): discard the top 5
* cards of the encounter deck (an effect, one at a time with the deck reset if it empties, so Serpent Solutions
* hears each Serpent Society minion among them).
*
* **Serpent Solutions (53031)**: Forced Response: after a Serpent Society minion is discarded from the top of the
* encounter deck by a cost or an effect (not a boost card discarded after an activation, not a revealed card), deal
* that minion to the first player as a facedown encounter card. The minion is taken from where it is: the new deck
* when its discard emptied the deck and reset it. The side scheme's 6 flat threat is data.
*
* **Serpent Soldier (53032)**: Quickstrike is data. Boost: the activating enemy gets an additional boost card for
* this activation (`modifyAttack.extraBoostCards`, the convention of Hydra Exo-Soldier 04131).
*
* **Adder-tisement (53033)**: Surge is data. When Revealed: every Serpent Society minion in the encounter discard
* pile is shuffled into the encounter deck (the deck is shuffled once, also when there are none).
*/
var FALCON_OBLIGATION_NEMESIS = defineAbilities({
	"53029.harlems-protector-constant": coveredByEngineRule(),
	"53029.harlems-protector-action": alterEgoAction({ cost: spend(1) }, removeCountersFrom(self, "emergency", 1)),
	"53030.viper-forced-response": forcedResponse(on.enemyActivates("self"), discardEncounterCards(5)),
	"53031.serpent-solutions-forced-response": forcedResponse(on.discardedFromEncounterDeck(SERPENT_MINION), dealAsEncounterCard(eventTarget, firstPlayer)),
	"53032.boost": boost(modifyAttack({ extraBoostCards: 1 })),
	"53033.when-revealed": whenRevealed(moveCards(encounterCards(["discard"], SERPENT_MINION), "encounterDeckShuffle"))
});
// ../cards/src/wave9/falcon/falcon/support-upgrades-allies.ts
var AERIAL$2 = trait("AERIAL");
/** Redwing's and Battlefield Awareness's X: "the number of icons (star and boost) in the discarded card's boost area". */
var TOP_ICONS = sum(varOf("top.boostIcons"), varOf("top.starIcons"));
/** Talon Line's count: the same icons, on the card Eagle-Eyed discarded, read where it is now. */
var EAGLE_ICONS = boostAreaIconsOn(chosen("moment.discarded"));
/**
* Wave 9 scripting module `falcon/falcon/support-upgrades-allies` (docs/phase7-wave9.md section 8.4). Not started: the registry is empty and nothing is
* skipped. `card-groups.ts` maps this module to the ids below; keep the two in step.
*
*
* **53002.redwing-action** (Hero Action): "Exhaust Redwing, return him to your hand, and discard the top card of the
* encounter deck -> choose to either deal X damage to an enemy or remove X threat from a scheme. X is the number of
* icons (star and boost) in the discarded card's boost area." All three costs are paid together before the choice; the
* top card is bound as `top`, X is `boostIcons + starIcons` (amplify adds nothing). RRG 1.8 FAQ "Redwing (#2)", p. 65,
* and ruling January 26, 2026 - Ruling 6 (1): while the top card is faceup and prints no icon the ability cannot be
* initiated (`while: not(topOfEncounterDeckShowsNoIcons)`); a facedown top card cannot be seen, so the ability is
* offered and resolves for whatever the card prints, 0 included (ruling March 19, 2026 - Ruling 5). The damage and the
* threat removal are not an attack or a thwart.
* DEVIATION: the engine refuses one card paying two parts of a cost (exhausted and also returned), so the exhaust is
* scripted as the condition that Redwing is ready (`while`), and only the return and the discard are the cost. The
* outcome is the same: he must be ready, and a card back in hand is no longer exhausted. See the report.
*
* **53006.falcons-flock-resource** (Resource): "Remove 1 bird counter from here -> generate a [energy] resource for an
* Aerial card. (Limit once per card.)" Uses (5 bird counters) and the discard on the last counter are the keyword's.
* `oncePerPaidCard`: one use for each card being paid for (owner question 36, built as A: each payment counts on its
* own); `repeatable` lets the other uses on one payment come from other copies' counters, one per card.
*
* **53007.soup-kitchen-action** (Alter-Ego Action): "Exhaust Sam Wilson and Soup Kitchen -> heal damage from Sam
* Wilson equal to his REC and reduce the cost of the next ally or support played this phase by 2." Both exhausts are
* the cost; the healing is Sam Wilson's REC as it stands.
*
* **53008.aerial-evacuation-interrupt** (Hero Interrupt): "When another friendly character would be dealt any amount
* of damage, discard Aerial Evacuation -> prevent all of that damage and change to alter-ego form. If that character
* is a hero, they also change to alter-ego form." "Another" is a character other than Falcon's identity. Rulings
* December 17, 2025 - Ruling 1 (2), March 6, 2026 - Ruling 1 and July 9, 2026 - Ruling 2: it prevents damage taken;
* the damage is still considered dealt. The change is an effect, so it does not use the voluntary form change of the
* round (rules insert); either change is skipped for a player who cannot change form.
*
* **53009.aerial-recon-action** (Hero Action): "Exhaust Aerial Recon and deal a player 1 facedown encounter card ->
* place 1 recon counter here." Both parts are the cost. "A player" is any player still in the game, Falcon's own
* included, picked as the action is initiated (`dealEncounterCardsToChosenPlayerCost`; forced in a one-player game).
* The card waits facedown in front of that player and is revealed in step four of the next villain phase (RRG 1.8
* "Deal, Deal an Encounter Card", p. 15). A deal paid as a cost is not announced to "would be dealt" interrupts (every
* cost is paid at once, RRG 1.8 "Cost", p. 13), so the card's own interrupt does not answer its own action.
*
* **53009.aerial-recon-interrupt** (Interrupt): "When a player would be dealt an encounter card, remove 1 recon counter
* from here instead." Works in either form (not a Hero Interrupt); not offered at 0 counters; the card replaced stays on
* the deck and nothing is dealt.
*
* **53010.battlefield-awareness-interrupt** (Hero Interrupt): "When Falcon uses a basic power, exhaust Battlefield
* Awareness and discard the top card of the encounter deck -> Falcon gets +1 to that power for this use for each icon
* (star and boost) in the discarded card's boost area." Same refusal as Redwing for a faceup top card with no icon.
*
* **53011.draw-their-fire-response** (Hero Response): "After the villain phase begins, discard Draw Their Fire ->
* Falcon does not exhaust to defend until the end of the phase." The printed text names Falcon, read as your hero.
*
* **53012.talon-line-response** (Hero Response): "After you resolve Falcon's 'Eagle-Eyed' ability, discard Talon Line
* -> for each icon in the discarded card's boost area, choose 1: ready a character you control, or stun an enemy." The
* card is Eagle-Eyed's `discarded` slot read where it is now (owner question 35 = A: a card Serpent Solutions dealt
* away is no longer counted by Eagle-Eyed itself, but Talon Line still reads its printed icons). Not offered when the
* card shows 0 icons (the FAQ reasoning of Redwing; flagged in the spec, 4.2).
*
* **53013.vibranium-microweave-constant / -interrupt**: "Falcon gets +1 DEF." and "Hero Interrupt: When Falcon would
* take any amount of damage, exhaust Vibranium Microweave -> prevent 1 of that damage and deal 1 damage to an enemy."
*
* Cards (9):
* - 53002 Redwing (ally)
* - 53006 Falcon's Flock (support)
* - 53007 Soup Kitchen (support)
* - 53008 Aerial Evacuation (upgrade)
* - 53009 Aerial Recon (upgrade)
* - 53010 Battlefield Awareness (upgrade)
* - 53011 Draw Their Fire (upgrade)
* - 53012 Talon Line (upgrade)
* - 53013 Vibranium Microweave (upgrade)
*/
var FALCON_SUPPORT_UPGRADES_ALLIES = defineAbilities({
	"53002.redwing-action": heroAction({
		while: allOf(not(topOfEncounterDeckShowsNoIcons), refMatches(self, query("ally", { exhausted: false }))),
		cost: [returnToHandCost(query("ally", { self: true })), discardTopOfEncounterDeckCost("top")]
	}, chooseOne(option("Deal X damage to an enemy", anEnemy(), dealDamage(TOP_ICONS, chosen("enemy"))), option("Remove X threat from a scheme", aScheme(), removeThreat(TOP_ICONS, chosen("scheme"))))),
	"53006.falcons-flock-resource": resource({ energy: 1 }, {
		cost: removeCounter("bird"),
		generatesFor: query([], { trait: AERIAL$2 }),
		repeatable: true,
		limit: oncePerPaidCard
	}),
	"53007.soup-kitchen-action": alterEgoAction({ cost: [exhaustYourHero, exhaustThis] }, heal(statOf(yourIdentity, "rec"), yourIdentity), reduceNextCardCost(you, 2, "phase", query(["ally", "support"]), { anyPlayer: true })),
	"53008.aerial-evacuation-interrupt": heroInterrupt(on.damage(query(["identity", "ally"], { excluding: yourIdentity })), {
		cost: discardThis,
		wouldBeDealt: true
	}, preventDamage(), changeForm(you, "alterEgo"), ifThen(refMatches(eventTarget, query("hero")), changeForm(controllerOf(eventTarget), "alterEgo"))),
	"53009.aerial-recon-action": heroAction({ cost: [exhaustThis, dealEncounterCardsToChosenPlayerCost(1)] }, addCounters("recon", 1)),
	"53009.aerial-recon-interrupt": interrupt(on.aPlayerWouldBeDealtAnEncounterCard(), {
		would: true,
		while: valueAtLeast(countersOn(self, "recon"), 1)
	}, instead(removeCountersFrom(self, "recon", 1))),
	"53010.battlefield-awareness-interrupt": heroInterrupt(on.basicPowerUsing(YOUR_HERO), {
		while: not(topOfEncounterDeckShowsNoIcons),
		cost: [exhaustThis, discardTopOfEncounterDeckCost("top")]
	}, modifyBasicPower(TOP_ICONS)),
	"53011.draw-their-fire-response": heroResponse(after.phaseBeginning("villain"), { cost: discardThis }, applyRuleUntil(doesNotExhaustToDefend(YOUR_HERO), "endOfPhase")),
	"53012.talon-line-response": heroResponse(on.youResolveAbility("53001a.eagle-eyed"), {
		cost: discardThis,
		while: valueAtLeast(EAGLE_ICONS, 1)
	}, repeatTimes(EAGLE_ICONS, chooseOne(option("Ready a character you control", chooseTarget("readied", query(["identity", "ally"], { controller: "you" })), ready(chosen("readied"))), option("Stun an enemy", anEnemy(), stun(chosen("enemy")))))),
	"53013.vibranium-microweave-constant": constant(gets("def", 1, YOUR_HERO)),
	"53013.vibranium-microweave-interrupt": heroInterrupt(on.damage(YOUR_HERO), { cost: exhaustThis }, preventDamage(1), anEnemy(), dealDamage(1, chosen("enemy")))
});
// ../cards/src/wave9/falcon/techno.ts
var TECH$3 = trait("TECH");
var AERIAL$1 = trait("AERIAL");
var FIXER = "Fixer";
/** "Attached enemy": the enemy the scripted attachment is attached to. */
var ATTACHED$1 = query("enemy", { hostOfSelf: true });
/**
* Modular encounter set `techno` (Falcon, a Thunderbolt set; docs/phase7-wave9.md sections 3.48, 3.49, 8.4).
* Villainous and Victory 1 on Fixer, the "Attach to Fixer. Otherwise, attach to the villain." lines of Jet Pack and
* Tech-Pac, and Tech-Pac's +1 ATK / +1 SCH box are data.
*
* **Fixer (53038)**: Forced Interrupt when a non-scenario-specific Tech attachment would be attached to the villain:
* it is attached to Fixer instead, and its text that says "the villain" refers to Fixer (`villainAlias`). Fixer's own
* printed attach targets (Jet Pack, Tech-Pac) already prefer him, so this is for the other Tech attachments (High-Tech
* Armament 54030, Energy Truncheon 51040) and for any that would otherwise go to the villain.
*
* **Jet Pack (53039)**: the attached enemy gains Aerial; Forced Interrupt when the attached character would take 3 or
* more damage: prevent all of it and discard Jet Pack.
*
* **Tech-Pac (53040)**: the attached enemy gets +1 ATK for each other Tech attachment it has; Hero Action: exhaust any
* number of characters you control (identity and allies) whose combined THW is greater than the attached enemy's SCH,
* then discard this card.
*
* **Technological Innovation (53041)**: When Revealed: search the encounter deck and discard pile for a Tech
* attachment and reveal it, shuffle, then place 1 additional threat for each Tech card in play (counted after the
* revealed attachment has entered play).
*
* **Techno (53042)**: finds and reveals Fixer (engaging you when already in play), who activates against you; surge
* when nobody activated. Boost: the activation, if an attack, gains piercing.
*
* Cards (5):
* - 53038 Fixer (minion)
* - 53039 Jet Pack (attachment)
* - 53040 Tech-Pac (attachment)
* - 53041 Technological Innovation (side_scheme)
* - 53042 Techno (treachery)
*/
var TECHNO = defineAbilities({
	"53038.fixer-forced-interrupt": forcedInterrupt(on.cardWouldBeAttached(query("attachment", {
		trait: TECH$3,
		scenarioSpecific: false
	}), { to: query("villain") }), replaceAttachHost(self, { villainAlias: true })),
	"53039.jet-pack-constant": constant(gainsTrait(AERIAL$1, ATTACHED$1)),
	"53039.jet-pack-forced-interrupt": forcedInterrupt({
		...on.damage("host"),
		eventAtLeast: { amount: 3 }
	}, preventDamage(), discard(self)),
	"53040.tech-pac-constant": constant(gets("atk", countOf(query("attachment", {
		trait: TECH$3,
		host,
		self: false
	})), ATTACHED$1)),
	"53040.tech-pac-action": heroAction({ cost: exhaustCardsCost(query(["identity", "ally"]), {
		max: "any",
		combined: {
			stat: "thw",
			moreThan: statOf(host, "sch")
		}
	}) }, discard(self)),
	"53041.when-revealed": whenRevealed(chooseCards("found", encounterCards(["deck", "discard"], query("attachment", { trait: TECH$3 })), {
		min: 1,
		max: 1
	}), revealCard(chosen("found"), you), shuffleEncounterDeck(), placeThreat(countOf(query([], { trait: TECH$3 })), self)),
	"53042.when-revealed": whenRevealed(revealCard(find(query("minion", { name: FIXER })), you), enemyActivates(named(FIXER), {
		against: you,
		bind: "activated"
	}), ifThen(not(varAtLeast("activated.made")), surge())),
	"53042.boost": boost(modifyAttack({ keywords: ["piercing"] }))
});
// ../cards/src/wave9/falcon/pack.ts
/**
* The `falcon` product as a built-in pack: its cards and every script they need.
*
* The Falcon hero pack (with the Techno modular set), scripted from per-group modules. See docs/phase7-wave9.md.
*/
var FALCON_BUILTIN_PACK = defineBuiltinPack({
	manifest: {
		id: "falcon",
		kind: "hero",
		name: FALCON_PACK.name,
		product: FALCON_PACK
	},
	cards: FALCON_CARDS,
	encounterSets: FALCON_ENCOUNTER_SETS,
	scenarios: FALCON_SCENARIOS,
	decks: FALCON_STARTER_DECKS,
	abilities: mergeRegistries(FALCON_ASPECT_BASIC, FALCON_EVENTS, FALCON_IDENTITY, FALCON_OBLIGATION_NEMESIS, FALCON_SUPPORT_UPGRADES_ALLIES, TECHNO)
});
// ../cards/src/wave9/silk/aspect-basic.ts
var WEB_WARRIOR = trait("WEB-WARRIOR");
var TECH$2 = trait("TECH");
/** "Web-Warrior cards you control": any card type, the identity in the face that prints the trait included. */
var YOUR_WEB_WARRIOR_CARDS = query([
	"identity",
	"ally",
	"upgrade",
	"support"
], {
	trait: WEB_WARRIOR,
	controller: "you"
});
/**
* Wave 9 scripting module `silk/aspect-basic` (docs/phase7-wave9.md section 8.4, 3.51, 3.52), first half (52013 to 52021).
* `card-groups.ts` maps this module to the ids below; keep the two in step.
*
* **52013.scarlet-spider-interrupt**: "another Web-Warrior character" is any character with the trait but Scarlet
* Spider (a hero in hero form included, any player's); the damage is redirected as it is (`sourceFromEvent`, the
* Sabretooth / Mister Sinister shape): the enemy still dealt it, and Scarlet Spider's own toughness applies to it.
*
* **52014.spider-byte-constant**: a cost reduction read from the hand (`activeIn: "hand"`) by the Tech cards you control.
*
* **52015.not-today-interrupt**: the same card as Rogue's 38016 (a reprint under a new code), aliased.
*
* **52016.stop-hitting-yourself-response**: "(attack)": the damage is an attack by the hero (guard applies: it is not
* offered against a villain while a guard minion is engaged, RRG "Guard" p. 21; the enemy's retaliate answers) equal to the hero's DEF as it is when the response is played (ruling December 17, 2025 -
* Ruling 2: 4 with Not Today!).
*
* **52017.dr-sinclair-action**: "Any player may trigger this ability" is `triggerableBy: eachPlayer`; the triggering
* player pays the resource and is "you" (the Alter-Ego Action is hers, so it needs her alter-ego form).
*
* **52018.energy-shield-interrupt**: X is chosen by the payer (`spendX`, at least 1); "Max 1 per character" is data.
*
* **52019.ready-for-a-fight-interrupt**: the mirror of Invisibility Gear: "would scheme" (`would`) is replaced by the
* enemy attacking you, after the form change. Requirement and "Max 1 per player" are data.
*
* **52020.stun-gun-action**: 1 or 2 counters is a cost of 1 to 2 ("up to" in a cost cannot be 0, RRG 1.8 "Cost", p. 14).
* Removing the last counter discards the card (RRG "Uses").
*
* **52021.madame-web-response**: the count is read as the response starts, her own trait included.
*
* **52022.spider-man-response**: a reprint of Spider-Man 27049 (same name, subtitle, stats, Requirement and text), aliased.
* **52023.across-the-spider-verse-action**: a reprint of 27018 (same text), aliased.
*
* **52024.investigative-journalism-interrupt**: the mirror of Ready for a Fight: "would scheme" (`would`) is canceled
* (`cancelIt`, the whole activation) and that enemy is confused. Team-Up and "Max 1 per deck" are data.
*
* **52032.spider-man-2099-response**: any basic power he uses (`basicPowerUsed`, an ally's attack or thwart); the
* Web-Warrior ally returned may be any player's (and himself), going to its owner's hand (`moveCards` to the hand).
*
* **52033.spider-woman-response**: "(including this one)": the pattern is any Web-Warrior ally entering play, which her
* own entering matches; the enemy is the controller's choice.
*
* **52034.quick-quip-action**: scripted in wave 5 (`SILK_QUICK_QUIP`, wave5/silk/quick-quip.ts) ahead of this pack and
* already in the wave 8 registry, where an id defined twice is an error: skipped here, tested here.
*
* Cards (18):
* - 52013 Scarlet Spider (ally)
* - 52014 Spider-Byte (ally)
* - 52015 Not Today! (event)
* - 52016 "Stop Hitting Yourself" (event)
* - 52017 Dr. Sinclair (support)
* - 52018 Energy Shield (upgrade)
* - 52019 Ready for a Fight (upgrade)
* - 52020 Stun Gun (upgrade)
* - 52021 Madame Web (ally)
* - 52022 Spider-Man (ally)
* - 52023 Across the Spider-Verse (event)
* - 52024 Investigative Journalism (event)
* - 52025 Energy (resource)
* - 52026 Genius (resource)
* - 52027 Strength (resource)
* - 52032 Spider-Man 2099 (ally)
* - 52033 Spider-Woman (ally)
* - 52034 Quick Quip (event)
*/
var SILK_ASPECT_BASIC = defineAbilities({
	"52013.scarlet-spider-interrupt": interrupt(when.damage(query("character", {
		trait: WEB_WARRIOR,
		not: { self: true }
	})), instead(dealDamage(eventAmount, self, { sourceFromEvent: true }))),
	"52014.spider-byte-constant": constant(costModifier({
		delta: scaled(countOf({
			trait: TECH$2,
			controller: "you"
		}), { times: -1 }),
		appliesTo: query("ally", { self: true }),
		activeIn: "hand"
	})),
	"52015.not-today-interrupt": ROGUE_EVENTS["38016.not-today-interrupt"],
	"52016.stop-hitting-yourself-response": heroResponse(after.defends(YOUR_IDENTITY, {
		takingNoDamage: true,
		againstEnemy: true
	}), { label: "attack" }, attack(statOf(yourIdentity, "def"), eventSource)),
	"52017.dr-sinclair-action": alterEgoAction({
		cost: [exhaustThis, spend({ mental: 1 })],
		triggerableBy: eachPlayer
	}, heal(statOf(yourIdentity, "rec"), yourIdentity), chooseOne(option("Discard the stunned status", { when: hasStatus(yourIdentity, "stunned") }, removeStatus(yourIdentity, "stunned")), option("Discard the confused status", { when: hasStatus(yourIdentity, "confused") }, removeStatus(yourIdentity, "confused")), option("Discard the tough status", { when: hasStatus(yourIdentity, "tough") }, removeStatus(yourIdentity, "tough")), option("Do not discard a status card"))),
	"52018.energy-shield-interrupt": interrupt(when.damage("host"), { cost: spendX("energy", "x") }, preventDamage(varOf("x"))),
	"52019.ready-for-a-fight-interrupt": interrupt(on.enemySchemes(query("enemy")), {
		cost: discardThis,
		would: true
	}, changeForm(you, "hero"), instead(enemyAttack(eventSource, { against: you }))),
	"52020.stun-gun-action": heroAction({ cost: [exhaustThis, removeUpToCounters("charge", 2, { bind: "removed" })] }, ifThen(valueEquals(varOf("removed"), 1), [chooseTarget("minion", query("minion")), stun(chosen("minion"))]), ifThen(valueEquals(varOf("removed"), 2), stun(theVillain))),
	"52021.madame-web-response": response(after.entersPlay("self"), selectCards("looked", encounterCards(["deck"], void 0, countOf(YOUR_WEB_WARRIOR_CARDS))), chooseCards("discarded", cards(chosen("looked")), {
		min: 0,
		max: 1
	}), moveCards(cards(chosen("discarded")), "discard"), reorderCards(cards(chosen("looked"), { excludeSlots: ["discarded"] }))),
	"52022.spider-man-response": SPIDER_MAN_MORALES_PRECON_PLAYER_CARDS["27049.spider-man-response"],
	"52023.across-the-spider-verse-action": GHOST_SPIDER_EVENTS_B["27018.across-the-spider-verse-action"],
	"52024.investigative-journalism-interrupt": alterEgoInterrupt(on.enemySchemes(query("enemy")), { would: true }, confuse(eventSource), cancelIt()),
	"52032.spider-man-2099-response": response(after.basicPowerUsed("self"), chooseTarget("ally", query("ally", { trait: WEB_WARRIOR })), moveCards(cards(chosen("ally")), "hand")),
	"52033.spider-woman-response": response(after.entersPlay(query("ally", { trait: WEB_WARRIOR })), chooseTarget("enemy", query("enemy")), dealDamage(1, chosen("enemy")))
});
// ../cards/src/wave9/silk/growing-strong.ts
var ATLAS = "Atlas";
/** The growth counters on Atlas; zero while he is not in play. */
var ATLAS_GROWTH = countersOn(named(ATLAS), "growth");
/**
* Wave 9 scripting module `silk/growing-strong` (docs/phase7-wave9.md sections 7.10, 3.35, 3.52, 8.4): the Growing
* Strong encounter set, an Elite Thunderbolt set whose minion joins the Thunderbolts pool. Villainous and Victory 1 on
* Atlas, Grow Invulnerable's printed starting threat (5, not per player) and the boost icons are data.
*
* **Atlas (52035)**: a constant of +2 hit points for each growth counter on him; Forced Response after the villain
* phase ends: 1 growth counter on him.
*
* **Grow Invulnerable (52036)**: When Revealed: 1 additional threat for each growth counter on Atlas (none when he is
* not in play). The loss is a state check that also runs as the scheme enters play, so a scheme revealed while Atlas
* already holds 10 counters loses at once; a scheme in play loses the game the moment he reaches 10.
*
* **Growing Strong (52037)**: finds and reveals Atlas (engaging the revealing player when already in play), who
* activates against that player; surge when nobody activated. Boost: the activating enemy gets a tough status card.
*
* **Titanic Proportions (52038)**: the players as a group take X indirect damage, X the growth counters on Atlas; surge
* when X is under 3. Boost: if Atlas is in play, 1 growth counter on him.
*
* Cards (4):
* - 52035 Atlas (minion)
* - 52036 Grow Invulnerable (side_scheme)
* - 52037 Growing Strong (treachery)
* - 52038 Titanic Proportions (treachery)
*/
var GROWING_STRONG = defineAbilities({
	"52035.atlas-constant": constant(gets("hp", product(2, countersOn(self, "growth")), { self: true })),
	"52035.atlas-forced-response": forcedResponse(on.phaseEnding("villain"), addCounters("growth", 1, self)),
	"52036.when-revealed": whenRevealed(placeThreat(ATLAS_GROWTH, self)),
	"52036.grow-invulnerable-constant": stateCheckFromEntering(valueAtLeast(ATLAS_GROWTH, 10), endGame("loss")),
	"52037.when-revealed": whenRevealed(revealCard(find(query("minion", { name: ATLAS })), you), enemyActivates(named(ATLAS), {
		against: you,
		bind: "activated"
	}), ifThen(not(varAtLeast("activated.made")), surge())),
	"52037.boost": boost(giveTough(activatingEnemy)),
	"52038.when-revealed": whenRevealed(dealIndirectDamage("group", ATLAS_GROWTH), ifThen(not(valueAtLeast(ATLAS_GROWTH, 3)), surge())),
	"52038.boost": boost(ifThen(inPlay(ATLAS), addCounters("growth", 1, named(ATLAS))))
});
// ../cards/src/wave9/silk/silk/events.ts
/**
* "A card tucked under Silk from the same encounter set as" the chosen card (docs/phase7-wave9.md section 3.39): the
* cards under your identity whose encounter sets share one with the card in `slot` (a card of several sets matches on
* any; a player card tucked there has no set and never matches). RRG 1.8 "Encounter Set", p. 18.
*/
var tuckedOfSetOf$1 = (slot) => tuckedUnderRef(yourIdentity, encounterSetOf(chosen(slot)));
/**
* Wave 9 scripting module `silk/silk/events` (docs/phase7-wave9.md section 8.4, 3.39).
*
* Cards (4):
* - 52002 Smooth as Silk (event)
* - 52003 Swinging Silk Kick (event)
* - 52004 Wallcrawl (event)
* - 52005 Get the Scoop (player_side_scheme)
*
* Get the Scoop (52005, a player side scheme with 4 threat) is mapped here by `card-groups.ts` (the spec's build order
* item 41 names the other module; the map is the one that counts and the card stays in this group).
*
* **52005.get-the-scoop-action** (Alter-Ego Action): exhaust your identity, remove 2 threat from here; any player may
* trigger it (`triggerableBy`), exhausting their own identity.
* **52005.when-defeated**: "The Cindy Moon player" is read as the scheme's controller (the Silk deck's owner, who
* played it or had Jameson put it into play), whoever removed the last threat: they look at the top 2 cards of the
* encounter deck and tuck 1 of them under their identity (the other stays on top). Flagged: the spec says "whoever
* defeated it".
*
* **52002.smooth-as-silk-action** (Hero Action, no label): the chosen enemy or scheme in play is read for its encounter
* set; the encounter deck is discarded from the top until a card of that set is discarded, and that card is tucked
* under Silk from the discard pile. Running out of deck first fulfills the effect (RRG 1.8 "Encounter Deck", p. 17):
* nothing is tucked.
*
* **52003.swinging-silk-kick-action** (Hero Action (attack)): "Deal 7 damage to an enemy. You may discard a card
* tucked under Silk from the same encounter set as that enemy. If you do, this attack deals 2 additional damage and
* gains overkill." The decision is made after the enemy is chosen and before the attack is declared, because overkill
* must be on the attack when it starts: 7 without the discard, 9 with overkill with it. The enemy must be one Silk
* can attack (guard).
*
* **52004.wallcrawl-action** (Hero Action (thwart)): the labeled thwart removes 2 threat from a scheme. Then a scheme
* is chosen (the same one or another); a matching tucked card may be discarded to remove 3 threat from it. That
* second removal is a plain removal by the event, not a thwart (only the first sentence is the labeled thwart).
*/
var SILK_EVENTS = defineAbilities({
	"52005.get-the-scoop-action": alterEgoAction({
		cost: exhaustYourHero,
		triggerableBy: eachPlayer
	}, removeThreat(2, self)),
	"52005.when-defeated": whenDefeated(chooseCards("scoop", encounterCards(["deck"], void 0, 2), {
		min: 1,
		max: 1
	}), tuckCards(cards(chosen("scoop")), yourIdentity)),
	"52002.smooth-as-silk-action": heroAction(chooseTarget("target", query(["enemy", "scheme"])), discardEncounterUntil(query([], encounterSetOf(chosen("target"))), "found"), tuckCards(cards(chosen("found")), yourIdentity)),
	"52003.swinging-silk-kick-action": heroAction({ label: "attack" }, anAttackableEnemy(), chooseCards("kicker", cards(tuckedOfSetOf$1("enemy")), {
		min: 0,
		max: 1
	}), moveCards(cards(chosen("kicker")), "discard", "paid"), ifThen(varAtLeast("paid.count"), attack(9, chosen("enemy"), { overkill: true }), attack(7, chosen("enemy")))),
	"52004.wallcrawl-action": heroAction({ label: "thwart" }, aScheme("first"), thwart(2, chosen("first")), aScheme("second"), chooseCards("crawler", cards(tuckedOfSetOf$1("second")), {
		min: 0,
		max: 1
	}), moveCards(cards(chosen("crawler")), "discard", "paid"), ifThen(varAtLeast("paid.count"), removeThreat(3, chosen("second"))))
});
// ../cards/src/wave9/silk/silk/identity.ts
/**
* "If there are more than 4 tucked cards here, discard all but 4 of those cards." (both faces; docs/phase7-wave9.md
* section 3.39). A state check, so it holds the moment a fifth card lands, whoever tucked it (Silk Sense, Smooth as
* Silk, a player side scheme). The controller chooses
* the 4 that stay (the check is edge-triggered, so it resolves once however many cards are over) and every other
* tucked card goes. A tucked encounter
* card goes to the encounter discard pile, a player card to its owner's (RRG 1.8 "Tuck", p. 45). The discard is the
* identity card's own (owner question 7, default A: it counts as "a player card effect" for Hunting the Spider-Bride).
*/
var TUCK_CAP = () => stateCheck(valueAtLeast(tuckedCount(), 5), chooseCards("kept", tuckedUnder(self), {
	min: 4,
	max: 4
}), moveCards(cards(tuckedUnderRef(self), { excluding: chosen("kept") }), "discard"));
/**
* Wave 9 scripting module `silk/silk/identity` (docs/phase7-wave9.md section 8.4, 3.39, 3.40).
*
* Cards (1):
* - 52001a Silk (hero_identity) / 52001b Cindy Moon
*
* **52001a.silk-sense** (hero form only, printed on the hero face): "Response: After you defeat a minion or side
* scheme, or resolve a treachery card, tuck that card under here from the encounter discard pile." An optional
* response with three triggers ("you defeat": Silk's identity, or an event she plays, not an ally she controls (RRG
* 1.8 "You, Your", p. 49); "resolve": a treachery this player revealed, not a boost
* card). The card is bound when the event happens and tucked only if it is in the encounter discard pile when the response resolves: a minion with Victory X sits in the victory
* display, and a treachery that attached or was shuffled away is elsewhere, so nothing is tucked for them.
*
* **52001b.cindy-moon-action** (alter-ego face): "Action: Discard a card tucked here → draw 2 cards. (Limit once per
* round.)" The discard is the cost (RRG 1.8 "Cost", p. 13): with nothing tucked the action cannot be initiated, with
* several the player chooses which, and it goes to its owner's discard pile (an encounter card to the encounter
* discard pile). It makes the same move as an effect's discard of a tucked card (owner question 7, default A).
*/
var SILK_IDENTITY = defineAbilities({
	"52001a.silk-constant": TUCK_CAP(),
	"52001a.silk-sense": response(after.either(on.defeated(query("minion"), { byYou: true }), on.schemeDefeated(query("sideScheme"), { byYou: true }), on.youResolveTreachery()), bindTargets("tuck", eventTarget), tuckCards(encounterCards(["discard"], { inSlot: "tuck" }), self)),
	"52001b.cindy-moon-constant": TUCK_CAP(),
	"52001b.cindy-moon-action": action({
		cost: discardTuckedCost(),
		limit: oncePerRound
	}, draw(2))
});
// ../cards/src/wave9/silk/silk/obligation-nemesis.ts
/** "Each identity": every player's identity, in whichever form it shows. */
var EACH_IDENTITY = each(query("identity"));
/** "Each card tucked under each identity" (the encounter cards among them for Morlun: a card with no controller). */
var TUCKED_UNDER_IDENTITIES = tuckedCount(EACH_IDENTITY);
var ENCOUNTER_CARDS_TUCKED_UNDER_IDENTITIES = tuckedCount(EACH_IDENTITY, query([], { controller: "encounter" }));
/**
* Wave 9 scripting module `silk/silk/obligation-nemesis` (docs/phase7-wave9.md section 8.4, 3.39, 3.40).
*
* Cards (4):
* - 52028 Silk Sense Overload (obligation)
* - 52029 Morlun (minion)
* - 52030 The Great Hunt (side_scheme)
* - 52031 Hunting the Spider-Bride (treachery)
*
* **Silk Sense Overload (52028)**: "Give to the Cindy Moon player" is data and engine rule; the obligation has no When
* Revealed, so it stays in the Cindy Moon player's play area. Forced Interrupt (a `would` interrupt: the tuck is
* replaced, RRG 1.8 "Replacement Effect", p. 37): a card about to be tucked under that player's identity by a player
* card goes under the obligation instead, at once. "Then" reads the count after it: at exactly 2 the player may
* discard the obligation, at 3 or more it is removed from the game (no choice: the parenthesis is what the printed
* "instead" replaces the discard with; flagged in the report). The cards under it are discarded by the game when it
* leaves (RRG 1.8 "Tuck", p. 45), an encounter card's discard (no "player card" cause). Encounter cards' tucks
* (Hunting the Spider-Bride tucking itself) are not redirected.
*
* **Morlun (52029)**: the star constant counts the encounter cards (no controller) tucked under every identity; cards
* under the obligation are not under an identity. When Defeated discards every copy of Hunting the Spider-Bride under
* any identity: an encounter card's discard, so the Spider-Bride deals nothing (owner decision Q7).
*
* **The Great Hunt (52030)**: When Revealed places 1 additional threat for each card (of any kind) tucked under each
* identity. Its 2 starting threat is data.
*
* **Hunting the Spider-Bride (52031)**: Surge is data. Forced Response, from the discard pile it went to
* (`whileTucked`): after a player card discards it from under an identity, that identity takes 2 damage. Owner decision
* Q7 = A (provisional): any discard a player card causes counts (a cost, an effect, the identity's four-card cap),
* so it is `by: "playerCard"` with no `how`; an encounter card's discard (Morlun, its own random discard) is not.
* "That identity" is the host it was under (`eventPlayer`'s identity). A swap is not a discard. When Revealed, two
* sentences in order: with 4 cards tucked under the revealing player's identity, one of them picked by the game's
* seeded RNG is discarded (`tuckedUnder(..., { random: 1 })`), an encounter card's discard, so a Spider-Bride picked
* that way deals nothing; then the card tucks itself there, an encounter card's tuck, which Silk Sense Overload does
* not redirect. With fewer it only tucks. The condition is read as "at least 4": the identity's own cap keeps the
* count at 4 or less, and should a card ever hold more (its text box blank), the discard still happens (flagged in the
* report). Surge follows the reveal as for any card.
*/
var SILK_OBLIGATION_NEMESIS = defineAbilities({
	"52028.silk-sense-overload-constant": coveredByEngineRule(),
	"52028.silk-sense-overload-forced-interrupt": forcedInterrupt(on.cardWouldBeTucked({
		under: "yourIdentity",
		by: "playerCard"
	}), { would: true }, replaceTuckHost(self), andThen(ifThen(valueAtLeast(tuckedCount(self), 3), moveCards(cards(self), "removedFromGame"), ifThen(valueEquals(tuckedCount(self), 2), chooseOne(option("Discard Silk Sense Overload", moveCards(cards(self), "discard")), option("Keep Silk Sense Overload")))))),
	"52029.morlun-constant": constant(gets("sch", ENCOUNTER_CARDS_TUCKED_UNDER_IDENTITIES, { self: true }), gets("atk", ENCOUNTER_CARDS_TUCKED_UNDER_IDENTITIES, { self: true })),
	"52029.when-defeated": whenDefeated(moveCards(cards(tuckedUnderRef(EACH_IDENTITY, query([], { name: "Hunting the Spider-Bride" }))), "discard")),
	"52030.when-revealed": whenRevealed(placeThreat(TUCKED_UNDER_IDENTITIES, self)),
	"52031.when-revealed": whenRevealed(ifThen(valueAtLeast(tuckedCount(yourIdentity), 4), moveCards(tuckedUnder(yourIdentity, { random: 1 }), "discard")), tuckCards(cards(self), yourIdentity)),
	"52031.hunting-the-spider-bride-forced-response": whileTucked(forcedResponse(on.thisDiscardedFromUnder({
		fromUnder: "identity",
		by: "playerCard"
	}), dealDamage(2, identityOf(eventPlayer))))
});
// ../cards/src/wave9/silk/silk/support-upgrades-allies.ts
/** Cards tucked under the player's identity from the encounter set(s) of the card `of` (RRG 1.8 "Encounter Set", p. 18). */
var tuckedOfSetOf = (of) => tuckedCount(yourIdentity, query([], encounterSetOf(of)));
/**
* Wave 9 scripting module `silk/silk/support-upgrades-allies` (docs/phase7-wave9.md section 8.4, 3.39, 3.41).
* `card-groups.ts` maps this module to the ids below, except Get the Scoop 52005, a player side scheme that the map
* keeps in `silk/silk/events` (scripted there); keep the two in step.
*
* **52006.albert-moon-action** (Alter-Ego Action, exhaust): choose one. Tuck the top card of the encounter deck under
* Cindy Moon, or heal 1 damage from her for each card tucked under her (read when the mode resolves).
*
* **52007.j-jonah-jameson-action** (Alter-Ego Action, exhaust): search the deck and discard pile for Get the Scoop and
* put it into play (one shuffle). **52007.j-jonah-jameson-action-2** (Action, exhaust, either form): remove 2 threat
* from a side scheme.
*
* **52008.eidetic-memory-interrupt** (Interrupt, either form), the erratum's text (RRG 1.8 p. 70, "your identity"
* twice): "When you reveal a card from the same encounter set as a card tucked under your identity, exhaust Eidetic
* Memory → swap those cards. Reveal the card that had been tucked under your identity instead." Opens in the revealed
* card's "when revealed" window, before any of it resolves, and only while a tucked card of its set is there to choose
* (with several, the player chooses one). The swap is RRG 1.8 "'Swap'" (p. 42): the revealed card takes the tucked
* card's place under the identity, so the count of tucked cards does not change and the four-card cap is not touched.
* "Instead" is a replacement (RRG 1.8 "Replacement Effect", p. 36): the first card's reveal ends unresolved (it does
* not enter play, resolves no keyword or When Revealed, is not discarded) and the formerly tucked card is revealed by
* the same player in full, its own "when revealed" window, When Revealed, keywords and surge included
* (`revealInstead`, docs/phase7-wave9.md section 3.41). A villain's or main scheme's new face is not answered: those
* cards have no swap with a tucked card, so the ability could change nothing.
*
* **52009.organic-webbing-constant**: Silk gets +1 THW (hero form). **52009.organic-webbing-action** (Hero Action):
* "Exhaust Organic Webbing and discard a card tucked under Silk → ready Silk. She gains the Aerial trait until the end
* of the round." Both halves before the arrow are the cost (RRG 1.8 "Cost", p. 13): with nothing tucked under the
* identity it cannot be initiated, with several the player chooses which, and the card goes to its owner's discard pile
* (an encounter card to the encounter discard pile; RRG 1.8 "Tuck", p. 45). No printed limit: the exhaust is the limit.
*
* **52010.outwit-interrupt**: when Silk makes a basic thwart, exhaust: +1 THW for each card tucked under her from the
* same encounter set as the thwarted scheme, read when it resolves, as extra threat removed by that thwart.
*
* **52011.spider-claws-interrupt**: when Silk makes a basic attack, exhaust: +1 ATK for each card tucked under her
* from the same encounter set as the attacked enemy; the attack gains piercing.
*
* **52012.spider-reflexes-interrupt**: when Silk defends, exhaust: +1 DEF for each card tucked under her from the same
* encounter set as the attacking enemy, for this attack; after the attack, tuck the top card of the encounter discard
* pile under Silk.
*
* Cards (7):
* - 52006 Albert Moon (support)
* - 52007 J. Jonah Jameson (support)
* - 52008 Eidetic Memory (upgrade)
* - 52009 Organic Webbing (upgrade)
* - 52010 Outwit (upgrade)
* - 52011 Spider Claws (upgrade)
* - 52012 Spider Reflexes (upgrade)
*/
var SILK_SUPPORT_UPGRADES_ALLIES = defineAbilities({
	"52006.albert-moon-action": alterEgoAction({ cost: exhaustThis }, chooseOne(option("Tuck the top card of the encounter deck under Cindy Moon", tuckCards(encounterCards(["deck"], void 0, 1), yourIdentity)), option("Heal 1 damage from Cindy Moon for each card tucked under her", heal(tuckedCount(yourIdentity), yourIdentity)))),
	"52007.j-jonah-jameson-action": alterEgoAction({ cost: exhaustThis }, chooseCards("found", zone(["deck", "discard"], you, { filter: query([], { name: "Get the Scoop" }) }), {
		min: 0,
		max: 1
	}), putIntoPlay(chosen("found")), shuffleDeck()),
	"52007.j-jonah-jameson-action-2": action({ cost: exhaustThis }, chooseTarget("scheme", query("sideScheme")), removeThreat(2, chosen("scheme"))),
	"52008.eidetic-memory-interrupt": interrupt({
		...on.encounterCardRevealed(query([], { not: query(["villain", "mainScheme"]) })),
		playerIs: "controller"
	}, { cost: exhaustThis }, chooseCards("tucked", cards(tuckedUnderRef(yourIdentity, query([], encounterSetOf(eventTarget)))), {
		min: 1,
		max: 1
	}), swapCards(eventTarget, chosen("tucked")), revealInstead(chosen("tucked"))),
	"52009.organic-webbing-constant": constant(gets("thw", 1, YOUR_IDENTITY, { while: isHero() })),
	"52009.organic-webbing-action": heroAction({ cost: [exhaustThis, discardTuckedCost(yourIdentity)] }, ready(yourIdentity), gainTraitUntil(trait("AERIAL"), yourIdentity, "endOfRound")),
	"52010.outwit-interrupt": heroInterrupt(on.thwarts(YOUR_IDENTITY, { basic: true }), { cost: exhaustThis }, modifyThwart({ extraThreat: tuckedOfSetOf(eventTarget) })),
	"52011.spider-claws-interrupt": heroInterrupt(on.attacks(YOUR_IDENTITY, { basic: true }), { cost: exhaustThis }, modifyAttack({
		atkBonus: tuckedOfSetOf(eventTarget),
		keywords: ["piercing"]
	})),
	"52012.spider-reflexes-interrupt": heroInterrupt(on.defends(YOUR_HERO), { cost: exhaustThis }, modifyStat("def", tuckedOfSetOf(attackingEnemy), yourIdentity, "endOfAttack"), atEndOfAttack(tuckCards(encounterCards(["discard"], void 0, { topmostOnly: true }), yourIdentity)))
});
// ../cards/src/wave9/silk/pack.ts
/**
* The `silk` product as a built-in pack: its cards and every script they need.
*
* The Silk hero pack (with the Growing Strong modular set), scripted from per-group modules. See docs/phase7-wave9.md.
*
* Quick Quip (52034) was scripted in wave 5 (`SILK_QUICK_QUIP`, `../../wave5/silk/quick-quip.ts`), ahead of this
* pack, and wave 5's registry still merges it at that point. This pack holds it too, so it carries every script of its
* cards (`./aspect-basic.ts` skips 52034); wave 9 merges the pack less that script (`ownScriptsOf`) so the id is not
* defined twice.
*/
var SILK_BUILTIN_PACK = defineBuiltinPack({
	manifest: {
		id: "silk",
		kind: "hero",
		name: SILK_PACK.name,
		product: SILK_PACK
	},
	cards: SILK_CARDS,
	encounterSets: SILK_ENCOUNTER_SETS,
	scenarios: SILK_SCENARIOS,
	decks: SILK_STARTER_DECKS,
	abilities: mergeRegistries(SILK_ASPECT_BASIC, GROWING_STRONG, SILK_EVENTS, SILK_IDENTITY, SILK_OBLIGATION_NEMESIS, SILK_SUPPORT_UPGRADES_ALLIES, SILK_QUICK_QUIP)
});
// ../cards/src/wave9/tt/aspect-basic.ts
/** "Does not count against your ally limit." Each of the four prints it after "Linked ([title] minion). Victory 0." */
var NOT_COUNTED = () => constant(excludedFromAllyLimit(query("ally", { self: true })));
/**
* The four linked allies of Trickster Magic (`tt` 55063 to 55066; docs/phase7-wave9.md sections 3.57, 3.70, 3.71 and 8.4
* item 65). "Linked ([title] minion)" and "Victory 0" are data: the engine sets each ally aside at setup when its
* minion (55056 to 55059) is in the game, and the minion's When Defeated puts it into play under the defeating player
* (`tt/trickster-magic`). None is ever in a deck. "Does not count against your ally limit" is the first ref of each.
*
* Absorbing Man (55063): Interrupt, when he attacks or thwarts (his basic power), exhaust an upgrade or support
*   you control; he gets +X to that power for this use, X that card's printed cost, to a maximum of +3. The exhaust is
*   an effect, not a cost: with nothing ready to exhaust he gets +0 and still acts.
* Titania (55064): her attacks gain overkill and piercing.
* Whirlwind (55065): Interrupt, when he attacks, remove 1 threat from each scheme in play; +1 ATK for that attack
*   for each threat removed this way.
* Zzzax (55066): Response, after he enters play, search the top 5 cards of your deck for a card with a printed
*   energy resource, add it to your hand, and shuffle.
*
* Cards (4):
* - 55063 Absorbing Man (ally)
* - 55064 Titania (ally)
* - 55065 Whirlwind (ally)
* - 55066 Zzzax (ally)
*/
var TT_ASPECT_BASIC = defineAbilities({
	"55063.absorbing-man-constant": NOT_COUNTED(),
	"55063.absorbing-man-interrupt": interrupt(on.basicPowerUsing("self", { power: ["attack", "thwart"] }), chooseTarget("fuel", query(["upgrade", "support"], {
		controller: "you",
		exhausted: false
	})), exhaust(chosen("fuel")), modifyBasicPower(min(printedCostOf(chosen("fuel")), 3))),
	"55064.titania-constant": NOT_COUNTED(),
	"55064.titania-constant-2": constant(attacksGainKeywords(["overkill", "piercing"], { attacker: { self: true } })),
	"55065.whirlwind-constant": NOT_COUNTED(),
	"55065.whirlwind-interrupt": interrupt(on.basicPowerUsing("self", { power: "attack" }), removeThreat(1, each(query("scheme")), { bind: "removed" }), modifyBasicPower(varOf("removed.amount"))),
	"55066.zzzax-constant": NOT_COUNTED(),
	"55066.zzzax-response": response(after.entersPlay("self"), chooseCards("found", zone("deck", you, {
		top: 5,
		filter: query([], { printedResource: "energy" })
	}), {
		min: 1,
		max: 1
	}), moveCards(cards(chosen("found")), "hand"), shuffleDeck())
});
// ../cards/src/wave9/tt/enchantress.ts
var ENCHANTMENT = trait("ENCHANTMENT");
var ENTHRALLED = trait("ENTHRALLED");
var DEFIANT = trait("DEFIANT");
var ENCHANTRESS_VILLAIN = query("villain", { name: "Enchantress" });
var FUTURE_OF_DESPAIR = query("sideScheme", { name: "Future of Despair" });
var CROWN = query("attachment", { name: "Crown of the Enchantress" });
var HYPNOTIC_GAZE = query([], { name: "Hypnotic Gaze" });
/** "The Enchantment card in your play area": the Gaze (or Trance) attached to your identity. */
var YOUR_ENCHANTMENT = each(query("attachment", {
	trait: ENCHANTMENT,
	host: identityOf(you)
}));
/** "A card you control": a player card in play (encounter cards are under the scenario's control, RRG "Control", p. 11). */
var CARD_YOU_CONTROL$1 = query([
	"ally",
	"support",
	"upgrade"
], { controller: "you" });
/** Your identity, if a status card of this type could be given to it now (RRG "Otherwise": cannot at least partly resolve). */
var YOUR_IDENTITY_CAN_BE = (status) => query("identity", {
	controller: "you",
	...canTakeStatus(status)
});
/** "The Enchantment card in their play area": the Enchantment attached to that player's identity. */
var ENCHANTMENT_OF = (player) => each(query("attachment", {
	trait: ENCHANTMENT,
	host: identityOf(player)
}));
/** "Place 1 charm counter on the Enchantment card in your play area." */
var placeCharm = () => addCounters("charm", 1, YOUR_ENCHANTMENT);
/** "[Enchantress] schemes against you" (a scheme only: `on.enemyActivates` would hear her attacks too). */
var schemesAgainstYou = (by) => ({
	...on.enemySchemes(by),
	playerIs: "controller"
});
/**
* "When Revealed: If your identity has the Defiant trait, choose one. If your identity has the Enthralled trait, do both
* in any order" ("Do My Bidding", Magical Restraints, Spell Blast; docs/phase7-wave9.md section 3.56). Ruling February
* 28, 2026 (5): each sentence chooses its options, and only then are the chosen options resolved. Both traits are read
* first (`setVar`), so an option that flips the Hypnotic Gaze while it resolves (the fifth charm counter turns a Defiant
* identity Enthralled) does not add the second sentence's options. `chooseOptions(2, ...)` is "both, in the order
* chosen". Options are offered whether or not they would change anything (a confused Enchantress may be chosen to
* scheme, which removes the status card: ruling February 28, 2026 (5), question 2).
*/
var defiantChoosesOneEnthralledDoesBoth = (...options) => [
	ifThen(hasTrait(identityOf(you), ENTHRALLED), setVar("enthralled", 1)),
	ifThen(hasTrait(identityOf(you), DEFIANT), chooseOne(...options)),
	ifThen(varAtLeast("enthralled"), chooseOptions(2, options))
];
/** "Search the encounter deck and discard pile for [a card of this kind] and reveal it. (Shuffle.)" */
var searchFor = (slot, kind) => [
	chooseCards(slot, encounterCards(["deck", "discard"], query(kind)), {
		min: 1,
		max: 1
	}),
	revealCard(chosen(slot), you),
	shuffleEncounterDeck()
];
/** "Forced Response: After Enchantress attacks you, place 1 charm counter on the Enchantment card in your play area." */
var enchantressForcedResponse = () => forcedResponse(after.enemyAttacks("self", { againstYou: true }), addCounters("charm", 1, YOUR_ENCHANTMENT));
/**
* "Put the set-aside Future of Despair into play, then place an additional N[per_hero] threat on it." It is put into
* play, not revealed: its own When Revealed does not trigger (RRG "When Revealed", p. 52; see the module header).
*/
var putFutureOfDespairIntoPlay = (additionalPerHero) => [
	selectCards("despair", encounterSetAside(FUTURE_OF_DESPAIR)),
	putIntoPlay(chosen("despair")),
	placeThreat(perHero(additionalPerHero), chosen("despair"))
];
/**
* "Forced Interrupt: When a charm counter would be placed on the Enchantment card in your play area, if your identity
* has the Enthralled trait, place 1 threat here instead." (Prime Real Estate 1B, Sovereign Sorceress 2B.) The
* placement is per counter: N counters become N threat on the main scheme (docs/phase7-wave9.md section 3.55).
*/
var charmBecomesThreat = () => forcedInterrupt(on.countersWouldBePlaced("charm", query("attachment", {
	trait: ENCHANTMENT,
	host: each(query("identity", { trait: ENTHRALLED }))
})), instead(placeThreat(eventAmount, self)));
/** Hypnotic Gaze, the same card five times: the Defiant grant and the flip at five charm counters. */
var gazeDefiant = () => constant(gainsTrait(DEFIANT, query("identity", { hostOfSelf: true })));
/**
* "If there are 5 or more charm counters here, remove each charm counter from here and flip this card." The card says
* only "flip"; MC55 p. 7 says the Trance side's When Revealed triggers as normal, hence the reveal
* (docs/phase7-wave9.md section 3.54).
*/
var gazeFlip = () => stateCheck(valueAtLeast(countersOn(self, "charm"), 5), {
	kind: "removeCounters",
	target: self,
	counterType: "charm"
}, flipCard(self, { reveal: true }));
var tranceEnthralled = () => constant(gainsTrait(ENTHRALLED, query("identity", { hostOfSelf: true })));
/**
* Trance of Greed: "Draw 1 card, then play that card (paying its cost). If you cannot, take 1 damage." The DSL has no
* builder for a paid play of a named card (`playFromHandIgnoringCost` takes `card`; the paid builder does not), so the
* engine's `playFromHand { card, costReduction: 0, mustPay }` is written out. "If you cannot": nothing was drawn, or the
* drawn card is still in the hand because it cannot be played or paid for (a resource card, a wrong form, no valid
* target, a unique already in play, a cost the player cannot meet). Owner decision 62B (2026-10-11): "play" has no
* "may", so a card that can be played and paid for must be; the payment cannot be declined to keep the card and take
* the damage (`mustPay`).
*/
var playDrawnCard = {
	kind: "playFromHand",
	player: you,
	card: chosen("drawn"),
	costReduction: {
		kind: "const",
		value: 0
	},
	mustPay: true
};
/**
* Enchantress, the Trickster Takeover scenario frame (docs/phase7-wave9.md sections 2.8, 3.53 to 3.56 and 8.4 item
* 66; MC55 pp. 6 to 7). First half: the villain, both main schemes, Future of Despair, the five Hypnotic Gazes and their
* Trance reverse sides. Second half: the encounter cards 55012 to 55026 (the Temptation attachments, Seduced, the Crown, the
* four minions, the two side schemes and the four treacheries), scripted in one registry with the first half.
*
* **The villain (55001 to 55003)**: each stage's Forced Response puts a charm counter on the Enchantment card in the
* attacked player's play area. Stage II (standard mode only) and stage III put the set-aside Future of Despair into
* play and add 3 or 4 threat per hero to it (2 + 3 = 5, 2 + 4 = 6 per hero, MC55 p. 22 FAQ). Steady and Toughness are
* data.
*
* **Prime Real Estate (55004, 55005)**: 1A's Setup sets Future of Despair aside (the scenario record does not list it
* in `setAsideCardIds`, so the Setup does, which is what the card says) and attaches a random set-aside Hypnotic Gaze to
* each identity, in player order, with its reverse side hidden (`attachCard` `hideReverse`). The five Gazes are
* set aside by the scenario builder (Permanent, no Setup keyword), so "set each remaining Hypnotic Gaze aside" is
* already done. Both stages' Forced Interrupt turns each charm counter bound for an Enthralled identity's Enchantment
* into 1 threat on the main scheme. 2A: stun each identity if the Crown is in play; otherwise search for it and reveal it.
*
* **Future of Despair (55006)**: Enchantress gains stalwart and cannot take damage. Its When Revealed (a charm counter
* on each Enchantment card in play) is scripted as printed, but the villain puts the card into play without revealing
* it, so by the RRG the When Revealed never triggers in this scenario (owner question in the handoff).
*
* **Hypnotic Gaze and Trance (55007 to 55011)**: the Gaze (Defiant) flips at five charm counters, removing them all,
* and the Trance's When Revealed resolves for the Gaze's player. Each Trance grants Enthralled and has a Forced Action
* (exhaust this card) the player must take before the player phase ends. Each When Revealed is "X. Otherwise, Y": Y
* resolves when X cannot (a card to discard, a status card that can be given, an identity that can be exhausted).
*
* Cards (23 listed by representative id, each with every ability of its card scripted; nothing is skipped):
* - 55001 Enchantress (villain)
* - 55004a Prime Real Estate (main_scheme)
* - 55006 Future of Despair (side_scheme)
* - 55007a Hypnotic Gaze (attachment)
* - 55008a Hypnotic Gaze (attachment)
* - 55009a Hypnotic Gaze (attachment)
* - 55010a Hypnotic Gaze (attachment)
* - 55011a Hypnotic Gaze (attachment)
* - 55012 Alluring Call (attachment)
* - 55013 Kiss of Temptation (attachment)
* - 55014 Love Concoction (attachment)
* - 55015 Seduced (attachment)
* - 55016 Crown of the Enchantress (attachment)
* - 55017 Enthralled Lackey (minion)
* - 55018 Enthralled Brute (minion)
* - 55019 Sindr (minion)
* - 55020 Ulik (minion)
* - 55021 Law of Attraction (side_scheme)
* - 55022 Spellbound (side_scheme)
* - 55023 "Do My Bidding" (treachery)
* - 55024 Magical Restraints (treachery)
* - 55025 Spell Blast (treachery)
* - 55026 Spell Shards (treachery)
*/
var ENCHANTRESS = defineAbilities({
	"55001.enchantress-forced-response": enchantressForcedResponse(),
	"55002.enchantress-forced-response": enchantressForcedResponse(),
	"55002.when-revealed": whenRevealed(ifThen(inMode("standard"), putFutureOfDespairIntoPlay(3))),
	"55003.enchantress-forced-response": enchantressForcedResponse(),
	"55003.when-revealed": whenRevealed(putFutureOfDespairIntoPlay(4)),
	"55004a.setup": setup(moveCards(encounterCards(["deck", "discard"], FUTURE_OF_DESPAIR), "encounterSetAside"), forEachPlayer(eachPlayer, selectCards("gaze", encounterSetAside(HYPNOTIC_GAZE, { random: 1 })), attachCard(chosen("gaze"), identityOf(thatPlayer), { hideReverse: true }))),
	"55004b.prime-real-estate-forced-interrupt": charmBecomesThreat(),
	"55005a.when-revealed": whenRevealed(ifThen(exists(CROWN), stun(each(query("identity"))), searchAndReveal("Crown of the Enchantress"))),
	"55005b.sovereign-sorceress-forced-interrupt": charmBecomesThreat(),
	"55006.future-of-despair-constant": constant(gainsKeyword({ name: "stalwart" }, ENCHANTRESS_VILLAIN), rule({
		kind: "cannotTakeDamage",
		target: ENCHANTRESS_VILLAIN
	})),
	"55006.when-revealed": whenRevealed(addCounters("charm", 1, each(query("attachment", { trait: ENCHANTMENT })))),
	"55007a.hypnotic-gaze-constant": gazeDefiant(),
	"55007a.hypnotic-gaze-constant-2": gazeFlip(),
	"55008a.hypnotic-gaze-constant": gazeDefiant(),
	"55008a.hypnotic-gaze-constant-2": gazeFlip(),
	"55009a.hypnotic-gaze-constant": gazeDefiant(),
	"55009a.hypnotic-gaze-constant-2": gazeFlip(),
	"55010a.hypnotic-gaze-constant": gazeDefiant(),
	"55010a.hypnotic-gaze-constant-2": gazeFlip(),
	"55011a.hypnotic-gaze-constant": gazeDefiant(),
	"55011a.hypnotic-gaze-constant-2": gazeFlip(),
	"55007b.trance-of-envy-constant": tranceEnthralled(),
	"55007b.when-revealed": whenRevealed(chooseTarget("card", CARD_YOU_CONTROL$1, { chooser: firstPlayer }), discard(chosen("card")), ifThen(choiceFoundNothing(), moveCards(zone("deck", you, { top: 8 }), "discard"))),
	"55007b.trance-of-envy-forced-action": forcedAction({ cost: exhaustThis }, giveBoostCard(theVillain), ready(identityOf(you))),
	"55008b.trance-of-greed-constant": tranceEnthralled(),
	"55008b.when-revealed": whenRevealed(ifThen(exists(YOUR_IDENTITY_CAN_BE("confused")), confuse(identityOf(you)), takeDamage(2))),
	"55008b.trance-of-greed-forced-action": forcedAction({ cost: exhaustThis }, draw(1, you, { bind: "drawn" }), playDrawnCard, selectCards("held", zone("hand", you, { filter: { inSlot: "drawn" } })), ifThen(anyOf(not(varAtLeast("drawn.count")), valueAtLeast(refCount(chosen("held")), 1)), takeDamage(1))),
	"55009b.trance-of-pride-constant": tranceEnthralled(),
	"55009b.when-revealed": whenRevealed(ifThen(exists(query("identity", {
		controller: "you",
		exhausted: false
	})), exhaust(identityOf(you)), discardAtRandom(1))),
	"55009b.trance-of-pride-forced-action": forcedAction({ cost: exhaustThis }, placeThreat(1, theMainScheme), chooseTarget("scheme", query("sideScheme"), { chooser: firstPlayer }), removeThreat(2, chosen("scheme"))),
	"55010b.trance-of-sloth-constant": tranceEnthralled(),
	"55010b.when-revealed": whenRevealed(ifThen(exists(YOUR_IDENTITY_CAN_BE("stunned")), stun(identityOf(you)), placeThreat(2, theMainScheme))),
	"55010b.trance-of-sloth-forced-action": forcedAction({ cost: exhaustThis }, heal(1, theVillain), draw(1), discardFromHand(1)),
	"55011b.trance-of-wrath-constant": tranceEnthralled(),
	"55011b.when-revealed": whenRevealed(chooseCards("found", encounterCards(["deck"], void 0, 5), {
		min: 1,
		max: 1
	}), revealCard(chosen("found"), you), shuffleEncounterDeck()),
	"55011b.trance-of-wrath-forced-action": forcedAction({ cost: exhaustThis }, dealIndirectDamage(you, 1), chooseTarget("minion", query("minion"), { chooser: firstPlayer }), dealDamage(2, chosen("minion"))),
	"55012.alluring-call-forced-action": forcedAction({ cost: exhaustThis }, placeCharm(), playFromHandReducingCost(1, you, { mustPay: true })),
	"55012.alluring-call-action": alterEgoAction({ cost: exhaustThis }, discard(self)),
	"55012.boost": boost(revealCard(self, you)),
	"55013.kiss-of-temptation-forced-action": forcedAction({ cost: exhaustThis }, placeCharm(), draw(1), discardFromHand(1)),
	"55013.kiss-of-temptation-action": alterEgoAction({ cost: exhaustThis }, discard(self)),
	"55013.boost": boost(revealCard(self, you)),
	"55014.love-concoction-forced-action": forcedAction({ cost: exhaustThis }, placeCharm(), ready(identityOf(you))),
	"55014.love-concoction-action": alterEgoAction({ cost: exhaustThis }, discard(self)),
	"55014.boost": boost(revealCard(self, you)),
	"55015.seduced-constant": constant(cannotMakeBasicAttacks(), rule({
		kind: "cannotPlay",
		player: you,
		cards: query("event", { trait: trait("ATTACK") })
	})),
	"55015.seduced-action": alterEgoAction({ cost: spend({
		energy: 1,
		mental: 1
	}) }, discard(self)),
	"55016.crown-of-the-enchantress-constant": constant(gainsKeyword({ name: "stalwart" }, { hostOfSelf: true }, { while: inMode("expert") })),
	"55016.crown-of-the-enchantress-forced-response": forcedResponse(schemesAgainstYou("host"), placeCharm()),
	"55016.crown-of-the-enchantress-action": heroAction({ cost: eachPlayerCost({
		exhaustIdentity: true,
		damage: 1
	}) }, discard(self)),
	"55017.enthralled-lackey-forced-response": forcedResponse(after.enemyAttacks("self", { againstYou: true }), placeCharm()),
	"55017.boost": boost(chooseOne(option("Place 1 charm counter on your Enchantment card", placeCharm()), option("Confuse your identity", chooseTarget("identity", YOUR_IDENTITY_CAN_BE("confused")), confuse(chosen("identity"))))),
	"55018.enthralled-brute-constant": constant(gets("hp", 3, { self: true }, { while: hasTrait(identityOf(engagedPlayerOf(self)), ENTHRALLED) })),
	"55018.boost": boost(chooseOne(option("Place 1 charm counter on your Enchantment card", placeCharm()), option("Exhaust your identity", exhaust(identityOf(you))))),
	"55019.sindr-constant": constant(rule({
		kind: "attacksDealIndirectDamage",
		attacker: { self: true }
	})),
	"55019.when-revealed": whenRevealed(ifThen(hasTrait(identityOf(you), DEFIANT), enemyActivates(self, { against: you })), ifThen(hasTrait(identityOf(you), ENTHRALLED), giveStatus(self, "tough"))),
	"55020.ulik-constant": constant(gainsKeyword({ name: "toughness" }, { self: true }, { while: inMode("expert") })),
	"55020.ulik-forced-response": forcedResponse(on.damage(ENCHANTRESS_VILLAIN, { dealt: true }), enemyAttack(self, { against: controllerOf(eventSource) })),
	"55020.when-defeated": whenDefeated(enemyAttack(theVillain, {
		against: defeatingPlayer,
		atkBonus: 1
	})),
	"55021.when-revealed": whenRevealed(discardEncounterUntil(query("minion", { trait: ENTHRALLED }), "found"), revealCard(chosen("found"), you)),
	"55021.boost": boost(placeCharm()),
	"55022.when-defeated": whenDefeated(forEachPlayer(eachPlayer, ifThen(hasTrait(identityOf(thatPlayer), DEFIANT), addCounters("charm", 1, ENCHANTMENT_OF(thatPlayer)))), forEachPlayer(eachPlayer, ifThen(hasTrait(identityOf(thatPlayer), ENTHRALLED), [chooseTarget("card", query([
		"ally",
		"support",
		"upgrade"
	], { controlledBy: thatPlayer }), { chooser: thatPlayer }), discard(chosen("card"))]))),
	"55023.when-revealed": whenRevealed(defiantChoosesOneEnthralledDoesBoth(option("Search for a minion and reveal it", searchFor("minion", "minion")), option("Search for a side scheme and reveal it", searchFor("scheme", "sideScheme")))),
	"55024.when-revealed": whenRevealed(defiantChoosesOneEnthralledDoesBoth(option("You are stunned; place 1 charm counter", stun(identityOf(you)), placeCharm()), option("You are confused; place 1 charm counter", confuse(identityOf(you)), placeCharm()))),
	"55025.when-revealed": whenRevealed(defiantChoosesOneEnthralledDoesBoth(option("Enchantress schemes", ifThen(inMode("expert"), enemyScheme(theVillain, {
		against: you,
		schBonus: 1
	}), enemyScheme(theVillain, { against: you }))), option("Enchantress attacks you", ifThen(inMode("expert"), enemyAttack(theVillain, {
		against: you,
		atkBonus: 1
	}), enemyAttack(theVillain, { against: you }))))),
	"55026.when-revealed": whenRevealed(dealIndirectDamage(you, 3, { bind: "shards" }), ifThen(refMatches(chosen("shards.damaged"), query("identity", { controller: "you" })), placeCharm())),
	"55026.boost": boost(placeCharm())
});
// ../cards/src/wave9/tt/god-of-lies.ts
var AVATAR_OF_LOKI = trait("AVATAR OF LOKI");
var SYNERGY = trait("SYNERGY");
/** "The Avatar of Loki villain": the one in play. A Fading Figment has no such trait, so it is never named. */
var AVATAR_VILLAIN = query("villain", { trait: AVATAR_OF_LOKI });
var INTENSE_FOCUS = query("attachment", { name: "Intense Focus" });
var DARK_SCEPTER = query("attachment", { name: "Dark Scepter" });
var SYNERGY_ENVIRONMENT = query("environment", { trait: SYNERGY });
/**
* The Shatter the Illusion rules card (scenario `referenceCards`; docs/phase7-wave9.md sections 3.60, 3.66, 3.67; MC55
* pp. 19 and 23): the When Revealed of all four Fading Figments, written once. The steps are in order and each resolves
* fully before the next (p. 19); the card's second sentence follows all three.
*
* 1. Remove each shatter counter from the Fading Figment, then deal damage to Loki, God of Lies equal to the number
*    removed. Loki is reached only by the shared event (`damageSharedVillain`): the hit points are the pod's record, and
*    a flip or a defeat that damage brings about waits for this whole ability to finish (MC55 p. 20).
* 2. Swap the Fading Figment in play with a random set-aside Avatar of Loki, front side up, then set that Avatar's dial
*    to its printed value (owner decision Q8 = A: with Intense or Total Focus attached the dial reads the printed value
*    plus the attachment's bonus, because the bonus is in effect on the Avatar it is attached to). The swap is not a
*    leave, an entry or a reveal; attachments, status cards and counters stay (ruling February 28, 2026, Ruling 3).
* 3. Deal each player 1 facedown encounter card.
*
* Then the Figment's own second sentence: "Choose a group in your pod, then place synergy counters on their
* [environment] equal to the number of players in their group." The block runs in the chosen group's area (with one
* group, here); the environment holds at most 1 per player (`counterLimit`), so the rest is not placed.
*/
var shatterTheIllusion = (environment) => [
	removeEachCounterFrom(self, "shatter", { bind: "shattered" }),
	damageSharedVillain(varOf("shattered.amount")),
	swapVillainByTrait(AVATAR_OF_LOKI, { dial: "printed" }),
	dealEncounterCard(eachPlayer),
	chooseGroup(),
	inGroup(chosenGroup(), addCounters("synergy", groupPlayerCount(), each(query("environment", { name: environment }))))
];
/** "Forced Interrupt: When this villain would be defeated, place 5 [per player] shatter counters here and flip this card instead." */
var avatarWouldBeDefeated = () => forcedInterrupt(on.defeated("self"), { would: true }, instead(addCounters("shatter", perHero(5), self), flipCard(self, { reveal: true })));
/**
* "After you resolve a treachery" on an encounter card (the Miscreant, the Knave): "you" is the player who revealed it.
* `on.youResolveTreachery` narrows to the ability's controller, which an encounter card does not have, so the event is
* matched for any player and "you" is the event's player.
*/
var treacheryResolved = {
	on: "encounterCardResolved",
	targetIs: { categories: ["treachery"] }
};
/** "A character you control": your identity and your allies. */
var CHARACTER_YOU_CONTROL = query("character", { controller: "you" });
/** "Choose a group in your pod, then place 1 synergy counter on their [environment]" after "Place 3 shatter counters". */
var shatterThenSynergy = (environment) => [
	addCounters("shatter", 3, theVillain),
	chooseGroup(),
	inGroup(chosenGroup(), addCounters("synergy", 1, each(query("environment", { name: environment }))))
];
/**
* The Mangog and Door Between Worlds: "Each group in your pod places 3 shatter counters on their Avatar of Loki villain
* and 1 synergy counter on one of their Synergy environments." The environment is the group's first player's choice
* (every one is offered, full or not: the card does not say "that can hold one").
*/
var eachGroupShattersAndAddsSynergy = () => eachGroupInPod(addCounters("shatter", 3, theVillain), chooseTarget("theirs", SYNERGY_ENVIRONMENT), addCounters("synergy", 1, chosen("theirs")));
/** Aura of Stasis: discard the top `n` cards of the encounter deck; a treachery among them exhausts your identity. */
var auraDiscard = (n) => [discardEncounterCards(n, { bind: "discarded" }), ifThen(refMatches(chosen("discarded"), query("treachery"), { anywhere: true }), exhaust(identityOf(you)))];
/** "Max 1 [per player] synergy counters here." */
var synergyLimit = () => constant(counterLimit("synergy", perHero(1)));
/**
* Wave 9 scripting module `tt/god-of-lies` (docs/phase7-wave9.md section 8.4 items 68 and 69; MC55 pp. 10 and 18 to 23). Single
* Group Mode only: one table, the engine its own pod coordinator (`wave9Scenario("god-of-lies")` passes the pod). The
* first half (item 68) is the scenario's frame; the second half (item 69) is the encounter cards 55035 to 55051, at the
* end of the registry. Nothing is skipped. `card-groups.ts` maps this module to the ids below; keep the two in step.
*
* **Frame**: Loki, God of Lies and Worlds Collide sit in the closed `neutral` area, `createGame` makes it and the shared
* record (Worlds Collide A's Setup), and no script here changes a neutral card directly. The only things that reach the
* record are `damageSharedVillain` (the Shatter helper) and `placeThreatOnSharedScheme` (Mischief and Mayhem 1B); the
* neutral cards' own lines are 55027b's When Revealed and its win. The flip at 10 per player, "cards cannot affect",
* and Worlds Collide's loss are the engine's (`coveredByEngineRule`; the card data has no ability reference for the
* loss sentence, and the engine concludes the pod with the same outcome). Mischief and Mayhem 1A's Setup puts a random
* Avatar of Loki into play, the four Synergy environments, and (expert) Intense Focus on the Avatar.
*
* **Shatter the Illusion** (`shatterTheIllusion`) is the When Revealed of the four Fading Figments, written once. The
* Avatars' Forced Interrupt replaces their defeat with 5 shatter counters per player and a flip.
*
* **Owner decisions**: Q8 = A (the new Avatar's dial is its printed value plus Intense or Total Focus's bonus), Q9 = A
* (a completion in a player phase is lost at that phase's end unless Loki falls first; engine), Q10 = B (Loki's flip
* attaches Intense Focus without revealing it, so its own When Revealed never resolves in play).
*
* Cards (29):
* - 55027a Loki, God of Lies (villain)
* - 55028a Worlds Collide (main_scheme)
* - 55029a Loki the Rascal (villain)
* - 55030a Loki the Miscreant (villain)
* - 55031a Loki the Knave (villain)
* - 55032a Loki the Wretch (villain)
* - 55033a Mischief and Mayhem (main_scheme)
* - 55034a Intense Focus (attachment)
* - 55035 Wrapped in Chains (attachment)
* - 55036 Dark Scepter (attachment)
* - 55037 Draugr Buddy (minion)
* - 55038 Grendell (minion)
* - 55039 Malekith (minion)
* - 55040 Minotaur (minion)
* - 55041 The Mangog (minion)
* - 55042 Fenris Wolf (minion)
* - 55043 Hraesvelgr (minion)
* - 55044 Laufey (minion)
* - 55045 Aura of Stasis (side_scheme)
* - 55046 Door Between Worlds (side_scheme)
* - 55047 Lofty Goals (side_scheme)
* - 55048 New Jotunheim (side_scheme)
* - 55049 Dark Arts (treachery)
* - 55050 Dirty Trick (treachery)
* - 55051 Stories and Lies (treachery)
* - 55052 Domineering Force (environment)
* - 55053 Feigned Retreat (environment)
* - 55054 Mounting Resistance (environment)
* - 55055 Unified Front (environment)
*/
var GOD_OF_LIES = defineAbilities({
	"55027a.loki-god-of-lies-constant": coveredByEngineRule(),
	"55027b.when-revealed": whenRevealed(ifThen(inMode("expert"), flipCard(each(INTENSE_FOCUS), { reveal: true }), [selectCards("focus", encounterSetAside(INTENSE_FOCUS)), attachCard(chosen("focus"), theVillain)])),
	"55027b.loki-god-of-lies-constant": forcedResponse(on.sharedVillainDefeated(), endGame("win")),
	"55028a.setup": coveredByEngineRule(),
	"55028b.worlds-collide-constant": coveredByEngineRule(),
	"55028b.worlds-collide-constant-2": coveredByEngineRule(),
	"55028b.worlds-collide-constant-3": coveredByEngineRule(),
	"55029a.loki-the-rascal-forced-response": forcedResponse(on.boostCardResolved("self"), ifThen(refMatches(eventTarget, query("treachery"), { anywhere: true }), chooseOneBy(eventPlayer, option("Deal it to yourself as a facedown encounter card", dealAsEncounterCard(eventTarget, eventPlayer)), option("Spend 1 resource of any type", spendResources({ generic: 1 }, "spent", eventPlayer))))),
	"55029a.loki-the-rascal-forced-interrupt": avatarWouldBeDefeated(),
	"55029b.when-revealed": whenRevealed(...shatterTheIllusion("Unified Front")),
	"55030a.loki-the-miscreant-forced-response": forcedResponse(treacheryResolved, placeThreat(1, theMainScheme), chooseTarget("scheme", query("sideScheme"), { chooser: firstPlayer }), placeThreat(1, chosen("scheme"))),
	"55030a.loki-the-miscreant-forced-interrupt": avatarWouldBeDefeated(),
	"55030b.when-revealed": whenRevealed(...shatterTheIllusion("Mounting Resistance")),
	"55031a.loki-the-knave-forced-response": forcedResponse(treacheryResolved, dealDamage(1, identityOf(eventPlayer)), chooseTarget("ally", query("ally", { controlledBy: eventPlayer }), { chooser: firstPlayer }), dealDamage(1, chosen("ally"))),
	"55031a.loki-the-knave-forced-interrupt": avatarWouldBeDefeated(),
	"55031b.when-revealed": whenRevealed(...shatterTheIllusion("Domineering Force")),
	"55032a.loki-the-wretch-forced-interrupt": forcedInterrupt(on.enemyActivates("self", { againstYou: true }), discardEncounterCards(1, { bind: "discarded" }), ifThen(refMatches(chosen("discarded"), query("treachery"), { anywhere: true }), [modifyStat("sch", 1, self, "endOfAttack"), modifyStat("atk", 1, self, "endOfAttack")])),
	"55032a.loki-the-wretch-forced-interrupt-2": avatarWouldBeDefeated(),
	"55032b.when-revealed": whenRevealed(...shatterTheIllusion("Feigned Retreat")),
	"55033a.setup": setup(selectCards("avatar", encounterSetAside(query("villain"), { random: 1 })), addVillain(chosen("avatar")), selectCards("synergy", encounterSetAside(SYNERGY_ENVIRONMENT)), putIntoPlay(chosen("synergy")), ifThen(inMode("expert"), [selectCards("focus", encounterSetAside(INTENSE_FOCUS)), attachCard(chosen("focus"), theVillain)])),
	"55033a.mischief-and-mayhem-constant": partOf("55033a.setup"),
	"55033a.mischief-and-mayhem-constant-2": partOf("55033a.setup"),
	"55033a.mischief-and-mayhem-constant-3": partOf("55033a.setup"),
	"55033b.mischief-and-mayhem-forced-interrupt": forcedInterrupt(on.mainSchemeCompleting("self"), instead(removeThreat(threatOn(self), self), placeThreatOnSharedScheme(1, "schemeCompleted"))),
	"55033b.mischief-and-mayhem-forced-interrupt-2": forcedInterrupt(on.defeated(query("identity")), { would: true }, instead(changeForm(controllerOf(eventTarget), "alterEgo"), setRemainingHitPoints(1, eventTarget), placeThreatOnSharedScheme(1, "identityDefeated"))),
	"55034a.intense-focus-constant": constant(gets("hp", perHero(2), AVATAR_VILLAIN), gainsKeyword({ name: "steady" }, AVATAR_VILLAIN)),
	"55034a.when-revealed": whenRevealed(ifThen(inMode("standard"), [discardEncounterCards(perHero(2)), forEachPlayer(eachPlayer, moveCards(zone("deck", thatPlayer, { top: 5 }), "discard"))])),
	"55034b.total-focus-constant": constant(gets("hp", perHero(3), AVATAR_VILLAIN), gainsKeyword({ name: "steady" }, AVATAR_VILLAIN)),
	"55034b.when-revealed": whenRevealed(discardEncounterCards(perHero(2)), forEachPlayer(eachPlayer, moveCards(zone("deck", thatPlayer, { top: 5 }), "discard")), ifThen(exists(DARK_SCEPTER), [revealCard(find(DARK_SCEPTER), you), giveTough(theVillain)], [
		selectCards("scepter", oneCopyOf(encounterCards(["discard", "deck"], { name: "Dark Scepter" }))),
		ifThen(valueAtLeast(refCount(chosen("scepter")), 1), revealCard(chosen("scepter"), you), giveTough(theVillain)),
		shuffleEncounterDeck()
	])),
	"55052.domineering-force-constant": synergyLimit(),
	"55052.domineering-force-interrupt": interrupt(on.attacks(FRIENDLY_CHARACTER$1), { cost: removeCounter("synergy") }, modifyAttack({ extraDamage: 4 })),
	"55053.feigned-retreat-constant": synergyLimit(),
	"55053.feigned-retreat-interrupt": interrupt(on.damage(query("identity")), {
		cost: removeCounter("synergy"),
		triggerableBy: controllerOf(eventTarget)
	}, preventDamage(4)),
	"55054.mounting-resistance-constant": synergyLimit(),
	"55054.mounting-resistance-interrupt": interrupt(on.thwarts(FRIENDLY_CHARACTER$1), { cost: removeCounter("synergy") }, modifyThwart({ extraThreat: 4 })),
	"55055.unified-front-constant": synergyLimit(),
	"55055.unified-front-resource": resource({ wild: 2 }, {
		cost: removeCounter("synergy"),
		forAnyPlayer: true
	}),
	"55035.wrapped-in-chains-constant": constant(rule({
		kind: "cannotReady",
		target: { hostOfSelf: true }
	})),
	"55035.when-revealed": whenRevealed(exhaust(identityOf(you))),
	"55035.wrapped-in-chains-action": heroAction({ cost: spendSameType(2) }, discard(self), addCounters("shatter", 1, theVillain)),
	"55036.dark-scepter-constant": constant(gainsKeyword({ name: "stalwart" }, AVATAR_VILLAIN)),
	"55036.dark-scepter-constant-2": constant(cannotBeCanceled(query("treachery"))),
	"55036.dark-scepter-response": heroResponse(treacheryResolved, {
		cost: spendSameType(2),
		triggerableBy: eventPlayer
	}, discard(self)),
	"55037.when-defeated": whenDefeated(discardEncounterCards(1, { bind: "discarded" }), ifThen(refMatches(chosen("discarded"), query("treachery"), { anywhere: true }), dealAsEncounterCard(self, defeatingPlayer))),
	"55038.grendell-forced-interrupt": forcedInterrupt(on.enemyAttacks("self"), discardEncounterCards(3, { forEachDiscarded: {
		slot: "card",
		effects: [ifThen(refMatches(chosen("card"), query("treachery"), { anywhere: true }), modifyStat("atk", 1, self, "endOfAttack"))]
	} })),
	"55038.when-defeated": whenDefeated(addCounters("shatter", 3, theVillain)),
	"55039.malekith-forced-response": forcedResponse(after.enemyAttacks("self", { againstYou: true }), discardEncounterCards(1, { bind: "discarded" }), ifThen(refMatches(chosen("discarded"), query("treachery"), { anywhere: true }), dealAsEncounterCard(chosen("discarded"), you))),
	"55039.when-defeated": whenDefeated(addCounters("shatter", 2, theVillain)),
	"55040.when-revealed": whenRevealed(selectCards("treacheries", encounterCards(["discard"], query("treachery"))), ifThen(valueAtLeast(refCount(chosen("treacheries")), 5), enemyActivates(self, { against: you }))),
	"55040.when-defeated": whenDefeated(addCounters("shatter", 2, theVillain)),
	"55041.the-mangog-constant": constant(reachableFromPod("attack")),
	"55041.when-defeated": whenDefeated(eachGroupShattersAndAddsSynergy()),
	"55042.when-defeated": whenDefeated(...shatterThenSynergy("Mounting Resistance")),
	"55043.when-revealed": whenRevealed(discardEncounterCards(3, { bind: "discarded" }), ifThen(refMatches(chosen("discarded"), query("treachery"), { anywhere: true }), dealIndirectDamage(you, 2))),
	"55043.when-defeated": whenDefeated(...shatterThenSynergy("Domineering Force")),
	"55044.laufey-forced-response": forcedResponse(on.attacks(FRIENDLY_CHARACTER$1, { target: { self: true } }), discardEncounterCards(1, { bind: "discarded" }), ifThen(refMatches(chosen("discarded"), query("treachery"), { anywhere: true }), stun(eventSource))),
	"55044.when-defeated": whenDefeated(...shatterThenSynergy("Unified Front")),
	"55045.when-revealed": whenRevealed(ifThen(inMode("expert"), auraDiscard(3), auraDiscard(2))),
	"55046.door-between-worlds-constant": constant(reachableFromPod("thwart")),
	"55046.when-defeated": whenDefeated(eachGroupShattersAndAddsSynergy()),
	"55047.when-defeated": whenDefeated(addCounters("shatter", 2, theVillain)),
	"55047.boost": boost(dealIndirectDamage(you, countOf(CHARACTER_YOU_CONTROL))),
	"55048.when-defeated": whenDefeated(...shatterThenSynergy("Feigned Retreat")),
	"55049.dark-arts-constant": constant(gainsKeywordX("incite", 1, { self: true }, { while: inMode("expert") })),
	"55049.when-revealed": whenRevealed(chooseCards("found", encounterCards(["discard"], query("minion")), {
		min: 1,
		max: 1
	}), ifThen(choiceFoundNothing(), placeThreat(3, theMainScheme), revealCard(chosen("found"), you))),
	"55049.boost": boost(placeThreat(countOf(CHARACTER_YOU_CONTROL), theMainScheme)),
	"55050.when-revealed": whenRevealed(removeCountersFrom(theVillain, "shatter", 1), ifThen(inMode("expert"), takeDamage(3), takeDamage(2))),
	"55050.boost": boost(dealIndirectDamage(you, countOf(CHARACTER_YOU_CONTROL))),
	"55051.when-revealed": whenRevealed(swapVillainByTrait(AVATAR_OF_LOKI), ifThen(anyOf(faceNamed(theVillain, "Loki the Knave"), faceNamed(theVillain, "Loki the Miscreant")), ifThen(inMode("expert"), enemyScheme(theVillain, {
		against: you,
		schBonus: 1
	}), enemyScheme(theVillain, { against: you }))), ifThen(anyOf(faceNamed(theVillain, "Loki the Rascal"), faceNamed(theVillain, "Loki the Wretch")), ifThen(inMode("expert"), enemyAttack(theVillain, {
		against: you,
		atkBonus: 1
	}), enemyAttack(theVillain, { against: you }))))
});
// ../cards/src/wave9/tt/trickster-magic.ts
/** "The cards you control" that print a cost: allies, supports and upgrades in play. */
var CARDS_YOU_CONTROL$1 = {
	categories: [
		"ally",
		"support",
		"upgrade"
	],
	controller: "you"
};
/**
* "When Defeated: The player who defeated this minion puts the set-aside [title] ally into play under their control."
* (MC55 p. 4.) When no player defeated the minion (an encounter card's damage) the first player does it, by MC55 p. 23:
* "If an encounter card requires a card ability to be resolved, a game function to be performed, or a choice to be
* made but does not specify which player should act, the first player does so." Flagged in docs/phase7-wave9.md
* section 4.2: the spec's plan says the first player "decides who takes it"; this takes the plain reading, the first
* player takes it.
*/
var LINKED_ALLY_TAKEN = () => whenDefeated(putLinkedAllyIntoPlay(playerOrElse(defeatingPlayer, firstPlayer)));
/**
* Modular encounter set `trickster_magic` (Trickster Takeover; docs/phase7-wave9.md sections 3.57, 3.71 and 8.4 item
* 64). Keywords (Guard, Steady, Quickstrike, Retaliate 1, Victory 1) and the numbers are data.
*
* **The four minions (55056 to 55059)** each end with the same When Defeated: the player who defeated the minion puts
* the set-aside ally of that title into play under their control (`putLinkedAllyIntoPlay`; the engine sets the four
* allies aside at setup when the set is in the game, `packages/engine/src/linked.ts`).
*
* Absorbing Man: while engaged with you, +X ATK, X the printed cost of the highest-cost card you control
*   (an ally, support or upgrade in play; with none, +0; a tie is one cost either way).
* Titania: her attacks gain overkill.
* Whirlwind: Forced Response, after he attacks you, you take 1 indirect damage for each side scheme in play.
* Zzzax: When Revealed, discard the top 4 cards of your deck and take 1 indirect damage for each printed energy
*   resource among them.
*
* The Trickster Tango (55060): the villain gains stalwart; Boost: an attack gains overkill.
* Puppet Master (55061): in expert mode it gains hinder 1 per hero; allies cannot thwart it or defend against the
* villain's attacks. **Love Triangle (55062)**: attaches to an ally you control, else it gains surge; the attached ally
* cannot attack the villain or defend against its attacks; Alter-Ego Action: exhaust the ally and spend a mental
* resource to discard it.
*
* Cards (7):
* - 55056 Absorbing Man (minion)
* - 55057 Titania (minion)
* - 55058 Whirlwind (minion)
* - 55059 Zzzax (minion)
* - 55060 The Trickster Tango (side_scheme)
* - 55061 Puppet Master (side_scheme)
* - 55062 Love Triangle (attachment)
*/
var TRICKSTER_MAGIC = defineAbilities({
	"55056.absorbing-man-constant": constant(gets("atk", printedCostOf(superlative("highest", each(CARDS_YOU_CONTROL$1), printedCostOf(chosen("candidate")), { ties: "first" })), { self: true }, { while: exists(query("minion", {
		self: true,
		engagedWithPlayer: you
	})) })),
	"55056.when-defeated": LINKED_ALLY_TAKEN(),
	"55057.titania-constant": constant(attacksGainKeywords(["overkill"], { attacker: { self: true } })),
	"55057.when-defeated": LINKED_ALLY_TAKEN(),
	"55058.whirlwind-forced-response": forcedResponse(on.enemyAttacks("self", { againstYou: true }), dealIndirectDamage(you, countOf(query("sideScheme")))),
	"55058.when-defeated": LINKED_ALLY_TAKEN(),
	"55059.when-revealed": whenRevealed(moveCards(zone("deck", you, { top: 4 }), "discard", "discarded"), dealIndirectDamage(you, totalPrintedResources(chosen("discarded"), ["energy"]))),
	"55059.when-defeated": LINKED_ALLY_TAKEN(),
	"55060.the-trickster-tango-constant": constant(gainsKeyword({ name: "stalwart" }, query("villain"))),
	"55060.boost": boost(ifThen(activationIs("attack"), modifyAttack({ overkill: true }))),
	"55061.puppet-master-constant": constant(gainsKeywordX("hinder", perHero(1), { self: true }, { while: inMode("expert") })),
	"55061.puppet-master-constant-2": constant(rule({
		kind: "cannotThwart",
		thwarter: query("ally"),
		schemes: { self: true }
	}), rule({
		kind: "cannotDefend",
		target: query("ally"),
		attacker: query("villain")
	})),
	"55062.love-triangle-constant": cannotAttach(surge()),
	"55062.love-triangle-constant-2": constant(rule({
		kind: "cannotAttack",
		attacker: { hostOfSelf: true },
		target: query("villain")
	}), rule({
		kind: "cannotDefend",
		target: { hostOfSelf: true },
		attacker: query("villain")
	})),
	"55062.love-triangle-action": alterEgoAction({ cost: [exhaustCardsCost(query("ally", { hostOfSelf: true })), spend({ mental: 1 })] }, discard(self))
});
// ../cards/src/wave9/tt/pack.ts
/**
* The `tt` product as a built-in pack: its cards and every script they need.
*
* The Trickster Takeover scenario pack (Enchantress and God of Lies, the Trickster Magic modular set, and its
* player cards), scripted from per-group modules. See docs/phase7-wave9.md.
*/
var TT_BUILTIN_PACK = defineBuiltinPack({
	manifest: {
		id: "tt",
		kind: "scenario",
		name: TT_PACK.name,
		product: TT_PACK
	},
	cards: TT_CARDS,
	encounterSets: TT_ENCOUNTER_SETS,
	scenarios: TT_SCENARIOS,
	decks: TT_STARTER_DECKS,
	abilities: mergeRegistries(TT_ASPECT_BASIC, ENCHANTRESS, GOD_OF_LIES, TRICKSTER_MAGIC)
});
// ../cards/src/wave9/winter/aspect-basic.ts
var SHIELD$3 = trait("S.H.I.E.L.D.");
var WEAPON = trait("WEAPON");
var ATTACK$1 = trait("ATTACK");
var PREPARATION = trait("PREPARATION");
/**
* Wave 9 scripting module `winter/aspect-basic` (docs/phase7-wave9.md section 8.4, 3.51, 3.52): 54012 to 54026, 54032
* and 54033. `card-groups.ts` maps this module to the ids below; keep the two in step.
*
* **54012.captain-america-response**: "a S.H.I.E.L.D. character" is any character with the trait, any player's, an
* identity in either form included; it need not be exhausted.
*
* **54013.deathlok-response**: the search covers the deck and the discard pile and is compulsory when a copy of
* S.H.I.E.L.D. Sidearm is there (owner ruling: a search with no "may"). The copy is attached to Deathlok straight from
* where it was found, which is how it enters play (RRG "Enters Play", p. 18), so it arrives with its 3 ammo counters; a
* Sidearm already on the identity changes nothing (tested). The deck is shuffled (also when nothing was found).
*
* **54014.firepower-action**: "up to 3" in a cost is 1 to 3 (RRG "Cost", p. 13). ONE attack with up to three damage
* assignments (owner, docs/phase7-wave9.md section 4.1 row 21 = B): the first assignment is the `attack` effect, the
* second and third (when 2 or 3 Weapons were exhausted, `n`) are `dealDamage` to an enemy chosen for each, which the
* engine counts as that attack's damage (attack-ability.ts). So it is one attack for "after you attack" and "attacks
* and defeats" (offered once), "this attack gains ranged" covers every assignment and every target (no retaliate), the
* same enemy may be chosen again, and a modifier to the event applies to each assignment (RRG "'For Each'", p. 20).
* Guard: each assignment's choice is made when it resolves and offers only enemies you may attack then (RRG "'For
* Each'" p. 20: a guard minion defeated by one instance makes the villain a valid target for the next); there is no
* overkill.
*
* **54015.one-by-one-action**: a reprint of One by One 28014 (same text), aliased.
*
* **54016.spoiling-for-a-fight-action**: everything before the arrow is a cost, but the game gives no way to decline
* the discard (Defender of the Nine Realms 06003 is scripted the same way): the cards are discarded, the minion put into
* play engaged with you, and the hero readied.
*
* **54017.aggressive-stance-response**: "after you engage a minion" is `minionEngaged` for the controller; the search is
* compulsory when an Attack event is in the deck. "Max 1 per player" is data.
*
* **54018.bambino-constant / 54018.bambino-interrupt**: restricted only while attached to an identity. The interrupt is
* to a basic attack by the attached character (not a hero interrupt: it may be attached to an ally); Uses is data.
*
* **54019.man-on-the-wall-action**: the reduction counts the minions engaged with you as the action resolves. "Play only
* if your identity has the Soldier trait" is data.
*
* **54020.shield-sidearm-interrupt**: "exhaust and remove 1 ammo counter" are both costs (everything before the arrow);
* "makes a basic attack" is `on.attacks` of the host, so it works on an ally or an identity. Uses and "Limit 1 per
* character" (`maxPerHost`) are data. The 1 damage goes to any enemy, chosen on resolution.
*
* **54021.nick-fury-sr-forced-response**: a reprint of 50054 (same name, cost, stats, traits and text), aliased.
*
* **54022.super-soldiers-action / 54023.winter-widow-soldier-spy-action**: Team-Up is data and checked on play by the
* engine (both named characters friendly and in play). "Each" of the two named characters is `teamUpCharacters()`, read
* from the card's own keyword. Winter, Widow, Soldier, Spy puts a Preparation upgrade from the discard pile into play
* first (compulsory when one exists, no "may"), as playing it would attach it, then deals 4.
*
* **54032.white-widow-response**: "after you resolve the ability of a Preparation card you control" is
* `abilityResolved` (errata'd "trigger" to "resolve", RRG 1.8 p. 66, as Widowmaker 08001a). The heal is the printed cost
* of the resolved card's source, from White Widow only.
*
* **54033.shield-deputy-constant**: scripted to the current text (RRG 1.8 p. 70 added "Max 1 per character", carried
* by `playRestrictions.maxPerHost` in the data): the attached character gets +1 hit point and gains S.H.I.E.L.D.
*
* Cards (17):
* - 54012 Captain America (ally)
* - 54013 Deathlok (ally)
* - 54014 Firepower (event)
* - 54015 One by One (event)
* - 54016 Spoiling for a Fight (event)
* - 54017 Aggressive Stance (upgrade)
* - 54018 Bambino (upgrade)
* - 54019 Man on the Wall (upgrade)
* - 54020 S.H.I.E.L.D. Sidearm (upgrade)
* - 54021 Nick Fury, Sr. (ally)
* - 54022 Super-Soldiers (event)
* - 54023 Winter, Widow, Soldier, Spy (event)
* - 54024 Energy (resource)
* - 54025 Genius (resource)
* - 54026 Strength (resource)
* - 54032 White Widow (ally)
* - 54033 S.H.I.E.L.D. Deputy (upgrade)
*/
var WINTER_ASPECT_BASIC = defineAbilities({
	"54012.captain-america-response": response(after.entersPlay("self"), chooseTarget("character", query("character", { trait: SHIELD$3 })), ready(chosen("character"))),
	"54013.deathlok-response": response(after.entersPlay("self"), chooseCards("found", zone(["deck", "discard"], you, { filter: query("upgrade", { name: "S.H.I.E.L.D. Sidearm" }) }), {
		min: 1,
		max: 1
	}), attachCard(chosen("found"), self), shuffleDeck()),
	"54014.firepower-action": heroAction({
		label: "attack",
		cost: exhaustCardsCost(query("upgrade", { trait: WEAPON }), {
			min: 1,
			max: 3,
			bind: "n"
		})
	}, anAttackableEnemy("enemy"), attack(3, chosen("enemy"), { keywords: ["ranged"] }), ifThen(varAtLeast("n", 2), [anAttackableEnemy("enemy2"), dealDamage(3, chosen("enemy2"))]), ifThen(varAtLeast("n", 3), [anAttackableEnemy("enemy3"), dealDamage(3, chosen("enemy3"))])),
	"54015.one-by-one-action": NOVA_EVENTS["28014.one-by-one-action"],
	"54016.spoiling-for-a-fight-action": heroAction(discardEncounterUntil(query("minion"), "minion"), putIntoPlay(chosen("minion")), ready(yourIdentity)),
	"54017.aggressive-stance-response": heroResponse({
		on: "minionEngaged",
		playerIs: "controller"
	}, { cost: discardThis }, chooseCards("found", zone("deck", you, { filter: query("event", { trait: ATTACK$1 }) }), {
		min: 1,
		max: 1
	}), moveCards(cards(chosen("found")), "hand"), shuffleDeck()),
	"54018.bambino-constant": constant(gainsKeyword({ name: "restricted" }, { self: true }, { while: exists(query("identity", { hasAttachment: { self: true } })) })),
	"54018.bambino-interrupt": interrupt(on.attacks({ hostOfSelf: true }, { basic: true }), { cost: removeCounter("ammo", 1, {}) }, modifyAttack({
		extraDamage: 3,
		overkill: true
	})),
	"54019.man-on-the-wall-action": heroAction({ cost: exhaustThis }, reduceNextCardCost(you, countOf(query("minion", { engagedWith: "you" })), "phase")),
	"54020.shield-sidearm-interrupt": interrupt(on.attacks({ hostOfSelf: true }, { basic: true }), { cost: [exhaustThis, removeCounter("ammo", 1, {})] }, damageAnEnemy(1)),
	"54021.nick-fury-sr-forced-response": AOS_ASPECT_BASIC["50054.nick-fury-sr-forced-response"],
	"54022.super-soldiers-action": heroAction({ label: "attack" }, attackAnEnemy(6), giveStatus(teamUpCharacters(), "tough")),
	"54023.winter-widow-soldier-spy-action": heroAction({ label: "attack" }, chooseCards("found", zone("discard", you, { filter: query("upgrade", {
		trait: PREPARATION,
		...canEnterPlay(you)
	}) }), {
		min: 1,
		max: 1
	}), putIntoPlay(chosen("found")), attackAnEnemy(4)),
	"54032.white-widow-response": response(onAbilityResolvedOf(PREPARATION_CARD), heal(printedCostOf(eventSource), self)),
	"54033.shield-deputy-constant": constant(gets("hp", 1, query("character", { hostOfSelf: true })), gainsTrait(SHIELD$3, query("character", { hostOfSelf: true })))
});
// ../cards/src/wave9/winter/whiteout.ts
var BLIZZARD = "Blizzard";
/**
* Wave 9 scripting module `winter/whiteout` (docs/phase7-wave9.md sections 3.50, 7.12, 8.4): the Whiteout encounter
* set, an Elite Thunderbolt set whose minion joins the Thunderbolts pool. Villainous and Victory 1 on Blizzard are data.
*
* **Blizzard (54034)**: Forced Response after he attacks a character: the first Encased in Ice found in the encounter
* deck or discard pile attaches to the attacked character (the defending ally when one defended), otherwise that
* character is stunned. The deck is shuffled either way ("(Shuffle.)"); no stun when a copy was found but could not be
* attached.
*
* **Encased in Ice (54035)**: the attached character cannot attack any enemy but this card (`self: false` in the
* target query is load-bearing: without it the host could not attack the ice); any player can attack the card as if it
* were a minion (damage is placed on it, it is never defeated); a state check at 3 or more damage deals all but 3 to
* the host (as moved damage, RRG "Move" p. 30) and discards the card.
*
* **Slippery Conditions (54036)**: Forced Response after an ally enters play: exhaust it.
*
* **Whiteout (54037)**: finds and reveals Blizzard (engaging the revealing player when already in play), who
* activates against that player; surge when no enemy activated. Boost: the revealing player is stunned; when already
* stunned, 1 damage.
*
* Cards (4):
* - 54034 Blizzard (minion)
* - 54035 Encased in Ice (attachment)
* - 54036 Slippery Conditions (side_scheme)
* - 54037 Whiteout (treachery)
*/
var WHITEOUT = defineAbilities({
	"54034.blizzard-forced-response": forcedResponse(on.enemyAttacks("self"), selectCards("found", oneCopyOf(encounterCards(["deck", "discard"], { name: "Encased in Ice" }))), ifThen(valueAtLeast(refCount(chosen("found")), 1), attachCard(chosen("found"), eventTarget), stun(eventTarget)), shuffleEncounterDeck()),
	"54035.encased-in-ice-constant": constant(rule({
		kind: "cannotAttack",
		attacker: { hostOfSelf: true },
		target: query("enemy", { self: false })
	}), attackableAsMinion()),
	"54035.encased-in-ice-constant-2": stateCheck(valueAtLeast(damageOn(self), 3), dealDamage(sum(damageOn(self), -3), host), discard(self)),
	"54036.slippery-conditions-forced-response": forcedResponse(on.entersPlay(query("ally")), exhaust(eventTarget)),
	"54037.when-revealed": whenRevealed(revealCard(find(query("minion", { name: BLIZZARD })), you), enemyActivates(named(BLIZZARD), {
		against: you,
		bind: "activated"
	}), ifThen(not(varAtLeast("activated.made")), surge())),
	"54037.boost": boost(ifThen(hasStatus(yourIdentity, "stunned"), takeDamage(1), stun(yourIdentity)))
});
// ../cards/src/wave9/winter/winter-soldier/support-upgrades-allies.ts
var ATTACK = trait("ATTACK");
var SPY = trait("SPY");
/**
* The note Cybernetic Arm writes on the play of the Attack event it paid for. An event that reads "If you exhausted
* Cybernetic Arm to pay for this event" is `ifThen(playNote(CYBERNETIC_ARM_NOTE), ...)`; the note lasts while that card
* resolves (`modifyCardEffect.note`, docs/phase7-wave6.md section 3.52).
*/
var CYBERNETIC_ARM_NOTE = "cyberneticArm";
/**
* Wave 9 scripting module `winter/winter-soldier/support-upgrades-allies` (docs/phase7-wave9.md section 8.4, 3.52).
* `card-groups.ts` maps this module to the ids below; keep the two in step.
*
* **54002.cybernetic-arm-resource**: "Resource: Exhaust Cybernetic Arm -> generate a [wild] resource for an Attack
* event. That event deals 1 additional damage." `generatesFor` an Attack event (FAQ "Finesse (#33)", RRG 1.8 p. 60:
* only while paying for such a card). The 1 damage is `modifyCardEffect` on the event paid for (slot `paidFor`), added
* to each instance of damage the event deals (RRG 1.8 "Event", p. 19; owner ruling Q53: not to damage that is itself
* "additional", and not to damage the player takes). It also writes the note `CYBERNETIC_ARM_NOTE` on the event's
* play, which is how Arm Block 54004, Metal Punch 54005 and Electrical Discharge 54006 read "If you exhausted Cybernetic
* Arm to pay for this event" (`playNote`). Overpaying is legal as for any generator (RRG p. 13), so the Arm may be used
* for an event it is not needed for; the damage and the note follow the Arm, not the need.
*
* **54003.black-widow-response**: "Response: After you play Black Widow from your hand, return an Attack event from
* your discard pile to your hand." Mandatory text in the response ("return", no "may"): the player picks the event; the
* response is optional to trigger (it is a response, not forced) but returns an event when it resolves. With no Attack
* event in the discard pile there is nothing to choose. `cardPlayed` does not record the zone the card was played from,
* and every ordinary play is from the hand; a play from elsewhere (an effect that plays an ally from the discard pile)
* would still be answered here (see the module's hand-off note).
*
* **54007.safe-house-30-action**: "Alter-Ego Action: Exhaust Safe House #30 -> search the encounter deck for a minion
* and put it into play engaged with you. (Shuffle.) Then, draw 1 card." The search is compulsory when a minion is in the
* deck (no "may", owner ruling), the deck alone (not the discard pile), the encounter deck of the active villain. The
* minion enters play engaged with the player (not revealed: no When Revealed, no surge, no boost). The deck is shuffled
* when the search completes. "Then" (RRG 1.8 p. 44): the card is drawn only if the search found a minion.
*
* **54008.silent-infiltration-response**: "Hero Response: After you attack and defeat an enemy, discard this card ->
* ready your hero and confuse an enemy." Your attack (basic, an attack event or an ability), only when it defeated its
* target (Lethal Protector's shape). The confused enemy is any enemy, chosen on resolution; the hero is readied first.
*
* **54009.winter-armor-constant**: "You get +3 hit points and gain steady." Your identity gets +3 hit points and gains
* steady (a second stunned and confused status card), in either form like Thor's Helmet 06010 and Unshakable 31024.
*
* **54010.winter-mask-constant / 54010.winter-mask-response**: "You gain the Spy trait." and "Hero Response: After you
* attack and defeat an enemy, exhaust Winter Mask -> draw 1 card."
*
* **54011.winter-rifle-interrupt**: "Restricted (data). Hero Interrupt: When Winter Soldier makes a basic attack,
* exhaust Winter Rifle -> Winter Soldier gets +2 ATK for this attack. This attack gains piercing and ranged." Basic
* attacks only (not an attack event or an ability), and only the hero.
*
* Cards (7):
* - 54002 Cybernetic Arm (upgrade)
* - 54003 Black Widow (ally)
* - 54007 Safe House #30 (support)
* - 54008 Silent Infiltration (upgrade)
* - 54009 Winter Armor (upgrade)
* - 54010 Winter Mask (upgrade)
* - 54011 Winter Rifle (upgrade)
*/
var WINTER_SOLDIER_SUPPORT_UPGRADES_ALLIES = defineAbilities({
	"54002.cybernetic-arm-resource": resource({ wild: 1 }, {
		cost: exhaustThis,
		generatesFor: query("event", { trait: ATTACK })
	}, modifyCardEffect(chosen("paidFor"), {
		damage: 1,
		note: {
			name: CYBERNETIC_ARM_NOTE,
			value: 1
		}
	})),
	"54003.black-widow-response": response(on.youPlayThisFromHand(), chooseCards("returned", zone("discard", you, { filter: query("event", { trait: ATTACK }) }), {
		min: 1,
		max: 1
	}), moveCards(cards(chosen("returned")), "hand")),
	"54007.safe-house-30-action": alterEgoAction({ cost: exhaustThis }, chooseCards("found", encounterCards(["deck"], query("minion")), {
		min: 1,
		max: 1
	}), shuffleEncounterDeck(), putIntoPlay(chosen("found")), andThen(draw(1))),
	"54008.silent-infiltration-response": heroResponse(after.attacks(YOUR_IDENTITY, { defeats: true }), { cost: discardThis }, ready(yourIdentity), anEnemy(), confuse(chosen("enemy"))),
	"54009.winter-armor-constant": constant(gets("hp", 3, YOUR_IDENTITY), gainsKeyword({ name: "steady" }, YOUR_IDENTITY)),
	"54010.winter-mask-constant": constant(gainsTrait(SPY, YOUR_IDENTITY)),
	"54010.winter-mask-response": heroResponse(after.attacks(YOUR_IDENTITY, { defeats: true }), { cost: exhaustThis }, draw(1)),
	"54011.winter-rifle-interrupt": heroInterrupt(on.attacks(YOUR_HERO, { basic: true }), { cost: exhaustThis }, modifyStat("atk", 2, yourIdentity, "endOfAttack"), modifyAttack({ keywords: ["piercing", "ranged"] }))
});
// ../cards/src/wave9/winter/winter-soldier/events.ts
/**
* Wave 9 scripting module `winter/winter-soldier/events` (docs/phase7-wave9.md section 8.4, 3.52). `card-groups.ts` maps
* this module to the ids below; keep the two in step.
*
* Cards (3):
* - 54004 Arm Block (event)
* - 54005 Metal Punch (event)
* - 54006 Electrical Discharge (event)
*
* **54006.electrical-discharge-action** (Hero Action, attack): deal 4 damage to an enemy; if the event was paid for using
* at least one [energy] resource (a paid wild counts as any type, `paidWith`; an overpaid resource was not paid), stun
* that enemy. The attack is the labeled attack (guard applies); the stun follows the damage and does nothing to an
* enemy the attack defeated.
*
* **54004.arm-block-constant** (Hero Interrupt, attack/defense; Arm Block carries both traits, so Cybernetic Arm may pay
* for it): when an enemy attacks, deal 3 damage to it; if you exhausted Cybernetic Arm to pay for this event
* (`playNote(CYBERNETIC_ARM_NOTE)`, written by the Arm on the event it pays for), prevent all damage from that attack.
* Shaped like Brazen Defense 32178 / Shadow and Steel 32021: the (defense) label makes the hero the defender, the
* (attack) label makes the 3 damage an attack (guard does not apply: the target is the attacking enemy). The prevention
* is `modifyAttack` on the enemy attack in progress, applied after the 3 damage as printed. Ruling January 17, 2026 -
* Ruling 2: against Black Widow the Grunt her interrupt reveals takes the 3 damage, and the prevention still refers to
* her initial attack. The ref is `-constant` (a parse artifact of the data); the trigger is the interrupt.
*
* **54005.metal-punch-action** (Hero Action, attack): deal 7 damage to an enemy; if the Arm paid for it, this attack
* gains overkill (`attack`'s `overkill` option, the keyword for this attack only).
*/
var WINTER_SOLDIER_EVENTS = defineAbilities({
	"54004.arm-block-constant": heroInterrupt(on.enemyAttacks(query("enemy")), { label: ["attack", "defense"] }, attack(3, eventSource), ifThen(playNote(CYBERNETIC_ARM_NOTE), modifyAttack({ preventAllDamage: true }))),
	"54005.metal-punch-action": heroAction({ label: "attack" }, anAttackableEnemy(), ifThen(playNote(CYBERNETIC_ARM_NOTE), attack(7, chosen("enemy"), { overkill: true }), attack(7, chosen("enemy")))),
	"54006.electrical-discharge-action": heroAction({ label: "attack" }, anAttackableEnemy(), attack(4, chosen("enemy")), ifThen(paidWith("energy"), stun(chosen("enemy"))))
});
// ../cards/src/wave9/winter/winter-soldier/identity.ts
/**
* Wave 9 scripting module `winter/winter-soldier/identity` (docs/phase7-wave9.md section 8.4).
*
* Cards (1):
* - 54001a Winter Soldier (hero_identity) / 54001b Bucky Barnes (alter ego)
*
* **54001a.lethal-protector** (hero face): "Response: After you attack and defeat an enemy, remove 2 threat from a
* scheme." An optional response to the identity's own attack, basic or an attack event (`attacks` with `defeats`, the
* shape Chase Them Down 28011 uses), and only when the attack defeated its target. The 2 threat is removed, not
* thwarted (the text does not say "thwart", so "after you thwart" does not answer it), from any scheme the player picks.
* An ally's attack does not trigger it ("you" is the identity, RRG 1.8 "You, Your", p. 49).
*
* **54001b.cybernetically-enhanced** (alter-ego face): "Action: Spend 1 resource of any type -> search your deck and
* discard pile for Cybernetic Arm and put it into play. (Shuffle.)" No limit. The resource is the cost (RRG 1.8
* "Cost", p. 13), so the action cannot be taken with no resource to spend. The search is compulsory when the card is
* there (no "may", owner ruling): Cybernetic Arm is unique (deck limit 1), so at most one card matches; it enters play
* as an upgrade on his identity (not a play, so its cost is not paid). The deck is shuffled afterwards either way
* (RRG 1.8 "Search", p. 39), also when nothing is found (the Arm already in play, or lost from the game).
*/
var WINTER_SOLDIER_IDENTITY = defineAbilities({
	"54001a.lethal-protector": response(after.attacks(YOUR_IDENTITY, { defeats: true }), ...removeThreatFromAScheme(2)),
	"54001b.cybernetically-enhanced": alterEgoAction({ cost: spend(1) }, chooseCards("found", zone(["deck", "discard"], you, { filter: query("upgrade", { name: "Cybernetic Arm" }) }), {
		min: 1,
		max: 1
	}), putIntoPlay(chosen("found")), shuffleDeck())
});
// ../cards/src/wave9/winter/winter-soldier/obligation-nemesis.ts
var HYDRA = trait("HYDRA");
var HYDRA_MINION = query("minion", { trait: HYDRA });
var CROSSBONES = query("minion", { name: "Crossbones" });
/**
* Wave 9 scripting module `winter/winter-soldier/obligation-nemesis` (docs/phase7-wave9.md section 8.4, 3.49, 3.52).
*
* Cards (5):
* - 54027 Red Room Programming (obligation)
* - 54028 Crossbones (minion)
* - 54029 Hydra Hit Squad (side_scheme)
* - 54030 High-Tech Armament (attachment)
* - 54031 Hydra Mercenary (minion)
*
* **Red Room Programming (54027)**: "Give to the Bucky Barnes player" is data and engine rule. The Core obligation
* shape (`core/obligations.ts`): the optional flip to alter-ego form, then either exhaust Bucky Barnes to remove the
* card from the game, or the discard-and-indirect-damage option, which ends "Discard this obligation". The highest
* printed cost card in the hand is bound by a superlative over the hand (the spec's `chooseCardCost` has no
* superlative, and this is an effect, not a cost): ties are the player's pick, X and resources count 0 (RRG "Cost"),
* and the indirect damage reads the discarded card's printed cost. An empty hand discards nothing and takes nothing,
* and the obligation is still discarded.
*
* **Crossbones (54028)**: Quickstrike is data. Forced Response: after an ally is defeated by an attack from Crossbones,
* 2 threat on the main scheme (`on.defeated(..., { byAttackFrom })`, the Regroup 19032 shape).
*
* **Hydra Hit Squad (54029)**: each Hydra minion (Crossbones and the Mercenaries included) gets +1 ATK and +2 hit
* points. When Defeated: the defeating player finds a Hydra minion in the encounter deck or discard pile and reveals
* it (it engages them), then the deck is shuffled.
*
* **High-Tech Armament (54030)**: "Attach to Crossbones. Otherwise, attach to the villain" and +1 ATK are data. The
* attached enemy activates against the player the card was revealed to after it enters play attached (a card revealed
* onto its printed host enters play, it is not attached by an ability). Hero Action: exhaust a character you control to
* discard it. With Fixer 53038 in play it would be attached to Fixer instead (section 3.49, engine task 35, not built).
*
* **Hydra Mercenary (54031)**: Guard is data; no ability ids.
*/
var WINTER_SOLDIER_OBLIGATION_NEMESIS = defineAbilities({
	"54027.obligation": obligation("Bucky Barnes", {
		label: "Discard the highest printed cost card from your hand and take indirect damage equal to its cost",
		effects: [
			selectCards("hand", zone("hand", you)),
			bindTargets("highest", superlative("highest", chosen("hand"), printedCostOf(chosen("candidate")))),
			chooseCards("pick", cards(chosen("highest")), {
				min: 1,
				max: 1
			}),
			discard(chosen("pick")),
			dealIndirectDamage(you, printedCostOf(chosen("pick")))
		]
	}),
	"54028.crossbones-forced-response": forcedResponse(on.defeated(query("ally"), { byAttackFrom: CROSSBONES }), placeThreat(2, theMainScheme)),
	"54029.hydra-hit-squad-constant": constant(gets("atk", 1, HYDRA_MINION), gets("hp", 2, HYDRA_MINION)),
	"54029.when-defeated": whenDefeated(chooseCards("found", encounterCards(["deck", "discard"], HYDRA_MINION), {
		min: 1,
		max: 1,
		chooser: defeatingPlayer
	}), revealCard(chosen("found"), defeatingPlayer), shuffleEncounterDeck()),
	"54030.high-tech-armament-forced-response": forcedResponse(after.entersPlay("self"), enemyActivates(each(query("enemy", { hostOfSelf: true })), { against: you })),
	"54030.high-tech-armament-action": heroAction({ cost: exhaustCardsCost(query("character")) }, discard(self))
});
// ../cards/src/wave9/index.ts
/** Wave 9's products as built-in packs (`../builtin-packs/define.ts`), in the order their scripts merge. */
var WAVE9_BUILTIN_PACKS = [
	AOS_BUILTIN_PACK,
	BP_BUILTIN_PACK,
	SILK_BUILTIN_PACK,
	FALCON_BUILTIN_PACK,
	defineBuiltinPack({
		manifest: {
			id: "winter",
			kind: "hero",
			name: WINTER_PACK.name,
			product: WINTER_PACK
		},
		cards: WINTER_CARDS,
		encounterSets: WINTER_ENCOUNTER_SETS,
		scenarios: WINTER_SCENARIOS,
		decks: WINTER_STARTER_DECKS,
		abilities: mergeRegistries(WINTER_ASPECT_BASIC, WHITEOUT, WINTER_SOLDIER_EVENTS, WINTER_SOLDIER_IDENTITY, WINTER_SOLDIER_OBLIGATION_NEMESIS, WINTER_SOLDIER_SUPPORT_UPGRADES_ALLIES)
	}),
	TT_BUILTIN_PACK
];
/**
* Every scripted ability in the wave 9 pool: every earlier wave's script, then each wave 9 pack's scripts
* (`WAVE9_BUILTIN_PACKS`). The `silk` pack's Quick Quip (`SILK_QUICK_QUIP`) already merged in wave 5, so it is taken
* out of that pack here, the way a wave's reprint aliases are (`ownScriptsOf`).
*/
var WAVE9_ABILITIES = mergeRegistries(WAVE8_ABILITIES, ...WAVE9_BUILTIN_PACKS.map((pack) => pack === SILK_BUILTIN_PACK ? ownScriptsOf(pack, SILK_QUICK_QUIP) : pack.abilities));
// ../cards/src/wave10/cw/tigra/identity.ts
var HUNTED$1 = query("upgrade", { name: "Hunted" });
var ENGAGED_MINIONS$1 = query("minion", { engagedWith: "you" });
/**
* Wave 10 scripting module `cw/tigra/identity` (docs/phase7-wave10.md section 8.4, docs/phase7-wave10-box-heroes.md
* B3.7, B3.8, B7.1).
*
* Cards (1):
* - 56001a Tigra (hero_identity)
*
* The card's other face is 56001b Greer Nelson (alter ego).
*
* **56001a.tigra-constant** (hero face): "Each minion with a copy of Hunted attached loses guard." A copy is defined by
* title (RRG 1.8 "Copy", p. 13), so a Hunted another player controls counts; the minion loses every instance of guard,
* printed or granted (RRG "'Loses'", p. 27). Hero face only: in alter-ego form the minion has guard again.
*
* **56001a.on-the-hunt** (hero face): "Response: After the player phase begins, draw 1 card for each minion engaged
* with you (to a maximum of 3)." The maximum belongs to this one draw (ruling March 30, 2026 - Ruling 1). With no minion
* engaged the response would change nothing, so it is not offered. In a multiplayer game it answers the one start of
* the player phase, whoever the first player is.
*
* **56001b.undercover-work** (alter-ego face): "Action: Search your deck and discard pile for a copy of Hunted and add
* it to your hand. (Limit once per round.)" The limit belongs to the card and survives flipping. The search is
* compulsory when a copy is there (no "may"); the deck is shuffled afterwards, also when nothing is found (RRG 1.8
* "Search", p. 39).
*/
var TIGRA_IDENTITY = defineAbilities({
	"56001a.tigra-constant": constant(losesKeyword({ name: "guard" }, query("minion", hasAttachment(HUNTED$1)))),
	"56001a.on-the-hunt": response(on.phaseBeginning("player"), { while: exists(ENGAGED_MINIONS$1) }, draw(min(countOf(ENGAGED_MINIONS$1), 3))),
	"56001b.undercover-work": alterEgoAction({ limit: oncePerRound }, chooseCards("found", zone(["deck", "discard"], you, { filter: HUNTED$1 }), {
		min: 1,
		max: 1
	}), moveCards(cards(chosen("found")), "hand"), shuffleDeck())
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. None. */
var TIGRA_IDENTITY_SKIPPED = {};
// ../cards/src/wave10/cw/tigra/events.ts
/**
* Wave 10 scripting module `cw/tigra/events` (docs/phase7-wave10.md section 8.4, docs/phase7-wave10-box-heroes.md B8.4).
*
* Cards (2):
* - 56008 Tooth and Claw (event)
* - 56009 Feline Senses (event)
*
* **56008.tooth-and-claw-constant**: "Reduce the cost to play this event by 1 for each minion engaged with you." Active
* from the hand; the cost never goes below 0.
*
* **56008.tooth-and-claw-action**: "Hero Action (attack): Deal 4 damage to an enemy. Deal 4 damage to an enemy." The
* labeled ability is one attack (RRG 1.8 "Attack (Player Ability Type)", p. 10); its two sentences are independent
* instances of 4 damage, each choosing its enemy as it resolves, so both may name one enemy (owner's answer 2026-10-11,
* question 16 = A; provisional). The second choice is made after the first damage, so an enemy the first instance
* defeated, or a guard it removed, is already reflected.
*
* **56009.feline-senses-action**: "Hero Action (thwart): Remove 3 threat from a scheme. If this removes the last threat
* from that scheme, stun a minion." The last threat is read after the thwart (Creole Charmer's shape), and only when the
* scheme had threat to remove: a confused hero, or a crisis icon, removes nothing, so nothing is stunned. The minion
* may be any minion in play.
*/
var TIGRA_EVENTS = defineAbilities({
	"56008.tooth-and-claw-constant": constant(costModifier({
		delta: scaled(countOf(query("minion", { engagedWith: "you" })), { times: -1 }),
		appliesTo: query("event", { self: true }),
		activeIn: "hand"
	})),
	"56008.tooth-and-claw-action": heroAction({ label: "attack" }, attackAnEnemy(4, { slot: "first" }), anAttackableEnemy("second"), dealDamage(4, chosen("second"))),
	"56009.feline-senses-action": heroAction({ label: "thwart" }, aScheme("scheme"), ifThen(valueAtLeast(threatOn(chosen("scheme")), 1), [thwart(3, chosen("scheme")), ifThen(valueEquals(threatOn(chosen("scheme")), 0), [chooseTarget("minion", query("minion")), stun(chosen("minion"))])]))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. None. */
var TIGRA_EVENTS_SKIPPED = {};
// ../cards/src/wave10/cw/tigra/support-upgrades-allies.ts
/** The minions engaged with you: Precinct HQ, Cat's Head Amulet. */
var ENGAGED_MINIONS = () => countOf(query("minion", { engagedWith: "you" }));
/**
* Wave 10 scripting module `cw/tigra/support-upgrades-allies` (docs/phase7-wave10.md section 8.4, docs/phase7-wave10-box-heroes.md B8.4).
*
* Cards (6):
* - 56002 Moon Knight (ally)
* - 56003 Precinct HQ (support)
* - 56004 Cat's Head Amulet (upgrade)
* - 56005 Sharp Claws (upgrade)
* - 56006 Cat-Like Reflexes (upgrade)
* - 56007 Hunted (upgrade)
*
* **56002.moon-knight-forced-response**: "Forced Response: After Moon Knight enters play, search the encounter deck and
* discard pile for a minion and put it into play engaged with you. Stun and confuse that minion." Forced, so with a
* minion to find one is taken; the search ends with a shuffle of the encounter deck whether or not one was found (RRG 1.8
* "Search", p. 39), the shape of Core's Masters of Mayhem 01133. Question 18 = A (owner, 2026-10-11, provisional): the
* minion engages, and a quickstrike minion attacks you first if you are in hero form (February 28, 2026 rulings 1 and
* 4), and is then stunned and confused.
*
* **56003.precinct-hq-action**: "Alter-Ego Action: Exhaust Precinct HQ -> remove 1 threat from a scheme. Remove 1
* additional threat for each minion engaged with you." One removal of 1 + N threat from one scheme; not a thwart.
*
* **56004.cats-head-amulet-resource**: "Resource: Exhaust Cat's Head Amulet -> generate a [physical] resource for each
* minion engaged with you (to a maximum of [physical][physical][physical])." At no engaged minion it generates nothing
* and may still be used (RRG 1.8 "Resource Ability", p. 37).
*
* **56005.sharp-claws-interrupt**: "Interrupt: When you make a basic attack, exhaust Sharp Claws -> Tigra gets +1 ATK
* for this attack. Choose: this attack gains overkill / piercing." The choice is made as the interrupt resolves.
*
* **56006.cat-like-reflexes-interrupt**: "Hero Interrupt: When you would take any amount of damage, discard Cat-Like
* Reflexes -> prevent 3 of that damage. You may confuse a minion engaged with you." The confusion is optional and is
* not tied to the damage being prevented.
*
* **56007.hunted-constant**: "[star] As an additional cost to play this upgrade, search the encounter deck and discard
* pile for a minion and put it into play engaged with you. Attach Hunted to that minion and stun it." (box-heroes
* B3.1.) The search is a cost paid with the play (RRG 1.8 "Cost", p. 14): the player picks the minion, the encounter
* deck is shuffled, and the minion enters play engaged with them, not revealed. Question 17 = A (owner, 2026-10-11,
* provisional): with no minion in the encounter deck or its discard pile Hunted cannot be played and is not offered.
* Question 18 = A (the same day, provisional): a quickstrike minion attacks first if the player is in hero form
* (February 28, 2026 rulings 1 and 4), then Hunted enters play attached to it and it is stunned. A minion that left
* play in between leaves Hunted with no host: it is discarded (RRG 1.8 "Attach To", p. 8).
*
* **56007.hunted-interrupt**: "Interrupt: When attached minion is defeated, ready Tigra." Only while the identity
* shows its Tigra face (wave 9 section 4.1 Q44: a seat in alter-ego form does not show its hero title).
*/
var TIGRA_SUPPORT_UPGRADES_ALLIES = defineAbilities({
	"56002.moon-knight-forced-response": forcedResponse(after.entersPlay("self"), chooseCards("minion", encounterCards(["deck", "discard"], query("minion")), {
		min: 1,
		max: 1
	}), putIntoPlay(chosen("minion"), you), stun(chosen("minion")), confuse(chosen("minion")), shuffleEncounterDeck()),
	"56003.precinct-hq-action": alterEgoAction({ cost: exhaustThis }, aScheme("scheme"), removeThreat(scaled(ENGAGED_MINIONS(), { plus: 1 }), chosen("scheme"))),
	"56004.cats-head-amulet-resource": resource(generatesAmount("physical", ENGAGED_MINIONS(), 3), { cost: exhaustThis }),
	"56005.sharp-claws-interrupt": interrupt(when.attacks(YOUR_IDENTITY, { basic: true }), { cost: exhaustThis }, modifyStat("atk", 1, yourIdentity, "endOfAttack"), chooseOne(option("This attack gains overkill", modifyAttack({ keywords: ["overkill"] })), option("This attack gains piercing", modifyAttack({ keywords: ["piercing"] })))),
	"56006.cat-like-reflexes-interrupt": heroInterrupt(on.damage(YOUR_IDENTITY), { cost: discardThis }, preventDamage(3), chooseTarget("minion", query("minion", { engagedWith: "you" }), { optional: true }), confuse(chosen("minion"))),
	"56007.hunted-constant": additionalCostToPlay(searchEncounterIntoPlayCost(query("minion"), "hunted"), { attachTo: "hunted" }, stun(chosen("hunted"))),
	"56007.hunted-interrupt": interrupt(on.attachedCardDefeated(), { while: isHero() }, ready(yourIdentity))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. */
var TIGRA_SUPPORT_UPGRADES_ALLIES_SKIPPED = {};
// ../cards/src/wave10/cw/tigra/obligation-nemesis.ts
var CRIMINAL = trait("CRIMINAL");
var UNDERWORLD = "Criminal Underworld";
var UNDERWORLD_IN_PLAY = query("sideScheme", { name: UNDERWORLD });
var THE_HOOD_IN_PLAY = query("minion", { name: "The Hood" });
var ENGAGED_WITH_YOU = each(query("minion", { engagedWith: "you" }));
/**
* Wave 10 scripting module `cw/tigra/obligation-nemesis` (docs/phase7-wave10.md section 8.4,
* docs/phase7-wave10-box-heroes.md B3.14, B3.15).
*
* Cards (6):
* - 56023 In Too Deep (obligation)
* - 56024 The Hood (minion)
* - 56025 Criminal Underworld (side_scheme)
* - 56026 The Hood's Mantle (attachment)
* - 56027 Madame Masque (minion)
* - 56028 Jigsaw (minion)
*
* **56023.obligation**: the Core obligation frame (`core/obligations.ts`): the flip is optional, then the player
* chooses between exhausting Greer Nelson to remove the card and the second option, whose discard comes last. "Each
* minion engaged with you activates against you" is one `enemyActivates`; the player orders the activations (RRG 1.8
* "Activation", p. 6). A minion whose attack a stunned card replaced, or whose scheme a confused card replaced, did not
* activate (RRG "Stun", p. 41), so `activated.made` counts only real activations and the card gains surge when it is 0.
*
* **56024.the-hood-forced-response**, **56028.jigsaw-forced-response**: the threat goes on Criminal Underworld when it
* is in play; with it out of play there is nothing to place on. Jigsaw's needs the attack to have damaged a character.
*
* **56025.criminal-underworld-constant**: every Criminal minion, whatever its set, cannot take damage; an attack on
* one is still an attack.
*
* **56026**: "Attach to The Hood. Otherwise, attach to the villain" is data (`attachesTo`); the boost attaches the card
* the same way. The Hero Response is Citizen V's Sword's shape (`aos` 50132): the attacker is the responding player's
* own identity, here a basic attack, and one energy and one physical resource are spent.
*
* **56027**: "Otherwise" is read as "Criminal Underworld is not in play" (B3.14): the When Revealed places the threat or
* finds the side scheme (set aside, deck or discard) and reveals it; the boost places it or adds two boost icons to
* the card for this count. The data carries the corrected text ("Underworld").
*/
var TIGRA_OBLIGATION_NEMESIS = defineAbilities({
	"56023.obligation": obligation("Greer Nelson", {
		label: "Each minion engaged with you activates against you. If no minions activate this way, In Too Deep gains surge",
		effects: [enemyActivates(ENGAGED_WITH_YOU, {
			against: you,
			bind: "activated"
		}), ifThen(not(varAtLeast("activated.made")), surge())]
	}),
	"56024.the-hood-forced-response": forcedResponse(after.enemyAttacks("self"), ifThen(exists(UNDERWORLD_IN_PLAY), placeThreat(1, named(UNDERWORLD)))),
	"56025.criminal-underworld-constant": constant(rule({
		kind: "cannotTakeDamage",
		target: query("minion", { trait: CRIMINAL })
	})),
	"56026.the-hoods-mantle-response": heroResponse(after.attacks(query("identity"), {
		byYou: true,
		basic: true,
		target: { hostOfSelf: true }
	}), { cost: spend({
		energy: 1,
		physical: 1
	}) }, discard(self)),
	"56026.boost": boost(ifThen(exists(THE_HOOD_IN_PLAY), attachCard(self, named("The Hood")), attachCard(self, theVillain))),
	"56027.when-revealed": whenRevealed(ifThen(exists(UNDERWORLD_IN_PLAY), placeThreat(2, named(UNDERWORLD)), revealCard(find(query("sideScheme", { name: UNDERWORLD })), you))),
	"56027.boost": boost(ifThen(exists(UNDERWORLD_IN_PLAY), placeThreat(2, named(UNDERWORLD)), adjustBoostCount(2))),
	"56028.jigsaw-forced-response": forcedResponse(after.enemyAttacks("self", { damages: true }), ifThen(exists(UNDERWORLD_IN_PLAY), placeThreat(2, named(UNDERWORLD))))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. None. */
var TIGRA_OBLIGATION_NEMESIS_SKIPPED = {};
// ../cards/src/wave10/cw/hulkling/identity.ts
var SHAPESHIFT$1 = trait("Shapeshift");
var YOUR_SHAPES$1 = query("upgrade", {
	trait: SHAPESHIFT$1,
	controller: "you"
});
/**
* Wave 10 scripting module `cw/hulkling/identity` (docs/phase7-wave10.md section 8.4, docs/phase7-wave10-box-heroes.md
* B3.4, B3.9, B7.2).
*
* Cards (1):
* - 56029a Hulkling (hero_identity)
*
* The card's other face is 56029b Teddy Altman (alter ego).
*
* **56029a.chosen-shape** (hero face): "Forced Response: After a Shapeshift upgrade enters play under your control,
* discard each other Shapeshift upgrade you control and ready Hulkling." Forced, so the upgrade that entered is never
* discarded and the ready happens even when there was no other shape to discard. A shape that enters under another
* player's control is not heard. Only the hero face has the ability, so a shape entering in alter-ego form discards
* nothing (it cannot enter at all: see Teddy Altman's constant).
*
* **56029b.teddy-altman-constant** (alter-ego face): "You cannot have more than 1 Shapeshift upgrade in play." Written as
* a per-player `cannotEnterPlay` that applies while a Shapeshift upgrade is already under the player's control: a second
* shape cannot be played or put into play, and nothing is discarded to make room. Ruling January 11, 2026 - Ruling 1:
* "Teddy Altman's constant ability prevents playing another Shapeshift upgrade while already having one in play (cannot
* play a second and discard down)." The rule binds only the player whose identity it is.
*
* **56029b.shape-changer** (alter-ego face): "Action: Search your deck and discard pile for a Shapeshift upgrade and
* add it to your hand. (Limit once per round.)" The limit belongs to the card. The search is compulsory when a shape is
* there (no "may"); the deck is shuffled afterwards, also when nothing is found (RRG 1.8 "Search", p. 39).
*/
var HULKLING_IDENTITY = defineAbilities({
	"56029a.chosen-shape": forcedResponse(after.entersPlay(YOUR_SHAPES$1), discard(each(query("upgrade", {
		trait: SHAPESHIFT$1,
		controller: "you",
		excluding: eventTarget
	}))), ready(yourIdentity)),
	"56029b.teddy-altman-constant": constant(rule(cannotEnterPlay(query("upgrade", { trait: SHAPESHIFT$1 }), {
		while: exists(YOUR_SHAPES$1),
		player: you
	}))),
	"56029b.shape-changer": alterEgoAction({ limit: oncePerRound }, chooseCards("found", zone(["deck", "discard"], you, { filter: query("upgrade", { trait: SHAPESHIFT$1 }) }), {
		min: 1,
		max: 1
	}), moveCards(cards(chosen("found")), "hand"), shuffleDeck())
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. None. */
var HULKLING_IDENTITY_SKIPPED = {};
// ../cards/src/wave10/cw/hulkling/events.ts
var SHAPESHIFT = trait("Shapeshift");
/**
* Wave 10 scripting module `cw/hulkling/events` (docs/phase7-wave10.md section 8.4, docs/phase7-wave10-box-heroes.md B8.4).
*
* Cards (4):
* - 56037 Shapeshifter Strike (event)
* - 56038 Armored Defense (event)
* - 56039 Impersonation (event)
* - 56040 Shapeshifter (event)
*
* **56037.shapeshifter-strike-action**: "Hero Action (attack): Deal 5 damage to an enemy. Ready your Shapeshift
* upgrade." The ready is part of the event's own effect, so it comes before the event is played, and the shape's
* "after you play an event" response is heard afterwards with the shape ready (one shape can answer twice in a turn).
* With no Shapeshift upgrade in play the ready does nothing.
*
* **56038.armored-defense-interrupt**: "Hero Interrupt (defense): When an enemy attacks, deal damage to it equal to
* your DEF. After this attack, give Hulkling a tough status card." The tough card is a delayed effect held for the end
* of the attack, and it is given even when the damage defeats the attacking minion and ends its attack early (ruling
* January 11, 2026 - Ruling 1, answer 3; RRG 1.8 "Activation", p. 6). B3.11 says the label's defender takes DEF off
* the attack; the RRG (pp. 15-16) says the label alone does not, only the basic defense at Declare Defender does, and
* the engine follows the RRG.
*
* **56039.impersonation-action**: "Hero Action (thwart): Remove 4 threat from a scheme. If this removes the last
* threat from that scheme, you may change to alter-ego form." The last threat is read after the thwart, and only when
* the scheme had threat to remove. The change is a card effect, not the player's own once-a-round change (RRG 1.8
* "Form, Change Form", p. 21).
*
* **56040.shapeshifter-action**: "Hero Action: Search your deck and discard pile for a Shapeshift upgrade and add it to
* your hand. (Shuffle.)" The deck is shuffled whether or not an upgrade was found (RRG 1.8 "Search", p. 39).
*/
var HULKLING_EVENTS = defineAbilities({
	"56037.shapeshifter-strike-action": heroAction({ label: "attack" }, attackAnEnemy(5), ready(each(query("upgrade", {
		controller: "you",
		trait: SHAPESHIFT
	})))),
	"56038.armored-defense-interrupt": heroInterrupt(when.enemyAttacks(query("enemy")), { label: "defense" }, dealDamage(statOf(yourIdentity, "def"), eventSource), atEndOfAttack(giveTough(yourIdentity))),
	"56039.impersonation-action": heroAction({ label: "thwart" }, aScheme("scheme"), ifThen(valueAtLeast(threatOn(chosen("scheme")), 1), [thwart(4, chosen("scheme")), ifThen(valueEquals(threatOn(chosen("scheme")), 0), [chooseOne(option("Change to alter-ego form", changeForm(you, "alterEgo")), option("Do not"))])])),
	"56040.shapeshifter-action": heroAction(chooseCards("found", zone(["deck", "discard"], you, { filter: query("upgrade", { trait: SHAPESHIFT }) }), {
		min: 1,
		max: 1
	}), moveCards(cards(chosen("found")), "hand"), shuffleDeck())
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. None. */
var HULKLING_EVENTS_SKIPPED = {};
// ../cards/src/wave10/cw/hulkling/support-upgrades-allies.ts
/** "After you play an event" for a Shapeshift upgrade's Hero Response: an event of any kind, played at any time. */
var AFTER_YOU_PLAY_AN_EVENT = after.youPlayedCard(query("event"));
var SHAPE_RESPONSE = { cost: exhaustThis };
/**
* Wave 10 scripting module `cw/hulkling/support-upgrades-allies` (docs/phase7-wave10.md section 8.4, docs/phase7-wave10-box-heroes.md B8.4).
*
* Cards (7):
* - 56030 Wiccan (ally)
* - 56031 Altman Residence (support)
* - 56032 Winged Shape (upgrade)
* - 56033 Hulk Shape (upgrade)
* - 56034 Armored Shape (upgrade)
* - 56035 Imitation Shape (upgrade)
* - 56036 Alien Physiology (upgrade)
*
* **56030.wiccan-response**: "After you play Wiccan from your hand, search your deck and discard pile for an
* identity-specific event and add it to your hand. (Shuffle.)" `youPlayThis` hears the play from hand only, not a
* put into play. The deck is shuffled whether or not an event was found (RRG 1.8 "Search", p. 39).
*
* **56031.altman-residence-action**: heals Teddy Altman (the alter-ego, as it is an Alter-Ego Action) and shuffles one
* card of Hulkling's set from the discard pile into the deck; the heal does not wait on there being a card.
*
* **56032 to 56035, the constants**: "Hulkling gets +N ..." names the hero face, so the bonus applies in hero form only
* (`YOUR_HERO`). The Shapeshift upgrades' discarding of one another is Hulkling's Chosen Shape (56029a), not these
* cards'. **56032 to 56035, the responses**: "Hero Response: After you play an event, exhaust this" is heard for an
* event of any classification, once it has resolved (`cardPlayed`).
*
* **56035.imitation-shape-forced-interrupt**: "When an enemy would attack you, it schemes instead." A forced
* replacement that stays in play. Status cards come first (RRG 1.8 "Status Cards", p. 41), so a stunned enemy
* discards its stunned card and does not scheme.
*
* **56036.alien-physiology-resource**: "Resource: Exhaust Alien Physiology -> generate a [wild] resource ([wild]
* [wild] resources instead if paying for a Hulkling card)." The amount reads the card the payment is for
* (`payingFor`): a card of Hulkling's identity-specific set being played, or one whose ability's cost is being paid
* (FAQ "Finesse (#33)", RRG 1.8 p. 60). For any other card, and for a payment for no card, it is 1.
*/
var HULKLING_SUPPORT_UPGRADES_ALLIES = defineAbilities({
	"56030.wiccan-response": response(after.youPlayThisFromHand(), chooseCards("found", zone(["deck", "discard"], you, { filter: query("event", ofClassification("identitySpecific")) }), {
		min: 1,
		max: 1
	}), moveCards(cards(chosen("found")), "hand"), shuffleDeck()),
	"56031.altman-residence-action": alterEgoAction({ cost: exhaustThis }, heal(2, yourIdentity), chooseCards("shuffled", zone("discard", you, { filter: ofIdentitySetTitled("Hulkling") }), {
		min: 1,
		max: 1
	}), moveCards(cards(chosen("shuffled")), "deckShuffle")),
	"56032.winged-shape-constant": constant(gets("thw", 1, YOUR_HERO), gets("atk", 1, YOUR_HERO), gets("def", 1, YOUR_HERO), gainsTrait(TRAIT.AERIAL, YOUR_HERO)),
	"56032.winged-shape-response": heroResponse(AFTER_YOU_PLAY_AN_EVENT, SHAPE_RESPONSE, ...removeThreatFromAScheme(2)),
	"56033.hulk-shape-constant": constant(gets("atk", 2, YOUR_HERO), gets("def", 1, YOUR_HERO)),
	"56033.hulk-shape-response": heroResponse(AFTER_YOU_PLAY_AN_EVENT, SHAPE_RESPONSE, ...damageAnEnemy(2)),
	"56034.armored-shape-constant": constant(gets("atk", 1, YOUR_HERO), gets("def", 2, YOUR_HERO), gainsKeyword({
		name: "retaliate",
		value: 1
	}, YOUR_HERO)),
	"56034.armored-shape-response": heroResponse(AFTER_YOU_PLAY_AN_EVENT, SHAPE_RESPONSE, heal(2, yourIdentity)),
	"56035.imitation-shape-constant": constant(gets("thw", 2, YOUR_HERO)),
	"56035.imitation-shape-forced-interrupt": forcedInterrupt(on.enemyAttacks(query("enemy"), { againstYou: true }), { would: true }, instead(enemyScheme(eventSource))),
	"56035.imitation-shape-response": heroResponse(AFTER_YOU_PLAY_AN_EVENT, SHAPE_RESPONSE, draw(1)),
	"56036.alien-physiology-resource": resource(generatesAmount("wild", ifElse(payingFor(ofIdentitySetTitled("Hulkling")), 2, 1)), { cost: exhaustThis })
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. */
var HULKLING_SUPPORT_UPGRADES_ALLIES_SKIPPED = {};
// ../cards/src/wave10/cw/hulkling/obligation-nemesis.ts
var SUPER_SKRULL = "Super Skrull";
var SUPER_SKRULL_CARD = query("minion", { name: SUPER_SKRULL });
var YOUR_UPGRADES = query("upgrade", { controller: "you" });
var YOUR_SHAPES = query("upgrade", {
	trait: trait("Shapeshift"),
	controller: "you"
});
var milled = (type) => varAtLeast(`skrull.${type}`);
/**
* Wave 10 scripting module `cw/hulkling/obligation-nemesis` (docs/phase7-wave10.md section 8.4,
* docs/phase7-wave10-box-heroes.md B3.3, B3.12, B3.13, B3.15).
*
* Cards (5):
* - 56054 Complicated Lineage (obligation)
* - 56055 Super Skrull (minion)
* - 56056 Skrull Business (side_scheme)
* - 56057 Fantastic Powers (attachment)
* - 56058 You're Coming With Me! (treachery)
*
* **56054.obligation**: the Core obligation frame (`core/obligations.ts`): the flip is optional, then the player
* chooses between exhausting Teddy Altman to remove the card and the second option, whose discard of every Shapeshift
* upgrade the player controls comes before the card's own. Discarding the shapes does not ready Hulkling (Chosen Shape
* hears a shape entering, not leaving).
*
* **56055.super-skrull-forced-interrupt**: "When Super Skrull attacks you, discard the top card of your deck. If that
* card's printed resource has: ...". The four lines are one ability. A card with two different icons gives both
* results (RRG 1.8 FAQ "Hulk", p. 61: the printed resources are checked simultaneously), and wild is its own line, not
* "all of the above". The results read different things (this attack's ATK, the hand, Super Skrull's status cards, the
* upgrades), so the order the player may choose cannot change the outcome and no choice of order is asked. With
* Skrull Business in play the discarded card is still counted (owner's answer to box-heroes question 14 = A,
* provisional; the mark is on Skrull Business's ability).
*
* **56056.skrull-business-forced-response**: every discard from the top of any player's deck is answered once, the cards
* going facedown under this scheme. `stillCountedByDiscarder` keeps the discarding ability's own count (question 14 = A).
*
* **56057**: the constant is the printed "+3 hit points and retaliate 1"; the +1 ATK and +1 SCH are the card's own
* stat modifiers (data). The When Revealed finds Super Skrull in the encounter deck, its discard pile, the set-aside
* nemesis set or in play. One already in play is not put into play again: he engages the revealing player and keeps
* everything on him (owner's answer to question 15 = B, provisional, by analogy with RRG 1.8 "Find", p. 19: a minion
* already in play that is found and revealed is engaged by that player; "Engage", p. 18). Otherwise he enters play
* engaged with the player, and the encounter deck is shuffled when he came out of it (RRG "Search", p. 39). With
* Super Skrull nowhere to be found nothing is attached, and the attachment is discarded (RRG "Attach To", p. 8).
* Which decks are looked through is the engine's `findCard` (RRG "Find", p. 19: "should not unnecessarily search game
* areas if they know where the card ... can be found"): in play, set aside or in the discard pile he is known to be
* there and no deck is searched or shuffled; otherwise the encounter deck is looked through and shuffled (RRG "Search",
* p. 39: "if any portion of a deck is searched ... shuffle that entire deck"), whether or not he was in it, e.g. when he
* has been removed from the game. That is the RRG's "Search" rule applied to "Find", not a ruling on this card.
*
* **56058**: "Discard the top 3 cards of your deck", then 1 threat on the main scheme (alter ego) or 1 damage (hero) for
* each different resource icon on the discarded cards. Wild counts as its own icon. With Skrull Business in play the
* three are still counted (question 14 = A).
*/
var HULKLING_OBLIGATION_NEMESIS = defineAbilities({
	"56054.obligation": obligation("Teddy Altman", {
		label: "Discard each Shapeshift upgrade you control",
		effects: [discard(each(YOUR_SHAPES))]
	}),
	"56055.super-skrull-forced-interrupt": forcedInterrupt(on.enemyAttacks("self", { againstYou: true }), moveCards(topOfDeck(1), "discard", "skrull"), ifThen(milled("energy"), modifyAttack({ atkBonus: 2 })), ifThen(milled("mental"), discardFromHand(1)), ifThen(milled("physical"), giveTough(self)), ifThen(allOf(milled("wild"), exists(YOUR_UPGRADES)), [chooseTarget("upgrade", YOUR_UPGRADES, { chooser: firstPlayer }), discard(chosen("upgrade"))])),
	"56056.skrull-business-forced-response": stillCountedByDiscarder(forcedResponse(on.aPlayerDiscardsFromTheirDeck(), tuckCards(cards(eventTargetsTogether), self, true))),
	"56057.fantastic-powers-constant": constant(gets("hp", 3, { hostOfSelf: true }), gainsKeywordX("retaliate", 1, { hostOfSelf: true })),
	"56057.when-revealed": whenRevealed(ifThen(inPlay(SUPER_SKRULL), engage(named(SUPER_SKRULL), you), findCard(SUPER_SKRULL_CARD, "play")), attachCard(self, named(SUPER_SKRULL)), ifThen(isHero(), enemyAttack(named(SUPER_SKRULL), { against: you }))),
	"56058.when-revealed-alter-ego": whenRevealedAlterEgo(moveCards(topOfDeck(3), "discard", "discarded"), placeThreat(resourceTypesOf(chosen("discarded")), theMainScheme)),
	"56058.when-revealed-hero": whenRevealedHero(moveCards(topOfDeck(3), "discard", "discarded"), takeDamage(resourceTypesOf(chosen("discarded"))))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. None. */
var HULKLING_OBLIGATION_NEMESIS_SKIPPED = {};
// ../cards/src/wave10/cw/aspect-basic/aggression.ts
var ELITE$2 = trait("Elite");
/**
* Wave 10 scripting module `cw/aspect-basic/aggression` (docs/phase7-wave10.md section 8.4, docs/phase7-wave10-box-heroes.md B8.4).
*
* Cards (9):
* - 56010 Two-Gun Kid (ally)
* - 56011 Spider-Girl (ally)
* - 56012 Air Cover (support)
* - 56013 Aggressive Conditioning (upgrade)
* - 56014 Suppressing Fire (upgrade)
* - 56015 "Bring It!" (event)
* - 56016 Coup de Grace (event)
* - 56017 Savage Strike (event)
* - 56018 Audacity (resource)
*
* **Reprints, aliased** (same printed text as the source card, checked in the tests): Spider-Girl 56011 (`trors`
* 04040), Suppressing Fire 56014 (`iceman` 46014), "Bring It!" 56015 (`drax` 19030), Audacity 56018 (`mts` 21046).
*
* **56010.two-gun-kid-interrupt**: an interrupt to his own basic attack (`when.attacks("self", { basic: true })`).
* The second enemy is a pick among the enemies he can attack right now (guard applies, as to Wasp: RRG FAQ "Wasp") other
* than the one already attacked; the attack is then resolved against it as well (`resolveAttackAgainst`), so each
* enemy's retaliate answers, and the consequential damage is taken once, for the one attack.
*
* **56012.air-cover-response**: after any minion enters play; the search takes the upgrade's own "attach to" text and
* "Max 1 per minion" against that minion (`canAttachTo(eventTarget)`), and the card is not optional: the text has no "may", so a search that finds a matching card adds one of them (RRG "Search", p. 39; with several the player chooses, with none nothing is added), and the deck is shuffled either way.
*
* **56013.aggressive-conditioning-constant**: "You get +3 hit points" (the identity) and "your hero gets +1 ATK", for
* whichever player controls it (data: play under any player's control, max 1 per player).
*
* **56016.coup-de-grace-action**: "Hero Action (attack): Defeat a non-Elite minion with an upgrade attached. Ignore any
* 'When Defeated' abilities on that minion." (docs/phase7-wave10-box-heroes.md B3.2). The upgrade is a player upgrade
* (an encounter attachment is not one), under any player's control, and with no such minion the card cannot be played.
* The minion is defeated outright, with no damage, so a tough status card does not stop it; its own When Defeated
* abilities are ignored (RRG 1.8 "Ignore", p. 23) and the rest of its defeat is unchanged. The event is an attack by
* the hero (RRG 1.8 "Labeled Ability", p. 26): a stunned hero discards the stunned card and defeats nothing. Retaliate
* deals nothing, as the minion is no longer in play (RRG 1.8 "Retaliate X", p. 38).
*
* **56017.savage-strike-interrupt**: +6 ATK and piercing for that one basic attack (Sharp Claws' shape).
*/
var ASPECT_BASIC_AGGRESSION = defineAbilities({
	"56010.two-gun-kid-interrupt": interrupt(when.attacks("self", { basic: true }), chooseTarget("second", query("enemy", {
		attackableBy: self,
		excluding: eventTarget
	})), resolveAttackAgainst(chosen("second"))),
	"56011.spider-girl-response": SPIDER_WOMAN_KIT["04040.spider-girl-response"],
	"56012.air-cover-response": response(on.entersPlay(query("minion")), { cost: [exhaustThis, removeCounter("fuel")] }, chooseCards("found", zone(["deck", "discard"], you, { filter: query("upgrade", {
		trait: trait("TACTIC"),
		...canAttachTo(eventTarget)
	}) }), {
		min: 1,
		max: 1
	}), moveCards(cards(chosen("found")), "hand"), shuffleDeck()),
	"56013.aggressive-conditioning-constant": constant(gets("hp", 3, YOUR_IDENTITY), gets("atk", 1, YOUR_HERO)),
	"56014.suppressing-fire-interrupt": ICEMAN_ASPECT_BASIC["46014.suppressing-fire-interrupt"],
	"56015.bring-it-action": DRAX_PACK_CARDS["19030.bring-it-action"],
	"56016.coup-de-grace-action": heroAction({ label: "attack" }, chooseTarget("minion", query("minion", {
		withoutTrait: ELITE$2,
		...hasAttachment(query("upgrade"))
	})), defeat(chosen("minion"), { ignoreWhenDefeated: true })),
	"56017.savage-strike-interrupt": heroInterrupt(when.attacks(YOUR_IDENTITY, { basic: true }), modifyStat("atk", 6, yourIdentity, "endOfAttack"), modifyAttack({ keywords: ["piercing"] })),
	"56018.audacity-response": ADAM_WARLOCK_PACK_CARDS["21046.audacity-response"]
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. None. */
var ASPECT_BASIC_AGGRESSION_SKIPPED = {};
// ../cards/src/wave10/cw/aspect-basic/protection.ts
/** "When an enemy attacks" with no "you": any enemy's attack as it is initiated (Powerful Punch's shape). */
var AN_ENEMY_ATTACKS = on.enemyAttacks(query("enemy"));
/**
* Wave 10 scripting module `cw/aspect-basic/protection` (docs/phase7-wave10.md section 8.4, docs/phase7-wave10-box-heroes.md B8.4).
*
* Cards (11):
* - 56041 Patriot (ally)
* - 56042 Brother Voodoo (ally)
* - 56043 Hidden Base (support)
* - 56044 The Night Nurse (support)
* - 56045 Excelsior (upgrade)
* - 56046 Defensive Conditioning (upgrade)
* - 56047 "I Can Do This All Day" (event)
* - 56048 Taunt (event)
* - 56049 Tackle (event)
* - 56050 Cuts Both Ways (event)
* - 56051 Preservation (resource)
*
* **Reprints, aliased** (same printed text as the source card, checked in the tests): Brother Voodoo 56042 (`drs`
* 09012), The Night Nurse 56044 (09019), Taunt 56048 (`angel` 42016), Tackle 56049 (`msm` 05015), Preservation 56051
* (`mts` 21064).
*
* **56041.patriot-response**: "After you engage a minion" is `minionEngaged` with the controller as the player (the
* reading Thor's "Have at Thee!" settled). Optional; the tough card goes on Patriot, not the hero.
*
* **56043.hidden-base-response**: an alter-ego response, so it answers a change to alter-ego form only (a change to
* hero form is heard while the identity is a hero, when an alter-ego ability is not live); the tough card goes on your identity.
*
* **56045.excelsior-response**: "After your hero defends" (`after.defends`); the 2 damage is not an attack. The
* energy resource is a cost: with none to spend the response is not offered.
*
* **56046.defensive-conditioning-constant**: "You get +3 hit points" (the identity) and "your hero gets +1 DEF"
* (hero face only), for whichever player controls it (data: play under any player's control, max 1 per player).
*
* **56047.i-can-do-this-all-day-interrupt**: when any enemy attacks (not only one against you), declare your
* identity the defender without exhausting. A redirected attack was not "initiated against you" (ruling of July 9,
* 2026, Ruling 1), which the engine keeps apart.
*
* **56050.cuts-both-ways-interrupt**: retaliate 1 on your identity until the end of the phase (`gainKeywordUntil`).
*/
var ASPECT_BASIC_PROTECTION = defineAbilities({
	"56041.patriot-response": response({
		on: "minionEngaged",
		playerIs: "controller"
	}, giveTough(self)),
	"56042.brother-voodoo-response": DRS_PACK_CARDS["09012.brother-voodoo-response"],
	"56043.hidden-base-response": alterEgoResponse(after.youChangeForm(), { cost: [exhaustThis, removeCounter("stronghold")] }, giveTough(yourIdentity)),
	"56044.the-night-nurse-action": DRS_PACK_CARDS["09019.the-night-nurse-action"],
	"56045.excelsior-response": response(after.defends(YOUR_HERO, { againstEnemy: true }), { cost: spend({ energy: 1 }) }, damageAnEnemy(2)),
	"56046.defensive-conditioning-constant": constant(gets("hp", 3, YOUR_IDENTITY), gets("def", 1, YOUR_HERO)),
	"56047.i-can-do-this-all-day-interrupt": heroInterrupt(AN_ENEMY_ATTACKS, { label: "defense" }, declareDefender(yourIdentity)),
	"56048.taunt-action": ANGEL_EVENTS["42016.taunt-action"],
	"56049.tackle-action": MSM_PACK_CARDS["05015.tackle-action"],
	"56050.cuts-both-ways-interrupt": heroInterrupt(AN_ENEMY_ATTACKS, { label: "defense" }, gainKeywordUntil({
		name: "retaliate",
		value: 1
	}, yourIdentity, "endOfPhase")),
	"56051.preservation-response": ADAM_WARLOCK_PACK_CARDS["21064.preservation-response"]
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. None. */
var ASPECT_BASIC_PROTECTION_SKIPPED = {};
// ../cards/src/wave10/cw/aspect-basic/basic.ts
var AVENGER$3 = trait("AVENGER");
/**
* Wave 10 scripting module `cw/aspect-basic/basic` (docs/phase7-wave10.md section 8.4, docs/phase7-wave10-box-heroes.md B8.4).
*
* Cards (6):
* - 56019 Yellowjacket (ally)
* - 56020 Energy (resource, reprint of 01088: no ability)
* - 56021 Genius (resource, reprint of 01089: no ability)
* - 56022 Strength (resource, reprint of 01090: no ability)
* - 56052 Iron Lad (ally)
* - 56053 Assess the Situation (event, reprint of 12033: aliased)
*
* **56019.yellowjacket-response**: "Response: After Yellowjacket enters play, search the top 5 cards of your deck for
* an upgrade and add it to your hand." The title is the RRG 1.8 erratum (p. 70; the print reads "Yellow Jacket"). The
* "Play only if you have the Avenger trait" half is card data (`playRestrictions.requiresIdentityTrait`). The search is
* compulsory when an upgrade is among the five, and the deck is shuffled afterwards, found or not (RRG 1.8 "Search",
* p. 39), as for Brother Voodoo 09012.
*
* **56052.iron-lad-interrupt**: "Interrupt: When Iron Lad uses a basic power, exhaust another Avenger ally you control
* -> add that ally's matching power to Iron Lad's power for this use." An ally has only ATK and THW, so the power is
* the one powering this use (an attack adds the exhausted ally's ATK, a thwart its THW; the Thor Teamwork 06032 and
* Magneto 49019 shape). The exhaust is the cost, so nothing is offered without a ready Avenger ally other than Iron Lad
* himself ("another": `self: false`, so a ready Iron Lad cannot pay with himself either), and a stunned or
* confused Iron Lad has not used a basic power (RRG FAQ "Quicksilver", p. 61).
*
* **56053.assess-the-situation-action** aliases 12033's script.
*/
var ASPECT_BASIC_BASIC = defineAbilities({
	"56019.yellowjacket-response": response(after.entersPlay("self"), chooseCards("found", zone("deck", you, {
		top: 5,
		filter: query("upgrade")
	}), {
		min: 1,
		max: 1
	}), moveCards(cards(chosen("found")), "hand"), shuffleDeck()),
	"56052.iron-lad-interrupt": interrupt(on.basicPowerUsing("self", { power: ["attack", "thwart"] }), { cost: exhaustCardsCost(query("ally", {
		controller: "you",
		trait: AVENGER$3,
		self: false
	}), { slot: "ally" }) }, ifThen(basicPowerStatIs("atk"), modifyBasicPower(statOf(chosen("ally"), "atk")), modifyBasicPower(statOf(chosen("ally"), "thw")))),
	"56053.assess-the-situation-action": ANT_PACK_CARDS["12033.assess-the-situation-action"]
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. None. */
var ASPECT_BASIC_BASIC_SKIPPED = {};
// ../cards/src/wave10/cw/main-schemes/registration.ts
var UNREGISTERED$1 = trait("UNREGISTERED");
/**
* 1A Setup, on the stage 1 chosen (56063a, 56096a, 56121a, 56122a read the same): "In competitive mode, the enemy team
* finds the Choosing Sides side scheme and your team reveals it. In cooperative mode, find the chosen leader's side
* scheme and reveal it." In competitive mode the find reaches only this stage's own side of the table, so it takes the
* copy of Choosing Sides in the encounter deck this team faces (each scenario holds its own copy, Q15), and "your team"
* reveals it: the team's first player, who is the first player while its area sets up (`GameStep teamScenarioSetup`;
* MC56 pp. 14-16, scenario rules override RRG per Golden Rule, RRG p. 4; Q4 A per owner decision 2026-11-20). Which
* player of the enemy team "finds" a single named card changes nothing, so nobody is asked. The cooperative branch
* finds the one side scheme of the villain's own encounter set (the chosen leader's set, 10 cards,
* docs/phase7-wave10.md section 1.5) in the encounter deck or its discard pile and the first player reveals it; the
* decks searched are shuffled after.
*/
/** The Standard PvP set's permanent side scheme (56128a, 56206a), by title: either printing (Q15). */
var CHOOSING_SIDES$1 = query("sideScheme", { titled: { names: ["Choosing Sides"] } });
var registrationSetup = () => setup(ifThen(inCompetitiveMode(), [revealCard(find(CHOOSING_SIDES$1), firstPlayer)], [revealCard(find(query("sideScheme", encounterSetOf(theVillain))), firstPlayer)]));
/**
* "If there is more than 1 player on your team, this stage gains hinder 2[per_hero]." Printed on all four stage 1s and
* conditional on every one of them: with one player on the team the stage has no hinder. The engine places the threat
* as the stage turns to its B side (MC56 p. 9, RRG 1.8 "Hinder X" p. 22), before the stage's When Revealed.
*/
var stageGainsHinder$1 = () => constant(gainsKeywordX("hinder", perHero(2), { self: true }, { while: valueAtLeast(refCount(identityOf(yourTeam)), 2) }));
/**
* "The enemy team searches the encounter deck [and discard pile] for 1[per_hero] [type] and deals one to each player on
* your team as a facedown encounter card." One pick for each player of the team in turn, by the enemy team (the first
* player answers in a marked prompt; owner's answer to question 6 = A, MC56 p. 6, the grim rule); the pick is dealt to
* that player, so a card dealt is no longer a candidate for the next. The deck is shuffled once after the search (RRG 1.8
* "Search", p. 39). Fewer matches than players: each player that finds one is dealt one.
*/
var searchAndDealOnePerPlayer$1 = (zones, kind) => [forEachPlayer(yourTeam, chooseCards("found", encounterCards(zones, query(kind)), {
	min: 1,
	max: 1,
	chooser: enemyTeamChooses
}), dealAsEncounterCard(chosen("found"), thatPlayer)), shuffleEncounterDeck()];
/** Hunting Rebel Heroes 56097b: owner's answer to question 12 = A (docs/phase7-wave10.md section 4.1, 2026-10-11). */
var huntingResponse = () => forcedResponse(on.cardRevealedGranting(UNREGISTERED$1, {
	to: query("hero"),
	another: true
}), dealDamage(2, grantedTo(UNREGISTERED$1, query("hero"))));
/**
* The Civil War registration main scheme (MC56 pp. 4-5, docs/phase7-wave10.md sections 1.2, 2.6, 7.5): one card of eight
* stages. A scenario picks one stage 1 and one stage 2 by the `printedCardId` of their B faces; each stage 1 has the
* same side A (its Setup) and completing any stage 2 loses the game (data: `completionLoses`).
*
* **Stage 1 B sides**: all four print "If there is more than 1 player on your team, this stage gains hinder 2[per_hero]",
* a conditional grant (`gainsKeywordX("hinder", perHero(2), { self: true }, { while: more than one player on the team })`).
* **Cut Off Support (56063b)**: a Forced Interrupt when a player reveals a treachery, 1 threat here, limited once per
* phase per player by the player who revealed it (`oncePerPhasePerEventPlayer`). **S.H.I.E.L.D. Recruits (56096b)**:
* When Revealed, one minion for each player of the team. **Homeland Security (56121b)**: each minion gains guard.
* **Public Outrage (56122b)**: after step 1 of the villain phase, each player discards the top 3 cards of their deck.
*
* **Stage 2 B sides**: **Negative Zone Prison (56064b)** lowers the target threat by 1 for each card tucked under it
* and tucks a defeated ally facedown (every card it tucks is facedown). **Hunting Rebel Heroes (56097b)**: each hero
* gains Unregistered; a revealed card that gives heroes the trait deals them 2 damage (question 12 = A: every hero the
* card's text reaches, a hero that already had the trait included; an identity in alter-ego form takes none).
* **The Initiative (56123b)**: When Revealed, one side scheme for each player, from the deck and the discard pile.
* **No Going Back (56124b)**: allies enter play exhausted.
*
* Cards (1):
* - 56063a Superhero Registration Act (main_scheme)
*/
var MAIN_SCHEMES_REGISTRATION = defineAbilities({
	"56063a.setup": registrationSetup(),
	"56096a.setup": registrationSetup(),
	"56121a.setup": registrationSetup(),
	"56122a.setup": registrationSetup(),
	"56063b.cut-off-support-constant": stageGainsHinder$1(),
	"56063b.cut-off-support-forced-interrupt": forcedInterrupt(on.encounterCardRevealed(query("treachery")), { limit: oncePerPhasePerEventPlayer }, placeThreat(1, self)),
	"56064b.negative-zone-prison-constant": constant(gets("targetThreat", product(-1, tuckedCount(self)), { self: true })),
	"56064b.negative-zone-prison-forced-response": forcedResponse(on.defeated(query("ally"), { byAttackFrom: query("enemy") }), tuckCards(cards(eventTarget), self, true)),
	"56096b.shield-recruits-constant": stageGainsHinder$1(),
	"56096b.when-revealed": whenRevealed(...searchAndDealOnePerPlayer$1(["deck"], "minion")),
	"56097b.hunting-rebel-heroes-constant": constant(gainsTrait(UNREGISTERED$1, query("hero"))),
	"56097b.hunting-rebel-heroes-forced-response": huntingResponse(),
	"56121b.homeland-security-constant": stageGainsHinder$1(),
	"56121b.homeland-security-constant-2": constant(gainsKeyword({ name: "guard" }, query("minion"))),
	"56122b.public-outrage-constant": stageGainsHinder$1(),
	"56122b.public-outrage-forced-response": forcedResponse(on.villainStepResolved(), forEachPlayer(eachPlayer, moveCards(topOfDeck(3, thatPlayer), "discard"))),
	"56123b.when-revealed": whenRevealed(...searchAndDealOnePerPlayer$1(["deck", "discard"], "sideScheme")),
	"56124b.no-going-back-constant": constant(entersPlayExhausted(query("ally")))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. None. */
var MAIN_SCHEMES_REGISTRATION_SKIPPED = {};
// ../cards/src/wave10/cw/main-schemes/resistance.ts
/**
* The enemy leader as a constant's target. A cooperative game has no other (MC56 p. 6; ruling of July 9, 2026 (3)
* answer 2: the enemy leader is the villain), and competitive mode is not built, so a card query reads the villain.
*/
var ENEMY_LEADER = query("villain");
/**
* 1A Setup, on the stage 1 chosen (56141a, 56172a, 56199a, 56200a read the same): "In competitive mode, the enemy team
* finds the Choosing Sides side scheme and your team reveals it. In cooperative mode, find the chosen leader's side
* scheme and reveal it." In competitive mode the find reaches only this stage's own side of the table, so it takes the
* copy of Choosing Sides in the encounter deck this team faces, and the team's first player reveals it (as the
* registration module's Setup; MC56 pp. 14-16, scenario rules override RRG per Golden Rule, RRG p. 4; Q4 A per owner
* decision 2026-11-20). The cooperative branch finds the one side scheme of the villain's own encounter set (the chosen
* leader's set) in the encounter deck or its discard pile and the first player reveals it. Local to this module: the
* registration module writes the same Setup.
*/
/** The Standard PvP set's permanent side scheme (56128a, 56206a), by title: either printing (Q15). */
var CHOOSING_SIDES = query("sideScheme", { titled: { names: ["Choosing Sides"] } });
var resistanceSetup = () => setup(ifThen(inCompetitiveMode(), [revealCard(find(CHOOSING_SIDES), firstPlayer)], [revealCard(find(query("sideScheme", encounterSetOf(theVillain))), firstPlayer)]));
/**
* "If there is more than 1 player on your team, this stage gains hinder 2[per_hero]." Printed on all four stage 1s and
* conditional on every one of them (as the scans read): with one player on the team the stage has no hinder. The
* engine places the threat as the stage turns to its B side (MC56 p. 9, RRG 1.8 "Hinder X" p. 22), before the
* stage's When Revealed. Local to this module: the registration module writes the same sentence.
*/
var stageGainsHinder = () => constant(gainsKeywordX("hinder", perHero(2), { self: true }, { while: valueAtLeast(refCount(identityOf(yourTeam)), 2) }));
/**
* "The enemy team searches the encounter deck [and discard pile] for 1[per_hero] [type] and deals one to each player
* on your team as a facedown encounter card." One pick for each player of the team in turn, by the enemy team (the
* first player answers in a marked prompt; owner's answer to question 6 = A, MC56 p. 6); the pick is dealt to that
* player, so a card dealt is no longer a candidate for the next. The deck is shuffled once after the search (RRG 1.8
* "Search", p. 39). Local to this module: the registration module writes the same search.
*/
var searchAndDealOnePerPlayer = (zones, kind) => [forEachPlayer(yourTeam, chooseCards("found", encounterCards(zones, query(kind)), {
	min: 1,
	max: 1,
	chooser: enemyTeamChooses
}), dealAsEncounterCard(chosen("found"), thatPlayer)), shuffleEncounterDeck()];
/**
* The Civil War resistance main scheme (MC56 pp. 4-5, docs/phase7-wave10.md sections 1.2, 2.6, 7.6): one card of eight
* stages. A scenario picks one stage 1 and one stage 2 by the `printedCardId` of their B faces; each stage 1 has the
* same side A (its Setup) and completing any stage 2 loses the game (data: `completionLoses`).
*
* **Stage 1 B sides**: all four print "If there is more than 1 player on your team, this stage gains hinder
* 2[per_hero]" (a conditional grant, `gainsKeywordX` with a `while`). **Gathering Support (56141b)**: When Revealed,
* one minion for each player of the team. **Open Rebellion (56172b)**: a Forced Interrupt when a player reveals a
* treachery, 1 threat here, limited once per phase per player by the player who revealed it
* (`oncePerPhasePerEventPlayer`). **Rallying Call (56199b)**: each minion gains guard. **Going Underground
* (56200b)**: the enemy leader gains steady.
*
* **Stage 2 B sides**: **Secret Avengers (56142b)**: the enemy leader gets +1 ATK while attacking, +2 instead if the
* attack is undefended (two modifiers, +1 and a further +1 when undefended). **Neighborhood Protectors (56173b)**: When
* Revealed, one side scheme for each player, from the deck and the discard pile. **Guerilla Warfare (56201b)**: after
* a status card is placed on the enemy leader, 1 threat here. **Superhero Jailbreak (56202b)**: after step 1 of the
* villain phase each player discards the top card of the encounter deck, and a minion discarded is put into play
* engaged with that player (a player's own discard resolves before the next player's).
*
* Cards (1):
* - 56141a Superhero Resistance (main_scheme)
*/
var MAIN_SCHEMES_RESISTANCE = defineAbilities({
	"56141a.setup": resistanceSetup(),
	"56172a.setup": resistanceSetup(),
	"56199a.setup": resistanceSetup(),
	"56200a.setup": resistanceSetup(),
	"56141b.gathering-support-constant": stageGainsHinder(),
	"56141b.when-revealed": whenRevealed(...searchAndDealOnePerPlayer(["deck"], "minion")),
	"56172b.open-rebellion-constant": stageGainsHinder(),
	"56172b.open-rebellion-forced-interrupt": forcedInterrupt(on.encounterCardRevealed(query("treachery")), { limit: oncePerPhasePerEventPlayer }, placeThreat(1, self)),
	"56199b.rallying-call-constant": stageGainsHinder(),
	"56199b.rallying-call-constant-2": constant(gainsKeyword({ name: "guard" }, query("minion"))),
	"56200b.going-underground-constant": stageGainsHinder(),
	"56200b.going-underground-constant-2": constant(gainsKeyword({ name: "steady" }, ENEMY_LEADER)),
	"56142b.secret-avengers-constant": constant(gets("atk", 1, ENEMY_LEADER, { while: attackInProgress({ attacker: theAffectedCard }) }), gets("atk", 1, ENEMY_LEADER, { while: undefendedAttack })),
	"56173b.when-revealed": whenRevealed(...searchAndDealOnePerPlayer(["deck", "discard"], "sideScheme")),
	"56201b.guerilla-warfare-forced-response": forcedResponse(on.statusPlaced(ENEMY_LEADER), placeThreat(1, self)),
	"56202b.superhero-jailbreak-forced-response": forcedResponse(on.villainStepResolved(), forEachPlayer(eachPlayer, discardEncounterCards(1, { bind: "jailbreak" }), ifThen(refMatches(chosen("jailbreak"), query("minion"), { anywhere: true }), putIntoPlay(chosen("jailbreak"), thatPlayer))))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. None. */
var MAIN_SCHEMES_RESISTANCE_SKIPPED = {};
// ../cards/src/wave10/cw/leaders/iron-man.ts
var TECH$1 = trait("TECH");
var AERIAL = trait("AERIAL");
/** The attachments Iron Man's set shuffles into the encounter deck: the candidates of "an Iron Man attachment". */
var IRON_MAN_ATTACHMENT = query("attachment", inEncounterSet("iron_man_leader"));
var HOST_VILLAIN$4 = query("villain", { hostOfSelf: true });
/** A Tech attachment on Iron Man (the villain). */
var TECH_ON_IRON_MAN = query("attachment", {
	trait: TECH$1,
	host: theVillain
});
/**
* "The enemy team searches the encounter deck [and discard pile] for an Iron Man attachment and your team reveals it."
* The search is the enemy team's choice: the first player picks which one is found, in a prompt marked as the enemy
* team's (owner's answer to question 6 = A, 2026-10-11; MC56 p. 6, the grim rule). One candidate left is found with no
* prompt. Then `revealer` reveals it (it attaches to Iron Man by its own "Attach to Iron Man", resolving its When
* Revealed where it has one) and the encounter deck is shuffled (RRG 1.8 "Search", p. 39).
*/
var findIronManAttachment = (zones, revealer) => [
	chooseCards("found", encounterCards(zones, IRON_MAN_ATTACHMENT), {
		min: 1,
		max: 1,
		chooser: enemyTeamChooses
	}),
	revealCard(chosen("found"), revealer),
	shuffleEncounterDeck()
];
/** "[star] Iron Man gets +1 SCH for each Tech attachment on him (to a maximum of +3 SCH)." Every stage. */
var ironManConstant = () => constant(gets("sch", min(countOf(TECH_ON_IRON_MAN), 3), { self: true }));
/** Setup (stages I and III): the enemy team searches the deck; the first player reveals the attachment. */
var ironManSetup = () => setup(...findIronManAttachment(["deck"], firstPlayer));
/** When Revealed (stages II and IV): "Deal each player an encounter card. Iron Man cannot take damage this phase." */
var ironManWhenRevealed = () => whenRevealed(dealEncounterCard(eachPlayer), applyRuleUntil({
	kind: "cannotTakeDamage",
	target: query("villain")
}, "endOfPhase"));
/** "Hero Response: After you make a basic attack against Iron Man, spend <resources> -> discard this card." */
var afterBasicAttackOnIronMan = (resources) => heroResponse(on.attacks(query("identity"), {
	basic: true,
	byYou: true,
	target: { hostOfSelf: true }
}), { cost: spend(resources) }, discard(self));
/**
* Iron Man, the Civil War leader (MC56 p. 3, a leader works as a villain; docs/phase7-wave10.md sections 2.2, 3.5, 3.7,
* 7.1): stages 56059 to 56062, one VillainCard whose stages I and II are the standard game and III and IV the expert one.
* Hit points, ATK, SCH, Steady and the attachments' +1 ATK are data.
*
* **Every stage**: +1 SCH for each Tech attachment on him, to a maximum of +3 (the five attachments of his set are all
* Tech; the count reads the attachments on the villain whatever set they came from). **Setup (I and III)**: III prints
* the same Setup as I (question 8, closed; the data carries the corrected label). The search is an enemy-team choice
* (`enemyTeamChooses`); the first player reveals the card. **When Revealed (II and IV)**: each player is dealt a
* facedown encounter card, and no damage can be dealt to the villain until the end of that phase.
*
* **Powered Gauntlets (56065)**: his attacks gain ranged. **Rocket Boots (56066)**: he gains the Aerial trait.
* **Mark V Helmet (56067)** and **Arc Reactor (56068)**: a tough status card is given to him as the card is revealed;
* he gains stalwart / retaliate 1. All five attachments carry the Hero Response to discard them after a basic attack
* (the resource cost differs). **Boost, "Reveal this card" (56065, 56066, 56069)**: the player activated against
* reveals it.
*
* **Mark V Armor (56069)**: a Forced Interrupt, not a Response (scan-checked; RRG 1.8 "Interrupt"): the damage is placed
* on the armor before it is dealt, so Iron Man takes none of it, and the check for 5 damage follows the placement
* (the hit that brings the armor to 5 is still absorbed in full, as Armored Rhino Suit 01098).
*
* **Supersonic Punch (56071)**: the Tech condition is read when the sentence resolves. **Stark Tower (56072)**: When
* Defeated searches the deck and the discard pile; the player who defeated it reveals the card.
*
* Cards (9):
* - 56059 Iron Man (villain)
* - 56065 Powered Gauntlets (attachment)
* - 56066 Rocket Boots (attachment)
* - 56067 Mark V Helmet (attachment)
* - 56068 Arc Reactor (attachment)
* - 56069 Mark V Armor (attachment)
* - 56070 Repulsor Blast (treachery)
* - 56071 Supersonic Punch (treachery)
* - 56072 Stark Tower (side_scheme)
*/
var LEADERS_IRON_MAN = defineAbilities({
	"56059.iron-man-constant": ironManConstant(),
	"56059.setup": ironManSetup(),
	"56060.iron-man-constant": ironManConstant(),
	"56060.when-revealed": ironManWhenRevealed(),
	"56061.iron-man-constant": ironManConstant(),
	"56061.setup": ironManSetup(),
	"56062.iron-man-constant": ironManConstant(),
	"56062.when-revealed": ironManWhenRevealed(),
	"56065.powered-gauntlets-constant": constant(attacksGainKeywords(["ranged"], { attacker: HOST_VILLAIN$4 })),
	"56065.powered-gauntlets-response": afterBasicAttackOnIronMan({
		energy: 1,
		physical: 1
	}),
	"56065.boost": boost(revealCard(self)),
	"56066.rocket-boots-constant": constant(gainsTrait(AERIAL, HOST_VILLAIN$4)),
	"56066.rocket-boots-response": afterBasicAttackOnIronMan({
		energy: 1,
		physical: 1
	}),
	"56066.boost": boost(revealCard(self)),
	"56067.mark-v-helmet-constant": whenRevealed(giveTough(theVillain)),
	"56067.mark-v-helmet-constant-2": constant(gainsKeyword({ name: "stalwart" }, HOST_VILLAIN$4)),
	"56067.mark-v-helmet-response": afterBasicAttackOnIronMan({
		mental: 1,
		physical: 1
	}),
	"56068.arc-reactor-constant": whenRevealed(giveTough(theVillain)),
	"56068.arc-reactor-constant-2": constant(gainsKeywordX("retaliate", 1, HOST_VILLAIN$4)),
	"56068.arc-reactor-response": afterBasicAttackOnIronMan({
		mental: 1,
		physical: 1
	}),
	"56069.mark-v-armor-forced-interrupt": forcedInterrupt(on.damage("host"), instead(placeDamage(eventAmount, self), andThen(ifThen(damagedAtLeast(self, 5), discard(self))))),
	"56069.boost": boost(revealCard(self)),
	"56070.when-revealed-alter-ego": whenRevealedAlterEgo(chooseTarget("gear", query(["upgrade", "support"], { controller: "you" }), { chooser: firstPlayer }), discard(chosen("gear"))),
	"56070.when-revealed-hero": whenRevealedHero(moveCards(topOfDeck(4), "discard", "milled"), dealDamage(sum(varOf("milled.energy"), varOf("milled.wild")), yourIdentity)),
	"56071.when-revealed-alter-ego": whenRevealedAlterEgo(enemyScheme(theVillain), ifThen(exists(TECH_ON_IRON_MAN), confuse(yourIdentity))),
	"56071.when-revealed-hero": whenRevealedHero(ifThen(exists(TECH_ON_IRON_MAN), enemyAttack(theVillain, {
		against: you,
		keywords: ["piercing"]
	}), enemyAttack(theVillain, { against: you }))),
	"56072.when-defeated": whenDefeated(...findIronManAttachment(["deck", "discard"], you))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. None. */
var LEADERS_IRON_MAN_SKIPPED = {};
// ../cards/src/wave10/cw/leaders/captain-marvel.ts
var ENERGY_CHANNEL = named("Energy Channel");
var ENERGY$1 = "energy";
var ENERGY_ON_CHANNEL = countersOn(ENERGY_CHANNEL, ENERGY$1);
var CAPTAIN_MARVEL = query("villain", { name: "Captain Marvel" });
var HOST_VILLAIN$3 = query("villain", { hostOfSelf: true });
/** "Place 1 energy counter on Energy Channel." Nothing happens if the card is not in play. */
var energyCounters = (n) => addCounters(ENERGY$1, n, ENERGY_CHANNEL);
/**
* Setup of stages I and III: "The enemy team finds Energy Channel and attaches it to Captain Marvel." One copy is in
* the set, so the find has nothing to decide and no prompt is shown (docs/phase7-wave10.md section 2.3, 3.5); a search
* shuffles the encounter deck after it (RRG 1.8 "Search", p. 39). Energy Channel is Permanent: it never reaches a
* discard pile.
*/
var captainMarvelSetup = () => setup(selectCards("channel", oneCopyOf(encounterCards(["deck"], query("attachment", { name: "Energy Channel" })))), attachCard(chosen("channel"), theVillain), shuffleEncounterDeck());
/**
* Every stage: "Forced Response: After Captain Marvel attacks and defeats a character, place 1 energy counter on Energy
* Channel." Once per character defeated, so an overkill attack that defeats an ally and then the identity places two
* (FFG ruling Jan 11, 2026, R1 and R2, docs/phase7-wave10.md section 3.22).
*/
var captainMarvelForcedResponse = () => forcedResponse(on.defeated(query("character"), { byAttackFrom: CAPTAIN_MARVEL }), energyCounters(1));
/**
* Stages II and IV: "When Revealed: Deal each player an encounter card. Captain Marvel cannot take damage this phase."
* The stage is revealed when the one before it is defeated, in the player phase, so the lasting effect covers the rest
* of that phase (the same card text as Spider-Woman's, docs/phase7-wave10.md section 3.7).
*/
var advancedWhenRevealed$2 = () => whenRevealed(dealEncounterCard(eachPlayer), applyRuleUntil({
	kind: "cannotTakeDamage",
	target: CAPTAIN_MARVEL
}, "endOfPhase"));
/**
* Cosmic Flight: "When Captain Marvel would take more than 3 damage from an attack, reduce that amount to 3. Then, discard
* this card." The trigger needs the damage pending to be 4 or more, and the effect lowers that pending amount to 3.
*
* Two copies on one hit (owner's answer to question 29 = B, 2026-10-12; an interpretation of the RRG, not an FFG ruling
* on this card): the first copy to resolve changes the damage that would be taken to 3, and "further interrupts to the
* original triggering condition cannot be triggered" (RRG 1.8 "Interrupt", p. 25; "Replacement Effect", p. 37: a
* replaced effect "is no longer considered imminent"). The engine reads the second copy's condition again against the
* 3 now pending, which is not more than 3, so it does not resolve and stays attached for the next such hit. "Then"
* (RRG 1.8 "'Then'", p. 44) ties the discard to the reduction, so a copy that reduces nothing is not discarded.
*
* With a tough status card on her, the tough card resolves first and prevents the damage (RRG 1.8 "Ability",
* "Simultaneous Timing Priority", p. 5: status card Forced Interrupts come before Forced Interrupts), so this card
* does not trigger and stays.
*/
var cosmicFlight = () => forcedInterrupt({
	...on.damage("host", { fromAttack: true }),
	eventAtLeast: { amount: 4 }
}, reduceDamageTo(3), andThen(discard(self)));
/**
* Captain Marvel, the Registration leader (MC56 p. 3, docs/phase7-wave10.md section 2.3, 3.7, 3.20, 3.22): a villain in
* a cooperative game; her four stages 56092 to 56095 (I and II standard, III and IV expert) and her encounter set
* 56098 to 56104 (set "Captain Marvel").
*
* **Energy Channel (56098)**: Permanent, holding energy counters. As corrected by RRG 1.8 (p. 70) the cost arrow is
* gone: at 4 or more counters all of them are removed and Captain Marvel attacks that character, the attack gaining
* overkill, whether or not the attacker is still in play. "A leader" is a villain attacker: in competitive play the
* other leader (MC56 p. 20), and in a cooperative game no villain attacks her, so only a hero or an ally is heard.
* Her attack on a leader follows the leader-attacks-leader steps (MC56 p. 16): a boost card from the deck in her area,
* turned by the first player of the team there, no defender.
*
* **Captain Marvel's Helmet (56099)**: unique, and it matches the Core upgrade 01016, so a revealed copy is discarded
* and the player is dealt a facedown card when 01016 is in play (RRG 1.8 "Unique Icon", pp. 45-46; the Captain Marvel
* hero may face the Captain Marvel leader, owner's answer to question 5 = A). Its Hero Response needs 3 resources of
* the same type.
*
* **Cosmic Flight (56100)**: a Forced Interrupt on an attack's damage to her, 4 or more is lowered to 3 and the card
* discarded; 3 or less is untouched and the card stays. Of two copies only one answers a hit (question 29 = B).
*
* **Photonic Blast (56101)**, **Crisis Interdiction (56102)**, **Energy Absorption (56103)** and **Alpha Flight Station
* (56104)** place counters on Energy Channel; the first three heal or hurt as printed.
*
* Cards (8):
* - 56092 Captain Marvel (villain)
* - 56098 Energy Channel (attachment)
* - 56099 Captain Marvel's Helmet (attachment)
* - 56100 Cosmic Flight (attachment)
* - 56101 Photonic Blast (treachery)
* - 56102 Crisis Interdiction (treachery)
* - 56103 Energy Absorption (treachery)
* - 56104 Alpha Flight Station (side_scheme)
*/
var LEADERS_CAPTAIN_MARVEL = defineAbilities({
	"56092.setup": captainMarvelSetup(),
	"56092.captain-marvel-forced-response": captainMarvelForcedResponse(),
	"56093.when-revealed": advancedWhenRevealed$2(),
	"56093.captain-marvel-forced-response": captainMarvelForcedResponse(),
	"56094.setup": captainMarvelSetup(),
	"56094.captain-marvel-forced-response": captainMarvelForcedResponse(),
	"56095.when-revealed": advancedWhenRevealed$2(),
	"56095.captain-marvel-forced-response": captainMarvelForcedResponse(),
	"56098.energy-channel-forced-response": forcedResponse(on.attacks(query([
		"hero",
		"ally",
		"villain"
	], { anyGameArea: true }), { target: HOST_VILLAIN$3 }), energyCounters(1), ifThen(valueAtLeast(ENERGY_ON_CHANNEL, 4), [removeEachCounterFrom(self, ENERGY$1), ifThen(refMatches(eventSource, query("villain", { anyGameArea: true })), enemyAttacksEnemy(theVillain, eventSource, { boost: true }), enemyAttack(theVillain, {
		targetCharacter: eventSource,
		keywords: ["overkill"]
	}))])),
	"56099.captain-marvels-helmet-constant": constant(gainsKeyword({ name: "stalwart" }, HOST_VILLAIN$3)),
	"56099.captain-marvels-helmet-response": heroResponse(on.attacks(query("identity"), {
		basic: true,
		byYou: true,
		target: HOST_VILLAIN$3
	}), { cost: spendSameType(3) }, discard(self)),
	"56099.boost": boost(revealCard(self)),
	"56100.cosmic-flight-forced-interrupt": cosmicFlight(),
	"56100.boost": boost(revealCard(self)),
	"56101.when-revealed-alter-ego": whenRevealedAlterEgo(chooseTarget("lost", query(["ally", "support"], { controller: "you" }), { chooser: firstPlayer }), discard(chosen("lost"))),
	"56101.when-revealed-hero": whenRevealedHero(enemyAttack(theVillain, { against: you }), energyCounters(1)),
	"56102.when-revealed-alter-ego": whenRevealedAlterEgo(enemyScheme(theVillain), energyCounters(1)),
	"56102.when-revealed-hero": whenRevealedHero(placeThreat(2, each(query("scheme")))),
	"56103.when-revealed": whenRevealed(energyCounters(1), heal(ENERGY_ON_CHANNEL, theVillain)),
	"56103.boost": boost(energyCounters(1)),
	"56104.when-defeated": whenDefeated(energyCounters(3))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. None. */
var LEADERS_CAPTAIN_MARVEL_SKIPPED = {};
// ../cards/src/wave10/cw/leaders/captain-america.ts
var CAPS_SHIELD_NAME = "Cap's Shield";
var SHIELD$2 = named(CAPS_SHIELD_NAME);
var CAPTAIN_AMERICA = query("villain", { name: "Captain America" });
var HOST_VILLAIN$2 = query("villain", { hostOfSelf: true });
/** "If Cap's Shield is attached to Captain America" */
var SHIELD_ON_CAPTAIN_AMERICA = exists(query("attachment", {
	name: CAPS_SHIELD_NAME,
	host: theVillain
}));
/** A character Heroic Strike can stun: an identity or an ally (one the attack defeated has left play). */
var FRIENDLY_CHARACTER = query(["identity", "ally"]);
/**
* Setup of stages I and III: "The enemy team finds Cap's Shield and attaches it to Captain America." One Cap's Shield
* is in the set, so the find has nothing to decide and no prompt is shown (docs/phase7-wave10.md section 2.4, 3.5); a
* search shuffles the encounter deck after it (RRG 1.8 "Search", p. 39). The Shield is Permanent.
*/
var captainAmericaSetup = () => setup(selectCards("shield", oneCopyOf(encounterCards(["deck"], query("attachment", { name: CAPS_SHIELD_NAME })))), attachCard(chosen("shield"), theVillain), shuffleEncounterDeck());
/**
* Every stage: "Forced Response: After Cap's Shield is attached to Captain America, give him a tough status card."
* Heard for the Setup's attach, a card's "attach Cap's Shield to Captain America", and the Shield returning to him when
* its holder leaves play (MC56 p. 20, docs/phase7-wave10.md section 3.19); not for a Shield that was already on him.
*/
var captainAmericaForcedResponse = () => forcedResponse(on.cardAttached(query("attachment", { name: CAPS_SHIELD_NAME }), { to: "self" }), giveTough(theVillain));
/**
* Stages II and IV: "When Revealed: Deal each player an encounter card. Captain America cannot take damage this phase."
* The stage is revealed when the one before it is defeated, in the player phase, so the lasting effect covers the rest
* of that phase (the same card text as Captain Marvel's and Spider-Woman's, docs/phase7-wave10.md section 3.7).
*/
var advancedWhenRevealed$1 = () => whenRevealed(dealEncounterCard(eachPlayer), applyRuleUntil({
	kind: "cannotTakeDamage",
	target: CAPTAIN_AMERICA
}, "endOfPhase"));
/**
* Captain America, the Resistance leader (MC56 p. 3, docs/phase7-wave10.md section 2.4, 3.7, 3.17 to 3.19): a villain
* in a cooperative game; his four stages 56137 to 56140 (I and II standard, III and IV expert) and his encounter set
* 56143 to 56149 (set "Captain America").
*
* **Cap's Shield (56143)**: Permanent, "Attach to Captain America" (data). The holder gains retaliate 1 and attacks
* against the holder lose piercing, so a tough status card on the holder survives a piercing attack. Its Forced
* Response moves it: after a hero or the Captain America leader uses their ATK to attack and the holder takes damage,
* it attaches to the attacker. "Uses their ATK" is a basic attack, an attack whose damage reads the attacker's ATK, and
* every enemy attack, not a flat "deal 4 damage" attack ability (FFG ruling Dec 17, 2025, R2). The damage is the
* holder's damage taken, so a tough card or full prevention means no move, and overkill damage that reaches the holder
* moves it though he was not the target (FFG rulings Jan 11, 2026, R1 and R2; Jan 26, 2026, R3: overkill counts damage
* taken). A holder that leaves play sends the Shield back to Captain America by the rules, not by a script (MC56 p. 20,
* docs/phase7-wave10.md section 3.19).
*
* **Cap's Helmet (56144)**: attaches to Captain America (+1 SCH, data) who gains stalwart; its Hero Response needs 3
* resources of the same type. **Super-Soldier Serum (56145)**: +2 ATK (data); when he attacks, that attack gains
* overkill and the card is discarded at the end of it.
*
* **Shield Block (56146)**, **Shield Toss (56147)**, **Heroic Strike (56148)** and **Fearless Determination (56149)**
* move the Shield or hurt as printed. Fearless Determination is in play until its When Defeated resolves, so its amplify
* icon holds while Captain America activates (FFG ruling Jan 11, 2026, R1).
*
* Cards (8):
* - 56137 Captain America (villain)
* - 56143 Cap's Shield (attachment)
* - 56144 Cap's Helmet (attachment)
* - 56145 Super-Soldier Serum (attachment)
* - 56146 Shield Block (treachery)
* - 56147 Shield Toss (treachery)
* - 56148 Heroic Strike (treachery)
* - 56149 Fearless Determination (side_scheme)
*/
var LEADERS_CAPTAIN_AMERICA = defineAbilities({
	"56137.setup": captainAmericaSetup(),
	"56137.captain-america-forced-response": captainAmericaForcedResponse(),
	"56138.when-revealed": advancedWhenRevealed$1(),
	"56138.captain-america-forced-response": captainAmericaForcedResponse(),
	"56139.setup": captainAmericaSetup(),
	"56139.captain-america-forced-response": captainAmericaForcedResponse(),
	"56140.when-revealed": advancedWhenRevealed$1(),
	"56140.captain-america-forced-response": captainAmericaForcedResponse(),
	"56143.caps-shield-constant": constant(gainsKeywordX("retaliate", 1, { hostOfSelf: true }), attacksLoseKeywords(["piercing"], { target: { hostOfSelf: true } })),
	"56143.caps-shield-forced-response": forcedResponse(on.either(on.attacks(query("hero")), on.enemyAttacks(CAPTAIN_AMERICA)), { while: allOf(attackUsedAtk(), eventDamageTaken(host)) }, attachCard(self, eventSource)),
	"56144.caps-helmet-constant": constant(gainsKeyword({ name: "stalwart" }, HOST_VILLAIN$2)),
	"56144.caps-helmet-response": heroResponse(on.attacks(query("identity"), {
		basic: true,
		byYou: true,
		target: HOST_VILLAIN$2
	}), { cost: spendSameType(3) }, discard(self)),
	"56144.boost": boost(revealCard(self)),
	"56145.super-soldier-serum-forced-interrupt": forcedInterrupt(on.enemyAttacks("host"), modifyAttack({ keywords: ["overkill"] }), atEndOfAttack(discard(self))),
	"56145.boost": boost(revealCard(self)),
	"56146.when-revealed": whenRevealed(ifThen(SHIELD_ON_CAPTAIN_AMERICA, giveTough(theVillain), attachCard(SHIELD$2, theVillain)), giveBoostCard(theVillain)),
	"56147.when-revealed-alter-ego": whenRevealedAlterEgo(enemyScheme(theVillain)),
	"56147.when-revealed-hero": whenRevealedHero(ifThen(SHIELD_ON_CAPTAIN_AMERICA, dealDamage(2, each(query(["identity", "ally"], { controller: "you" }))), attachCard(SHIELD$2, theVillain))),
	"56148.when-revealed-alter-ego": whenRevealedAlterEgo(chooseTarget("lost", query(["ally", "upgrade"], { controller: "you" }), { chooser: firstPlayer }), discard(chosen("lost"))),
	"56148.when-revealed-hero": whenRevealedHero(enemyAttack(theVillain, {
		against: you,
		bind: "strike"
	}), ifThen(refMatches(chosen("strike.damaged"), FRIENDLY_CHARACTER), stun(chosen("strike.damaged")))),
	"56149.when-defeated": whenDefeated(attachCard(SHIELD$2, theVillain), enemyActivates(theVillain, { against: defeatingPlayer }))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. None. */
var LEADERS_CAPTAIN_AMERICA_SKIPPED = {};
// ../cards/src/wave10/cw/leaders/spider-woman.ts
var FINESSE = named("Finesse");
var SKILL$1 = "skill";
var SKILL_COUNTERS = countersOn(FINESSE, SKILL$1);
/** "A card you control" that has a printed cost: an ally, upgrade or support (an identity prints none). */
var CARDS_YOU_CONTROL = query([
	"ally",
	"upgrade",
	"support"
], { controller: "you" });
/** Inconspicuous's pool: the highest-cost of them that can leave play (RRG 1.8 "Permanent", p. 32). */
var HIGHEST_COST_YOU_CONTROL = theCardWithHighestCost(CARDS_YOU_CONTROL, { leavesPlay: true });
/**
* Setup of stages I and III: "The enemy team finds Finesse and attaches it to Spider-Woman." One Finesse is in the
* set, so the find has nothing to decide and no prompt is shown (docs/phase7-wave10.md section 3.5); a search shuffles
* the encounter deck after it (RRG 1.8 "Search", p. 39). Finesse is a permanent card: it never reaches a discard pile.
*/
var spiderWomanSetup = () => setup(selectCards("finesse", oneCopyOf(encounterCards(["deck"], query("attachment", { name: "Finesse" })))), attachCard(chosen("finesse"), theVillain), shuffleEncounterDeck());
/**
* "Forced Interrupt: When Spider-Woman attacks, she gets +1 ATK for each skill counter on Finesse for this attack.
* Remove each skill counter from Finesse." The bonus is the number counted as the interrupt resolves, before the
* counters go (a lasting `modifyStat` would read Finesse again when the attack is worked out, after the removal).
* It is the same on every stage.
*/
var spiderWomanForcedInterrupt = () => forcedInterrupt(on.enemyAttacks("self"), modifyAttack({ atkBonus: SKILL_COUNTERS }), removeEachCounterFrom(FINESSE, SKILL$1));
/**
* Stages II and IV: "When Revealed: Deal each player an encounter card. Spider-Woman cannot take damage this phase."
* The stage is revealed when the one before it is defeated, in the player phase, so the lasting effect covers the rest
* of that phase (the same card text as Captain America's, docs/phase7-wave10.md section 3.7).
*/
var advancedWhenRevealed = () => whenRevealed(dealEncounterCard(eachPlayer), applyRuleUntil({
	kind: "cannotTakeDamage",
	target: query("villain", { name: "Spider-Woman" })
}, "endOfPhase"));
/**
* Spider-Woman, the Resistance leader (MC56 p. 3, docs/phase7-wave10.md section 2.5, 3.7, 7.4): a villain in a
* cooperative game; her four stages 56168 to 56171 (I and II standard, III and IV expert) and her encounter set
* 56174 to 56179 (set "Spider-Woman").
*
* **Finesse (56174)**: Permanent (data). "Max 3 skill counters here" is a counter limit. Its Forced Interrupt hears
* every treachery revealed by anyone, before the treachery's own When Revealed, so a treachery that reads Finesse
* (Venom Blast) already counts the counter this reveal placed. Pheromones places a second one itself.
*
* **Spider-Woman's Forced Interrupt**: when she attacks (her activation or an attack a card makes her make), +1 ATK
* for this attack per skill counter, then every skill counter comes off.
*
* **Contaminant Immunity (56175)**: attaches to Spider-Woman (+1 SCH, data). A stun or confuse she would be given is
* replaced by this card's discard and a tough status card (Forced Interrupt, `wouldGainStatus`). Boost: it is revealed.
*
* **Venom Blast (56177)**: Hero: Spider-Woman attacks the revealing player; the keywords depend on how many skill
* counters her Forced Interrupt removes during that attack, which are the counters on Finesse when the attack starts
* (nothing else changes them between this effect and the interrupt). At least 1: ranged; 2: piercing; 3: overkill.
*
* **Inconspicuous (56178)**: the revealing player chooses; the first option needs a card with a printed cost under
* their control (RRG 1.8 "Choose (Option)", p. 12: an encounter card's option needs a valid target), a tie for the
* highest is broken by the first player. Boost: one more boost icon per status card on their identity.
*
* **Self-propelled Glide (56179)**: an attack's damage to Spider-Woman is reduced by the skill counters on Finesse,
* to nothing at most (acceleration icon and threat are data).
*
* Cards (7):
* - 56168 Spider-Woman (villain)
* - 56174 Finesse (attachment)
* - 56175 Contaminant Immunity (attachment)
* - 56176 Pheromones (treachery)
* - 56177 Venom Blast (treachery)
* - 56178 Inconspicuous (treachery)
* - 56179 Self-propelled Glide (side_scheme)
*/
var LEADERS_SPIDER_WOMAN = defineAbilities({
	"56168.setup": spiderWomanSetup(),
	"56168.spider-woman-forced-interrupt": spiderWomanForcedInterrupt(),
	"56169.when-revealed": advancedWhenRevealed(),
	"56169.spider-woman-forced-interrupt": spiderWomanForcedInterrupt(),
	"56170.setup": spiderWomanSetup(),
	"56170.spider-woman-forced-interrupt": spiderWomanForcedInterrupt(),
	"56171.when-revealed": advancedWhenRevealed(),
	"56171.spider-woman-forced-interrupt": spiderWomanForcedInterrupt(),
	"56174.finesse-constant": constant(counterLimit(SKILL$1, 3)),
	"56174.finesse-forced-interrupt": forcedInterrupt(on.encounterCardRevealed(query("treachery")), addCounters(SKILL$1, 1, self)),
	"56175.contaminant-immunity-forced-interrupt": forcedInterrupt(on.wouldGainStatus("host", ["stunned", "confused"]), { would: true }, instead(discard(self), giveTough(theVillain))),
	"56175.boost": boost(revealCard(self, you)),
	"56176.when-revealed": whenRevealed(stun(yourIdentity), confuse(yourIdentity), addCounters(SKILL$1, 1, FINESSE)),
	"56176.boost": boost(giveStatus(yourIdentity, "stunned", { bind: "stunned" }), ifThen(not(varAtLeast("stunned.amount")), confuse(yourIdentity))),
	"56177.when-revealed-alter-ego": whenRevealedAlterEgo(surge()),
	"56177.when-revealed-hero": whenRevealedHero(ifThen(valueAtLeast(SKILL_COUNTERS, 3), enemyAttack(theVillain, {
		against: you,
		keywords: [
			"ranged",
			"piercing",
			"overkill"
		]
	}), ifThen(valueAtLeast(SKILL_COUNTERS, 2), enemyAttack(theVillain, {
		against: you,
		keywords: ["ranged", "piercing"]
	}), ifThen(valueAtLeast(SKILL_COUNTERS, 1), enemyAttack(theVillain, {
		against: you,
		keywords: ["ranged"]
	}), enemyAttack(theVillain, { against: you }))))),
	"56178.when-revealed": whenRevealed(chooseOne(option("Discard the highest-cost card you control", { when: anyIn(HIGHEST_COST_YOU_CONTROL) }, bindTargets("highest", HIGHEST_COST_YOU_CONTROL), chooseTarget("burned", { inSlot: "highest" }, { chooser: firstPlayer }), discard(chosen("burned"))), option("Spider-Woman schemes", enemyScheme(theVillain)))),
	"56178.boost": boost(adjustBoostCount(sum(statusCount("stunned", yourIdentity), statusCount("confused", yourIdentity), statusCount("tough", yourIdentity)))),
	"56179.self-propelled-glide-forced-interrupt": forcedInterrupt(on.damage(query("villain", { name: "Spider-Woman" }), { fromAttack: true }), preventDamage(SKILL_COUNTERS))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. None. */
var LEADERS_SPIDER_WOMAN_SKIPPED = {};
// ../cards/src/wave10/cw/modular/mighty-avengers.ts
var AVENGER_MINION = query("minion", { trait: trait("AVENGER") });
/**
* Modular encounter set `mighty_avengers` (Civil War, Registration side; docs/phase7-wave10.md sections 3.9, 3.12 and
* 3.23). Toughness, Teamwork (Avenger), Retaliate 1, Hinder 1[per_hero] and the boost stars and icons are data.
*
* **Yellowjacket (56073)**: the title is the erratum's (RRG 1.8 p. 70; the data has the current title). It shares its
* title with the ally 56019, but the ally prints a subtitle and the minion does not, so neither blocks the other under
* the unique rule (RRG 1.8 "Unique Icon", pp. 45-46). When Revealed and Boost: the enemy leader is given a tough
* status card.
*
* **Wasp (56074)**: 1 threat on the main scheme, revealed or as a boost card. Teamwork is data.
*
* **U.S. Agent (56075)**: 1 damage to your identity, revealed or as a boost card (the activated player's, as a boost).
*
* **Mighty Avengers (56076)**: When Revealed resolves the When Revealed ability of each minion in play, and counts how
* many resolved; with none, the card gains surge. A minion's incite and surge are When Revealed abilities and count
* as resolved (FFG ruling, September 22, 2026; owner decision 2026-10-20, revising docs/phase7-wave4.md §4 Q23);
* other keywords (Toughness) are not, and do not count.
*
* **Earth's Mightiest Heroes (56077)**: each Avenger minion gains the printed keywords of each other Avenger minion
* (docs/phase7-wave10.md section 3.12): Retaliate 1 is live at once; Toughness, Quickstrike and
* Teamwork only act as a minion enters play.
*
* Cards (5):
* - 56073 Yellowjacket (minion)
* - 56074 Wasp (minion)
* - 56075 U.S. Agent (minion)
* - 56076 Mighty Avengers (treachery)
* - 56077 Earth's Mightiest Heroes (side_scheme)
*/
var MODULAR_MIGHTY_AVENGERS = defineAbilities({
	"56073.when-revealed": whenRevealed(giveTough(enemyLeader)),
	"56073.boost": boost(giveTough(enemyLeader)),
	"56074.when-revealed": whenRevealed(placeThreat(1, theMainScheme)),
	"56074.boost": boost(placeThreat(1, theMainScheme)),
	"56075.when-revealed": whenRevealed(dealDamage(1, yourIdentity)),
	"56075.boost": boost(dealDamage(1, yourIdentity)),
	"56076.when-revealed": whenRevealed(resolveWhenRevealedOf(each(query("minion")), { bind: "revealed" }), ifThen(not(varAtLeast("revealed.count")), surge())),
	"56077.earths-mightiest-heroes-constant": constant(gainsKeywordsOf(AVENGER_MINION, AVENGER_MINION))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. Delete a line as its ref is scripted. */
var MODULAR_MIGHTY_AVENGERS_SKIPPED = {};
// ../cards/src/wave10/cw/modular/the-initiative.ts
var AVENGER$2 = trait("AVENGER");
/** The minion a Drafted is attached to ("attached minion"). */
var HOST_MINION$2 = query("minion", { hostOfSelf: true });
/**
* Modular encounter set `the_initiative` (Civil War, Registration side; docs/phase7-wave10.md section 3.23). Guard,
* Quickstrike, Hinder 1[per_hero] and the crisis icon are data keywords and data fields.
*
* **Doc Samson (56078)** and **Hellcat (56079)**: the status the text gives is read before the card's own status is
* given, so "if you were already confused / stunned" looks at the player's identity as it was (the same shape as Bomb
* Scare and False Alarm). Doc Samson: confused, and 2 threat on the main scheme if already confused. Hellcat: stunned,
* and 2 indirect damage (divided by the player among the characters they control) if already stunned. Each Boost
* gives the status alone.
*
* **Drafted (56080)**: the attached minion gets +2 hit points and the Avenger trait. When Revealed, in a cooperative
* game: cards are discarded from the encounter deck until a minion is discarded, that minion is revealed, then Drafted
* is attached to it. The competitive sentence is the true branch of `inCompetitiveMode()` and is never resolved here
* (docs/phase7-wave10.md section 3.4); it has no attach data of its own, so the card attaches through this When
* Revealed (RRG 1.8 "Reveal", p. 38, step 2). A minion that does not enter play (the unique rule discards it) takes no
* Drafted, which is then discarded (RRG 1.8 "Attach To", p. 8).
*
* **Mighty Avengers (56081)**: the "When Revealed" ability of each minion in play is resolved, a minion's incite and
* surge included (FFG ruling, September 22, 2026; owner decision 2026-10-20, revising docs/phase7-wave4.md §4 Q23,
* section 3.56); with none resolved the card gains surge.
*
* **The Fifty State Initiative (56082)**: When Defeated: each Avenger minion in the encounter discard pile is shuffled
* into the encounter deck.
*
* Cards (5):
* - 56078 Doc Samson (minion)
* - 56079 Hellcat (minion)
* - 56080 Drafted (attachment)
* - 56081 Mighty Avengers (treachery)
* - 56082 The Fifty State Initiative (side_scheme)
*/
/** "A minion engaged with them" (Drafted 56080): engaged with a player of the enemy team, on their side of the table. */
var MINION_ENGAGED_WITH_THE_ENEMY_TEAM = query("minion", {
	engagedWithPlayer: enemyTeam,
	anyGameArea: true
});
var MODULAR_THE_INITIATIVE = defineAbilities({
	"56078.when-revealed": whenRevealed(ifThen(hasStatus(yourIdentity, "confused"), placeThreat(2, theMainScheme)), confuse(yourIdentity)),
	"56078.boost": boost(confuse(yourIdentity)),
	"56079.when-revealed": whenRevealed(ifThen(hasStatus(yourIdentity, "stunned"), dealIndirectDamage(you, 2)), stun(yourIdentity)),
	"56079.boost": boost(stun(yourIdentity)),
	"56080.drafted-constant": constant(gets("hp", 2, HOST_MINION$2), gainsTrait(AVENGER$2, HOST_MINION$2)),
	"56080.when-revealed": whenRevealed(ifThen(allOf(inCompetitiveMode(), exists(MINION_ENGAGED_WITH_THE_ENEMY_TEAM)), [
		chooseTarget("drafted", MINION_ENGAGED_WITH_THE_ENEMY_TEAM, { chooser: enemyTeamChooses }),
		attachCard(self, chosen("drafted")),
		engage(chosen("drafted"), you)
	], [
		discardEncounterUntil(query("minion"), "found"),
		revealCard(chosen("found")),
		attachCard(self, chosen("found"))
	])),
	"56081.when-revealed": whenRevealed(resolveWhenRevealedOf(each(query("minion")), { bind: "resolved" }), ifThen(not(varAtLeast("resolved.count")), surge())),
	"56082.when-defeated": whenDefeated(moveCards(encounterCards(["discard"], query("minion", { trait: AVENGER$2 })), "encounterDeckShuffle"))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. Delete a line as its ref is scripted. */
var MODULAR_THE_INITIATIVE_SKIPPED = {};
// ../cards/src/wave10/cw/modular/maria-hill.ts
var MARIA_HILL = "Maria Hill";
var DECOY = "Life Model Decoy";
/** The enemy a Life Model Decoy is attached to ("attached character"). */
var HOST_ENEMY$1 = query("enemy", { hostOfSelf: true });
/**
* Modular encounter set `maria_hill_modular` (Civil War, Registration side; docs/phase7-wave10.md section 3.23).
* Retaliate 2, Hinder 1[per_hero], the hazard icon and Life Model Decoy's attach hosts (a minion or the enemy leader)
* are data.
*
* **Maria Hill (56083)**: When Revealed: a copy of Life Model Decoy from the encounter deck or discard pile is
* attached to her, then the encounter deck is shuffled (RRG 1.8 "Search", p. 39). The copies are identical, so
* "the enemy team searches" has nothing to decide and no prompt is shown (docs/phase7-wave10.md section 3.5: one
* candidate, no prompt). Limit 1 per character: she takes no second one.
*
* **Life Model Decoy (56084)**: "The enemy team attaches this card to a minion or their leader. (Limit 1 per
* character.)" is all data, so its ref is an empty `constant()`: the host (`attachesTo`: a minion or the enemy leader,
* which cooperatively is the villain; owner's answer to question 13 = A, 2026-10-11), the limit
* (`playRestrictions.maxPerHost`: a character holding a copy is not a legal host; RRG 1.8 "Max, Maximum", p. 28) and
* the chooser (`hostChosenBy`: several hosts are the first player's choice in a prompt marked as the enemy team's;
* owner's answer to question 6 = A). With no legal host it is discarded (RRG 1.8 "Attach To", p. 8). The attached
* enemy gains stalwart. Forced Interrupt: when it would take damage from an attack, that damage is prevented and this
* card is discarded.
*
* **Executive Order (56085)**: When Revealed: 2 threat on each scheme; surge when Maria Hill is in play. Boost: three
* more boost icons when Maria Hill is in play.
*
* **S.H.I.E.L.D. Helicarrier (56086)**: When Defeated: the player who defeated it deals 1 damage to each character they
* control and to each minion engaged with them (the scheme is gone, so a defeat by no player deals none).
*
* Cards (4):
* - 56083 Maria Hill (minion)
* - 56084 Life Model Decoy (attachment)
* - 56085 Executive Order (treachery)
* - 56086 S.H.I.E.L.D. Helicarrier (side_scheme)
*/
var MODULAR_MARIA_HILL = defineAbilities({
	"56083.when-revealed": whenRevealed(selectCards("decoy", oneCopyOf(encounterCards(["deck", "discard"], query("attachment", { name: DECOY })))), ifThen(not(exists(query("minion", {
		name: MARIA_HILL,
		hasAttachment: query("attachment", { name: DECOY })
	}))), attachCard(chosen("decoy"), self)), shuffleEncounterDeck()),
	"56084.life-model-decoy-constant": constant(),
	"56084.life-model-decoy-constant-2": constant(gainsKeyword({ name: "stalwart" }, HOST_ENEMY$1)),
	"56084.life-model-decoy-forced-interrupt": forcedInterrupt(on.damage("host", { fromAttack: true }), preventDamage(), discard(self)),
	"56085.when-revealed": whenRevealed(placeThreat(2, each(query("scheme"))), ifThen(inPlay(MARIA_HILL), surge())),
	"56085.boost": boost(ifThen(inPlay(MARIA_HILL), adjustBoostCount(3))),
	"56086.when-defeated": whenDefeated(dealDamage(1, each(query("character", { controlledBy: defeatingPlayer })), { by: defeatingPlayer }), dealDamage(1, each(query("minion", { engagedWithPlayer: defeatingPlayer })), { by: defeatingPlayer }))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. Delete a line as its ref is scripted. */
var MODULAR_MARIA_HILL_SKIPPED = {};
// ../cards/src/wave10/cw/modular/defenders.ts
var MINION$4 = query("minion");
/**
* "Stun your leader. Otherwise, you are stunned." (MC56 p. 6: an ability that refers to "your leader" cannot be resolved
* in a cooperative game, where the "Otherwise" sentence resolves instead; the leader is read, not the game mode.)
*/
var stunYourLeaderOtherwiseYou$1 = ifThen(valueAtLeast(refCount(yourLeader), 1), stun(yourLeader), stun(yourIdentity));
var confuseYourLeaderOtherwiseYou$1 = ifThen(valueAtLeast(refCount(yourLeader), 1), confuse(yourLeader), confuse(yourIdentity));
/**
* **Street Defenders** (56187; the same card is 56192 in Hell's Kitchen, docs/phase7-wave10.md section 1.8): When
* Revealed: each minion activates against the player it is engaged with, none of them given a boost card. Otherwise
* (no minion in play), the enemy leader activates against you, also with no boost card ("it" is whichever enemy
* activates). Exported as one definition for the Hell's Kitchen module to register under 56192.
*/
var STREET_DEFENDERS = whenRevealed(ifThen(exists(MINION$4), enemyActivates(each(MINION$4), { noBoost: true }), enemyActivates(enemyLeader, {
	against: you,
	noBoost: true
})));
/**
* Modular encounter set `defenders` (Civil War, Resistance side; docs/phase7-wave10.md sections 3.6 and 3.23). Hinder
* 1[per_hero] on The Defenders is a data keyword.
*
* **Luke Cage (56184)** and **Jessica Jones (56185)**: When Revealed and Boost: stun (confuse) your leader; otherwise
* you are stunned (confused). A boost "you" is the player the activation is against. Cooperatively there is no
* "your leader", so the player takes the status.
*
* **Protect the Innocent (56186)**: the enemy leader's tough status is read first; every minion and then the enemy
* leader are given a tough status card, and this card gains surge if the leader was already tough.
*
* **The Defenders (56188)**: each minion gains guard while it is in play.
*
* Cards (5):
* - 56184 Luke Cage (minion)
* - 56185 Jessica Jones (minion)
* - 56186 Protect the Innocent (treachery)
* - 56187 Street Defenders (treachery)
* - 56188 The Defenders (side_scheme)
*/
var MODULAR_DEFENDERS = defineAbilities({
	"56184.when-revealed": whenRevealed(stunYourLeaderOtherwiseYou$1),
	"56184.boost": boost(stunYourLeaderOtherwiseYou$1),
	"56185.when-revealed": whenRevealed(confuseYourLeaderOtherwiseYou$1),
	"56185.boost": boost(confuseYourLeaderOtherwiseYou$1),
	"56186.when-revealed": whenRevealed(ifThen(hasStatus(enemyLeader, "tough"), surge()), giveTough(enemyLeader), giveTough(each(MINION$4))),
	"56187.when-revealed": STREET_DEFENDERS,
	"56188.the-defenders-constant": constant(gainsKeyword({ name: "guard" }, MINION$4))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. Delete a line as its ref is scripted. */
var MODULAR_DEFENDERS_SKIPPED = {};
// ../cards/src/wave10/cw/modular/dangerous-recruits.ts
var MINION$3 = query("minion");
/**
* Modular encounter set `dangerous_recruits` (Civil War, Registration side; docs/phase7-wave10.md sections 3.6, 3.10
* and 3.23). Hinder 1[per_hero] on Dangerous Recruits is a data keyword. In a cooperative game there is no "your
* leader" (MC56 p. 6), so each "Otherwise" sentence resolves; the sentence about your leader is written in full as a
* competitive-only marker.
*
* **Venom (56087)**: his attacks gain piercing. When Revealed: "Venom attacks your leader" has no leader to attack
* cooperatively, so he activates against you (a minion, so no boost card).
*
* **Bullseye (56088)**: When Revealed: "The enemy team discards an attachment from your leader" does nothing
* cooperatively; you discard an upgrade you control (your choice; none, nothing).
*
* **Justice Like Lightning (56089)**: the same text as Street Defenders (56187 and 56192), the one shared definition.
*
* **Excessive Force (56090)**: When Revealed: 1 threat on the main scheme for each minion in play; with no minion in
* play it gains surge. Boost: "The enemy leader attacks your leader" has no leader to attack and does nothing.
*
* **Dangerous Recruits (56091)**: Forced Interrupt: a defeated minion is given to the enemy leader as a facedown boost
* card instead of going to the discard pile; it is turned up at the leader's next activation (RRG 1.8 "Boost, Boost
* Icon", p. 11). A minion's own When Defeated resolves first (RRG 1.8 "When Defeated Abilities", p. 48). A non-villainous
* minion gets no boost card of its own, but is still given to the leader.
*
* Cards (5):
* - 56087 Venom (minion)
* - 56088 Bullseye (minion)
* - 56089 Justice Like Lightning (treachery)
* - 56090 Excessive Force (treachery)
* - 56091 Dangerous Recruits (side_scheme)
*/
/** "An attachment from your leader": on the other side of the table, which the card names (MC56 p. 16). */
var ATTACHMENT_ON_YOUR_LEADER = query("attachment", {
	host: yourLeader,
	anyGameArea: true,
	withoutKeyword: "permanent"
});
/** Whether "your leader" is in play: none in a cooperative game (MC56 p. 6), nor once it has left play. */
var YOUR_LEADER_IN_PLAY$1 = valueAtLeast(refCount(yourLeader), 1);
var MODULAR_DANGEROUS_RECRUITS = defineAbilities({
	"56087.venom-constant": constant(attacksGainKeywords(["piercing"], { attacker: { self: true } })),
	"56087.when-revealed": whenRevealed(ifThen(allOf(inCompetitiveMode(), YOUR_LEADER_IN_PLAY$1), [enemyAttacksEnemy(self, yourLeader, { boost: true })], enemyActivates(self, { against: you }))),
	"56088.when-revealed": whenRevealed(ifThen(exists(ATTACHMENT_ON_YOUR_LEADER), [chooseTarget("attachment", ATTACHMENT_ON_YOUR_LEADER, { chooser: enemyTeamChooses }), discard(chosen("attachment"))], [chooseTarget("upgrade", query("upgrade", { controller: "you" }), { chooser: firstPlayer }), discard(chosen("upgrade"))])),
	"56089.when-revealed": STREET_DEFENDERS,
	"56090.when-revealed": whenRevealed(ifThen(exists(MINION$3), placeThreat(countOf(MINION$3), theMainScheme), surge())),
	"56090.boost": boost(atEndOfActivation(enemyAttacksEnemy(enemyLeader, yourLeader, { boost: "held" }))),
	"56091.dangerous-recruits-forced-interrupt": forcedInterrupt(on.defeated(query("minion")), setDefeatDestination(boostCardOf(enemyLeader)))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. Delete a line as its ref is scripted. */
var MODULAR_DANGEROUS_RECRUITS_SKIPPED = {};
// ../cards/src/wave10/cw/modular/cape-killer.ts
/** The trait the Civil War cards give heroes and identities; the engine reads it off the granting constant. */
var UNREGISTERED = trait("UNREGISTERED");
var SHIELD$1 = trait("S.H.I.E.L.D.");
/** An Unregistered identity that can be exhausted: a ready one (RRG 1.8 "Exhaust", p. 19). */
var READY_UNREGISTERED_IDENTITY = query("identity", {
	trait: UNREGISTERED,
	exhausted: false
});
/** A copy of Unregistered Super, whichever of its two printings (56106 or 56114; docs/phase7-wave10.md section 1.8). */
var UNREGISTERED_SUPER = query("obligation", { name: "Unregistered Super" });
/**
* "The enemy team searches the encounter deck and discard pile for a copy of Unregistered Super and deals it to
* `player` as a facedown encounter card." The two printings (56106, 56114) are one card and the copies are identical,
* so "the enemy team searches" has nothing to decide and no prompt is shown (docs/phase7-wave10.md section 3.5: where
* the candidates are copies of one card there is no prompt, as for Maria Hill's Life Model Decoy). The first match is
* dealt. The searched decks are shuffled after (RRG 1.8 "Search", p. 39), also when no copy is left. Shared with
* Heroes for Hire (56116).
*/
var dealUnregisteredSuperTo = (player) => [
	selectCards("found", oneCopyOf(encounterCards(["deck", "discard"], UNREGISTERED_SUPER))),
	dealAsEncounterCard(chosen("found"), player),
	shuffleEncounterDeck()
];
/**
* **Unregistered Super (56106; the same card is 56114 in Heroes for Hire, docs/phase7-wave10.md section 1.8)**: an
* obligation that stays in the revealing player's area. Its constant gives that player's identity the Unregistered
* trait, the grant the main scheme Hunting Rebel Heroes' "another card is revealed that gives heroes the trait" hears
* (section 3.16). Alter-Ego Action: discard an identity-specific card from your hand (RRG 1.8 "Identity-Specific
* Card", p. 23) to discard this card. It prints an acceleration icon too, which is card data. Exported as the two
* shared definitions for the Heroes for Hire module to register under 56114.
*/
var UNREGISTERED_SUPER_CONSTANT = constant(gainsTrait(UNREGISTERED, YOUR_IDENTITY));
var UNREGISTERED_SUPER_ACTION = alterEgoAction({ cost: discardFromHandCost(1, 1, void 0, ofClassification("identitySpecific")) }, discardThisObligation);
/**
* Modular encounter set `cape_killer` (Civil War, Registration side; docs/phase7-wave10.md sections 3.5, 3.16 and
* 3.23).
*
* **Cape-Killer (56105)**: Quickstrike is data. Forced Interrupt: when he attacks you and your identity has the
* Unregistered trait, +2 ATK for that attack (an attack is always against an identity).
*
* **Bring Them In (56107)**: When Revealed: each Unregistered identity (every player's) is exhausted. "Otherwise" the
* enemy team deals you a copy of Unregistered Super: when the first sentence "cannot at least partially resolve" (RRG
* 1.8 "Otherwise", p. 31). "An exhausted card cannot be exhausted again until it is ready" (RRG 1.8 "Exhaust", p. 19),
* and an effect that cannot affect its target does not resolve (RRG 1.8 FAQ, p. 57, Superhuman Strength against an
* enemy "already stunned"). So the sentence resolves only when at least one Unregistered identity is ready: with none
* Unregistered, or with every Unregistered identity already exhausted, the copy is dealt. One ready and one exhausted
* is a partial resolution, and no copy is dealt.
*
* **Arrest Order (56108)**: When Defeated: the defeating player is dealt the topmost S.H.I.E.L.D. minion of the
* encounter discard pile (the newest-first array's first match) as a facedown encounter card.
*
* Cards (4):
* - 56105 Cape-Killer (minion)
* - 56106 Unregistered Super (obligation)
* - 56107 Bring Them In (treachery)
* - 56108 Arrest Order (side_scheme)
*/
var MODULAR_CAPE_KILLER = defineAbilities({
	"56105.cape-killer-forced-interrupt": forcedInterrupt(on.enemyAttacks("self", { againstYou: true }), ifThen(youHaveTrait(UNREGISTERED), modifyAttack({ atkBonus: 2 }))),
	"56106.unregistered-super-constant": UNREGISTERED_SUPER_CONSTANT,
	"56106.unregistered-super-action": UNREGISTERED_SUPER_ACTION,
	"56107.when-revealed": whenRevealed(ifThen(exists(READY_UNREGISTERED_IDENTITY), exhaust(each(READY_UNREGISTERED_IDENTITY)), dealUnregisteredSuperTo(you))),
	"56108.when-defeated": whenDefeated(selectCards("minion", encounterCards(["discard"], query("minion", { trait: SHIELD$1 }), { topmostOnly: true })), dealAsEncounterCard(chosen("minion"), defeatingPlayer))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. Delete a line as its ref is scripted. */
var MODULAR_CAPE_KILLER_SKIPPED = {};
// ../cards/src/wave10/cw/modular/martial-law.ts
var SHIELD_MINION = query("minion", { trait: trait("S.H.I.E.L.D.") });
/**
* Modular encounter set `martial_law` (Civil War, Registration side; docs/phase7-wave10.md section 3.23). Hinder
* 1[per_hero] on S.H.I.E.L.D. Patrol is a data keyword.
*
* **S.H.I.E.L.D. Soldier (56109)**: When Revealed: the topmost S.H.I.E.L.D. minion in the encounter discard pile (the
* most recently discarded) is put into play engaged with the revealing player; nothing happens when there is none.
* Boost: this boost card itself is put into play engaged with the activated player.
*
* **Rapid Response (56110)**: When Revealed: cards are discarded from the encounter deck until a minion is discarded;
* in alter-ego form the main scheme gets threat equal to that minion's SCH, in hero form the hero is dealt damage equal
* to its ATK (the printed values; the minion is in the discard pile, RRG 1.8 "Printed", p. 35).
*
* **S.H.I.E.L.D. Patrol (56111)**: each minion gains guard while it is in play.
*
* Cards (3):
* - 56109 S.H.I.E.L.D. Soldier (minion)
* - 56110 Rapid Response (treachery)
* - 56111 S.H.I.E.L.D. Patrol (side_scheme)
*/
var MODULAR_MARTIAL_LAW = defineAbilities({
	"56109.when-revealed": whenRevealed(selectCards("topmost", encounterCards(["discard"], SHIELD_MINION, { topmostOnly: true })), putIntoPlay(chosen("topmost"), you)),
	"56109.boost": boost(putIntoPlay(self, you)),
	"56110.when-revealed": whenRevealed(discardEncounterUntil(query("minion"), "found"), ifThen(isAlterEgo(), placeThreat(printedStatOf(chosen("found"), "sch"), theMainScheme), dealDamage(printedStatOf(chosen("found"), "atk"), yourIdentity))),
	"56111.shield-patrol-constant": constant(gainsKeyword({ name: "guard" }, query("minion")))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. Delete a line as its ref is scripted. */
var MODULAR_MARTIAL_LAW_SKIPPED = {};
// ../cards/src/wave10/cw/modular/heroes-for-hire.ts
/**
* "Discard 1 card from your hand (at random if you have the Unregistered trait)": the card is bound to slot `card`
* (nothing when the hand is empty). Shared with Paladin (56117), Bounty Hunting (56115, 56119) and its readers.
*/
var discardOneFromHand = () => [ifThen(youHaveTrait(UNREGISTERED), selectCards("card", zone("hand", you, { random: 1 })), chooseCards("card", zone("hand", you), {
	min: 1,
	max: 1
})), moveCards(cards(chosen("card")), "discard")];
/**
* **Bounty Hunting (56115; the same card is 56119 in Paladin's set, docs/phase7-wave10.md section 1.8)**: When
* Revealed: the discarded card's printed resource icons (a wild icon counts as one) are the threat placed on the main
* scheme; an empty hand discards nothing and places none. Exported for the Paladin module to register under 56119.
*/
var BOUNTY_HUNTING = whenRevealed(discardOneFromHand(), placeThreat(totalPrintedResources(chosen("card")), theMainScheme));
var AN_ALLY_YOU_CONTROL$1 = query("ally", { controller: "you" });
var AN_UPGRADE_YOU_CONTROL = query("upgrade", { controller: "you" });
/**
* Modular encounter set `heroes_for_hire` (Civil War, Registration side; docs/phase7-wave10.md sections 3.5, 3.16 and
* 3.23). Hinder 1[per_hero] on Heroes for Hire is a data keyword.
*
* **Colleen Wing (56112)** and **Shang-Chi (56113)**: When Revealed: you choose an ally (an upgrade) you control, or
* the first player does for the enemy team when you have the Unregistered trait (owner's answer to question 6 = A);
* it is discarded. With none, nothing happens.
*
* **Unregistered Super (56114)**: the same card as 56106, the one shared definition (see `cape-killer.ts`).
*
* **Bounty Hunting (56115)**: see `BOUNTY_HUNTING`.
*
* **Heroes for Hire (56116)**: When Defeated: the enemy team deals the defeating player a copy of Unregistered Super.
*
* Cards (5):
* - 56112 Colleen Wing (minion)
* - 56113 Shang-Chi (minion)
* - 56114 Unregistered Super (obligation)
* - 56115 Bounty Hunting (treachery)
* - 56116 Heroes for Hire (side_scheme)
*/
var MODULAR_HEROES_FOR_HIRE = defineAbilities({
	"56112.when-revealed": whenRevealed(ifThen(youHaveTrait(UNREGISTERED), chooseTarget("ally", AN_ALLY_YOU_CONTROL$1, { chooser: enemyTeamChooses }), chooseTarget("ally", AN_ALLY_YOU_CONTROL$1)), discard(chosen("ally"))),
	"56113.when-revealed": whenRevealed(ifThen(youHaveTrait(UNREGISTERED), chooseTarget("upgrade", AN_UPGRADE_YOU_CONTROL, { chooser: enemyTeamChooses }), chooseTarget("upgrade", AN_UPGRADE_YOU_CONTROL)), discard(chosen("upgrade"))),
	"56114.unregistered-super-constant": UNREGISTERED_SUPER_CONSTANT,
	"56114.unregistered-super-action": UNREGISTERED_SUPER_ACTION,
	"56115.when-revealed": BOUNTY_HUNTING,
	"56116.when-defeated": whenDefeated(dealUnregisteredSuperTo(defeatingPlayer))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. Delete a line as its ref is scripted. */
var MODULAR_HEROES_FOR_HIRE_SKIPPED = {};
// ../cards/src/wave10/cw/modular/paladin.ts
/**
* Modular encounter set `paladin` (Civil War, Registration side; docs/phase7-wave10.md sections 3.16 and 3.23).
* Quickstrike and Toughness on Paladin and Hinder 1[per_hero] on Government Contractor are data keywords.
*
* **Paladin (56117)**: When Revealed: discard 1 card from your hand, at random if you have the Unregistered trait.
*
* **Paladin's Pistol (56118)**: "Attach to Paladin. Otherwise, attach to the enemy leader." and its +2 ATK are card
* data (an `ifAble` host); the ref scripts only the Forced Interrupt: when the attached character attacks, that
* attack gains ranged and overkill, and this card is discarded at the end of that attack.
*
* **Bounty Hunting (56119)**: the same card as 56115, the one shared definition (see `heroes-for-hire.ts`).
*
* **Government Contractor (56120)**: while it is in play every identity has the Unregistered trait (the grant the
* main scheme Hunting Rebel Heroes hears when this card is revealed, docs/phase7-wave10.md section 3.16).
*
* Cards (4):
* - 56117 Paladin (minion)
* - 56118 Paladin's Pistol (attachment)
* - 56119 Bounty Hunting (treachery)
* - 56120 Government Contractor (side_scheme)
*/
var MODULAR_PALADIN = defineAbilities({
	"56117.when-revealed": whenRevealed(discardOneFromHand()),
	"56118.paladins-pistol-forced-interrupt": forcedInterrupt(on.enemyAttacks("host"), modifyAttack({ keywords: ["ranged", "overkill"] }), atEndOfAttack(discard(self))),
	"56119.when-revealed": BOUNTY_HUNTING,
	"56120.government-contractor-constant": constant(gainsTrait(UNREGISTERED, query("identity")))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. Delete a line as its ref is scripted. */
var MODULAR_PALADIN_SKIPPED = {};
// ../cards/src/wave10/cw/modular/new-avengers.ts
/**
* Teamwork's "When Defeated: Give this card to the enemy leader as a facedown boost card." (Falcon, Hercules and
* Goliath here; docs/phase7-wave10.md section 3.10), one definition for the three. The defeated minion leaves play as
* defeated and is held facedown by the enemy leader, and is turned up as a boost card at the leader's next activation
* (RRG 1.8 "Boost, Boost Icon", p. 11), in addition to the one dealt then.
*/
var GIVEN_TO_THE_ENEMY_LEADER$1 = whenDefeated(setDefeatDestination(boostCardOf(enemyLeader)));
/**
* Question 10 of docs/phase7-wave10.md section 4.0 (owner, 2026-10-11): when Freedom Fighters resolves a minion's Boost
* ability, "this card gains [boost][boost]" (Falcon, Hercules, Goliath) does `"nothing"` (answer A: the minion in play
* is not a boost card of the activation). Changing this to `"joinActivation"` (answer B: the icons are added to the
* activation Freedom Fighters is boosting) is the whole switch; the Boost definition below reads it.
*/
var FREEDOM_FIGHTERS_BORROWED_ICONS = "nothing";
/** "When Revealed: Resolve the 'Boost' ability of each minion in play. If no 'Boost' abilities were resolved this way, this card gains surge." */
var FREEDOM_FIGHTERS_WHEN_REVEALED = whenRevealed(resolveBoostAbilitiesOf(each(query("minion")), { bind: "boosts" }), ifThen(not(varAtLeast("boosts.count")), surge()));
/** "Boost: Resolve the 'Boost' ability of each minion engaged with you." `icons` is question 10's option (a test builds B with it). */
var freedomFightersBoost = (icons = FREEDOM_FIGHTERS_BORROWED_ICONS) => boost(resolveBoostAbilitiesOf(each(query("minion", { engagedWith: "you" })), { borrowedBoostIcons: icons }));
/** Freedom Fighters' Boost with the constant's answer. */
var FREEDOM_FIGHTERS_BOOST = freedomFightersBoost();
/**
* Modular encounter set `new_avengers` (Civil War, Resistance side; docs/phase7-wave10.md sections 3.9, 3.10, 3.11 and
* 3.23). Teamwork (Avenger), Hinder 1[per_hero], the boost stars and the hazard icon are data.
*
* **Falcon (56150)**, **Hercules (56151)**, **Goliath (56152)**: When Defeated gives the card to the enemy leader as a
* facedown boost card. None has Victory, so none goes to the victory display. Each Boost reads the status before it
* gives its own, so "if you were already confused / stunned" (Goliath: "if they were already tough") looks at the
* state before the card's own status is given (the same shape as Doc Samson and Hellcat); then the card gains two boost
* icons for the count it is boosting.
*
* **Freedom Fighters (56153, and 56157 in Secret Avengers: one card, one definition)**: When Revealed resolves the
* Boost ability of each minion in play and counts how many resolved (a minion with no Boost ability does not count);
* with none, the card gains surge. Its Boost resolves the Boost ability of each minion engaged with the player the
* activation is against. Both use `resolveBoostAbilitiesOf` (section 3.11); the icons a borrowed ability gains follow
* `FREEDOM_FIGHTERS_BORROWED_ICONS`.
*
* **New Avengers (56154)**: When Defeated: each minion in the encounter discard pile is shuffled into the encounter
* deck.
*
* Cards (5):
* - 56150 Falcon (minion)
* - 56151 Hercules (minion)
* - 56152 Goliath (minion)
* - 56153 Freedom Fighters (treachery)
* - 56154 New Avengers (side_scheme)
*/
var MODULAR_NEW_AVENGERS = defineAbilities({
	"56150.when-defeated": GIVEN_TO_THE_ENEMY_LEADER$1,
	"56150.boost": boost(ifThen(hasStatus(yourIdentity, "confused"), adjustBoostCount(2)), confuse(yourIdentity)),
	"56151.when-defeated": GIVEN_TO_THE_ENEMY_LEADER$1,
	"56151.boost": boost(ifThen(hasStatus(yourIdentity, "stunned"), adjustBoostCount(2)), stun(yourIdentity)),
	"56152.when-defeated": GIVEN_TO_THE_ENEMY_LEADER$1,
	"56152.boost": boost(ifThen(hasStatus(enemyLeader, "tough"), adjustBoostCount(2)), giveTough(enemyLeader)),
	"56153.when-revealed": FREEDOM_FIGHTERS_WHEN_REVEALED,
	"56153.boost": FREEDOM_FIGHTERS_BOOST,
	"56154.when-defeated": whenDefeated(moveCards(encounterCards(["discard"], query("minion")), "encounterDeckShuffle"))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. Delete a line as its ref is scripted. */
var MODULAR_NEW_AVENGERS_SKIPPED = {};
// ../cards/src/wave10/cw/modular/secret-avengers.ts
/**
* Teamwork's "When Defeated: Give this card to the enemy leader as a facedown boost card." (Black Panther and
* Spectrum here; docs/phase7-wave10.md section 3.10), the same definition New Avengers' three minions use. The
* defeated minion is held facedown by the enemy leader and is turned up as a boost card at the leader's next
* activation (RRG 1.8 "Boost, Boost Icon", p. 11).
*/
var GIVEN_TO_THE_ENEMY_LEADER = whenDefeated(setDefeatDestination(boostCardOf(enemyLeader)));
var AN_ALLY_YOU_CONTROL = query("ally", { controller: "you" });
/** The ally Switching Sides discarded, once a player of the enemy team has put it into play (on either side). */
var THE_DISCARDED_ALLY_IN_PLAY = query("ally", {
	inSlot: "ally",
	anyGameArea: true
});
var UNDER_THEIR_CONTROL = { controllerStated: true };
/**
* "May spend resources equal to that ally's cost to put it into play under their control", for the player of the enemy
* team being offered it (`thatPlayer`). A cost of 0 asks only whether they take it.
*/
var STEAL = ifThen(valueAtMost(printedCostOf(chosen("ally")), 0), chooseOneBy(thatPlayer, option("Put it into play under your control", putIntoPlay(chosen("ally"), thatPlayer, UNDER_THEIR_CONTROL)), option("Decline")), [spendResources({ generic: 1 }, "switched", thatPlayer, { times: printedCostOf(chosen("ally")) }), ifThen(made("switched"), putIntoPlay(chosen("ally"), thatPlayer, UNDER_THEIR_CONTROL))]);
/**
* Modular encounter set `secret_avengers` (Civil War, Resistance side; docs/phase7-wave10.md sections 3.5, 3.9, 3.10,
* 3.4 and 3.23). Teamwork (Avenger), Hinder 1[per_hero], the boost icons and stars are data.
*
* **Black Panther (56155)**, **Spectrum (56156)**: When Defeated gives the card to the enemy leader as a facedown boost
* card (neither has Victory). Boost: Black Panther exhausts each upgrade the player activated against controls;
* Spectrum exhausts a character that player controls, of their choice.
*
* **Freedom Fighters (56157)**: the same card as New Avengers' 56153, so the same two definitions (imported from
* `new-avengers.ts`, where question 10's switch lives).
*
* **Switching Sides (56158)**: When Revealed: the revealing player discards an ally they control; with none, no ally
* leaves play and the card gains surge. In competitive mode the players of the enemy team are then offered the ally in
* player order: the first to spend resources equal to its cost puts it into play under their control (N1). The surge
* sentence (no ally was there to discard) reads the same in both modes.
*
* **Secret Avengers (56159)**: When Defeated: "the enemy team searches the top 5 cards of the encounter deck for a
* card" is the first player's choice among them, in a prompt marked as the enemy team's (owner's answer to question 6
* = A, 2026-10-11; MC56 p. 6, the grim rule). That card is given to the enemy leader as a facedown boost card. Then
* the whole encounter deck is shuffled (RRG 1.8 "Search", p. 39: "If any portion of a deck is searched, upon completion
* of that ... card ability, shuffle that entire deck").
*
* Cards (5):
* - 56155 Black Panther (minion)
* - 56156 Spectrum (minion)
* - 56157 Freedom Fighters (treachery)
* - 56158 Switching Sides (treachery)
* - 56159 Secret Avengers (side_scheme)
*/
var MODULAR_SECRET_AVENGERS = defineAbilities({
	"56155.when-defeated": GIVEN_TO_THE_ENEMY_LEADER,
	"56155.boost": boost(exhaust(each(query("upgrade", { controller: "you" })))),
	"56156.when-defeated": GIVEN_TO_THE_ENEMY_LEADER,
	"56156.boost": boost(chooseTarget("tired", query("character", { controller: "you" }), { chooser: firstPlayer }), exhaust(chosen("tired"))),
	"56157.when-revealed": FREEDOM_FIGHTERS_WHEN_REVEALED,
	"56157.boost": FREEDOM_FIGHTERS_BOOST,
	"56158.when-revealed": whenRevealed(ifThen(exists(AN_ALLY_YOU_CONTROL), [
		chooseTarget("ally", AN_ALLY_YOU_CONTROL, { chooser: firstPlayer }),
		discard(chosen("ally")),
		ifThen(inCompetitiveMode(), forEachPlayer(enemyTeam, ifThen(not(exists(THE_DISCARDED_ALLY_IN_PLAY)), STEAL)))
	], [surge()])),
	"56159.when-defeated": whenDefeated(chooseCards("found", encounterCards(["deck"], void 0, 5), {
		min: 1,
		max: 1,
		chooser: enemyTeamChooses
	}), giveBoostCard(enemyLeader, { card: chosen("found") }), shuffleEncounterDeck())
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. Delete a line as its ref is scripted. */
var MODULAR_SECRET_AVENGERS_SKIPPED = {};
// ../cards/src/wave10/cw/modular/namor.ts
var NAMOR = "Namor";
var ATLANTIS = trait("ATLANTIS");
/** The enemy a Neptune's Trident or a Horn of Proteus is attached to ("attached character"). */
var HOST_ENEMY = query("enemy", { hostOfSelf: true });
/**
* Modular encounter set `namor_modular` (Civil War, Resistance side; docs/phase7-wave10.md section 3.23). Stalwart,
* Toughness, Villainous, both attachments' "Attach to Namor. Otherwise, attach to the enemy leader.", their stat
* modifiers (+1 ATK, +1 SCH), Hinder 1[per_hero] and the amplify icon are data keywords and data fields.
*
* **Namor (56160)**: When Revealed: he activates against you (he engages the revealing player first, as any revealed
* minion does), attacking a player in hero form and scheming against one in alter-ego form (RRG 1.8 "Activation", p. 6).
*
* **Neptune's Trident (56161)**: the attached enemy's attacks gain piercing. Hero Action: spend an [energy] and a
* [physical] resource to discard this card.
*
* **Horn of Proteus (56162)**: Forced Interrupt: when the attached enemy schemes, it is given a tough status card
* (before the scheme resolves). Hero Action: spend a [mental] and a [physical] resource to discard this card.
*
* **Imperius Rex! (56163)**: When Revealed: Namor activates against you if he is in play, otherwise the enemy leader
* does (in a cooperative game the villain; MC56 p. 6). Boost: the activating enemy gets an additional boost card.
*
* **Ruler of Atlantis (56164)**: each Atlantis minion cannot take damage.
*
* Cards (5):
* - 56160 Namor (minion)
* - 56161 Neptune's Trident (attachment)
* - 56162 Horn of Proteus (attachment)
* - 56163 Imperius Rex! (treachery)
* - 56164 Ruler of Atlantis (side_scheme)
*/
var MODULAR_NAMOR = defineAbilities({
	"56160.when-revealed": whenRevealed(enemyActivates(self, { against: you })),
	"56161.neptunes-trident-constant": constant(attacksGainKeywords(["piercing"], { attacker: HOST_ENEMY })),
	"56161.neptunes-trident-action": heroAction({ cost: spend({
		energy: 1,
		physical: 1
	}) }, discard(self)),
	"56162.horn-of-proteus-forced-interrupt": forcedInterrupt(on.enemySchemes("host"), giveTough(host)),
	"56162.horn-of-proteus-action": heroAction({ cost: spend({
		mental: 1,
		physical: 1
	}) }, discard(self)),
	"56163.when-revealed": whenRevealed(ifThen(exists(query("minion", { name: NAMOR })), enemyActivates(named(NAMOR), { against: you }), enemyActivates(enemyLeader, { against: you }))),
	"56163.boost": boost(modifyAttack({ extraBoostCards: 1 })),
	"56164.ruler-of-atlantis-constant": constant(rule({
		kind: "cannotTakeDamage",
		target: query("minion", { trait: ATLANTIS })
	}))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. Delete a line as its ref is scripted. */
var MODULAR_NAMOR_SKIPPED = {};
// ../cards/src/wave10/cw/modular/atlanteans.ts
/** "For each different card type discarded this way": the engine's `distinctCardTypes` over the milled cards. */
var distinctTypesOf$2 = (cardsRef) => ({
	kind: "distinctCardTypes",
	cards: cardsRef
});
/**
* Modular encounter set `atlanteans` (Civil War, Resistance side; docs/phase7-wave10.md section 3.23). Guard on the
* Atlantean Guard and Hinder 1[per_hero] on Atlantis Attacks are data keywords.
*
* **Atlantean Guard (56165)**: When Revealed: the revealing player discards the top 3 cards of their deck.
*
* **Atlanteans (56166)**: When Revealed: discard the top 3 cards of your deck, then by form: alter-ego, 1 threat on
* the main scheme per different card type discarded; hero, take that many indirect damage. A deck of fewer than 3
* discards what it has (RRG 1.8 "Player Deck", p. 33).
*
* **Atlantis Attacks (56167)**: When Revealed: discard the top 1[per_hero] cards of your deck and place 1
* acceleration token on this scheme per different card type discarded.
*
* Cards (3):
* - 56165 Atlantean Guard (minion)
* - 56166 Atlanteans (treachery)
* - 56167 Atlantis Attacks (side_scheme)
*/
var MODULAR_ATLANTEANS = defineAbilities({
	"56165.when-revealed": whenRevealed(moveCards(topOfDeck(3, you), "discard")),
	"56166.when-revealed": whenRevealed(moveCards(topOfDeck(3, you), "discard", "milled"), ifThen(isAlterEgo(), placeThreat(distinctTypesOf$2(chosen("milled")), theMainScheme), dealIndirectDamage(you, distinctTypesOf$2(chosen("milled"))))),
	"56167.when-revealed": whenRevealed(moveCards(topOfDeck(perHero(1), you), "discard", "milled"), addAccelerationToken(self, distinctTypesOf$2(chosen("milled"))))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. Delete a line as its ref is scripted. */
var MODULAR_ATLANTEANS_SKIPPED = {};
// ../cards/src/wave10/cw/modular/spider-man.ts
var SPIDER_MAN_MINION = query("minion", { name: "Spider-Man" });
/** A copy of Tangled Up, in the encounter deck or its discard pile (the two copies are one card). */
var TANGLED_UP = query("attachment", { name: "Tangled Up" });
var TANGLED_CHARACTER = query("character", hasAttachment(TANGLED_UP));
/**
* Modular encounter set `spider_man_modular` (Civil War, Resistance side; docs/phase7-wave10.md sections 3.4, 3.21 and
* 3.23). The boost icons and stars, Spider-Man's Avenger and Elite traits and Neighborhood Hero's starting threat are
* data.
*
* **Spider-Man (56180)**: When Revealed: he attacks each character with Tangled Up attached, one attack per character.
* "If no attack was made this way" is read off the attacks themselves (`attacks.hit.made`, the number made): none
* when no character has a copy attached, and none when the attack was replaced, as a stunned Spider-Man's is (RRG 1.8
* "Stun, Stunned", p. 41: the stun card is removed instead and he "is not considered to have attacked"). Then the
* enemy team searches the encounter deck and discard pile for a copy of Tangled Up and deals it to you as a facedown
* encounter card. The two copies are identical, so "the enemy team searches" has nothing to decide and no prompt is
* shown (as for Unregistered Super in `cape-killer.ts`); the searched decks are shuffled after (RRG 1.8 "Search",
* p. 39).
*
* **Tangled Up (56181)**: attaches to your leader, otherwise to your hero (`attachesTo` is data; cooperatively there
* is no "your leader", MC56 p. 6). Forced Interrupt: when the attached character would scheme, thwart or attack, this
* card is discarded instead (docs/phase7-wave10.md section 3.21; RRG 1.8 "'Would'", p. 48): the character is exhausted
* if it paid that cost, and nothing else of the use happens. Boost: if the Spider-Man minion is in play, reveal this
* card.
*
* **Spectacular! (56182)**: 2 threat on the main scheme. The competitive sentence is written out as a competitive-only
* marker; cooperatively there is no "your leader's main scheme" and nothing is removed.
*
* **Neighborhood Hero (56183)**: in competitive mode, 2 threat moves from your leader's main scheme to this scheme
* (written out as a competitive-only marker); otherwise 2 per player threat is placed here, on top of its starting 2.
*
* Cards (4):
* - 56180 Spider-Man (minion)
* - 56181 Tangled Up (attachment)
* - 56182 Spectacular! (treachery)
* - 56183 Neighborhood Hero (side_scheme)
*/
var MODULAR_SPIDER_MAN = defineAbilities({
	"56180.when-revealed": whenRevealed(forEachCard("tangled", each(TANGLED_CHARACTER), enemyAttack(self, {
		targetCharacter: chosen("tangled"),
		bind: "hit"
	}), { bind: "attacks" }), ifThen(not(valueAtLeast(varOf("attacks.hit.made"), 1)), [
		selectCards("found", oneCopyOf(encounterCards(["deck", "discard"], TANGLED_UP))),
		dealAsEncounterCard(chosen("found"), you),
		shuffleEncounterDeck()
	])),
	"56181.tangled-up-forced-interrupt": forcedInterrupt(on.characterWouldAct("host"), instead(discard(self))),
	"56181.boost": boost(ifThen(exists(SPIDER_MAN_MINION), revealCard(self))),
	"56182.when-revealed": whenRevealed(placeThreat(2, theMainScheme), removeThreat(2, yourLeadersMainScheme)),
	"56183.when-revealed": whenRevealed(ifThen(allOf(inCompetitiveMode(), refMatches(yourLeadersMainScheme, {
		hasThreat: true,
		anyGameArea: true
	}, { anywhere: true })), [moveThreat(yourLeadersMainScheme, self, { amount: 2 })], placeThreat(perHero(2), self)))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. Delete a line as its ref is scripted. */
var MODULAR_SPIDER_MAN_SKIPPED = {};
// ../cards/src/wave10/cw/modular/hells-kitchen.ts
var HOST_MINION$1 = query("minion", { hostOfSelf: true });
var A_CHARACTER_YOU_CONTROL$1 = chooseTarget("tired", query("character", { controller: "you" }), { chooser: firstPlayer });
var A_CHARACTER_THE_ENEMY_TEAM_PICKS = chooseTarget("tired", query("character", { controller: "you" }), { chooser: enemyTeamChooses });
/** Whether "your leader" is in play: none in a cooperative game (MC56 p. 6), nor once it has left play. */
var YOUR_LEADER_IN_PLAY = valueAtLeast(refCount(yourLeader), 1);
/**
* Modular encounter set `hells_kitchen` (Civil War, Resistance side; docs/phase7-wave10.md sections 3.5, 3.6 and
* 3.23). Hinder 1[per_hero] on Defend Hell's Kitchen is a data keyword. Outside Civil War "the enemy leader" is the
* villain (FFG ruling July 9, 2026), and in a cooperative game there is no "your leader" (MC56 p. 6).
*
* **Daredevil (56189)**: When Revealed: "the enemy team exhausts a character you control" is the first player's choice
* among the revealing player's characters, in a prompt marked as the enemy team's (owner's answer to question 6 = A,
* 2026-10-11). Boost: the first player chooses the character to exhaust.
*
* **Iron Fist (56190)**: When Revealed: "Iron Fist attacks your leader" has no leader to attack cooperatively, so the
* "Otherwise" sentence resolves: he activates against you (a minion, so no boost card). Boost: "The enemy leader attacks
* your leader (after this activation)" has no leader to attack and does nothing; both sentences are written in full
* as competitive-only markers.
*
* **Resistance Fighter (56191)**: the attach sentence is the data host (`attachesTo`: a minion), several hosts being
* the first player's choice (question 6 = A); with no minion in play the card gains surge (`cannotAttach`). The
* attached minion gets +4 hit points and stalwart; the +1 ATK and +1 SCH are data. Boost: it is attached to a minion
* engaged with the player activated against (chosen by the first player if several).
*
* **Street Defenders (56192)**: the same card as The Defenders' 56187, the one shared definition.
*
* **Defend Hell's Kitchen (56193)**: threat cannot be removed from it while a Defender minion is in play.
*
* Cards (5):
* - 56189 Daredevil (minion)
* - 56190 Iron Fist (minion)
* - 56191 Resistance Fighter (attachment)
* - 56192 Street Defenders (treachery)
* - 56193 Defend Hell's Kitchen (side_scheme)
*/
var MODULAR_HELLS_KITCHEN = defineAbilities({
	"56189.when-revealed": whenRevealed(A_CHARACTER_THE_ENEMY_TEAM_PICKS, exhaust(chosen("tired"))),
	"56189.boost": boost(A_CHARACTER_YOU_CONTROL$1, exhaust(chosen("tired"))),
	"56190.when-revealed": whenRevealed(ifThen(allOf(inCompetitiveMode(), YOUR_LEADER_IN_PLAY), [enemyAttacksEnemy(self, yourLeader, { boost: true })], enemyActivates(self, { against: you }))),
	"56190.boost": boost(atEndOfActivation(enemyAttacksEnemy(enemyLeader, yourLeader, { boost: "held" }))),
	"56191.resistance-fighter-constant": cannotAttach(surge()),
	"56191.resistance-fighter-constant-2": constant(gets("hp", 4, HOST_MINION$1), gainsKeyword({ name: "stalwart" }, HOST_MINION$1)),
	"56191.boost": boost(chooseTarget("host", query("minion", { engagedWithPlayer: you }), { chooser: firstPlayer }), attachCard(self, chosen("host"))),
	"56192.when-revealed": STREET_DEFENDERS,
	"56193.defend-hells-kitchen-constant": constant(rule({
		kind: "threatCannotBeRemoved",
		target: { self: true },
		while: exists(query("minion", { trait: trait("DEFENDER") }))
	}))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. Delete a line as its ref is scripted. */
var MODULAR_HELLS_KITCHEN_SKIPPED = {};
// ../cards/src/wave10/cw/modular/cloak-and-dagger.ts
var CLOAK = "Cloak";
var DAGGER = "Dagger";
var A_SCHEME = chooseTarget("scheme", query("scheme"), { chooser: firstPlayer });
var A_CHARACTER_YOU_CONTROL = chooseTarget("victim", query("character", { controller: "you" }), { chooser: firstPlayer });
/**
* Modular encounter set `cloak_and_dagger_modular` (Civil War, Resistance side; docs/phase7-wave10.md sections 3.4,
* 3.6 and 3.23). Hinder 1[per_hero] on Cloak and Dagger and Darkforce's +1 SCH and attach rule are data.
*
* **Cloak (56194)**: When Revealed: you choose a scheme and 2 threat is placed on it. The competitive sentence ("In
* competitive mode, remove 2 threat from your leader's main scheme.") is written out as a competitive-only marker; a
* cooperative game has no "your leader's main scheme" and plays on. Boost: if Dagger is in play, this card is revealed
* (the revealing player is the activated one, as for any boost reveal); otherwise 1 threat on a scheme you choose.
*
* **Dagger (56195)**: When Revealed: the enemy leader (the villain, outside Civil War; FFG ruling July 9, 2026) heals
* 2 damage and you deal 2 damage to a character you control. Boost: if Cloak is in play, this card is revealed;
* otherwise 1 damage to a character you control.
*
* **Darkforce (56196)**: attaches to the enemy leader and gives them a tough status card. Forced Response: after the
* attached leader schemes and places threat on the main scheme, an equal amount would be removed from your leader's
* main scheme, then Darkforce is discarded. Owner's answer to question 11 = A (2026-10-11, provisional): in a
* cooperative game the response triggers, removes nothing (there is no "your leader's main scheme") and discards it.
* Only a scheme that places at least 1 threat answers it.
*
* **Lightforce (56197)**: the enemy leader heals 3 damage and you take 3 indirect damage.
*
* **Cloak and Dagger (56198)**: When Defeated: the enemy leader heals 3 damage and is given a tough status card.
*
* Cards (5):
* - 56194 Cloak (minion)
* - 56195 Dagger (minion)
* - 56196 Darkforce (attachment)
* - 56197 Lightforce (treachery)
* - 56198 Cloak and Dagger (side_scheme)
*/
var MODULAR_CLOAK_AND_DAGGER = defineAbilities({
	"56194.when-revealed": whenRevealed(A_SCHEME, placeThreat(2, chosen("scheme")), removeThreat(2, yourLeadersMainScheme)),
	"56194.boost": boost(ifThen(exists(query("minion", { name: DAGGER })), revealCard(self), [A_SCHEME, placeThreat(1, chosen("scheme"))])),
	"56195.when-revealed": whenRevealed(heal(2, enemyLeader), A_CHARACTER_YOU_CONTROL, dealDamage(2, chosen("victim"))),
	"56195.boost": boost(ifThen(exists(query("minion", { name: CLOAK })), revealCard(self), [A_CHARACTER_YOU_CONTROL, dealDamage(1, chosen("victim"))])),
	"56196.darkforce-constant": whenRevealed(giveTough(host)),
	"56196.darkforce-forced-response": forcedResponse({
		...after.threatPlaced(query("mainScheme")),
		sourceIs: { hostOfSelf: true },
		eventAtLeast: { amount: 1 }
	}, removeThreat(eventAmount, yourLeadersMainScheme), discard(self)),
	"56197.when-revealed": whenRevealed(heal(3, enemyLeader), dealIndirectDamage(you, 3)),
	"56198.when-defeated": whenDefeated(heal(3, enemyLeader), giveTough(enemyLeader))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. Delete a line as its ref is scripted. */
var MODULAR_CLOAK_AND_DAGGER_SKIPPED = {};
// ../cards/src/wave10/cw/competitive/standard-pvp.ts
/** "Each player on your team": the players of the team whose area holds the card (MC56 p. 20). */
var PLAYERS_ON_YOUR_TEAM = refCount(identityOf(yourTeam));
/**
* "The enemy team searches the top 5 cards of the encounter deck for a card": the first player's choice among them, in
* a prompt marked as the enemy team's (owner's answer to question 6 = A, 2026-10-11; MC56 p. 6, the grim rule). The
* ability that searches shuffles the whole encounter deck once it is done (RRG 1.8 "Search", p. 39: "If any portion of
* a deck is searched, upon completion of that ... card ability, shuffle that entire deck"), as Secret Avengers (56159).
*/
var SEARCH_TOP_FIVE = chooseCards("found", encounterCards(["deck"], void 0, 5), {
	min: 1,
	max: 1,
	chooser: enemyTeamChooses
});
/**
* Righteous Cause (56125 / 56203): "The enemy leader schemes. If there is more than 1 player on your team, give the
* enemy leader an additional boost card for this activation." Cooperatively the enemy leader is the villain and the
* team is every player (MC56 p. 6).
*/
var RIGHTEOUS_CAUSE = whenRevealed(ifThen(valueAtLeast(PLAYERS_ON_YOUR_TEAM, 2), enemyScheme(enemyLeader, {
	against: you,
	extraBoostCards: 1
}), enemyScheme(enemyLeader, { against: you })));
/**
* Whatever It Takes, Alter-Ego face: "The enemy leader attacks your leader." Needs a leader-versus-leader attack (MC56
* p. 14, plan section 1.5) which the engine cannot run; cooperatively "your leader" cannot be resolved and nothing
* happens (MC56 p. 6).
*/
var WHATEVER_IT_TAKES_ALTER_EGO = whenRevealedAlterEgo(enemyAttacksEnemy(enemyLeader, yourLeader, { boost: true }));
/** Whatever It Takes, Hero face: "The enemy leader attacks you." */
var WHATEVER_IT_TAKES_HERO = whenRevealedHero(enemyAttack(enemyLeader, { against: you }));
/** Targeted Strike: the enemy team picks one of the top 5 and deals it to the player who revealed this; then the shuffle. */
var TARGETED_STRIKE_WHEN_REVEALED = whenRevealed(SEARCH_TOP_FIVE, dealAsEncounterCard(chosen("found"), you), shuffleEncounterDeck());
/** Targeted Strike Boost: "This card gains [boost] for each player on your team." (corrected text, scan check.) */
var TARGETED_STRIKE_BOOST = boost(adjustBoostCount(PLAYERS_ON_YOUR_TEAM));
/**
* Choosing Sides, constant: "The enemy leader cannot take more than 2 damage from each attack." The rule's target is a
* query, and the engine has no query for "the enemy leader of this card's team", so it names the villain: exact where
* there is one leader (a cooperative game, the only state the engine runs), but in a two-team game it would also cap
* the other team's leader. That one narrowing waits on a leader query; it is not a marker because the rule is a
* constant, not an effect.
*/
var CHOOSING_SIDES_CONSTANT = constant(maxDamageTaken(query("villain"), 2));
/**
* Choosing Sides, Forced Response: "After the last threat is removed from here, the enemy team searches the top 5 cards
* of the encounter deck for 1[per_hero] encounter cards and deals one to each player as a facedown encounter card.
* Flip this card." One pick for each player on the team in turn, by the enemy team, from the five that were on top when
* the search began. A card dealt leaves the deck, so the four that remain are the first four of the deck, and so on:
* the search of the next player reads the top (5 minus the facedown cards already dealt to the team). That count
* assumes no other facedown card was waiting on the team when the search began (the engine has no per-search
* snapshot nor "the nth player of a team"; a search that begins in the hero phase, when the piles are empty, is exact).
* The deck is shuffled once, when every pick is dealt (RRG 1.8 "Search", p. 39: upon completion of the card ability).
* The flip goes to the first player (Now It's Personal prints "Give to the first player", MC56 p. 16).
*/
var CHOOSING_SIDES_FORCED_RESPONSE = forcedResponse(on.lastThreatRemoved("self"), forEachPlayer(yourTeam, chooseCards("found", encounterCards(["deck"], void 0, sum(5, product(-1, dealtEncounterCount(yourTeam)))), {
	min: 1,
	max: 1,
	chooser: enemyTeamChooses
}), dealAsEncounterCard(chosen("found"), thatPlayer)), shuffleEncounterDeck(), flipCard(self, { controller: firstPlayer }));
/**
* Now It's Personal, constant: "Give to the first player." is carried out by the flip of Choosing Sides
* (`controller: firstPlayer`), so nothing is left to script here.
*/
var NOW_ITS_PERSONAL_CONSTANT = constant();
/**
* Now It's Personal, Action: "Remove this card from the game -> each player on your team chooses 2 of your leader's
* set-aside player cards and adds them to their hand." The removal is the first effect (no self-removal cost exists).
* MC56 p. 16 (defeating Choosing Sides earns two of your leader's basic player cards, then part of that player's deck);
* Q12 A per owner decision 2026-11-20: they go to hand now and are that player's own cards from then on (taken into
* hand, so owned: they discard and reshuffle with that player's deck); in 2v2 the players choose in turn, in player
* order, from the four set aside, so each takes two; in 1v1 the other two stay set aside. Cooperatively "your leader"
* cannot be resolved, so only the removal happens (MC56 p. 6).
*/
var NOW_ITS_PERSONAL_ACTION = action(moveCards(cards(self), "removedFromGame"), ifThen(inCompetitiveMode(), [forEachPlayer(yourTeam, chooseCards("earned", yourLeadersSetAsideCards(), {
	min: 2,
	max: 2,
	chooser: thatPlayer
}), takeIntoHand(cards(chosen("earned")), thatPlayer))]));
/**
* Competitive encounter set `standard_pvp` (docs/phase7-wave10.md section 8.4, docs/phase7-wave10-box-heroes.md B8.4;
* docs/competitive-mode-plan.md section 4 task 10). It replaces the Standard set only in competitive play (MC56 pp. 4,
* 14), so the data marks it competitive-only and no cooperative scenario can seat it. It is scripted in full anyway for
* when the mode is built: each card once, registered under the registration code (56125 to 56128) and the resistance
* code (56203 to 56206), the two printings being the same cards (plan question 15).
*
* Written with `enemyLeader`, `yourTeam` and `enemyTeamChooses`; the competitive sentences run under
* `inCompetitiveMode()`, Now It's Personal's reward included (`yourLeadersSetAsideCards`, plan M6). Choosing Sides'
* damage cap names the villain for want of a leader query.
*
* Cards (10):
* - 56125 Righteous Cause (treachery)
* - 56126 Whatever It Takes (treachery)
* - 56127 Targeted Strike (treachery)
* - 56128a Choosing Sides (side_scheme)
* - 56128b Now It's Personal (obligation)
* - 56203 Righteous Cause (treachery)
* - 56204 Whatever It Takes (treachery)
* - 56205 Targeted Strike (treachery)
* - 56206a Choosing Sides (side_scheme)
* - 56206b Now It's Personal (obligation)
*/
var COMPETITIVE_STANDARD_PVP = defineAbilities({
	"56125.when-revealed": RIGHTEOUS_CAUSE,
	"56126.when-revealed-alter-ego": WHATEVER_IT_TAKES_ALTER_EGO,
	"56126.when-revealed-hero": WHATEVER_IT_TAKES_HERO,
	"56127.when-revealed": TARGETED_STRIKE_WHEN_REVEALED,
	"56127.boost": TARGETED_STRIKE_BOOST,
	"56128a.choosing-sides-constant": CHOOSING_SIDES_CONSTANT,
	"56128a.choosing-sides-forced-response": CHOOSING_SIDES_FORCED_RESPONSE,
	"56128b.now-its-personal-constant": NOW_ITS_PERSONAL_CONSTANT,
	"56128b.now-its-personal-action": NOW_ITS_PERSONAL_ACTION,
	"56203.when-revealed": RIGHTEOUS_CAUSE,
	"56204.when-revealed-alter-ego": WHATEVER_IT_TAKES_ALTER_EGO,
	"56204.when-revealed-hero": WHATEVER_IT_TAKES_HERO,
	"56205.when-revealed": TARGETED_STRIKE_WHEN_REVEALED,
	"56205.boost": TARGETED_STRIKE_BOOST,
	"56206a.choosing-sides-constant": CHOOSING_SIDES_CONSTANT,
	"56206a.choosing-sides-forced-response": CHOOSING_SIDES_FORCED_RESPONSE,
	"56206b.now-its-personal-constant": NOW_ITS_PERSONAL_CONSTANT,
	"56206b.now-its-personal-action": NOW_ITS_PERSONAL_ACTION
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. Delete a line as its ref is scripted. */
var COMPETITIVE_STANDARD_PVP_SKIPPED = {};
// ../cards/src/wave10/cw/competitive/leader-cards.ts
var TECH = trait("TECH");
var ENERGY = "energy";
var SKILL = "skill";
/** "Your Captain Marvel leader's Energy Channel attachment": the Channel attached to a leader that is yours. */
var YOUR_ENERGY_CHANNEL = query("attachment", {
	name: "Energy Channel",
	host: yourLeader,
	anyGameArea: true
});
/** "Her Finesse attachment" / "your Spider-Woman leader's Finesse attachment". */
var YOUR_FINESSE = query("attachment", {
	name: "Finesse",
	host: yourLeader,
	anyGameArea: true
});
/** The Finesse on the leader this upgrade is attached to ("her Finesse attachment"). */
var HOST_FINESSE = query("attachment", {
	name: "Finesse",
	host
});
/**
* The reading of the rulebook's cooperative rules (MC56 p. 6) shared by all sixteen cards: "the enemy leader" is the
* villain, "your leader" cannot be resolved ("Do as much as you can"), and these cards are "used only when playing in
* competitive mode" (MC56 p. 3). So a clause aimed at "your leader" is written with `yourLeader` and does nothing when
* the game has none.
*/
/**
* "Your <name> leader attacks the enemy leader." (the four attack events): the leader-versus-leader attack, MC56 p. 16
* (MC56 pp. 16-17, 20 (scenario rules override RRG per Golden Rule, RRG p. 4); Q6, settled 2026-11-20): your leader is
* given a boost card from the deck of the area it sits in, the first player of the team in that area turns it, no
* defender, no guard, its total ATK dealt. Nothing cooperatively (no "your leader", MC56 p. 6).
*/
var LEADER_ATTACKS_ENEMY_LEADER$1 = enemyAttacksEnemy(yourLeader, enemyLeader, { boost: true });
/** Whether "your leader" is in play: none in a cooperative game (MC56 p. 6), nor once it has left play. */
var HAS_YOUR_LEADER = valueAtLeast(refCount(yourLeader), 1);
/**
* Competitive cards (docs/competitive-mode-plan.md section 4 task 11): the sixteen leader-specific basic player cards of
* the Civil War box, four per leader (MC56 p. 3). The data marks them competitive-only and a cooperative deck holding one
* is refused (`competitive_card`), so they are played only in a competitive game. Every sentence is scripted (plan
* milestone M3: the leader-versus-leader attack, a leader scheming across the table, a leader's main scheme,
* redirecting an attack onto a leader, a minion moving to the other team's area).
*
* Cooperative reading, followed by every card (owner's answer to question 11 = A for the like case of Darkforce, 2026-10-11):
* a sentence aimed at "your leader" does nothing, and the rest of the card resolves. So the leader attack events still
* run their rider against the enemy leader (the villain): paying with the named resource confuses, stuns or strips it.
* A Forced ability whose instruction cannot be resolved still triggers and its "Discard this card" still happens.
*
* Iron Man
* - 56129 The Futurist: your Iron Man leader schemes in its own area, with no boost card.
* - 56130 Target Lock: marker for the attack; "if you spent a [mental] resource" the discard of a Hero Response or Hero
*   Interrupt attachment on the enemy leader (`abilityTiming`).
* - 56131 High-Tech Suit: attaches to your leader (card data), counts as a Tech attachment (the Iron Man leader counts Tech
*   attachments), Hero Action: spend [energy][mental] to discard it, any player may trigger it.
* - 56132 Suit Up: after you spend it, give your Iron Man leader a tough status card.
*
* Captain Marvel
* - 56133 Provoked Response: the redirect onto your leader, capped at 3 damage for that attack; discards itself.
* - 56134 You Started This: marker for the attack; with [energy] paid, confuse the enemy leader.
* - 56135 Alpha Flight Recruit: after energy counters are placed on your leader's Energy Channel, heal 1 from the ally.
* - 56136 Raw Power: after you spend it, place 2 energy counters on your leader's Energy Channel.
*
* Captain America
* - 56207 No, You Move!: attaches Cap's Shield to your leader (a no-op without one); marker for "resolve this attack
*   against him instead"; discards itself.
* - 56208 Fighting Dirty: marker for the attack; with [physical] paid, stun the enemy leader.
* - 56209 Recruited by Cap: choose a minion engaged with you and a player on the enemy team; the minion engages that player.
* - 56210 The People's Hero: after you spend it, give your Captain America leader a facedown boost card.
*
* Spider-Woman
* - 56211 Double Agent: remove 2 threat from the main scheme; marker for "Place 2 threat on your leader's main scheme."
* - 56212 Spider-Blast: marker for the attack; with [mental] paid, confuse the enemy leader.
* - 56213 Hard to Hit: attaches to your leader (card data), gives her a tough status card as it enters play; Forced
*   Response: after she attacks, 2 skill counters on her Finesse, then discard.
* - 56214 Secret Contact: after you spend it, place 2 skill counters on your leader's Finesse.
*
* Wherever a card reads "Your <name> leader", the leader is the one on the player's own team; it is the only leader the
* card can be in a deck with (the data's `specificTo` leader set), so the name is not checked again.
*/
var COMPETITIVE_LEADER_CARDS = defineAbilities({
	"56129.the-futurist-action": action(enemyScheme(yourLeader, { noBoost: true })),
	"56130.target-lock-action": action({ readsPaidTypes: { types: ["mental"] } }, LEADER_ATTACKS_ENEMY_LEADER$1, ifThen(paidWith("mental"), [chooseTarget("attachment", query("attachment", {
		host: enemyLeader,
		abilityTiming: ["heroResponse", "heroInterrupt"]
	})), discard(chosen("attachment"))])),
	"56131.high-tech-suit-constant": constant(gainsTrait(TECH, { self: true })),
	"56131.high-tech-suit-action": heroAction({
		cost: spend({
			energy: 1,
			mental: 1
		}),
		triggerableBy: eachPlayer
	}, discard(self)),
	"56132.suit-up-response": response(on.youSpendThis(), giveTough(yourLeader)),
	"56133.provoked-response-forced-interrupt": forcedInterrupt(on.villainAttacks({ againstYou: true }), { would: true }, ifThen(allOf(inCompetitiveMode(), HAS_YOUR_LEADER), [instead(bindTargets("provoked", yourLeader), applyRuleUntil({
		kind: "maxDamageTakenPerAttack",
		target: {
			inSlot: "provoked",
			anyGameArea: true
		},
		amount: 3
	}, "endOfAttack", void 0, { attack: "initiated" }), enemyAttacksEnemy(attackingEnemy, yourLeader, { boost: true }))]), discard(self)),
	"56134.you-started-this-action": action({ readsPaidTypes: { types: ["energy"] } }, LEADER_ATTACKS_ENEMY_LEADER$1, ifThen(paidWith("energy"), confuse(enemyLeader))),
	"56135.alpha-flight-recruit-response": response(on.countersPlaced(ENERGY, YOUR_ENERGY_CHANNEL), heal(1, host)),
	"56136.raw-power-response": response(on.youSpendThis(), addCounters(ENERGY, 2, each(YOUR_ENERGY_CHANNEL))),
	"56207.no-you-move-forced-interrupt": forcedInterrupt(on.villainAttacks({ againstYou: true }), { would: true }, attachCard(each(query("attachment", {
		name: "Cap's Shield",
		anyGameArea: true
	})), yourLeader), ifThen(allOf(inCompetitiveMode(), HAS_YOUR_LEADER), instead(enemyAttacksEnemy(attackingEnemy, yourLeader, { boost: true }))), discard(self)),
	"56208.fighting-dirty-action": action({ readsPaidTypes: { types: ["physical"] } }, LEADER_ATTACKS_ENEMY_LEADER$1, ifThen(paidWith("physical"), stun(enemyLeader))),
	"56209.recruited-by-cap-action": action(chooseTarget("minion", query("minion", { engagedWith: "you" })), choosePlayer("recruited", you, { among: enemyTeam }), engage(chosen("minion"), chosenPlayer("recruited"))),
	"56210.the-peoples-hero-response": response(on.youSpendThis(), giveBoostCard(yourLeader)),
	"56211.double-agent-action": action(removeThreat(2, theMainScheme), placeThreat(2, yourLeadersMainScheme)),
	"56212.spider-blast-action": action({ readsPaidTypes: { types: ["mental"] } }, LEADER_ATTACKS_ENEMY_LEADER$1, ifThen(paidWith("mental"), confuse(enemyLeader))),
	"56213.hard-to-hit-constant": forcedResponse(after.entersPlay("self"), giveTough(host)),
	"56213.hard-to-hit-forced-response": forcedResponse(on.enemyAttacks("host"), addCounters(SKILL, 2, each(HOST_FINESSE)), discard(self)),
	"56214.secret-contact-response": response(on.youSpendThis(), addCounters(SKILL, 2, each(YOUR_FINESSE)))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. None. */
var COMPETITIVE_LEADER_CARDS_SKIPPED = {};
// ../cards/src/wave10/synthezoid/main-schemes/registration.ts
var reuse$2 = (registry, ref) => {
	const definition = registry[ref];
	if (!definition) throw new Error(`Civil War main scheme script ${ref} is missing`);
	return definition;
};
/**
* The Synthezoid Smackdown registration main scheme (MC57, docs/phase7-synthezoid.md sections 1.5, 7.5, 8.3): two
* stages, with A faces 57005a and 57006a. The printed text was diffed against the Civil War stages it repeats and is
* the same (57006b reworded, same meaning), so each ref reuses that stage's script (plain data) under the new id:
*
* 57005a Setup = 56063a.setup (the A faces repeat Civil War's; the competitive sentence stays a marker).
* 57005b Enforce the Law: hinder 2[per_hero] with more than one player on the team (the constant all four Civil War
*   stage 1s print, read from 56063b) and the enemy leader gains steady (the text of 56200b Going Underground).
* 57006b Mighty Avengers = 56142b Secret Avengers: the enemy leader gets +1 ATK while attacking, +2 when undefended.
*   Completing it loses the game: data (`completionLoses`), not a script.
* 57006a has no ability.
*
* Cards (1):
* - 57005a Superhero Registration Act (main_scheme)
*/
var SYNTHEZOID_MAIN_SCHEMES_REGISTRATION = {
	"57005a.setup": reuse$2(MAIN_SCHEMES_REGISTRATION, "56063a.setup"),
	"57005b.enforce-the-law-constant": reuse$2(MAIN_SCHEMES_REGISTRATION, "56063b.cut-off-support-constant"),
	"57005b.enforce-the-law-constant-2": reuse$2(MAIN_SCHEMES_RESISTANCE, "56200b.going-underground-constant-2"),
	"57006b.mighty-avengers-constant": reuse$2(MAIN_SCHEMES_RESISTANCE, "56142b.secret-avengers-constant")
};
/** Refs of this module's cards deliberately left unscripted, each with its written reason. None. */
var SYNTHEZOID_MAIN_SCHEMES_REGISTRATION_SKIPPED = {};
// ../cards/src/wave10/synthezoid/main-schemes/resistance.ts
var reuse$1 = (registry, ref) => {
	const definition = registry[ref];
	if (!definition) throw new Error(`Civil War main scheme script ${ref} is missing`);
	return definition;
};
/**
* The Synthezoid Smackdown resistance main scheme (MC57, docs/phase7-synthezoid.md sections 1.5, 7.5, 8.3): two
* stages, with A faces 57044a and 57045a. The printed text was diffed against the Civil War stages it repeats and is
* word for word the same, so each ref reuses that stage's script (plain data) under the new id:
*
* 57044a Setup = 56141a.setup.
* 57044b Protect Secret Identities = 56122b Public Outrage: hinder 2[per_hero] with more than one player on the
*   team, and a Forced Response after step 1 of the villain phase: each player discards the top 3 cards of their deck.
* 57045b Expose Overreach = 56124b No Going Back: allies enter play exhausted. Completing it loses the game: data
*   (`completionLoses`), not a script.
* 57045a has no ability.
*
* Cards (1):
* - 57044a Superhero Resistance (main_scheme)
*/
var SYNTHEZOID_MAIN_SCHEMES_RESISTANCE = {
	"57044a.setup": reuse$1(MAIN_SCHEMES_RESISTANCE, "56141a.setup"),
	"57044b.protect-secret-identities-constant": reuse$1(MAIN_SCHEMES_REGISTRATION, "56122b.public-outrage-constant"),
	"57044b.protect-secret-identities-forced-response": reuse$1(MAIN_SCHEMES_REGISTRATION, "56122b.public-outrage-forced-response"),
	"57045b.expose-overreach-constant": reuse$1(MAIN_SCHEMES_REGISTRATION, "56124b.no-going-back-constant")
};
/** Refs of this module's cards deliberately left unscripted, each with its written reason. None. */
var SYNTHEZOID_MAIN_SCHEMES_RESISTANCE_SKIPPED = {};
// ../cards/src/wave10/synthezoid/leaders/she-hulk.ts
var HOST_VILLAIN$1 = query("villain", { hostOfSelf: true });
/** "Each character you control" / "a character you control": the identity, allies, and any other friendly character. */
var YOUR_CHARACTERS = query("character", { controller: "you" });
/**
* Setup (stages I and III): "The enemy team finds a copy of Superhuman Strength and attaches it to She-Hulk." Two
* copies exist and they are identical, so "a copy" leaves the enemy team no real choice (`oneCopyOf`, as Captain
* Marvel's Energy Channel); a search shuffles the encounter deck after it (RRG 1.8 "Find", p. 19; "Search", p. 39).
*/
var sheHulkSetup = () => setup(selectCards("strength", oneCopyOf(encounterCards(["deck"], query("attachment", { name: "Superhuman Strength" })))), attachCard(chosen("strength"), theVillain), shuffleEncounterDeck());
/** When Revealed (stages II and IV): "Deal each player an encounter card. She-Hulk cannot take damage this phase." */
var sheHulkWhenRevealed = () => whenRevealed(dealEncounterCard(eachPlayer), applyRuleUntil({
	kind: "cannotTakeDamage",
	target: query("villain")
}, "endOfPhase"));
/**
* Every stage: "Forced Response: After an alter-ego changes to hero form, deal 1 damage to that hero." Any player's
* change (`on.playerChangesForm`, no "you" scope); `eventPlayer` is that player, and the damage is taken by their hero.
*/
var sheHulkForcedResponse = () => forcedResponse(after.playerChangesForm("hero"), dealDamage(1, identityOf(eventPlayer)));
/**
* She-Hulk, the Synthezoid Smackdown registration leader (MC57 p. 6; docs/phase7-synthezoid.md sections 2.1, 7.1):
* stages 57001 to 57004, one VillainCard whose stages I and II are the standard game and III and IV the expert one.
* Hit points, ATK, SCH and Steady are data.
*
* **Superhuman Strength (57007)**: a Forced Interrupt when She-Hulk attacks: the attack gains overkill, and the card
* is discarded after the attack. **Focused Rage (57008)**: She-Hulk gains stalwart until she schemes. **One-Two Punch
* (57009)**: She-Hulk schemes or attacks by form, then gets a tough status card. **Ground Stomp (57010)**: each
* character you control is exhausted; with none ready to exhaust it gains surge. **Gamma Slam (57011)**: the
* highest-cost ally or support you control is discarded and its cost placed on the main scheme as threat, else surge.
*
* **Legal Practice (57012)**: threat cannot be removed from it by heroes or allies (a `threatCannotBeRemoved` rule
* that lets any character other than a hero or ally through, and every removal no character makes). The Alter-Ego
* Response removes 3 threat as an effect, not a thwart, so it is neither a hero's nor an ally's removal (M10).
*
* Cards (7):
* - 57001 She-Hulk (villain)
* - 57007 Superhuman Strength (attachment)
* - 57008 Focused Rage (attachment)
* - 57009 One-Two Punch (treachery)
* - 57010 Ground Stomp (treachery)
* - 57011 Gamma Slam (treachery)
* - 57012 Legal Practice (side_scheme)
*/
var SYNTHEZOID_LEADERS_SHE_HULK = defineAbilities({
	"57001.setup": sheHulkSetup(),
	"57001.she-hulk-forced-response": sheHulkForcedResponse(),
	"57002.when-revealed": sheHulkWhenRevealed(),
	"57002.she-hulk-forced-response": sheHulkForcedResponse(),
	"57003.setup": sheHulkSetup(),
	"57003.she-hulk-forced-response": sheHulkForcedResponse(),
	"57004.when-revealed": sheHulkWhenRevealed(),
	"57004.she-hulk-forced-response": sheHulkForcedResponse(),
	"57007.superhuman-strength-forced-interrupt": forcedInterrupt(on.enemyAttacks("host"), modifyAttack({ overkill: true }), atEndOfAttack(discard(self))),
	"57007.boost": boost(revealCard(self)),
	"57008.focused-rage-constant": constant(gainsKeyword({ name: "stalwart" }, HOST_VILLAIN$1)),
	"57008.focused-rage-forced-response": forcedResponse(after.enemySchemes("host"), discard(self)),
	"57008.boost": boost(revealCard(self)),
	"57009.when-revealed-alter-ego": whenRevealedAlterEgo(enemyScheme(theVillain), giveTough(theVillain)),
	"57009.when-revealed-hero": whenRevealedHero(enemyAttack(theVillain, { against: you }), giveTough(theVillain)),
	"57010.when-revealed": whenRevealed(ifThen(exists(query("character", {
		controller: "you",
		exhausted: false
	})), exhaust(each(YOUR_CHARACTERS)), surge())),
	"57010.boost": boost(chooseTarget("stomped", query("character", {
		controller: "you",
		exhausted: false
	}), { chooser: firstPlayer }), exhaust(chosen("stomped"))),
	"57011.when-revealed": whenRevealed(bindTargets("costliest", superlative("highest", each(query(["ally", "support"], {
		controller: "you",
		withoutKeyword: "permanent"
	})), printedCostOf(chosen("candidate")))), chooseTarget("slammed", { inSlot: "costliest" }, { chooser: firstPlayer }), discard(chosen("slammed")), placeThreat(printedCostOf(chosen("slammed")), theMainScheme, { bind: "slam" }), ifThen(not(varAtLeast("slam.amount", 1)), surge())),
	"57012.legal-practice-constant": constant(rule({
		kind: "threatCannotBeRemoved",
		target: { self: true },
		exceptBy: { not: { anyOf: [query("hero"), query("ally")] } }
	})),
	"57012.legal-practice-response": alterEgoResponse(after.youChangeForm(), { cost: exhaustYourHero }, removeThreat(3, self))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. None. */
var SYNTHEZOID_LEADERS_SHE_HULK_SKIPPED = {};
// ../cards/src/wave10/synthezoid/leaders/vision.ts
var HOST_VILLAIN = query("villain", { hostOfSelf: true });
/** The two faces of the one double-sided attachment, each by the title showing now (`TargetQuery.name` reads it). */
var DENSE = query("attachment", { name: "Dense" });
var INTANGIBLE = query("attachment", { name: "Intangible" });
/**
* "Vision's mass form attachment" (M2): "Mass form." on 57046a/b is a label, not the `form` keyword (curation
* `labelSentences`), so the attachment is named by its two face titles.
*/
var MASS_FORM = query("attachment", { anyOf: [{ name: "Dense" }, { name: "Intangible" }] });
var MASS_FORM_ATTACHMENT = each(MASS_FORM);
/**
* Setup (stages I and III): "The enemy team finds Vision's mass form attachment and attaches it to Vision, Dense side
* faceup." One copy exists, in the encounter deck on its Dense face (RRG 1.8 "Find", p. 19; "Search", p. 39: the deck
* is shuffled after).
*/
var visionSetup = () => setup(selectCards("mass", oneCopyOf(encounterCards(["deck"], MASS_FORM))), attachCard(chosen("mass"), theVillain), shuffleEncounterDeck());
/** When Revealed (stages II and IV): "Deal each player an encounter card. Vision cannot take damage this phase." */
var visionWhenRevealed = () => whenRevealed(dealEncounterCard(eachPlayer), applyRuleUntil({
	kind: "cannotTakeDamage",
	target: { self: true }
}, "endOfPhase"));
/**
* Every stage: "Forced Response: After resolving step 1 of the villain phase, flip Vision's mass form attachment."
* The same window as Public Outrage 56122b. A flip turns the card to its other face in place (RRG 1.8 "Flip", p. 20):
* it keeps its host, stays permanent and is not turned facedown.
*/
var visionForcedResponse = () => forcedResponse(on.villainStepResolved(), flipCard(MASS_FORM_ATTACHMENT));
/** "If the [Dense / Intangible] attachment is in play": the current face carries that title. */
var faceIs = (name) => faceNamed(MASS_FORM_ATTACHMENT, name);
/**
* Density Control: "If this activation is a [scheme], flip Vision's mass form attachment to [Intangible]." The flip
* happens only from the other face; "then, if the attachment flipped, discard this card" reads the face that results,
* so an attachment already on the named face (or one a rule stops from flipping) leaves the card in play.
*/
var densityFlip = (activation, from, to) => ifThen(eventKindIs(activation), [ifThen(faceIs(from), [flipCard(MASS_FORM_ATTACHMENT), ifThen(faceIs(to), discard(self))])]);
/** Solar Gem / Vision's Cape: "After you make a basic attack against Vision, spend [two types] → discard, flip". */
var basicAttackOnVision = () => after.attacks(query("identity"), {
	basic: true,
	byYou: true,
	target: HOST_VILLAIN
});
/**
* Vision, the Synthezoid Smackdown resistance leader (MC57 p. 7; docs/phase7-synthezoid.md sections 2.2, 7.2): stages
* 57040 to 57043, one VillainCard whose stages I and II are the standard game and III and IV the expert one. Hit
* points, ATK, SCH and Steady are data.
*
* **Dense / Intangible (57046a/b)**: one permanent double-sided attachment (M2 to M5). Dense prints +1 ATK. Intangible
* prints a Forced Interrupt: damage Vision would take is reduced by 1 (an interrupt, so a tough status card is used
* first, RRG 1.8 "Damage", p. 14; as Thanos's Armor).
*
* **Solar Gem (57047)** and **Vision's Cape (57048)**: unique attachments; the Hero Response is any player's (a card
* nobody controls, RRG 1.8 "Ability", p. 4), "you" the player who made the basic attack. **Mass Increase (57049)**:
* while Dense is in play, a character attacking Vision deals no damage and is stunned. **Density Control (57050)**:
* flips the attachment as above. Its "-constant" ref is the line the parser split off the interrupt ("Then, if ...
* discard this card"), scripted inside the interrupt, so the ref is empty.
*
* **Solar Beam (57051)**, **Superdense Strike (57052)**, **Phase Disruption (57053)**: the target of an encounter
* treachery with no printed "choose" is the first player's to pick (RRG 1.8 "First Player", p. 19). A target is valid
* if at least one effect can affect it (RRG 1.8 "Target", p. 43): Strike's damage (Dense) and Disruption's discard
* (Intangible) reach exhausted cards, so only the other face limits the choice to ready ones.
*
* **Just Passing Through (57054)**: When Defeated: the defeating player confuses their identity; "otherwise" (it was
* not given: already confused) they stun it (RRG 1.8 "Otherwise", p. 31).
*
* Cards (10):
* - 57040 Vision (villain)
* - 57046a Dense (attachment)
* - 57047 Solar Gem (attachment)
* - 57048 Vision's Cape (attachment)
* - 57049 Mass Increase (attachment)
* - 57050 Density Control (attachment)
* - 57051 Solar Beam (treachery)
* - 57052 Superdense Strike (treachery)
* - 57053 Phase Disruption (treachery)
* - 57054 Just Passing Through (side_scheme)
*/
var SYNTHEZOID_LEADERS_VISION = defineAbilities({
	"57040.setup": visionSetup(),
	"57040.vision-forced-response": visionForcedResponse(),
	"57041.when-revealed": visionWhenRevealed(),
	"57041.vision-forced-response": visionForcedResponse(),
	"57042.setup": visionSetup(),
	"57042.vision-forced-response": visionForcedResponse(),
	"57043.when-revealed": visionWhenRevealed(),
	"57043.vision-forced-response": visionForcedResponse(),
	"57046b.intangible-forced-interrupt": forcedInterrupt(when.damage("host"), preventDamage(1)),
	"57047.solar-gem-constant": constant(gainsKeyword({ name: "stalwart" }, HOST_VILLAIN)),
	"57047.solar-gem-response": heroResponse(basicAttackOnVision(), { cost: spend({
		energy: 1,
		physical: 1
	}) }, discard(self), flipCard(MASS_FORM_ATTACHMENT)),
	"57047.boost": boost(revealCard(self)),
	"57048.visions-cape-constant": constant(gainsKeyword({
		name: "retaliate",
		value: 1
	}, HOST_VILLAIN)),
	"57048.visions-cape-response": heroResponse(basicAttackOnVision(), { cost: spend({
		energy: 1,
		mental: 1
	}) }, discard(self), flipCard(MASS_FORM_ATTACHMENT)),
	"57048.boost": boost(revealCard(self)),
	"57049.mass-increase-forced-interrupt": forcedInterrupt(on.attacks(query("character"), { target: HOST_VILLAIN }), { while: faceIs("Dense") }, modifyAttack({ preventAllDamage: true }), stun(eventSource), discard(self)),
	"57050.density-control-forced-interrupt": forcedInterrupt(on.enemyActivates("host"), densityFlip("enemyScheme", "Dense", "Intangible"), densityFlip("enemyAttack", "Intangible", "Dense")),
	"57050.density-control-constant": constant(),
	"57051.when-revealed-alter-ego": whenRevealedAlterEgo(enemyScheme(theVillain, {
		schBonus: ifElse(exists(INTANGIBLE), 1, 0),
		bonusAfterInterrupts: true
	})),
	"57051.when-revealed-hero": whenRevealedHero(enemyAttack(theVillain, {
		against: you,
		atkBonus: ifElse(exists(DENSE), 1, 0),
		bonusAfterInterrupts: true
	})),
	"57052.when-revealed": whenRevealed(ifThen(exists(DENSE), chooseTarget("struck", query("character", { controller: "you" }), { chooser: firstPlayer }), chooseTarget("struck", query("character", {
		controller: "you",
		exhausted: false
	}), { chooser: firstPlayer })), exhaust(chosen("struck")), ifThen(exists(DENSE), dealDamage(2, chosen("struck"))), ifThen(exists(INTANGIBLE), flipCard(each(INTANGIBLE)))),
	"57053.when-revealed": whenRevealed(ifThen(exists(INTANGIBLE), chooseTarget("disrupted", query("upgrade", { controller: "you" }), { chooser: firstPlayer }), chooseTarget("disrupted", query("upgrade", {
		controller: "you",
		exhausted: false
	}), { chooser: firstPlayer })), ifThen(exists(INTANGIBLE), discard(chosen("disrupted")), exhaust(chosen("disrupted"))), ifThen(exists(DENSE), flipCard(each(DENSE)))),
	"57054.when-defeated": whenDefeated(giveStatus(identityOf(defeatingPlayer), "confused", { bind: "confused" }), ifThen(not(varAtLeast("confused.amount", 1)), stun(identityOf(defeatingPlayer))))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. None. */
var SYNTHEZOID_LEADERS_VISION_SKIPPED = {};
// ../cards/src/wave10/synthezoid/modular/shield-ops.ts
var MINION$2 = query("minion");
/**
* Modular set `shield_ops` (Registration side) (Synthezoid Smackdown, MC57; docs/phase7-synthezoid.md section 8.3).
* Patrol and Hinder 1[per_hero] are data.
*
* **S.H.I.E.L.D. Operator (57013)**: When Revealed: 2 threat on the main scheme.
*
* **Strategic Overwatch (57014)**: When Revealed: a tough status card on the enemy leader (the villain) and on each
* minion. Boost: one on the activating enemy.
*
* **Rapid Response (57015)**: When Revealed: discard encounter cards until a minion is discarded (the match stays in
* the discard pile). If the encounter deck empties first the search stops there, not continuing with the reshuffled
* deck (RRG 1.8 "Encounter Deck", p. 17): nothing is bound, no threat or damage is dealt. In alter-ego form, threat
* on the main scheme equal to that minion's SCH; in hero form, damage to your hero equal to its ATK. The minion's
* printed stat is read as the card lies in the discard pile (no modifiers apply there).
*
* **Homeland Security (57016)**: the first minion revealed each round gains surge (anyone's reveal).
*
* Cards (4):
* - 57013 S.H.I.E.L.D. Operator (minion)
* - 57014 Strategic Overwatch (treachery)
* - 57015 Rapid Response (treachery)
* - 57016 Homeland Security (side_scheme)
*/
var SYNTHEZOID_MODULAR_SHIELD_OPS = defineAbilities({
	"57013.when-revealed": whenRevealed(placeThreat(2, theMainScheme)),
	"57014.when-revealed": whenRevealed(giveTough(enemyLeader), giveTough(each(MINION$2))),
	"57014.boost": boost(giveTough(activatingEnemy)),
	"57015.when-revealed": whenRevealed(discardEncounterUntil(MINION$2, "found"), ifThen(inForm$1("alterEgo"), placeThreat(statOf(chosen("found"), "sch"), theMainScheme), takeDamage(statOf(chosen("found"), "atk")))),
	"57016.homeland-security-constant": constant(firstRevealGainsSurge(MINION$2, "round"))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. Delete a line as its ref is scripted. */
var SYNTHEZOID_MODULAR_SHIELD_OPS_SKIPPED = {};
// ../cards/src/wave10/synthezoid/modular/thunderbolts.ts
var MINION$1 = query("minion");
var THUNDERBOLT_MINION = query("minion", { trait: trait("THUNDERBOLT") });
/**
* "[Effect] your leader. Otherwise, [effect] you." An ability that refers to "your leader" cannot be resolved in a
* cooperative game, where the "Otherwise" sentence resolves instead (MC57 p. 4; RRG 1.8 "Otherwise", p. 31). The
* leader is read, not the game mode, as Luke Cage and Jessica Jones (`wave10/cw/modular/defenders.ts`) do.
*/
var stunYourLeaderOtherwiseYou = ifThen(valueAtLeast(refCount(yourLeader), 1), stun(yourLeader), stun(yourIdentity));
var confuseYourLeaderOtherwiseYou = ifThen(valueAtLeast(refCount(yourLeader), 1), confuse(yourLeader), confuse(yourIdentity));
/**
* "Deal N damage to a character you control." Nothing says "choose", so with several characters the first player
* selects (RRG 1.8 "First Player", p. 19).
*/
var damageCharacterYouControl = (n) => [chooseTarget("hit", query("character", { controller: "you" }), { chooser: firstPlayer }), dealDamage(n, chosen("hit"))];
var damageYourLeaderOtherwiseCharacter = (leaderDamage, otherwise) => ifThen(valueAtLeast(refCount(yourLeader), 1), dealDamage(leaderDamage, yourLeader), damageCharacterYouControl(otherwise));
/**
* Modular set `thunderbolts_modular` (Registration side) (Synthezoid Smackdown, MC57; docs/phase7-synthezoid.md section
* 7.3). Hinder 1[per_hero] on The Thunderbolts is a data keyword. Every "your leader" sentence resolves its "Otherwise"
* in a cooperative game (see `stunYourLeaderOtherwiseYou`); "you" in a Boost is the defending player.
*
* **Atlas (57017)**, **Songbird (57018)**: When Revealed and Boost: stun (confuse) your leader, otherwise you are
* stunned (confused).
*
* **Penance (57019)**: When Revealed: 2 damage to your leader, otherwise 2 damage to a character you control. Boost:
* 2 damage to your leader, otherwise 1 damage to a character you control.
*
* **Justice Like Lightning (57020)** (docs/phase7-synthezoid.md M8): each minion activates against the player it is
* engaged with; otherwise (no minion in play) the enemy leader activates against you. No boost card is given for these
* activations: `enemyActivates(..., { noBoost: true })`, the engine's existing option (the M8 gap was only a search
* miss). Same text and shape as Street Defenders (`STREET_DEFENDERS` in `defenders.ts`); written here rather than
* imported so this module has no dependency on the Civil War sets.
*
* **The Thunderbolts (57021)**: threat cannot be removed from this scheme while a Thunderbolt minion is in play (every
* removal is stopped, RRG 1.8 "'Cannot'", p. 11).
*
* Cards (5):
* - 57017 Atlas (minion)
* - 57018 Songbird (minion)
* - 57019 Penance (minion)
* - 57020 Justice Like Lightning (treachery)
* - 57021 The Thunderbolts (side_scheme)
*/
var SYNTHEZOID_MODULAR_THUNDERBOLTS = defineAbilities({
	"57017.when-revealed": whenRevealed(stunYourLeaderOtherwiseYou),
	"57017.boost": boost(stunYourLeaderOtherwiseYou),
	"57018.when-revealed": whenRevealed(confuseYourLeaderOtherwiseYou),
	"57018.boost": boost(confuseYourLeaderOtherwiseYou),
	"57019.when-revealed": whenRevealed(damageYourLeaderOtherwiseCharacter(2, 2)),
	"57019.boost": boost(damageYourLeaderOtherwiseCharacter(2, 1)),
	"57020.when-revealed": whenRevealed(ifThen(exists(MINION$1), enemyActivates(each(MINION$1), { noBoost: true }), enemyActivates(enemyLeader, {
		against: you,
		noBoost: true
	}))),
	"57021.the-thunderbolts-constant": constant(rule({
		kind: "threatCannotBeRemoved",
		target: { self: true },
		while: exists(THUNDERBOLT_MINION)
	}))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. Delete a line as its ref is scripted. */
var SYNTHEZOID_MODULAR_THUNDERBOLTS_SKIPPED = {};
// ../cards/src/wave10/synthezoid/modular/taskmaster.ts
var TASKMASTER = "Taskmaster";
/** The character a Sword or a Shield is attached to ("attached character"): Taskmaster, or the enemy leader. */
var HOST = query("character", { hostOfSelf: true });
/** "Give the enemy leader a tough status card and a facedown boost card." */
var TOUGH_AND_BOOST = [giveTough(enemyLeader), giveBoostCard(enemyLeader)];
/**
* Modular set `taskmaster_modular` (Registration side) (Synthezoid Smackdown, MC57; docs/phase7-synthezoid.md section
* 8.3). Retaliate 1, Toughness and Villainous (Taskmaster; RRG 1.8 p. 47), both attachments' "Attach to Taskmaster.
* Otherwise, attach to the enemy leader." (M9), their stat modifiers (+1 ATK, +1 SCH) and Hinder 1[per_hero] are data.
*
* **Taskmaster (57022)**: When Revealed: he activates against you (he engages the revealing player first, as any
* revealed minion does), attacking a player in hero form and scheming against one in alter-ego form (RRG 1.8
* "Activation", p. 6).
*
* **Taskmaster's Sword (57023)**: the attached character's attacks gain piercing. Hero Action: spend a [mental] and a
* [physical] resource to discard this card.
*
* **Taskmaster's Shield (57024)**: Forced Interrupt: when the attached character would take any amount of damage,
* reduce that amount by 1: an interrupt (`preventDamage(1)`, as Warning 09021), not a constant, so a tough status card
* is used first (RRG 1.8 Appendix III timing priority). Hero Action: spend a [mental] and a [physical] resource to discard this card.
*
* **Mimicked Move (57025)**: "If Taskmaster is in play, he attacks your leader. Otherwise, give the enemy leader a
* tough status card and a facedown boost card." In a cooperative game there is no "your leader" to attack (MC57 p. 4),
* so the first sentence cannot resolve and "Otherwise" does even with Taskmaster in play (RRG 1.8 "Otherwise", p. 31;
* docs/phase7-synthezoid.md M13); "enemy leader" is the villain (ruling July 9, 2026 R3). The attack on your leader
* is competitive only, written in full as a marker. Boost: the activating enemy gets an additional boost card.
*
* **Taskmaster's Academy (57026)**: When Defeated: the enemy leader is given a tough status card and a facedown boost
* card.
*
* Cards (5):
* - 57022 Taskmaster (minion)
* - 57023 Taskmaster's Sword (attachment)
* - 57024 Taskmaster's Shield (attachment)
* - 57025 Mimicked Move (treachery)
* - 57026 Taskmaster's Academy (side_scheme)
*/
var SYNTHEZOID_MODULAR_TASKMASTER = defineAbilities({
	"57022.when-revealed": whenRevealed(enemyActivates(self, { against: you })),
	"57023.taskmasters-sword-constant": constant(attacksGainKeywords(["piercing"], { attacker: HOST })),
	"57023.taskmasters-sword-action": heroAction({ cost: spend({
		mental: 1,
		physical: 1
	}) }, discard(self)),
	"57024.taskmasters-shield-forced-interrupt": forcedInterrupt(on.damage("host"), preventDamage(1)),
	"57024.taskmasters-shield-action": heroAction({ cost: spend({
		mental: 1,
		physical: 1
	}) }, discard(self)),
	"57025.when-revealed": whenRevealed(ifThen(inCompetitiveMode(), ifThen(exists(query("minion", { name: TASKMASTER })), [enemyAttacksEnemy(each(query("minion", { name: TASKMASTER })), yourLeader, { boost: true })], TOUGH_AND_BOOST), TOUGH_AND_BOOST)),
	"57025.boost": boost(modifyAttack({ extraBoostCards: 1 })),
	"57026.when-defeated": whenDefeated(...TOUGH_AND_BOOST)
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. Delete a line as its ref is scripted. */
var SYNTHEZOID_MODULAR_TASKMASTER_SKIPPED = {};
// ../cards/src/wave10/synthezoid/modular/deadly-duo.ts
/** "For each different card type discarded this way": the engine's `distinctCardTypes` over the milled cards. */
var distinctTypesOf$1 = (cardsRef) => ({
	kind: "distinctCardTypes",
	cards: cardsRef
});
var HOST_MINION = query("minion", { hostOfSelf: true });
/** "A card you control" with a cost: an ally, support or upgrade of yours in play (Burn Notice's pool shape). */
var CARD_YOU_CONTROL = {
	categories: [
		"ally",
		"support",
		"upgrade"
	],
	controller: "you",
	withoutKeyword: "permanent"
};
var UPGRADE_YOU_CONTROL = query("upgrade", {
	controller: "you",
	withoutKeyword: "permanent"
});
/**
* Modular set `deadly_duo` (Registration side) (Synthezoid Smackdown, MC57; docs/phase7-synthezoid.md section 8.3).
* Hinder 1[per_hero] on Deadly Duo is a data keyword.
*
* **Jester (57027)**: When Revealed: discard the top 3 cards of your deck (a shorter deck discards what it has, RRG 1.8
* "Player Deck", p. 33), then take 1 indirect damage per different card type discarded. The revealer divides it among
* the characters they control (RRG 1.8 "Indirect Damage").
*
* **Jack O'Lantern (57028)**: the same mill, then 1 threat on the main scheme per different card type.
*
* **Mad Jack's Platform (57029)**: twin of Civil War's Resistance Fighter 56191. The attach sentence is the data host
* (`attachesTo`: a minion; `hostChosenBy: "enemyTeam"`, several hosts being the first player's choice in a prompt
* marked as the enemy team's); with no minion in play the card gains surge (`cannotAttach`). The attached minion gets
* +4 hit points and gains stalwart; its +1 ATK and +1 SCH are data. Boost: it is attached to a minion engaged with you.
*
* **Jester's Yo-Yo (57030)**: When Revealed: discard the highest-cost card you control, an ally, support or upgrade
* (a tie is the first player's choice, RRG 1.8 "First Player" p. 19); with no non-permanent one the card gains surge
* ("Otherwise" fires when the first sentence cannot resolve, RRG 1.8 p. 31). Boost: discard a non-permanent upgrade you
* control, if any.
*
* **Deadly Duo (57031)**: When Defeated: each player discards the top 8 cards of their deck.
*
* Cards (5):
* - 57027 Jester (minion)
* - 57028 Jack O'Lantern (minion)
* - 57029 Mad Jack's Platform (attachment)
* - 57030 Jester's Yo-Yo (treachery)
* - 57031 Deadly Duo (side_scheme)
*/
var SYNTHEZOID_MODULAR_DEADLY_DUO = defineAbilities({
	"57027.when-revealed": whenRevealed(moveCards(topOfDeck(3, you), "discard", "milled"), dealIndirectDamage(you, distinctTypesOf$1(chosen("milled")))),
	"57028.when-revealed": whenRevealed(moveCards(topOfDeck(3, you), "discard", "milled"), placeThreat(distinctTypesOf$1(chosen("milled")), theMainScheme)),
	"57029.mad-jacks-platform-constant": cannotAttach(surge()),
	"57029.mad-jacks-platform-constant-2": constant(gets("hp", 4, HOST_MINION), gainsKeyword({ name: "stalwart" }, HOST_MINION)),
	"57029.boost": boost(chooseTarget("host", query("minion", { engagedWithPlayer: you }), { chooser: firstPlayer }), attachCard(self, chosen("host"))),
	"57030.when-revealed": whenRevealed(ifThen(exists(CARD_YOU_CONTROL), [
		bindTargets("costly", superlative("highest", each(CARD_YOU_CONTROL), printedCostOf({
			kind: "slot",
			slot: "candidate"
		}))),
		chooseTarget("lost", { inSlot: "costly" }, { chooser: firstPlayer }),
		discard(chosen("lost"))
	], surge())),
	"57030.boost": boost(chooseTarget("lost", UPGRADE_YOU_CONTROL, { chooser: firstPlayer }), discard(chosen("lost"))),
	"57031.when-defeated": whenDefeated(forEachPlayer(eachPlayer, moveCards(topOfDeck(8, thatPlayer), "discard")))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. Delete a line as its ref is scripted. */
var SYNTHEZOID_MODULAR_DEADLY_DUO_SKIPPED = {};
// ../cards/src/wave10/synthezoid/modular/young-avengers.ts
var MINION = query("minion");
/**
* Modular set `young_avengers` (Resistance side) (Synthezoid Smackdown, MC57; docs/phase7-synthezoid.md section 8.3).
* Toughness, Guard and Hinder 1[per_hero] are data.
*
* **Patriot (57055)**: When Revealed: a tough status card on the enemy leader (the villain).
*
* **Hawkeye (57056)**: [star] his attacks gain piercing and ranged. When Revealed: you discard an upgrade you control
* (you choose; none: nothing).
*
* **Stature (57057)**: When Revealed: you discard a support you control (you choose; none: nothing).
*
* **Teenage Superheroes (57058)**: resolves the printed When Revealed of each minion in play, this card's revealer
* being "you" for them. A minion's incite and surge are When Revealed abilities, resolve with its printed ones and
* count as resolved (FFG ruling, September 22, 2026; owner decision 2026-10-20, revising docs/phase7-wave4.md §4 Q23
* and spec M6's Citywide Crisis reading). If none resolved, this card gains surge.
*
* **Young Avengers (57059)**: the first minion revealed each round gains surge (anyone's reveal).
*
* Cards (5):
* - 57055 Patriot (minion)
* - 57056 Hawkeye (minion)
* - 57057 Stature (minion)
* - 57058 Teenage Superheroes (treachery)
* - 57059 Young Avengers (side_scheme)
*/
var SYNTHEZOID_MODULAR_YOUNG_AVENGERS = defineAbilities({
	"57055.when-revealed": whenRevealed(giveTough(enemyLeader)),
	"57056.hawkeye-constant": constant(attacksGainKeywords(["piercing", "ranged"], { attacker: { self: true } })),
	"57056.when-revealed": whenRevealed(chooseTarget("lost", query("upgrade", { controller: "you" })), discard(chosen("lost"))),
	"57057.when-revealed": whenRevealed(chooseTarget("lost", query("support", { controller: "you" })), discard(chosen("lost"))),
	"57058.when-revealed": whenRevealed(resolveWhenRevealedOf(each(MINION), { bind: "revealed" }), ifThen(not(varAtLeast("revealed.count")), surge())),
	"57059.young-avengers-constant": constant(firstRevealGainsSurge(MINION, "round"))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. Delete a line as its ref is scripted. */
var SYNTHEZOID_MODULAR_YOUNG_AVENGERS_SKIPPED = {};
// ../cards/src/wave10/synthezoid/modular/scarlet-twins.ts
/**
* "You are stunned. Otherwise, <fallback>": when the identity cannot be given the status (it already has one, stalwart,
* a "cannot be stunned" rule) the first sentence cannot resolve and "Otherwise" does (RRG 1.8 "Otherwise", p. 31;
* "Status Cards", p. 41).
*/
var otherwiseUnless = (status, give, fallback) => ifThen(exists(query("identity", {
	controller: "you",
	...canTakeStatus(status)
})), give, fallback);
var stunnedOtherwise = (fallback) => otherwiseUnless("stunned", stun(yourIdentity), fallback);
var confusedOtherwise = (fallback) => otherwiseUnless("confused", confuse(yourIdentity), fallback);
/**
* Modular set `scarlet_twins` (Resistance side) (Synthezoid Smackdown, MC57; docs/phase7-synthezoid.md section 8.3).
* Quickstrike (Speed), Incite 1 (Wiccan) and Hinder 1[per_hero] (Superpowered Siblings) are data keywords.
*
* **Speed (57060)**: When Revealed: you are stunned; if you cannot be, deal 2 damage to your identity.
* **Wiccan (57061)**: When Revealed: you are confused; if you cannot be, 2 threat on the main scheme.
*
* **Superspeed (57062)**: When Revealed: discard 1 random card from your hand and take indirect damage equal to its
* printed cost (the revealer divides it, RRG 1.8 "Indirect Damage"); an empty hand discards nothing and takes none.
* Boost: discard 1 card from your hand (the defending player's choice).
*
* **Spellcasting (57063)**: an obligation, so its "you" is the player whose play area holds it (RRG 1.8 "Obligation",
* p. 30). Forced Interrupt when that player plays a card: cancel its effects (RRG 1.8 "Cancel", p. 11: the card is
* still played, its cost paid), discard it, then discard Spellcasting. When the play interrupt resolves the card is on
* the table, not yet in play; `discard(eventTarget)` discards it (an event is also discarded by the cancel rule
* itself). "Then" is skipped if the cancel could not happen (RRG 1.8 "Then", p. 44).
*
* **Superpowered Siblings (57064)**: When Defeated: the player who defeated it discards 1 card from their hand (their
* choice). Engine reading: with no defeating player, nobody discards.
*
* Cards (5):
* - 57060 Speed (minion)
* - 57061 Wiccan (minion)
* - 57062 Superspeed (treachery)
* - 57063 Spellcasting (obligation)
* - 57064 Superpowered Siblings (side_scheme)
*/
var SYNTHEZOID_MODULAR_SCARLET_TWINS = defineAbilities({
	"57060.when-revealed": whenRevealed(stunnedOtherwise(dealDamage(2, yourIdentity))),
	"57061.when-revealed": whenRevealed(confusedOtherwise(placeThreat(2, theMainScheme))),
	"57062.when-revealed": whenRevealed(selectCards("card", zone("hand", you, { random: 1 })), moveCards(cards(chosen("card")), "discard"), ifThen(valueAtLeast(refCount(chosen("card")), 1), dealIndirectDamage(you, printedCostOf(chosen("card"))))),
	"57062.boost": boost(discardFromHand(1, you)),
	"57063.obligation": forcedInterrupt(on.youPlay({}), cancelIt(), discard(eventTarget), andThen(discard(self))),
	"57064.when-defeated": whenDefeated(discardFromHand(1, defeatingPlayer))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. Delete a line as its ref is scripted. */
var SYNTHEZOID_MODULAR_SCARLET_TWINS_SKIPPED = {};
// ../cards/src/wave10/synthezoid/modular/moon-knight.ts
/**
* Modular set `moon_knight_modular` (Resistance side) (Synthezoid Smackdown, MC57; docs/phase7-synthezoid.md section 8.3).
* Retaliate 2 and Toughness (Moon Knight) and Hinder 1[per_hero] (Khonshu's Avatar) are data keywords.
*
* **Moon Knight (57065)**: When Revealed: resolve the "When Revealed" ability of the topmost treachery in the encounter
* discard pile. Current text adds "(Limit once per phase.)" (RRG 1.8 errata; the printed card lacks it): the limit is
* the ability's own `limit`, counted per card instance, so it also holds when another card resolves this ability
* (`resolveSpecials`), where a limited-out step does not count as resolved (RRG 1.8 "Resolve", p. 37). Not a
* reveal of that treachery (it announces nothing), but its incite and surge are When Revealed abilities and resolve
* with its printed ones, in the order the first player chooses (RRG 1.8 "Simultaneous Resolution", p. 40; FFG
* ruling, September 22, 2026; owner decision 2026-10-20,
* revising docs/phase7-wave4.md §4 Q23; spec §S7 E37). Khonshu's Avatar (57068) resolves its treachery's the same
* way. With no treachery in the discard pile nothing happens. "You" in the borrowed ability is the player revealing
* Moon Knight.
*
* **Crescent Dart (57066)**: the attach sentence (Moon Knight, otherwise the enemy leader) and +2 ATK are data. Forced
* Interrupt when the attached enemy attacks: that attack gains piercing and ranged, and the card is discarded at the
* end of that attack (the Ahab's Energy Spear shape, `45099`).
*
* **Fist of Khonshu (57067)**: When Revealed: exhaust your identity and deal 2 damage to it (two instructions joined by
* "and", RRG 1.8 p. 7: an identity that is already exhausted still takes the damage). Boost: exhaust your identity.
*
* **Khonshu's Avatar (57068)**: When Defeated: discard from the top of the encounter deck until a treachery is
* discarded (it stops if the deck runs out, RRG 1.8 p. 17), then resolve that card's When Revealed.
* "You" in it is the first player: the text names no player (RRG 1.8 p. 19), not the defeating player.
*
* Cards (4):
* - 57065 Moon Knight (minion)
* - 57066 Crescent Dart (attachment)
* - 57067 Fist of Khonshu (treachery)
* - 57068 Khonshu's Avatar (side_scheme)
*/
var SYNTHEZOID_MODULAR_MOON_KNIGHT = defineAbilities({
	"57065.when-revealed": {
		...whenRevealed(selectCards("topmost", encounterCards(["discard"], query("treachery"), { topmostOnly: true })), resolveWhenRevealedOf(chosen("topmost"))),
		limit: oncePerPhase
	},
	"57066.crescent-dart-forced-interrupt": forcedInterrupt(on.enemyAttacks("host"), modifyAttack({ keywords: ["piercing", "ranged"] }), atEndOfAttack(discard(self))),
	"57067.when-revealed": whenRevealed(exhaust(yourIdentity), dealDamage(2, yourIdentity)),
	"57067.boost": boost(exhaust(yourIdentity)),
	"57068.when-defeated": whenDefeated(discardEncounterUntil(query("treachery"), "found"), resolveWhenRevealedOf(chosen("found")))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. Delete a line as its ref is scripted. */
var SYNTHEZOID_MODULAR_MOON_KNIGHT_SKIPPED = {};
// ../cards/src/wave10/synthezoid/modular/royal-guard.ts
var HUNTED = trait("HUNTED");
/** "For each different card type discarded this way": the engine's `distinctCardTypes` over the milled cards. */
var distinctTypesOf = (cardsRef) => ({
	kind: "distinctCardTypes",
	cards: cardsRef
});
/** "If you have the Hunted trait, [minion] activates against you. Otherwise, discard the top 2 cards of your deck." */
var huntedOrMill = () => whenRevealed(ifThen(youHaveTrait(HUNTED), enemyActivates(self, { against: you }), moveCards(topOfDeck(2, you), "discard")));
/**
* Modular set `royal_guard` (Resistance side) (Synthezoid Smackdown, MC57; docs/phase7-synthezoid.md section 8.3).
*
* **Janus (57069), Amir (57070)**: When Revealed: a revealer with the Hunted trait (granted by Blood Debt) is attacked
* or schemed against by the minion ("activates against you", read as the effect resolves, RRG 1.8 "Activation", p. 6);
* otherwise they discard the top 2 cards of their deck (a shorter deck discards what it has, p. 33).
*
* **Atlanteans (57071)**: When Revealed: discard the top 3 cards, then by form: alter-ego, 1 threat on the main scheme
* per different card type discarded; hero, 1 indirect damage to the revealer per different type (the revealer
* divides it, RRG 1.8 "Indirect Damage").
*
* **Blood Debt (57072)**: an obligation, so its "you" is the player whose play area holds it (RRG 1.8 "Obligation",
* p. 30). The constant gives that player the Hunted trait; the Alter-Ego Action pays 8 cards from the deck top and
* discards the obligation to the encounter discard pile. It has no When Revealed of its own.
*
* **The Royal Guard (57073)**: Hinder 1[per_hero] is a data keyword. When Defeated: the enemy team (the first player in
* a marked prompt) searches the encounter deck and discard pile for a copy of Blood Debt and deals it facedown to the
* player who defeated the scheme (nobody, if no player did); the deck is shuffled afterwards (RRG 1.8 "Search", p. 39).
* No copy found: nothing is dealt.
*
* Cards (5):
* - 57069 Janus (minion)
* - 57070 Amir (minion)
* - 57071 Atlanteans (treachery)
* - 57072 Blood Debt (obligation)
* - 57073 The Royal Guard (side_scheme)
*/
var SYNTHEZOID_MODULAR_ROYAL_GUARD = defineAbilities({
	"57069.when-revealed": huntedOrMill(),
	"57070.when-revealed": huntedOrMill(),
	"57071.when-revealed": whenRevealed(moveCards(topOfDeck(3, you), "discard", "milled"), ifThen(isAlterEgo(), placeThreat(distinctTypesOf(chosen("milled")), theMainScheme)), ifThen(isHero(), dealIndirectDamage(you, distinctTypesOf(chosen("milled"))))),
	"57072.blood-debt-constant": constant(gainsTrait(HUNTED, YOUR_IDENTITY)),
	"57072.blood-debt-action": alterEgoAction({ cost: discardTopOfDeckCost(8) }, moveCards(cards(self), "discard")),
	"57073.when-defeated": whenDefeated(chooseCards("found", encounterCards(["deck", "discard"], query("obligation", { name: "Blood Debt" })), {
		min: 1,
		max: 1,
		chooser: enemyTeamChooses
	}), dealAsEncounterCard(chosen("found"), defeatingPlayer), shuffleEncounterDeck())
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. Delete a line as its ref is scripted. */
var SYNTHEZOID_MODULAR_ROYAL_GUARD_SKIPPED = {};
// ../cards/src/wave10/synthezoid/competitive/leader-cards.ts
/**
* "Your She-Hulk leader attacks the enemy leader." (She-Hulk Smash): the leader-versus-leader attack, MC56 p. 16 (MC56
* pp. 16-17, 20 (scenario rules override RRG per Golden Rule, RRG p. 4); Q6, settled 2026-11-20): your leader is given
* a boost card from the deck of the area it sits in, turned by the first player of the team in that area, no defender,
* no guard. Written as the Civil War leader attack events are (`cw/competitive/leader-cards.ts`).
*/
var LEADER_ATTACKS_ENEMY_LEADER = enemyAttacksEnemy(yourLeader, enemyLeader, { boost: true });
/**
* "The Dense / Intangible attachment" of the Vision leader this card's controller is fighting for: the one double-sided
* mass form attachment (docs/phase7-synthezoid.md M2), named by its two face titles as `leaders/vision.ts` does. It sits
* on "your Vision leader", in the other team's area, so the query reaches across areas (`anyGameArea`).
*/
var YOUR_MASS_FORM = query("attachment", {
	anyOf: [{
		name: "Dense",
		host: yourLeader
	}, {
		name: "Intangible",
		host: yourLeader
	}],
	anyGameArea: true
});
/** "If Vision's mass form attachment is [Dense / Intangible]": the face showing now. */
var massFormIs = (name) => faceNamed(each(YOUR_MASS_FORM), name);
/**
* The eight leader player cards (She-Hulk 57032 to 57035, Vision 57074 to 57077) of Synthezoid Smackdown (MC57;
* docs/phase7-synthezoid.md section 8.3 item 14). Competitive only (the data's `specificTo`), so "your leader" always
* resolves in a game that seats one; cooperatively a clause aimed at it does nothing (MC56 p. 6).
*
* "The main scheme" is the main scheme of the card controller's own game area (the one the enemy leader's scenario
* puts in front of the team); "your leader's main scheme" is the other team's (MC56 p. 16).
*
* She-Hulk
* - 57032 You're Out of Order!: Interrupt to threat placed on the main scheme, prevent 3 of it.
* - 57033 She-Hulk Smash: the leader-versus-leader attack; with a [physical] resource paid, stun the enemy leader.
* - 57034 Make Me Angry: attaches to your leader (card data); after a hero or leader attacks her, she attacks that
*   character (a leader-versus-leader attack if it is a leader), then this is discarded.
* - 57035 Legal Counsel: after you spend it, move 1 threat from the main scheme to your leader's main scheme.
*
* Vision
* - 57074 Calculated Risk: search the top 5 of your leader's encounter deck (in the other team's area) for a card, deal
*   it facedown to the first player on the enemy team (that team's token holder), then shuffle that deck.
* - 57075 Synthezoid Strike: the leader-versus-leader attack; a Dense Vision gets +1 ATK and piercing for it, an
*   Intangible one flips to Dense first (reading A, docs/competitive-mode-plan.md section 1.10).
* - 57076 Phased Out: discard an attachment on the enemy leader printing Hero Action or Hero Response (current text,
*   errata RRG v1.8 p. 70 and the March 19, 2026 ruling: the printed "Hero Interrupt" is "Hero Action").
* - 57077 Android Assistance: when you spend it, flip your leader's mass form attachment.
*
* All eight are scripted.
*/
var SYNTHEZOID_COMPETITIVE_LEADER_CARDS = defineAbilities({
	"57032.youre-out-of-order-interrupt": interrupt(when.threatPlaced(query("mainScheme")), preventThreat(3)),
	"57033.she-hulk-smash-action": action({ readsPaidTypes: { types: ["physical"] } }, LEADER_ATTACKS_ENEMY_LEADER, ifThen(paidWith("physical"), stun(enemyLeader))),
	"57034.make-me-angry-forced-response": forcedResponse(on.attacks(query(["hero", "villain"], { anyGameArea: true }), { target: query("villain", {
		hostOfSelf: true,
		anyGameArea: true
	}) }), ifThen(refMatches(eventSource, query("villain", { anyGameArea: true })), enemyAttacksEnemy(host, eventSource, { boost: true }), enemyAttack(host, { targetCharacter: eventSource })), andThen(discard(self))),
	"57035.legal-counsel-response": heroResponse(on.youSpendThis(), moveThreat(theMainScheme, yourLeadersMainScheme, { amount: 1 })),
	"57074.calculated-risk-action": action(chooseCards("found", encounterCards(["deck"], void 0, 5, yourLeader), {
		min: 1,
		max: 1,
		search: true
	}), dealAsEncounterCard(chosen("found"), enemyTeamFirstPlayer), shuffleEncounterDeck(yourLeader)),
	"57075.synthezoid-strike-action": action(ifThen(massFormIs("Dense"), enemyAttacksEnemy(yourLeader, enemyLeader, {
		boost: true,
		atkBonus: 1,
		keywords: ["piercing"]
	}), [ifThen(massFormIs("Intangible"), flipCard(each(YOUR_MASS_FORM))), LEADER_ATTACKS_ENEMY_LEADER])),
	"57076.phased-out-action": action(chooseTarget("attachment", query("attachment", {
		host: enemyLeader,
		printsAbility: {
			kinds: ["action", "response"],
			form: "hero"
		}
	})), discard(chosen("attachment"))),
	"57077.android-assistance-interrupt": heroInterrupt(on.youSpendThis(), flipCard(each(YOUR_MASS_FORM)))
});
/**
* Refs of this module's cards deliberately left unscripted, each with its written reason. Delete a line as its ref is
* scripted.
*/
var SYNTHEZOID_COMPETITIVE_LEADER_CARDS_SKIPPED = {};
// ../cards/src/wave10/synthezoid/competitive/standard-pvp.ts
var reuse = (ref) => {
	const definition = COMPETITIVE_STANDARD_PVP[ref];
	if (!definition) throw new Error(`Civil War Standard PvP script ${ref} is missing`);
	return definition;
};
/**
* The two Standard PvP sets (57036 to 57039b, 57078 to 57081b) of Synthezoid Smackdown (MC57;
* docs/phase7-synthezoid.md sections 1.6, 8.3 item 14). They are reprints of Civil War's Standard PvP cards (the
* data points each at the Civil War scan, and the printed text is the same), so each ref reuses that card's script
* (plain data) under the new id, the way the main schemes do. Competitive only: the Civil War scripts keep the
* sentences the engine cannot run yet as `competitiveOnly` markers, and the data marks the sets competitive-only so
* no cooperative scenario seats them.
*
* 57036 = 56125, 57037 = 56126, 57038 = 56127, 57039a/b = 56128a/b (registration);
* 57078 = 56203, 57079 = 56204, 57080 = 56205, 57081a/b = 56206a/b (resistance).
*
* Cards (10):
* - 57036 Righteous Cause (treachery)
* - 57037 Whatever It Takes (treachery)
* - 57038 Targeted Strike (treachery)
* - 57039a Choosing Sides (side_scheme)
* - 57039b Now It's Personal (obligation)
* - 57078 Righteous Cause (treachery)
* - 57079 Whatever It Takes (treachery)
* - 57080 Targeted Strike (treachery)
* - 57081a Choosing Sides (side_scheme)
* - 57081b Now It's Personal (obligation)
*/
var SYNTHEZOID_COMPETITIVE_STANDARD_PVP = {
	"57036.when-revealed": reuse("56125.when-revealed"),
	"57037.when-revealed-alter-ego": reuse("56126.when-revealed-alter-ego"),
	"57037.when-revealed-hero": reuse("56126.when-revealed-hero"),
	"57038.when-revealed": reuse("56127.when-revealed"),
	"57038.boost": reuse("56127.boost"),
	"57039a.choosing-sides-constant": reuse("56128a.choosing-sides-constant"),
	"57039a.choosing-sides-forced-response": reuse("56128a.choosing-sides-forced-response"),
	"57039b.now-its-personal-constant": reuse("56128b.now-its-personal-constant"),
	"57039b.now-its-personal-action": reuse("56128b.now-its-personal-action"),
	"57078.when-revealed": reuse("56203.when-revealed"),
	"57079.when-revealed-alter-ego": reuse("56204.when-revealed-alter-ego"),
	"57079.when-revealed-hero": reuse("56204.when-revealed-hero"),
	"57080.when-revealed": reuse("56205.when-revealed"),
	"57080.boost": reuse("56205.boost"),
	"57081a.choosing-sides-constant": reuse("56206a.choosing-sides-constant"),
	"57081a.choosing-sides-forced-response": reuse("56206a.choosing-sides-forced-response"),
	"57081b.now-its-personal-constant": reuse("56206b.now-its-personal-constant"),
	"57081b.now-its-personal-action": reuse("56206b.now-its-personal-action")
};
/** Refs of this module's cards deliberately left unscripted, each with its written reason. None. */
var SYNTHEZOID_COMPETITIVE_STANDARD_PVP_SKIPPED = {};
// ../cards/src/wave10/wonder_man/wonder-man/identity.ts
var IONIC_PHYSIOLOGY$2 = named("Ionic Physiology");
/**
* Wave 10 scripting module `wonder_man/wonder-man/identity` (docs/phase7-wave10-hero-packs.md H2, H3.12, H3.15, H8.4
* line HS1).
*
* Cards (2):
* - 58001a Wonder Man (hero_identity)
* - 58002 Ionic Physiology (upgrade)
*
* The identity card's other face is 58001b Simon Williams (alter ego).
*
* **58001a.wonder-man-constant** (hero face): "Wonder Man gets +1 ATK for each card tucked under Ionic Physiology." The
* count is read live from the card by name, so it is 0 with nothing tucked and follows every tuck and discard.
*
* **58001a.wonder-man-forced-response** (hero face): "Forced Response: After Wonder Man makes a basic attack, discard
* each card tucked under Ionic Physiology." `basicPowerUsed` narrowed to the attack power: an event's attack is not a
* basic attack and leaves the tucked cards where they are. Forced, so the bonus ends whether he likes it or not. March 6,
* 2026 - Ruling 4 puts it last (step 6): Ionic Physiology tucks the event played during the attack (step 3), that
* event's ATK adjusts the attack (step 2) and its tucked card is discarded with the rest after the attack.
*
* **58001b.simon-williams-constant** (alter-ego face): "You may include events with a printed [energy] resource icon
* from any aspect in your deck." Deck building, carried by the card data (`deckbuilding.offAspectAllowance`) and
* enforced by `validateDeck` (proved in `wave10/wonder-man-deck.test.ts`); the ref is an empty constant, as for
* `56084.life-model-decoy-constant`.
*
* **58001b.setup**: "Setup: Put Ionic Physiology into play." Permanent, so it was set aside before setup step 1 (RRG
* 1.8 "Permanent", p. 32) and is taken from there, attached to Wonder Man.
*
* **58002.ionic-physiology-constant**: "Max 3 cards tucked here." A tuck beyond three is refused (the engine's
* `tuckLimit`).
*
* **58002.ionic-physiology-response**: "Response: After you play an event with a printed [energy] resource, tuck that
* event from your discard pile under this card. Then, heal 1 damage from your identity." Errata (RRG 1.8 p. 70; March
* 6, 2026 - Ruling 3 (1)): the cost arrow became "Then", so he may tuck at full hit points; the heal follows the tuck
* only (RRG 1.8 "'Then'", p. 44). Plain "Response", so optional and heard in either form. A "printed energy resource" is
* the event's own printed icon: a wild icon is not energy (RRG 1.8 "Printed", p. 35), and the resources that paid for
* the event are never read (January 17, 2026 - Ruling 4 (1) lets a wild resource be energy for a card that reads the
* resource spent, which is not this). "From your discard pile" is `cardsFrom("discard", …)`: an event that is no longer
* in its owner's discard pile (shuffled into the deck, returned to hand, removed from the game) is not tucked, the
* Response is not offered for it, and if it leaves the pile before the Response resolves nothing is tucked and nothing
* heals (RRG 1.8 "'Then'", p. 44).
*/
var WONDER_MAN_IDENTITY = defineAbilities({
	"58001a.wonder-man-constant": constant(gets("atk", tuckedCount(IONIC_PHYSIOLOGY$2), { self: true })),
	"58001a.wonder-man-forced-response": forcedResponse({
		...after.basicPowerUsed("self"),
		eventIs: { power: "attack" }
	}, moveCards(cards(tuckedUnderRef(IONIC_PHYSIOLOGY$2)), "discard")),
	"58001b.simon-williams-constant": constant(),
	"58001b.setup": setup(putIntoPlayFromSetAside("physiology", query("upgrade", { name: "Ionic Physiology" }), { attachTo: yourIdentity })),
	"58002.ionic-physiology-constant": constant(tuckLimit(3)),
	"58002.ionic-physiology-response": response(after.youPlayedCard(query("event", { printedResource: "energy" })), tuckCards(cardsFrom("discard", eventTarget), self), andThen(heal(1, yourIdentity)))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. None. */
var WONDER_MAN_IDENTITY_SKIPPED = {};
// ../cards/src/wave10/wonder_man/wonder-man/events.ts
/**
* Wave 10 scripting module `wonder_man/wonder-man/events` (docs/phase7-wave10-hero-packs.md H8.4 line HS2, H3.13).
*
* Cards (4):
* - 58003 Active Altruism (event)
* - 58004 Ionic Blast (event)
* - 58005 Starstruck (event)
* - 58006 Energy Siphon (resource)
*
* **Overpaying (H3.13).** The three events read `overpaid.energy` from their own play frame: "Resources generated
* beyond the specified cost are considered to have been overpaid for that cost" (RRG 1.8 "Cost", p. 13), and a wild
* resource may be named as any type, also when overpaying (January 17, 2026 - Ruling 4 (1)). The printed "to a
* maximum of N [energy]" caps the energy counted, so it caps the bonus at twice N (the cap is applied to the product).
*
* **58003.active-altruism-action**: "Hero Action (thwart): Remove 1 threat from a scheme. Remove 2 additional threat
* from that scheme for each [energy] resource you overpaid for this card (to a maximum of [energy][energy])." One
* thwart of 1 + 2 per energy overpaid (at most 5) from the one chosen scheme: the additional threat belongs to the
* same thwart, so a confused hero or a crisis icon applies once to the whole amount.
*
* **58004.ionic-blast-action**: "Hero Action (attack): Deal 3 damage to an enemy. Deal 2 additional damage to that
* enemy for each [energy] resource you overpaid for this card (to a maximum of [energy][energy][energy])." One attack
* of 3 + 2 per energy overpaid (at most 9): the additional damage is the same instance, so it is one hit for Toughness,
* Retaliate and the rest.
*
* **58005.starstruck-action**: "Hero Action (attack): Deal damage to an enemy equal to your ATK. If you overpaid for
* this card with a [energy] resource, stun that enemy." The stun follows the damage, so it needs no stun on an enemy
* the attack defeated (a defeated enemy has left play).
*
* **58006.energy-siphon-interrupt**: "Hero Interrupt: When you spend this card, take up to 3 damage -> this card
* generates 1 additional [energy] resource for each damage taken this way." (H3.14.) Used by the payment entry that
* spends the card (`Payment.whenSpent`), in hero form, with the damage named beside it
* (`costSelection.damageSelf`: 1, 2 or 3; "up to" in a cost is at least one, RRG 1.8 "Cost", p. 14, and none is the
* plain spending). The damage is taken before the card paid for resolves and the card then generates its printed
* [energy] and one more for each damage. Only an amount Wonder Man could take in full may be named (RRG 1.8 "Cost",
* p. 14: a damage cost "is not considered paid unless all of that damage was taken"), so with a tough status card
* the interrupt is not offered; the card names no limit by hit points, so damage past the last one is still taken.
* Its plain spending (1 [energy]) is the resource card's own.
*/
var WONDER_MAN_EVENTS = defineAbilities({
	"58003.active-altruism-action": heroAction({ label: "thwart" }, aScheme("scheme"), thwart(sum(1, scaled(varOf("overpaid.energy"), {
		times: 2,
		max: 4
	})), chosen("scheme"))),
	"58004.ionic-blast-action": heroAction({ label: "attack" }, attackAnEnemy(sum(3, scaled(varOf("overpaid.energy"), {
		times: 2,
		max: 6
	})))),
	"58005.starstruck-action": heroAction({ label: "attack" }, attackAnEnemy(statOf(yourIdentity, "atk")), ifThen(varAtLeast("overpaid.energy"), stun(chosen("enemy")))),
	"58006.energy-siphon-interrupt": whenSpentGenerate(generatesAmount("energy", varOf("cost.damageSelf")), {
		form: "hero",
		cost: takeAnyDamageCost(3, { min: 1 })
	})
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. Delete a line as its ref is scripted. */
var WONDER_MAN_EVENTS_SKIPPED = {};
// ../cards/src/wave10/wonder_man/wonder-man/support-upgrades-allies.ts
var IONIC_PHYSIOLOGY$1 = named("Ionic Physiology");
/** "An event with a printed [energy] resource": the printed icon, a wild icon is not energy (RRG 1.8 "Printed", p. 35). */
/** Room for one more tuck under Ionic Physiology ("Max 3 cards tucked here"); an option that tucks is not offered without it. */
var HAS_ROOM = valueAtMost(tuckedCount(IONIC_PHYSIOLOGY$1), 2);
var ENERGY_EVENT = query("event", { printedResource: "energy" });
/** "An event or resource card with a printed [energy] resource". */
var ENERGY_EVENT_OR_RESOURCE = query(["event", "resource"], { printedResource: "energy" });
/** The tuck options are offered only with room under Ionic Physiology and a matching card in the discard pile. */
var CAN_TUCK_ENERGY_EVENT = allOf(HAS_ROOM, valueAtLeast(zoneCountOf("discard", you, ENERGY_EVENT), 1));
var CAN_TUCK_ENERGY_EVENT_OR_RESOURCE = allOf(HAS_ROOM, valueAtLeast(zoneCountOf("discard", you, ENERGY_EVENT_OR_RESOURCE), 1));
var HAS_TUCKED = valueAtLeast(tuckedCount(IONIC_PHYSIOLOGY$1), 1);
/**
* Wave 10 scripting module `wonder_man/wonder-man/support-upgrades-allies` (docs/phase7-wave10-hero-packs.md H3.12,
* H8.4 line HS3).
*
* Cards (5, none skipped):
* - 58007 Wonder Fans (support)
* - 58008 Jet Belt (upgrade)
* - 58009 Mr. Hollywood (upgrade)
* - 58010 Signature Sunglasses (upgrade)
* - 58011 "What Are You?" (upgrade)
*
* No ruling since RRG 1.7 names these cards. Every tuck goes under Ionic Physiology (`named`, as the identity module
* reads it), whose "Max 3 cards tucked here" refuses a tuck beyond three (docs/phase7-wave10-hero-packs.md H3.12). An
* option that tucks is offered only while Ionic Physiology has room, and an option that takes a tucked card only while
* one is there (`when:`); a tuck option also needs a matching card in the discard pile (`zoneCountOf`, so a tuck that
* would take nothing is never offered).
*
* **58007.wonder-fans-action**: "Alter-Ego Action: Exhaust Wonder Fans -> choose: tuck 1 event with a printed [energy]
* resource from your discard pile under Ionic Physiology; or draw 1 card." The exhaust is the cost, so the choice is
* made once it is paid; the drawing option is always there.
*
* **58008.jet-belt-resource**: "Hero Resource: Exhaust Jet Belt -> generate a [energy] resource for an event." Only an
* event may be paid for with it. **58008.jet-belt-hero-resource**: "Hero Resource: Exhaust Jet Belt and discard a card
* tucked under Ionic Physiology -> generate a [energy] resource." For any card; the discarded tucked card is part of the
* cost, so the ability is not offered with nothing tucked, and the bonus ATK of Wonder Man shrinks at once.
*
* **58009.mr-hollywood-resource**: "Resource: Generate a [energy] resource to overpay for a card. (Limit once per
* card.)" `resource({ energy: 1 }, { overpayOnly: true, limit: oncePerPaidCard })`: it never counts toward the cost,
* only beyond it, so the resource is overpaid and "were not paid for that cost" (RRG 1.8 "Cost", p. 13); the wild icon
* is chosen as a type when overpaying (January 17, 2026 - Ruling 4 (1)), and the energy generated here counts as an
* [energy] overpaid. Offered only while a card is being played (owner answer 20A), once per paid card.
*
* **58010.signature-sunglasses-response**: "Response: After you change form, choose: tuck an event or resource card with
* a printed [energy] resource from your discard pile under Ionic Physiology; or add a card tucked under Ionic
* Physiology to your hand." A plain Response heard after either change of form (RRG 1.8 "Form, Change Form", p. 21), not offered (`while:`) when
* neither option could be done: nothing tucked and nothing eligible in the discard pile (or no room to tuck).
* Printed resource means the bottom-left icon (RRG 1.8 "Printed", p. 35), so a wild icon is not energy.
*
* **58011.what-are-you-forced-interrupt**: "Forced Interrupt: When Wonder Man would be defeated, instead set his hit
* point dial to 4 and change him to alter-ego form. You may tuck events with a printed [energy] resource from your
* discard pile under Ionic Physiology until there are 3 cards tucked there. Remove this card from the game." A
* replacement (RRG 1.8 "'Would'", p. 48; "Replacement Effect", p. 37); hero form only, since the card names Wonder
* Man. The tucking is up to three passes, each an optional pick, run only while there is room (a pass with the
* limit already reached is skipped), and the card removes itself last, whatever was tucked.
*/
var WONDER_MAN_SUPPORT_UPGRADES_ALLIES = defineAbilities({
	"58007.wonder-fans-action": alterEgoAction({ cost: exhaustThis }, chooseOne(option("Tuck 1 event with a printed energy resource from your discard pile under Ionic Physiology", { when: CAN_TUCK_ENERGY_EVENT }, chooseCards("tuck", zone("discard", void 0, { filter: ENERGY_EVENT }), {
		min: 1,
		max: 1
	}), tuckCards(cards(chosen("tuck")), IONIC_PHYSIOLOGY$1)), option("Draw 1 card", draw(1)))),
	"58008.jet-belt-resource": heroResource({ energy: 1 }, {
		cost: exhaustThis,
		generatesFor: query("event")
	}),
	"58008.jet-belt-hero-resource": heroResource({ energy: 1 }, { cost: [exhaustThis, discardTuckedCost(IONIC_PHYSIOLOGY$1)] }),
	"58009.mr-hollywood-resource": resource({ energy: 1 }, {
		overpayOnly: true,
		limit: oncePerPaidCard
	}),
	"58010.signature-sunglasses-response": response(after.youChangeForm(), { while: anyOf(CAN_TUCK_ENERGY_EVENT_OR_RESOURCE, HAS_TUCKED) }, chooseOne(option("Tuck an event or resource with a printed energy resource from your discard pile under Ionic Physiology", { when: CAN_TUCK_ENERGY_EVENT_OR_RESOURCE }, chooseCards("tuck", zone("discard", void 0, { filter: ENERGY_EVENT_OR_RESOURCE }), {
		min: 1,
		max: 1
	}), tuckCards(cards(chosen("tuck")), IONIC_PHYSIOLOGY$1)), option("Add a card tucked under Ionic Physiology to your hand", { when: HAS_TUCKED }, chooseCards("take", tuckedUnder(IONIC_PHYSIOLOGY$1), {
		min: 1,
		max: 1
	}), moveCards(cards(chosen("take")), "hand")))),
	"58011.what-are-you-forced-interrupt": forcedInterrupt(when.defeated(YOUR_HERO), { would: true }, instead(setRemainingHitPoints(4, yourIdentity), changeForm(void 0, "alterEgo"), repeatTimes(3, ifThen(HAS_ROOM, [chooseCards("tuck", zone("discard", void 0, { filter: ENERGY_EVENT }), {
		min: 0,
		max: 1
	}), tuckCards(cards(chosen("tuck")), IONIC_PHYSIOLOGY$1)])), moveCards(cards(self), "removedFromGame")))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. */
var WONDER_MAN_SUPPORT_UPGRADES_ALLIES_SKIPPED = {};
// ../cards/src/wave10/wonder_man/wonder-man/obligation-nemesis.ts
var IONIC_PHYSIOLOGY = named("Ionic Physiology");
var GRIM_REAPER = query("minion", { name: "Grim Reaper" });
/** "Grim Reaper activates against you": the player resolving the card. */
var grimActivates = (opts = {}) => enemyActivates(each(GRIM_REAPER), {
	against: you,
	...opts
});
/** "After Grim Reaper attacks and defeats an ally": the enemy attack's `defeated` result against an ally. */
var REAPER_DEFEATS_ALLY = {
	...on.enemyAttacks("self"),
	targetIs: query("ally"),
	requireResults: { defeated: 1 }
};
/**
* Wave 10 scripting module `wonder_man/wonder-man/obligation-nemesis` (docs/phase7-wave10-hero-packs.md H8.4 line HS4,
* H3.16).
*
* Cards (5):
* - 58025 Pacifism (obligation)
* - 58026 Grim Reaper (minion)
* - 58027 Brother vs. Brother (side_scheme)
* - 58028 Scythe Strike (treachery)
* - 58029 Death Cannot Die (treachery)
*
* No ruling since RRG 1.7 names these cards.
*
* **58025**: "Give to the Simon Williams player" is data, and the card stays in that player's play area (RRG 1.8
* "Obligation", p. 30). "Wonder Man cannot attack" is the player's identity: every attack, basic or an "(attack)"
* ability, is refused, and an ally's attack is untouched. The Alter-Ego Action pays "Exhaust Simon Williams or discard 3
* cards tucked under Ionic Physiology" (one `eitherCost`: exactly one branch is paid, the player's choice; the discard
* branch needs three tucked cards) and the card is discarded, not removed from the game.
*
* **58026**: Quickstrike is data. "That ally's controller" is read from the defeated ally; the Forced Response needs
* the ally defeated by Grim Reaper's own attack.
*
* **58027**: the amplify icon and the starting threat are data. "As an additional cost to attack Grim Reaper, you must
* discard 1 card from your hand" is the engine's `additionalAttackCost` (H3.16): Grim Reaper is not a legal target of
* a player who cannot pay, and the cost is paid once per attack.
*
* **58028**: with Grim Reaper in play he activates against the revealing player (an attack on a hero, a scheme on an
* alter-ego); otherwise that player takes 2 indirect damage.
*
* **58029**: Grim Reaper activates against the revealing player, or, if he is not in play, he is found (set aside, deck
* or discard) and revealed instead. The Boost makes him activate against the attacked player "after this activation"
* (queued behind the activation now resolving), only if he is in play.
*/
var WONDER_MAN_OBLIGATION_NEMESIS = defineAbilities({
	"58025.pacifism-constant": constant(rule({
		kind: "cannotAttack",
		attacker: query("identity", { name: "Wonder Man" }),
		target: query("enemy")
	})),
	"58025.pacifism-action": alterEgoAction({ cost: eitherCost(exhaustYourHero, discardTuckedCost(IONIC_PHYSIOLOGY, { min: 3 })) }, discardThisObligation),
	"58026.grim-reaper-forced-response": forcedResponse(REAPER_DEFEATS_ALLY, dealEncounterCard(controllerOf(eventTarget))),
	"58027.brother-vs-brother-constant": constant(additionalAttackCost(query("enemy", { name: "Grim Reaper" }), discardFromHandCost(1, 1))),
	"58028.when-revealed": whenRevealed(ifThen(exists(GRIM_REAPER), grimActivates(), dealIndirectDamage(you, 2))),
	"58029.when-revealed": whenRevealed(ifThen(exists(GRIM_REAPER), grimActivates(), revealCard(find(GRIM_REAPER), you))),
	"58029.boost": boost(ifThen(exists(GRIM_REAPER), grimActivates({ afterCurrentActivation: true })))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. None. */
var WONDER_MAN_OBLIGATION_NEMESIS_SKIPPED = {};
// ../cards/src/wave10/wonder_man/justice.ts
/**
* Wave 10 scripting module `wonder_man/justice` (docs/phase7-wave10-hero-packs.md H8.4).
*
* Cards (7):
* - 58012 Firebird (ally)
* - 58013 Hawkeye (ally)
* - 58014 Scarlet Witch (ally)
* - 58015 Sentry (ally)
* - 58016 Battlefield Benevolence (event)
* - 58018 Everywhere All at Once (event)
* - 58021 Heroic Conditioning (upgrade)
*
* **58012 Firebird.** The constant "If you overpaid for Firebird, put 1 rebirth counter on her" is a forced interrupt
* to entering play reading the play's `overpaid.total` (the shape of Ant-Man 12011; RRG 1.8 "Cost", p. 13: resources
* generated beyond the cost are overpaid). A Firebird put into play by another card was not played, so nothing was
* overpaid and she gets no counter. The Interrupt is optional (no "Forced"): "When Firebird would be defeated by
* consequential damage, remove 1 rebirth counter from her -> heal all damage from her instead" replaces the defeat
* (RRG 1.8 "'Would'", p. 48) and only a defeat by her own consequential damage (RRG 1.8 "Consequential Damage",
* p. 13) counts. Her damage from an enemy attack, or any other source, is not covered.
*
* **58013 Hawkeye.** "enters play with 4 arrow counters" is the shape of Core's Hawkeye (not the Uses keyword). The
* Response follows any ally's basic thwart, Hawkeye's own included, and costs one arrow counter: 2 damage to a minion
* you choose, whoever it is engaged with.
*
* **58014 Scarlet Witch.** After she is played (not when put into play) the top card of the encounter deck is discarded;
* a treachery's "When Revealed" abilities resolve, its incite and surge included (FFG ruling, September 22, 2026:
* surge is a type of When Revealed ability; owner decision 2026-10-20, revising docs/phase7-wave4.md §4 Q23), as for
* Mighty Avengers 56076. Any other card type only stays discarded.
*
* **58015 Sentry.** Searches the encounter deck (not its discard pile) for a side scheme, you pick which, and reveals
* it, then shuffles. When the deck holds none, 6 threat go on the main scheme. RRG 1.8 "Search", p. 39.
*
* **58016 Battlefield Benevolence.** "Hero Action: Heal 2 damage from an enemy -> confuse that enemy." Printed with no
* label. The heal is the cost (`healCost`, H3.17): an enemy with at least 2 damage, not already confused, is the
* only valid choice, and the heal is paid before the status. RRG 1.8 "Cost", p. 14.
*
* **58018 Everywhere All at Once.** Cost X (the player names it); "Hero Action (thwart): Choose X schemes. Remove 2
* threat from each chosen scheme (3 threat instead if you overpaid for this card)." X chosen schemes, each thwarted for
* 2, or 3 with any resource overpaid (`overpaid.total`), as one thwart of `2 + min(1, overpaid)`. Play restriction
* (Aerial identity) is card data. The choice is of a variable count, which the engine's initiation check does not
* judge (a required choice needs a fixed count), so the action is gated by `while: canRemoveThreatFrom(a scheme holding
* threat)`: RRG 1.8 "Choose (Game Element)" (p. 12) and "Target" (p. 42), an ability with no valid target cannot be
* initiated, so with no threat on any scheme it cannot be played, at any X. X is at least 1 (`minX: 1`): at X = 0 the
* card would choose no scheme and remove no threat, so it cannot be played that way, and the engine refuses the play
* with "X must be at least 1" (the owner's answer 52B, 2026-10-13, docs/phase7-wave10.md §4.0). The owner's reading
* of the rules above; no FFG ruling names the card.
*
* **58021 Heroic Conditioning.** "You get +3 hit points and your hero gets +1 THW." Played under any player's control;
* "you" is the controller and "your hero" is that player's identity in hero form. Max 1 per player is card data.
*
* No ruling in docs/rulings/marvel-champions-rulings-post-rrg-1-7.md (December 17, 2025 to August 13, 2026) names these cards.
* January 17, 2026 - Ruling 4 (1) (a wild resource may be named as any type, also when overpaying) is read by the
* engine's overpayment, which these cards use.
*/
var WONDER_MAN_JUSTICE = defineAbilities({
	"58012.firebird-constant": forcedInterrupt(on.entersPlay("self"), ifThen(varAtLeast("overpaid.total"), addCounters("rebirth", 1, self))),
	"58012.firebird-interrupt": interrupt(when.defeated("self", { consequential: true }), {
		would: true,
		cost: removeCounter("rebirth")
	}, instead(heal(damageOn(self), self))),
	"58013.hawkeye-constant": forcedResponse(after.entersPlay("self"), addCounters("arrow", 4)),
	"58013.hawkeye-response": response(after.thwarts(query("ally"), { basic: true }), { cost: removeCounter("arrow") }, chooseTarget("minion", query("minion")), dealDamage(2, chosen("minion"))),
	"58014.scarlet-witch-forced-response": forcedResponse(after.youPlayThis(), discardEncounterCards(1, { bind: "discarded" }), selectCards("treachery", cards(chosen("discarded"), query("treachery"))), ifThen(varAtLeast("treachery.count"), resolveWhenRevealedOf(chosen("treachery")))),
	"58015.sentry-forced-response": forcedResponse(after.entersPlay("self"), chooseCards("pick", encounterCards(["deck"], query("sideScheme")), {
		min: 1,
		max: 1
	}), selectCards("found", cards(chosen("pick"))), revealCard(chosen("found")), shuffleEncounterDeck(), ifThen(not(varAtLeast("found.count")), placeThreat(6, theMainScheme))),
	"58016.battlefield-benevolence-action": heroAction({ cost: healCost({
		...query("enemy"),
		...canTakeStatus("confused")
	}, 2) }, giveStatus(chosen("healed"), "confused")),
	"58018.everywhere-all-at-once-action": heroAction({
		label: "thwart",
		minX: 1,
		while: canRemoveThreatFrom(each(query("scheme", { hasThreat: true })))
	}, chooseTarget("schemes", query("scheme"), { count: varOf("x") }), thwart(sum(2, scaled(varOf("overpaid.total"), {
		times: 1,
		max: 1
	})), chosen("schemes"))),
	"58021.heroic-conditioning-constant": constant(gets("hp", 3, YOUR_IDENTITY), gets("thw", 1, YOUR_HERO))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. Delete a line as its ref is scripted. */
var WONDER_MAN_JUSTICE_SKIPPED = {};
// ../cards/src/wave10/wonder_man/other-aspects.ts
/**
* Wave 10 scripting module `wonder_man/other-aspects` (docs/phase7-wave10-hero-packs.md H8.4).
*
* Cards (7):
* - 58017 Bombs Away (event)
* - 58019 Stronger Together (event)
* - 58020 Unified Strike (event)
* - 58030 Caught in the Crossfire (upgrade)
* - 58031 Cameo (support)
* - 58032 Coordinated Effort (upgrade)
* - 58033 Disarming Defense (event)
*
* **58019.stronger-together-interrupt**: "Hero Interrupt: When a character other than your hero would take any amount of
* damage, if that character shares a Trait with your hero, reduce that damage by your DEF." Any character on the table
* (an ally, another player's identity, a minion or the villain) but not your own hero, read when the damage is about to
* be taken; the trait test is against the printed traits of the hero side of your identity (`sharesTraitWithHeroOf`).
* The amount is your hero's DEF at that moment, prevented from the damage (never below 0).
*
* **58020.unified-strike-interrupt**: "Hero Interrupt: When an ally uses a basic power, exhaust your hero -> add your
* hero's matching power to that ally's power for this use. That ally does not take consequential damage for this use."
* Any ally's basic attack or thwart (an ally has no basic defense). "Matching" is the stat powering the use, so a
* thwart made with ATK adds the hero's ATK (docs/phase7-wave8.md section 4.1 Q54, as Sisterly Bond 43007). The ally
* takes no consequential damage from this one use (`cancelConsequentialDamage`, as Cosmo).
*
* **58030.caught-in-the-crossfire-interrupt**: "Interrupt: When a friendly character attacks, deal 1 damage to attached
* minion." Any friendly character's attack (every player's identity or ally, a basic attack or an attack ability),
* whoever it attacks; the 1 damage lands before the attack resolves. The non-Elite attach line and Max 1 per minion
* are card data.
*
* **58033.disarming-defense-interrupt**: "Hero Interrupt (defense): When your hero defends against an attack, it gets +2
* DEF for that attack. If you take no damage from that attack, discard an attachment on the attacking enemy with the
* text "Hero Action" or "Hero Response"." The DEF is the shape of Not Today 38016 and Desperate Defense 09015: +2 until
* the attack ends, and the discard waits for the attack's own result (no damage TAKEN by your identity, `eventDamageTaken`: damage a
* tough status card prevents is dealt but not taken, RRG 1.8 "Tough", p. 44; the sibling Not Today 38016 and Desperate
* Defense 09015 print the same sentence and still read damage dealt), then you choose
* one of the attacker's attachments that prints one of those two labels (`printsAbility`, as Electromagnetic Blast
* 49008; a blanked text box does not hide it). It is a discard. With no such attachment nothing happens.
*
* **58031.setup**: "Setup. Max 1 per deck. Setup: Search your collection for an identity-specific ally for an identity
* not in this game. Shuffle that ally into your deck. Discard 2 cards from your hand and remove this card from the game."
* The setup keyword puts Cameo into play at step 11 and its Setup resolves at step 16, after the mulligan (RRG 1.8
* Appendix II, p. 51). The collection is the game's card pool (docs/phase7-wave7.md section 4.1 Q47 = A); the ally is
* one with an identity's set icon whose identity card is not in this game (`forAnIdentityNotInThisGame`; the Wonder Man
* insert: "an ally that belongs to another identity's set of cards"), and it must still have a copy outside the game,
* so two players' Cameos cannot find the same one-copy ally. The sentences are not joined by "then": a search that
* finds nothing (RRG 1.8 "Search", p. 39) still costs the 2 cards, chosen by you, and Cameo. A hand of fewer than 2
* discards what it holds. The Max 1 per deck line and the dash cost are card data.
*
* Rulings on Cameo. March 19, 2026 - Ruling 6: "The deckbuilding uniqueness rule applies only during deck
* construction. Any unique cards added during Setup (via Cameo, scenario rules, etc.) can share titles with cards in
* player decks", so the search compares no titles, and the unique rule goes on applying in play (RRG 1.8 "Unique",
* p. 46). January 26, 2026 - Ruling 2 (Captain Americat on another player's table) and June 2, 2026 - Ruling 1 (a
* Cameo Jubilee functions "identically") treat the ally as any copy of its card: it is an ordinary instance of the
* card, with that card's own scripts.
*
* **58032.coordinated-effort-constant**: "While paying costs on attached card, any player may help pay those costs."
* (`costsPayableByAnyPlayer`, H3.19; owner answer 21B, an interpretation: no ruling names the card.) The words are the
* Rules Reference's for Alliance (RRG 1.8 p. 6: "any player may contribute to paying those costs") and neither limits
* costs to resources: while it is attached, the cost of an ability printed on the attached encounter card may take any
* player's hand cards and resource abilities, a discard from any player's hand, a card in play any player controls,
* and a part worded "you" with no card named (damage taken, a discard from the top of a deck) may be handed whole to
* another player. A part that names the user's own card ("exhaust your hero", "exhaust Hercules") stays with the
* player using the ability, and who may trigger the ability is unchanged (an obligation's holder, RRG 1.8 p. 30). The
* attach line and Max 1 per encounter card are card data. With one player it changes nothing.
*
* No ruling in docs/rulings/marvel-champions-rulings-post-rrg-1-7.md (December 17, 2025 to August 13, 2026) names 58019, 58020, 58030
* or 58033.
*
* **Reprints, aliased** to the original's script: 58017 Bombs Away (reprint of 42029 `angel`). Checked in the test.
*/
var WONDER_MAN_OTHER_ASPECTS = defineAbilities({
	"58017.bombs-away-action": ANGEL_PACK_CARDS["42029.bombs-away-action"],
	"58019.stronger-together-interrupt": heroInterrupt(when.damage(query("character", {
		not: YOUR_HERO,
		...sharesTraitWithHeroOf()
	})), preventDamage(statOf(yourIdentity, "def"))),
	"58020.unified-strike-interrupt": heroInterrupt(on.basicPowerUsing(query("ally"), { power: ["attack", "thwart"] }), { cost: exhaustYourHero }, ifThen(basicPowerStatIs("atk"), modifyBasicPower(statOf(yourIdentity, "atk")), modifyBasicPower(statOf(yourIdentity, "thw"))), cancelConsequentialDamage(eventTarget)),
	"58030.caught-in-the-crossfire-interrupt": interrupt(on.attacks(FRIENDLY_CHARACTER$1), dealDamage(1, host)),
	"58031.setup": setup(searchCollection({
		categories: ["ally"],
		...forAnIdentityNotInThisGame
	}, "ally"), moveCards(cards(chosen("ally")), "deckShuffle"), discardFromHand(2), moveCards(cards(self), "removedFromGame")),
	"58032.coordinated-effort-constant": constant(costsPayableByAnyPlayer()),
	"58033.disarming-defense-interrupt": heroInterrupt(when.defends(YOUR_HERO), { label: "defense" }, modifyStat("def", 2, yourIdentity, "endOfAttack"), atEndOfAttack(ifThen(not(eventDamageTaken(each(YOUR_IDENTITY))), [chooseTarget("attachment", query("attachment", {
		host: eventSourceEnemy,
		...printsAbility(["action", "response"], "hero")
	})), discard(chosen("attachment"))])))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. Delete a line as its ref is scripted. */
var WONDER_MAN_OTHER_ASPECTS_SKIPPED = {};
// ../cards/src/wave10/wonder_man/basic.ts
/**
* Wave 10 scripting module `wonder_man/basic` (docs/phase7-wave10-hero-packs.md H8.4, HS7).
*
* Cards (4):
* - 58022 Swordsman (ally)
* - 58023 Energy (resource; prints no ability, a reprint of 01088)
* - 58024 Jarvis (support)
* - 58034 Avengers Compound (support)
*
* No ruling in docs/rulings/marvel-champions-rulings-post-rrg-1-7.md names these cards.
*
* **58022.swordsman-constant**: "Swordsman's basic attacks gain piercing." A grant to attacks made by him and only by
* him (`attacker: self`, `basicOnly`): the keyword belongs to the attack, not to Swordsman as a character (RRG 1.8
* "Piercing", p. 33), and an attack made by an event he is named in does not gain it.
*
* **58022.swordsman-response**: "Hero Response: After a boost card is turned faceup during an undefended attack,
* declare Swordsman as the defender without exhausting him." Heard on `boostCardTurnedFaceup` of a villain's attack
* on ANY player (the print says "an undefended attack", not "against you"; no `playerIs`; a raw pattern, as Preemptive
* Strike 05014 does). Taken for another player's attack, Swordsman becomes the defender and his controller the target
* player (RRG 1.8 "Attack (Enemy Activation)", pp. 8-9; "Defend, Defense", p. 15), `while undefendedAttack`; `declareDefender`
* without `exhaust` is the "without exhausting him", usable on an exhausted ally (RRG 1.8 "Defend, Defense", p. 15).
* The engine already declares the defender after the boost step opens, so spec task HT17 (H3.20) is not needed: he
* becomes the attack's target and takes its damage including the boost icons, the hero none. Optional, a Hero
* Response (alter-ego form: not offered), and not offered once anyone defends.
*
* **58024.jarvis-response**: "Response: After an Avenger hero changes into alter-ego form, exhaust Jarvis -> choose:
* +2 REC until the end of the phase, or discard a status card." "An Avenger hero" is the identity's hero face, read as
* the face it just left (`fromTrait`, as Moira MacTaggert 38018 does), of any player, not only Jarvis's controller.
* "That identity" is the identity of the player who changed (`eventPlayer`). The discard option is offered only to an
* identity holding a status card (the choice of which is the player's: one option per status), as Godlike Stamina
* (25024) does; the +2 REC is always available.
*
* **58034.avengers-compound-action**: "Play only if your identity has the Avenger trait" is printed data
* (`playRestrictions`). "Action: Exhaust Avengers Compound -> choose: tuck 1 ally from your hand here if there is no
* ally tucked here, or play the ally tucked here as if it were in your hand." Each option is offered only when it can
* be done (a hand ally and nothing tucked; something tucked), and the ability is not initiated when neither can
* (RRG 1.8 "Choose (Option)", p. 12: a choice must be of options that can be done). The tucked ally is played at its cost, with every play
* restriction applying, as Med Lab (38028) plays its own (RRG 1.8 "Tuck", p. 45).
*/
var AVENGER$1 = trait("Avenger");
var STATUSES = [
	"stunned",
	"confused",
	"tough"
];
var THAT_IDENTITY = identityOf(eventPlayer);
var WONDER_MAN_BASIC = defineAbilities({
	"58022.swordsman-constant": constant(attacksGainKeywords(["piercing"], {
		attacker: { self: true },
		basicOnly: true
	})),
	"58022.swordsman-response": heroResponse({
		on: "boostCardTurnedFaceup",
		sourceIs: { categories: ["villain"] },
		activation: "attack"
	}, { while: undefendedAttack }, declareDefender(self)),
	"58024.jarvis-response": response(on.playerChangesForm("alterEgo", { fromTrait: AVENGER$1 }), { cost: exhaustThis }, chooseOne(option("That identity gets +2 REC until the end of the phase", modifyStat("rec", 2, THAT_IDENTITY, "endOfPhase")), ...STATUSES.map((status) => option(`Discard the ${status} status card from that identity`, { when: hasStatus(THAT_IDENTITY, status) }, removeStatus(THAT_IDENTITY, status, { count: 1 }))))),
	"58034.avengers-compound-action": action({
		cost: exhaustThis,
		while: anyOf(valueAtLeast(tuckedCount(), 1), valueAtLeast(handCountOf(you, query("ally")), 1))
	}, chooseOne(option("Tuck an ally from your hand here", { when: allOf(valueEquals(tuckedCount(), 0), valueAtLeast(handCountOf(you, query("ally")), 1)) }, chooseCards("ally", zone("hand", you, { filter: query("ally") }), {
		min: 1,
		max: 1
	}), tuckCards(cards(chosen("ally")), self)), option("Play the tucked ally", { when: valueAtLeast(tuckedCount(), 1) }, playTuckedCard())))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. Delete a line as its ref is scripted. */
var WONDER_MAN_BASIC_SKIPPED = {};
// ../cards/src/wave10/hercules/hercules/identity.ts
var GIFT = trait("GIFT");
var LABOR = trait("LABOR");
/** A Labor card in play (a revealed card waiting to attach is not in play). */
var LABOR_CARD = query([], { trait: LABOR });
/**
* "The number of Gift cards you control" as Hercules's kit reads it (docs/phase7-wave10-hero-packs.md H3.9): 0 while an
* obligation named Appeal to Athena is in the player's play area (59035: "When counting Gift cards you control, you are
* considered to control none"), else the Gift upgrades the player controls. Shared by the Gift-scaling cards (59009 to
* 59014) and by Appeal to Athena's own module. The sentence is read by nothing outside this kit, so there is no engine
* rule behind it; the Gift cards' own bonuses (hit points, steady, retaliate, piercing) are not counts and are unaffected.
*/
var giftCardsYouControl = ifElse(exists(query("obligation", {
	name: "Appeal to Athena",
	...inPlayAreaOf()
})), 0, countOf(query("upgrade", {
	trait: GIFT,
	controller: "you"
})));
/**
* Wave 10 scripting module `hercules/hercules/identity` (docs/phase7-wave10-hero-packs.md H2, H3.1, H3.2, H3.7, H3.9,
* H8.4 line HS9).
*
* Cards (1):
* - 59001a Hercules (hero_identity)
*
* The card's other face is 59001b Hercules (alter ego). The pack insert is the only source of the Labor and Gift rules
* (docs/phase7-wave10-sources.md section 3).
*
* **59001a.atonement** (hero face): "Response: After a labor card is added to the victory display, put the top card of
* the gift deck into play. Ready Hercules. You may flip to alter-ego form. (Limit once per phase.)" Heard on the hero
* face only, so a Labor card finished while he is in alter-ego form earns no Gift (the insert: "while in hero form"). A
* Labor card that goes back to the bottom of its deck is not "added to the victory display" and is not heard
* (`on.leavesPlay` with `to: "victoryDisplay"`; the printed text says "added", the insert "enters"). With the Gift deck
* empty nothing enters play and he still readies and may flip. The flip is the card's own and does not use the
* player's change of form for the round (RRG 1.8 "Form, Change Form", p. 21). The limit is once per phase, so it is
* heard again in the next phase.
*
* **59001b.hercules-constant** (alter-ego face): "Hercules begins the game with a labor deck and a gift deck." Carried
* by the card data (`separateDecks`, built facedown and shuffled at setup, both owned by the Hercules player); the ref
* is an empty constant, as for `56084.life-model-decoy-constant`.
*
* **59001b.new-labors-of-hercules** (alter-ego face): "Action: If there is no labor card in play, reveal the top card
* of the labor deck." Unusable while a card with the Labor trait is in play and with the Labor deck empty. The card
* revealed is an encounter card owned by Hercules, resolved under the reveal procedure (RRG 1.8 "Reveal", p. 38).
*/
var HERCULES_IDENTITY = defineAbilities({
	"59001a.atonement": heroResponse(on.leavesPlay(LABOR_CARD, { to: "victoryDisplay" }), { limit: oncePerPhase }, selectCards("gift", separateDeckCards("Gift", you, 1)), putIntoPlay(chosen("gift")), ready(yourIdentity), chooseOne(option("Flip to alter-ego form", changeForm(you, "alterEgo")), option("Do not flip"))),
	"59001b.hercules-constant": constant(),
	"59001b.new-labors-of-hercules": alterEgoAction({ while: allOf(not(exists(LABOR_CARD)), valueAtLeast(separateDeckCountOf("Labor"), 1)) }, revealTopOfSeparateDeck("Labor"))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. None. */
var HERCULES_IDENTITY_SKIPPED = {};
// ../cards/src/wave10/hercules/hercules/gift-labor.ts
var ELITE$1 = trait("ELITE");
var HERCULES = query("identity", { name: "Hercules" });
var ATTACHED_MINION = query("minion", { hostOfSelf: true });
var ATTACHED_SCHEME = query("sideScheme", { hostOfSelf: true });
var YOUR_ALLIES = query("ally", { controller: "you" });
/** "Response: After this card enters play, draw 4 cards." (the three Gift cards) */
var drawFour = () => response(on.entersPlay("self"), draw(4));
/**
* Wave 10 scripting module `hercules/hercules/gift-labor` (docs/phase7-wave10-hero-packs.md H3.2 to H3.8, H8.4 line
* HS10).
*
* Cards (6):
* - 59002 Defeat the Hydra (attachment)
* - 59003 Embody Pathos (attachment)
* - 59004 Protect Humanity (obligation)
* - 59005 Nemean Lion Skin (upgrade)
* - 59006 Shield of Perseus (upgrade)
* - 59007 Sword of Peleus (upgrade)
*
* The Labor cards are encounter cards the Hercules player owns and the scenario controls (the pack insert, the only
* source of the Labor and Gift rules: docs/phase7-wave10-sources.md section 3). Victory 0, Uses (3 labor counters) and
* where each card goes when it leaves play are data and engine rules: to the victory display when its minion or scheme
* is defeated or its last labor counter is removed (RRG 1.8 "Victory X", p. 46), otherwise to the bottom of the Labor
* deck. A Labor card with no valid target (question 3 = B, RRG 1.8 FAQ p. 65; March 6, 2026 - Ruling 3 (2): Lernean
* Hydra dealt facedown as a boost card cannot be found) never attaches, so it is discarded (logged as discarded) and
* ends on the bottom of the Labor deck, with no Gift earned.
*
* **59002.defeat-the-hydra-constant**: "Attached minion gets +6 hit points and gains the Elite trait. Attached minion
* cannot take damage except from Hercules's attacks." Damage that is not from an attack is blocked too (wave 6 section
* 4.1 Q17): only an attack by the Hercules identity (basic, or an attack event or upgrade of his) hurts it.
* **59002.when-revealed**: "Find a non-Elite minion with at least 6 printed hit points. Reveal it, heal all damage from
* it, and attach this card to it." The find reaches every area but facedown encounter cards in play, so Hercules's
* set-aside Lernean Hydra is always a candidate; a minion already in play is engaged by the Hercules player, keeps its
* attachments and tokens and loses its damage (RRG 1.8 "Find", p. 19).
*
* **59003.embody-pathos-constant**: "Attached side scheme gains assault. Threat cannot be removed from attached scheme
* except by Hercules's thwarts." Assault (RRG 1.8 p. 8) makes a basic thwart against the scheme use ATK, so Hercules's
* basic thwart removes his ATK 3, not his THW 1 (the spec's H3.6 figure of 7 left from 8 threat is wrong: it is 5).
* An unlabeled removal, another player's thwart, an ally's thwart and an encounter card's removal are all barred.
* **59003.when-revealed**: "Find an encounter side scheme that is not in play and reveal it, treating each per-player
* icon on it as 1, and attach this card to it. Place 6 additional threat on it." Owner's answer to question 19 = A: the
* reading covers only the reveal (starting threat, hinder, the scheme's When Revealed); a later ability of the scheme
* reads the real per-player count. A set-aside side scheme is a candidate (June 2, 2026 - Ruling 2 (3)).
*
* **59004.obligation**: that it is dealt to the revealing player's play area and stays there is the engine's rule for
* an obligation (RRG 1.8 "Reveal", p. 38); it has no text of its own. **59004.when-revealed**: "Find Amadeus Cho and
* put him into play", under Hercules's control; the decks searched are shuffled.
* **59004.protect-humanity-forced-interrupt**: "When the villain would attack Hercules, choose 1 of your allies. The
* villain attacks that ally instead. After that attack resolves, if Hercules defended, remove 1 labor counter from
* here." February 20, 2026 - Ruling 3: with no ally in play nothing is redirected and no counter is removed, however
* Hercules defends; "that attack" is the attack redirected against the ally. The last counter removed puts the card
* in the victory display (Uses plus Victory 0, RRG 1.8 "Victory X", p. 46).
*
* **59005 to 59007**: Permanent, and Restricted on the Sword, are data keywords. Each Gift's constant is a bonus to the
* Hercules identity in either form; each Response draws 4 cards when the card enters play (put into play by Atonement,
* not played). **59007** gives his basic attacks piercing; an attack event of his does not gain it.
*/
var HERCULES_GIFT_LABOR = defineAbilities({
	"59002.defeat-the-hydra-constant": constant(gets("hp", 6, ATTACHED_MINION), gainsTrait(ELITE$1, ATTACHED_MINION), takesDamageOnlyFromAttacks(ATTACHED_MINION, { attacker: HERCULES })),
	"59002.when-revealed": whenRevealed(findCard(query("minion", {
		withoutTrait: ELITE$1,
		not: { maxPrintedHp: 5 }
	}), "reveal", {
		choose: true,
		bind: "minion"
	}), heal(99, chosen("minion")), attachCard(self, chosen("minion"))),
	"59003.embody-pathos-constant": constant(gainsKeyword({ name: "assault" }, ATTACHED_SCHEME), onlyThwartsRemoveThreat(ATTACHED_SCHEME, HERCULES)),
	"59003.when-revealed": whenRevealed(findCard(query("sideScheme", { controller: "encounter" }), "reveal", {
		choose: true,
		outOfPlay: true,
		bind: "scheme",
		perPlayerAs: 1
	}), attachCard(self, chosen("scheme")), placeThreat(6, chosen("scheme"))),
	"59004.obligation": coveredByEngineRule(),
	"59004.when-revealed": whenRevealed(findCard({ name: "Amadeus Cho" }, "play", { owner: you }), ifThen(not(exists({ name: "Amadeus Cho" })), discard(self))),
	"59004.protect-humanity-forced-interrupt": forcedInterrupt(on.villainAttacks({ againstYou: true }), ifThen(exists(YOUR_ALLIES), [
		chooseTarget("ally", YOUR_ALLIES),
		retargetAttack(chosen("ally")),
		atEndOfAttack(ifThen(attackInProgress({ defender: HERCULES }), removeCountersFrom(self, "labor", 1)))
	])),
	"59005.nemean-lion-skin-constant": constant(gets("hp", 2, YOUR_IDENTITY), gainsKeyword({ name: "steady" }, YOUR_IDENTITY)),
	"59005.nemean-lion-skin-response": drawFour(),
	"59006.shield-of-perseus-constant": constant(gets("hp", 1, YOUR_IDENTITY), gainsKeyword({
		name: "retaliate",
		value: 1
	}, YOUR_IDENTITY)),
	"59006.shield-of-perseus-response": drawFour(),
	"59007.sword-of-peleus-constant": constant(gets("hp", 1, YOUR_IDENTITY), attacksGainKeywords(["piercing"], {
		attacker: YOUR_IDENTITY,
		basicOnly: true
	})),
	"59007.sword-of-peleus-response": drawFour()
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. None. */
var HERCULES_GIFT_LABOR_SKIPPED = {};
// ../cards/src/wave10/hercules/hercules/events.ts
/**
* Wave 10 scripting module `hercules/hercules/events` (docs/phase7-wave10-hero-packs.md H3.9, H8.4 line HS11).
*
* Cards (3):
* - 59009 The Gift of Battle (event)
* - 59010 Son of Zeus (event)
* - 59011 Wisdom of Athena (event)
*
* Every count of "Gift cards you control" is the shared `giftCardsYouControl` of the identity module, which reads 0
* while Appeal to Athena is in the player's play area.
*
* **59009.the-gift-of-battle-constant** and **59011.wisdom-of-athena-constant**: "Reduce the cost to play this card by
* 1 for each Gift card you control." Active from the hand (RRG 1.8 "In Play and Out of Play", p. 23); the cost never
* goes below 0, so three Gifts make either event free.
*
* **59009.the-gift-of-battle-action**: "Hero Action (attack): Deal 5 damage to an enemy." One attack of 5 (not the
* hero's ATK); an enemy that cannot take damage is not a legal target.
*
* **59010.son-of-zeus-action**: "Hero Action: Ready Hercules. If you control at least: 1 Gift card, ready an
* identity-specific upgrade you control. 2 Gift cards, gain a tough status card. 3 Gift cards, draw 1 card." The
* bullets are cumulative ("at least"), so three Gifts give all three. "Gain" a status card is the hero receiving it
* (RRG 1.8 "Status Cards", p. 41). The upgrade is chosen among identity-specific upgrades the player controls, a Gift
* card or one of the kit's own (RRG 1.8 "Classifications", p. 12).
*
* **59011.wisdom-of-athena-action**: "Hero Action (thwart): Remove 4 threat from a scheme." One thwart of 4.
*/
var HERCULES_EVENTS = defineAbilities({
	"59009.the-gift-of-battle-constant": constant(costModifier({
		delta: scaled(giftCardsYouControl, { times: -1 }),
		appliesTo: query("event", { self: true }),
		activeIn: "hand"
	})),
	"59009.the-gift-of-battle-action": heroAction({ label: "attack" }, attackAnEnemy(5)),
	"59010.son-of-zeus-action": heroAction({}, ready(yourIdentity), ifThen(valueAtLeast(giftCardsYouControl, 1), [chooseTarget("upgrade", query("upgrade", {
		controller: "you",
		classification: "identitySpecific"
	})), ready(chosen("upgrade"))]), ifThen(valueAtLeast(giftCardsYouControl, 2), giveTough(yourIdentity)), ifThen(valueAtLeast(giftCardsYouControl, 3), draw(1))),
	"59011.wisdom-of-athena-constant": constant(costModifier({
		delta: scaled(giftCardsYouControl, { times: -1 }),
		appliesTo: query("event", { self: true }),
		activeIn: "hand"
	})),
	"59011.wisdom-of-athena-action": heroAction({ label: "thwart" }, aScheme("scheme"), thwart(4, chosen("scheme")))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. None. */
var HERCULES_EVENTS_SKIPPED = {};
// ../cards/src/wave10/hercules/hercules/support-upgrades-allies.ts
/**
* Wave 10 scripting module `hercules/hercules/support-upgrades-allies` (docs/phase7-wave10-hero-packs.md H3.8, H3.9,
* H3.21, H8.4 line HS12).
*
* Cards (7):
* - 59008 Amadeus Cho (ally)
* - 59012 Olympus (support)
* - 59013 Gauntlets of Hercules (upgrade)
* - 59014 Golden Mace (upgrade)
* - 59015 Herc's Helm (upgrade)
* - 59016 Lion of Olympus (upgrade)
* - 59017 Prince of Power (upgrade)
*
* Every count of "Gift cards you control" is the shared `giftCardsYouControl` of the identity module, which reads 0
* while Appeal to Athena is in the player's play area. The Restricted keyword (Golden Mace) and Temporary (Lion of
* Olympus) are data.
*
* **59008.amadeus-cho-forced-interrupt**: "When a minion would attack you, it attacks Amadeus Cho instead." The attack
* is retargeted as it is initiated (the same instruction as Protect Humanity's), so Cho is the attacked character and
* may be defended like any attack on an ally (RRG 1.8 "Attacks Against Allies", p. 10); an attack on another player,
* or on Cho himself, is not redirected, and the villain's own attacks are Protect Humanity's business. **59008.amadeus-cho-action**:
* "Action: Exhaust Amadeus Cho -> draw 1 card."
*
* **59012.olympus-resource**: "Resource: Exhaust Olympus -> generate a [wild] resource for each Gift card you control."
* One generation of that many wild resources, so it is nothing with no Gift card (or with Appeal to Athena in play).
*
* **59013.gauntlets-of-hercules-interrupt**: "Hero Interrupt: When Hercules defends against an attack, exhaust Gauntlets
* of Hercules -> Hercules gains retaliate 1 for that attack for each Gift card you control." One grant of retaliate 1
* per Gift card, each lasting to the end of the attack, so the instances add together (RRG 1.8 "Keywords", p. 25) and
* stack with Shield of Perseus's own retaliate 1.
*
* **59014.golden-mace-interrupt**: "Hero Interrupt: When Hercules makes a basic attack, exhaust Golden Mace -> Hercules
* gets +1 ATK for this attack for each Gift card you control. This attack gains overkill." February 8, 2026 - Ruling 2:
* the bonus is part of the ATK that is dealt; against a minion that reduces damage taken the excess spills as overkill
* on the amount taken.
*
* **59015.hercs-helm-interrupt**: "Hero Interrupt (defense): When the villain attacks, exhaust Herc's Helm -> reduce the
* amount of damage this attack deals by 1." Read as 1 less ATK on the attack (`modifyAttack({ atkBonus: -1 })`), so the
* amount is reduced before the defender's DEF and a tough status card (no damage then no tough used); the label makes
* Hercules the defender of the attack when nobody has defended (RRG 1.8 "Defend, Defense", p. 15).
*
* **59016.lion-of-olympus-constant**: "Your hero gets +1 THW, +1 ATK, and +1 DEF." Hero form only (your hero).
*
* **59017.prince-of-power-response**: "Hero Response: After Hercules attacks and defeats an enemy, exhaust Prince of
* Power -> heal 1 damage from Hercules for each point of excess damage dealt to that enemy by that attack." The excess
* is the damage **taken** past the enemy's remaining hit points, the amount overkill spills (RRG 1.8 "Overkill", p. 31).
* That supersedes February 8, 2026 - Ruling 2 (which counted the damage dealt, 3 healed in its Thumbelina example)
* under the user's order of rules authority (2026-10-16, CLAUDE.md): the latest RRG wins where an earlier ruling
* conflicts with it. 6 dealt to a 3-hit-point minion that takes 1 less is 5 taken, 2 overkill and 2 healed. This
* replaces owner answer 31B (2026-10-12, docs/phase7-wave10.md §4.0).
*/
var HERCULES_SUPPORT_UPGRADES_ALLIES = defineAbilities({
	"59008.amadeus-cho-forced-interrupt": forcedInterrupt(on.enemyAttacks(query("minion"), { againstYou: true }), retargetAttack(self)),
	"59008.amadeus-cho-action": action({ cost: exhaustThis }, draw(1)),
	"59012.olympus-resource": resource(generatesAmount("wild", giftCardsYouControl), { cost: exhaustThis }),
	"59013.gauntlets-of-hercules-interrupt": heroInterrupt(when.defends(YOUR_HERO), { cost: exhaustThis }, repeatTimes(giftCardsYouControl, gainKeywordUntil({
		name: "retaliate",
		value: 1
	}, yourIdentity, "endOfAttack"))),
	"59014.golden-mace-interrupt": heroInterrupt(when.attacks(YOUR_HERO, { basic: true }), { cost: exhaustThis }, modifyStat("atk", giftCardsYouControl, yourIdentity, "endOfAttack"), modifyAttack({ keywords: ["overkill"] })),
	"59015.hercs-helm-interrupt": heroInterrupt(on.villainAttacks(), {
		label: "defense",
		cost: exhaustThis
	}, modifyAttack({ atkBonus: -1 })),
	"59016.lion-of-olympus-constant": constant(gets("thw", 1, YOUR_HERO), gets("atk", 1, YOUR_HERO), gets("def", 1, YOUR_HERO)),
	"59017.prince-of-power-response": heroResponse(after.attacks(YOUR_IDENTITY, { defeats: true }), { cost: exhaustThis }, heal(eventResult("excessDealt"), yourIdentity))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. None. */
var HERCULES_SUPPORT_UPGRADES_ALLIES_SKIPPED = {};
// ../cards/src/wave10/hercules/hercules/obligation-nemesis.ts
var OLYMPUS = trait("OLYMPUS");
/**
* Wave 10 scripting module `hercules/hercules/obligation-nemesis` (docs/phase7-wave10-hero-packs.md H3.9, H8.4 line
* HS13).
*
* Cards (6):
* - 59035 Appeal to Athena (obligation)
* - 59036 Ares (minion)
* - 59037 Lernean Hydra (minion)
* - 59038 Olympic Feud (side_scheme)
* - 59039 Ares's Axe (attachment)
* - 59040 God of War (treachery)
*
* **59035**: given to the Hercules player when revealed (RRG 1.8 "Obligation", p. 30) and it stays in that player's
* play area, since it prints no When Revealed. "When counting Gift cards you control, you are considered to control
* none" is read by nothing outside Hercules's kit (H3.9): the shared `giftCardsYouControl` value of his identity module
* looks for this card in the player's play area, so the constant carries no rule of its own (an empty `constant()`
* keeps the coverage exact). Its Alter-Ego Action pays "Exhaust Hercules or spend [mental][mental]" (one `eitherCost`:
* exactly one branch is paid, the player's choice), then removes the obligation from the game.
*
* **59036**: "yourself" is the player Ares is engaged with. The response hears every scheme of his, including one that
* places no threat (SCH 0).
*
* **59037** (owner's answer to question 22 = A, 2026-10-11, provisional): "a character you control" is read as the
* player whose character attacked, so an attack by any player's character that damages the Hydra gives that player
* the choice, and the Hydra heals 2 damage unless they spend a [physical] resource. An attack that deals no damage
* triggers nothing. The spend is not offered to a player who cannot pay.
*
* **59038**: the starting threat (2) is data; the When Revealed adds one threat for each Olympus card in play. The
* side scheme itself has no traits, so it is not counted.
*
* **59039**: "Attach to Ares. Otherwise, attach to the villain" is data (`attachesTo`) and the +2 ATK is its stat
* modifier. The Forced Response reads the attack's damage taken by any friendly character (an identity or an ally,
* any player's): none taken (all defended and prevented, or no attack was made because the attacker was stunned: a stunned attacker is not considered to have
* attacked, RRG 1.8 "Stun", p. 41) discards the card.
*
* **59040**: each minion attacks the player it is engaged with, whatever that player's form (the reminder text);
* a minion whose attack a stun card replaced did not activate (RRG "Stun", p. 41). With no attack made, the encounter
* deck is discarded from the top until a minion is discarded and the revealing player reveals that minion.
*/
var HERCULES_OBLIGATION_NEMESIS = defineAbilities({
	"59035.appeal-to-athena-constant": constant(),
	"59035.appeal-to-athena-action": alterEgoAction({ cost: eitherCost(exhaustYourHero, spend({ mental: 2 })) }, moveCards(cards(self), "removedFromGame")),
	"59036.ares-forced-response": forcedResponse(on.enemySchemes("self"), dealEncounterCard(you)),
	"59037.lernean-hydra-forced-response": forcedResponse(after.attacks(query("character"), {
		byYou: true,
		damages: true,
		target: { self: true }
	}), chooseOne(option("Spend a [physical] resource", spendResources({ physical: 1 }, "paid")), option("Lernean Hydra heals 2 damage", heal(2, self)))),
	"59038.when-revealed": whenRevealed(placeThreat(countOf(query([], { trait: OLYMPUS })), self)),
	"59039.aress-axe-forced-response": forcedResponse(on.enemyAttacks({ hostOfSelf: true }), ifThen(not(eventDamageTaken(each(FRIENDLY_CHARACTER$1))), discard(self))),
	"59040.god-of-war-constant": whenRevealed(enemyAttack(each(query("minion", { engagedWith: "any" })), { bind: "war" }), ifThen(not(made("war")), [discardEncounterUntil(query("minion"), "found"), revealCard(chosen("found"), you)]))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. */
var HERCULES_OBLIGATION_NEMESIS_SKIPPED = {};
// ../cards/src/wave10/hercules/leadership.ts
/**
* Wave 10 scripting module `hercules/leadership` (docs/phase7-wave10-hero-packs.md H8.4).
*
* Cards (7, five scripted here):
* - 59018 Deathcry (ally)
* - 59019 Namora (ally)
* - 59020 Thor (ally)
* - 59021 Teamwork (event)
* - 59022 Call for Backup (player_side_scheme)
* - 59023 Recruitment Drive (support)
* - 59024 "Avenge Me!" (upgrade)
*
* **59018.deathcry-interrupt**: "Hero Interrupt: When Deathcry makes a basic attack, deal your hero 1 damage ->
* Deathcry takes -1 consequential damage for this attack." The cost is 1 damage to the hero (`yourIdentity`; hero form
* only, so the identity is the hero), paid before the attack resolves; the effect lowers Deathcry's pending
* consequential damage by 1 (printed 2 on an attack, so 1), for that one attack, and not below 0.
*
* **59019.namora-constant**: "Namora gets +1 hit point for each other ally you control." Counted live, so it changes as
* allies come and go; Namora herself is not counted.
*
* **59020.thor-forced-response**: "Forced Response: After Thor makes a basic thwart, discard cards from the top of the
* encounter deck until you discard a minion. Put that minion into play engaged with you." Discarded, not revealed, so
* no When Revealed, surge or boost resolves; the minion enters play engaged with Thor's controller. With no minion in
* the deck nothing is put into play.
*
* **59023.recruitment-drive-constant**: "Alter-ego form only." A play restriction on the player's own form (RRG 1.8
* "Hero Form / Alter-Ego Form"), so it cannot be played in hero form; once in play it stays. **59023.recruitment-drive-action**:
* "Action: Discard Recruitment Drive and choose a player -> reduce the resource cost of the next ally that player
* plays this phase to 0." The cost is set to 0 (H3.10, `reduceNextCardCost` "toZero"), unused at the end of the phase
* it is gone (RRG 1.8 "Lasting Effects", p. 26).
*
* **59024.avenge-me-interrupt**: "Interrupt: When attached ally is defeated, draw 2 cards." The identity-trait and one
* per ally restrictions are card data. The controller of the upgrade draws.
*
* No ruling in docs/rulings/marvel-champions-rulings-post-rrg-1-7.md (December 17, 2025 to August 13, 2026) names these cards.
*
* **Reprints, aliased** to the original's script: 59021 Teamwork (reprint of `thor` 06032) and 59022 Call for Backup (reprint of 40018). Checked in the test.
*/
var HERCULES_LEADERSHIP = defineAbilities({
	"59018.deathcry-interrupt": heroInterrupt(when.attacks("self", { basic: true }), { cost: dealDamageCost(yourIdentity, 1) }, modifyConsequentialDamage(-1)),
	"59019.namora-constant": constant(gets("hp", countOf(query("ally", {
		controller: "you",
		not: { self: true }
	})), { self: true })),
	"59020.thor-forced-response": forcedResponse(after.thwarts("self", { basic: true }), discardEncounterUntil(query("minion"), "found"), putIntoPlay(chosen("found"))),
	"59023.recruitment-drive-constant": constant(playOnlyIf(isAlterEgo())),
	"59023.recruitment-drive-action": action({ cost: discardThis }, choosePlayer("player"), reduceNextCardCost(chosenPlayer("player"), "toZero", "phase", query("ally"))),
	"59024.avenge-me-interrupt": interrupt(on.attachedCardDefeated(), draw(2)),
	"59021.teamwork-interrupt": THOR_PACK_CARDS["06032.teamwork-constant"],
	"59022.when-defeated": NEXT_EVOL_PRECON_CABLE_DECK["40018.when-defeated"]
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. None. */
var HERCULES_LEADERSHIP_SKIPPED = {};
// ../cards/src/wave10/hercules/basic.ts
/**
* Wave 10 scripting module `hercules/basic` (docs/phase7-wave10-hero-packs.md H8.4).
*
* Cards (10):
* - 59025 Gilgamesh (ally)
* - 59026 Ancient Rivalry (event)
* - 59027 Limitless Stamina (event)
* - 59028 Evaluate Threat (player_side_scheme)
* - 59029 Energy (resource)
* - 59030 Genius (resource)
* - 59031 Strength (resource)
* - 59032 Avengers Compound (support)
* - 59033 Helicarrier (support)
* - 59034 Quincarrier (support)
*
* **59025.gilgamesh-constant**: "As an additional cost to play this card, if you do not have the Eternal trait, confuse
* your identity." An additional cost with a conditional part, picked by the board for the player playing him: nothing
* while their identity has the Eternal trait, else a confused status card given to their identity as the card is paid
* for (RRG 1.8 "Confuse, Confused", p. 12: an ability that "confuses" a character gives it a confused status card).
* The cost is paid with the resource cost or not at all (RRG 1.8 "Cost", p. 13), so an identity that cannot be given
* another confused status card (it already holds one, or two with steady; a stalwart identity; "Status Cards", p. 41)
* cannot play Gilgamesh, and he is listed unplayable with that reason. Read for a play only: put into play by an
* effect, he costs nothing (RRG 1.8 "Play, Put into Play", p. 32).
*
* **59026.ancient-rivalry-action**: "Hero Action: Search your discard pile for an identity-specific upgrade and add it
* to your hand. Ready Hercules and Thor." The Team-Up characters are readied (`teamUpCharacters`) whether or not the
* search finds an upgrade; it is a separate sentence, not a "then". "Identity-specific" is the classification
* (RRG 1.8 "Classifications", p. 12), any identity's, not only Hercules's or Thor's set.
*
* **59028.evaluate-threat-constant / .when-defeated**: "Play only if your identity has the Avenger or S.H.I.E.L.D.
* trait." (a `playOnlyIf`, read at the play, as the schema cannot express an OR of two traits; see Moon Girl 28018).
* "When Defeated: Each player may search their deck and discard pile for an Avenger or S.H.I.E.L.D. card and add it to
* their hand. (Shuffle.) Reduce the cost to play each of those cards by 2 until the end of the phase." Each player in
* turn order first decides whether to search (`chooseOneBy`, the "may"). A player who declines is shown nothing, and
* their deck is not shuffled (RRG 1.8 "Search", p. 39: only a searched deck is shuffled). A player who searches takes
* exactly one matching card (`min: 1`: a search that finds a legal card must take it, as Air Cover; with no match
* nothing is taken), the deck is shuffled whether or not a card was found (a search that looks through a deck shuffles
* it), and `reduceCostOfCards` binds a reduction of 2 to the card taken. Rulings June 2, 2026 - Ruling 2 (4): the reduction is for the next time the card is played
* that phase, even if it is bounced (discarded and returned to hand); July 9, 2026 - Ruling 3 (3): for the next time
* it is played, not repeatedly (docs/phase7-wave10-hero-packs.md H3.11).
*
* **Reprints, aliased** to the original's script: 59027 Limitless Stamina (31023), 59032 Avengers Compound (58034, `wonder_man/basic`), 59033 Helicarrier (01092), 59034 Quincarrier (08023). Checked in the test.
*/
var ETERNAL = trait("Eternal");
var AVENGER = trait("Avenger");
var SHIELD = trait("S.H.I.E.L.D.");
var AVENGER_OR_SHIELD = { anyOf: [{ trait: AVENGER }, { trait: SHIELD }] };
var HERCULES_BASIC = defineAbilities({
	"59025.gilgamesh-constant": additionalCostToPlay(costIf(youHaveTrait(ETERNAL), {}, giveStatusCost(yourIdentity, "confused"))),
	"59026.ancient-rivalry-action": heroAction(chooseCards("found", zone("discard", you, { filter: query("upgrade", ofClassification("identitySpecific")) }), {
		min: 1,
		max: 1
	}), moveCards(cards(chosen("found")), "hand"), ready(teamUpCharacters())),
	"59028.evaluate-threat-constant": constant(playOnlyIf(anyOf(youHaveTrait(AVENGER), youHaveTrait(SHIELD)))),
	"59028.when-defeated": whenDefeated(forEachPlayer(eachPlayer, chooseOneBy(thatPlayer, option("Search your deck and discard pile", chooseCards("found", zone(["deck", "discard"], thatPlayer, { filter: AVENGER_OR_SHIELD }), {
		min: 1,
		max: 1,
		chooser: thatPlayer
	}), moveCards(cards(chosen("found")), "hand"), shuffleDeck(thatPlayer), reduceCostOfCards(chosen("found"), 2, "phase")), option("Do not search")))),
	"59027.limitless-stamina-constant": SPDR_EVENTS["31023.limitless-stamina-constant"],
	"59027.limitless-stamina-action": SPDR_EVENTS["31023.limitless-stamina-action"],
	"59033.helicarrier-action": BASIC["01092.helicarrier-action"],
	"59032.avengers-compound-action": WONDER_MAN_BASIC["58034.avengers-compound-action"],
	"59034.quincarrier-resource": BKW_PACK_CARDS["08023.quincarrier-resource"]
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. Delete a line as its ref is scripted. */
var HERCULES_BASIC_SKIPPED = {};
// ../cards/src/wave10/hercules/all-versus-all.ts
var ALL_VERSUS_ALL = query("sideScheme", { name: "All Versus All" });
/**
* "Find the All Versus All side scheme and reveal it." (Hecate, Roving Mobs). Find searches the encounter discard pile,
* the encounter deck and the set-aside area (RRG 1.8 "Find", p. 19; the scheme sets itself aside when defeated). The
* deck is shuffled after the search, also when nothing is found (RRG "Search", p. 39). Already in play it is found
* where it is and nothing is revealed (docs/phase7-wave10-hero-packs.md section 3.4, wave 9 section 3.63).
*/
var findAndRevealAllVersusAll = () => ifThen(not(exists(ALL_VERSUS_ALL)), [
	selectCards("ava", atMost(1, anyOfCards(encounterCards(["discard", "deck"], ALL_VERSUS_ALL), encounterSetAside(ALL_VERSUS_ALL)))),
	ifThen(valueAtLeast(refCount(chosen("ava")), 1), revealCard(chosen("ava"), you)),
	shuffleEncounterDeck()
]);
/**
* Modular encounter set `all_versus_all` (Hercules pack; docs/phase7-wave10-hero-packs.md H3.4, H7.4, H8.4 line HS16).
* Hinder 2[per_hero] on All Versus All, Retaliate and Toughness on Kyknos and Victory 0 on Kyknos and Roving Mobs are
* data keywords.
*
* **All Versus All (59041)**: Forced Response: after any character is defeated, 2 threat is placed on it. When
* Defeated: it is set aside (the set-aside pile Hecate and Roving Mobs find it in), not discarded.
*
* **Hecate (59042)**: Forced Response: after she activates, 2 threat on the All Versus All side scheme (nothing when it
* is not in play).
* "When Revealed/Defeated: Find the All Versus All side scheme and reveal it." is two refs in the data (59042.when-revealed
* and 59042.when-defeated), one shared body, the same find-and-reveal as Roving Mobs.
* Revealed by her When Defeated, All Versus All does not answer her defeat with its own Forced Response: it was not in
* play when she was defeated (RRG 1.8 "Triggering Condition", p. 45; owner answer 43B, 2026-10-12; an engine rule,
* `entered-since.ts`, nothing in this script). It enters play with 4 threat for one hero and answers the next defeat.
*
* **Kyknos (59043)**: Forced Response: after he activates, 2 threat on All Versus All; otherwise 1 threat on the main
* scheme (RRG 1.8 "Otherwise", p. 31: the second half only when the first could not be done, here with no All Versus
* All in play).
*
* **Bewitched Officer (59044)**: its own attacks gain piercing and ranged.
*
* **Roving Mobs (59045)**: When Defeated: find the All Versus All side scheme and reveal it.
*
* Cards (5):
* - 59041 All Versus All (side_scheme)
* - 59042 Hecate (minion)
* - 59043 Kyknos (minion)
* - 59044 Bewitched Officer (minion)
* - 59045 Roving Mobs (side_scheme)
*/
var HERCULES_ALL_VERSUS_ALL = defineAbilities({
	"59041.all-versus-all-forced-response": forcedResponse(after.defeated(query("character")), placeThreat(2, self)),
	"59041.when-defeated": whenDefeated(moveCards(cards(self), "encounterSetAside")),
	"59042.when-revealed": whenRevealed(findAndRevealAllVersusAll()),
	"59042.when-defeated": whenDefeated(findAndRevealAllVersusAll()),
	"59042.hecate-forced-response": forcedResponse(after.enemyActivates("self"), ifThen(exists(ALL_VERSUS_ALL), placeThreat(2, find(ALL_VERSUS_ALL)))),
	"59043.kyknos-forced-response": forcedResponse(after.enemyActivates("self"), ifThen(exists(ALL_VERSUS_ALL), placeThreat(2, find(ALL_VERSUS_ALL)), placeThreat(1, theMainScheme))),
	"59044.bewitched-officer-constant": constant(attacksGainKeywords(["piercing", "ranged"], { attacker: { self: true } })),
	"59045.when-defeated": whenDefeated(findAndRevealAllVersusAll())
});
// ../cards/src/wave10/modules.ts
/**
* Every wave 10 module, scripted or not. The files exist from the scaffold (an empty registry and every ref skipped),
* so a module agent edits only its own module file and its test: it fills the registry and deletes its `_SKIPPED` lines.
* Only a module that registers an ability on no card (`registryOnly`) edits its line here.
*/
var WAVE10_MODULES = [
	{
		group: "cw/tigra/identity",
		registry: TIGRA_IDENTITY,
		skipped: TIGRA_IDENTITY_SKIPPED
	},
	{
		group: "cw/tigra/events",
		registry: TIGRA_EVENTS,
		skipped: TIGRA_EVENTS_SKIPPED
	},
	{
		group: "cw/tigra/support-upgrades-allies",
		registry: TIGRA_SUPPORT_UPGRADES_ALLIES,
		skipped: TIGRA_SUPPORT_UPGRADES_ALLIES_SKIPPED
	},
	{
		group: "cw/tigra/obligation-nemesis",
		registry: TIGRA_OBLIGATION_NEMESIS,
		skipped: TIGRA_OBLIGATION_NEMESIS_SKIPPED
	},
	{
		group: "cw/hulkling/identity",
		registry: HULKLING_IDENTITY,
		skipped: HULKLING_IDENTITY_SKIPPED
	},
	{
		group: "cw/hulkling/events",
		registry: HULKLING_EVENTS,
		skipped: HULKLING_EVENTS_SKIPPED
	},
	{
		group: "cw/hulkling/support-upgrades-allies",
		registry: HULKLING_SUPPORT_UPGRADES_ALLIES,
		skipped: HULKLING_SUPPORT_UPGRADES_ALLIES_SKIPPED
	},
	{
		group: "cw/hulkling/obligation-nemesis",
		registry: HULKLING_OBLIGATION_NEMESIS,
		skipped: HULKLING_OBLIGATION_NEMESIS_SKIPPED
	},
	{
		group: "cw/aspect-basic/aggression",
		registry: ASPECT_BASIC_AGGRESSION,
		skipped: ASPECT_BASIC_AGGRESSION_SKIPPED
	},
	{
		group: "cw/aspect-basic/protection",
		registry: ASPECT_BASIC_PROTECTION,
		skipped: ASPECT_BASIC_PROTECTION_SKIPPED
	},
	{
		group: "cw/aspect-basic/basic",
		registry: ASPECT_BASIC_BASIC,
		skipped: ASPECT_BASIC_BASIC_SKIPPED
	},
	{
		group: "cw/main-schemes/registration",
		registry: MAIN_SCHEMES_REGISTRATION,
		skipped: MAIN_SCHEMES_REGISTRATION_SKIPPED
	},
	{
		group: "cw/main-schemes/resistance",
		registry: MAIN_SCHEMES_RESISTANCE,
		skipped: MAIN_SCHEMES_RESISTANCE_SKIPPED
	},
	{
		group: "cw/leaders/iron-man",
		registry: LEADERS_IRON_MAN,
		skipped: LEADERS_IRON_MAN_SKIPPED
	},
	{
		group: "cw/leaders/captain-marvel",
		registry: LEADERS_CAPTAIN_MARVEL,
		skipped: LEADERS_CAPTAIN_MARVEL_SKIPPED
	},
	{
		group: "cw/leaders/captain-america",
		registry: LEADERS_CAPTAIN_AMERICA,
		skipped: LEADERS_CAPTAIN_AMERICA_SKIPPED
	},
	{
		group: "cw/leaders/spider-woman",
		registry: LEADERS_SPIDER_WOMAN,
		skipped: LEADERS_SPIDER_WOMAN_SKIPPED
	},
	{
		group: "cw/modular/mighty-avengers",
		registry: MODULAR_MIGHTY_AVENGERS,
		skipped: MODULAR_MIGHTY_AVENGERS_SKIPPED
	},
	{
		group: "cw/modular/the-initiative",
		registry: MODULAR_THE_INITIATIVE,
		skipped: MODULAR_THE_INITIATIVE_SKIPPED
	},
	{
		group: "cw/modular/maria-hill",
		registry: MODULAR_MARIA_HILL,
		skipped: MODULAR_MARIA_HILL_SKIPPED
	},
	{
		group: "cw/modular/dangerous-recruits",
		registry: MODULAR_DANGEROUS_RECRUITS,
		skipped: MODULAR_DANGEROUS_RECRUITS_SKIPPED
	},
	{
		group: "cw/modular/cape-killer",
		registry: MODULAR_CAPE_KILLER,
		skipped: MODULAR_CAPE_KILLER_SKIPPED
	},
	{
		group: "cw/modular/martial-law",
		registry: MODULAR_MARTIAL_LAW,
		skipped: MODULAR_MARTIAL_LAW_SKIPPED
	},
	{
		group: "cw/modular/heroes-for-hire",
		registry: MODULAR_HEROES_FOR_HIRE,
		skipped: MODULAR_HEROES_FOR_HIRE_SKIPPED
	},
	{
		group: "cw/modular/paladin",
		registry: MODULAR_PALADIN,
		skipped: MODULAR_PALADIN_SKIPPED
	},
	{
		group: "cw/modular/new-avengers",
		registry: MODULAR_NEW_AVENGERS,
		skipped: MODULAR_NEW_AVENGERS_SKIPPED
	},
	{
		group: "cw/modular/secret-avengers",
		registry: MODULAR_SECRET_AVENGERS,
		skipped: MODULAR_SECRET_AVENGERS_SKIPPED
	},
	{
		group: "cw/modular/namor",
		registry: MODULAR_NAMOR,
		skipped: MODULAR_NAMOR_SKIPPED
	},
	{
		group: "cw/modular/atlanteans",
		registry: MODULAR_ATLANTEANS,
		skipped: MODULAR_ATLANTEANS_SKIPPED
	},
	{
		group: "cw/modular/spider-man",
		registry: MODULAR_SPIDER_MAN,
		skipped: MODULAR_SPIDER_MAN_SKIPPED
	},
	{
		group: "cw/modular/defenders",
		registry: MODULAR_DEFENDERS,
		skipped: MODULAR_DEFENDERS_SKIPPED
	},
	{
		group: "cw/modular/hells-kitchen",
		registry: MODULAR_HELLS_KITCHEN,
		skipped: MODULAR_HELLS_KITCHEN_SKIPPED
	},
	{
		group: "cw/modular/cloak-and-dagger",
		registry: MODULAR_CLOAK_AND_DAGGER,
		skipped: MODULAR_CLOAK_AND_DAGGER_SKIPPED
	},
	{
		group: "cw/competitive/standard-pvp",
		registry: COMPETITIVE_STANDARD_PVP,
		skipped: COMPETITIVE_STANDARD_PVP_SKIPPED
	},
	{
		group: "cw/competitive/leader-cards",
		registry: COMPETITIVE_LEADER_CARDS,
		skipped: COMPETITIVE_LEADER_CARDS_SKIPPED
	},
	{
		group: "synthezoid/main-schemes/registration",
		registry: SYNTHEZOID_MAIN_SCHEMES_REGISTRATION,
		skipped: SYNTHEZOID_MAIN_SCHEMES_REGISTRATION_SKIPPED
	},
	{
		group: "synthezoid/main-schemes/resistance",
		registry: SYNTHEZOID_MAIN_SCHEMES_RESISTANCE,
		skipped: SYNTHEZOID_MAIN_SCHEMES_RESISTANCE_SKIPPED
	},
	{
		group: "synthezoid/leaders/she-hulk",
		registry: SYNTHEZOID_LEADERS_SHE_HULK,
		skipped: SYNTHEZOID_LEADERS_SHE_HULK_SKIPPED
	},
	{
		group: "synthezoid/leaders/vision",
		registry: SYNTHEZOID_LEADERS_VISION,
		skipped: SYNTHEZOID_LEADERS_VISION_SKIPPED
	},
	{
		group: "synthezoid/modular/shield-ops",
		registry: SYNTHEZOID_MODULAR_SHIELD_OPS,
		skipped: SYNTHEZOID_MODULAR_SHIELD_OPS_SKIPPED
	},
	{
		group: "synthezoid/modular/thunderbolts",
		registry: SYNTHEZOID_MODULAR_THUNDERBOLTS,
		skipped: SYNTHEZOID_MODULAR_THUNDERBOLTS_SKIPPED
	},
	{
		group: "synthezoid/modular/taskmaster",
		registry: SYNTHEZOID_MODULAR_TASKMASTER,
		skipped: SYNTHEZOID_MODULAR_TASKMASTER_SKIPPED
	},
	{
		group: "synthezoid/modular/deadly-duo",
		registry: SYNTHEZOID_MODULAR_DEADLY_DUO,
		skipped: SYNTHEZOID_MODULAR_DEADLY_DUO_SKIPPED
	},
	{
		group: "synthezoid/modular/young-avengers",
		registry: SYNTHEZOID_MODULAR_YOUNG_AVENGERS,
		skipped: SYNTHEZOID_MODULAR_YOUNG_AVENGERS_SKIPPED
	},
	{
		group: "synthezoid/modular/scarlet-twins",
		registry: SYNTHEZOID_MODULAR_SCARLET_TWINS,
		skipped: SYNTHEZOID_MODULAR_SCARLET_TWINS_SKIPPED
	},
	{
		group: "synthezoid/modular/moon-knight",
		registry: SYNTHEZOID_MODULAR_MOON_KNIGHT,
		skipped: SYNTHEZOID_MODULAR_MOON_KNIGHT_SKIPPED
	},
	{
		group: "synthezoid/modular/royal-guard",
		registry: SYNTHEZOID_MODULAR_ROYAL_GUARD,
		skipped: SYNTHEZOID_MODULAR_ROYAL_GUARD_SKIPPED
	},
	{
		group: "synthezoid/competitive/leader-cards",
		registry: SYNTHEZOID_COMPETITIVE_LEADER_CARDS,
		skipped: SYNTHEZOID_COMPETITIVE_LEADER_CARDS_SKIPPED
	},
	{
		group: "synthezoid/competitive/standard-pvp",
		registry: SYNTHEZOID_COMPETITIVE_STANDARD_PVP,
		skipped: SYNTHEZOID_COMPETITIVE_STANDARD_PVP_SKIPPED
	},
	{
		group: "wonder_man/wonder-man/identity",
		registry: WONDER_MAN_IDENTITY,
		skipped: WONDER_MAN_IDENTITY_SKIPPED
	},
	{
		group: "wonder_man/wonder-man/events",
		registry: WONDER_MAN_EVENTS,
		skipped: WONDER_MAN_EVENTS_SKIPPED
	},
	{
		group: "wonder_man/wonder-man/support-upgrades-allies",
		registry: WONDER_MAN_SUPPORT_UPGRADES_ALLIES,
		skipped: WONDER_MAN_SUPPORT_UPGRADES_ALLIES_SKIPPED
	},
	{
		group: "wonder_man/wonder-man/obligation-nemesis",
		registry: WONDER_MAN_OBLIGATION_NEMESIS,
		skipped: WONDER_MAN_OBLIGATION_NEMESIS_SKIPPED
	},
	{
		group: "wonder_man/justice",
		registry: WONDER_MAN_JUSTICE,
		skipped: WONDER_MAN_JUSTICE_SKIPPED
	},
	{
		group: "wonder_man/other-aspects",
		registry: WONDER_MAN_OTHER_ASPECTS,
		skipped: WONDER_MAN_OTHER_ASPECTS_SKIPPED
	},
	{
		group: "wonder_man/basic",
		registry: WONDER_MAN_BASIC,
		skipped: WONDER_MAN_BASIC_SKIPPED
	},
	{
		group: "hercules/hercules/identity",
		registry: HERCULES_IDENTITY,
		skipped: HERCULES_IDENTITY_SKIPPED
	},
	{
		group: "hercules/hercules/gift-labor",
		registry: HERCULES_GIFT_LABOR,
		skipped: HERCULES_GIFT_LABOR_SKIPPED
	},
	{
		group: "hercules/hercules/events",
		registry: HERCULES_EVENTS,
		skipped: HERCULES_EVENTS_SKIPPED
	},
	{
		group: "hercules/hercules/support-upgrades-allies",
		registry: HERCULES_SUPPORT_UPGRADES_ALLIES,
		skipped: HERCULES_SUPPORT_UPGRADES_ALLIES_SKIPPED
	},
	{
		group: "hercules/hercules/obligation-nemesis",
		registry: HERCULES_OBLIGATION_NEMESIS,
		skipped: HERCULES_OBLIGATION_NEMESIS_SKIPPED
	},
	{
		group: "hercules/leadership",
		registry: HERCULES_LEADERSHIP,
		skipped: HERCULES_LEADERSHIP_SKIPPED
	},
	{
		group: "hercules/basic",
		registry: HERCULES_BASIC,
		skipped: HERCULES_BASIC_SKIPPED
	},
	{
		group: "hercules/all-versus-all",
		registry: HERCULES_ALL_VERSUS_ALL,
		skipped: {}
	}
];
/**
* The modules of one wave 10 product, in `WAVE10_MODULES` order: those whose group sits under that product's folder,
* which is named by the product's set code (`<code>/…`). Each product's built-in pack (`<code>/pack.ts`) merges them.
*/
function wave10ModulesOf(product) {
	return WAVE10_MODULES.filter((module) => module.group.split("/")[0] === product);
}
// ../cards/src/wave10/cw/pack.ts
/**
* The `cw` product as a built-in pack: the Civil War box (MC56): Tigra and Hulkling, the four leaders, the sided main
* schemes and modular sets, and the competitive cards. It has no campaign (MC56 rulebook: four preconstructed scenarios
* and custom scenario building instead), so it is a `scenario` pack.
*
* Its scripts are the registries of its `cw/…` modules in `../modules.ts` (`WAVE10_MODULES`), in that list's
* order; the modules' own skipped refs stay listed there.
*/
var CW_BUILTIN_PACK = defineBuiltinPack({
	manifest: {
		id: "cw",
		kind: "scenario",
		name: CW_PACK.name,
		product: CW_PACK
	},
	cards: CW_CARDS,
	encounterSets: CW_ENCOUNTER_SETS,
	scenarios: CW_SCENARIOS,
	decks: CW_STARTER_DECKS,
	abilities: mergeRegistries(...wave10ModulesOf("cw").map((module) => module.registry))
});
// ../cards/src/wave10/hercules/pack.ts
/**
* The `hercules` product as a built-in pack: the Hercules hero pack.
*
* Its scripts are the registries of its `hercules/…` modules in `../modules.ts` (`WAVE10_MODULES`), in that list's
* order; the modules' own skipped refs stay listed there.
*/
var HERCULES_BUILTIN_PACK = defineBuiltinPack({
	manifest: {
		id: "hercules",
		kind: "hero",
		name: HERCULES_PACK.name,
		product: HERCULES_PACK
	},
	cards: HERCULES_CARDS,
	encounterSets: HERCULES_ENCOUNTER_SETS,
	scenarios: HERCULES_SCENARIOS,
	decks: HERCULES_STARTER_DECKS,
	abilities: mergeRegistries(...wave10ModulesOf("hercules").map((module) => module.registry))
});
// ../cards/src/wave10/synthezoid/pack.ts
/**
* The `synthezoid` product as a built-in pack: Synthezoid Smackdown (MC57): the She-Hulk and Vision leaders, their main
* schemes and modular sets, and the competitive cards.
*
* Its scripts are the registries of its `synthezoid/…` modules in `../modules.ts` (`WAVE10_MODULES`), in that list's
* order; the modules' own skipped refs stay listed there.
*/
var SYNTHEZOID_BUILTIN_PACK = defineBuiltinPack({
	manifest: {
		id: "synthezoid",
		kind: "scenario",
		name: SYNTHEZOID_PACK.name,
		product: SYNTHEZOID_PACK
	},
	cards: SYNTHEZOID_CARDS,
	encounterSets: SYNTHEZOID_ENCOUNTER_SETS,
	scenarios: SYNTHEZOID_SCENARIOS,
	decks: SYNTHEZOID_STARTER_DECKS,
	abilities: mergeRegistries(...wave10ModulesOf("synthezoid").map((module) => module.registry))
});
// ../cards/src/wave10/wonder_man/pack.ts
/**
* The `wonder_man` product as a built-in pack: the Wonder Man hero pack.
*
* Its scripts are the registries of its `wonder_man/…` modules in `../modules.ts` (`WAVE10_MODULES`), in that list's
* order; the modules' own skipped refs stay listed there.
*/
var WONDER_MAN_BUILTIN_PACK = defineBuiltinPack({
	manifest: {
		id: "wonder_man",
		kind: "hero",
		name: WONDER_MAN_PACK.name,
		product: WONDER_MAN_PACK
	},
	cards: WONDER_MAN_CARDS,
	encounterSets: WONDER_MAN_ENCOUNTER_SETS,
	scenarios: WONDER_MAN_SCENARIOS,
	decks: WONDER_MAN_STARTER_DECKS,
	abilities: mergeRegistries(...wave10ModulesOf("wonder_man").map((module) => module.registry))
});
// ../cards/src/wave10/competitive.ts
/** The four basic player cards of a leader (`specificTo.kind === "competitive"`, the leader's encounter set). */
function leaderPlayerCardIds(leaderScenarioId) {
	const leaderSet = wave10ScenarioRecord(leaderScenarioId).encounterSetIds[0];
	return WAVE10_CARDS.filter((card) => "specificTo" in card && card.specificTo?.kind === "competitive" && card.specificTo.encounterSetId === leaderSet).map((card) => card.id);
}
/**
* The refusal for a modular set that is not of the scenario's own side. MC56 p. 5: "Modular sets from other products are
* cooperative-only; in competitive mode only registration or resistance sets are legal"; p. 4: sides are not mixed.
* Synthezoid Smackdown's sided sets join the pool locked to their side (owner decision N6, 2026-11-20).
*/
function competitiveModularSetProblem(side, setId) {
	const set = WAVE10_GAME_ENCOUNTER_SETS.find((candidate) => candidate.id === setId);
	if (!set) return `${setId} is not an encounter set`;
	if (set.side === void 0) return `${set.name} is not a Civil War set: only registration and resistance sets are legal in competitive mode (MC56 p. 5)`;
	if (set.side !== side) return `${set.name} is a ${set.side} set, and this scenario is ${side} (MC56 p. 4)`;
	return null;
}
var sideOf = (scenarioId) => wave10ScenarioRecord(scenarioId).side;
/**
* A competitive Civil War game's `GameSetupConfig`: team one (registration) faces the scenario team two built around
* its leader, and the other way round. Throws for a choice the rules forbid: teams on the same side, a team of 0 or 3
* players, teams of different sizes, a modular choice a scenario refuses.
*/
function civilWarCompetitive(options) {
	const [registration, resistance] = options.teams;
	if (sideOf(registration.leaderScenarioId) !== "registration") throw new Error(`the first team's leader ${registration.leaderScenarioId} is not a registration leader`);
	if (sideOf(resistance.leaderScenarioId) !== "resistance") throw new Error(`the second team's leader ${resistance.leaderScenarioId} is not a resistance leader`);
	for (const team of options.teams) {
		const side = sideOf(team.leaderScenarioId);
		for (const setId of [...team.scenario?.modularSetIds ?? [], ...team.scenario?.extraModularSetIds ?? []]) {
			const problem = competitiveModularSetProblem(side, setId);
			if (problem) throw new Error(problem);
		}
	}
	for (const team of options.teams) if (team.players.length < 1 || team.players.length > 2) throw new Error(`a competitive team has 1 or 2 players, not ${team.players.length} (MC56 p. 14)`);
	if (registration.players.length !== resistance.players.length) throw new Error(`the teams have ${registration.players.length} and ${resistance.players.length} players; competitive mode is 1v1 or 2v2 (MC56 p. 14)`);
	/** The scenario `builder` built around its leader, for `facing`'s players. */
	const built = (builder, facing) => wave10CompetitiveScenario(builder.leaderScenarioId, {
		seed: options.seed,
		players: facing.players,
		...options.difficulty ? { difficulty: options.difficulty } : {},
		...builder.scenario
	});
	const facedByRegistration = built(resistance, registration);
	const facedByResistance = built(registration, resistance);
	for (const config of [facedByRegistration, facedByResistance]) if (config.scenarioDecks?.length) throw new Error("a competitive scenario with a separate deck is not supported");
	for (const [facing, own] of [[facedByRegistration, facedByResistance], [facedByResistance, facedByRegistration]]) {
		const leaderName = own.cards.find((card) => card.id === own.villainCardId)?.name;
		for (const player of facing.players) {
			const identity = facing.cards.find((card) => card.id === player.identityCardId);
			if (!identity || identity.type !== "hero_identity" || leaderName === void 0) continue;
			if ([
				identity.name,
				identity.hero.faceName,
				identity.alterEgo.faceName
			].includes(leaderName)) throw new Error(`${identity.name} shares a title with its own team's leader ${leaderName}: a team cannot field it (MC56 pp. 14, 16)`);
		}
	}
	const faces = (config) => ({
		villain: {
			villainCardId: config.villainCardId,
			...config.villainSide !== void 0 ? { side: config.villainSide } : {},
			...config.villainStartStageIndex !== void 0 ? { startStageIndex: config.villainStartStageIndex } : {},
			...config.villainLastStageIndex !== void 0 ? { lastStageIndex: config.villainLastStageIndex } : {},
			encounterDeck: config.encounterDeck
		},
		mainSchemeCardId: config.mainSchemeCardId,
		...config.mainSchemeStageIndexes ? { mainSchemeStageIndexes: config.mainSchemeStageIndexes } : {}
	});
	const team = (side, own, faced) => ({
		side,
		playerCount: own.players.length,
		faces: faces(faced),
		leaderPlayerCardIds: leaderPlayerCardIds(own.leaderScenarioId),
		...own.firstPlayerIndex !== void 0 ? { firstPlayerIndex: own.firstPlayerIndex } : {}
	});
	const otherScheme = facedByResistance.cards.find((card) => card.id === facedByResistance.mainSchemeCardId);
	const cards = facedByRegistration.cards.map((card) => otherScheme && card.id === otherScheme.id ? otherScheme : card);
	return {
		seed: options.seed,
		cards,
		villainCardId: facedByRegistration.villainCardId,
		mainSchemeCardId: facedByRegistration.mainSchemeCardId,
		encounterDeck: [],
		players: [...facedByRegistration.players, ...facedByResistance.players],
		includeIdentitySets: true,
		requireIdentitySets: true,
		requireLegalDecks: true,
		...facedByRegistration.difficulty ? { difficulty: facedByRegistration.difficulty } : {},
		gameMode: "competitive",
		competitive: { teams: [team("registration", registration, facedByRegistration), team("resistance", resistance, facedByResistance)] }
	};
}
// ../cards/src/wave10/index.ts
/**
* Wave 10's products as built-in packs (`../builtin-packs/define.ts`), in the order their modules merge
* (`WAVE10_MODULES` lists each product's modules together, in this order). Wave 10 has no reprint layer, so each
* pack's abilities are its own scripts.
*/
var WAVE10_BUILTIN_PACKS = [
	CW_BUILTIN_PACK,
	SYNTHEZOID_BUILTIN_PACK,
	WONDER_MAN_BUILTIN_PACK,
	HERCULES_BUILTIN_PACK
];
/** Every scripted ability in the wave 10 pool: every earlier wave's script, then each wave 10 pack's scripts. */
var WAVE10_ABILITIES = mergeRegistries(WAVE9_ABILITIES, ...WAVE10_BUILTIN_PACKS.map((pack) => pack.abilities));
// ../cards/src/wave11/shadowland/shadow-labyrinth.ts
/** The scenario's trap deck (`traitEncounterDeck("trap", ...)` in the scenario setup; MC65 pp. 12-13). */
var TRAP_DECK = "trap";
var CORRIDORS = query("villain", { name: "Shifting Corridors" });
/** "If Shifting Corridors is in play". */
var corridorsInPlay = exists(CORRIDORS);
/** "Shuffle the top N cards of the encounter deck into the trap deck." */
var shuffleEncounterIntoTraps = (n) => moveCards(encounterCards(["deck"], void 0, n), toScenarioDeck(TRAP_DECK, "shuffle"));
/** "Shuffle the trap discard pile into the trap deck." */
var shuffleTrapDiscardIntoTraps = () => moveCards(scenarioDeck(TRAP_DECK, { zones: ["discard"] }), toScenarioDeck(TRAP_DECK, "shuffle"));
/** The card Whisper in the Dark is attached to. */
var ATTACHED = { hostOfSelf: true };
var ELITE = trait("ELITE");
/** "(Limit once per round per player.)": counted for the player the thwart belongs to, not whoever resolves it. */
var oncePerRoundPerEventPlayer = {
	count: 1,
	period: "round",
	per: "eventPlayer"
};
/**
* Shadow Labyrinth (Shadowland, MC65; docs/phase7-shadowland.md section 6 rules briefs M3 to M6). The trap deck is
* declared by the scenario (`traitEncounterDeck`); these cards only reveal from it and shuffle into it.
*
* **Into the Labyrinth (65038a, one pool card: stage 1 = printed 65038, stage 2 Chamber of Vile Secrets = printed
* 65039)**: 1A's Setup builds the trap deck (the choice of the Dark Protégé villain and its linked cards is the
* scenario setup's, `GameSetupConfig.villainChoice`). 1B places the passage counters and turns damage to Shifting
* Corridors into threat removed from the scheme; the last threat removed advances the scheme (the card's gloss
* "the players win by advancing" is flavor: the game continues at 2A and 2B against the chosen villain). 2A sets Shifting Corridors aside and reveals the chosen villain
* ("side B instead in expert mode" is a flip of the freshly added villain, which reveals the face it turns to). 2B is
* the lose-by-completion stage (`completionLoses` is data).
*
* **Shifting Corridors (65037)**: infinite hit points and Stalwart are data (M4). The Forced Interrupt replaces each
* activation ("instead", RRG 1.8 "Replacement Effect"): remove a passage counter and the player the activation was
* against reveals the top of the trap deck. The players lose when none remain (M5, a state check).
*
* **Lord Deathstrike (65041)**, **Dead End (65042)**: "If Shifting Corridors is in play" is a villain by that name.
* Dead End's Assault is data (M6).
*
* **Hall of Hidden Doors (65043)**: "discard cards from the encounter deck until a minion or side scheme is discarded,
* then reveal it" is `discardEncounterUntil` then `revealCard`.
*
* **No Time to Think! (65044)**: the villain activates against the revealer. Its boost adds two icons to its own count
* and, for an attack, overkill.
*
* **Sudden Shift (65045)**: shuffles the trap discard pile and encounter cards into the trap deck.
*
* **Whisper in the Dark (65040)**: with Shifting Corridors in play, the set-aside chosen villain enters play engaged
* with the revealer, side A faceup, with Whisper attached (`putIntoPlayAsHost`). The constant makes it an Elite minion
* (`treatAttachedVillainAsMinion`): never "the villain", side A's ATK and SCH, 6 printed hit points (flat: the card
* prints no per player icon), and its own text box kept, since the card blanks nothing (RRG 1.8 "Card Types", p. 12: a
* card whose type changes "functions as would any card of the new card type"), so side A's star ability still answers
* its attacks. It gains Guard, Villainous and the When Defeated "Set this minion aside", in which `self` is the villain
* card: back to the encounter set-aside area, and Whisper, discarded with its host, goes to the trap discard pile (M3).
* Whisper leaving while the minion stays (a player card discards it) leaves a villain card in play: it is one of the
* game's villains there, beside Shifting Corridors (rules expert, 2026-10-22: a status change, ruling Dec 17, 2025
* (1) #3; owner question 4, docs/phase7-shadowland.md §5.1, default built), and defeated as that villain it is out of
* the game with no win (RRG 1.8 p. 15, p. 17; Grim Rule p. 4; owner question 8, same table, default built). The minion discarded is removed from the game: a Dark Protégé villain is
* one double-sided card (RRG v1.8 "Double-Sided Card", p. 17). With no set-aside chosen villain to put
* into play, Whisper has nothing to attach to and is discarded (RRG 1.8 "Attach To", p. 8). Otherwise Whisper is set
* aside and the villain schemes.
*
* Cards (8):
* - 65037 Shifting Corridors (villain)
* - 65038a Into the Labyrinth / Chamber of Vile Secrets (main_scheme)
* - 65040 Whisper in the Dark (attachment)
* - 65041 Lord Deathstrike (minion)
* - 65042 Dead End (side_scheme)
* - 65043 Hall of Hidden Doors (side_scheme)
* - 65044 No Time to Think! (treachery)
* - 65045 Sudden Shift (treachery)
*/
var SHADOWLAND_SHADOW_LABYRINTH = defineAbilities({
	"65038a.setup": setup(buildScenarioDeck(TRAP_DECK)),
	"65038b.when-revealed": whenRevealed(ifThen(inMode("expert"), addCounters("passage", perHero(7), theVillain), addCounters("passage", perHero(10), theVillain))),
	"65038b.into-the-labyrinth-forced-interrupt": forcedInterrupt(on.damage(CORRIDORS), instead(removeThreat(eventAmount, self))),
	"65038b.into-the-labyrinth-forced-interrupt-2": forcedResponse(on.lastThreatRemoved("self"), advanceMainScheme()),
	"65039a.when-revealed": whenRevealed(setVillainAside(find(CORRIDORS)), ...discardStatusesTokensAndAttachments(chosenVillain), ifThen(inMode("expert"), [addVillain(chosenVillain, { inPlay: "reveal" }), flipCard(chosenVillain, { resolveToughness: true })], addVillain(chosenVillain, {
		reveal: true,
		inPlay: "reveal"
	}))),
	"65039a.chamber-of-vile-secrets-constant": constant(),
	"65039a.chamber-of-vile-secrets-constant-2": constant(),
	"65039a.chamber-of-vile-secrets-constant-3": constant(),
	"65039b.when-revealed": whenRevealed(ifThen(inMode("expert"), forEachPlayer(eachPlayer, enemyActivates(theVillain, { against: thatPlayer })))),
	"65039b.chamber-of-vile-secrets-forced-response": forcedResponse({
		...on.thwarts({ categories: ["identity", "ally"] }),
		selfIs: "target"
	}, { limit: oncePerRoundPerEventPlayer }, revealTopOfScenarioDeck(TRAP_DECK, eventPlayer)),
	"65037.shifting-corridors-forced-interrupt": forcedInterrupt(on.enemyActivating("self"), instead(removeCountersFrom(self, "passage", 1), revealTopOfScenarioDeck(TRAP_DECK, eventPlayer))),
	"65037.shifting-corridors-constant": stateCheck(valueAtMost(countersOn(self, "passage"), 0), endGame("loss")),
	"65041.when-revealed": whenRevealed(ifThen(corridorsInPlay, shuffleEncounterIntoTraps(2), revealTopOfScenarioDeck(TRAP_DECK, you))),
	"65041.boost": boost(putIntoPlay(self, you)),
	"65042.when-revealed": whenRevealed(ifThen(corridorsInPlay, removeCountersFrom(theVillain, "passage", 1), placeThreat(perHero(1), self))),
	"65043.when-defeated": whenDefeated(removeThreat(5, theMainScheme), discardEncounterUntil(query(["minion", "sideScheme"]), "found"), revealCard(chosen("found"), you)),
	"65043.boost": boost(placeThreat(3, theMainScheme)),
	"65044.when-revealed": whenRevealed(enemyActivates(theVillain, { against: you })),
	"65044.boost": boost(ifThen(activationIs("attack"), [adjustBoostCount(2), modifyAttack({ overkill: true })])),
	"65045.when-revealed": whenRevealed(shuffleTrapDiscardIntoTraps(), shuffleEncounterIntoTraps(3), revealTopOfScenarioDeck(TRAP_DECK, you)),
	"65045.boost": boost(shuffleTrapDiscardIntoTraps(), shuffleEncounterIntoTraps(2)),
	"65040.whisper-in-the-dark-constant": constant(treatAttachedVillainAsMinion([ELITE], { printedHp: 6 }), gainsKeyword({ name: "guard" }, ATTACHED), gainsKeyword({ name: "villainous" }, ATTACHED), gainsAbility("65040.when-defeated", { to: ATTACHED })),
	"65040.when-defeated": whenDefeated(moveCards(cards(self), "encounterSetAside")),
	"65040.when-revealed": whenRevealed(ifThen(corridorsInPlay, putIntoPlayAsHost(chosenVillain, { villainSide: "A" }), [moveCards(cards(self), "encounterSetAside"), enemyScheme(theVillain)]))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. */
var SHADOWLAND_SHADOW_LABYRINTH_SKIPPED = {};
// ../cards/src/wave11/shadowland/deadly-contraptions.ts
/** "A character you control" a tough status card can be given to. */
var TOUGH_TARGET = query("character", {
	controller: "you",
	...canTakeStatus("tough")
});
/** A TRAP! card (MC65 p. 12), any card type. */
var TRAP = { trait: trait("TRAP!") };
/** The tags of a TRAP! card's three options: other cards name them ("the 'Avoid' effect on a Trap! card"). */
var AVOID = "avoid";
var DISARM = "disarm";
var TRIP = "trip";
var YOUR_CHARACTER = query("character", { controller: "you" });
var handHas = (filter, n = 1) => valueAtLeast(handCountOf(you, filter), n);
var THWART_EVENT = query("event", { trait: trait("THWART") });
var DEFENSE_EVENT = query("event", { trait: trait("DEFENSE") });
var ALLY = query("ally");
var UPGRADE = query("upgrade");
var OWN_ALLY = query("ally", {
	controller: "you",
	withoutKeyword: "permanent"
});
var OWN_UPGRADE = query("upgrade", {
	controller: "you",
	withoutKeyword: "permanent"
});
var OWN_SUPPORT = query("support", {
	controller: "you",
	withoutKeyword: "permanent"
});
var ATTACK_EVENT = query("event", { trait: trait("ATTACK") });
var IDENTITY_SPECIFIC = { classification: "identitySpecific" };
/**
* Deadly Contraptions (Shadowland, MC65 pp. 12-13; docs/phase7-shadowland.md section 6 M3). The TRAP! cards are
* revealed from the trap deck (see the Shadow Labyrinth module); a TRAP! card's discard routing is the engine's.
*
* Every TRAP! card's When Revealed is a choice of Avoid, Disarm or Trip, each option tagged `avoid` / `disarm` /
* `trip` (engine `EffectSpec chooseOne` option `tag`), which is how the cards that name "the 'Avoid' effect on a Trap!
* card" find it, without reading the display label:
* **Nervous Jitters (65046)**, **Hall of Punishment (65048)**, **Path of a Thousand Cuts (65049)**: "Forced
*   Interrupt: When you choose the ... effect on a Trap! card" is `on.optionChosen(tags, { source: TRAP })`, which
*   resolves after the choice and before the chosen option (RRG 1.8 "Interrupt", p. 25).
* **Iron Monk (65047)**: "you cannot choose the 'Avoid' effect" is a `cannotChooseOption` rule for the player it is
*   engaged with. The other options are then chosen among as RRG 1.8 "Choose (Option)" (p. 12) has it: one left
*   resolves without asking.
*
* Disarm's second part is a "then" (RRG 1.8 "'Then'", p. 44). A spend option on an encounter card is offered even when
* unpayable (owner decision 2026-10-20, see `executeChooseOne`); its "then" part runs only if the spend was made. A
* "discard a card you control" Disarm is offered only while you control such a card: its explicit `when: exists(...)`
* gate bars it, since the engine treats the "then" part as independent and would not. "Discard cards until a minion /
* side scheme is discarded, then reveal it" reveals the match for the revealing player.
*
* Cards (11):
* - 65046 Nervous Jitters (attachment)
* - 65047 Iron Monk (minion)
* - 65048 Hall of Punishment (side scheme)
* - 65049 Path of a Thousand Cuts (side scheme)
* - 65050 Blinding Powder (TRAP! treachery)
* - 65051 Caltrops (TRAP! treachery)
* - 65052 Flame Spout (TRAP! treachery)
* - 65053 Oil Slick (TRAP! treachery)
* - 65054 Poison Darts (TRAP! treachery)
* - 65055 Pressure Plate (TRAP! treachery)
* - 65056 Tripwire (TRAP! treachery)
*/
var SHADOWLAND_DEADLY_CONTRAPTIONS = defineAbilities({
	"65046.nervous-jitters-forced-interrupt": forcedInterrupt(on.optionChosen([AVOID, DISARM], { source: TRAP }), chooseEncounterCardType("named"), discardEncounterCards(1, { bind: "jitters" }), ifThen(refMatches(chosen("jitters"), notOfChosenCardType("named"), { anywhere: true }), [dealIndirectDamage(you, 4), discard(self)])),
	"65047.iron-monk-constant": constant(cannotChooseOption(engagedPlayerOf(self), [AVOID], { sources: TRAP })),
	"65048.hall-of-punishment-forced-interrupt": forcedInterrupt(on.optionChosen([TRIP], { source: TRAP }), moveCards(topOfDeck(3), "discard")),
	"65049.path-of-a-thousand-cuts-forced-interrupt": forcedInterrupt(on.optionChosen([AVOID, TRIP], { source: TRAP }), dealIndirectDamage(you, 2)),
	"65048.boost": boost(placeThreat(countOf(YOUR_CHARACTER), theMainScheme)),
	"65049.boost": boost(dealDamage(1, each(YOUR_CHARACTER))),
	"65050.when-revealed": whenRevealed(chooseOne(option("Avoid: discard a Thwart event from your hand", {
		tag: AVOID,
		when: handHas(THWART_EVENT)
	}, discardFromHand(1, you, { filter: THWART_EVENT })), option("Disarm: discard 2 cards at random from your hand, then give a character you control a tough status card", {
		tag: DISARM,
		when: handHas({})
	}, setVar("handBefore", handCountOf(you)), discardAtRandom(2), ifThen(valueAtLeast(varOf("handBefore"), 2), [chooseTarget("armed", TOUGH_TARGET, { chooser: firstPlayer }), giveTough(chosen("armed"))])), option("Trip: deal 2 damage to your identity and confuse it", { tag: TRIP }, dealDamage(2, yourIdentity), confuse(yourIdentity)))),
	"65051.when-revealed": whenRevealed(chooseOne(option("Avoid: discard a Defense event from your hand", {
		tag: AVOID,
		when: handHas(DEFENSE_EVENT)
	}, discardFromHand(1, you, { filter: DEFENSE_EVENT })), option("Disarm: discard 1 identity-specific card from your hand, then deal 2 damage to an enemy", {
		tag: DISARM,
		when: handHas(IDENTITY_SPECIFIC)
	}, discardFromHand(1, you, { filter: IDENTITY_SPECIFIC }), chooseTarget("foe", query("enemy"), { chooser: firstPlayer }), dealDamage(2, chosen("foe"))), option("Trip: deal 2 damage to your identity and stun it", { tag: TRIP }, dealDamage(2, yourIdentity), stun(yourIdentity)))),
	"65052.when-revealed": whenRevealed(chooseOne(option("Avoid: discard an ally from your hand", {
		tag: AVOID,
		when: handHas(ALLY)
	}, discardFromHand(1, you, { filter: ALLY })), option("Disarm: discard an ally you control, then draw 2 cards", {
		tag: DISARM,
		when: exists(OWN_ALLY)
	}, chooseTarget("ally", OWN_ALLY, { chooser: firstPlayer }), discard(chosen("ally")), draw(2)), option("Trip: deal 3 damage to your identity, discard the top 3 cards of your deck", { tag: TRIP }, dealDamage(3, yourIdentity), moveCards(topOfDeck(3), "discard")))),
	"65053.when-revealed": whenRevealed(chooseOne(option("Avoid: discard an upgrade from your hand", {
		tag: AVOID,
		when: handHas(UPGRADE)
	}, discardFromHand(1, you, { filter: UPGRADE })), option("Disarm: discard an upgrade you control, then remove 4 threat from the main scheme", {
		tag: DISARM,
		when: exists(OWN_UPGRADE)
	}, chooseTarget("upgrade", OWN_UPGRADE, { chooser: firstPlayer }), discard(chosen("upgrade")), removeThreat(4, theMainScheme)), option("Trip: discard 1 card from your hand, discard the top 8 cards of your deck", { tag: TRIP }, discardFromHand(1), moveCards(topOfDeck(8), "discard")))),
	"65054.when-revealed": whenRevealed(chooseOne(option("Avoid: spend [energy][energy] resources", { tag: AVOID }, spendResources({ energy: 2 }, "avoid")), option("Disarm: spend [mental][mental][physical] resources, then deal 3 damage to the villain", { tag: DISARM }, spendResources({
		mental: 2,
		physical: 1
	}, "disarm"), ifThen(made("disarm"), [dealDamage(3, theVillain)])), option("Trip: deal 3 damage to your identity and exhaust it", { tag: TRIP }, dealDamage(3, yourIdentity), exhaust(yourIdentity)))),
	"65055.when-revealed": whenRevealed(chooseOne(option("Avoid: spend [mental][mental] resources", { tag: AVOID }, spendResources({ mental: 2 }, "avoid")), option("Disarm: spend [energy][physical][physical] resources, then search the top 4 cards of your deck for a card and add it to your hand", { tag: DISARM }, spendResources({
		energy: 1,
		physical: 2
	}, "disarm"), ifThen(made("disarm"), [
		chooseCards("found", zone("deck", you, { top: 4 }), {
			min: 1,
			max: 1
		}),
		moveCards(cards(chosen("found")), "hand"),
		shuffleDeck()
	])), option("Trip: discard cards from the top of the encounter deck until a minion is discarded, then reveal it", { tag: TRIP }, discardEncounterUntil(query("minion"), "minion"), revealCard(chosen("minion"))))),
	"65056.when-revealed": whenRevealed(chooseOne(option("Avoid: discard an Attack event from your hand", {
		tag: AVOID,
		when: handHas(ATTACK_EVENT)
	}, discardFromHand(1, you, { filter: ATTACK_EVENT })), option("Disarm: discard a support you control, then remove 3 threat from a scheme", {
		tag: DISARM,
		when: exists(OWN_SUPPORT)
	}, chooseTarget("support", OWN_SUPPORT, { chooser: firstPlayer }), discard(chosen("support")), chooseTarget("scheme", query("scheme"), { chooser: firstPlayer }), removeThreat(3, chosen("scheme"))), option("Trip: discard cards from the top of the encounter deck until a side scheme is discarded, then reveal it", { tag: TRIP }, discardEncounterUntil(query("sideScheme"), "scheme"), revealCard(chosen("scheme")))))
});
/** Refs of this module's cards deliberately left unscripted, each with its written reason. */
var SHADOWLAND_DEADLY_CONTRAPTIONS_SKIPPED = {};
export { WAVE10_ABILITIES as a, WAVE9_ABILITIES as c, evidenceSetupOf as d, WAVE8_ABILITIES as f, SYNTHEZOID_STARTER_DECKS as g, HERCULES_SCENARIOS as h, SHADOWLAND_SHADOW_LABYRINTH_SKIPPED as i, WAVE9_BUILTIN_PACKS as l, WONDER_MAN_SCENARIOS as m, SHADOWLAND_DEADLY_CONTRAPTIONS_SKIPPED as n, WAVE10_BUILTIN_PACKS as o, WAVE8_BUILTIN_PACKS as p, SHADOWLAND_SHADOW_LABYRINTH as r, civilWarCompetitive as s, SHADOWLAND_DEADLY_CONTRAPTIONS as t, EVIDENCE_SETUPS as u };
