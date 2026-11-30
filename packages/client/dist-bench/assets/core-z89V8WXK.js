import { Js as CORE_ENCOUNTER_SETS, Ks as CORE_STARTER_DECKS, Rc as cardId, Xs as CORE_PACK, Zs as CORE_CARDS, qs as CORE_SCENARIOS } from "./src-CjKF1qqL.js";
import { $d as handSizeOf, $o as ifThen, Ac as resolveSpecials, Ap as self, Br as setup, Ci as whenRevealedAlterEgo, Cp as resourceTypesOf, D as action, Da as chooseCards, Dn as heroResource, Do as exhaust, Dp as scaled, Ef as made, En as heroInterrupt, Es as option, Fa as choosePlayerWithEngaged, Ff as not, Fi as addAccelerationToken, Fo as forEachPlayer, Gi as anEnemy, Gl as FRIENDLY_CHARACTER, Hd as exists, Hl as zone, Hr as spend, Hs as preventThreat, Ia as chooseTarget, Id as eventSource, Ii as addCounters, Il as tuckCards, In as interrupt, Io as forEachPlayerInChosenOrder, It as discardThis, Ja as dealEncounterCard, Jc as searchAndReveal, Jr as spendX, Ki as andThen, Ko as giveTough, Lc as revealCard, Ll as tuckedUnder, Lp as statOf, Lr as rule, Ma as chooseOneBy, Md as eventDealt, Mf as named, Ml as thwartAScheme, Mr as resource, Ms as placeThreat, N as after, Na as chooseOptions, Ni as aScheme, Nr as response, Nt as discardFromHandCost, Od as engagedPlayerOf, Ol as takeDamage, Oo as extraBoostCardsForVillain, P as alterEgoAction, Pa as choosePlayer, Pl as topOfDeck, Qi as atEndOfAttack, Ql as YOUR_IDENTITY, Qu as chosenPlayer, Ra as confuse, Rc as revealEncounterCard, Rd as eventTarget, Si as whenRevealed, Sm as you, Sp as remainingHpOf, St as coveredByEngineRule, T as mergeRegistries, Tm as yourIdentity, Tn as heroAction, Tr as removeCounter, Us as putIntoPlay, Vo as gainTraitUntil, Vr as special, Vs as preventDamage, Wa as damageAnEnemy, Wd as finalStep, Wf as otherPlayers, Wi as anAttackableEnemy, Wp as thatPlayer, Wt as doublesResourcesWhilePayingFor, Wu as canTakeStatus, Xi as assignDamage, Xl as TRAIT, Xn as oncePerRound, Xs as ready, Xu as chosen, Y as boost, Yo as heal, Yp as theVillain, Yu as choiceFoundNothing, Zc as selectCards, Zf as paidWith, Zl as YOUR_HERO, Zp as threatOn, _o as encounterCards, aa as attackAnEnemy, ad as damagedAtLeast, bd as eachPlayer, bl as stun, bp as refMatches, cf as host, cl as shuffleEncounterDeck, dc as removeThreatFromAScheme, dm as valueAtLeast, dn as gainsKeyword, ea as atEndOfRound, ec as reduceNextCardCost, en as exhaustThis, fo as draw, gm as varOf, gs as modifyStatOf, ha as cancelWhenRevealed, hs as modifyStat, ht as constant, ia as attack, id as damageOn, ir as payPrintedCostOf, is as instead, ja as chooseOne, jl as thwart, kd as eventAmount, ks as placeDamage, lm as undefendedAttack, lu as anyOf, ma as cancelRevealedCard, mm as varAtLeast, mn as gainsTrait, mo as droneFromDeck, nd as countOf, no as discard, on as forcedInterrupt, ou as allOf, pa as cancelIt, po as drawUpTo, qa as dealDamage, qd as firstPlayer, qp as theMainScheme, rf as hasStatus, ri as takeDamageCost, ro as discardAtRandom, rr as partOf, sa as bindTargets, sl as shuffleDeck, sn as forcedResponse, so as discardEncounterUntil, tl as setAside, tn as exhaustYourHero, tp as perHero, uf as ifElse, us as modifyAttack, va as cards, vd as duringVillainPhaseStepOne, vf as inPlay, vl as spendResources, vn as gets, vp as query, w as defineAbilities, wf as isHero, wi as whenRevealedHero, wm as youHaveTrait, wn as healYourIdentityCost, wo as enemyScheme, wt as damageThisCardCost, xa as changeForm, xf as isAlterEgo, xi as whenDefeated, xl as surge, xo as enemyAttack, xs as moveCards, yd as each, yi as when, za as countBoostIcons } from "./setup-B2CYFpGG.js";
// ../cards/src/core/obligations.ts
/**
* The Core obligations share one shape (current Core text):
*   "Give to the [alter-ego] player. You may flip to alter-ego form. Choose:
*    • Exhaust [alter-ego] → remove [this] from the game.
*    • [alternative]. Discard this obligation."
* The engine gives the obligation to its hero's player, who resolves it as
* "you" (RRG "Obligation"). The flip is a card effect, so it doesn't use the
* player's once-per-round form change (RRG "Form, Change Form").
*/
/**
* "You may flip to alter-ego form." Only offered in hero form. Exported (additive, no behavior change) so a pack
* whose obligation's own options don't match the shared `obligation()` shape — Struggle for Control (`vnm` 20023):
* "Exhaust Flash Thompson **and take 2 damage** → discard this obligation", not the shared "→ remove this
* obligation from the game" — can still reuse the flip choice instead of re-deriving it.
*/
var mayFlipToAlterEgo = chooseOne(option("Flip to alter-ego form", { when: isHero() }, changeForm(you, "alterEgo")), option("Stay in hero form", { when: isHero() }));
/**
* "Exhaust [alter-ego] → remove [this] from the game." The exhaust is a cost:
* it's only choosable while your identity is a ready alter-ego (RRG "Cost").
*/
var exhaustAlterEgoToRemove = (alterEgo) => option(`Exhaust ${alterEgo} → remove this obligation from the game`, { when: exists(query("alterEgo", {
	controller: "you",
	exhausted: false
})) }, exhaust(yourIdentity), moveCards(cards(self), "removedFromGame"));
/** "Discard this obligation." (to the encounter discard pile) */
var discardThisObligation = moveCards(cards(self), "discard");
var obligation = (alterEgo, alternative) => whenRevealed(mayFlipToAlterEgo, chooseOne(exhaustAlterEgoToRemove(alterEgo), option(alternative.label, ...alternative.effects, discardThisObligation)));
// ../cards/src/ability-refs.ts
function abilityRefIds(card) {
	switch (card.type) {
		case "hero_identity": return [
			...card.hero.abilities,
			...card.alterEgo.abilities,
			...(card.additionalHeroForms ?? []).flatMap((face) => face.abilities)
		].map((ref) => ref.id);
		case "villain": return card.sides.flatMap((side) => side.stages.flatMap((stage) => stage.abilities.map((ref) => ref.id)));
		case "main_scheme": return card.stages.flatMap((stage) => [...stage.aSide.abilities, ...stage.abilities].map((ref) => ref.id));
		default: {
			const own = "abilities" in card ? card.abilities.map((ref) => ref.id) : [];
			const flip = "flipSide" in card && card.flipSide ? card.flipSide.abilities.map((ref) => ref.id) : [];
			return [...own, ...flip];
		}
	}
}
// ../cards/src/builtin-packs/define.ts
/**
* Defines a built-in pack and checks that it holds together: the cards, precons, scenarios and encounter sets are the
* product's own, and every ability scripts one of its cards. Like `defineAbilities`, it throws on a problem in dev and
* tests and skips the walk in a production build.
*/
function defineBuiltinPack(pack) {
	return pack;
}
/**
* The entries of `registry` (a wave's reprint aliases) that script one of `cards`: the share of a wave-level alias
* layer that belongs to one product's built-in pack. Each alias belongs to exactly one product, the one holding its
* card.
*/
function abilitiesForCards(registry, cards) {
	const refs = new Set(cards.flatMap(abilityRefIds));
	return Object.fromEntries(Object.entries(registry).filter(([id]) => refs.has(id)));
}
/** A pack's own scripts: its abilities less the wave's reprint `aliases`, which merge as one layer before them. */
function ownScriptsOf(pack, aliases) {
	return Object.fromEntries(Object.entries(pack.abilities).filter(([id]) => !Object.hasOwn(aliases, id)));
}
// ../cards/src/core/aspects/aggression.ts
var hulkMilled = (type) => anyOf(varAtLeast(`hulk.${type}`), varAtLeast("hulk.wild"));
/** The Aggression aspect (01050–01057). */
var AGGRESSION = defineAbilities({
	"01050.hulk-forced-response": forcedResponse(after.attacks("self"), moveCards(topOfDeck(1), "discard", "hulk"), chooseOptions(3, [
		option("Physical: deal 2 damage to an enemy", { when: hulkMilled("physical") }, [damageAnEnemy(2)]),
		option("Energy: deal 1 damage to each character", { when: hulkMilled("energy") }, [dealDamage(1, each(query("character")))]),
		option("Mental: discard Hulk", { when: hulkMilled("mental") }, [ifThen(exists({ self: true }), discard(self))])
	])),
	"01050.hulk-constant": partOf("01050.hulk-forced-response"),
	"01050.hulk-constant-2": partOf("01050.hulk-forced-response"),
	"01050.hulk-constant-3": partOf("01050.hulk-forced-response"),
	"01050.hulk-constant-4": partOf("01050.hulk-forced-response"),
	"01051.tigra-response": response(after.attacks("self", {
		target: query("minion"),
		defeats: true
	}), heal(1, self)),
	"01052.chase-them-down-response": response(after.attacks(YOUR_HERO, { defeats: true }), { label: "thwart" }, thwartAScheme(2)),
	"01053.relentless-assault-action": heroAction({ label: "attack" }, anAttackableEnemy("minion", "minion"), ifThen(paidWith("physical"), attack(5, chosen("minion"), { overkill: true }), attack(5, chosen("minion")))),
	"01054.uppercut-action": heroAction({ label: "attack" }, attackAnEnemy(5)),
	"01055.the-power-of-aggression-constant": constant(doublesResourcesWhilePayingFor({ aspect: "aggression" })),
	"01056.tac-team-action": action({ cost: [exhaustThis, removeCounter("attack")] }, damageAnEnemy(2)),
	"01057.combat-training-constant": constant(gets("atk", 1, YOUR_HERO))
});
// ../cards/src/core/aspects/basic.ts
/** Basic cards (01083–01093; the resources 01088–01090 have no abilities). */
var BASIC = defineAbilities({
	"01083.mockingbird-response": response(after.entersPlay("self"), anEnemy(), stun(chosen("enemy"))),
	"01084.nick-fury-forced-response": forcedResponse(after.entersPlay("self"), chooseOne(option("Remove 2 threat from a scheme", { when: exists(query("scheme", { hasThreat: true })) }, removeThreatFromAScheme(2)), option("Draw 3 cards", draw(3)), option("Deal 4 damage to an enemy", damageAnEnemy(4))), atEndOfRound(ifThen(exists({ self: true }), discard(self)))),
	"01085.emergency-interrupt": interrupt(when.enemySchemes(query("villain")), { label: "thwart" }, modifyAttack({ threatBonus: -1 })),
	"01086.first-aid-action": action(chooseTarget("character", query("character")), heal(2, chosen("character"))),
	"01087.haymaker-action": heroAction({ label: "attack" }, attackAnEnemy(3)),
	"01091.avengers-mansion-action": action({ cost: exhaustThis }, choosePlayer(), draw(1, chosenPlayer())),
	"01092.helicarrier-action": action({ cost: exhaustThis }, choosePlayer(), reduceNextCardCost(chosenPlayer(), 1, "phase")),
	"01093.tenacity-action": heroAction({ cost: [spend({ physical: 1 }), discardThis] }, ready(yourIdentity))
});
// ../cards/src/core/aspects/justice.ts
/** The Justice aspect (01058–01065). */
var JUSTICE = defineAbilities({
	"01058.daredevil-response": response(after.thwarts("self"), damageAnEnemy(1)),
	"01059.jessica-jones-constant": constant(gets("thw", countOf(query("sideScheme")), { self: true })),
	"01060.for-justice-action": heroAction({ label: "thwart" }, thwartAScheme(ifElse(paidWith("mental"), 4, 3))),
	"01061.great-responsibility-interrupt": heroInterrupt(when.threatPlaced(), instead(takeDamage(eventAmount))),
	"01062.the-power-of-justice-constant": constant(doublesResourcesWhilePayingFor({ aspect: "justice" })),
	"01063.interrogation-room-response": response(after.defeated(query("minion"), { byYou: true }), { cost: exhaustThis }, removeThreatFromAScheme(1)),
	"01064.surveillance-team-action": action({ cost: [exhaustThis, removeCounter("snoop")] }, removeThreatFromAScheme(1)),
	"01065.heroic-intuition-constant": constant(gets("thw", 1, YOUR_HERO))
});
// ../cards/src/core/aspects/leadership.ts
var THAT_PLAYERS_CHARACTERS = query("character", { controlledBy: chosenPlayer() });
/** The Leadership aspect (01066–01074). */
var LEADERSHIP = defineAbilities({
	"01066.hawkeye-constant": forcedResponse(after.entersPlay("self"), addCounters("arrow", 4)),
	"01066.hawkeye-response": response(after.entersPlay(query("minion")), {
		cost: removeCounter("arrow"),
		while: refMatches(eventTarget, query("minion"))
	}, dealDamage(2, eventTarget)),
	"01067.maria-hill-response": response(after.entersPlay("self"), draw(1, eachPlayer)),
	"01068.vision-action": action({
		cost: spend({ energy: 1 }),
		limit: oncePerRound
	}, chooseOne(option("+2 THW until the end of the phase", modifyStat("thw", 2, self, "endOfPhase")), option("+2 ATK until the end of the phase", modifyStat("atk", 2, self, "endOfPhase")))),
	"01069.get-ready-action": action(chooseTarget("ally", query("ally")), ready(chosen("ally"))),
	"01070.lead-from-the-front-action": heroAction(choosePlayer(), modifyStatOf("thw", 1, THAT_PLAYERS_CHARACTERS, "endOfPhase"), modifyStatOf("atk", 1, THAT_PLAYERS_CHARACTERS, "endOfPhase")),
	"01071.make-the-call-action": action({ cost: payPrintedCostOf("ally", {
		zone: "discard",
		player: "any",
		query: query("ally")
	}, { entersPlay: true }) }, putIntoPlay(chosen("ally"), you)),
	"01072.the-power-of-leadership-constant": constant(doublesResourcesWhilePayingFor({ aspect: "leadership" })),
	"01073.the-triskelion-constant": constant(rule({
		kind: "allyLimit",
		amount: 1
	})),
	"01074.inspired-constant": constant(gets("thw", 1, { hostOfSelf: true }), gets("atk", 1, { hostOfSelf: true }))
});
// ../cards/src/core/aspects/protection.ts
/** The Protection aspect (01075–01082; Luke Cage's Toughness is a keyword). */
var PROTECTION = defineAbilities({
	"01075.black-widow-interrupt": interrupt(when.encounterCardRevealedFromEncounterDeck(), { cost: [exhaustThis, spend({ mental: 1 })] }, cancelRevealedCard(), andThen(revealEncounterCard(you))),
	"01077.counter-punch-response": response(after.defends(YOUR_HERO, { againstEnemy: true }), { label: "attack" }, attack(statOf(yourIdentity, "atk"), eventSource)),
	"01078.get-behind-me-interrupt": heroInterrupt(when.encounterCardRevealedFromEncounterDeck(query("treachery")), cancelWhenRevealed(), enemyAttack(theVillain, { against: you })),
	"01079.the-power-of-protection-constant": constant(doublesResourcesWhilePayingFor({ aspect: "protection" })),
	"01080.med-team-action": action({ cost: [exhaustThis, removeCounter("medical")] }, chooseTarget("character", FRIENDLY_CHARACTER), heal(2, chosen("character"))),
	"01081.armored-vest-constant": constant(gets("def", 1, YOUR_HERO)),
	"01082.indomitable-response": response(after.defends(YOUR_HERO), { cost: discardThis }, ready(yourIdentity))
});
// ../cards/src/core/heroes/black-panther.ts
var BLACK_PANTHER_UPGRADE = query("upgrade", { trait: TRAIT.BLACK_PANTHER });
var YOUR_BLACK_PANTHER_UPGRADES = query("upgrade", {
	controller: "you",
	trait: TRAIT.BLACK_PANTHER
});
/** Wakanda Forever! — Hero Action: Resolve the "Special" ability on each Black Panther upgrade you control in any order. */
var WAKANDA_FOREVER = heroAction(resolveSpecials(YOUR_BLACK_PANTHER_UPGRADES));
/** Black Panther (01040a/b; Retaliate 1 is a hero-face keyword) and his hero kit (01041–01049). */
var BLACK_PANTHER_KIT = defineAbilities({
	"01040b.foresight": setup(chooseCards("upgrade", zone("deck", you, { filter: BLACK_PANTHER_UPGRADE }), {
		min: 1,
		max: 1
	}), moveCards(cards(chosen("upgrade")), "hand"), shuffleDeck()),
	"01041.shuri-response": response(after.entersPlay("self"), chooseCards("upgrade", zone("deck", you, { filter: query("upgrade") }), {
		min: 1,
		max: 1
	}), moveCards(cards(chosen("upgrade")), "hand"), shuffleDeck()),
	"01042.ancestral-knowledge-action": alterEgoAction(chooseCards("cards", zone("discard"), {
		min: 1,
		max: 3,
		distinctNames: true
	}), moveCards(cards(chosen("cards")), "deckShuffle")),
	"01043a.wakanda-forever-action": WAKANDA_FOREVER,
	"01043b.wakanda-forever-action": WAKANDA_FOREVER,
	"01043c.wakanda-forever-action": WAKANDA_FOREVER,
	"01043d.wakanda-forever-action": WAKANDA_FOREVER,
	"01045.the-golden-city-action": alterEgoAction({ cost: exhaustThis }, draw(2)),
	"01046.energy-daggers-special": special(choosePlayerWithEngaged("player", "enemy"), dealDamage(ifElse(finalStep, 2, 1), theVillain), dealDamage(ifElse(finalStep, 2, 1), each(query("enemy", { engagedWithPlayer: chosenPlayer() })))),
	"01047.panther-claws-special": special({ label: "attack" }, attackAnEnemy(ifElse(finalStep, 4, 2))),
	"01048.tactical-genius-special": special({ label: "thwart" }, thwartAScheme(ifElse(finalStep, 2, 1))),
	"01049.vibranium-suit-special": special({ label: "attack" }, attackAnEnemy(ifElse(finalStep, 2, 1), { moveDamageFrom: yourIdentity }))
});
/** Affairs of State (01155), Black Panther's obligation. */
var BLACK_PANTHER_OBLIGATION = defineAbilities({ "01155.obligation": obligation("T'Challa", {
	label: "Choose and discard a Black Panther upgrade you control",
	effects: [ifThen(exists(YOUR_BLACK_PANTHER_UPGRADES), [chooseTarget("upgrade", YOUR_BLACK_PANTHER_UPGRADES), discard(chosen("upgrade"))])]
}) });
var RITUAL_X = scaled(varOf("ritual.boostIcons"), { plus: 1 });
/** Black Panther's nemesis set: Usurp the Throne (no text), Killmonger, Heart-Shaped Herb, Ritual Combat. */
var BLACK_PANTHER_NEMESIS = defineAbilities({
	"01157.killmonger-constant": constant(rule({
		kind: "cannotTakeDamage",
		target: { self: true },
		fromSource: BLACK_PANTHER_UPGRADE
	})),
	"01158.when-revealed": whenRevealed(giveTough(theVillain), giveTough(each(query("minion", { engagedWith: "you" })))),
	"01158.boost": boost(giveTough(theVillain)),
	"01159.when-revealed": whenRevealed(moveCards(encounterCards(["deck"], void 0, 1), "discard", "ritual"), countBoostIcons(chosen("ritual"), "ritual"), andThen(chooseOne(option("Deal X damage to your hero", takeDamage(RITUAL_X)), option("Place X threat on the main scheme", placeThreat(RITUAL_X, theMainScheme)))))
});
// ../cards/src/core/names.ts
/**
* The exact current printed name of a Core card, by code. Scripts that search
* for or check "a card named X" use this so the name always matches the data
* (including errata'd titles such as M.O.D.O.K.).
*/
function cardName(code) {
	const card = CORE_CARDS.find((c) => c.id === code);
	if (!card) throw new Error(`no Core card ${code}`);
	return card.name;
}
// ../cards/src/core/heroes/captain-marvel.ts
/**
* "If you are Carol Danvers": your identity is Captain Marvel's card, in alter-ego form. Matched by `printedId`
* (the card itself), not `name` — a `name` check would read the alter-ego's own showing title ("Carol Danvers",
* `currentName`; docs/phase7-wave2.md §14.3), not the hero title `cardName("01010a")` returns, so it could never
* match. RRG 1.8 "Identity" (p. 23): a title names one side of the card, not "the identity regardless of side",
* which is what this check means.
*/
var youAreCarolDanvers = allOf(isAlterEgo(), exists(query("alterEgo", {
	controller: "you",
	printedId: cardId("01010a")
})));
/** Captain Marvel (01010a/b) and her hero kit (01011–01018). */
var CAPTAIN_MARVEL_KIT = defineAbilities({
	"01010a.rechannel": action({
		cost: [spend({ energy: 1 }), healYourIdentityCost(1)],
		limit: oncePerRound
	}, draw(1)),
	"01010b.commander": action({ limit: oncePerRound }, choosePlayer(), draw(1, chosenPlayer())),
	"01011.spider-woman-response": response(after.entersPlay("self"), confuse(theVillain)),
	"01012.crisis-interdiction-action": heroAction({ label: "thwart" }, thwartAScheme(2, "first"), andThen(ifThen(youHaveTrait(TRAIT.AERIAL), [aScheme("second", { excludeSlots: ["first"] }), thwart(2, chosen("second"))]))),
	"01013.photonic-blast-action": heroAction({ label: "attack" }, attackAnEnemy(5), ifThen(paidWith("energy"), draw(1))),
	"01015.alpha-flight-station-action": action({ cost: [exhaustThis, discardFromHandCost(1, 1)] }, draw(ifElse(youAreCarolDanvers, 2, 1))),
	"01016.captain-marvels-helmet-constant": constant(gets("def", ifElse(youHaveTrait(TRAIT.AERIAL), 2, 1), YOUR_HERO)),
	"01017.cosmic-flight-constant": constant(gainsTrait(TRAIT.AERIAL, YOUR_HERO)),
	"01017.cosmic-flight-interrupt": heroInterrupt(when.damage(YOUR_HERO), {
		label: "defense",
		cost: discardThis
	}, preventDamage(3)),
	"01018.energy-channel-action": action({ cost: spendX("energy", "x") }, addCounters("energy", varOf("x"))),
	"01018.energy-channel-hero-action": heroAction({
		label: "attack",
		cost: discardThis
	}, attackAnEnemy(scaled(varOf("self.counters.energy"), {
		times: 2,
		max: 10
	})))
});
/** Family Emergency (01175), Captain Marvel's obligation. */
var CAPTAIN_MARVEL_OBLIGATION = defineAbilities({ "01175.obligation": obligation("Carol Danvers", {
	label: "You are stunned; this card gains surge",
	effects: [stun(yourIdentity), surge()]
}) });
/** Captain Marvel's nemesis set: The Psyche-Magnitron, Yon-Rogg, Kree Manipulator, Yon-Rogg's Treason. */
var CAPTAIN_MARVEL_NEMESIS = defineAbilities({
	"01176.when-revealed": whenRevealed(placeThreat(perHero(1), self)),
	"01177.yon-rogg-forced-response": forcedResponse(after.enemyAttacks("self"), placeThreat(1, named(cardName("01176")))),
	"01178.when-revealed": whenRevealed(placeThreat(1, theMainScheme)),
	"01178.boost": boost(ifThen(undefendedAttack, placeThreat(1, theMainScheme))),
	"01179.when-revealed": whenRevealed(moveCards(zone("hand", you, { filter: { printedResource: "energy" } }), "discard", "treason"), ifThen(not(varAtLeast("treason.count")), surge()))
});
// ../cards/src/core/heroes/iron-man.ts
var aerial = youHaveTrait(TRAIT.AERIAL);
/** Iron Man (01029a/b) and his hero kit (01030–01039). */
var IRON_MAN_KIT = defineAbilities({
	"01029a.iron-man-constant": constant(gets("handSize", scaled(countOf(query("upgrade", {
		controller: "you",
		trait: TRAIT.TECH
	})), { max: 6 }), { self: true })),
	"01029b.futurist": action({ limit: oncePerRound }, chooseCards("pick", topOfDeck(3), {
		min: 1,
		max: 1
	}), moveCards(cards(chosen("pick")), "hand"), moveCards(topOfDeck(2), "discard")),
	"01030.war-machine-action": action({ cost: [exhaustThis, damageThisCardCost(2)] }, dealDamage(1, each(query("enemy")))),
	"01031.repulsor-blast-action": heroAction({ label: "attack" }, anAttackableEnemy(), moveCards(topOfDeck(5), "discard", "milled"), attack(scaled(varOf("milled.energy"), {
		times: 2,
		plus: 1
	}), chosen("enemy"))),
	"01032.supersonic-punch-action": heroAction({ label: "attack" }, attackAnEnemy(ifElse(aerial, 8, 4))),
	"01033.pepper-potts-resource": resource({ kind: "topCardOfDiscard" }, { cost: exhaustThis }),
	"01034.stark-tower-action": alterEgoAction({ cost: exhaustThis }, choosePlayer(), moveCards(zone("discard", chosenPlayer(), {
		filter: query("upgrade", { trait: TRAIT.TECH }),
		topmostOnly: true
	}), "hand")),
	"01035.arc-reactor-action": heroAction({ cost: exhaustThis }, ready(yourIdentity)),
	"01036.mark-v-armor-constant": constant(gets("hp", 6, YOUR_IDENTITY)),
	"01037.mark-v-helmet-action": heroAction({
		label: "thwart",
		cost: exhaustThis
	}, ifThen(aerial, thwart(1, each(query("scheme"))), thwartAScheme(1))),
	"01038.powered-gauntlets-action": heroAction({
		label: "attack",
		cost: exhaustThis
	}, attackAnEnemy(ifElse(aerial, 2, 1))),
	"01039.rocket-boots-constant": constant(gets("hp", 1, YOUR_IDENTITY)),
	"01039.rocket-boots-action": heroAction({ cost: [exhaustThis, spend({ mental: 1 })] }, gainTraitUntil(TRAIT.AERIAL, yourIdentity, "endOfPhase"))
});
/** Business Problems (01170), Iron Man's obligation. */
var IRON_MAN_OBLIGATION = defineAbilities({ "01170.obligation": obligation("Tony Stark", {
	label: "Exhaust each upgrade you control",
	effects: [exhaust(each(query("upgrade", { controller: "you" })))]
}) });
var YOUR_UPGRADES = query("upgrade", { controller: "you" });
var discardAnUpgrade = [chooseTarget("upgrade", YOUR_UPGRADES), discard(chosen("upgrade"))];
/** Iron Man's nemesis set: Imminent Overload, Whiplash, Electric Whip Attack, Electromagnetic Backlash. */
var IRON_MAN_NEMESIS = defineAbilities({
	"01171.when-revealed": whenRevealed(placeThreat(perHero(1), self)),
	"01173.when-revealed": whenRevealed(chooseOne(option("Take 1 damage for each upgrade you control", { when: isHero() }, takeDamage(countOf(YOUR_UPGRADES))), option("Choose and discard an upgrade you control", { when: exists(YOUR_UPGRADES) }, discardAnUpgrade))),
	"01173.boost": boost(ifThen(undefendedAttack, discardAnUpgrade)),
	"01174.when-revealed": whenRevealed(forEachPlayer(eachPlayer, moveCards(topOfDeck(5, thatPlayer), "discard", "backlash"), takeDamage(varOf("backlash.energy"), thatPlayer)))
});
// ../cards/src/core/heroes/she-hulk.ts
/** She-Hulk (01019a/b) and her hero kit (01020–01028). */
var SHE_HULK_KIT = defineAbilities({
	"01019a.do-you-even-lift": response(after.youChangeForm(), damageAnEnemy(2)),
	"01019b.i-object": interrupt(when.threatPlaced(), { limit: oncePerRound }, preventThreat(1)),
	"01020.hellcat-action": action(moveCards(cards(self), "hand")),
	"01021.gamma-slam-action": heroAction({ label: "attack" }, attackAnEnemy(scaled(damageOn(yourIdentity), { max: 15 }))),
	"01022.ground-stomp-action": heroAction(dealDamage(1, each(query("enemy")))),
	"01023.legal-practice-action": alterEgoAction({
		label: "thwart",
		cost: discardFromHandCost(1, 5, "discarded")
	}, thwartAScheme(varOf("discarded"))),
	"01024.one-two-punch-response": response(after.attacks(YOUR_HERO, { basic: true }), ready(yourIdentity)),
	"01025.split-personality-action": action(changeForm(you), andThen(drawUpTo(handSizeOf(you, true)))),
	"01026.superhuman-law-division-action": alterEgoAction({ cost: [exhaustThis, spend({ mental: 1 })] }, removeThreatFromAScheme(2)),
	"01027.focused-rage-action": heroAction({ cost: [exhaustThis, takeDamageCost(1)] }, draw(1)),
	"01028.superhuman-strength-constant": constant(gets("atk", 2, YOUR_HERO)),
	"01028.superhuman-strength-forced-response": forcedResponse(after.attacks(YOUR_HERO), {
		cost: discardThis,
		while: allOf(not(eventDealt("defeated")), refMatches(eventTarget, query("enemy", canTakeStatus("stunned"))))
	}, stun(eventTarget))
});
/** Legal Work (01160), She-Hulk's obligation. */
var SHE_HULK_OBLIGATION = defineAbilities({ "01160.obligation": obligation("Jennifer Walters", {
	label: "Give the main scheme 1 acceleration token",
	effects: [addAccelerationToken()]
}) });
var TITANIA = cardName("01162");
/** She-Hulk's nemesis set: Personal Challenge, Titania, Genetically Enhanced, Titania's Fury. */
var SHE_HULK_NEMESIS = defineAbilities({
	"01161.when-revealed": whenRevealed(placeThreat(perHero(1), self)),
	"01162.titania-constant": constant(gets("atk", remainingHpOf(self), { self: true })),
	"01163.genetically-enhanced-constant": whenRevealed(ifThen(not(exists(query("minion"))), surge())),
	"01163.genetically-enhanced-constant-2": constant(gets("hp", 3, { hostOfSelf: true })),
	"01164.when-revealed": whenRevealed(enemyAttack(named(TITANIA), {
		against: you,
		bind: "fury"
	}), ifThen(not(made("fury")), [heal(damageOn(named(TITANIA)), named(TITANIA)), surge()])),
	"01164.boost": boost(extraBoostCardsForVillain())
});
// ../cards/src/core/heroes/spider-man.ts
/** Spider-Man (01001a/b) and his hero kit (01002–01009). */
var SPIDER_MAN_KIT = defineAbilities({
	"01001a.spider-sense": interrupt(when.villainAttacks({ againstYou: true }), draw(1)),
	"01001b.scientist": resource({ mental: 1 }, { limit: oncePerRound }),
	"01002.black-cat-forced-response": forcedResponse(after.youPlayThis(), moveCards(topOfDeck(2), "discard", "milled"), moveCards(cards(chosen("milled"), { printedResource: "mental" }), "hand")),
	"01003.backflip-interrupt": interrupt(when.damage(YOUR_IDENTITY, { fromAttack: true }), { label: "defense" }, preventDamage()),
	"01004.enhanced-spider-sense-interrupt": heroInterrupt(when.encounterCardRevealedFromEncounterDeck(query("treachery")), cancelWhenRevealed()),
	"01005.swinging-web-kick-action": heroAction({ label: "attack" }, attackAnEnemy(8)),
	"01006.aunt-may-action": alterEgoAction({ cost: exhaustThis }, heal(4, yourIdentity)),
	"01007.spider-tracer-forced-interrupt": forcedInterrupt(when.defeated("host"), removeThreatFromAScheme(3)),
	"01008.web-shooter-resource": heroResource({ wild: 1 }, { cost: [exhaustThis, removeCounter("web")] }),
	"01009.webbed-up-forced-interrupt": forcedInterrupt(when.enemyAttacks("host"), { would: true }, bindTargets("enemy", host), cancelIt(), discard(self), andThen(stun(chosen("enemy"))))
});
/** Eviction Notice (01165), Spider-Man's obligation. */
var SPIDER_MAN_OBLIGATION = defineAbilities({ "01165.obligation": obligation("Peter Parker", {
	label: "Discard 1 card at random from your hand; this card gains surge",
	effects: [discardAtRandom(1), surge()]
}) });
/** Spider-Man's nemesis set: Highway Robbery, Vulture, Sweeping Swoop, The Vulture's Plans. */
var SPIDER_MAN_NEMESIS = defineAbilities({
	"01166.when-revealed": whenRevealed(forEachPlayer(eachPlayer, tuckCards(zone("hand", thatPlayer, { random: 1 }), self, true))),
	"01166.when-defeated": whenDefeated(moveCards(tuckedUnder(self), "hand")),
	"01168.when-revealed": whenRevealed(ifThen(isHero(), stun(yourIdentity)), ifThen(inPlay(cardName("01167")), surge())),
	"01168.boost": boost(atEndOfAttack(ifThen(allOf(eventDealt("damage"), refMatches(eventTarget, FRIENDLY_CHARACTER)), stun(eventTarget)))),
	"01169.when-revealed": whenRevealed(moveCards(zone("hand", eachPlayer, { random: 1 }), "discard", "plans"), placeThreat(resourceTypesOf(chosen("plans")), theMainScheme))
});
// ../cards/src/core/modular/bomb-scare.ts
var BOMB_SCARE = cardName("01109");
/** The Bomb Scare modular set (01109–01112). */
var BOMB_SCARE_SET = defineAbilities({
	"01109.when-revealed": whenRevealed(placeThreat(perHero(1), self)),
	"01110.when-revealed": whenRevealed(chooseOne(option("Take 2 damage", takeDamage(2)), option("Place 1 threat on the main scheme", placeThreat(1, theMainScheme)))),
	"01111.when-revealed": whenRevealed(ifThen(inPlay(BOMB_SCARE), assignDamage(threatOn(named(BOMB_SCARE)), query(["hero", "ally"])), surge())),
	"01112.when-revealed": whenRevealed(ifThen(hasStatus(yourIdentity, "confused"), surge(), confuse(yourIdentity)))
});
// ../cards/src/core/modular/hydra-and-doomsday.ts
var LEGIONS_OF_HYDRA = cardName("01180");
var MADAME_HYDRA = cardName("01181");
var MODOK = cardName("01184");
var LEGIONS_IN_PLAY = query("sideScheme", { name: LEGIONS_OF_HYDRA });
/**
* "If X is not in play, search the encounter deck and discard pile for X and put it into play engaged with you, then
* shuffle the encounter deck." A search that finds no X leaves the pre-"then" text unresolved (`searchFoundNothing`,
* RRG 1.8 "'Then'", p. 44), but the shuffle is not `andThen`: it is also the Search rule's own shuffle (RRG 1.8
* "Search", p. 39: "If any portion of a deck is searched, upon completion of that … card ability, shuffle that entire
* deck"), which happens whether or not the search found anything.
*/
var fetchIntoPlay = (name, slot) => ifThen(not(inPlay(name)), [
	selectCards(slot, encounterCards(["deck", "discard"], { name })),
	putIntoPlay(chosen(slot), you),
	shuffleEncounterDeck()
]);
/** The Legions of Hydra modular set (01180–01182). */
var LEGIONS_OF_HYDRA_SET = defineAbilities({
	"01180.when-revealed": whenRevealed(fetchIntoPlay(MADAME_HYDRA, "madame"), placeThreat(scaled(countOf(query("enemy", { trait: TRAIT.HYDRA })), { times: 2 }), self)),
	"01181.madame-hydra-constant": constant(rule({
		kind: "cannotTakeDamage",
		target: { self: true },
		while: inPlay(LEGIONS_OF_HYDRA)
	})),
	"01181.madame-hydra-forced-response": forcedResponse(after.enemySchemesOrAttacks("self"), ifThen(valueAtLeast(countOf(LEGIONS_IN_PLAY), 2), chooseTarget("legions", LEGIONS_IN_PLAY, { chooser: firstPlayer }), bindTargets("legions", named(LEGIONS_OF_HYDRA))), placeThreat(2, chosen("legions"))),
	"01182.when-defeated": whenDefeated(dealEncounterCard(you))
});
/** The Doomsday Chair modular set (01183–01185). */
var DOOMSDAY_CHAIR_SET = defineAbilities({
	"01183.when-revealed": whenRevealed(fetchIntoPlay(MODOK, "modok")),
	"01185.biomechanical-upgrades-forced-interrupt": forcedInterrupt(when.defeated("host"), { would: true }, instead(heal(damageOn(host), host), andThen(discard(self))))
});
// ../cards/src/core/modular/standard.ts
var YOUR_UPGRADES_AND_SUPPORTS = query(["upgrade", "support"], { controller: "you" });
/** The Standard encounter set (01186–01190). */
var STANDARD_SET = defineAbilities({
	"01186.when-revealed": whenRevealed(enemyScheme(theVillain)),
	"01187.when-revealed-alter-ego": whenRevealedAlterEgo(surge()),
	"01187.when-revealed-hero": whenRevealedHero(enemyAttack(theVillain, { against: you })),
	"01188.when-revealed": whenRevealed(chooseTarget("card", YOUR_UPGRADES_AND_SUPPORTS, { chooser: firstPlayer }), discard(chosen("card")), ifThen(choiceFoundNothing(), surge())),
	"01189.when-revealed-alter-ego": whenRevealedAlterEgo(surge()),
	"01189.when-revealed-hero": whenRevealedHero(enemyAttack(theVillain, { against: you }), enemyAttack(each(query("minion", { engagedWith: "you" })), { against: you })),
	"01190.when-revealed": whenRevealed(selectCards("nemesisMinion", setAside(you, query("minion", { nemesisMinionOf: you }))), revealCard(chosen("nemesisMinion")), selectCards("nemesisScheme", setAside(you, query("sideScheme", { nemesisSideSchemeOf: you }))), revealCard(chosen("nemesisScheme")), moveCards(setAside(you, { nemesisSetOf: you }), "encounterDeckShuffle"), ifThen(not(varAtLeast("nemesisMinion.count")), surge()))
});
/** The Expert encounter set (01191–01193). */
var EXPERT_SET = defineAbilities({
	"01191.when-revealed": whenRevealed(exhaust(yourIdentity)),
	"01192.when-revealed": whenRevealed(ifThen(exists(query("sideScheme")), placeThreat(4, each(query("sideScheme"))), [discardEncounterUntil(query("sideScheme"), "found"), revealCard(chosen("found"))])),
	"01193.when-revealed": whenRevealed(revealEncounterCard(you))
});
// ../cards/src/core/scenarios/klaw.ts
/** "[star] Forced Interrupt: When Klaw attacks, give him 1 additional boost card for this activation." (every stage) */
var KLAW_EXTRA_BOOST = forcedInterrupt(when.enemyAttacks("self"), modifyAttack({ extraBoostCards: 1 }));
/** "Hero Action: Spend [energy][mental][physical] resources → discard this card." */
var SPEND_EMP_TO_DISCARD = heroAction({ cost: spend({
	energy: 1,
	mental: 1,
	physical: 1
}) }, discard(self));
/** "Discard cards from the encounter deck until a minion is discarded. Put that minion into play engaged with the first player." */
var MINION_FOR_FIRST_PLAYER = [discardEncounterUntil(query("minion"), "minion"), putIntoPlay(chosen("minion"), firstPlayer)];
/** The Klaw scenario: Klaw (01113–01115), Underground Distribution / Secret Rendezvous (01116–01117), and the Klaw set (01118–01127). */
var KLAW = defineAbilities({
	"01113.klaw-forced-interrupt": KLAW_EXTRA_BOOST,
	"01114.klaw-forced-interrupt": KLAW_EXTRA_BOOST,
	"01115.klaw-forced-interrupt": KLAW_EXTRA_BOOST,
	"01114.when-revealed": whenRevealed(searchAndReveal(cardName("01127"))),
	"01116a.setup": setup(searchAndReveal(cardName("01125"), ["deck"])),
	"01116b.when-revealed": whenRevealed(MINION_FOR_FIRST_PLAYER),
	"01117a.when-revealed": whenRevealed(MINION_FOR_FIRST_PLAYER),
	"01118.sonic-converter-forced-response": forcedResponse(after.villainAttacks({ damages: true }), ifThen(refMatches(eventTarget, query("character")), stun(eventTarget))),
	"01118.sonic-converter-action": SPEND_EMP_TO_DISCARD,
	"01119.solid-sound-body-constant": constant(gainsKeyword({
		name: "retaliate",
		value: 1
	}, { hostOfSelf: true })),
	"01119.solid-sound-body-action": SPEND_EMP_TO_DISCARD,
	"01121.boost": boost(putIntoPlay(self, you)),
	"01122.when-revealed-alter-ego": whenRevealedAlterEgo(discardAtRandom(1)),
	"01122.when-revealed-hero": whenRevealedHero(enemyAttack(theVillain, {
		against: you,
		bind: "vengeance"
	}), ifThen(varAtLeast("vengeance.damage"), placeThreat(1, theMainScheme))),
	"01123.when-revealed": whenRevealed(spendResources({
		energy: 1,
		mental: 1,
		physical: 1
	}, "boom"), ifThen(not(made("boom")), exhaust(each(query("character", { controller: "you" }))))),
	"01123.boost": boost(atEndOfAttack(ifThen(allOf(eventDealt("damage"), refMatches(eventTarget, YOUR_IDENTITY)), exhaust(yourIdentity)))),
	"01124.when-revealed-alter-ego": whenRevealedAlterEgo(heal(4, theVillain, { bind: "healed" }), ifThen(not(varAtLeast("healed.amount")), surge())),
	"01124.when-revealed-hero": whenRevealedHero(takeDamage(2), heal(2, theVillain)),
	"01125.when-revealed": whenRevealed(placeThreat(perHero(1), self)),
	"01126.when-revealed": whenRevealed(placeThreat(perHero(1), self)),
	"01127.the-immortal-klaw-constant": constant(gets("hp", 10, query("villain")))
});
var MASTERS_OF_EVIL_MINION = query("minion", { trait: TRAIT.MASTERS_OF_EVIL });
/** The Masters of Evil modular set (01128–01133). */
var MASTERS_OF_EVIL_SET = defineAbilities({
	"01128.when-revealed": whenRevealed(discardEncounterUntil(MASTERS_OF_EVIL_MINION, "minion"), putIntoPlay(chosen("minion"), firstPlayer)),
	"01129.radioactive-man-forced-response": forcedResponse(after.enemyAttacks("self", { againstYou: true }), discardAtRandom(1)),
	"01129.boost": boost(discardAtRandom(1)),
	"01130.whirlwind-forced-interrupt": forcedInterrupt(when.enemyAttacks("self", { againstYou: true }), atEndOfAttack(enemyAttack(self, {
		against: otherPlayers(you),
		additionalResolution: true
	}))),
	"01130.boost": boost(dealDamage(1, each(query("hero")))),
	"01131.tiger-shark-forced-response": forcedResponse(after.enemyAttacks("self"), giveTough(self)),
	"01131.boost": boost(giveTough(theVillain)),
	"01132.melter-constant": constant(rule({
		kind: "mustDefendWithAlly",
		attacker: { self: true }
	})),
	"01132.boost": boost(exhaust(each(query("ally", { controller: "you" })))),
	"01133.when-revealed": whenRevealed(enemyAttack(each(MASTERS_OF_EVIL_MINION), { bind: "mayhem" }), ifThen(not(made("mayhem")), [
		chooseCards("minion", encounterCards(["deck", "discard"], MASTERS_OF_EVIL_MINION), {
			min: 1,
			max: 1,
			chooser: firstPlayer
		}),
		putIntoPlay(chosen("minion"), you),
		shuffleEncounterDeck()
	]))
});
// ../cards/src/core/scenarios/rhino.ts
/** The Rhino scenario: Rhino (01094–01096), The Break-In! (01097), and the Rhino encounter set (01098–01108). */
var RHINO = defineAbilities({
	"01095.when-revealed": whenRevealed(searchAndReveal(cardName("01107"))),
	"01096.when-revealed": whenRevealed(stun(each(query("hero")))),
	"01097a.setup": setup(),
	"01098.armored-rhino-suit-forced-interrupt": forcedInterrupt(when.damage(query("villain")), { wouldBeDealt: true }, instead(placeDamage(eventAmount, self), andThen(ifThen(damagedAtLeast(self, 5), discard(self))))),
	"01099.charge-forced-interrupt": forcedInterrupt(when.villainAttacks(), modifyAttack({ overkill: true }), atEndOfAttack(discard(self))),
	"01100.enhanced-ivory-horn-action": heroAction({ cost: spend({ physical: 3 }) }, discard(self)),
	"01103.when-revealed": whenRevealed(dealDamage(1, each(query("hero")))),
	"01104.when-revealed": whenRevealed(heal(4, theVillain, { bind: "healed" }), ifThen(not(varAtLeast("healed.amount")), surge())),
	"01105.when-revealed": whenRevealed(ifThen(hasStatus(theVillain, "tough"), surge(), giveTough(theVillain))),
	"01106.when-revealed-alter-ego": whenRevealedAlterEgo(surge()),
	"01106.when-revealed-hero": whenRevealedHero(enemyAttack(theVillain, {
		against: you,
		bind: "stampede"
	}), ifThen(refMatches(chosen("stampede.damaged"), FRIENDLY_CHARACTER), stun(chosen("stampede.damaged")))),
	"01107.when-revealed": whenRevealed(placeThreat(perHero(1), self))
});
// ../cards/src/core/scenarios/ultron.ts
var DRONES = query("minion", { trait: TRAIT.DRONE });
var FACEDOWN_DRONES = query("minion", {
	trait: TRAIT.DRONE,
	facedown: true
});
var YOUR_DRONES = query("minion", {
	trait: TRAIT.DRONE,
	engagedWith: "you"
});
/** "Each player puts the top card of their deck into play facedown, engaged with them as a Drone minion." */
var EACH_PLAYER_DRONE = whenRevealed(droneFromDeck(eachPlayer));
var SPEND_TO_DISCARD = (resources) => heroAction({ cost: spend(resources) }, discard(self));
/** Android Efficiency boost: "Choose to either spend a [type] resource or put the top card of the deck into play facedown, engaged with you as a Drone minion." */
var EFFICIENCY_BOOST = (type) => boost(spendResources({ [type]: 1 }, "efficiency"), ifThen(not(made("efficiency")), droneFromDeck(you)));
/** The Ultron scenario: Ultron (01134–01136), The Crimson Cowl / Assault on NORAD / Countdown to Oblivion (01137–01139), the Ultron set (01140–01150). */
var ULTRON = defineAbilities({
	"01134.ultron-forced-response": forcedResponse(after.enemyAttacks("self", { againstYou: true }), chooseOne(option("Place 1 threat on the main scheme", placeThreat(1, theMainScheme)), option("Put the top card of your deck into play as a Drone minion", droneFromDeck(you)))),
	"01135.ultron-forced-interrupt": forcedInterrupt(when.enemyAttacks("self", { againstYou: true }), droneFromDeck(you), modifyStat("atk", countOf(YOUR_DRONES), theVillain, "endOfAttack")),
	"01136.ultron-constant": constant(gets("atk", 1, DRONES), gets("hp", 1, DRONES), rule({
		kind: "cannotTakeDamage",
		target: query("villain"),
		while: exists(DRONES)
	})),
	"01136.when-revealed": whenRevealed(searchAndReveal(cardName("01150"))),
	"01137a.setup": setup(selectCards("drones", encounterCards(["deck"], { name: cardName("01140") })), putIntoPlay(chosen("drones"), firstPlayer), shuffleEncounterDeck()),
	"01137b.when-revealed": EACH_PLAYER_DRONE,
	"01138a.when-revealed": EACH_PLAYER_DRONE,
	"01139a.when-revealed": EACH_PLAYER_DRONE,
	"01138b.assault-on-norad-forced-response": forcedResponse(after.threatPlaced("self"), ifThen(allOf(duringVillainPhaseStepOne, not(refMatches(eventSource, {}))), forEachPlayerInChosenOrder(eachPlayer, chooseOneBy(thatPlayer, option("Place 2 threat here", placeThreat(2, self)), option("Put the top card of your deck into play as a Drone minion", droneFromDeck(thatPlayer)))))),
	"01139b.countdown-to-oblivion-constant": constant(rule({
		kind: "threatCannotBeRemoved",
		target: query("mainScheme")
	})),
	"01140.ultron-drones-constant": constant(gets("sch", 1, FACEDOWN_DRONES, { setBase: true }), gets("atk", 1, FACEDOWN_DRONES, { setBase: true }), gets("hp", 1, FACEDOWN_DRONES, { setBase: true })),
	"01140.ultron-drones-forced-response": coveredByEngineRule(),
	"01141.program-transmitter-forced-response": forcedResponse(after.enemySchemes(query("villain")), placeThreat(1, each(query("sideScheme")))),
	"01141.program-transmitter-action": heroAction({ cost: [exhaustYourHero, spend({ mental: 2 })] }, discard(self)),
	"01142.upgraded-drones-constant": constant(gets("atk", 1, FACEDOWN_DRONES), gets("hp", 1, FACEDOWN_DRONES)),
	"01142.upgraded-drones-action": SPEND_TO_DISCARD({
		energy: 1,
		mental: 1,
		physical: 1
	}),
	"01143.advanced-ultron-drone-forced-interrupt": forcedInterrupt(when.defeated("self"), droneFromDeck(engagedPlayerOf(self))),
	"01144a.when-revealed": EACH_PLAYER_DRONE,
	"01144a.boost": EFFICIENCY_BOOST("energy"),
	"01144b.when-revealed": EACH_PLAYER_DRONE,
	"01144b.boost": EFFICIENCY_BOOST("mental"),
	"01144c.when-revealed": EACH_PLAYER_DRONE,
	"01144c.boost": EFFICIENCY_BOOST("physical"),
	"01145.when-revealed-alter-ego": whenRevealedAlterEgo(enemyScheme(theVillain, { bind: "rage" }), moveCards(topOfDeck(varOf("rage.threatPlaced")), "discard")),
	"01145.when-revealed-hero": whenRevealedHero(enemyAttack(theVillain, {
		against: you,
		bind: "rage"
	}), moveCards(topOfDeck(varOf("rage.damage")), "discard")),
	"01146.when-revealed": whenRevealed(heal(scaled(countOf(YOUR_DRONES), { times: 2 }), theVillain, { bind: "repair" }), ifThen(not(varAtLeast("repair.amount")), surge())),
	"01146.boost": boost(heal(countOf(YOUR_DRONES), theVillain)),
	"01147.when-revealed": whenRevealed(enemyAttack(each(YOUR_DRONES), { bind: "swarm" }), ifThen(not(made("swarm")), droneFromDeck(you))),
	"01148.when-revealed": whenRevealed(droneFromDeck(eachPlayer), placeThreat(countOf(DRONES), self)),
	"01149.when-revealed": whenRevealed(forEachPlayer(eachPlayer, moveCards(topOfDeck(3, thatPlayer), "discard"))),
	"01150.when-revealed": whenRevealed(droneFromDeck(firstPlayer, 2))
});
/** The Under Attack modular set (01151–01154). */
var UNDER_ATTACK_SET = defineAbilities({
	"01151.when-revealed": whenRevealed(forEachPlayer(eachPlayer, chooseOneBy(thatPlayer, option("Place 2 threat here", placeThreat(2, self)), option("Deal 3 damage to your hero", { when: isHero(thatPlayer) }, takeDamage(3, thatPlayer))))),
	"01152.vibranium-armor-forced-response": forcedResponse(after.damage(query("villain"), { taken: true }), giveTough(theVillain)),
	"01152.vibranium-armor-action": heroAction({ cost: [exhaustYourHero, spend({ physical: 2 })] }, discard(self)),
	"01153.concussion-blasters-constant": constant(gainsKeyword({
		name: "retaliate",
		value: 1
	}, query("villain"))),
	"01153.concussion-blasters-action": heroAction({ cost: [exhaustYourHero, spend({ energy: 2 })] }, discard(self)),
	"01154.when-revealed": whenRevealed(dealDamage(1, each(FRIENDLY_CHARACTER))),
	"01154.boost": boost(dealDamage(1, each(query("character", { controller: "you" }))))
});
// ../cards/src/core/pack.ts
/**
* The Core Set, defined as a built-in pack (`../builtin-packs/define.ts`). Adding a Core script is one line in the
* ability list below, in the module of the hero, aspect, scenario or modular set it belongs to.
*/
/** The Core Set as a built-in pack: its cards, sets, scenarios, precons and every scripted ability. */
var CORE_BUILTIN_PACK = defineBuiltinPack({
	manifest: {
		id: "core",
		kind: "core",
		name: CORE_PACK.name,
		product: CORE_PACK
	},
	cards: CORE_CARDS,
	encounterSets: CORE_ENCOUNTER_SETS,
	scenarios: CORE_SCENARIOS,
	decks: CORE_STARTER_DECKS,
	abilities: mergeRegistries(SPIDER_MAN_KIT, SPIDER_MAN_OBLIGATION, SPIDER_MAN_NEMESIS, CAPTAIN_MARVEL_KIT, CAPTAIN_MARVEL_OBLIGATION, CAPTAIN_MARVEL_NEMESIS, SHE_HULK_KIT, SHE_HULK_OBLIGATION, SHE_HULK_NEMESIS, IRON_MAN_KIT, IRON_MAN_OBLIGATION, IRON_MAN_NEMESIS, BLACK_PANTHER_KIT, BLACK_PANTHER_OBLIGATION, BLACK_PANTHER_NEMESIS, AGGRESSION, JUSTICE, LEADERSHIP, PROTECTION, BASIC, RHINO, KLAW, ULTRON, BOMB_SCARE_SET, MASTERS_OF_EVIL_SET, UNDER_ATTACK_SET, LEGIONS_OF_HYDRA_SET, DOOMSDAY_CHAIR_SET, STANDARD_SET, EXPERT_SET)
});
// ../cards/src/core/index.ts
/** Every scripted Core Set ability, keyed by `AbilityReference` id: the Core Set pack's abilities. */
var CORE_ABILITIES = CORE_BUILTIN_PACK.abilities;
/** Engine dependencies for games that use Core Set content. */
var CORE_DEPS = { abilities: CORE_ABILITIES };
export { JUSTICE as a, defineBuiltinPack as c, mayFlipToAlterEgo as d, obligation as f, LEADERSHIP as i, ownScriptsOf as l, CORE_DEPS as n, BASIC as o, CORE_BUILTIN_PACK as r, abilitiesForCards as s, CORE_ABILITIES as t, discardThisObligation as u };
