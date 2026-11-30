import { A as WAVE5_SCENARIOS, E as WAVE4_SCENARIOS, G as WAVE9_ENCOUNTER_SETS, H as WAVE8_SCENARIOS, Ic as abilityId, Js as CORE_ENCOUNTER_SETS, K as WAVE9_SCENARIOS, Ks as CORE_STARTER_DECKS, L as WAVE7_ENCOUNTER_SETS, N as WAVE6_ENCOUNTER_SETS, P as WAVE6_SCENARIOS, Pc as trait, R as WAVE7_SCENARIOS, Rc as cardId, S as WAVE3_SCENARIOS, T as WAVE4_ENCOUNTER_SETS, Tc as setAsideModularSetCountFor, V as WAVE8_ENCOUNTER_SETS, Zs as CORE_CARDS, _ as WAVE2_ENCOUNTER_SETS, a as WAVE10_ENCOUNTER_SETS, k as WAVE5_ENCOUNTER_SETS, m as WAVE1_SCENARIOS, o as WAVE10_SCENARIOS, p as WAVE1_ENCOUNTER_SETS, qs as CORE_SCENARIOS, r as PLAYABLE_CARDS, v as WAVE2_SCENARIOS, wc as modularSetCountRangeOf, x as WAVE3_ENCOUNTER_SETS } from "./src-CjKF1qqL.js";
import { $a as MOMENT_PREFIX, As as tuckedPickOf, Da as UNRESOLVED_VAR, Ds as labeledResolvedVar, Es as isResourcesChoice, Ha as shuffle, Jn as TOGETHER_TARGETS_SLOT, Ka as ATTACK_DAMAGE_RESULT, Os as playableAsIfInHandOf, Qa as EXCESS_AS_DEALT_RESULT, Ts as inPlayPicksOf, Xa as EXACTLY_DEFEATED_RESULT, Ya as DEFENDER_DEF_RESULT, Za as EXACTLY_DEFENDED_RESULT, ao as hearsEncounterDeckDiscard, dc as difficultyEncounterSetIds, do as PAID_CARDS_SLOT, fc as difficultyOf, fo as PAID_IN_PLAY_CARDS_SLOT, l as PAID_FOR_SLOT, mo as attackPreventedVars, po as READIED_CARDS_SLOT, qs as POD_MOMENT, to as TOTAL_ATK_RESULT, xs as GRANTED_BY_SLOT, za as createRng } from "./setup-DwgtlrGq.js";
import "./src-Bd5ah3Vu.js";
// ../cards/src/dsl/values.ts
/**
* Refs, queries, values and predicates — the nouns of the ability DSL. Each
* helper returns plain engine data (`TargetRef`, `ValueSpec`, …) so a compiled
* ability is inspectable JSON. Names follow the printed wording: "you",
* "your hero", "the villain", "an enemy", "each friendly character".
*/
/** "You": the ability's controller; on encounter cards, the revealing/attacked/engaged player. */
var you = { kind: "controller" };
var firstPlayer = { kind: "firstPlayer" };
/**
* "The first player on the enemy team": the other team's first player token holder (MC56 p. 16), not who answers the
* enemy team's choices (`enemyTeamChooses`). The first player in a cooperative game (MC56 p. 6).
*/
var enemyTeamFirstPlayer = {
	kind: "firstPlayer",
	of: "enemy"
};
var eachPlayer = { kind: "each" };
/** "That player" inside `forEachPlayer`. */
var thatPlayer = { kind: "scoped" };
/**
* "Each player on your team" (docs/competitive-mode-plan.md §3.3): the players in the game on the resolving player's
* team, in player order; each player in a cooperative game. "More than 1 player on your team" counts it:
* `refCount(identityOf(yourTeam))`.
*/
var yourTeam = {
	kind: "team",
	of: "yours"
};
/**
* "The enemy team" as its players, in player order; "a player on the enemy team" is `choosePlayer` among them. Each
* player in a cooperative game (MC56 p. 6: "'the enemy team' refers to the players"). Who makes a choice the enemy team
* is given is a separate matter (plan §4 task 7).
*/
var enemyTeam = {
	kind: "team",
	of: "enemy"
};
/**
* "**The enemy team** exhausts a character you control", "a minion of **the enemy team's choice**", "The enemy team
* searches the encounter deck for…" (docs/competitive-mode-plan.md §3.4, §4 task 7): the chooser of a choice the card
* gives to the enemy team, as in `chooseTarget(slot, q, { chooser: enemyTeamChooses })`. MC56 p. 6: cooperatively the
* enemy team is the players, who "resolve these abilities using the grim rule: Imagine what an opponent would do if it
* were their choice"; the first player makes the choice (owner decision, 2026-10-11), and the prompt and the log say
* it is made for the enemy team. The options are the ones any chooser would be offered.
*/
var enemyTeamChooses = { kind: "enemyTeamDecider" };
/** The player picked by `choosePlayer(slot)`. */
var chosenPlayer = (slot = "player") => ({
	kind: "slot",
	slot
});
/** "Each other hero": every player except these. */
var otherPlayers = (of = you) => ({
	kind: "others",
	of
});
/**
* "The player who is engaged with the fewest minions" (Drang III, `gmw` 16060; docs/phase7-wave3.md §3.35): the
* player(s) in `among` (default each player) with the lowest/highest `measure`, each measured as `thatPlayer`:
* `superlativePlayer("lowest", countOf(query("minion", { engagedWithPlayer: thatPlayer })))`. Read fresh each time
* it is resolved. Ties resolve to every tied player (`ties: "first"`: the first in player order); to make one player
* pick among them, pass it as `choosePlayer(slot, firstPlayer, { among })` — RRG 1.8 "First Player" (p. 19) gives an
* encounter card's tie to the first player.
*/
var superlativePlayer = (order, measure, opts = {}) => ({
	kind: "superlative",
	order,
	measure,
	...opts
});
/** "The engaged player" of a minion. */
var engagedPlayerOf = (of) => ({
	kind: "engagedWith",
	of
});
/**
* "They" in "After **a player** changes to hero form, they …" (Taskmaster I–III, 04093–04095): the player the
* triggering event itself is about, paired with `on.playerChangesForm` (`dsl/abilities.ts`), which sets no
* `playerIs` scope so the trigger isn't limited to "you". On a threat removal (`{ on: "removeThreat" }`) it is "the
* player who removed that threat" (The Search for Spiral, `mojo` 39016): the thwarting player, else the player who used
* the ability that removed it, an encounter card's own Hero Action included; nobody for an encounter card's forced
* removal. On a card leaving play it is the card's controller, or for an obligation the player whose play area held it
* ("After a player discards an obligation, that player …", Mojo in the Middle 39060).
*/
var eventPlayer = { kind: "eventPlayer" };
/**
* "This player, else that one": `first` when it names anyone, otherwise `otherwise`. The Search for Spiral (`mojo`
* 39016) reveals for `playerOrElse(eventPlayer, firstPlayer)`: the player who removed the threat, or the first player
* when an encounter card's forced removal took it (owner decision Q64, docs/phase7-wave6-handoff.md).
*/
var playerOrElse = (first, otherwise) => ({
	kind: "orElse",
	first,
	otherwise
});
/**
* "The player who defeated this scheme" (Crossbones' Assault 04070, Prison Camps 04141, Hydra Reinforcements
* 04143): the defeating player recorded on the `schemeDefeated`/`characterDefeated` event a `whenDefeated` ability
* is reacting to. Empty outside a defeat, and for a defeat no player caused.
*/
var defeatingPlayer = { kind: "defeatingPlayer" };
/**
* The "you" of the enemy attack in progress, for a constant ability (RRG 1.8 "Defend, Defense", p. 16: "Any constant
* or boost abilities that refer to 'you' refer to the defending player"; owner ruling 2026-10-09,
* docs/phase7-wave8.md §4.1 row 93): the player the attack was initiated against (the controller of an attacked ally,
* p. 10) until a defender is declared, then the player whose hero or ally defends; the attacked player still when
* nobody defends. Nobody outside an enemy attack. `attackedPlayer(self)` on an enemy's own constant is the "you" of
* "While [this enemy] is attacking you, he gets +X ATK, where X is … in your hand": only that enemy's attack counts,
* so the bonus is 0 while it is not attacking. With no attacker: the innermost attack on the stack. A "Boost"
* ability needs no ref: its `you` is already this player.
*/
var attackedPlayer = (attacker) => ({
	kind: "attackedPlayer",
	...attacker ? { attacker } : {}
});
var ownerOf = (target) => ({
	kind: "ownerOf",
	target
});
/**
* "The player who controls that identity" / "the player who controls the Power Stone" (docs/phase7-wave3.md §3.39):
* the players who control the cards `target` names, in player order. An encounter card is controlled by the scenario
* (RRG 1.8 "Ownership and Control", p. 31), so it names nobody. The Power Stone, read as "attached to your identity"
* (§4 Q11), is `controllerOf(each(query("identity", hasAttachment({ name: "Power Stone" }))))`.
*/
var controllerOf = (target) => ({
	kind: "controllerOf",
	target
});
/**
* "The next player" (RRG 1.8 "In Player Order", p. 24; docs/phase7-wave8.md §3.75): the next clockwise player after
* `player` who is still in the game, wrapping around the table. Nobody in a one-player game, where a card's "if there
* is more than 1 player in the game" keeps the effect from being reached.
*/
var nextAfter = (player) => ({
	kind: "nextAfter",
	of: player
});
/**
* "Any player whose alter-ego has the [MUTANT] trait" (X-Mansion, `mut_gen` 32049; docs/phase7-wave6.md §3.11): the
* players in `among` (default each player) for whom `predicate` holds, each read as `thatPlayer`:
* `playersWhere(hasTrait(identityOf(thatPlayer), "Mutant"))`. "You" inside the predicate stays the ability's
* controller.
*/
var playersWhere = (predicate, among) => ({
	kind: "where",
	predicate,
	...among ? { among } : {}
});
/** "This card" / the card's own name ("discard Charge", "heal 1 damage from her"). */
var self = { kind: "self" };
/** "Attached minion/enemy/ally". */
var host = { kind: "host" };
var theVillain = { kind: "villain" };
/**
* "Each of **those heroes**" in a response to `on.cardRevealedGranting(t, …)` (docs/phase7-wave10.md §3.16): the cards
* the revealed card's text gives the trait `t` to that are still in play, narrowed by `filter` (`query("hero")`). A
* card that already had the trait is among them (owner decision, question 12 = A, provisional).
*/
var grantedTo = (t, filter) => ({
	kind: "grantedTo",
	trait: t,
	...filter ? { filter } : {}
});
/**
* "The enemy leader" (docs/competitive-mode-plan.md §3.3): the leader the resolving player's team is fighting. In a
* cooperative game, the villain (MC56 p. 6; ruling of July 9, 2026 (3) answer 2), so a script writes the printed word
* and it reads as `theVillain` does.
*/
var enemyLeader = {
	kind: "leader",
	of: "enemy"
};
/**
* "Your leader": the leader the enemy team is fighting. No card in a cooperative game, where an effect aimed at it
* does nothing and the rest of the ability resolves (MC56 p. 6: "Do as much as you can."). A printed "Otherwise" is
* an `ifThen` on `refCount(yourLeader)`.
*/
var yourLeader = {
	kind: "leader",
	of: "yours"
};
/**
* "The defending character" of the enemy attack in progress (Energy Projectiles' boost, 07027), while it is in play.
* Empty for an undefended attack or outside an enemy attack. Works in a Boost ability, which has no triggering event.
*/
var defendingCharacter = { kind: "defendingCharacter" };
/** "The attacking enemy" from a trigger that is not the attack's own (Flow Like Water; docs/phase7-wave4.md §3.34). */
var attackingEnemy = { kind: "attackingEnemy" };
/**
* "That enemy" in a constant's "While [X] is attacking an enemy, … attached to that enemy" (Shark-Girl, `iceman` 46012):
* the character the attack in progress is against, read off the stack, so a constant can name it (`attackTarget()` is a
* slot only an `attack` effect binds). `attacker`: whose attack, default this card's own.
*/
var attackedBy = (attacker = { kind: "self" }) => ({
	kind: "attackedCharacter",
	attacker
});
/**
* The enemy whose activation (attack or scheme) is in progress, innermost first, while it is in play ("give him an
* additional boost card for this activation" only when he is the one activating). Works in a Boost ability.
*/
var activatingEnemy = { kind: "activatingEnemy" };
var theMainScheme = { kind: "mainScheme" };
/**
* "Your leader's main scheme" (Double Agent 56211, Spectacular! 56182, Neighborhood Hero 56183, Cloak 56194,
* Darkforce 56196): the main scheme of the game area your leader is in (MC56 p. 16). None in a cooperative game, where
* "your leader" cannot be resolved (MC56 p. 6).
*/
var yourLeadersMainScheme = {
	kind: "mainScheme",
	of: "yourLeader"
};
/**
* The central main scheme stage, outside every separate game area (docs/phase7-wave2.md §3.1): "place 1 set-aside
* Kang's Dominion facedown under stage 4A" while game areas are still split. Distinct from `theMainScheme`, which
* resolves inside the *current* context's own area.
*/
var centralMainScheme = {
	kind: "mainScheme",
	of: "central"
};
/**
* "Your main scheme" (Change of Venue, `fne` 60141; docs/phase7-wave11-scenarios.md §S3.2): with a main scheme per
* player, the one in your play area, also from a Boost ability on the villain (you are the defending or schemed-against
* player); in any other game, the main scheme.
*/
var yourMainScheme = {
	kind: "mainScheme",
	of: "yours"
};
/**
* "Each face down [card] under this stage/card" (Kang's Wrath 4A, 11013a): the cards tucked under what `of` names,
* still out of play (RRG 1.8 "Tuck", p. 45) — the `TargetRef` sibling of the `tuckedUnder` `CardSelector` (`dsl/
* effects.ts`), needed anywhere a ref is required (`revealCard`'s `cards`, above all) rather than a selector.
*/
var tuckedUnderRef = (of, filter) => ({
	kind: "tuckedUnder",
	of,
	...filter ? { filter } : {}
});
/**
* "Touched", wherever it is (docs/phase7-wave6.md §3.48): every card matching `q` in the game areas a "find" searches
* (RRG 1.8 "Find", p. 19), owned by `owner` when given, in search order (in play first, decks last). A read: it moves
* and shuffles nothing; the instruction "find X and …" is `findCard` (`dsl/effects.ts`).
*/
var find = (q, opts = {}) => ({
	kind: "find",
	query: q,
	...opts.owner ? { owner: opts.owner } : {}
});
/**
* "The chosen villain" (docs/phase7-shadowland.md §4.1): the villain card setup chose for a card-keyed villain choice
* (`GameState.chosenVillainId`), whether it is the villain or still set aside. Whisper in the Dark, "put the set-aside
* chosen villain into play", is `addVillain(chosenVillain)`. Nothing in a game without such a choice.
*/
var chosenVillain = find({ chosenVillain: true });
/** A player's identity, in whichever form it is ("you take 2 damage", "your hero", "Peter Parker"). */
var identityOf = (player = you) => ({
	kind: "identityOf",
	player
});
var yourIdentity = identityOf(you);
/** The card(s) bound to a slot by an earlier choice. */
var chosen = (slot) => ({
	kind: "slot",
	slot
});
/**
* "A card used to pay for [this card]" (Spectrum, `falcon` 53018; docs/phase7-wave9.md §3.46 (b)): the cards that paid
* for a play, the engine's slot `paid.cards`. Read by the played card's own abilities while its play resolves, and by
* an interrupt or response to the play (`when.youPlayCard`, `after.youPlayedCard`, …). They are the cards spent as
* cards: discarded from a hand (another player's too, for an alliance card), or spent from under a Resource Reserve
* (§3.46 (c)); a card in play whose "Resource" ability paid is not one here but in `paidInPlayCards`, a card whose
* every resource was overpaid is not one, and at a cost of 0 there is none. Each is read where it is now, usually a
* discard
* pile: count them with `refCount(paidCards)` or `countInRef`, read their icons with `totalPrintedResources`, choose
* among those still in a discard pile with `chooseCards(slot, zone("discard", eachPlayer, { filter: { inSlot: PAID_CARDS } }), …)`.
* Nothing paid, or the card was put into play without being played: the slot is empty.
*/
var paidCards = {
	kind: "slot",
	slot: PAID_CARDS_SLOT
};
/** The slot `paidCards` reads, for a query's `inSlot`. */
var PAID_CARDS = PAID_CARDS_SLOT;
/** The slot `paidInPlayCards` reads, for a query's `inSlot`. */
var PAID_IN_PLAY_CARDS = PAID_IN_PLAY_CARDS_SLOT;
/** The card that caused the triggering event ("that enemy" after it attacks). */
var eventSource = { kind: "eventSource" };
/**
* "The attacking enemy" / "that enemy" of a trigger whose event's source is the attacker (a defense, an attack's
* damage): `eventSource`, if it is an enemy. A friendly character's attack (Old Rivals) has none: "Gamora is not
* considered 'an enemy' during the attack … she's not a valid target for abilities that target enemies" (ruling Oct 26,
* 2023 (102)). "The attacking character" (Electrostatic Armor) is `eventSource`.
*/
var eventSourceEnemy = {
	kind: "eventSource",
	filter: { categories: ["enemy"] }
};
/**
* The character a card acts for (RRG 1.8 "You, Your", p. 49): `actingCharacter(eventSource)` is the character that
* caused the event, the identity for an event card, a resource or an upgrade on it; nobody for a support.
*/
var actingCharacter = (of) => ({
	kind: "actingCharacter",
	of
});
/** The card the triggering event happened to ("that minion", "the attacked enemy"). */
var eventTarget = { kind: "eventTarget" };
/**
* "The cards discarded" for an ability that answers one occurrence once (`EventPattern.together`, "After you discard
* cards, …"): the target of every triggering condition it answers, where `eventTarget` is only the first's.
*/
var eventTargetsTogether = chosen(TOGETHER_TARGETS_SLOT);
/** "Each enemy", "each hero", "each side scheme". */
var each = (q) => ({
	kind: "each",
	query: q
});
/** The card in play with this exact printed name. */
var named = (name) => ({
	kind: "named",
	name
});
/**
* "The X with the highest/lowest Y" (Mad Genius, Clash of the Titans, Time-Travel Hijinks' "the highest-cost card
* you control"): each candidate in `among` is measured once, with itself bound to `slot` (default `"candidate"`) so
* `measure` can read the candidate's own values. Ties resolve to every tied card by default (`ties: "all"`) since a
* ref is resolved with nobody to ask; an effect that needs exactly one breaks the tie itself (`bindTargets` this,
* then `chooseTarget({ inSlot })`). Several packs (`wave1/{gob,hlk,twc,bkw,drs}/local.ts`) carry an identical
* per-pack copy of this builder predating its centralization here — not deduplicated by this change, since doing so
* safely means touching every one of those packs' own files.
*
* `leavesPlay: true` when the effect it feeds makes the card leave play ("discard the lowest-cost upgrade you
* control"): a permanent card that ability cannot remove is not ranked, so the next card that fits is the one
* (RRG 1.8 "Permanent", p. 32).
*/
var superlative = (order, among, measure, opts = {}) => ({
	kind: "superlative",
	among,
	order,
	measure,
	...opts
});
/**
* `categories: []` means "not filtered by category at all" (`TargetQuery.categories` is optional; the engine's own
* `explainQuery`, `packages/engine/src/select.ts`, treats *any* array there — including an empty one — as an
* active filter, so an empty array would otherwise match nothing). `query([], { printedId })` (`campaigns/gmw.ts`'s
* `revealChallengeSideScheme`/headhunter-ladder queries, the only current callers) means "any category, but this
* exact printed card" — so an empty list is omitted here rather than sent through as a category filter that can
* never be satisfied.
*/
var query = (categories, rest = {}) => {
	const list = typeof categories === "string" ? [categories] : categories;
	return list.length === 0 ? rest : {
		categories: list,
		...rest
	};
};
/**
* "… at the mission", "… in the mission area" (MC45 p. 5; docs/phase7-wave8.md §3.33): `query("ally",
* inScenarioPlayArea("mission"))` is "an ally at the mission". Only cards in that in-play scenario area match, and this
* is how a query refers to a closed area: no other query matches a card there. Put it on the query itself, not inside
* `anyOf` or `not`.
*/
var inScenarioPlayArea = (name) => ({ inScenarioPlayArea: name });
/**
* "… with a printed cost of N or more": `query("event", printedCostAtLeast(3))` is "each event with a printed cost of
* 3 or more" (Practiced Maneuvers, `next_evol` 40194b, as a `costModifier`'s `appliesTo`). The upper bound has no
* builder: write `maxPrintedCost` in the same query, and the two select a band. The printed cost is compared, after
* the per player icon multiplies it and never after a cost modifier; a dash, an X and a card with no cost read as 0
* (see `TargetQuery.minPrintedCost`). docs/phase7-wave7.md §3.47.
*/
var printedCostAtLeast = (bound) => ({ minPrintedCost: bound });
/**
* "… that shares a trait with your hero" (Team-Building Exercise, `ant` 12024): `query(categories, sharesTraitWith(
* identityOf(you)))`. Both sides are read live through `traitsOf` — a granted trait counts on either end (RRG 1.8
* "Gains", p. 21) — and a ref naming nothing, or naming only trait-less cards, matches nothing (there is no trait
* to share). docs/phase7-wave2.md §20.1.
*/
var sharesTraitWith = (ref) => ({ sharesTraitWith: ref });
/**
* "… must share a trait with your hero" asked while the identity may be on its alter-ego side (MC45 p. 20's expert
* ally search at campaign setup): the printed traits of the hero side of `player`'s identity card, whichever side is
* up. `sharesTraitWith(identityOf(player))` reads the side that is up instead.
*/
var sharesTraitWithHeroOf = (player = you) => ({ sharesTraitWithHeroOf: player });
/**
* "… that can be attached to Deathlok" (`next_evol` 40025): `query("upgrade", canAttachTo(self))`, over cards anywhere
* (a discard pile, a hand). The card's own printed host decides, as when it is played: the hosts its "attach to" text
* allows, a "Max N per …" and a "cannot have attachments" rule included, and for an upgrade with no "attach to" text
* only its controller's identity. "You" in that text is the player who would control the card there (the host's
* controller, RRG 1.8 "Ownership and Control", p. 31). A ref naming several hosts matches a card that fits any of them.
* The `attach` effect does not check this itself (RRG 1.8 "Attach To", p. 8), so the choice has to.
*/
var canAttachTo = (host) => ({ canAttachTo: host });
/**
* "… an upgrade that can be attached to an ally" (Suit Up as corrected, `aoa` 45017; docs/phase7-wave8.md §3.59):
* `query("upgrade", canAttachToCategory("ally"))`. The upgrade's own printed "attach to" allows an ally, read from card
* data with no card in play consulted (§4.1 Q30 = A), so it matches with no ally in play; an upgrade with no "attach
* to" text (it goes by its controller's identity) does not. `canAttachTo(ref)` asks about named cards in play instead.
* Several categories are "any of them": "an upgrade in your hand that can attach to a minion or side scheme"
* (Contingency Planning, `fne` 60030; docs/phase7-wave11.md §3.11) is `canAttachToCategory("minion", "sideScheme")`.
*/
var canAttachToCategory = (...categories) => ({ canAttachToCategory: categories.length === 1 ? categories[0] : categories });
/**
* "… chooses 1 set-aside SPECIALIZATION upgrade and puts it into play under their control" (`x23` 43021), as a choice
* among the cards the unique rule lets enter play: `query("upgrade", { trait, ...canEnterPlay(thatPlayer) })`. A unique
* card that matches a card already in play "cannot be played or put into play" (RRG 1.8 "Unique Icon", pp. 45–46), so
* it is not offered; the engine decides with the checks `putIntoPlay` makes (`canBePutIntoPlay`: unique, "Max N per
* player", "cannot enter play", "[type] form only", an upgrade's legal host). The player is who puts it into play. A
* "Play under any player's control" card is offered when it could enter under any player, as the `putIntoPlay` lets
* them choose; pass `{ controllerStated: true }` when that `putIntoPlay` states the controller (it does then too).
*/
var canEnterPlay = (player, opts = {}) => ({
	canEnterPlay: player,
	...opts.controllerStated ? { canEnterPlayControllerStated: true } : {}
});
/**
* "Flip 1 PSI-ENERGY upgrade", "you may flip this card", as a choice among the cards that can be flipped:
* `query("upgrade", { trait: PSI_ENERGY, controller: "you", ...canFlip })`. A card a `cannotFlip` rule names is left
* out, so an optional ability whose only candidates cannot flip is not offered (docs/phase7-wave7.md §3.64).
*/
var canFlip = { canFlip: true };
/**
* "Each minion that shares a title with the top villain", "the minion with the same title as the villain":
* `query("minion", sharesTitleWith(villain))`. Titles only, each as the card shows it now (a villain's current side, a
* flipped card's other face); a subtitle is not read, a parenthetical is part of the title, a facedown card has no
* title, and a card shares a title with itself. A ref naming several cards matches a card sharing a title with any of
* them; a ref naming nothing matches nothing. For "does not share a title with", wrap it in `notMatching`.
* docs/phase7-wave7.md §3.8.
*/
var sharesTitleWith = (ref) => ({ sharesTitleWith: ref });
/**
* "The [PRELATE] minions are found on the reverse sides of the [OVERSEER] minions" (MC45 p. 14): the card that is the
* other face of a card the ref names, as a card of its own (`otherFaceId`), wherever it is:
* `encounterSetAside(query("minion", otherFaceOf(each(OVERSEER_AT_THE_MISSION))))`. docs/phase7-wave8.md §3.46.
*/
var otherFaceOf = (ref) => ({ otherFaceOf: ref });
/**
* The negation of a query filter, for one with no `without…` sibling: "a minion that does not share a title with a
* card in play" is `query("minion", notMatching(sharesTitleWith(each(…))))`. The categories stay outside, so they still
* narrow the candidates. (`not` is the `Predicate` negation; this is the `TargetQuery` one.) docs/phase7-wave7.md §3.8.
*/
var notMatching = (excluded) => ({ not: excluded });
/**
* "A character that can be given a [stunned / confused / tough] status card": one given to it now would be placed,
* which is the check the give itself makes (RRG 1.8 "Status Cards", p. 41: one of each type, a second stunned or
* confused for steady, none of those for stalwart or under a "cannot be stunned" rule, a `statusLimit` for tough). A
* target is valid only if the ability can affect it (RRG 1.8 "Target", p. 42), so an encounter card's "choose: •
* Confuse a character you control. • …" uses it as the TARGET filter, not a `when` gate: `chooseTarget("target",
* query("character", { controller: "you", ...canTakeStatus("confused") }))`, and the engine bars the option when no
* character qualifies (`optionLacksValidTarget`, p. 12; owner 2026-10-20 revising wave 7 Q8). For "that cannot take
* one", wrap it in `notMatching`. docs/phase7-wave7.md §3.11.
*/
var canTakeStatus = (status) => ({ canTakeStatus: status });
/**
* "… a card from the [X] Nemesis set" (Yellowjacket's Plan, `ant` 12029): `query(categories, encounterSetOf(self))`
* — every printed "a card from the <X> set" in cycle 1 sits on a card that is itself a member of that set, so
* `self` says it without naming the set anywhere in `@mc/cards`. Reads `encounterSetIds` off card data, so it
* matches wherever the card is (deck, discard, set aside, in play). docs/phase7-wave2.md §20.2.
*/
var encounterSetOf = (ref) => ({ encounterSetOf: ref });
/**
* "Each card of the chosen type" (Psychic Override, `next_evol` 40178; docs/phase7-wave7.md §3.33): the card's type
* is the one `chooseCardType(bind)` bound earlier in the same ability. `handCountOf(you, ofChosenCardType("type"))`.
*/
var ofChosenCardType = (bind) => ({ cardTypeIs: { chosen: bind } });
/** "Each card … that is not of that type": every card the chosen type does not match. */
var notOfChosenCardType = (bind) => ({ not: ofChosenCardType(bind) });
/**
* "… an event that belong's to the same classification as that character (identity-specific, aspect, or basic)"
* (Superpower Adaptation, `rogue` 38009): `query("event", sameClassificationAs(host))`. RRG 1.8 "Classifications"
* (p. 12): an identity is identity-specific, the five aspects are one classification (docs/phase7-wave6.md §4.1 Q29),
* encounter cards have none of the three. Read off card data, so it matches wherever the card is. §3.51.
*/
var sameClassificationAs = (ref) => ({ sameClassificationAs: ref });
/**
* "An identity-specific ally" (Sidekick's host, `aoa` 45015; docs/phase7-wave8.md §3.53) as a query:
* `query("ally", ofClassification("identitySpecific"))`. RRG 1.8 "Classifications" (p. 12), read off card data like
* `sameClassificationAs`: a card of any identity's set, whoever controls it; the five aspects are one "aspect".
*/
var ofClassification = (classification) => ({ classification });
/**
* "An enemy whose SCH is less than Mirage's THW" (Mirage, `storm` 36015): `query("enemy", statCompare("sch", "lt",
* statOf(self, "thw")))`. The card's current stat (or `{ printed: true }`, its printed one) against a value re-read
* every check; a card with no stats never matches, a dash reads 0 (RRG 1.8 "Dash (Value)", p. 15).
*/
var statCompare = (stat, op, against, opts = {}) => ({ statCompare: {
	stat,
	op,
	value: amount(against),
	...opts.printed ? { printed: true } : {}
} });
/**
* "Search the 'Sinister Assault' (158-163) modular set" (MC27 p. 17): the encounter set named by id, for a campaign
* instruction that has no card of that set to point `encounterSetOf` at. Matches wherever the card is.
*/
var inEncounterSet = (setId) => ({ inEncounterSet: setId });
/**
* "An ally **with a weapon attachment upgrade**" (Target Practice, `stld` 17017; docs/phase7-wave3.md §3.40): a query
* fragment matching a card that has at least one attachment matching `q` — `query("ally", hasAttachment(query(
* "upgrade", { trait: WEAPON })))`. The other direction of `host`.
*/
var hasAttachment = (q) => ({ hasAttachment: q });
/**
* "A facedown energy form upgrade" (Spectrum's Energy Transformation, `mts` 21001a): a query fragment for a card printing
* the form keyword of `formType` on either face, read even while it is facedown (docs/phase7-wave4.md §3.1) —
* `query("upgrade", printedForm("energy"), { facedown: true, controller: "you" })`.
*/
var printedForm = (formType) => ({ printedForm: formType });
/**
* "An attachment with the text 'Hero Action' or 'Hero Response'" (Electromagnetic Blast, `magneto` 49008;
* docs/phase7-wave8.md §3.77): `query("attachment", printsAbility(["action", "response"], "hero"))`. A query fragment
* for a card whose own printed ability list has a triggered ability with one of those labels, read through the
* registry: a blank text box does not hide it and a granted ability does not add to it (`abilityTiming` is the reading
* of the abilities a card has now). The label is whole: "Action" with no form, "Hero Interrupt" and a Forced Response
* do not match.
*/
var printsAbility = (kinds, form) => {
	if (kinds.length === 0) throw new Error("printsAbility needs at least one ability kind");
	return { printsAbility: {
		kinds: [...kinds],
		form
	} };
};
/**
* "If the discarded card has a 'Boost' ability" (Sidewinder 62033; docs/phase7-wave11-hero-packs.md H3.21): a query
* fragment for a card that prints one, read from the card data wherever it is. The printed boost-area star (RRG 1.8
* "Boost, Boost Icon", p. 11), less a card whose star stands for a Boost another card grants (Purple Man's set,
* `boostGrantedBy`): a granted Boost is not printed text. For the star itself, `{ starIcon: true }`.
*/
var hasPrintedBoostAbility = { printsBoostAbility: true };
/**
* "Each **boost card** from the Purple Man encounter set gains: '[star] Boost: …'" (60097–60099;
* docs/phase7-wave11-scenarios.md §S3.6) → `constant(gainsAbility(GRANTED_BOOST_ID, { to: boostCardsFromSet(id) }))`,
* the granted ability a `boost` trigger: a card in an enemy's boost area of that encounter set, read as it is turned
* faceup. The same cards in play, in a deck or in a discard pile are not boost cards and gain nothing.
*/
var boostCardsFromSet = (setId) => ({
	boostCard: true,
	inEncounterSet: setId
});
/**
* "Each Spell card in your play area" (Ebony Maw I–III, `mts` 21071–21073): a query fragment for cards in that player's
* play area, controlled by them or not (docs/phase7-wave4.md §3.16).
*/
var inPlayAreaOf = (player = you) => ({ inPlayAreaOf: player });
/**
* RRG 1.8 "Encounter Card" (p. 17): "There are eight encounter card types" — villain, main scheme, side scheme, minion,
* treachery, attachment, environment and obligation — controlled by no player. "Each encounter card gains peril" (The
* One with the Breakup, `mojo` 39064) is `gainsKeyword({ name: "peril" }, ENCOUNTER_CARD)`; "each other encounter card
* gains incite 1" (Dial M for Mojo, 39035) adds `{ self: false }`. A keyword grant over it also reaches a card while it
* is being revealed, before it is in play, and a villain's new face (docs/phase7-wave6.md §3.65; FAQ #35, RRG 1.8 p. 64).
*/
var ENCOUNTER_CARD_CATEGORIES = [
	"villain",
	"mainScheme",
	"sideScheme",
	"minion",
	"treachery",
	"attachment",
	"environment",
	"obligation"
];
var encounterCard = (rest = {}) => query(ENCOUNTER_CARD_CATEGORIES, {
	controller: "encounter",
	...rest
});
encounterCard();
/**
* "A player side scheme" / "an encounter side scheme" by card type, not by controller (`TargetQuery playerSideScheme`;
* RRG 1.8 "Player Side Scheme", p. 34): a player side scheme no player controls (the NeXt Evolution campaign's, one in
* a scenario play area) is still a player side scheme, and `controller: "encounter"` would count it as an encounter
* one. Spread `{ ...PLAYER_SIDE_SCHEME, withoutKeyword: "permanent" }` or `query("sideScheme", { playerSideScheme:
* false, … })` for more.
*/
var PLAYER_SIDE_SCHEME = query("sideScheme", { playerSideScheme: true });
var ENCOUNTER_SIDE_SCHEME = query("sideScheme", { playerSideScheme: false });
/** "Friendly character": any identity or ally (every player's, RRG "Friendly"). */
var FRIENDLY_CHARACTER = query(["identity", "ally"]);
/** "Your hero": your identity while it is in hero form. */
var YOUR_HERO = query("hero", { controller: "you" });
/** "You" as a card: your identity in either form. */
var YOUR_IDENTITY = query("identity", { controller: "you" });
/**
* The names a Team-Up card's own keyword prints ("Team-Up (Groot and Rocket Raccoon)"), read from the card data so a
* script never repeats them: `index` 0 or 1 is one of the two, absent is both.
*/
var teamUpNames = (index) => ({
	teamUpOf: self,
	...index === void 0 ? {} : { index }
});
/**
* "Groot" / "Cyclops and Phoenix" on a Team-Up card, as a query: the friendly character (identity or ally, whoever
* controls it) showing that title — an identity by its faceup side only (RRG 1.8 "Identity", p. 23), an ally by its
* title or subtitle (RRG 1.8 "Team-Up", p. 43). `index` picks name 0 or 1 of the keyword; absent matches either.
*/
var teamUpCharacter = (index) => query(["identity", "ally"], { titled: teamUpNames(index) });
/**
* "Ready Cyclops and Phoenix" / "place 2 growth counters on Groot" / "Heal 3 damage each from Gwen Stacy and Miles
* Morales": every friendly character the Team-Up card names (`index`: just one of them), as a ref.
* "X is the total ATK of Colossus and Wolverine" is `sum(statOf(teamUpCharacters(0), "atk"), statOf(
* teamUpCharacters(1), "atk"))`.
*/
var teamUpCharacters = (index) => each(teamUpCharacter(index));
/**
* "A Rocket Raccoon upgrade" / "a Cyclops card": a card of the identity-specific set of the identity the Team-Up card
* names, whoever controls it (RRG 1.8 "Identity-Specific Card", p. 23). A query fragment: `query("upgrade",
* ofTeamUpSet(1))`, `ofTeamUpSet(0)` over a `zone("discard", you, …)` for "a Cyclops card from your discard pile".
*/
var ofTeamUpSet = (index) => ({ identitySetTitled: teamUpNames(index) });
/**
* "An ally named by that card's Team-Up keyword" (Dynamic Duo 62022; docs/phase7-wave11-hero-packs.md H3.20): a query
* fragment for a character named by the Team-Up keyword of the card(s) `of` names, usually a card a search bound
* earlier in the same ability (`chosen("teamUp")`), not this card. Read wherever both cards are, so it filters a deck
* and discard pile search: an ally matches by its title or subtitle (RRG 1.8 "Team-Up", p. 43), Iron Fist 62012
* (subtitle Danny Rand) for "Team-Up (Iron Fist and Luke Cage)". With nothing bound it names no one and matches
* nothing. `index` picks one of the keyword's two names. `zone(["deck", "discard"], you, { filter: query("ally",
* namedByTeamUpOf(chosen("teamUp"))) })`.
*/
var namedByTeamUpOf = (of, index) => ({ titled: {
	teamUpOf: of,
	...index === void 0 ? {} : { index }
} });
/** "A Team-Up card": a query fragment for a card with the Team-Up keyword (RRG 1.8 "Team-Up", p. 43). */
var TEAM_UP_CARD = { withKeyword: "teamUp" };
/** A character named by a title written out, for a card that names one without the Team-Up keyword. */
/**
* "A friendly character of your choice" as the new target of the player attack in progress (`retargetPlayerAttack`;
* docs/phase7-wave7.md §3.66): every identity and ally in play that can take that attack's damage (RRG 1.8 "Target",
* p. 43; ruling Mar 19, 2026 (2)), the attacker and other players' characters included (§4.1 Q40).
*/
var CAN_TAKE_THIS_ATTACK = {
	...FRIENDLY_CHARACTER,
	canTakeAttackInProgress: "player"
};
/**
* "A resource of the named type" (docs/phase7-wave7.md §3.66): a card with a printed icon of `type`, the reading of a
* printed wild icon said each time. `"anyType"`: a wild icon is a resource of whatever type was named (§4.1 Q40 = B).
* `"ownType"`: a wild icon is only wild (RRG 1.8 "Wild Resource", p. 48), which is `{ printedResource: type }`.
*/
var hasNamedResource = (type, wild) => ({ printedResourceNamed: {
	type,
	wild
} });
var titled = (...names) => query(["identity", "ally"], { titled: { names } });
/** `ofTeamUpSet`'s written-out form: "a <name> card" by identity title. */
var ofIdentitySetTitled = (...names) => ({ identitySetTitled: { names } });
var TRAIT = {
	AERIAL: trait("Aerial"),
	TECH: trait("Tech"),
	DRONE: trait("Drone"),
	HYDRA: trait("Hydra"),
	BLACK_PANTHER: trait("Black Panther"),
	MASTERS_OF_EVIL: trait("Masters of Evil")
};
var amount = (value) => typeof value === "number" ? {
	kind: "const",
	value
} : value;
/** "N [per_hero]" (plus an optional flat base). */
var perHero = (perPlayer, base = 0) => ({
	kind: "perPlayer",
	base,
	perPlayer
});
/**
* The group whose game area this is; inside an `inGroup` block, the group the block is resolving in ("their Avatar of
* Loki villain", "their group"; docs/phase7-wave9.md §3.67).
*/
var thisGroup = "self";
/** The group `chooseGroup(bind)` bound: "Choose a group in your pod, then … **their** …". */
var chosenGroup = (bind = "group") => ({ var: bind });
/**
* "The number of players in their group" (the Fading Figments, `tt` 55029b–55032b; docs/phase7-wave9.md §3.67). Write
* it inside the `inGroup` block with the default `thisGroup`, so it is read where the counters land:
* `inGroup(chosenGroup(), addCounters(…, "synergy", groupPlayerCount()))`.
*/
var groupPlayerCount = (group = thisGroup) => ({
	kind: "groupPlayerCount",
	group
});
/** A number bound by a cost or an earlier effect (`paid.energy`, `<bind>.amount`, `self.counters.energy`, …). */
var varOf = (name) => ({
	kind: "var",
	name
});
/**
* A number recorded per card: `varFor("removed.amount", chosen("affected"))` is how many counters
* `removeEachCounterFrom(…, { bind: "removed" })` removed from that card (summed when `of` names several).
*/
var varFor = (name, of) => ({
	kind: "var",
	name,
	of
});
var statOf = (of, stat) => ({
	kind: "stat",
	of,
	stat
});
/**
* A character's printed stat (RRG 1.8 "Printed", p. 35), modifiers ignored; a "—" or star reads 0: "where X is that
* minion's printed SCH" (Marvel Girl, 34015) is `printedStatOf(chosen("minion"), "sch")` (docs/phase7-wave6.md §3.33).
*/
var printedStatOf = (of, stat) => ({
	kind: "stat",
	of,
	stat,
	printed: true
});
/**
* A character's base stat (RRG 1.8 "Base Value", p. 10): printed, or what a "has a base … of" ability defines, with no
* other modifier. "Copies the base ATK and THW" of an ally whose star is defined by its text reads that definition
* (ruling January 17, 2026 - Ruling 1; docs/phase7-wave7.md §3.25).
*/
var baseStatOf = (of, stat) => ({
	kind: "stat",
	of,
	stat,
	base: true
});
/** "The total ATK of those allies" (Mass Attack, `mts` 21016): the stat summed over every card `of` names (§3.41). */
var totalStatOf = (of, stat) => ({
	kind: "stat",
	of,
	stat,
	total: true
});
var countOf = (q) => ({
	kind: "count",
	query: q
});
/**
* The total of several values: "for each ally and Persona support in play" (Generation Why?) →
* `sum(countOf(query("ally")), countOf(query("support", { trait: PERSONA })))`. Use it when one query can't say it:
* a query's `trait` applies to every category it lists.
*/
var sum = (...values) => ({
	kind: "sum",
	values: values.map(amount)
});
/** "N per hero for each X": the product of values read now (Hela, `mts` 21136a; docs/phase7-wave4.md §3.47). */
var product = (...values) => ({
	kind: "product",
	values: values.map(amount)
});
/** How many different cards a ref names, wherever they are, with no query asked of them. */
var refCount = (of) => ({
	kind: "refCount",
	of
});
/**
* "The number of cards tucked under [card]" (Med Lab, `rogue` 38028: "(Limit 1 ally at a time.)"): the count of
* `tuckedUnderRef(of, filter)`. Tucked cards are out of play (RRG 1.8 "Tuck", p. 45), so `countOf` cannot see them.
*/
var tuckedCount = (of = self, filter) => refCount(tuckedUnderRef(of, filter));
/**
* "For each tough status card on Colossus" (Titanium Muscles, `mut_gen` 32005; docs/phase7-wave6.md §3.78): how many
* `status` cards are on the card(s) `of` names (their total when it names several). `hasStatus` only says whether
* there is one; Colossus can hold two tough status cards.
*/
var statusCount = (status, of = yourIdentity) => ({
	kind: "statusCount",
	of,
	status
});
/**
* How many of a bound-slot's cards match a query, wherever they are (unlike `countOf`, not restricted to in play):
* "for each treachery looked at this way" (Falcon: `countAmong(chosen("looked"), query("treachery"))`).
*/
var countAmong = (cardsRef, q) => ({
	kind: "countInRef",
	cards: cardsRef,
	query: q
});
/**
* "Where X is equal to the villain's stage number" (Death from Above, Wicked Ambitions, Regenerative Healing,
* Muster Courage, Running Interference, United We Stand, Browbeat): `of` defaults to the active villain. Several
* packs (`wave1/gob/local.ts` first) carried an identical per-pack copy of this builder predating its
* centralization here, the same situation `superlative`/`printedCostOf` were in.
*/
/** A villain's "Activation Order X" (The Sinister Six; docs/phase7-wave5.md §3.1): the `superlative` measure. */
var activationOrderOf = (of) => ({
	kind: "activationOrder",
	of
});
var villainStageNumberOf = (of) => ({
	kind: "villainStageNumber",
	...of ? { of } : {}
});
var damageOn = (of) => ({
	kind: "damage",
	of
});
var threatOn = (of) => ({
	kind: "threat",
	of
});
/**
* "X is equal to the main scheme's current stage number" (Collector I/II, `gmw` 16080a/16081a): the central main
* scheme's own stage number, as it reads now. The `villainStageNumberOf` sibling above.
*/
var mainSchemeStageNumber = { kind: "mainSchemeStageNumber" };
/**
* "For each acceleration token on the main scheme" (docs/phase7-wave7.md §3.76): `accelerationTokensOn(theMainScheme)`;
* "on it" for an attachment is `accelerationTokensOn(host)`. Tokens only, never acceleration icons (RRG 1.8
* "Acceleration Token", p. 5), and only those on the cards named.
*/
var accelerationTokensOn = (on) => ({
	kind: "accelerationTokens",
	on
});
/**
* "For each [crisis], [acceleration], [amplify], and [hazard] in play" (docs/phase7-wave7.md §3.77): every such icon
* cards in play show, or only the listed types ("if [crisis] is on 1 or more cards in play" is
* `valueAtLeast(encounterIconsInPlay(["crisis"]), 1)`). Acceleration tokens are not icons.
*/
var encounterIconsInPlay = (icons) => ({
	kind: "iconsInPlay",
	...icons ? { icons } : {}
});
var boostIconsOn = (of) => ({
	kind: "boostIcons",
	of
});
/**
* "X equals the PINK BUBBLES you control" (custom content): the abilities tagged `tag` (`tagged(...)`) on the cards in
* play `cards` matches (absent: every card in play), each counted: `taggedAbilitiesOn("pinkBubble", { controller:
* "you" })`. Live, so a blanked text box counts none. Engine `ValueSpec taggedAbilities`.
*/
var taggedAbilitiesOn = (tag, cards) => ({
	kind: "taggedAbilities",
	tag,
	...cards ? { cards } : {}
});
/**
* "Cards with a PINK BUBBLE" (custom content): a query fragment for a card that has an ability tagged `tag`, read live
* (in hand: its printed ones): `query(["upgrade", "support", "ally"], hasTaggedAbility("pinkBubble"))`. Engine
* `TargetQuery hasTaggedAbility`.
*/
var hasTaggedAbility = (tag) => ({ hasTaggedAbility: tag });
/** The star icons (★) in the boost areas of the cards `cards` names: 1 for each card that prints one. */
var starIconsOn = (cards) => ({
	kind: "starIcons",
	cards
});
/**
* "For each icon (★ and boost) in [that card]'s boost area" (Talon Line, `falcon` 53012; docs/phase7-wave9.md §3.43):
* the boost icons and the star of the cards `cards` names, read from the cards where they are now. A star is counted
* apart from the boost icons (RRG 1.8 "Boost, Boost Icon", p. 11), so this is their sum.
*/
var boostAreaIconsOn = (cards) => sum(boostIconsOn(cards), starIconsOn(cards));
/**
* "For each printed icon (★ and boost) in [that card]'s boost area" (Up, Up, and Away, `falcon` 53005;
* docs/phase7-wave9.md §3.44): as `boostAreaIconsOn`, with the boost icons the card prints and no modifier ("this card
* gets +1 boost icon if …", an amplify icon). A star is printed or it is not.
*/
var printedBoostAreaIconsOn = (cards) => sum({
	kind: "boostIcons",
	of: cards,
	printed: true
}, starIconsOn(cards));
var remainingHpOf = (of) => ({
	kind: "remainingHp",
	of
});
/**
* A card's hit points, its modified maximum whatever damage it has (`ValueSpec hitPoints`): "heal it to 1 remaining hit
* point" (Valkyrie 62014) heals `damage(of)` minus (`hitPointsOf(of)` minus 1).
*/
var hitPointsOf = (of) => ({
	kind: "hitPoints",
	of
});
/**
* "A minion with fewer remaining hit points than M" (M, `magneto` 49012): `query("minion", remainingHpCompare("lt",
* remainingHpOf(self)))`. The card's remaining hit points against a value re-read every check; a card with no hit
* points never matches.
*/
var remainingHpCompare = (op, against) => ({ remainingHpCompare: {
	op,
	value: amount(against)
} });
/** A card's own printed resource cost (0 for a card that prints none): "the highest-cost card you control". */
var printedCostOf = (of) => ({
	kind: "printedCost",
	of
});
/**
* A character's printed hit points (RRG 1.8 "Printed", p. 35): "Play only if your identity has at least 14 printed hit
* points" is `playOnlyIf(valueAtLeast(printedHpOf(yourIdentity), 14))` (Limitless Stamina, `spdr` 31023).
*/
var printedHpOf = (of) => ({
	kind: "printedHp",
	of
});
/**
* "X is the numeral in [the villain]'s printed hit point value" (The Age of Apocalypse 1B, The Apocalypse Solution;
* docs/phase7-wave8.md §3.19): the number printed before the per player icon, from the villain's current stage, not
* scaled by the number of players and never modified. 9 for a printed 9[per_hero].
*/
var printedHpNumeralOf = (of) => ({
	kind: "printedHp",
	of,
	numeral: true
});
var countersOn = (of, counterType) => ({
	kind: "counters",
	of,
	counterType
});
/**
* "The Board Member environment with the fewest secret counters" (S.H.I.E.L.D. Agent 50172, Zemo's Sword 50170, `aos`;
* docs/phase7-wave9.md §3.27): `superlative` measured by each candidate's counters of `counterType` (`"any"`: of any
* type). A card holding none counts as 0, so it is the fewest. Ties resolve to every tied card, as any `superlative`:
* bind it and let the right player pick, `bindTargets("tied", withFewestCounters(each(BOARD_MEMBERS), "secret"))` then
* `chooseTarget("board", { inSlot: "tied" }, { chooser: firstPlayer })` on an encounter card (RRG 1.8 "First Player",
* p. 19).
*/
var withFewestCounters = (among, counterType, opts = {}) => superlative("lowest", among, countersOn(chosen("candidate"), counterType), opts);
/** "For each different resource type discarded this way" (wild counts as its own type). */
var resourceTypesOf = (cardsRef) => ({
	kind: "resourceTypes",
	cards: cardsRef
});
/**
* "For each different aspect discarded this way (Aggression, Justice, Leadership and Protection)" (Karmic Blast, Cosmic
* Awareness, Regeneration Cycle, `mts`; docs/phase7-wave4.md §3.12).
*/
var distinctAspectsOf = (cardsRef) => ({
	kind: "distinctAspects",
	cards: cardsRef
});
/**
* "For each different Trait on friendly characters in play" (Strength in Diversity 53019; docs/phase7-wave9.md §3.48):
* the number of different traits among the cards named, each read as it is now (gained traits included).
*/
var distinctTraitsOf = (cardsRef) => ({
	kind: "distinctTraits",
	of: cardsRef
});
/** "That damage" / "it" in an interrupt: the triggering event's amount. */
var eventAmount = { kind: "eventAmount" };
var eventResult = (key, of) => of === void 0 ? {
	kind: "eventResult",
	key
} : {
	kind: "eventResult",
	key,
	of
};
/**
* "[The enemy's] total ATK for that attack" (Exodus, `magneto` 49028): the enemy attack being answered, its ATK with
* modifiers, "+N ATK for this attack" and the boost icons counted, before the defender's DEF. Read on an
* `enemyAttacks` response; `eventResult("damage")` is what the attack dealt after DEF.
*/
var attackTotalAtk = eventResult(TOTAL_ATK_RESULT);
/**
* "Your DEF for that attack" (Redirection Mastery, `iron_fist` 64018): the defending hero's DEF the enemy attack's
* damage step subtracted for a basic defense, every modifier included (engine `DEFENDER_DEF_RESULT`). Read on a
* `defends` / `exactlyDefends` response; 0 for an attack no hero basically defended.
*/
var defenderDefForAttack = eventResult(DEFENDER_DEF_RESULT);
/**
* "For each point of excess damage dealt to that enemy by that attack", for a card ruled to count the damage **dealt**.
* No card reads it now: Prince of Power (`hercules` 59017), which did under February 8, 2026 - Ruling 2 and owner answer
* 31B, counts the damage taken since RRG 1.8 p. 31 superseded that ruling (the user's order of rules authority, 2026-10-16).
* the amount the attack dealt beyond the enemy's remaining hit points, before a reduction of the damage it takes, a
* tough status card or a prevention (engine `excessAsDealtOf`). Read on an `after.attacks` response. Every other
* "excess damage" reads `eventResult("excessDealt")` / `varOf("<bind>.excessDealt")`, the excess of the damage taken
* that overkill spills (RRG 1.8 "Overkill", p. 31): do not use this one without a ruling for the card.
*/
var attackExcessAsDealt = eventResult(EXCESS_AS_DEALT_RESULT);
/**
* "Each point of damage dealt by this attack", read on a response to the attack as a whole ("after X attacks [you]"):
* the damage it dealt to the attacked characters plus what its overkill spilled (RRG 1.8 "Overkill", p. 31: "considered
* damage from an attack"), damage a tough status card or a prevention stopped included (dealt, not taken: RRG 1.8
* "Damage", p. 14). `eventResult("damage")` is the attacked characters' damage taken alone, the per-character amount an
* "attacks and damages" condition reads (ruling January 11, 2026 (2)).
*/
var attackDamageDealt = eventResult(ATTACK_DAMAGE_RESULT);
var handSizeOf = (player = you, printed = false) => printed ? {
	kind: "handSize",
	player,
	printed
} : {
	kind: "handSize",
	player
};
/**
* "The cards in your hand" as a count (distinct from `handSizeOf`, the max-hand-size *stat*): "half of the cards in
* your hand, rounded down" (Man Out of Time). An optional `filter` counts only the hand cards matching it: "the
* number of identity-specific cards in the engaged player's hand" (Evil Doppelgänger) is
* `handCountOf(engagedPlayerOf(self), { identitySetOf: eachPlayer })` (docs/phase7-wave5.md §4.1 Q69).
*/
var handCountOf = (player = you, filter) => ({
	kind: "handCount",
	player,
	...filter ? { filter } : {}
});
/**
* The cards in a player's hand, deck or discard pile (or several of them as one pool), optionally only those matching
* `filter`: what a `zone(zone, player, { filter })` selector would name, as a number. "Tuck 1 event with a printed
* [energy] resource from your discard pile" (Wonder Fans, `wonder_man` 58007) can be done while
* `valueAtLeast(zoneCountOf("discard", you, query("event", { printedResource: "energy" })), 1)`, which is the `when:`
* of that option (RRG 1.8 "Choose (Option)", p. 12). `exists` and `countOf` read cards in play and cannot see these
* zones; `handCountOf` and `deckCountOf` are the one-zone forms that came first. With a filter on a deck it reads
* cards no player may look at: use it there only where the text has the deck searched.
*/
var zoneCountOf = (zone, player = you, filter) => ({
	kind: "zoneCount",
	zone,
	player,
	...filter ? { filter } : {}
});
/**
* "X is the number of cards of the most common type in your hand" (Stryfe, `next_evol`; docs/phase7-wave7.md §3.32):
* the size of the largest group of cards in that player's hand sharing one of the six player card types MC40 p. 18
* lists (ally, event, player side scheme, resource, support, upgrade); an encounter card held in hand is not counted
* (§4.1 Q18 = B). "Each player places X threat … in their hand" is `mostCommonHandTypeCount(thatPlayer)` inside
* `forEachPlayer`; "at least 3 cards of the same type in their hand" is `valueAtLeast(mostCommonHandTypeCount(p), 3)`.
*/
var mostCommonHandTypeCount = (player = you) => ({
	kind: "largestHandTypeGroup",
	player
});
/**
* "The cards in a player's deck" as a count — the player deck only, never a separate deck. The sibling of
* `handCountOf`, and what "the top half of their deck" is measured from: `zone("deck", p, { top: scaled(
* deckCountOf(p), { divide: { by: 2, round: "down" } }) })`. Rounding is the caller's, and required: RRG 1.8
* "Modifiers" (p. 29) rounds fractional values up unless the text prints otherwise.
*/
var deckCountOf = (player = you) => ({
	kind: "deckCount",
	player
});
/**
* The cards in `player`'s separate deck `name` (the deck only, never its discard pile): 0 for a deck the player does
* not have. `valueAtLeast(separateDeckCountOf("Labor"), 1)` is "the labor deck has a card to reveal"
* (docs/phase7-wave10-hero-packs.md H3.2).
*/
var separateDeckCountOf = (name, player = you) => ({
	kind: "deckCount",
	player,
	separateDeck: name
});
/**
* "For each facedown encounter card in front of you" (Star-Lord's own kit, `stld`: Gutsy Move, Sliding Shot, Jet
* Boots, Star-Lord's Helmet; docs/phase7-wave3.md §3.10): the count of encounter cards the interrupt-time cost
* `AbilityCost.dealEncounterCards` (§3.20) has dealt a player, read live wherever it's needed.
*/
var dealtEncounterCount = (player = you) => ({
	kind: "dealtEncounterCount",
	player
});
/**
* The cards in a scenario out-of-play area, optionally filtered: "if there are at least 5 cards in The Collection"
* (The Grand Collection 1B), "for each card in The Collection" (Collector III). docs/phase7-wave3.md §3.14.
*/
var scenarioAreaCount = (name, filter) => ({
	kind: "scenarioAreaCount",
	name,
	...filter ? { filter } : {}
});
/**
* How many cards a hidden pile holds (docs/phase7-wave9.md §3.29 (a)): the size of an envelope is open though its
* cards are not. "If the S.H.I.E.L.D. envelope is not empty" is `valueAtLeast(hiddenPileCount("shield"), 1)`.
*/
var hiddenPileCount = (pile) => ({
	kind: "hiddenPileCount",
	pile
});
/**
* "The accused" (The Accusation 2B, `aos` 50168b; docs/phase7-wave9.md §3.29 (b)): the board member of the row the
* players accused, on either face. `each(theAccused)`; no card before `accuse` has resolved.
*/
var theAccused = { accusation: "accused" };
/**
* "The mole" (Fighting Zemo 3B, `aos` 50169b; docs/phase7-wave9.md §3.29 (b)): the board member the hidden pile named,
* on either face. `flipCard(each(theMole), …)`; no card before `identifyMole` has resolved. Read from the game's state,
* so a later stage's ability names the same card.
*/
var theMole = { accusation: "mole" };
/**
* "For each guess you got wrong" (The Accusation 2B, `aos` 50168b; MC50 p. 19): how many of the four guesses (means,
* motive, opportunity, board member) differ from the mole's, 0 to 4; 0 before `identifyMole` has resolved.
*/
var accusationWrongGuesses = { kind: "accusationWrongGuesses" };
/**
* "If not playing campaign mode" / "(1 card instead in campaign mode)" (Zemo's Manipulations, `aos` 50167a/b; MC50
* pp. 18 and 19; docs/phase7-wave9.md §3.75): the game is a scenario of a campaign. Negate it with `not(inCampaign)`.
*/
var inCampaign = { kind: "inCampaign" };
/** "If you accused the wrong board member" (The Accusation 2B, `aos` 50168b); false before `identifyMole` has resolved. */
var accusedWrong = { kind: "accusedWrong" };
/**
* The cards in the victory display, optionally filtered: "Play only if there is a side scheme in the victory display"
* (Mission Planning, Critical Hit) is `playOnlyIf(valueAtLeast(victoryDisplayCount(query("sideScheme")), 1))`.
* docs/phase7-wave3.md §3.42.
*/
var victoryDisplayCount = (filter) => ({
	kind: "victoryDisplayCount",
	...filter ? { filter } : {}
});
/** "The victory condition" (All Hail King Loki 1B): `Scenario.victoryCondition` for the modes played (§3.7 of wave 4). */
var victoryCondition = { kind: "victoryCondition" };
/**
* How many modular encounter sets are still set aside: Wheel of Genres (`mojo` 39026a), "if there are no set-aside
* modular encounter sets remaining" → `valueEquals(setAsideModularSetCount, 0)` (docs/phase7-wave4.md §3.18).
*/
var setAsideModularSetCount = { kind: "setAsideModularSetCount" };
/**
* Arithmetic: "2 damage for each counter (to a maximum of 10)" → `scaled(counters, { times: 2, max: 10 })`;
* "half of the cards in your hand, rounded down" (Man Out of Time) → `scaled(handCountOf(you), { divide: { by: 2,
* round: "down" } })`. `divide` applies first. Its `round` is required: RRG 1.8 "Modifiers" (p. 29) rounds fractions
* up unless the card says otherwise.
*/
var scaled = (value, by) => ({
	kind: "scaled",
	value: amount(value),
	...by.divide !== void 0 ? { divide: {
		by: by.divide.by,
		round: by.divide.round
	} } : {},
	...by.times !== void 0 ? { times: by.times } : {},
	...by.plus !== void 0 ? { plus: by.plus } : {},
	...by.max !== void 0 ? { max: by.max } : {}
});
/**
* The lowest/highest of two or more values: "remove that many growth counters (up to the number on Groot)" (Flora
* Colossus, `gmw` 16001a) is `min(eventAmount, countersOn(self, "growth"))`, evaluated fresh wherever it's read —
* so reading it again after an effect changes one of its inputs (e.g. removing the counters it just measured)
* gives a different answer. Sequence effects so anything computed from the pre-effect value reads it first.
*/
var min = (...values) => ({
	kind: "min",
	values: values.map(amount)
});
var max = (...values) => ({
	kind: "max",
	values: values.map(amount)
});
/**
* `value` read with `theMainScheme` as the main scheme its player would choose, keeping the reading `prefer` names
* (`most` / `least`) when several main schemes share the play area (RRG 1.8 p. 63, Venom Goblin FAQ; post-RRG 1.5 #132,
* Dec 22, 2023): "1 more for each acceleration token on the main scheme" (Cable 44002) is `"most"`. Engine
* interpretation: the FAQ and the ruling let the player choose at each use; the engine makes the choice best for the
* player instead of asking.
*/
var onChosenMainScheme = (value, prefer) => ({
	kind: "chosenMainSchemeValue",
	value: amount(value),
	prefer
});
/**
* `condition` with `theMainScheme` as the main scheme its player would choose: true when it holds for any of them (RRG
* 1.8 p. 63; post-RRG 1.5 #132, Dec 22, 2023; the best choice for the player, an engine interpretation). "While there
* is no threat on the main scheme" (Venom 22013).
*/
var whileOnChosenMainScheme = (condition) => ({
	kind: "onChosenMainScheme",
	of: condition
});
/**
* "The highest SCH or THW among characters in play" (Purple Man, 61031; docs/phase7-wave11-hero-packs.md H3.10):
* `highestStatAmong(["sch", "thw"])`. Each card is measured by the larger of its current `stats`; the card whose stat
* this modifier is part of, alter-egos and printed "—" stats never count, and nothing measured is 0 (engine `ValueSpec highestStat`).
* `among` defaults to every character in play. As "his SCH is equal to …" it is a base: `gets("sch",
* highestStatAmong(["sch", "thw"]), { self: true }, { setBase: true })`, so modifiers on the card apply on top.
*/
var highestStatAmong = (stats, among = {
	kind: "each",
	query: { categories: ["character"] }
}) => ({
	kind: "highestStat",
	stats,
	among
});
/** "N (M instead if …)". */
var ifElse = (condition, then, otherwise) => ({
	kind: "conditional",
	if: condition,
	then: amount(then),
	else: amount(otherwise)
});
var inForm = (form, player = you) => ({
	kind: "form",
	player,
	form
});
var isHero = (player = you) => inForm("hero", player);
/**
* "While attacking the enemy with Death-Glow attached" (Dragonfang, 25006), "while defending against the enemy with
* Death Glow attached" (Valkyrie's Spear, 25005), "while attacking a character with the [Aerial] trait" (Harpoon): the
* innermost attack on the stack matches every query given (docs/phase7-wave4.md §3.22). Use it as a stat modifier's
* condition: `gets("atk", ifElse(attackInProgress({ attacker: YOUR_IDENTITY, target: query("enemy", { hasAttachment:
* query("upgrade", { name: "Death-Glow" }) }) }), 2, 1), YOUR_IDENTITY)`.
*/
var attackInProgress = (of) => ({
	kind: "attackInProgress",
	...of
});
/**
* "Each X-MEN character gets +1 THW while making a basic thwart against this scheme" (Generation X, `jubilee` 47016):
* the innermost thwart on the stack matches every query given; the sibling of `attackInProgress`. As a constant
* modifier's `while`: `gets("thw", 1, query(["hero", "ally"], { trait: X_MEN }), { while: thwartInProgress({ thwarter:
* theAffectedCard, scheme: { self: true }, basic: true }) })`.
*/
var thwartInProgress = (of) => ({
	kind: "thwartInProgress",
	...of
});
/**
* "If Elektra is using a basic power" (the Ninja cards 63002–63004): a character matching `character` (any, absent) is
* in the middle of a basic power of its own, its basic defense of an enemy attack included (engine `Predicate
* usingBasicPower`). `query(["hero"], { name: "Elektra" })` is her hero face only, so the alter-ego Elektra Natchios is
* not (ruling October 12, 2026 - Ruling 2).
*/
var usingBasicPower = (character) => ({
	kind: "usingBasicPower",
	...character ? { character } : {}
});
/**
* Inside a `modifyStatOf` amount, or a constant modifier's `while` or amount: the card whose stat is being read (the
* engine's `AFFECTED_SLOT`). "While Wolverine
* or Jubilee is making a basic attack against that enemy, **they** get +2 ATK" (Jubilee 35003; docs/phase7-wave6.md
* §3.43) is `ifElse(attackInProgress({ attacker: theAffectedCard, target: { inSlot: "enemy" }, basic: true }), 2, 0)`.
*/
var theAffectedCard = { inSlot: "affected" };
/**
* "If you exhausted Wolverine's Claws to play this card" (Lunging Strike 35010; docs/phase7-wave6.md §3.42): the card
* resolving was played by an ability of a card matching `card` (`playFromHandIgnoringCost({ via })`).
*/
var playedVia = (card) => ({
	kind: "playedVia",
	card
});
/**
* "After you thwart and exactly defeat a side scheme" (Stealth Training 60028; docs/phase7-wave11.md §3.7): a response's
* `while` on a `schemeDefeated` pattern. True when a thwart's removal defeated the scheme attempting no more threat than
* it had (MC60 p. 4). Schemes only: a character's exact defeat reads `attackExcessAsDealt` (hero-pack spec H3.19).
*/
var exactlyDefeated = { kind: "exactlyDefeated" };
/**
* "After they exactly defeat an enemy or side scheme" (Sensei, `iron_fist` 64032), read in an ally's consequential-
* damage scope (`takesConsequentialDamage(…, { if })`), where the power it follows reported its results: its attack
* defeated an enemy and dealt no excess damage (`attack.defeated`, no `attack.excessAsDealt`: FFG ruling August 3, 2026
* (6), dealt rather than taken), or its thwart exactly defeated a side scheme (`thwart.exactlyDefeated`, engine
* `EXACTLY_DEFEATED_RESULT`: no more threat attempted than the scheme had, MC60 p. 4).
*/
var exactlyDefeatedByPower = {
	kind: "or",
	of: [{
		kind: "and",
		of: [{
			kind: "varAtLeast",
			name: "attack.defeated",
			amount: 1
		}, {
			kind: "compare",
			left: {
				kind: "var",
				name: `attack.${EXCESS_AS_DEALT_RESULT}`
			},
			op: "atMost",
			right: {
				kind: "const",
				value: 0
			}
		}]
	}, {
		kind: "varAtLeast",
		name: `thwart.${EXACTLY_DEFEATED_RESULT}`,
		amount: 1
	}]
};
/**
* "If Gambit's 'Throw de Card' ability removed at least: • 1 counter, this attack gains ranged. • 2 counters, …"
* (Charged Card 37006; docs/phase7-wave6.md §3.52): the play of the card resolving carries the note `name`
* (`modifyCardEffect(…, { note })`, written by an interrupt to that play) of at least `atLeast`.
*/
var playNote = (name, atLeast = 1) => ({
	kind: "playNote",
	name,
	atLeast
});
/**
* "If this card was revealed from the encounter deck" (the SHOW environments, `mojo`; docs/phase7-wave6.md §3.64): true
* during this card's reveal when it began at an encounter deck or at a facedown encounter card dealt from one, false
* from the show deck, the set-aside area, a search, a discard pile or a player's deck. Written
* `ifThen(revealedFromEncounterDeck, surge())` inside the When Revealed.
*/
var revealedFromEncounterDeck = { kind: "revealedFromEncounterDeck" };
/**
* "If the previous stage was advanced by knock counters, …" (Mutant Massacre 2A, `next_evol` 40078a;
* docs/phase7-wave7.md §3.12): the main scheme reached its current stage by `cause`: `"completed"` (threat reached the
* target, or a card completed the stage) or `"cardEffect"` (a card's `advanceMainScheme`), from `source` when given.
* A stage's own "advance to stage 2A" is `mainSchemeAdvancedBy("cardEffect", self)` in the next stage's When Revealed.
*/
var mainSchemeAdvancedBy = (cause, source) => ({
	kind: "mainSchemeAdvancedBy",
	cause,
	...source ? { source } : {}
});
/**
* "If you were already in Gamma energy form" (Gamma Blast, `mts` 21007) / "While you are in Dense mass form" / "Play only
* if Vision is in Intangible mass form" (`vision`): `player` controls a faceup card with the form keyword of `formType`,
* titled `name` when given (docs/phase7-wave4.md §3.1).
*/
var inAdditionalForm = (formType, name, player = you) => ({
	kind: "inAdditionalForm",
	player,
	formType,
	...name !== void 0 ? { name } : {}
});
var isAlterEgo = (player = you) => inForm("alterEgo", player);
var exists = (q) => ({
	kind: "exists",
	query: q
});
/**
* True when `ref` names at least one card right now. With a superlative marked `leavesPlay`, "If you cannot" reads the
* same pool the removal does, so a player whose only matching cards are permanent "cannot" (RRG 1.8 "Permanent", p. 32).
*/
var anyIn = (ref) => valueAtLeast(refCount(ref), 1);
/** "If Bomb Scare is in play" (exact printed name). */
var inPlay = (name) => exists({ name });
var not = (of) => ({
	kind: "not",
	of
});
/**
* The faceup top card of `player`'s deck matches `matches`. False when the card is facedown, whatever it is: the game
* does not read a hidden card to answer a question about it (docs/phase7-wave8.md §4.1 Q26 = B). False on an empty
* deck.
*/
var topOfDeckMatches = (matches, player = you) => ({
	kind: "topOfDeckFaceup",
	player,
	matches
});
/**
* The faceup top card of the encounter deck prints this many icons in its boost area, boost icons and the star
* counted together ("the number of icons (★ and boost) in the discarded card's boost area", Redwing 53002;
* docs/phase7-wave9.md §3.43). False when the card is facedown.
*/
var topOfEncounterDeckShowsIcons = (bound) => ({
	kind: "topOfDeckFaceup",
	deck: "encounter",
	boostAreaIcons: bound
});
/**
* The top card of the encounter deck is showing and prints no icon in its boost area: the state in which an ability
* whose whole effect is a number read from those icons "cannot be triggered" (Redwing 53002, Battlefield Awareness
* 53010; RRG 1.8 FAQ "Redwing (#2)", p. 65; ruling, January 26, 2026 – Ruling 6 (1)) → `condition:
* not(topOfEncounterDeckShowsNoIcons)`. False for a facedown card, so the ability is offered against a card nobody can
* see (ruling, March 19, 2026 – Ruling 5). Not for Bird of Prey 53003 or Bird's-Eye View 53004, whose optional discard
* is offered whatever the card shows (docs/phase7-wave9.md §4.1 Q6 = B).
*/
var topOfEncounterDeckShowsNoIcons = topOfEncounterDeckShowsIcons({ atMost: 0 });
/**
* "If the top card of your deck has a [physical] or [wild] resource icon" (Soulsword 45034, Soul Strike 45039; the
* [mental] and [energy] siblings 45033, 45035, 45038, 45040; docs/phase7-wave8.md §3.50) → `topOfYourDeckHas(
* "physical")`. The printed icons of the card showing on top of your deck include `type` or a wild (RRG 1.8 "Wild
* Resource", p. 48: outside a cost a wild is only a wild, which is why each card names it); two icons of one type
* count once. As the `while` of a stat modifier it follows the top card with no ability resolving; as an `ifThen`
* condition it is read when that sentence resolves. A facedown top card, an empty deck and a card with no icon
* satisfy none (`topOfDeckMatches`).
*/
var topOfYourDeckHas = (type) => topOfDeckMatches({ anyPrintedResource: [type, "wild"] });
var allOf = (...of) => ({
	kind: "and",
	of
});
var anyOf = (...of) => ({
	kind: "or",
	of
});
/**
* "If you paid for this card using a [X] resource". `of`: another card's play, while it resolves — "When you play an
* Aggression Attack event, if you paid for that event using a [mental] resource" (Honed Technique 28017) is
* `paidWith("mental", eventTarget)`.
*/
var paidWith = (resource, of) => ({
	kind: "paidWith",
	resource,
	...of !== void 0 ? { of } : {}
});
/**
* "If you paid for this card using only [X] resources" (Behind Enemy Lines, Grasping Tendrils, Savage Attack,
* `vnm`; docs/phase7-wave3.md §3.26): something was paid, and the resources the cost took can all be that type or
* wilds, overpaid ones not counting (FFG ruling May 16, 2024, #187). FAQ "Unstoppable Force (#6)" (RRG 1.8 p. 60): at a cost of 0 it fails. The engine `Predicate`
* already existed (`play-restrictions.test.ts`'s own SMASH_ACTION); this is its first DSL wrapper. `of` as for `paidWith`.
*/
var paidWithOnly = (resource, of) => ({
	kind: "paidWithOnly",
	resource,
	...of !== void 0 ? { of } : {}
});
/**
* "If you paid for this event with a resource card" (Concussive Blast `aoa` 45007, Command Authority 45008;
* docs/phase7-wave8.md §3.51): a card of that type was discarded from a hand to pay and one of its resources was paid.
* A resource ability is not a resource card (RRG 1.8 "Cost", p. 13); an overpaid card does not count, and at a cost of
* 0 nothing was paid (§4.1 Q28 = A; FAQ "Unstoppable Force (#6)", p. 60). `of` as for `paidWith`.
*/
var paidWithCard = (cardType, of) => ({
	kind: "paidWithCard",
	cardType,
	...of !== void 0 ? { of } : {}
});
/** "If you paid for this event with a resource card": `paidWithCard("resource")`. */
var paidWithResourceCard = (of) => paidWithCard("resource", of);
/**
* "The number of different resource types ([energy], [mental], [physical], and [wild]) used to pay for this event" /
* "for each different resource type … you used to pay for this card" (Blinding Flash 47006, Grand Finale 47009, Three
* Steps Ahead 47015; docs/phase7-wave8.md §3.62): the types among the resources paid, each wild as its player declared
* it and a wild left a wild a type of its own. Overpaid resources are not counted, so it is never more than the cost
* (§4.1 Q34 = A), and 0 at a cost of 0. The ability carries `readsPaidTypes: { count: true }` (or `{ atLeast: n }` when
* it only compares: "using 2 different resource types" is `atLeast(paidTypeCount(), 2)`).
*
* `of`: another card's play, for "used to pay for that event" in an "after you play" response
* (`paidTypeCount(eventTarget)`), whose card carries `constant(readsPaymentTypesOf(…))`.
*/
var paidTypeCount = (of) => ({
	kind: "paidTypeCount",
	...of !== void 0 ? { of } : {}
});
/**
* "If you paid for this event using at least 1 [physical] resource" on a card that reads several named types of one
* payment (Multitalented 47021; docs/phase7-wave8.md §3.62): a paid resource was that type, or a paid wild was
* declared as it. A wild left a wild is none of the three, and an overpaid resource was not paid. The ability carries
* `readsPaidTypes: { types: [...] }` naming every type it reads. For a card that reads one type alone, `paidWith`
* (under which a wild counts as any type) is unchanged. `of` as for `paidTypeCount`.
*/
var paidType = (resource, of) => ({
	kind: "paidType",
	resource,
	...of !== void 0 ? { of } : {}
});
/**
* `player` would change form if told to change to `to` right now (engine `canChangeForm`): they can change form and are
* not in that form already, a hero form counting as changeable to hero form for an identity with another hero face
* (FFG ruling June 8, 2023, #22). Gates a "may change to … form" option: `option("Change to hero form", { when:
* canChangeForm("hero", thatPlayer) }, changeForm(thatPlayer, "hero"))`.
*/
var canChangeForm = (to, player = you) => ({
	kind: "canChangeForm",
	player,
	to
});
/**
* Some player `player` names could make a basic attack or thwart among `powers` right now on a card's instruction
* (engine `canUseBasicPower`, docs/phase7-wave8.md §3.64): a ready hero-form identity or ally of theirs has a legal
* target, read as `basicPowerBy` will offer it. `canUseBasicPower(["attack", "thwart"], eachPlayer)` is the condition
* of an ability that chooses the player as a cost; `playersWhere(canUseBasicPower([...], thatPlayer))` is the players
* who can, for `choosePlayer(slot, you, { among })`. `terms` are the ones `basicPowerBy` makes it with
* (`BasicPowerTerms`, docs/phase7-wave11-hero-packs.md §H3.14): with `withoutExhausting` an exhausted hero can.
*/
/**
* `player` could play a card from their hand right now, paying its costs, as `playFromHand` with the same `filter` and
* cost reduction would offer it (engine `canPlayFromHand`): legal, with a legal place and host, and affordable. Gates
* an option such as Suggestion 61033's "play a card that has a printed [energy] icon (paying its costs)":
* `option("Play …", { when: canPlayFromHand(filter) }, playFromHand(…))`.
*/
var canPlayFromHand = (filter, player = you, reduction) => ({
	kind: "canPlayFromHand",
	player,
	...filter ? { filter } : {},
	...reduction ? { reduction } : {}
});
var canUseBasicPower = (powers, player = you, terms) => ({
	kind: "canUseBasicPower",
	player,
	powers,
	...terms ? { terms } : {}
});
/**
* `player` could pay `spendResources(resources, …, player, { distinctTypes })` right now, from the hand cards and
* resource abilities that spend would offer them, priced as the spend prices it (engine `canPayResources`). Gates an
* option on the payment: `option("Spend …", { when: canPayResources({ energy: 1 }) }, spendResources({ energy: 1 },
* "spent"))`. For a "may spend ... instead" payment tied to a result (Carjacking, Sinister Disguise). An option's own
* spend needs no gate: the engine bars an unpayable one on a player card only (RRG 1.8 "Choose (Option)", p. 12; owner
* 2026-10-20 reversing Q8/Q33 for encounter cards).
*/
var canPayResources = (resources, player = you, opts = {}) => ({
	kind: "canPayResources",
	player,
	resources,
	...opts.distinctTypes !== void 0 ? { distinctTypes: opts.distinctTypes } : {}
});
/**
* Threat can be removed from at least one scheme `scheme` names by this card, in a removal that is not a thwart: no
* crisis icon (unless `ignoreCrisis`) and no "threat cannot be removed" rule stops it (engine `canRemoveThreatFrom`).
* Gates an ability whose payment stands between choosing the scheme and the removal, which the engine cannot judge at
* initiation: `{ while: canRemoveThreatFrom(each(query("scheme", { hasThreat: true }))) }` (Blackout, `deadpool`
* 44053). An ability that opens with its choice and removal, or a `moveThreat`, needs no gate: the engine judges it.
*/
var canRemoveThreatFrom = (scheme, opts = {}) => ({
	kind: "canRemoveThreatFrom",
	scheme,
	...opts.ignoreCrisis ? { ignoreCrisis: true } : {}
});
var varAtLeast = (name, n = 1) => ({
	kind: "varAtLeast",
	name,
	amount: n
});
/**
* A fact from outside the game that `player`'s seat supplied at setup (docs/phase7-wave7.md §3.83); absent is false.
* "If you did not win your previous game of Marvel Champions" is `not(outsideFact("wonPreviousGame"))`.
*/
var outsideFact = (fact, player = you) => ({
	kind: "outsideFact",
	fact,
	player
});
/**
* The ability's last required choice found no valid target (RRG 1.8 "Target", pp. 42–43): "If no cards were discarded
* this way" after a choice that had nothing it could discard.
*/
var choiceFoundNothing = () => varAtLeast(UNRESOLVED_VAR, 1);
/** An event-producing effect with `bind` happened ("if no attacks were made this way" = `not(made(b))`). */
var made = (bind) => varAtLeast(`${bind}.made`, 1);
var hasStatus = (of, status) => ({
	kind: "hasStatus",
	of,
	status
});
/**
* "Attach to X. If you cannot, …" (Goblin Glider; Jetpack, Flamethrower, `hood` 24037–24040): whether the card `of`
* names is attached right now, read in its own When Revealed after the engine tried its `attachesTo`.
*/
var isAttached = (of) => ({
	kind: "isAttached",
	of
});
/**
* A standing "X cannot be defeated" covers the card `of` names right now, its `while` included (Proxima Midnight and
* Corvus Glaive, `mts` 21092/21095). Gates a "remove counters to defeat" option that would do nothing (issue #663).
*/
var cannotBeDefeated = (of) => ({
	kind: "cannotBeDefeated",
	of
});
/**
* "A stunned / confused character" by the rules: with steady, two status cards of the type (RRG 1.8 "Steady", p. 41).
* `hasStatus` only asks whether a status card is there. docs/phase7-wave4.md §3.52.
*/
var isStunned = (of) => ({
	kind: "hasStatus",
	of,
	status: "stunned",
	active: true
});
var isConfused = (of) => ({
	kind: "hasStatus",
	of,
	status: "confused",
	active: true
});
var hasTrait = (of, t) => ({
	kind: "hasTrait",
	of,
	trait: t
});
/** "If you have the Aerial trait". */
var youHaveTrait = (t) => hasTrait(yourIdentity, t);
/**
* The face that is up has this title: a villain's side, a flipped encounter card's face, or an identity's face
* ("When Revealed (Face Name)", docs/phase7-wave1.md §3.3). A title names one face only (RRG 1.8 "Identity", p. 23).
*/
var faceNamed = (of, name) => ({
	kind: "faceNamed",
	of,
	name
});
/** "If you are [Archangel]" / "in [Archangel] form" (docs/phase7-wave7.md §3.62): your identity's face showing. */
var youAreNamed = (name) => faceNamed(yourIdentity, name);
/**
* The scheme a thwart thwarted, as its results report it: `thwartTarget()` is slot `thwart.target` on an ally's
* consequential damage (`takesConsequentialDamage`'s `if`: "takes -1 consequential damage after thwarting a side
* scheme", Uncanny X-Force, `next_evol` 40022, is `refMatches(thwartTarget(), query("sideScheme"), { anywhere: true
* })`), and `thwartTarget(bind)` is `<bind>.target` after a `thwart` effect with that `bind`. A thwart divided across
* schemes names every one of them. Read it `anywhere`: a side scheme the thwart defeated has left play. The attack's
* counterpart is `attackTarget`.
*/
var thwartTarget = (bind = "thwart") => ({
	kind: "slot",
	slot: `${bind}.target`
});
/**
* The character an attack attacked, damaged or not: slot `attack.target` on an ally's consequential damage ("when
* attacking attached minion", Coordinated Attack, `cyclops` 33016), or `<bind>.target` after an `attack` effect with
* that `bind`. Read it `anywhere` when the attack may have defeated it.
*/
var attackTarget = (bind = "attack") => ({
	kind: "slot",
	slot: `${bind}.target`
});
/**
* The ref names a card that is in play and matches the query. `anywhere: true` drops the "in play" requirement
* ("Look at the top card of your deck. If that card is an attack or thwart event, draw it.", Gamora 18001b): the
* looked-at card is still on top of the deck, not in play, when this reads it.
*/
var refMatches = (ref, q, opts = {}) => ({
	kind: "refMatches",
	ref,
	query: q,
	...opts.anywhere ? { anywhere: true } : {}
});
/**
* "… if paying for a Hulkling card" in what a resource ability generates (Alien Physiology, `cw` 56036;
* docs/phase7-wave10-box-heroes.md B7.2): the card the payment is for matches `q`. That card is the one being played,
* or the one whose ability's cost is being paid (FAQ "Finesse (#33)", RRG 1.8 p. 60), wherever it is; a payment for
* no card (a basic power's additional cost) matches nothing. Read in a `resource(...)` ability's `generates` and in
* its effects, which both have the card as slot `paidFor`:
* `resource(generatesAmount("wild", ifElse(payingFor(ofIdentitySetTitled("Hulkling")), 2, 1)), { cost: exhaustThis })`.
* Unlike `generatesFor`, it does not stop the ability being used for any other card.
*/
var payingFor = (q) => refMatches(chosen(PAID_FOR_SLOT), q, { anywhere: true });
var damagedAtLeast = (of, n) => ({
	kind: "damagedAtLeast",
	of,
	amount: n
});
/**
* A numeric comparison between two live values — the general form behind "if there is 10 or more threat here"
* (Day of Reckoning, Thunderstruck, Pile It On!, Clear the Road): `valueAtLeast(threatOn(self), 10)`. Either side may
* be any `ValueSpec`, so the threshold can itself be read from the board. Use it for anything the older
* `damagedAtLeast`/`counterAtLeast`/`varAtLeast` spellings don't already cover.
*/
var valueAtLeast = (value, threshold) => ({
	kind: "compare",
	left: amount(value),
	op: "atLeast",
	right: amount(threshold)
});
/** "If there is no threat here" / "if you have 2 or fewer cards in hand": the upper-bound half of `valueAtLeast`. */
var valueAtMost = (value, threshold) => ({
	kind: "compare",
	left: amount(value),
	op: "atMost",
	right: amount(threshold)
});
/** "If X is exactly N". */
var valueEquals = (value, threshold) => ({
	kind: "compare",
	left: amount(value),
	op: "equalTo",
	right: amount(threshold)
});
/** "If there is N or more threat on <scheme>" — the spelling the Wrecking Crew signature side schemes print. */
var threatAtLeast = (of, n) => valueAtLeast(threatOn(of), n);
/**
* Which basic power is being used (one of these), read off the `basicPowerUsing` event the ability interrupts (the one
* `modifyBasicPower` reads): "if it is a defense, …; otherwise …" ("Freeze!" 46001a). False outside a basic-power use.
* It names the power, not the stat behind it: a card's "matching power" is `basicPowerStatIs` (a thwart made with ATK
* is still the thwart power).
*/
var basicPowerIs = (...power) => ({
	kind: "basicPowerIs",
	power: power.length === 1 ? power[0] : power
});
/**
* "…add that ally's **matching** power…" ("You Got This!" 49019, Sisterly Bond 43007; docs/phase7-wave8.md §4.1 Q54):
* the basic power being used is powered by (one of) these stats, read off the same event `basicPowerIs` reads. A
* basic thwart made with ATK (assault, RRG 1.8 p. 8; "may use their ATK instead of their THW") is `"atk"`, so
* "matching" is the stat in use and never inferred from the power's name:
* `ifThen(basicPowerStatIs("atk"), modifyBasicPower(statOf(X, "atk")), modifyBasicPower(statOf(X, "thw")))`.
*/
var basicPowerStatIs = (...stat) => ({
	kind: "basicPowerStatIs",
	stat: stat.length === 1 ? stat[0] : stat
});
/** A result of the triggering event ("if this attack dealt damage" → `eventDealt("damage")`). */
var eventDealt = (key, n = 1) => ({
	kind: "eventResultAtLeast",
	key,
	amount: n
});
/**
* The triggering event is of (one of) these kinds. An ability that answers two kinds of event (a list `on`, or
* `anyOf`) and does something different for each uses it to pick the branch, inside `instead` too. Traffic Jam (`fne`
* 60189): `instead(ifThen(eventKindIs("placeThreat"), placeThreat(eventAmount, self), removeThreat(eventAmount, self,
* { by: eventPlayer })))`.
*/
var eventKindIs = (...kinds) => ({
	kind: "eventKindIs",
	event: kinds.length === 1 ? kinds[0] : kinds
});
/**
* "If no 'Preparation' ability was resolved [during this attack]" → `not(attackResolvedLabeled("preparation"))`
* (Black Widow's Gauntlet, `aos` 50068; docs/phase7-wave9.md §3.4): at least `atLeast` abilities of that label were
* resolved by a `resolvePreparationsOf` while the triggering attack was the attack in progress. Read off the attack
* that triggered this ability, so it belongs in an "after … attacks" response (offered after the attacked
* character's retaliate has resolved) or an `atEndOfAttack` effect. The engine's `eventResultAtLeast` over the
* attack's `labeledResolvedVar(label)` result: no predicate of its own.
*/
var attackResolvedLabeled = (label, atLeast = 1) => eventDealt(labeledResolvedVar(label), atLeast);
/**
* "Deal that much damage to the attacking character" after `modifyAttack({ preventAllDamage: true, bind })`
* (docs/phase7-wave9.md §3.4): the damage the triggering attack would have dealt to the character it was against
* when the prevention resolved, after the attack's own modifiers and before anything of that character's (a tough
* status card). Read at the end of the attack (`atEndOfAttack`) or in an "after … attacks" ability; 0 before the
* attack has dealt its damage.
*/
var attackPreventedAmount = (bind) => eventResult(attackPreventedVars(bind).amount);
/**
* "If your identity takes any amount of damage from that attack" → `eventDamageTaken(each(YOUR_IDENTITY))`: the triggering
* attack/activation's damage actually taken by `of` (indirect shares and overkill spill included, prevented damage
* not), read at its end (`atEndOfAttack`) or in its response window (docs/phase7-wave5.md §4.1 Q65).
*/
var eventDamageTaken = (of, n = 1) => ({
	kind: "eventDamageTakenAtLeast",
	of,
	amount: n
});
/** The amount `eventDamageTaken` tests: "for each damage you took from the attack" → `eventDamageTakenBy(each(YOUR_IDENTITY))`. */
var eventDamageTakenBy = (of) => eventResult("damageTaken", of);
/**
* In a When Defeated / "after X is defeated" ability: the excess damage the defeat recorded, the damage past the
* character's remaining hit points from whatever damage defeated it (docs/phase7-wave5.md §4.1 Q68). 0 when exactly
* lethal or defeated by a non-damage effect.
*/
var defeatExcessDamage = { kind: "defeatExcessDamage" };
/**
* "After a side scheme is overdefeated (more threat was removed from it than it had)" (The Rose's Hero Resistance and
* Rose's Greenhouse, `the-rose-bf`): a response's `while` on a `schemeDefeated` pattern, true when the defeating removal
* attempted more threat than the scheme had, whatever made it. The opposite of `exactlyDefeated`, which also asks for a
* thwart.
*/
var overdefeated = valueAtLeast({ kind: "defeatExcessThreat" }, 1);
/** "If this minion was defeated with excess damage" (Shifting Apparition, `sm` 27091). */
var defeatedWithExcessDamage = valueAtLeast(defeatExcessDamage, 1);
/**
* "If she was defeated by taking excess consequential damage" (SP//dr, `spiderham` 30021): excess damage (RRG 1.8
* "Excess Damage", p. 19) from an ally's own consequential damage (RRG 1.8 "Consequential Damage", p. 13), whether it
* followed an attack or a thwart. Exactly lethal consequential damage, or excess from any other damage, is not.
*/
var defeatedWithExcessConsequentialDamage = valueAtLeast({
	kind: "defeatExcessDamage",
	consequential: true
}, 1);
/** "If the villain is making an undefended attack". */
var undefendedAttack = {
	kind: "currentAttack",
	key: "undefended",
	atLeast: 1
};
/**
* "If this activation is an attack/scheme" (Badoon Warlord, Badoon Lieutenant, `gmw` 16121/16119), readable from a
* Boost ability body, which has no `context.event` of its own (docs/phase7-wave3.md's `gmw` scenario scripting).
*/
var activationIs = (activation) => ({
	kind: "currentActivationIs",
	activation
});
/**
* The scheme in progress was started by a Boost ability during an attack (or by a chain of such schemes): the one scheme
* on which a boost card's "after this attack" still applies (Escaped Convict; ruling 191, May 16, 2024).
*/
var schemeStartedByAttackBoost = { kind: "currentSchemeStartedByAttackBoost" };
/** "If this is the final step of this sequence" (Wakanda Forever!). */
var finalStep = varAtLeast("sequence.final", 1);
/**
* "When all the players have joined this game area" is `stateCheck(not(gameAreasSplit))` (The Master of Time 2B,
* docs/phase7-wave2.md §3.1): true once every player is in the same game area again (or the scenario never split).
*/
var gameAreasSplit = { kind: "gameAreasSplit" };
/**
* The mode of play (docs/phase7-wave5.md §3.11). "In expert mode, this card gains surge and cannot be canceled"
* (Surprise!, `sm` 27112) is `constant(gainsKeyword({ name: "surge" }, { self: true }, { while: inMode("expert") }),
* cannotBeCanceled({ self: true }, inMode("expert")))` — an encounter card's own grants apply while it is revealed;
* "(In expert mode, place 2 threat …)" is `ifThen(inMode("expert"), …)`.
*/
var inMode = (mode) => ({
	kind: "inMode",
	mode
});
/**
* "In competitive mode, …. Otherwise, …" (docs/phase7-wave10.md §3.4): the game mode, which is cooperative in every
* game played today. The printed sentence is written in full, with the part that is not built as a marker:
* `ifThen(inCompetitiveMode(), competitiveOnly("In competitive mode, move 2 threat …"), placeThreat(…))`.
*/
var inCompetitiveMode = () => ({
	kind: "gameMode",
	is: "competitive"
});
/**
* "… **uses their ATK** to attack and damage attached character" (Cap's Shield, `cw` 56143; docs/phase7-wave10.md
* §3.17): the attack, or the damage, this ability answers was made with the attacker's ATK. Written as the ability's
* own condition. After the attack, so the attacked character's retaliate has resolved (a keyword comes before a
* triggered ability, ruling January 17, 2026 (3) #2), with the damage read per character so that overkill counts
* (rulings January 11, 2026 (1), (2)): `forcedResponse(on.attacks(…), { while: and(attackUsedAtk(),
* eventDamageTaken(host)) }, …)`, and the same on `on.enemyAttacks(…)` for an enemy attacker. On `on.damage(…, {
* fromAttack: true })` it reads that one instance of damage, in its own window (before retaliate).
*
* True for a basic attack, an attack or damage instruction whose amount reads the attacker's ATK (`attack` and
* `dealDamage` mark those themselves), overkill damage spilled from either, and any attack of an enemy. False for a
* flat amount (ruling December 17, 2025 (2) #3) and for a basic attack made with THW instead.
*/
var attackUsedAtk = () => ({ kind: "attackUsedAtk" });
/**
* Whether an amount is built from the ATK of the card(s) `of` names: a `statOf(of, "atk")` (or its base, printed or
* total reading) anywhere in it. What `attack` and `dealDamage` read to mark an attack as using its attacker's ATK
* (`usesAtk`, docs/phase7-wave10.md §3.17; ruling December 17, 2025 (2) #3: an ability that "calls out your ATK in
* some way"). The ATK of another character ("damage equal to that ally's ATK" on a hero's attack) does not count.
*/
function readsAtkOf(value, of) {
	const wanted = JSON.stringify(of);
	const visit = (node) => {
		if (Array.isArray(node)) return node.some(visit);
		if (typeof node !== "object" || node === null) return false;
		const record = node;
		if (record.kind === "stat" && record.stat === "atk" && JSON.stringify(record.of) === wanted) return true;
		return Object.values(record).some(visit);
	};
	return visit(value);
}
/**
* "X is equal to Ironheart's [Version] number" (`ironheart`; docs/phase7-wave5.md §3.23): `traitNumber(yourIdentity,
* "Version")` reads "VERSION 2" as 2 (from the printed hero face while in alter-ego form).
*/
var traitNumber = (of, prefix) => ({
	kind: "traitNumber",
	of,
	prefix
});
/**
* "For each resource generated by SP//dr Suit's 'Sync Ratio' ability to pay for her" (VEN#m, `spdr` 31017;
* docs/phase7-wave5.md §3.16): how much of this card's payment the named resource ability generated, read by the
* card's own abilities (the `paid.*` vars). `abilityId` is the resource ability's id in the registry.
*/
var resourcesPaidBy = (abilityId) => ({
	kind: "var",
	name: `paid.ability.${abilityId}`
});
/** "If you paid for this card using a resource generated by SP//dr Suit's 'Sync Ratio' ability" (Rapid Deployment). */
var paidUsingResourceFrom = (abilityId) => ({
	kind: "compare",
	left: resourcesPaidBy(abilityId),
	op: "atLeast",
	right: {
		kind: "const",
		value: 1
	}
});
/**
* "If this is the first attack this turn" (Venom III, `sm` 27075; docs/phase7-wave5.md §3.12), read in the response
* to that attack: true when it is the only attack this turn matching `against` (its target) and `by` (its attacker).
* With neither, every attack of the turn counts (§4 Q16's default); `{ against: { self: true } }` counts only attacks
* on this card.
*/
var firstAttackThisTurn = (opts = {}) => ({
	kind: "firstAttackThisTurn",
	...opts.against ? { against: opts.against } : {},
	...opts.by ? { by: opts.by } : {}
});
/**
* "If your hero attacked … this phase" / "… thwarted this phase" (Psychic Inertia, `next_evol` 40173;
* docs/phase7-wave7.md §3.36, §4.1 Q23): a character matching `character` made an attack, or a thwart, since the
* phase began, basic or by a labeled ability. "Attacked and thwarted" is `allOf` the two. Ask "your hero" as your
* identity (`query("identity", { controlledBy: you })`): the record is of the identity card, whatever form it shows
* now. The player phase is one phase across every player's turn.
*/
var characterDidThisPhase = (character, did) => ({
	kind: "characterDidThisPhase",
	character,
	did
});
/**
* "An enemy who has been attacked by a hero this phase" (Iron Fist, `iron_fist` 64014) is `attackedThisPhase(eventTarget,
* { category: "hero" })`; "an enemy who has been attacked by another Martial Artist character this phase" (Colleen Wing
* 64021) is `attackedThisPhase(attackTarget(), { trait: MARTIAL_ARTIST, except: self })` in her consequential-damage
* scope. Some attack this phase against that card by an attacker that was of `category` and had `trait` when it
* attacked (engine `GameState.attacksThisPhase`); `except` names attackers that do not count ("another"). The target is
* matched in play or not, so an enemy the attack defeated still counts.
*/
var attackedThisPhase = (target, by = {}) => ({
	kind: "attackedThisPhase",
	target,
	...by.category ? { byCategory: by.category } : {},
	...by.trait ? { byTrait: by.trait } : {},
	...by.except ? { exceptBy: by.except } : {}
});
/**
* "If all the players at this stage are defeated" (Kang's stage 3 cards, docs/phase7-wave2.md §3.1): every player
* in this effect's own game area is defeated (eliminated). False outside a separate game area.
*/
var areaPlayersDefeated = { kind: "areaPlayersDefeated" };
/** "If … any player is eliminated" (the Protection Racket 1B cards): any player, not one who sat the scenario out. */
var anyPlayerEliminated = { kind: "anyPlayerEliminated" };
/** "During the player phase" (Falcon 53001a): any step of it, whoever's turn it is. */
var duringPlayerPhase = {
	kind: "gameStep",
	phase: "player"
};
/** "During step one of the villain phase". */
var duringVillainPhaseStepOne = {
	kind: "gameStep",
	phase: "villain",
	step: "placeThreat"
};
/**
* "During your turn" (The Merc with the Mouth, `deadpool` 44032): a player turn is in progress and `player` (default
* `you`) is the active player (RRG 1.8 "Active Player", p. 6). As a rule's `while`, "you" is the rule's speaker.
*/
var duringTurnOf = (player = { kind: "controller" }) => ({
	kind: "turnOf",
	player
});
/**
* "The first [card type] played each round" (Steve Rogers, Living Legend: "Reduce the cost of the first ally
* played each round by 1"). FAQ "Steve Rogers (#1B)" (RRG 1.8 p. 59): applies to the very first ally played each
* round, whatever form they're in when it's played — so this reads the round count, not the phase's. `player`: whose
* plays count; `{ kind: "each" }` counts every player's ("played" names no player, so Living Legend uses it, #888).
*/
var firstThisRound = (cardType, player = you) => ({
	kind: "playedThisRound",
	player,
	cardType,
	atMost: 0
});
/** "The total cost of all allies beneath it" (Hydra Prison, `trors`). */
var totalPrintedCost = (cardsRef) => ({
	kind: "totalPrintedCost",
	cards: cardsRef
});
/**
* "X is the number of printed resources on that card" (the Hawkeye ally 04011, Kate Bishop, reading a card
* discarded to pay its own cost). `types` narrows to some icon types; absent counts all four, wild included. Over the
* cards an ability discarded from a deck (a `moveCards` bind, a `discardFromDeckSlot` cost), an icon counts as often as
* a `deckDiscardIconsCount` rule says (docs/phase7-wave7.md §3.56).
*/
var totalPrintedResources = (cardsRef, types) => ({
	kind: "totalPrintedResources",
	cards: cardsRef,
	...types ? { types } : {}
});
/**
* "The number of delay counters recorded in the campaign log" (MC10 p. 15). Reads the snapshot the campaign froze
* into this game, so it is 0 in a game that is not part of a campaign.
*/
var campaignLogValue = (field, read = {}) => ({
	kind: "campaignLog",
	field,
	...read.seat ? { seat: read.seat } : {},
	...read.of ? { of: read.of } : {}
});
/** "If <card> is in the campaign pool" (MC21 p. 17): the field lists this card id, option or instruction id. */
var campaignLogHas = (field, value, read = {}) => ({
	kind: "campaignLog",
	field,
	has: value,
	...read.seat ? { seat: read.seat } : {}
});
/** "If the <X> box is checked" — and with `set: false`, the printed "if it is not". */
var campaignLogIsSet = (field, set = true, read = {}) => ({
	kind: "campaignLog",
	field,
	isSet: set,
	...read.seat ? { seat: read.seat } : {}
});
/** "If N or more <X> are recorded in the campaign log". */
var campaignLogAtLeast = (field, n, read = {}) => ({
	kind: "campaignLog",
	field,
	atLeast: n,
	...read.seat ? { seat: read.seat } : {},
	...read.of ? { of: read.of } : {}
});
/**
* "…equal to the number of secret counters recorded for that environment" (MC50 p. 11; docs/phase7-wave9.md §3.74):
* the number a `cardState` field recorded for the counter `counter` on the card `card`, the card id the field lists
* (the card's front face). 0 for a card or a counter that was not recorded.
*/
var campaignLogCardCounter = (field, card, counter, read = {}) => ({
	kind: "campaignLog",
	field,
	card: cardId(card),
	counter,
	...read.seat ? { seat: read.seat } : {}
});
/**
* "If <card> was recorded on its <face> side" (MC50 p. 6: "once a board member flips to its attachment side, it
* remains an attachment for the rest of the campaign"; docs/phase7-wave9.md §3.74, §4.1 Q11 = A): a `cardState`
* field recorded `card`, on `face` when one is given. `face` is the other face's card id (or its printed name, for a
* card whose faces are one record), or `CAMPAIGN_LOG_FRONT_FACE` for a card recorded on the face the field lists.
*/
var campaignLogCardRecorded = (field, card, face, read = {}) => ({
	kind: "campaignLog",
	field,
	card: cardId(card),
	...face !== void 0 ? { face } : {},
	...read.seat ? { seat: read.seat } : {}
});
/** "Each <X> recorded in the campaign log", as a query clause narrowing cards to the ones the field names. */
var inCampaignLogField = (field, seat) => ({ inCampaignLogField: {
	field,
	...seat ? { seat } : {}
} });
/**
* "If you have played a [Thwart] event this turn" (Decisive Blow, Forward Momentum, `gam`): at least `atLeast`
* (default 1) of the cards `player` played this turn match `cards`, wherever those cards are now.
* docs/phase7-wave3.md §3.24.
*/
var playedThisTurn = (cards, opts = {}) => ({
	kind: "playedThisTurn",
	player: opts.player ?? you,
	cards,
	...opts.atLeast !== void 0 ? { atLeast: opts.atLeast } : {}
});
/**
* "If you have played another card this phase" (Mulligan, `deadpool` 44048): at least `atLeast` (default 1) of the
* cards `player` played this phase match `cards`, wherever those cards are now. Unlike `playedThisTurn` it outlasts
* the turn: the player phase is one phase (RRG 1.8 "Player Phase", p. 34), and an Action event may be played during
* another player's turn. As a `playOnlyIf` it is read before the card's own play is recorded.
*/
var playedThisPhase = (cards, opts = {}) => ({
	kind: "playedThisPhase",
	player: opts.player ?? you,
	cards,
	...opts.atLeast !== void 0 ? { atLeast: opts.atLeast } : {}
});
/**
* How many cards (of `cardType`, absent: any) `player` has played this round is at most `atMost`. `firstThisRound`
* (above) is the wave 1 "first ally played each round" reading (`atMost: 0`, before the card in question); this is
* the general form wave 3 needs for "If this is the first card you have played this round, return this card to your
* hand" (Clobber, Impede, `gam`) — `atMost: 1` while the card itself resolves, since it counts as played from the
* moment it is played (docs/phase7-wave3.md §3.11).
*/
var playedThisRound = (atMost, opts = {}) => ({
	kind: "playedThisRound",
	player: opts.player ?? you,
	...opts.cardType ? { cardType: opts.cardType } : {},
	atMost
});
/**
* "If the last card you played this round was a Night Thrasher event, reduce the cost to play this card by 1."
* (Kickflip, a custom-content card): the most recent card `player` (default "you") played this round, by play order,
* matches `cards`; false when they have played nothing this round. As the condition of a cost reduction read from the
* hand it sees the play before this card's own (the play is recorded when it commits):
* `constant(costModifier({ delta: -1, appliesTo: { self: true }, activeIn: "hand", while: lastPlayedThisRound(
* query("event", { identitySetOf: you })) }))`.
*/
var lastPlayedThisRound = (cards, opts = {}) => ({
	kind: "lastPlayedThisRound",
	player: opts.player ?? you,
	cards
});
// ../cards/src/dsl/effects.ts
var flatten = (args) => args.flatMap((arg) => Array.isArray(arg) ? flatten(arg) : [arg]);
var withBind = (bind) => bind !== void 0 ? { bind } : {};
/**
* "Draw N cards." `bind`: the cards drawn go in that slot (`chosen(bind)`) and their number in `<bind>.count`, for
* "draw 1 card. If that card has the ICE trait, …" (Cryokinetic Perception, `iceman` 46005): read the card with
* `refMatches(chosen(bind), query, { anywhere: true })`, since it is in hand.
*/
var draw = (n = 1, player = you, opts = {}) => ({
	kind: "draw",
	player,
	amount: amount(n),
	...withBind(opts.bind)
});
var drawUpTo = (n, player = you) => ({
	kind: "drawUpTo",
	player,
	amount: amount(n)
});
var heal = (n, target, opts = {}) => ({
	kind: "heal",
	target,
	amount: amount(n),
	...withBind(opts.bind)
});
/**
* "Deal N damage to X" — not an attack (no guard, no retaliate).
*
* `perTarget`: "deal 2 damage to each enemy for each bomb counter removed from it" (Boom Boom, `mut_gen` 32090) — `n`
* is read once per target, with `theAffectedCard` / `chosen("affected")` that target; a target owed 0 is dealt none.
*
* `by`: "**the player who defeated this scheme** deals 5 damage to the villain" (Lay the Trap, `psylocke` 41016) is
* `dealDamage(5, theVillain, { by: defeatingPlayer })`: the player the card names as dealing it. A ref that names no
* player still deals the damage, by no player (`EffectSpec dealDamage.by`; docs/phase7-wave7.md §4.1 Q2).
*
* **In an "(attack)" ability, after its `attack(...)`:** the engine makes this damage that attack's whenever the target
* is an enemy (RRG 1.8 "Attack (Player Ability Type)", p. 10: the ability is a single attack; owner ruling,
* docs/phase7-wave8.md §4.1 Q47). Write the further instances as plain `dealDamage`: "deal 2 damage to an enemy; for
* each …, choose an enemy and deal 2 damage to it" is `attack(2, …)` then `dealDamage(2, …)`, and every instance
* takes "+1 damage from each attack", names its enemy as attacked (one retaliate each) and counts for "after you
* attack and defeat". Damage to your own identity or an ally is never the attack's. `fromAttack: false` keeps one
* instruction out of the attack; `fromAttack: true` is an attack's damage dealt by this card itself (no hero attack).
*
* `usesAtk` (docs/phase7-wave10.md §3.17): as an attack's damage, this instance "uses their ATK" (Cap's Shield;
* `attackUsedAtk()`). Set for you when the amount reads your identity's ATK (`statOf(yourIdentity, "atk")`); pass
* `usesAtk: true` or `false` only when the card's wording says otherwise.
*/
var dealDamage = (n, target, opts = {}) => ({
	kind: "dealDamage",
	target,
	amount: amount(n),
	...opts.unpreventable ? { unpreventable: true } : {},
	...opts.additional ? { additional: true } : {},
	...opts.fromAttack !== void 0 ? { fromAttack: opts.fromAttack } : {},
	...opts.usesAtk ?? (opts.fromAttack !== false && readsAtkOf(n, yourIdentity)) ? { usesAtk: true } : {},
	...withBind(opts.bind),
	...opts.perTarget ? { perTarget: true } : {},
	...opts.sourceFromEvent ? { sourceFromEvent: true } : {},
	...opts.by ? { by: opts.by } : {}
});
/**
* "You take N damage" / "Take N damage": your identity takes it. `taken` (docs/phase7-wave6.md §3.41, §4.1 Q21): no
* "that event deals N additional damage" bonus (Embiggen!, Cybernetic Arm, Aggressive Energy) adds to it.
* `unpreventable`: "take N unpreventable damage" (docs/phase7-wave11-hero-packs.md §H3.3).
*/
var takeDamage = (n, player = you, opts = {}) => ({
	kind: "dealDamage",
	target: identityOf(player),
	amount: amount(n),
	taken: true,
	...opts.unpreventable ? { unpreventable: true } : {}
});
/**
* `ofRemovedThreat`: "place that threat on …" in an interrupt to a removal; when the removal is part of a move, the
* moved threat goes here instead of to the move's destination (`EffectSpec placeThreat.ofRemovedThreat`).
*/
var placeThreat = (n, target, opts = {}) => ({
	kind: "placeThreat",
	target,
	amount: amount(n),
	...withBind(opts.bind),
	...opts.ofRemovedThreat ? { ofRemovedThreat: true } : {}
});
/**
* "Remove N threat" — not a thwart, unless the ability is labeled "(thwart)": the engine then resolves it as `thwart`
* by your identity (RRG 1.8 "Labeled Ability", p. 26), so either builder may be used there. `ignoreCrisis`: "…, ignoring
* any crisis icons in play" (Cable Arrow, `trors`): steps over the RRG 1.8 "Crisis Icon" (p. 14) check that
* otherwise stops players removing threat from the main scheme while one is in play.
*
* `by`: "**the player who defeated this scheme** removes 5 threat from the main scheme" (Keep Them Busy, `x23` 43018)
* is `removeThreat(5, mainScheme, { by: defeatingPlayer })`: the player the card names as removing it, in place of the
* player using the ability. A ref that names no player still removes the threat, by no player (`EffectSpec
* removeThreat.by`; docs/phase7-wave7.md §4.1 Q2).
*/
var removeThreat = (n, target, opts = {}) => ({
	kind: "removeThreat",
	target,
	amount: amount(n),
	...opts.ignoreCrisis ? { ignoreCrisis: true } : {},
	...withBind(opts.bind),
	...opts.by ? { by: opts.by } : {}
});
var placeDamage = (n, target) => ({
	kind: "placeDamage",
	target,
	amount: amount(n)
});
/**
* "Set his hit point dial to N instead" (Captain America's Helmet, `cap` pack): sets the remaining-hit-points dial
* directly. Not a heal — the card doesn't say "heal" — so it fires no heal event (docs/phase7-wave1.md §3.13).
*/
var setRemainingHitPoints = (n, target) => ({
	kind: "setRemainingHitPoints",
	target,
	amount: amount(n)
});
/**
* "Reset his hit points" (MaGog, `mojo`; docs/phase7-wave6.md §3.67): the dial set to the character's maximum hit
* points, whatever modifies them. `setRemainingHitPoints` caps the amount at the maximum, so this sets no damage, and
* announces `hitPointsReset` ("After MaGog's hit points are reset", `on.hitPointsReset`).
*
* `to` (docs/phase7-wave9.md §3.5, owner decision Q3 = A): "reset his hit points to 10 instead" sets the dial to the
* printed number, not the maximum, and still announces `hitPointsReset`. With a "+5 hit points" attachment that is 10
* of 15; when the attachment leaves, the dial drops to 5 (RRG 1.8 "Hit Points", p. 22).
*/
var resetHitPoints = (target, opts = {}) => opts.to === void 0 ? setRemainingHitPoints(Number.MAX_SAFE_INTEGER, target) : {
	kind: "setRemainingHitPoints",
	target,
	amount: amount(opts.to),
	reset: true
};
/**
* "…get +N to that power for this use" (Rapid Growth 13005, Venom's Pistol; docs/phase7-wave2.md §17.4): a bonus to
* whichever basic power is being used, read off the `basicPowerUsing` event on the stack (`on.basicPowerUsing`
* must be this ability's own trigger) and lasting only for that one activation. Does nothing outside a basic-power
* use — an ability that reaches for this effect with no `basicPowerUsing` on the stack resolves into nothing.
*
* "That power" is the stat powering the use (docs/phase7-wave8.md §4.1 Q54): a basic thwart made with ATK gets the
* bonus to ATK (RRG 1.8 "Assault", p. 8). `opts.stat` is for a card that prints the stat it raises ("it gets +2 THW
* for that thwart", Making an Entrance 20013): the bonus is to that stat whatever powers the use.
*/
var modifyBasicPower = (n, opts = {}) => ({
	kind: "modifyBasicPower",
	amount: amount(n),
	...opts.stat ? { stat: opts.stat } : {}
});
/**
* "That character uses their THW instead of their ATK" (Befuddle 33033, "Interrupt: When a character makes a basic
* attack against attached minion"; docs/phase7-wave6.md §3.32): the basic attack being made deals the attacker's THW
* with its THW modifiers, and no ATK modifier applies (§4.1 Q22). Interrupting the `attack` event (`on.attacks` with
* `attackKind: "basic"`) or a `basicPowerUsing` for an attack; otherwise it is still a basic attack, ATK-field
* consequential damage included.
*/
var useThwInsteadOfAtk = () => ({
	kind: "modifyBasicPower",
	useStat: "thw"
});
/**
* The "(attack)" body: resolves as an attack by your identity (guard, retaliate, "after X attacks" apply).
*
* `keywords` is this activation's own attack-keyword grant — "this attack gains piercing" (Vibranium Arrow, Piercing
* Strike): exact for a played event's one-shot attack, unlike a persistent `constant(...attacksGainKeywords(...))`
* grant, which needs the granting card to stay in play (docs/phase7-wave2.md §3, `RuleSpec attackKeywords`).
*
* `usesAtk` (docs/phase7-wave10.md §3.17; ruling December 17, 2025 (2) #3): the attack "uses their ATK", which
* `attackUsedAtk()` reads (Cap's Shield). Set for you when the amount reads the attacker's ATK: `attack(statOf(
* yourIdentity, "atk"), …)` and `attack(sum(statOf(yourIdentity, "atk"), 2), …)` are marked, `attack(4, …)` is not.
* Pass `usesAtk: true` or `false` only when the card's wording says otherwise.
*
* `ignores: ["guard"]`: "This attack ignores guard" (Hammer Throw, community pack `throg-ptt`), the attack's own
* waiver, as `thwart`'s `ignorePatrol` is the thwart's. It covers the whole attack, so pair it with `anAttackableEnemy`
* as usual: the choice offers the villain past a guard minion too (RRG 1.8 "Ignore", p. 23; "Guard", p. 21). A
* standing "[character] ignores the guard keyword" is `ignores(...)` (`characterIgnores`) instead.
*/
var attack = (n, target, opts = {}) => ({
	kind: "attack",
	target,
	amount: amount(n),
	...opts.usesAtk ?? readsAtkOf(n, opts.attacker ?? yourIdentity) ? { usesAtk: true } : {},
	...opts.overkill ? { overkill: true } : {},
	...opts.attacker ? { attacker: opts.attacker } : {},
	...opts.moveDamageFrom ? { moveDamageFrom: opts.moveDamageFrom } : {},
	...opts.keywords && opts.keywords.length > 0 ? { keywords: opts.keywords } : {},
	...opts.ignores && opts.ignores.length > 0 ? { ignores: opts.ignores } : {},
	...withBind(opts.bind)
});
/**
* The "(thwart)" body: resolves as a thwart by your identity (confused and crisis apply). `ignoreCrisis`: "…,
* ignoring any crisis icons in play" (Cable Arrow, `trors`) — carried through to the removal this thwart makes.
*/
var thwart = (n, target, opts = {}) => ({
	kind: "thwart",
	target,
	amount: amount(n),
	...opts.thwarter ? { thwarter: opts.thwarter } : {},
	...opts.ignoreCrisis ? { ignoreCrisis: true } : {},
	...opts.ignorePatrol ? { ignorePatrol: true } : {},
	...withBind(opts.bind)
});
/**
* `opts.bind`: `<bind>.amount` is how many were actually given (none to a character already at capacity) — "If no
* tough status card was given this way" (Magic Muscle, `hood` 24070; docs/phase7-wave4.md §3.60).
*/
var giveStatus = (target, status, opts = {}) => ({
	kind: "giveStatus",
	target,
	status,
	...opts.bind !== void 0 ? { bind: opts.bind } : {}
});
var stun = (target) => giveStatus(target, "stunned");
var confuse = (target) => giveStatus(target, "confused");
/** "Give X a tough status card". */
var giveTough = (target, opts = {}) => giveStatus(target, "tough", opts);
/**
* "Discard each [status] card from X" / the removal half of "replace that status card with a different status card"
* (Vapors of Valtorr, `drs` pack). Every card of that type the target holds (a character holding several, Colossus,
* loses all of them) unless `opts.count` caps it per target ("discard a tough status card", Steel Fist, `mut_gen`
* 32008); a character with none is unaffected. `opts.bind`: `<bind>.amount` is how many were actually discarded,
* summed ("If you discarded no tough status cards this way", Homesick, 32025; docs/phase7-wave6.md §3.6).
*/
var removeStatus = (target, status, opts = {}) => ({
	kind: "removeStatus",
	target,
	status,
	...opts.count !== void 0 ? { count: opts.count } : {},
	...opts.bind !== void 0 ? { bind: opts.bind } : {}
});
/**
* "Replace that [`from`] status card with a [`to`] status card" (Vapors of Valtorr, `drs` 09035): one effect, so a
* target is replaced only if it holds a `from` card and has room for a `to` card, and is a valid target only then
* (`EffectSpec giveStatus.replacing`; ruling Jun 20, 2024, post-RRG 1.5 #215: a Stalwart enemy's tough card cannot be
* replaced).
*/
var replaceStatus = (target, from, to) => ({
	kind: "giveStatus",
	target,
	status: to,
	replacing: from
});
var exhaust = (target) => ({
	kind: "exhaust",
	target
});
var ready = (target) => ({
	kind: "ready",
	target
});
/** "Discard X" for a card in play. */
var discard = (target) => ({
	kind: "discardFromPlay",
	target
});
/**
* "Defeat a non-[Elite] minion." (Nova Prime, `stld` 17002; docs/phase7-wave3.md §3.9): a character defeated by
* effect rather than by damage. Everything that sees an ordinary defeat sees this one (interrupts, When Defeated,
* Victory X, `cannotBeDefeated`); a villain's stage falls the same way "Villain Defeat" (RRG 1.8 p. 47) describes,
* and an identity's player is eliminated. Characters only.
*
* `ignoreWhenDefeated`: "Defeat a … minion … Ignore any 'When Defeated' abilities on that minion." (Coup de Grâce,
* `cw` 56016; docs/phase7-wave10-box-heroes.md B3.2) → `defeat(chosen("minion"), { ignoreWhenDefeated: true })`. The
* defeated card's own When Defeated abilities do not resolve (RRG 1.8 "Ignore", p. 23); Victory X, its attachments'
* "when attached minion is defeated" and other cards' responses to the defeat all still do.
*/
var defeat = (target, opts = {}) => ({
	kind: "defeat",
	target,
	...opts.ignoreWhenDefeated !== void 0 ? { ignoreWhenDefeated: opts.ignoreWhenDefeated } : {}
});
/**
* A player sits the scenario out (`EffectSpec sitOutScenario`; MC45 p. 20, MC50 p. 6; owner decision 66B,
* docs/phase7-wave9.md §4.1): eliminated without a defeat and, during setup, taken out of the count of players who
* started the scenario, so every per player value is the remaining players'. Resolve it in a campaign's
* `beforeScenarioSetup` window, before anything is placed for the old count.
*/
var sitOut = (player) => ({
	kind: "sitOutScenario",
	player
});
/**
* "… return it to its owner's hand **instead of discarding it**" (Regroup, `drax` 19032; docs/phase7-wave3.md §3.45):
* from an interrupt to a character's defeat, the card goes to `to` instead of its discard pile. It is still defeated.
*
* Also the defeated card's own When Defeated ability, whose leaving step follows it (RRG 1.8 "When Defeated
* Abilities", p. 48). With `boostCardOf` (docs/phase7-wave10.md §3.10):
* - "When Defeated: Give this card to the enemy leader as a facedown boost card." (Falcon, `cw` 56150) is
*   `whenDefeated(setDefeatDestination(boostCardOf(enemyLeader)))`;
* - "Forced Interrupt: When a minion is defeated, give it to the enemy leader as a facedown boost card." (Dangerous
*   Recruits, 56091) is `forcedInterrupt(on.defeated(…), setDefeatDestination(boostCardOf(
*   enemyLeader)))`.
*/
var setDefeatDestination = (to) => ({
	kind: "setDefeatDestination",
	to
});
/**
* "… as a facedown boost card": the defeat destination that is `enemy`'s boost cards (`BoostCardDestination`,
* docs/phase7-wave10.md §3.10), for `setDefeatDestination` only. The card is still defeated and leaves play; it waits
* facedown on the first card `enemy` names in play and is turned up at that enemy's next activation (RRG 1.8 "Boost,
* Boost Icon", p. 11). A Victory X card goes to the victory display instead, and with no such enemy in play the card is
* discarded as normal. A card that is not being defeated is given with `giveBoostCard(enemy, { card })`.
*/
var boostCardOf = (enemy) => ({
	kind: "boostCardOf",
	enemy
});
/**
* "Cosmo does not take consequential damage for this use." (Cosmo, `stld` 17020, errata RRG 1.8 p. 67; docs/phase7-
* wave3.md §3.21): cancels the named character's pending consequential damage from its current attack or thwart.
* `character` defaults to the ability's own card.
*/
var cancelConsequentialDamage = (character = self) => ({
	kind: "cancelConsequentialDamage",
	character
});
/**
* "Dust takes +1 consequential damage after this attack" (Dust, `cyclops` 33012; docs/phase7-wave6.md §3.31): adds
* `n` (signed) to the named character's pending consequential damage from its current attack or thwart, for that one
* use. The standing form ("Havok takes +1 consequential damage") is the rule `takesConsequentialDamage`.
*/
var modifyConsequentialDamage = (n, character = self) => ({
	kind: "modifyConsequentialDamage",
	character,
	amount: amount(n)
});
/**
* `opts.upTo`: "(to a maximum of 10)" (Growth Spurt, `gmw` 16001b; Drax's vengeance counters, `drax`) — places at
* most as many as bring the card to that total, locally to this effect (docs/phase7-wave3.md §3.10). `opts.bind`:
* `<bind>.amount` reports how many were actually placed.
*/
var addCounters = (counterType, n, target = self, opts = {}) => ({
	kind: "addCounters",
	target,
	counterType,
	amount: amount(n),
	...opts.upTo !== void 0 ? { upTo: amount(opts.upTo) } : {},
	...opts.bind !== void 0 ? { bind: opts.bind } : {}
});
/**
* "This card gains surge" (`surge()`), or "**it** gains surge" of another card being revealed (`surge(eventTarget)` in
* an interrupt on `on.encounterCardRevealed(...)`: Portal Through Time, `aoa` 45027).
*/
var surge = (target) => ({
	kind: "gainSurge",
	...target ? { target } : {}
});
var ifThen = (condition, then, otherwise) => ({
	kind: "if",
	condition,
	then: flatten([then]),
	...otherwise !== void 0 ? { otherwise: flatten([otherwise]) } : {}
});
/**
* The printed "Then": "…. Then, discard Quinjet." The effects run only if the text before them fully resolved (RRG 1.8
* "'Then'", p. 44): a required choice before it that found nothing skips them. Post-"then" text is also not a part of
* the ability of its own when the engine asks whether the ability can be initiated at all (RRG 1.8 "Choose (Game
* Element)", p. 12). Plain "and"/a new sentence is not a "then": list those effects after the choice as usual.
*/
var andThen = (...effects) => ({
	kind: "then",
	effects: flatten(effects)
});
/**
* One printed sentence whose responses wait for all of it: "Change to Gamma energy form and deal 7 damage to an enemy"
* (engine `EffectSpec sentence`; FFG rulings 126, Dec 8, 2023 and 137, Jan 11, 2024). Use it only where a ruling or the
* printed "and" needs it: a flat list keeps the response window between its effects.
*/
var sentence = (...effects) => ({
	kind: "sentence",
	effects: flatten(effects)
});
/**
* One option of `chooseOne`; `when` limits it to states where it can happen, `tag` names it (`OptionSettings`).
*
* A `spendResources` written as one of the option's own effects is made `required` (engine `EffectSpec
* spendResources.required`): once chosen, the payment is made in full. Whether an unpayable option is offered is the
* engine's call from the source card (`executeChooseOne`): a PLAYER card's is not (RRG 1.8 "Choose (Option)", p. 12), an
* ENCOUNTER card's is, since only a missing target bars it (owner decision 2026-10-20 (A), following the February 28,
* 2026 Spell Blast ruling; it reverses wave 7 Q8 and wave 9 Q33). A "may spend ... instead" that is a payment tied to a
* result keeps `when: canPayResources(...)`. A spend nested deeper (inside an `ifThen`, a `forEachPlayer`) is left as written.
*/
var option = (label, ...rest) => {
	const isSettings = (r) => !Array.isArray(r) && !("kind" in r);
	const all = rest.filter(isSettings);
	if (all.length > 1) throw new Error(`option "${label}": give its settings ({ when, tag }) in one object`);
	const settings = all[0];
	const effects = rest.filter((r) => !isSettings(r));
	return {
		label,
		...settings?.tag !== void 0 ? { tag: settings.tag } : {},
		...settings?.when ? { condition: settings.when } : {},
		effects: flatten(effects).map((effect) => effect.kind === "spendResources" && !effect.x ? {
			...effect,
			required: true
		} : effect)
	};
};
/** "Choose one: …" / "Choose to either … or …" (made by you). */
var chooseOne = (...options) => chooseOneBy(you, ...options);
var chooseOneBy = (chooser, ...options) => ({
	kind: "chooseOne",
	chooser,
	options
});
/** "Choose a player." Refer to them with `chosenPlayer(slot)`. */
var choosePlayer = (slot = "player", chooser = you, opts = {}) => ({
	kind: "choosePlayer",
	slot,
	chooser,
	...opts.among ? { among: opts.among } : {}
});
var isForEachPlayerOptions = (r) => !Array.isArray(r) && typeof r === "object" && r !== null && "bind" in r && !("kind" in r);
var forEachPlayerOf = (players, rest, order) => {
	const opts = rest.find(isForEachPlayerOptions);
	return {
		kind: "forEachPlayer",
		players,
		effects: flatten(rest.filter((r) => !isForEachPlayerOptions(r))),
		...order,
		...withBind(opts?.bind)
	};
};
/**
* "Each player …": the effects run once per player with `thatPlayer`, in player order. Engine reading (authority step
* 5): RRG 1.8 "Each Player" p. 17 lets the first player choose the order; use `forEachPlayerInChosenOrder` where it can
* change the outcome. Options (`{ bind }`): `ForEachPlayerOptions`.
*/
var forEachPlayer = (players, ...rest) => forEachPlayerOf(players, rest, {});
/**
* "Each player …" where the order the players resolve it in can change the outcome (each player reveals or takes a
* card from one shared pile): the first player orders the players first (RRG 1.8 "Each Player", p. 17;
* docs/phase7-wave11-scenarios.md §S7 E27). One player is not asked. Otherwise as `forEachPlayer`.
*/
var forEachPlayerInChosenOrder = (players, ...rest) => forEachPlayerOf(players, rest, { order: "firstPlayerChooses" });
/**
* "Choose a/an X" (`count` for "X enemies"). `upTo`: a printed "up to X" — at least one whenever a legal target exists
* (docs/phase7-wave3.md §4 Q16, decided by the user on 2026-09-23). `optional`: only for a printed "may", which lets the
* chooser pick none. With no legal target nothing is asked either way, so neither is needed for "if able".
*/
var chooseTarget = (slot, q, opts = {}) => ({
	kind: "chooseTarget",
	slot,
	query: q,
	chooser: opts.chooser ?? you,
	...opts.upTo ? { upTo: true } : {},
	...opts.optional ? { optional: true } : {},
	...opts.count !== void 0 ? { count: amount(opts.count) } : {},
	...opts.prompt !== void 0 ? { prompt: opts.prompt } : {}
});
/**
* "Choose a player" whose effects act on the minions (or, with `kind: "enemy"`, the enemies) engaged with that player:
* Explosive Arrow, Multi-Gun, Spray Fire and the like (issue #911, Quin 2026-11-20). Only players with one engaged are
* offered, and one such player is chosen without asking (`choosePlayer`'s `among`). With none engaged anywhere no
* player is chosen, so the effects on that player's minions find nothing while the rest of the ability (the villain's
* damage) resolves. Engine reading (authority step 5), the owner's decision: naming a player with no engaged minion
* changes nothing the card does.
*/
var choosePlayerWithEngaged = (slot = "player", kind = "minion") => choosePlayer(slot, you, { among: playersWhere(exists(query(kind, { engagedWithPlayer: thatPlayer }))) });
var bindTargets = (slot, target) => ({
	kind: "bindTargets",
	slot,
	target
});
/**
* "Rhino attacks you" / "Green Goblin attacks with +X ATK" (Death from Above).
*
* `atkBonus` is scoped to exactly the attack this call initiates — use it, never a `modifyStat(..., "endOfPhase")`
* ahead of the call, which would also buff any *other* activation in the same phase (a second copy of the card, a
* surge chain, another player's reveal).
*/
var enemyAttack = (enemies, opts = {}) => ({
	kind: "enemyAttack",
	enemies,
	...opts.against ? { against: opts.against } : {},
	...opts.targetCharacter ? { targetCharacter: opts.targetCharacter } : {},
	...withBind(opts.bind),
	...opts.noBoost ? { boost: false } : {},
	...opts.afterCurrentActivation ? { after: "currentActivation" } : {},
	...opts.additionalResolution ? { additionalResolution: true } : {},
	...opts.atkBonus !== void 0 ? { atkBonus: amount(opts.atkBonus) } : {},
	...bonusTiming(opts),
	...opts.keywords && opts.keywords.length > 0 ? { keywords: opts.keywords } : {},
	...activationBoost(opts)
});
/** `enemyAttack`/`enemyScheme`/`enemyActivates`' `bonusAfterInterrupts`: `EffectSpec enemyAttack.statBonusTiming`. */
var bonusTiming = (opts) => opts.bonusAfterInterrupts ? { statBonusTiming: "afterInterrupts" } : {};
/** `enemyAttack`/`enemyScheme`'s activation-scoped boost changes (docs/phase7-wave5.md §4.1 Q66). */
var activationBoost = (opts) => ({
	...opts.extraBoostCards !== void 0 ? { extraBoostCards: amount(opts.extraBoostCards) } : {},
	...opts.boostIconsEach !== void 0 ? { boostIconsEach: amount(opts.boostIconsEach) } : {}
});
/**
* "The villain schemes" / "Green Goblin schemes with +X SCH" — `enemyAttack`'s `atkBonus`, for a scheme activation;
* `extraBoostCards` / `boostIconsEach` as `enemyAttack`'s.
*
* `divert` (docs/phase7-wave9.md §3.9): "Place 1 threat from that activation here instead of on the main scheme if
* there is 5 or less threat on this card" is `divert: { to: self, if: valueAtMost(threatOn(self), 5) }`; `amount` is
* 1 unless given. Up to that much of what the activation would place on the main scheme goes on `to` instead, with
* `if` read at the place-threat step. "When an enemy would attack you, it schemes instead" is this effect inside
* `replaceTriggeringEvent`, on a `would` interrupt to the attack.
*/
var enemyScheme = (enemies, opts = {}) => ({
	kind: "enemyScheme",
	enemies,
	...opts.against ? { against: opts.against } : {},
	...opts.noBoost ? { boost: false } : {},
	...withBind(opts.bind),
	...opts.schBonus !== void 0 ? { schBonus: amount(opts.schBonus) } : {},
	...bonusTiming(opts),
	...activationBoost(opts),
	...opts.divert ? { divert: {
		amount: opts.divert.amount ?? 1,
		to: opts.divert.to,
		...opts.divert.if ? { if: opts.divert.if } : {}
	} } : {},
	...opts.wouldPlaceThreat ? { wouldPlaceThreat: flatten(opts.wouldPlaceThreat) } : {}
});
/**
* "Venom activates against you" (Biting Retort, `sm` 27082): the enemies activate against the player the way the
* villain phase activates them, attacking a player in hero form and scheming against one in alter-ego form, read when
* the effect resolves (RRG 1.8 "Activation", p. 6; docs/phase7-wave5.md §4.1 Q67). Not `enemyAttack`, which is only
* for "attacks you". The options are `enemyAttack`'s and `enemyScheme`'s: `atkBonus` / `keywords` apply if it is an
* attack, `schBonus` if it is a scheme, `extraBoostCards` / `boostIconsEach` (§4.1 Q66) to either.
*/
var enemyActivates = (enemies, opts = {}) => ({
	kind: "enemyActivation",
	...opts.boostCards ? { boostCards: opts.boostCards } : {},
	enemies,
	...opts.against ? { against: opts.against } : {},
	...withBind(opts.bind),
	...opts.noBoost ? { boost: false } : {},
	...opts.afterCurrentActivation ? { after: "currentActivation" } : {},
	...opts.atkBonus !== void 0 ? { atkBonus: amount(opts.atkBonus) } : {},
	...opts.keywords && opts.keywords.length > 0 ? { keywords: opts.keywords } : {},
	...opts.schBonus !== void 0 ? { schBonus: amount(opts.schBonus) } : {},
	...bonusTiming(opts),
	...activationBoost(opts)
});
/**
* "That minion attacks another enemy" (Moondragon, `drax` 19013): `attacker` attacks `target`, an enemy attacking an
* enemy. An attack, not an activation (docs/phase7-wave3.md §3.23, §4 Q12): no boost card, no defense, and "when this
* enemy attacks" abilities stay silent; the target's tough, retaliate and the attacker's overkill apply. Pair with
* `enemyToAttack` for the two choices. `bind`: `<bind>.made`, `.damage`, `.defeated`.
*/
/**
* "If the Gamora hero or ally is in play, she attacks you (resolve her ATK against you without exhausting her)." (Old
* Rivals, `nebu` 22031): a friendly character (hero-form identity or controlled ally) attacks `player`'s identity, as
* her controller's attack. `bind`: `<bind>.made` (0 when no attack was made). docs/phase7-wave4.md §3.26.
*/
/**
* "While Karma is in play, take control of that minion and treat it as a [Controlled] ally with a blank text box. Its
* THW is equal to its printed SCH and it takes 2 consequential damage after it thwarts or attacks." (Karma, `rogue`
* 38011): `treatAsAlly(chosen("minion"), [CONTROLLED], 2)`, lasting while this card is in play. docs/phase7-wave4.md
* §3.29.
*/
var treatAsAlly = (target, traits, consequential) => ({
	kind: "treatAsAlly",
	target,
	traits,
	thwFromSch: true,
	consequential
});
/**
* "If there is 4 threat here, take control of Black Cat as an ally." (Black Cat, `fne` 60169): you take control of
* each target minion its own constant (`constant(treatSelfAsAlly(…))`) treats as an ally right now; nothing
* happens to one whose constant does not hold. `ifThen(threatAtLeast(self, 4), takeControl(self))`.
* docs/phase7-wave11-scenarios.md §S3.8.
*/
var takeControl = (target) => ({
	kind: "takeControl",
	target
});
/**
* "When a boost card on an enemy attacking you would be turned faceup, discard it instead." (Defiance, `vision`
* 26018): the boost card resolving now is discarded, its Boost ability and icons never applied; from Defiance's
* facedown window (`boostCardTurningFaceup`, issue #348) it is never turned up. docs/phase7-wave4.md §3.35.
*/
var discardBoostCard = (opts = {}) => ({
	kind: "discardBoostCard",
	...withBind(opts.bind)
});
var friendlyCharacterAttacks = (attacker, player = you, opts = {}) => ({
	kind: "friendlyCharacterAttacks",
	attacker,
	player,
	...withBind(opts.bind)
});
/**
* "That player makes a basic attack or thwart with a character they control. That character gets +1 THW and +1 ATK for
* this use." (Cell Phone, `jubilee` 47019; docs/phase7-wave8.md §3.64): `basicPowerBy(chosenPlayer("player"),
* ["attack", "thwart"], { bonus: { thw: 1, atk: 1 } })`. `player` chooses a ready character of theirs, one of `powers`
* and a legal target, and the ordinary basic power is made, on anyone's turn: the character exhausts, guard, crisis,
* patrol and "cannot" rules hold, a stunned or confused character loses the status card instead, "basic" triggers hear
* it, an ally takes its consequential damage. `bonus` is on that character for that use only. Not optional; with no
* legal use nothing happens, so gate the ability and the player choice with `canUseBasicPower`.
*
* `terms` (engine `BasicPowerTerms`, docs/phase7-wave11-hero-packs.md §H3.14): "make a basic thwart without exhausting
* (even if you are exhausted). For this thwart, your hero gets +1 THW and ignores the patrol keyword and any crisis
* icons in play." (Grapnel Launcher, `jj` 61023) is `basicPowerBy(you, ["thwart"], { bonus: { thw: 1 }, terms: {
* character: "identity", withoutExhausting: true, ignores: ["patrol", "crisis"] } })`, gated with the same terms
* (`canUseBasicPower(["thwart"], you, terms)`).
*/
var basicPowerBy = (player, powers, opts = {}) => {
	if (powers.length === 0) throw new Error("basicPowerBy needs at least one power");
	if (opts.terms?.ignores && !powers.includes("thwart")) throw new Error("basicPowerBy ignores are for a thwart");
	return {
		kind: "basicPowerBy",
		player,
		powers,
		...opts.bonus ? { bonus: opts.bonus } : {},
		...opts.terms ? { terms: opts.terms } : {}
	};
};
/**
* An enemy attacks another enemy (engine `EffectSpec enemyAttacksEnemy`). `boost: true` deals the attacker its boost card
* (a villain or villainous minion only) and turns any already on it; `boost: "held"` deals none and turns only those
* already on it ("do not give it a boost card", Excessive Force 56090). `atkBonus` and `keywords` are "+1 ATK for this
* attack and this attack gains piercing": carried by this attack only.
*/
var enemyAttacksEnemy = (attacker, target, opts = {}) => ({
	kind: "enemyAttacksEnemy",
	attacker,
	target,
	...opts.boost ? { boost: opts.boost } : {},
	...opts.atkBonus !== void 0 ? { atkBonus: amount(opts.atkBonus) } : {},
	...opts.keywords && opts.keywords.length > 0 ? { keywords: opts.keywords } : {},
	...withBind(opts.bind)
});
/**
* "Choose a minion. That minion attacks another enemy of your choice." — both choices, then the attack. The first
* choice only offers a card with another enemy it could attack (`canAttackOneOf`), so an ability with none has no
* valid target (RRG 1.8 "Target", pp. 42–43); pair the action with `while: enemyCanAttackAnother(...)` so it cannot be
* initiated (and its cost paid) for nothing. `attackers` is the printed "a minion"; the target is any other enemy the
* chosen one may attack.
*/
var enemyToAttack = (attackers, opts = {}) => {
	const attackerSlot = opts.attackerSlot ?? "attacker";
	const targetSlot = opts.targetSlot ?? "attacked";
	const who = {
		kind: "slot",
		slot: attackerSlot
	};
	return [
		chooseTarget(attackerSlot, {
			...attackers,
			canAttackOneOf: { categories: ["enemy"] }
		}),
		chooseTarget(targetSlot, {
			categories: ["enemy"],
			attackableBy: who,
			excluding: who
		}),
		enemyAttacksEnemy(who, {
			kind: "slot",
			slot: targetSlot
		}, {
			...opts.bind ? { bind: opts.bind } : {},
			...opts.boost ? { boost: true } : {}
		})
	];
};
/** The `while` for `enemyToAttack`: some card `attackers` matches has another enemy it could attack. */
var enemyCanAttackAnother = (attackers) => ({
	kind: "exists",
	query: {
		...attackers,
		canAttackOneOf: { categories: ["enemy"] }
	}
});
/**
* `extraBoostCards` accepts a live `Amount`, not just a literal number — "give him an additional boost card for
* each side scheme in play" (Master Strategist, `trors`, docs/phase7-wave2.md §3.11) needs `countOf(query
* ("sideScheme"))`, and the engine's own `EffectSpec` (`packages/engine/src/spec.ts`) already types the field as
* `number | ValueSpec`; this DSL wrapper hadn't been updated to match until Master Strategist needed it.
*/
/**
* `keywords` — "the attack gains piercing" (Crossfire's Rifle boost, `trors`): the engine reads the granted var only
* while an *attack* activation is on the stack (`resolve/apply-effect.ts` `case "modifyAttack"` stamps the var
* unconditionally, but `enemy-activation.ts`'s scheme path never reads it), so "if this boost resolves during an
* attack" needs no separate condition here — a boost that resolves during a scheme activation harmlessly no-ops.
*/
var modifyAttack = (change) => ({
	kind: "modifyAttack",
	...change.overkill ? { overkill: true } : {},
	...change.extraBoostCards !== void 0 ? { extraBoostCards: amount(change.extraBoostCards) } : {},
	...change.atkBonus !== void 0 ? { atkBonus: amount(change.atkBonus) } : {},
	...change.extraDamage !== void 0 ? { extraDamage: amount(change.extraDamage) } : {},
	...change.threatBonus !== void 0 ? { threatBonus: amount(change.threatBonus) } : {},
	...change.removesThreat ? { removesThreat: true } : {},
	...change.damageTo ? { damageTo: change.damageTo } : {},
	...change.removesThreatFrom ? { removesThreatFrom: {
		scheme: change.removesThreatFrom.scheme,
		...change.removesThreatFrom.thwart ? { thwart: true } : {}
	} } : {},
	...change.keywords && change.keywords.length > 0 ? { keywords: change.keywords } : {},
	...change.preventAllDamage ? { preventAllDamage: true } : {},
	...change.bind !== void 0 ? { bind: change.bind } : {},
	...change.preventDamage !== void 0 ? { preventDamage: amount(change.preventDamage) } : {},
	...change.defenseUsesAtk ? { defenseUsesAtk: true } : {},
	...change.boostIconsEach !== void 0 ? { boostIconsEach: amount(change.boostIconsEach) } : {},
	...change.noBoost ? { noBoost: true } : {}
});
/**
* "Give the villain N additional boost cards for this activation": the extra cards go to the villain only while the
* villain is the activating enemy; a minion activating gets nothing extra (ruling, February 28, 2026 (6), Pirate Lackey:
* "Because the villain is not activating, do not give it a boost card"). For "this enemy" / "the activating enemy"
* wording use plain `modifyAttack({ extraBoostCards })`. With `name`, only that named villain (Mansion Attack, Masterful Mirage).
*/
var extraBoostCardsForVillain = (count = 1, name) => ifThen(refMatches(activatingEnemy, query("villain", name === void 0 ? {} : { name })), modifyAttack({ extraBoostCards: count }));
/**
* "That thwart removes 1 additional threat" (Operative Skill, `gambit` 37013; docs/phase7-wave6.md §3.55), from an
* interrupt to a thwart in progress (`on.thwarts(...)`): the thwart (basic, "(thwart)" ability or event) removes N more
* as part of its one removal, so a crisis icon or patrol still stops all of it and its "after" responses see the
* total. Outside a thwart it does nothing.
*/
var modifyThwart = (change) => ({
	kind: "modifyThwart",
	extraThreat: amount(change.extraThreat)
});
/**
* "Declare Valkyrie the defender without exhausting her" (Shieldmaiden, 25011) / "declare him the defender without
* exhausting him" (Colossus, Bamf!) / "Exhaust it and declare it the defender" (Mutant Protectors, `{ exhaust: true
* }`): docs/phase7-wave4.md §3.22. A hero declared this way makes a basic defense (its DEF reduces the damage).
*/
var declareDefender = (character, opts = {}) => ({
	kind: "declareDefender",
	character,
	...opts.exhaust ? { exhaust: true } : {}
});
/**
* "Resolve this attack against each minion engaged with that player" (Thor, 25013; docs/phase7-wave4.md §3.22): the
* player attack in progress also hits every other card `targets` names, as additional resolutions of one attack.
*/
/**
* "Choose 1 set-aside modular encounter set at random, then shuffle it into the encounter deck" (The Hood: Making
* Connections 1A's Setup, The Hood II/III, Promised Prosperity, Crime State, Field Recruitment; docs/phase7-wave4.md
* §3.18). `bind`: `<bind>.made`.
*/
var shuffleInSetAsideModularSet = (bind) => ({
	kind: "shuffleInSetAsideModularSet",
	...withBind(bind)
});
/**
* "Choose 1 set-aside encounter set at random, reveal its SHOW environment and …" (docs/phase7-wave6.md §3.62): a random
* set-aside modular set (seeded), whose card matching `reveal` the first player reveals from the set-aside area (full
* reveal procedure; not "revealed from the encounter deck", so a SHOW environment does not surge), after which the rest
* of the set joins the encounter deck. `placement`:
* - `"shuffleIn"` (the default): "shuffle its remaining cards into the encounter deck" (MojoMania 1B, `mojo` 39025b);
* - `"shuffledOnTop"`: "Shuffle the rest of that modular set and place it on top of the encounter deck" (Wheel of
*   Genres, Stopped, 39026b).
*
* `bind`: `<bind>.made`, 1 when a set was chosen, 0 with none left set aside (`setAsideModularSetCount` asks first).
*/
var revealFromSetAsideModularSet = (reveal, opts = {}) => ({
	kind: "shuffleInSetAsideModularSet",
	...withBind(opts.bind),
	reveal,
	...opts.placement ? { placement: opts.placement } : {}
});
/**
* "When Crossfire attacks, he attacks the friendly character with the fewest remaining hit points" (Crossfire, `hood`
* 24026; docs/phase7-wave4.md §3.21): the enemy attack being initiated is against that character instead, and its
* controller is the attacked player. A new attack against a character is `enemyAttack`'s `targetCharacter` (Speed
* Demon: "Speed Demon attacks that character").
*/
var retargetAttack = (character) => ({
	kind: "retargetAttack",
	character
});
/**
* "Change the target of this attack to a friendly character of your choice" (docs/phase7-wave7.md §3.66), from an
* interrupt to a player's attack: the innermost player attack that has not dealt its damage is against `character`
* instead, with the same attacker, damage, keywords and source. Choose `character` among `canTakeThisAttack`
* candidates (RRG 1.8 "Target", p. 43); one that cannot take the damage is never the new target.
*/
var retargetPlayerAttack = (character) => ({
	kind: "retargetAttack",
	attack: "player",
	character
});
var resolveAttackAgainst = (targets) => ({
	kind: "resolveAttackAgainst",
	targets
});
var atEndOfAttack = (...effects) => ({
	kind: "atEndOfAttack",
	effects: flatten(effects)
});
/**
* "When a character thwarts attached scheme, … If that thwart defeats attached scheme, place 2 evidence counters."
* (Stakeout `jj` 61014; docs/phase7-wave11-hero-packs.md H3.12): effects held on the innermost thwart and resolved as
* it finishes, before its responses, with that thwart's results readable (`eventDealt("defeated")`,
* `eventResult("threatRemoved")`). Set up from the interrupt, so it resolves even after the card left play with the
* defeated scheme.
*/
var atEndOfThwart = (...effects) => ({
	kind: "atEndOfThwart",
	effects: flatten(effects)
});
var atEndOfRound = (...effects) => ({
	kind: "atEndOfRound",
	effects: flatten(effects)
});
/**
* "After that thwart ends, …" (Making an Entrance, `vnm` 20013) — the generic sibling of `atEndOfAttack` for
* either an attack or a scheme/thwart activation (`EffectSpec atEndOfActivation`, already landed for a Boost
* ability's own "after this activation ends"; this is its first DSL wrapper for a player-side interrupt). Reads
* `currentActivationFrameId`, which already matches a `thwart` event frame alongside `attack`/`enemyAttack`/
* `enemyScheme`, so an interrupt to `basicPowerUsing` on a thwart still finds the right frame to defer onto.
*/
var atEndOfActivation = (...effects) => ({
	kind: "atEndOfActivation",
	effects: flatten(effects)
});
/**
* "Until the end of the turn, heal 2 damage from Rocket Raccoon **each time** you deal any amount of damage to an
* enemy." (Schadenfreude, `gmw` 16032; docs/phase7-wave3.md §3.17, §3.30): a lasting "each time …" effect. Every
* event matching `on` until `until` resolves `effects` — mandatory, before that event's responses (RRG 1.8 "Delayed
* Effect", p. 15), matched with this card as "self" and its controller as "you". `on` is any `EventPattern`
* (`on.youDealDamage(ENEMY)` for Schadenfreude). Not created outside the period it names (RRG 1.8 "Lasting
* Effects", p. 26).
*/
var eachTimeUntil = (until, on, ...effects) => ({
	kind: "eachTimeUntil",
	until,
	on,
	effects: flatten(effects)
});
/**
* "Reduce that amount to N" (Cosmic Flight, `cw` 56100: "When Captain Marvel would take more than 3 damage from an
* attack, reduce that amount to 3"): in an interrupt to damage, the damage still pending, read as this resolves, is
* lowered to `n` if it is higher. Not a prevention (nothing that answers prevented damage hears it); the amount dealt
* is unchanged. `bind`: `<bind>.amount` taken off, `<bind>.made`.
*/
var reduceDamageTo = (n, opts = {}) => ({
	kind: "reduceDamageTo",
	amount: amount(n),
	...opts.bind !== void 0 ? { bind: opts.bind } : {}
});
/** "Prevent N of that damage" (absent = all of it). */
/**
* "Prevent [N of] that damage". `{ bind }`: `<bind>.amount` is how much was prevented ("the amount prevented this way",
* Deflection; "if 2 or more damage was prevented this way", Telekinetic Force Field; docs/phase7-wave4.md §3.20).
*/
var preventDamage = (n, opts = {}) => ({
	kind: "preventDamage",
	...n !== void 0 ? { amount: amount(n) } : {},
	...withBind(opts.bind)
});
/**
* "Increase that amount by N" on an interrupted damage event (Beast Mode, `hood` 24014: "When a stunned or confused
* friendly character would take any amount of damage, increase that amount by 1"; Controller, 24024: "… by that
* character's ATK"). The mirror of `preventDamage`. docs/phase7-wave4.md §3.52.
*/
var increaseDamage = (n) => ({
	kind: "increaseDamage",
	amount: amount(n)
});
/**
* "When damage would be dealt to Luke Cage, … reduce that damage by 1" (Metal Bracer, `luke_cage` 62010): the damage
* dealt goes down by N, and the amount taken with it, so it can be 0 dealt (ruling August 26, 2026 - Ruling 2). Pair it
* with `wouldBeDealt` on the interrupt so it resolves before a tough status card. Not a prevention (`preventDamage`).
*/
var reduceDamage = (n) => ({
	kind: "reduceDamage",
	amount: amount(n)
});
/**
* "… If [condition], repeat this effect" (Out for Blood, `hood` 24023): `effects` resolve, then `condition` is read with
* what they bound, and while it holds they resolve again, each time with their own bindings cleared.
* docs/phase7-wave4.md §3.54.
*/
var repeatWhile = (condition, ...effects) => ({
	kind: "repeatWhile",
	effects: flatten(effects),
	while: condition
});
/**
* "**For each** S.H.I.E.L.D. support you control, choose: remove 1 threat from a scheme, or deal 1 damage to an enemy"
* (All-Points Bulletin, `aos` 50003): `effects` resolve `times` times, the count read once as the effect starts. Each
* pass is a separate instance with its own choices, and a later pass may choose the same target again (RRG 1.8 "'For
* Each'", p. 20). `repeatTimes(countOf(query(…)), chooseOne(option(…), option(…)))`. A "for each" with no "choose" is
* a single instance instead: `dealDamage(countOf(…), target)`.
*/
var repeatTimes = (times, ...effects) => ({
	kind: "repeatTimes",
	times: amount(times),
	effects: flatten(effects)
});
/**
* "**For each** character you control, choose to either exhaust **that character** or place 1 threat …" (Security
* Cameras, `aos` 50097): `effects` resolve once for each card `cards` names as the effect begins, the pass's card read
* with `chosen(slot)`. Each pass is a separate instance (RRG 1.8 "'For Each'", p. 20); a card that left its zone before
* its pass is skipped; with two or more cards waiting, `chooser` (default: you) picks which is next.
* `forEachCard("character", each(query("character", { controller: "you" })), chooseOne(…))`. A "for each" that never
* reads the card is `repeatTimes`.
*/
var forEachCard = (slot, cards, ...rest) => {
	const isOpts = (r) => !Array.isArray(r) && typeof r === "object" && r !== null && ("chooser" in r || "bind" in r) && !("kind" in r);
	const opts = rest.find(isOpts);
	return {
		kind: "forEachCard",
		cards,
		slot,
		...opts?.chooser ? { chooser: opts.chooser } : {},
		...opts?.bind !== void 0 ? { bind: opts.bind } : {},
		effects: flatten(rest.filter((r) => !isOpts(r)))
	};
};
var preventThreat = (n) => n === void 0 ? { kind: "preventThreat" } : {
	kind: "preventThreat",
	amount: amount(n)
};
/** "… instead": the interrupted event doesn't happen; these resolve in its place (RRG "Replacement Effect"). */
var instead = (...effects) => ({
	kind: "replaceTriggeringEvent",
	with: flatten(effects)
});
/** RRG "Cancel": the interrupted event doesn't resolve. */
var cancelIt = () => ({ kind: "cancelTriggeringEvent" });
/**
* "[star] Boost: … cancel this activation": inside a `boost(...)` ability, cancels the enemy attack or scheme this boost
* card is resolving for. The rest of the Boost ability still resolves; then the activation ends (no damage or threat,
* its other boost cards discarded unturned). `cancelIt()` finds nothing in a Boost ability, which has no triggering
* event.
*/
var cancelBoostedActivation = () => ({ kind: "cancelBoostedActivation" });
/**
* "Treat the next card you spend as if it has double the resources." (community pack `yondu-dh`, Jackpot!): a rule for
* `applyRuleUntil(doubleNextCardSpent(), "endOfRound")`. The first card from hand the granting ability's controller
* spends in a later payment generates double, and the grant is used up by it (`RuleSpec doubleNextCardSpent`).
*/
var doubleNextCardSpent = () => ({ kind: "doubleNextCardSpent" });
/** "Cancel its 'When Revealed' effects". */
var cancelWhenRevealed = () => ({ kind: "cancelWhenRevealed" });
/** "Cancel the effects of that card and discard it". */
var cancelRevealedCard = () => ({ kind: "cancelRevealedCard" });
/**
* "Until …, X gets +N [stat]" on fixed targets. `{ nextBasic: ["attack", "thwart"] }` is "that ally gets +2 THW and
* +2 ATK for its next basic thwart or attack action this phase" (Psychic Kicker, 34034; docs/phase7-wave6.md §3.39,
* §4.1 Q23): the bonus waits for the target's next basic power of those kinds, applies to that use and ends with it
* (or at the end of the phase). Two `modifyStat`s with the same `nextBasic` end together on the first such power.
*/
var modifyStat = (stat, n, target, until) => ({
	kind: "modifyStatUntil",
	stat,
	amount: amount(n),
	target,
	until: typeof until === "string" ? until : {
		kind: "nextBasicPower",
		powers: until.nextBasic
	}
});
/** "Each character that player controls gets +N [stat] until …" — a live query that also catches later arrivals. */
var modifyStatOf = (stat, n, affects, until) => ({
	kind: "modifyStatUntil",
	stat,
	amount: amount(n),
	affects,
	until
});
/**
* "She gains retaliate 1 until the end of the phase." (Pulsar Shield, `mts` 21009; Cuts Both Ways, `cw` 56050):
* `gainKeywordUntil({ name: "retaliate", value: 1 }, yourIdentity, "endOfPhase")`. docs/phase7-wave4.md §3.39.
*/
var gainKeywordUntil = (keyword, target, until) => ({
	kind: "grantKeywordUntil",
	keyword,
	target,
	until
});
var gainTraitUntil = (t, target, until) => ({
	kind: "grantTraitUntil",
	trait: t,
	target,
	until
});
/**
* "You gain each of the attached character's TRAITS until the end of the round." (Skin Contact, `rogue` 38001a; Energy
* Transfer, 38007; docs/phase7-wave6.md §3.50): `target` gains every trait `source`'s characters have, printed and
* granted, read live (they follow the source's trait changes), never its keywords or text. `source` is fixed as this
* resolves.
*
* The grant ends at `until` or when `source` leaves play (FFG ruling October 9, 2026 - Ruling 1, which revises wave 6
* Q28): Rogue's cards use `gainTraitsOfUntil(chosen("host"), yourIdentity, "endOfRound")`, and Touched moving does not
* end it. `{ whileAttached }` is an optional generic extra bound (no card uses it now): the grant also ends once that
* card is no longer attached to `source` (or to `to`, when given).
*/
var gainTraitsOfUntil = (source, target, until, options = {}) => ({
	kind: "grantTraitUntil",
	traitsOf: source,
	target,
	until,
	...options.whileAttached ? { whileAttached: {
		card: options.whileAttached,
		to: options.to ?? source
	} } : {}
});
/**
* "Treat your identity's text box as if it were blank (except for [TRAITS]) until the next villain phase begins"
* (Pestilence, `aoa` 45083; Plague and Pestilence 45088; docs/phase7-wave8.md §3.13):
* `blankTextBoxUntil(identityOf(you), "nextVillainPhaseBegins")`; "until the end of the phase" on any card (Edison's
* Giant Robot). On an identity the whole card is blank, both faces and its keywords, traits and the stat line kept
* (RRG 1.8 "Text Box", p. 44; "Traits", p. 45), as under the constant `blanksTextBox`.
*/
var blankTextBoxUntil = (target, until, opts = {}) => ({
	kind: "blankTextBox",
	target,
	until,
	...opts.forPlayers ? { forPlayers: opts.forPlayers } : {}
});
/**
* "Each player who discarded a card this way may treat this card's printed text box as if it were blank until the end
* of the phase" (Cemented, a custom-content side scheme): a blank for the players `players` names only (engine
* `EffectSpec blankTextBox.forPlayers`). The card keeps its text for the game and everyone else; for those players its
* constant rules do not bind them and its actions are not theirs to trigger. Inside `forEachPlayer`, `thatPlayer`
* names the player the iteration is on: `blankTextBoxForPlayers(self, thatPlayer, "endOfPhase")`.
*/
var blankTextBoxForPlayers = (target, players, until) => blankTextBoxUntil(target, until, { forPlayers: players });
/**
* A `RuleSpec` restriction that outlives its own card — "You cannot change form until your next turn ends." (Care
* for Cassie, `ant` 12025) / "You cannot ready your identity until your next turn ends." (Need for Speed, `qsv`
* 14024): both discard themselves in the same breath that imposes the restriction, so it has to survive as a
* lasting effect rather than a constant ability (RRG 1.8 "Lasting Effects", p. 26). `until` also accepts the
* ordinary phase/round/turn boundaries any other lasting effect does; `"endOfNextTurn"` is the one both printed
* obligations need (docs/phase7-wave2.md §22 — the reading of "your next turn" when created during that player's
* own turn: the turn after this one, never zero-length). `player` names whose turn `"endOfNextTurn"` waits for;
* absent, the rule's own player, then the ability's controller. `cannotChangeFormUntil`/`cannotReadyUntil` below
* are the two named conveniences the pool's own cards need; reach for `applyRuleUntil` directly for any other
* `RuleSpec`.
*
* `"endOfAttack"` is "until after that attack resolves": the attack in progress, or with `{ attack: "initiated" }`
* the one the next `enemyAttack` of the same ability initiates — put this effect **before** that `enemyAttack` (In
* Cold Blood, `sm` 27029; engine spec.ts `applyRuleUntil`).
*
* `"endOfPaidFor"` is "that attack" on a resource ability: the rule lasts until the ability or card the payment paid
* for (slot `paidFor`) finishes resolving, so a later use is untouched (docs/phase7-wave6.md §3.30; see
* `thatAttackGainsKeywords`).
*
* `"nextVillainPhaseBegins"` is "until the start of the next (unskipped) villain phase" (Run Them to Ground 61020;
* docs/phase7-wave11-hero-packs.md H3.8): the rule ends as the next villain phase played begins, and a skipped one
* (`skipNextVillainPhase`) never begins, so it lasts through it.
*
* `"endOfPlayerPhase"` is "until the end of the player phase" (docs/phase7-wave11-hero-packs.md H3.9): the end of the
* player phase in progress, or of the next one when made in the villain phase.
*/
var applyRuleUntil = (rule, until, player, options = {}) => ({
	kind: "applyRuleUntil",
	rule,
	until,
	...player ? { player } : {},
	...options.attack ? { attack: options.attack } : {}
});
/**
* "Generate a [energy] resource for your 'Optic Blast' ability. **That attack** gains piercing and ranged" (Ruby
* Quartz Visor 33003; docs/phase7-wave6.md §3.30): an effect of a `resource(...)` ability. The attack made by the
* ability or card the payment paid for (slot `paidFor`) gains `keywords`, for that one use only.
*/
var thatAttackGainsKeywords = (keywords) => applyRuleUntil({
	kind: "attackKeywords",
	keywords,
	via: { inSlot: "paidFor" }
}, "endOfPaidFor");
/**
* "Ignore each boost icon ([boost]) and each 'Boost' ability for this attack" (Aerial Agility, `angel` 42004;
* docs/phase7-wave7.md §3.67): an effect of an interrupt to the enemy's attack ("When an enemy attacks"), or of
* anything else that resolves during it. Every boost card of that attack is still turned faceup and discarded, adds 0
* and resolves no "Boost" ability; nothing is canceled (RRG 1.8 "Ignore", p. 23). Ends with the attack. Not
* `modifyAttack({ noBoost: true })`, which deals no boost card at all. Outside an attack or activation it does nothing.
*/
var ignoreBoostForThisAttack = () => applyRuleUntil({ kind: "ignoreBoost" }, "endOfAttack");
/** "You cannot change form until your next turn ends." */
var cannotChangeFormUntil = (until, player = you) => applyRuleUntil({
	kind: "cannotChangeForm",
	player
}, until, player);
/** "You cannot ready [target] until your next turn ends." */
var cannotReadyUntil = (target, until, player) => applyRuleUntil({
	kind: "cannotReady",
	target
}, until, player);
/**
* "Until the end of the round, you may look at the top card of the encounter deck at any time." (Sector Scan;
* docs/phase7-wave5.md §3.28): `mayLookAtTopOfEncounterDeckUntil("endOfRound")`. A lasting rule frozen to the
* resolving player; no game state changes, and only that player's view (`faceVisible` with a viewer) shows the card.
*/
var mayLookAtTopOfEncounterDeckUntil = (until, player = you) => applyRuleUntil({
	kind: "mayLookAtTopOfEncounterDeck",
	player
}, until);
/**
* "Reduce the cost of the next card that player plays this phase/round by N." `cardFilter` narrows which played
* card consumes it — "the next Avenger ally played this phase" (Avengers Tower, `cap` pack): `{ trait: AVENGER,
* categories: ["ally"] }`. Omit for the unfiltered "next card" (Helicarrier).
*/
var reduceNextCardCost = (player, n, duration, cardFilter, opts = {}) => ({
	kind: "reduceNextCardCost",
	player,
	amount: amount(n === "toZero" ? 0 : n),
	...n === "toZero" ? { toZero: true } : {},
	duration,
	...cardFilter ? { cardFilter } : {},
	...opts.into ? { into: opts.into } : {},
	...opts.anyPlayer ? { anyPlayer: true } : {}
});
/**
* "Each player may search their deck and discard pile for an Avenger or S.H.I.E.L.D. card and add it to their hand.
* Reduce the cost to play each of those cards by 2 until the end of the phase." (Evaluate Threat, `hercules` 59028;
* docs/phase7-wave10-hero-packs.md H3.11) → `reduceCostOfCards(chosen("found"), 2, "phase")` after the search binds
* `found`. One reduction for each card the ref names, kept by that card wherever it goes, used by the next play of that
* card by any player and gone at the end of the phase (rulings June 2, 2026 – Ruling 2 (4), "for the next time it is
* played that phase, even if bounced", and July 9, 2026 – Ruling 3 (3), "not repeatedly").
*/
var reduceCostOfCards = (cardsRef, n, duration) => ({
	kind: "reduceNextCardCost",
	player: you,
	amount: amount(n),
	duration,
	cards: cardsRef
});
/**
* "Assign each of the discarded cards to a different ally at the mission. If a resource icon on the ally matches a
* resource icon on the card assigned to it, that ally participates." (MC45 p. 6, steps 1 and 2 of a mission attempt;
* docs/phase7-wave8.md §3.36) → `pairCards(chosenCards("discarded"), ALLY_AT_THE_MISSION, "pairing")`. The player
* assigns each card of `cards` to a different card `characters` matches; a [wild] on either side matches any icon.
* Binds `<bind>.matched` (the characters whose card matches, a slot), `<bind>.paired` (every character given a card),
* `<bind>.pairs` and `<bind>.count` (how many pairs were made, and how many match).
*/
var pairCards = (cards, characters, bind, opts = {}) => ({
	kind: "pairCards",
	cards,
	with: characters,
	chooser: opts.chooser ?? you,
	match: "resourceIcon",
	wild: "either",
	...opts.limit ? { limit: opts.limit } : {},
	bind
});
/**
* "The next [card] you play costs N additional resources" (Physical Toll, `drs` pack) — the mirror of
* `reduceNextCardCost`, which the engine stores as the same signed lasting effect. The price is floored at 0.
*/
var increaseNextCardCost = (player, n, duration, cardFilter) => ({
	kind: "reduceNextCardCost",
	player,
	amount: amount(-n),
	duration,
	...cardFilter ? { cardFilter } : {}
});
/**
* "Discard this obligation after you play an event" (Physical Toll, `drs` pack): a delayed effect whose timing
* point is the next matching card that player plays, the sibling of `atEndOfRound`/`atEndOfAttack`. Fires once,
* after that card's play has finished resolving, whatever round that is.
*/
var afterNextCardPlayed = (player, cardFilter, ...effects) => ({
	kind: "afterNextCardPlayed",
	player,
	effects,
	...cardFilter ? { cardFilter } : {}
});
/**
* A player's own zone(s): "your deck", "your discard pile", or several searched as one pool ("search your deck
* **and** discard pile for a Doctor Strange card" — Mystical Studies, For Asgard!, Agent Coulson, Hail Hydra!;
* docs/phase7-wave1.md §3.16). `z` is one zone or a list.
*/
var zone = (z, player = you, opts = {}) => ({
	kind: "zone",
	zone: z,
	player,
	...opts.filter ? { filter: opts.filter } : {},
	...opts.top !== void 0 ? { top: amount(opts.top) } : {},
	...opts.topmostOnly ? { topmostOnly: true } : {},
	...opts.bottommostOnly ? { bottommostOnly: true } : {},
	...opts.random !== void 0 ? { random: amount(opts.random) } : {}
});
/** "The top N cards of your deck". */
var topOfDeck = (n, player = you) => zone("deck", player, { top: n });
/**
* The cards a ref names (in play, or wherever the ref finds them). `opts.random`: that many of them, picked by the
* game's seeded RNG, fewer when fewer are there: "discard 1 upgrade you control at random" is
* `selectCards("up", cards(each(query("upgrade", { controller: "you" })), undefined, { random: 1 }))` then
* `discard(chosen("up"))` (`CardSelector ref.random`).
*/
var cards = (ref, filter, opts = {}) => ({
	kind: "ref",
	ref,
	...filter ? { filter } : {},
	...opts.random !== void 0 ? { random: amount(opts.random) } : {}
});
/**
* The cards a ref names that are in that zone of their owner right now: "tuck that event **from your discard pile**
* under this card" (Ionic Physiology, `wonder_man` 58002) → `tuckCards(cardsFrom("discard", eventTarget), self)`. A
* named card that is anywhere else is not selected, so the ability is not offered while none is there, and a tuck that
* finds its card gone as it resolves does not resolve (RRG 1.8 "'Then'", p. 44).
*/
var cardsFrom = (ownerZone, ref, filter) => ({
	kind: "ref",
	ref,
	ownerZone,
	...filter ? { filter } : {}
});
/**
* "The encounter deck" (and/or its discard pile): the active villain's. `deckOf` names another villain's deck where
* the card text does ("Reveal the top card of *his* deck"; docs/phase7-wave1.md §4.2, open). The third argument is the
* deck's `top` N, or options: `{ topmostOnly: true }` is "the topmost [X] in the encounter discard pile", the first
* match only (Sentinel Mark VIII, Master of Magnetism, Zola's Experiments; docs/phase7-wave6-handoff.md §3.76).
*/
var encounterCards = (zones, filter, topOrOpts, deckOf) => {
	const opts = topOrOpts === void 0 ? {} : typeof topOrOpts === "number" || "kind" in topOrOpts ? { top: topOrOpts } : topOrOpts;
	return {
		kind: "encounter",
		zones,
		...filter ? { filter } : {},
		...opts.top !== void 0 ? { top: amount(opts.top) } : {},
		...deckOf ? { deckOf } : {},
		...opts.topmostOnly ? { topmostOnly: true } : {},
		...opts.random !== void 0 ? { random: amount(opts.random) } : {}
	};
};
/** Scenario cards set aside at setup (a signature side scheme before Breakout 1A puts it into play). */
/** `opts.random`: that many of the matching cards, picked by the game's seeded RNG (also "one copy" of a card with
* several identical set-aside copies, e.g. "a copy of the Norn Stone upgrade", `mts` 21186a). */
var encounterSetAside = (filter, opts = {}) => ({
	kind: "encounterSetAside",
	...filter ? { filter } : {},
	...opts.random !== void 0 ? { random: amount(opts.random) } : {}
});
/**
* "Your leader's set-aside player cards" (Now It's Personal, MC56 p. 16): the basic player cards of the effect's team's
* own leader still set aside (`CardSelector encounterSetAside.yourLeadersCards`). None cooperatively (MC56 p. 6).
*/
var yourLeadersSetAsideCards = () => ({
	kind: "encounterSetAside",
	yourLeadersCards: true
});
/** "Place the active counter on Wrecker" / "Move the active counter to …" (The Wrecking Crew insert). */
var setActiveVillain = (villain) => ({
	kind: "setActiveVillain",
	villain
});
/** The removed-from-game area: "search … set-aside area, and removed-from-game area for …" (Loose Ends, 27135). */
var removedFromGameCards = (filter) => ({
	kind: "removedFromGame",
	...filter ? { filter } : {}
});
/**
* The victory display, the one the players share (docs/phase7-wave7.md §3.49): "put a side scheme from the victory
* display into play" (Temporal Leap, 40013) is `chooseCards(slot, victoryDisplayCards(query("sideScheme")), …)`, and
* "Search your deck, discard pile, hand, and victory display for X" (40031) is `anyOfCards(zone(["deck", "discard",
* "hand"], you, { filter }), victoryDisplayCards(filter))` followed by `shuffleDeck()`, since the deck was searched.
* `opts.random`: that many of the matching cards, picked by the game's seeded RNG, fewer when fewer are there ("Choose a
* random Thunderbolt minion from the victory display", Down but Not Out, `aos` 50137).
*/
var victoryDisplayCards = (filter, opts = {}) => ({
	kind: "victoryDisplay",
	...filter ? { filter } : {},
	...opts.random !== void 0 ? { random: amount(opts.random) } : {}
});
/**
* "Add [this card] and that side scheme to the victory display" (Forced Amnesia, 40010; docs/phase7-wave7.md §3.49):
* `moveCards(from, "victoryDisplay")`. A card in play leaves play without being defeated (no When Defeated, no "after
* … is defeated" response); a card in a discard pile is moved; one already there stays.
*/
var addToVictoryDisplay = (from, bind) => moveCards(from, "victoryDisplay", bind);
/**
* A player's set-aside area; "your set-aside nemesis set" is `setAside(you, { nemesisSetOf: you })`. `opts.random`:
* that many of the matching cards, picked by the game's seeded RNG, fewer when fewer are there ("Reveal a random card
* from your set-aside nemesis set", Bag of Tricks, `fne` 60175).
*/
var setAside = (player = you, filter, opts = {}) => ({
	kind: "setAside",
	player,
	...filter ? { filter } : {},
	...opts.random !== void 0 ? { random: amount(opts.random) } : {}
});
/**
* The cards in a scenario out-of-play area, e.g. "The Collection" (docs/phase7-wave3.md §3.14): `scenarioArea(name)`
* as a `CardSelector` ("discard 1 card from The Collection"); `{ scenarioArea: name }` is already a valid
* `CardDestination` for `moveCards`' own `to`, with no wrapper needed ("put it faceup into The Collection"), and
* `moveCards(from, { scenarioArea: name }, undefined, { facedown: true })` puts cards in facedown ("put 1[per_hero] card
* from the top of your deck facedown into Damnation", community pack `mephisto-nep`).
*
* `opts.random`: that many of the area's cards at random, for a facedown area whose cards nobody can tell apart: "look
* at 1 card in Damnation -> shuffle it back into its owner's deck" is
* `moveCards(scenarioArea("Damnation", undefined, { random: 1 }), "deckShuffle")` (each card goes to its own owner's
* deck). Count with `scenarioAreaCount(name, filter)`; "your cards in Damnation" is the filter `{ owner: "you" }`.
*/
var scenarioArea = (name, filter, opts = {}) => ({
	kind: "scenarioArea",
	name,
	...filter ? { filter } : {},
	...opts.random !== void 0 ? { random: amount(opts.random) } : {}
});
/**
* "Prepare the evidence" (MC50 p. 18, by the three steps of p. 5; docs/phase7-wave9.md §3.29 (a)): the evidence cards
* of the encounter set `from` are separated by kind, each kind is shuffled and gives one card to the hidden pile
* `onePerGroupTo`, and the rest are shuffled together into the hidden pile `restTo`. No player sees a card, and the
* log records the two sizes only. Deals nothing when a pile of either name is already there (a campaign's envelopes).
*/
var dealHiddenPiles = (from, piles) => ({
	kind: "dealHiddenPiles",
	from,
	groupBy: "evidenceKind",
	onePerGroupTo: piles.onePerGroupTo,
	restTo: piles.restTo
});
/**
* "Set the A.I.M. and S.H.I.E.L.D. envelopes aside so that you can access them during the scenario" (MC50 p. 19;
* docs/phase7-wave9.md §3.75): in a campaign game, each hidden pile of `piles` is the cards of the campaign-log field
* it names (a sealed field is read from the sealed part of the frozen log, which nothing else in a game reads), the
* cards of the shared field `revealedField` start faceup as cards that came out of `rest.to`, and every other
* evidence card of the encounter set `rest.set` is shuffled into the hidden pile `rest.to`. Logged with sizes only.
* Does nothing in a standalone game: gate the scenario's own `dealHiddenPiles` on `not(inCampaign)`.
*
* `seedHiddenPiles({ aim: "aimEnvelope" }, "evidence", { set: "executive_board_evidence", to: "shield" })`.
*/
var seedHiddenPiles = (piles, revealedField, rest) => ({
	kind: "seedHiddenPiles",
	piles: Object.fromEntries(Object.entries(piles).map(([pile, field]) => [pile, { campaignLogField: field }])),
	revealed: { campaignLogField: revealedField },
	rest: {
		set: rest.set,
		to: rest.to
	}
});
/**
* "Gain N cards from the [pile] envelope" (Zemo's Manipulations 1B, `aos` 50167b; docs/phase7-wave9.md §3.29 (a)): that
* many cards of the hidden pile at random, or every card left when fewer are there, are turned faceup for every
* player (MC50 p. 18). `bind`: `<bind>.count` is how many were gained. An ability whose only effect is this cannot be
* used on an empty pile; where the gain follows something else, guard it with `hiddenPileCount(pile)`.
*/
var gainFromHiddenPile = (pile, count = 1, bind) => ({
	kind: "gainFromHiddenPile",
	pile,
	count: amount(count),
	...bind !== void 0 ? { bind } : {}
});
/**
* "Make an accusation by guessing a means, a motive, and an opportunity, along with the board member associated with
* that combination" (The Accusation 2A, `aos` 50168a; MC50 p. 19; docs/phase7-wave9.md §3.29 (b)): `player` (the first
* player unless another is named) chooses one row of `grid` that is not crossed out, a row with no evidence card the
* players have gained. `grid` is the scenario's combinations as card ids (`EvidenceCombination` rows from `@mc/content`).
* The row's board member is the accused: `each(theAccused)` from then on, in this ability and any later one. No hidden
* pile is read; `identifyMole` does that.
*/
var accuse = (grid, player = firstPlayer) => ({
	kind: "accuse",
	player,
	grid
});
/**
* "Use the cards in the A.I.M. envelope to identify the mole." (The Accusation 2B, `aos` 50168b; MC50 p. 19;
* docs/phase7-wave9.md §3.29 (b)): the hidden pile `hidden` is turned faceup and the row of `grid` its cards make names
* the mole, compared with the accusation. Afterward, in this ability and any later one: `each(theMole)`,
* `accusationWrongGuesses` ("for each guess you got wrong", 0 to 4) and `accusedWrong` ("if you accused the wrong board
* member"). It reveals the pile itself, so no `revealHiddenPile` goes before it.
*/
var identifyMole = (hidden, grid) => ({
	kind: "identifyMole",
	hidden,
	grid
});
/** "Create '[name]' game area" (The Grand Collection 1A, docs/phase7-wave3.md §3.14). Empty; a no-op if it exists. */
var createScenarioArea = (name) => ({
	kind: "createScenarioArea",
	name
});
/**
* An empty scenario area that is in play and under no player's control (the mission area, MC45 p. 5;
* docs/phase7-wave8.md §3.33). `closed` (the default): its cards "cannot be affected by card abilities unless the
* ability refers to" the area, which a script does with `inScenarioPlayArea` on a query or `reaches` on the ability.
* Cards go there with `putIntoPlay(card, player, { into: { scenarioPlayArea: name } })`.
*/
var createScenarioPlayArea = (name, opts = {}) => ({
	kind: "createScenarioPlayArea",
	name,
	closed: opts.closed ?? true
});
/**
* "Each card tucked here": the cards tucked under the card(s) `under` names, in the order they were tucked. `filter`
* keeps the matching ones; `random` picks that many of them with the game's seeded RNG ("discard 1 of those cards at
* random", Hunting the Spider-Bride, `silk` 52031; "deal 1 random minion here …", The Raft, `bp` 51018;
* docs/phase7-wave9.md §3.39, §3.40), fewer when fewer are there.
*/
var tuckedUnder = (under, opts = {}) => ({
	kind: "tucked",
	under,
	...opts.filter ? { filter: opts.filter } : {},
	...opts.random !== void 0 ? { random: amount(opts.random) } : {}
});
/**
* "Search the encounter deck, discard pile, **and set-aside area** for X" (Kang's Wrath 4B, 11013b; docs/phase7-
* wave2.md §10.1/§17.1): every card any listed selector names, each once, in the order listed — one pool across
* several zones for a single `selectCards`/`chooseCards`, rather than searching each zone as a separate effect.
*/
var anyOfCards = (...of) => ({
	kind: "anyOf",
	of
});
/**
* "Search … for at most N of X": the first `n` cards `from` names, in its own order (an encounter search: the deck
* top-down, then the discard pile). Fewer or none is not an error. The copies not taken stay where they were
* (docs/phase7-wave3.md §3.50). For a pick that matters to the player, use `chooseCards` with `max` instead.
*/
var atMost = (n, from) => ({
	kind: "atMost",
	count: amount(n),
	of: from
});
/**
* "Search … for **one copy** of X" / "for **a copy** of X" / "for X and reveal **it**": `atMost(1, from)`. A card
* with several printed copies is several instances, and a plain selector would name every one of them.
*/
var oneCopyOf = (from) => atMost(1, from);
/**
* "Find Touched and set it aside" / "find Touched and attach it to another character" (Rogue; docs/phase7-wave6.md
* §3.48): the first card `find(q, { owner })` names goes to `to` — a `CardDestination`, or `{ attachTo: host }`. A card
* already there stays put; each deck searched is shuffled after (RRG 1.8 "Search", p. 39), also when nothing was found
* (§4.1 Q77), which leaves the text before a "then" unresolved. `bind`: the found card, in that slot.
*
* docs/phase7-wave10-hero-packs.md H3.4 (RRG 1.8 "Find", p. 19):
* - `to: "reveal"`: "find X and reveal it". You reveal it in full; a card faceup in play is revealed where it is (a
*   minion engages you unless it already was, keeping everything on it, and its reveal keywords and When Revealed
*   resolve). The effects written after the find resolve once the reveal has.
* - `to: "play"`: "Find Amadeus Cho and put him into play" (Protect Humanity, `hercules` 59004), under your control:
*   `findCard({ name: "Amadeus Cho" }, "play", { owner: you })`. Already in play: nothing moves.
* - `choose`: the text names a kind of card, so you pick among every match, in play or out, each offered with the
*   area it is in; one match is found with no prompt. Every deck a match could be in was looked through and is
*   shuffled. "Find a non-Elite minion with at least 6 printed hit points. Reveal it, heal all damage from it, and
*   attach this card to it" (Defeat the Hydra 59002): `findCard(query("minion", { withoutTrait: ELITE, not: {
*   maxPrintedHp: 5 } }), "reveal", { choose: true, bind: "minion" })`, then `heal(…, chosen("minion"))` and
*   `attachCard(self, chosen("minion"))`. A facedown encounter card (a boost card, a dealt card) is never offered.
* - `outOfPlay`: "that is not in play". "Find an encounter side scheme that is not in play and reveal it" (Embody
*   Pathos 59003): `findCard(query("sideScheme", { controller: "encounter" }), "reveal", { choose: true, outOfPlay:
*   true, bind: "scheme" })`; `controller: "encounter"` leaves out player side schemes, which their owners control
*   wherever they are.
* - `perPlayerAs`, with `to: "reveal"`: "… and reveal it, **treating each [per player] on it as 1**" (Embody Pathos;
*   H3.5) is `perPlayerAs: 1` on that same find; see `revealCard`.
* - `anywhere`: "search everywhere in or out of play" (DesignHacker's Summon keyword, community pack `yondu-dh`): beyond
*   what a find reaches, also cards removed from the game, the victory display, the players' facedown dealt encounter
*   cards, facedown encounter cards in play, facedown attachments and boost cards. Wider than Find on purpose.
*/
var findCard = (q, to, opts = {}) => ({
	kind: "findCard",
	query: q,
	...opts.owner ? { owner: opts.owner } : {},
	to,
	...withBind(opts.bind),
	...opts.choose ? { choose: true } : {},
	...opts.outOfPlay ? { outOfPlay: true } : {},
	...opts.anywhere ? { anywhere: true } : {},
	...opts.perPlayerAs !== void 0 ? { perPlayerAs: opts.perPlayerAs } : {}
});
/**
* `options.takenAwayNotCounted`: a card in `bind` that a response to its discard takes away stops counting (a mission
* attempt; `EffectSpec moveCards.takenAwayNotCounted`). By default it keeps counting (docs/phase7-wave7.md §4.1 Q32 = A).
*/
var moveCards = (from, to, bind, options = {}) => ({
	kind: "moveCards",
	cards: from,
	to,
	...withBind(bind),
	...options.takenAwayNotCounted ? { takenAwayNotCounted: true } : {},
	...options.shuffleEvenIfEmpty ? { shuffleEvenIfEmpty: true } : {},
	...options.facedown ? { facedown: true } : {},
	...options.encounterTop !== void 0 ? { encounterTop: amount(options.encounterTop) } : {}
});
/**
* "Each player shuffles 1 copy of Shawarma into their deck" (Save the Shawarma Place, `mts` 21182a): `from` is an
* unowned, shared pool (`encounterSetAside`), so `to` needs an owner to send the card to; `player` supplies it
* (`EffectSpec.moveCards.assignOwnerTo`, docs/phase7-wave4.md §3.10's own campaign-card family).
*/
var grantOwnedCards = (from, to, player = you) => ({
	kind: "moveCards",
	cards: from,
	to,
	assignOwnerTo: player
});
/**
* "Shuffle the top card of the encounter deck into each player's deck" (Mysterio II, `sm` 27085), "place that card in
* your discard pile" (Mysterio I): `to` means `player`'s hand, deck or discard pile, whoever owns the cards. An
* encounter card stays unowned there, facedown in a deck and faceup in a discard pile (MC27 p. 13; docs/phase7-wave5.md
* §3.5).
*/
var moveCardsInto = (from, to, player, bind) => ({
	kind: "moveCards",
	cards: from,
	to,
	into: player,
	...withBind(bind)
});
/**
* `maxTotalPrintedCost` (docs/phase7-wave9.md §3.11): "any number of S.H.I.E.L.D. supports with a combined printed
* cost of 6 or less" is `chooseCards(slot, cards(each(…)), { min: 0, max: ANY_NUMBER, maxTotalPrintedCost: 6 })`. The
* engine offers only cards that fit on their own and refuses a selection over the limit.
*/
var chooseCards = (slot, from, opts) => ({
	kind: "chooseCards",
	slot,
	from,
	chooser: opts.chooser ?? you,
	min: opts.min,
	max: opts.max,
	...opts.distinctNames ? { distinctNames: true } : {},
	...opts.maxTotalPrintedCost !== void 0 ? { maxTotal: {
		of: "printedCost",
		atMost: opts.maxTotalPrintedCost
	} } : {},
	...opts.hiddenHands ? { hiddenHands: true } : {},
	...opts.search ? { search: true } : {},
	...opts.note !== void 0 ? { note: opts.note } : {}
});
/**
* "Discard the [superlative] card in your hand" on an encounter card, among `from` (the tied cards): the first player
* picks one (RRG 1.8 "First Player", p. 19), shown facedown when the hand is not theirs (p. 42, "Table Talk"; owner
* answer 211, docs/phase7-wave11-scenarios.md §4.1). One tied card is taken with no prompt.
*/
var firstPlayerPicksFromHand = (slot, from) => chooseCards(slot, from, {
	min: 1,
	max: 1,
	chooser: { kind: "firstPlayer" },
	hiddenHands: true
});
var shuffleDeck = (player = you) => ({
	kind: "shuffleDeck",
	player
});
/** Shuffle a player's separate deck after searching it ("Choose a support from the WEATHER deck", wave 6 §3.46). */
var shuffleSeparateDeck = (name, player = you) => ({
	kind: "shuffleDeck",
	player,
	separateDeck: name
});
var changeForm = (player = you, to) => ({
	kind: "changeForm",
	player,
	...to ? { to } : {}
});
/**
* "Change to your other hero form" (Resize, Swarm Tactics, `ant`/`wsp`; docs/phase7-wave2.md §3.2): a three-sided
* identity's own hero-to-hero change. Never uses the voluntary once-per-round change — that's the *command* path
* (a player choosing to change form), not a card effect (insert, "Rules Clarifications": "If a card ability causes
* a player to change form, it does not count against the one voluntary form change").
*/
var changeToOtherHeroForm = (player = you) => ({
	kind: "changeForm",
	player,
	heroForm: "other"
});
/** "Change to your [Giant] hero form" (Rapid Growth, `wsp`) — the face printed with `t`. */
var changeToHeroFormWithTrait = (t, player = you) => ({
	kind: "changeForm",
	player,
	heroForm: { withTrait: t }
});
/**
* "Change to [Archangel] form" (docs/phase7-wave7.md §3.62): the hero face with that title, for an identity whose hero
* faces print the same traits. A title names one face only (RRG 1.8 "Identity", p. 23); a player already showing it
* does not change form.
*/
var changeToHeroFormNamed = (name, player = you) => ({
	kind: "changeForm",
	player,
	heroForm: { named: name }
});
var resolveSpecials = (cardsQuery) => ({
	kind: "resolveSpecials",
	cards: cardsQuery
});
/**
* `resolveSpecials` for a card named by reference rather than found by query — "attach this card to Nebula and
* resolve its 'Special' ability" (Nebula's Technique attachments, `gmw` 16094–16098): `self` is this exact
* instance, not "any Technique attachment in play" (which could match a different already-attached copy of the
* same non-unique card). The engine's `EffectSpec resolveSpecials` already carries an `of` field for this
* (`separate-deck.test.ts`'s own Invocation-deck usage); this is its first DSL exposure.
*/
/**
* "Resolve the 'Special' ability of [ref]"; `player`: "[that player] must resolve …" (docs/phase7-wave4.md §3.46).
* `opts.bind`: what the Specials' own effects bind comes back as `<bind>.<slot>` / `<bind>.<var>`, and `<bind>.count` is
* how many resolved: Sandslide's "If at least 1 Sandman card was discarded this way" reads
* `countAmong(chosen("<bind>.discarded"), …)` when Surging Sands binds its discard as `"discarded"`
* (docs/phase7-wave5.md §3.7).
* `opts.abilities`: only these abilities, by id, when the text names one of several Specials on the card: "resolve
* Spider-Man's 'Venom Blast' ability" (Web-Shot, `sm` 27034) is `{ abilities: ["27030a.spider-man-constant"] }`, and
* "Spider Camouflage" (the other Special on 27030a) doesn't resolve. Absent: every Special on the card
* (docs/phase7-wave5.md §4.1 Q63).
*/
var resolveSpecialsOf = (ref, player, opts = {}) => ({
	kind: "resolveSpecials",
	of: ref,
	...player ? { player } : {},
	...opts.bind ? { bind: opts.bind } : {},
	...opts.abilities ? { abilities: opts.abilities.map(abilityId) } : {}
});
/**
* "Resolve this card's 'When Revealed' ability" (`of: self`; the boost of Out for Blood, Double Trouble, Sandslide),
* "Resolve each 'When Revealed' ability on each side scheme in play" (`of: each(query("sideScheme"))`; Citywide Crisis,
* `hood` 24059). Each card's incite and surge resolve too, as the When Revealed abilities they are, in the order the
* first player chooses among them and the printed ones (FFG ruling, September 22, 2026; owner decision 2026-10-20, revising
* docs/phase7-wave4.md §4 Q23). `excludeKeywords` leaves keywords out: "Resolve this card's non-surge 'When Revealed'
* ability" (FFG's announced erratum to Change of Venue, same ruling) is `{ excludeKeywords: ["surge"] }`. `bind`:
* `<bind>.count`, how many were resolved, incite and surge included. docs/phase7-wave4.md §3.56.
*/
var resolveWhenRevealedOf = (ref, opts = {}) => ({
	kind: "resolveSpecials",
	of: ref,
	trigger: "whenRevealed",
	...opts.excludeKeywords && opts.excludeKeywords.length > 0 ? { excludeKeywords: opts.excludeKeywords } : {},
	...withBind(opts.bind)
});
/**
* "Resolve the 'When Defeated' ability of each [Acolyte] minion engaged with you" (Zeal for the Cause, `mut_gen` 32164):
* `of: each(query("minion", { trait: trait("ACOLYTE"), engagedWith: "you" }))`. Each card's printed When Defeated
* abilities resolve with the card still in play; "the player who defeated [this card]" (`defeatingPlayer`) inside them
* is the resolving player (`player`, else this ability's "you"; docs/phase7-wave6.md §4.1 Q10). `bind`: `<bind>.count`,
* how many were resolved. docs/phase7-wave6.md §3.17.
*/
var resolveWhenDefeatedOf = (ref, opts = {}) => ({
	kind: "resolveSpecials",
	of: ref,
	trigger: "whenDefeated",
	...opts.player ? { player: opts.player } : {},
	...withBind(opts.bind)
});
/**
* "Resolve the 'Forced Response' on the active villain as if it has at least 1 hit point and attacked you" (Rough
* Riders, `aoa` 45096; docs/phase7-wave8.md §3.11): `resolveForcedResponseOf(theVillain, { remainingHpAtLeast: 1 })`.
* Each card's printed Forced Response abilities resolve with the resolving player (`player`, else this ability's "you")
* as "you". Nothing attacks: no boost card, no damage of an attack, and no "after [enemy] attacks" of another card.
* `remainingHpAtLeast`: while each resolves, its card is considered to have at least that many hit points (§3.10).
* `abilities`: only these, by id. `bind`: `<bind>.count`, how many were resolved.
*/
var resolveForcedResponseOf = (ref, opts = {}) => ({
	kind: "resolveSpecials",
	of: ref,
	trigger: "forcedResponse",
	...opts.player ? { player: opts.player } : {},
	...opts.abilities ? { abilities: opts.abilities.map(abilityId) } : {},
	...opts.remainingHpAtLeast !== void 0 ? { asIf: { remainingHpAtLeast: opts.remainingHpAtLeast } } : {},
	...withBind(opts.bind)
});
/**
* "For each [CELESTIAL] attachment in play, resolve its effect as if the attached villain just schemed against you and
* attacked you" (Celestial Tech, `aoa` 45158; docs/phase7-wave8.md §3.28): `resolveForcedInterruptOf(each(query))`.
* Each card's printed Forced Interrupts whose condition is an enemy attacking or scheming resolve with the resolving
* player (`player`, else this ability's "you") as "you", as if the card they are attached to (or the card itself, for
* "when this enemy attacks") had just done so. Nothing activates: no boost card, no attack or scheme, and no other
* card's "when [enemy] attacks" hears it. `abilities`: only these, by id. `bind`: `<bind>.count`, how many resolved.
*/
var resolveForcedInterruptOf = (ref, opts = {}) => ({
	kind: "resolveSpecials",
	of: ref,
	trigger: "forcedInterrupt",
	...opts.player ? { player: opts.player } : {},
	...opts.abilities ? { abilities: opts.abilities.map(abilityId) } : {},
	...withBind(opts.bind)
});
/**
* "Discard the top card of the encounter deck and resolve each 'Preparation' ability on that card" (Black Widow, `aos`
* 50064 to 50066; MC50 rulebook p. 9; docs/phase7-wave9.md §3.2): `resolvePreparationsOf(chosen("discarded"))` after a
* bound `discardEncounterCards`. The card is named by ref because it is out of play, in the encounter discard pile.
* Each of its Preparation abilities (`preparation(...)`) resolves with the resolving player (`player`, else this
* ability's "you") as "you" and this ability's own triggering event as theirs. `bind`: `<bind>.count`, how many
* resolved, with what they bound under `<bind>.`; the attack in progress records the same number.
*/
var resolvePreparationsOf = (ref, opts = {}) => ({
	kind: "resolveSpecials",
	of: ref,
	trigger: "preparation",
	...opts.player ? { player: opts.player } : {},
	...withBind(opts.bind)
});
/**
* "Resolve the 'Boost' ability of each minion in play" / "… of each minion engaged with you" (Freedom Fighters, `cw`
* 56153; docs/phase7-wave10.md §3.11): `resolveBoostAbilitiesOf(each(query("minion")), { bind: "boosts" })`. Each
* card's Boost abilities (`boost(...)`) resolve with the card where it is, in play: it is not turned up or discarded as
* a boost card. Inside them "this card" is that card, "you" is the resolving player (`player`, else this ability's
* "you": the revealing player, or the player the activation is against) and the triggering event is this ability's
* own. `bind`: `<bind>.count`, how many resolved ("If no 'Boost' abilities were resolved this way":
* `not(varAtLeast("<bind>.count"))`), with what they bound under `<bind>.`.
*
* `borrowedBoostIcons`: what "this card gains [boost][boost]" (`adjustBoostCount`) inside a borrowed ability does.
* Question 10 of the spec (§4.0; owner, 2026-10-11): absent or `"nothing"` is answer A, the default, and the icons do
* nothing (the minion is not a boost card of the activation; RRG 1.8 "Boost", p. 9); `"joinActivation"` is answer B,
* and they are added to the count of the boost card resolving this effect.
*/
var resolveBoostAbilitiesOf = (ref, opts = {}) => ({
	kind: "resolveSpecials",
	of: ref,
	trigger: "boost",
	...opts.player ? { player: opts.player } : {},
	...opts.borrowedBoostIcons ? { borrowedBoostIcons: opts.borrowedBoostIcons } : {},
	...withBind(opts.bind)
});
/** Records `value` now as var `name`, for a comparison later in the same ability (docs/phase7-wave4.md §3.46). */
var setVar = (name, value) => ({
	kind: "setVar",
	name,
	value: amount(value)
});
/**
* "Discard N cards from your hand". `player` may be `eachPlayer`: each chooses from their own hand, in player order.
*
* `filter` narrows which hand cards count: "1 resource of any type" (Power Drain) is `{ filter: ANY_RESOURCE }`, a
* card with a printed resource icon of any of the four types. A player holding fewer matching cards than `n`
* discards every matching one they hold.
*/
var discardFromHand = (n, player = you, opts = {}) => ({
	kind: "discardFromHand",
	player,
	amount: amount(n),
	...opts.random ? { random: true } : {},
	...opts.filter ? { filter: opts.filter } : {}
});
/**
* "A resource of any type": a card with a printed resource icon of any of the four types RRG 1.8 "Resource" (p. 37)
* lists. Printed icons only — the bottom-left corner, not a resource an ability generates (ruling, Jan 11, 2026 (3)).
*/
var ANY_RESOURCE = { anyPrintedResource: [
	"physical",
	"mental",
	"energy",
	"wild"
] };
/**
* "An aspect card": a player card printing one of the four core aspects (Finesse 04033, Jessica Drew's Apartment
* 04034, Superhuman Agility 04031a — docs/phase7-wave2.md §1.2, `TargetQuery.anyAspect`). Matches `printedAspect` as
* well as `aspect`, the same as `aspect` itself does, so an identity-specific card that prints an aspect but belongs
* to a hero's own signature set (Spider-Woman's Venom Blast) still counts. Player card categories only — a hero/
* alter-ego identity has no printed aspect of its own.
*/
var ANY_ASPECT_CARD = query([
	"ally",
	"event",
	"upgrade",
	"support"
], { anyAspect: [
	"aggression",
	"justice",
	"leadership",
	"protection"
] });
/** "Discard 1 card at random from your hand". */
var discardAtRandom = (n = 1, player = you) => discardFromHand(n, player, { random: true });
/**
* `bind`: the cards that entered play, and `<bind>.count` ("If no minion was put into play this way", §3.59). An
* upgrade enters play as playing it would (RRG 1.8 "Play, Put into Play", p. 32): on its controller's identity, or on
* the host its "attach to" text allows. `facedown`: the text puts it into play facedown, so no host is read and it is
* placed loose in the play area; follow with `turnFacedown`.
*/
var putIntoPlay = (card, controller = you, opts = {}) => ({
	kind: "putIntoPlay",
	card,
	controller,
	...withBind(opts.bind),
	...opts.facedown ? { facedown: true } : {},
	...opts.controllerStated ? { controllerStated: true } : {},
	...opts.into ? { into: opts.into } : {},
	...opts.otherFace ? { otherFace: true } : {},
	...opts.resolveSetup ? { resolveSetup: true } : {}
});
/**
* "Resolve the 'Setup' abilities on each of these cards" (MC60 p. 9 step 12) for cards already in play, placed by
* earlier effects: the first player orders those of two or more cards. `controller` is "you" for a card nobody controls.
*/
var resolveSetups = (cards, controller = you) => ({
	kind: "resolveSetups",
	cards,
	controller
});
/**
* "Setup: Put [your permanent card] into play" (RRG 1.8 "Permanent", p. 32: permanent cards are set aside before setup
* step 1, docs/phase7-wave6.md §3.74): every card of yours in your set-aside area that `filter` matches, bound to
* `slot`, put into play under your control (an upgrade as playing it would, `putIntoPlay`), and attached to `attachTo`
* when given. Faceup on its front. `facedown`: "put … into play, facedown": no host is read, the cards are placed loose
* in your play area and then turned facedown.
*/
var putIntoPlayFromSetAside = (slot, filter, opts = {}) => [
	selectCards(slot, setAside(you, filter)),
	putIntoPlay(chosen(slot), you, opts.facedown ? { facedown: true } : {}),
	...opts.attachTo ? [attachCard(chosen(slot), opts.attachTo)] : [],
	...opts.facedown ? [turnFacedown(chosen(slot))] : []
];
/**
* "The player who defeated this minion puts the set-aside [title] ally into play under their control." (Absorbing Man
* 55056, Titania 55057, Whirlwind 55058, Zzzax 55059, `tt`; docs/phase7-wave9.md §3.57): the set-aside ally that shares
* this card's title, the linked card setup set aside for it ("Linked ([title] minion)", RRG 1.8 p. 27), bound to `slot`
* and put into play under `controller`, who becomes its owner. Pass the minion's When Defeated
* `putLinkedAllyIntoPlay(defeatingPlayer)`. `controller` names nobody when no player defeated the minion (an encounter
* card's damage), and then the ally stays set aside: name a fallback with `playerOrElse` if the card should not.
*/
var putLinkedAllyIntoPlay = (controller, slot = "linkedAlly") => [selectCards(slot, encounterSetAside(query("ally", { sharesTitleWith: self }))), putIntoPlay(chosen(slot), controller)];
/**
* "Put the top card of your deck into play facedown, engaged with you as a [Drone] minion." `opts.from: "discard"`:
* the top card of the player's discard pile instead ("put the top card of your discard pile facedown engaged with you as
* a Mystic minion", Lilith, community pack `mephisto-nep` 41); an empty pile puts nothing in.
*/
var putIntoPlayFacedown = (player, as, count, opts = {}) => ({
	kind: "putIntoPlayFacedown",
	player,
	as,
	...count !== void 0 ? { count: amount(count) } : {},
	...opts.from === "discard" ? { from: "discard" } : {}
});
var AS_DRONE = {
	kind: "minion",
	traits: [TRAIT.DRONE]
};
/** "… puts the top card of their deck into play facedown, engaged with them as a Drone minion." */
var droneFromDeck = (player = you, count) => putIntoPlayFacedown(player, AS_DRONE, count);
var selectCards = (slot, from) => ({
	kind: "selectCards",
	slot,
	cards: from
});
/** The cards of `player`'s separate deck `name`, top first: all of them, or its top `top`. */
var separateDeckCards = (name, player = you, top) => ({
	kind: "separateDeck",
	player,
	name,
	...top !== void 0 ? { top: amount(top) } : {}
});
/**
* "Shuffle the top card of the Ninja deck into the encounter deck" (Ninja Training 63001b; Killer Blow, Move Unseen,
* Sai Strike, White Tiger): the top card of `player`'s separate deck `name` goes into the active encounter deck, which
* is shuffled. A card of a separate deck of encounter cards becomes the scenario's there: no owner, discarded to the
* encounter discard pile (owner decision 2A, 2026-11-14, provisional; engine `moveCards` `encounterDeckShuffle`). An
* empty deck moves nothing ("do as much as you can", ruling September 10, 2026 - Ruling 1; engine reading).
*/
var shuffleTopOfSeparateDeckIntoEncounterDeck = (name, player = you) => moveCards(separateDeckCards(name, player, 1), "encounterDeckShuffle");
/**
* "Shuffle this card into the Ninja deck" (the Ninja cards 63002–63004): `card` goes back into the separate deck its
* card prints (`separateDeck`) of the player who has it, and that deck is shuffled; it is that player's card again
* (engine `moveCards` `separateDeckShuffle`). A card that never left its separate deck's home works as before.
*/
var shuffleIntoSeparateDeck = (card = self) => moveCards({
	kind: "ref",
	ref: card
}, "separateDeckShuffle");
/**
* "Reveal the top card of the labor deck" (Hercules 59001b; docs/phase7-wave10-hero-packs.md H3.2): two effects, to be
* spread into an ability's list. The top card of `player`'s separate deck `name` is bound to `slot`, then revealed by
* `player` through the whole reveal procedure (RRG 1.8 "Reveal", p. 38: "If a player is instructed by card text to
* reveal an encounter card from the encounter deck or any other game area, this same resolution procedure applies").
* An obligation enters play in that player's play area; an attachment with no "attach to" text waits faceup in front
* of them, out of play, until its own When Revealed attaches it. An empty deck reveals nothing: gate the ability with
* `valueAtLeast(separateDeckCountOf(name), 1)`.
*/
var revealTopOfSeparateDeck = (name, player = you, slot = `top-of-${name}`) => [selectCards(slot, separateDeckCards(name, player, 1)), {
	kind: "revealCard",
	cards: {
		kind: "slot",
		slot
	},
	player
}];
/**
* "Look at the top card of …" with no decision attached: `viewer` sees the cards (a `lookAt` prompt they acknowledge)
* and nothing moves (RRG 1.8 "Look, Looked-At", p. 27). `bind` also records them in that slot and `<bind>.count`, like
* `selectCards`, for text that goes on to act on what was seen. Not for a look that then chooses among the cards —
* that is a `chooseCards`, whose own prompt already shows them.
*/
var lookAt = (from, opts = {}) => ({
	kind: "lookAt",
	cards: from,
	viewer: opts.viewer ?? you,
	...opts.bind !== void 0 ? { bind: opts.bind } : {}
});
/**
* "Each encounter card dealt to each player" (Intelligence, `aos` 50051; docs/phase7-wave9.md §3.12): the facedown
* encounter cards dealt to `player` (default every player) and not yet revealed, in player order and, for each player,
* in the order they will reveal them.
*/
var dealtEncounterCards = (player = eachPlayer, filter) => ({
	kind: "dealtEncounter",
	player,
	...filter ? { filter } : {}
});
/**
* "Look at each encounter card dealt to each player and the top card of the encounter deck. You may swap any number of
* those cards." (Intelligence, `aos` 50051; docs/phase7-wave9.md §3.12):
* `lookAtAndRearrange(anyOfCards(dealtEncounterCards(), encounterCards(["deck"], undefined, 1)))`. `viewer` alone sees the cards and assigns
* them back to the same positions in any arrangement (a `rearrange` prompt), the one that swaps nothing included.
* Every position keeps a card and the cards stay facedown; nothing is revealed, dealt or shuffled. `from` names
* facedown dealt cards and deck cards only (validated). `bind`: the cards and `<bind>.count`, as `lookAt`.
*
* "Look at that card and the top card of the encounter deck. You may swap those cards. Draw 1 card for each printed
* icon … in the (current) boost card's boost area" (Up, Up, and Away, `falcon` 53005; docs/phase7-wave9.md §3.44), in a
* response to `on.boostCardGiven`: `lookAtAndRearrange(anyOfCards(cards(eventTarget), encounterCards(["deck"],
* undefined, 1)), { bindAt: ["boost", "top"] })`, then `draw(printedBoostAreaIconsOn(chosen("boost")))`. The facedown
* boost card is a position like a dealt card: the card put in its place is the boost card the activation turns up,
* and the one put on the deck is its top card, facedown unless a rule shows it. `bindAt`: a slot for each looked-at
* position, in the order `from` names them, holding the card at that position once the look is over, swapped or not.
*/
var lookAtAndRearrange = (from, opts = {}) => ({
	kind: "lookAt",
	cards: from,
	viewer: opts.viewer ?? you,
	...opts.bind !== void 0 ? { bind: opts.bind } : {},
	rearrange: true,
	...opts.bindAt !== void 0 ? { bindAt: opts.bindAt } : {}
});
/**
* "Reveal it": the whole reveal procedure for `player` (RRG 1.8 "Reveal", p. 38), from wherever the card is.
*
* `perPlayerAs` (docs/phase7-wave10-hero-packs.md H3.5): "reveal it, treating each [per player] on it as 1" (Embody
* Pathos, `hercules` 59003) is `revealCard(target, you, { perPlayerAs: 1 })`, or `perPlayerAs: 1` on the `findCard`
* that reveals. While that card is being revealed every per player icon on it multiplies by 1: its starting threat,
* its hinder, and a `perHero` / `scaled` value in its own When Revealed. Other cards read the real number of players,
* and so does a later ability of the same card (the owner's answer to question 19 = A, provisional).
*
* `fromEncounterDeck`: the reveal counts as "from the encounter deck" (`EffectSpec revealCard.fromEncounterDeck`).
*/
var revealCard = (target, player = you, opts = {}) => ({
	kind: "revealCard",
	cards: target,
	player,
	...opts.perPlayerAs !== void 0 ? { perPlayerAs: opts.perPlayerAs } : {},
	...opts.fromEncounterDeck ? { fromEncounterDeck: true } : {}
});
/**
* "Reveal and attach the remaining set-aside Thunderbolt minion faceup here." (Justice, Like Lightning, `aos` 50131a;
* docs/phase7-wave9.md §4.1 Q26 = B): `minion` is revealed in full by `player` (its "when revealed" windows, its
* enter-play keywords, its When Revealed with `player` as "you", surge), entering play held by `host` instead of
* engaged with `player`: no engagement, so no quickstrike and no "after you engage" (`EffectSpec revealCard.heldBy`).
* `holdMinion` is the attach with no reveal, for a minion already in play.
*/
var revealHeldMinion = (minion, player = you, host = self) => ({
	kind: "revealCard",
	cards: minion,
	player,
	heldBy: host
});
/**
* "Reveal the card that had been tucked under your identity instead." (Eidetic Memory, `silk` 52008, erratum RRG 1.8
* p. 70; docs/phase7-wave9.md §3.41): in an interrupt to a reveal (`on.encounterCardRevealed`), after the effect that
* moved the card being revealed away (`swapCards(eventTarget, …)`). That reveal ends unresolved and `target` is
* revealed in full in its place (`EffectSpec revealCard.instead`).
*/
var revealInstead = (target, player = you) => ({
	kind: "revealCard",
	cards: target,
	player,
	instead: true
});
/**
* "One player may reveal him" (the MojoMania campaign's setup, Longshot from the set-aside cards; ruling Apr 30, 2026
* (3) #1): `player` reveals each set-aside card matching `filter`, which resolves in full, When Revealed and surge
* included (docs/phase7-wave6.md §3.71, §4 Q42). An ally with an encounter back enters play under that player's control
* and stays the scenario's.
*/
var revealSetAside = (filter, player = you, slot = "revealed") => [selectCards(slot, encounterSetAside(filter)), revealCard({
	kind: "slot",
	slot
}, player)];
/**
* Shuffle "the encounter deck"; `deckOf` names another villain's deck where the card text does ("your leader's
* encounter deck", after searching it with `encounterCards(…, deckOf)`).
*/
var shuffleEncounterDeck = (deckOf) => ({
	kind: "shuffleEncounterDeck",
	...deckOf ? { deckOf } : {}
});
var discardEncounterUntil = (filter, bind) => ({
	kind: "discardEncounterUntil",
	filter,
	bind
});
/**
* "Discard cards from the top of your deck until you discard a Ms. Marvel card, then add that card to your hand"
* (Teen Spirit): follow it with `moveCards(cards(chosen(bind)), "hand")`. The match is left in the discard pile, and
* nothing is bound when the deck runs out first (RRG 1.8 "Player Deck", p. 33 — see `EffectSpec.discardDeckUntil`).
*/
var discardDeckUntil = (filter, bind, playerOrOpts = you) => {
	const opts = "kind" in playerOrOpts ? { player: playerOrOpts } : playerOrOpts;
	return {
		kind: "discardDeckUntil",
		player: opts.player ?? you,
		filter,
		bind,
		...opts.bindAll !== void 0 ? { bindAll: opts.bindAll } : {}
	};
};
var tuckCards = (from, under, facedown = false) => ({
	kind: "tuckCards",
	cards: from,
	under,
	...facedown ? { facedown: true } : {}
});
/**
* "… tuck it under here instead." (Silk Sense Overload, `silk` 52028; docs/phase7-wave9.md §3.40 (a)): in a `would`
* interrupt to `on.cardWouldBeTucked(...)`, the pending tuck is replaced (RRG 1.8 "Replacement Effect", p. 37) and its
* card goes under the first card `to` names instead, at once, so a `then(...)` after it counts the card
* (`tuckedCount(self)`). The tuck under `to` is not announced again. `validateDefinition` rejects it anywhere else.
*/
var replaceTuckHost = (to) => ({
	kind: "replaceTuckHost",
	to
});
/**
* "… attach it to Fixer instead. Text on that card that refers to 'the villain' refers to Fixer instead." (Fixer,
* `falcon` 53038; docs/phase7-wave9.md §3.49): in a forced interrupt to `on.cardWouldBeAttached(...)`, the pending
* attach is replaced (RRG 1.8 "Replacement Effect", p. 37) and its card is attached to the first card `to` names
* instead, at once: a revealed attachment enters play there. `villainAlias`: while the card stays attached to `to`,
* `theVillain` in that card's own abilities is `to`. `validateDefinition` rejects it anywhere else.
*/
var replaceAttachHost = (to, opts = {}) => ({
	kind: "replaceAttachHost",
	to,
	...opts.villainAlias ? { villainAlias: true } : {}
});
/**
* "Forced Interrupt: When an ally leaves play, tuck it under here …" (docs/phase7-wave9.md §3.20): in an interrupt to
* `on.leavesPlay(...)`, the leaving card ends under the first card `tuckedUnder` names instead of where it was going,
* whatever made it leave (a defeat, a discard, a return to hand or deck). It still left play, and a defeated card was
* still defeated. The card is still in play while the interrupt resolves, so the effects after this one read it as it
* was (`printedCostOf(eventTarget)`), and a `then(...)` after it resolves only when the card will be tucked: not for
* a Victory X or "instead of discarding it" defeat, nor a leaving another card already sent elsewhere.
* `validateDefinition` rejects it anywhere else.
*
* `{ separateDeck: "Sense", at: "bottom" }` (docs/phase7-wave11.md §3.3; 60001a/b "Forced Interrupt: When a Sense
* upgrade would leave play, place it on the bottom of the Sense deck instead."): the bottom of the leaving card's
* owner's separate deck of that name, whatever made it leave and wherever it was going (the victory display and
* removal from the game included), and for an attachment leaving with its host too.
*/
var replaceLeaveDestination = (to) => ({
	kind: "replaceLeaveDestination",
	to
});
var assignDamage = (n, among, chooser = you) => ({
	kind: "assignDamage",
	amount: amount(n),
	among,
	chooser
});
/**
* "Deal damage from this pool to enemies at the mission one at a time until there is no damage in the pool or there
* are no enemies remaining at the mission." (MC45 p. 6, step 4 of a mission attempt; docs/phase7-wave8.md §3.37) →
* `dealPoolOneAtATime(pool, MINION_AT_THE_MISSION)`. The chooser picks one character that can take damage and how
* much of the pool it takes; that is dealt and settled, a defeat included, before the next pick; what nobody can
* take is lost. Not an attack. `bind`: `<bind>.amount`, `<bind>.dealt`, `<bind>.lost`.
*/
var dealPoolOneAtATime = (n, among, opts = {}) => ({
	kind: "assignDamage",
	amount: amount(n),
	among,
	chooser: opts.chooser ?? you,
	sequential: true,
	...withBind(opts.bind)
});
/**
* "Deal N facedown encounter cards to [player]". `count`: how many each player is dealt (default 1); for "each player"
* the first player orders the deals (RRG 1.8 "Each Player", p. 17).
*/
var dealEncounterCard = (player = you, opts = {}) => ({
	kind: "dealEncounterCard",
	player,
	...opts.count !== void 0 ? { count: amount(opts.count) } : {}
});
/**
* "Deal that card to yourself as a facedown encounter card" (You Dare Oppose Me?, `ron` 90005): deals the card(s)
* `cards` names, already identified, rather than the encounter deck's top card (docs/phase7-wave3.md §3.47). A card in
* play is dealt from play: it leaves play, not defeated, and enters play as a new card when revealed; a card that
* cannot leave play is not dealt (docs/phase7-wave8.md §3.75). `dealAsEncounterCard(find(...), player)` is "finds X
* and deals him to themself": the Find itself, logged, its decks shuffled.
*/
var dealAsEncounterCard = (cards, player = you) => ({
	kind: "dealAsEncounterCard",
	cards,
	player
});
/**
* "Pass that facedown encounter card to the next player" (The Crazy Gang, `ncrawler` 48033; docs/phase7-wave8.md
* §3.75): the facedown dealt card(s) `cards` names move from `from`'s dealt encounter cards to the back of `to`'s,
* still facedown, for that player to reveal: `passEncounterCard(eventTarget, eventPlayer, nextAfter(eventPlayer))`.
* Nothing moves when `to` names nobody (`nextAfter` in a one-player game) or the card is not facedown in front of
* `from`.
*/
var passEncounterCard = (cards, from, to) => ({
	kind: "passEncounterCard",
	cards,
	from,
	to
});
var revealEncounterCard = (player = you) => ({
	kind: "revealEncounterCard",
	player
});
/**
* "Give the villain 1 facedown boost card" (Hired Gun 02007, Intimidation 02035): dealt outside an activation, it
* stays facedown on that enemy and is flipped at its next activation, before and in addition to the automatic one
* (RRG 1.8 "Boost, Boost Icon", p. 11). Not "1 additional boost card **for this activation**" — that is
* `modifyAttack({ extraBoostCards })`, and the validator rejects this builder inside a Boost ability.
*
* Any card in play can hold one: "place 1 facedown boost card on your identity" is `giveBoostCard(yourIdentity)`
* (Venom, `sm` 27073; docs/phase7-wave5.md §3.6), held until `moveBoostCards` moves it on.
*
* `giveBoostCard(theVillain, { card })` gives that card instead of the encounter deck's top: "Take the topmost
* [Magnetic] card in the encounter discard pile and give it to Magneto as a facedown boost card" (Master of Magnetism
* 32151; docs/phase7-wave6.md §3.16), with `card` a slot an earlier `selectCards` bound. Only a card out of play is
* given; none found, nothing given.
*/
/**
* "Hero Interrupt: When Carnage uses a basic power, you may give him a boost card." (Klyntar Bond, a custom-content
* card): `heroInterrupt(on.basicPowerUsing(YOUR_IDENTITY), giveBasicPowerBoostCard())`. Gives the character using the
* power a facedown boost card and resolves it with that use as the villainous keyword does (engine `EffectSpec
* giveBasicPowerBoostCard`; RRG 1.8 "Villainous", p. 47): its Boost ability resolves and its icons add to the stat
* powering the use, then it is discarded. Only in an interrupt to `basicPowerUsing`; the optional interrupt is the "may".
*/
var giveBasicPowerBoostCard = () => ({ kind: "giveBasicPowerBoostCard" });
var giveBoostCard = (enemy = theVillain, countOrCard = 1) => {
	if (typeof countOrCard === "object" && !("kind" in countOrCard)) return {
		kind: "giveBoostCard",
		enemy,
		card: countOrCard.card
	};
	return countOrCard === 1 ? {
		kind: "giveBoostCard",
		enemy
	} : {
		kind: "giveBoostCard",
		enemy,
		count: amount(countOrCard)
	};
};
/**
* "Give Elektra 1 facedown boost card" (Acrobatic Prowess 63006, White Tiger 63011) and "give this card to Elektra as a
* facedown boost card" (the Ninja cards 63002–63004, `{ card: self }`, also from inside the card's own Boost ability):
* a boost card held by a friendly character for its basic powers (engine `EffectSpec giveBoostCard.forBasicPower`).
* On that character's next basic power (attack, thwart, a hero's defense, recovery, in either form) it is turned
* faceup and resolved as a villainous character's card is: its Boost ability with its controller as "you", its icons
* (amplify included) added to the stat for that use, then discarded unless its Boost ability sent it elsewhere (ruling
* September 10, 2026 - Ruling 3 (A); RRG 1.8 "Villainous", p. 47). Not Venom's "place 1 facedown boost card on your
* identity", which stays unused: that is `giveBoostCard(yourIdentity)` (the same ruling, (C)).
*/
var giveHeldBoostCard = (character, countOrCard = 1) => {
	if (typeof countOrCard === "object" && !("kind" in countOrCard)) return {
		kind: "giveBoostCard",
		enemy: character,
		card: countOrCard.card,
		forBasicPower: true
	};
	return countOrCard === 1 ? {
		kind: "giveBoostCard",
		enemy: character,
		forBasicPower: true
	} : {
		kind: "giveBoostCard",
		enemy: character,
		count: amount(countOrCard),
		forBasicPower: true
	};
};
/**
* "Swap her with [Version 2] Ironheart" (Level Up!, `ironheart` 29001a/29002a; docs/phase7-wave5.md §3.23): the
* player's progressing identity becomes its next version; dial, counters, statuses, attachments and form stay.
*/
var swapIdentity = (player = you) => ({
	kind: "swapIdentity",
	player
});
/**
* "Move each facedown boost card from your identity to Venom" ("Leave Us Alone!" 1B, `sm` 27071b;
* docs/phase7-wave5.md §3.6): onto the first card `to` names, in the order dealt; moved before an activation's flip
* step, they resolve in it.
*/
var moveBoostCards = (from, to) => ({
	kind: "moveBoostCards",
	from,
	to
});
/**
* "Discard 1 boost card from the attacker" (Moon Knight, `elektra` 63039): up to `n` of the facedown boost cards on each
* card `from` names, discarded unturned, so an activation before its flip step turns up only the rest. Pair it with
* `attackingEnemy` in an interrupt to the attack or its defense. `choose`: with more facedown cards than `n`, the
* controller picks which, offered facedown by the order dealt (owner decision 7). `bind`: `<bind>.discarded`.
*/
var discardFacedownBoostCards = (from, n = 1, opts = {}) => ({
	kind: "discardFacedownBoostCards",
	from,
	...n === 1 ? {} : { count: amount(n) },
	...opts.choose ? { choose: true } : {},
	...opts.bind ? { bind: opts.bind } : {}
});
/**
* "Place 1 acceleration token here" (The Master of Time 2B) / "place one acceleration token on one of the main
* schemes" (MC21 p. 13's campaign instructions, a multi-main-scheme scenario). `target` absent is the central main
* scheme (`EffectSpec addAccelerationToken.target`, RRG 1.8 "Acceleration Token", p. 5). `count` is how many to
* place (a literal or live value, default 1): "place 1 acceleration token here for each A.I.M. minion in the victory display".
*/
var addAccelerationToken = (target, count) => ({
	kind: "addAccelerationToken",
	...target ? { target } : {},
	...count !== void 0 ? { count: amount(count) } : {}
});
/**
* One acceleration token off `from` (the first card it names: a main scheme stage or a card holding an `acceleration`
* counter), or, with `from` absent, the legacy default: the central main scheme only (`EffectSpec
* removeAccelerationToken`). Card scripts use `removeAnAccelerationToken` for "remove an acceleration token"; this is
* for a card that names the holder itself.
*/
var removeAccelerationToken = (from) => ({
	kind: "removeAccelerationToken",
	...from ? { from } : {}
});
/**
* "Skip the next villain phase." (Run Them to Ground 61020; docs/phase7-wave11-hero-packs.md H3.7): the next villain
* phase does not happen and the round ends straight after the player phase (engine `EffectSpec skipNextVillainPhase`;
* Q101 open, default A: the first player token stays). Cards dealt meanwhile wait for the next villain phase played.
*/
var skipNextVillainPhase = () => ({ kind: "skipNextVillainPhase" });
/**
* "When the villain phase would begin, instead remove this card from the game → start another player phase" (custom
* content): the next villain phase is replaced by a player phase within the same round (no new round, no token pass,
* round limits and "until the end of the round" effects carry on; the extra phase ends with its own discard, draw and
* ready). As an interrupt to the villain phase beginning, cancel that beginning too:
* `forcedInterrupt(on.phaseBeginning("villain"), cancelIt(), moveCards(cards(self), "removedFromGame"),
* replaceNextVillainPhaseWithPlayerPhase())`. Engine `EffectSpec replaceNextVillainPhaseWithPlayerPhase`.
*/
var replaceNextVillainPhaseWithPlayerPhase = () => ({ kind: "replaceNextVillainPhaseWithPlayerPhase" });
/**
* "Resolve all the PURPLE BUBBLES in play" (custom content): every ability tagged `tag` (`tagged(...)`) on the cards in
* play `cards` matches (absent: every card in play), in the order the calling ability's player chooses (the first
* player's for a card nobody controls). `of`: cards named wherever they are, resolved with the others ("remove this
* card from the game → resolve all the PINK BUBBLES in play", with this card's own bubble: `{ of: self }`). `bind`:
* `<bind>.count`, how many resolved. Engine `EffectSpec resolveSpecials` with `tag`.
*/
var resolveTagged = (tag, opts = {}) => taggedResolve(tag, opts, false);
/**
* "Resolve whatever is written in a PINK BUBBLE in play" (custom content): `resolveTagged` with `pick: "one"`: the
* calling ability's player picks one of the tagged abilities (a flavor one included) and only it resolves.
*/
var resolveOneTagged = (tag, opts = {}) => taggedResolve(tag, opts, true);
var taggedResolve = (tag, opts, one) => ({
	kind: "resolveSpecials",
	cards: opts.cards ?? {},
	tag,
	...one ? { pick: "one" } : {},
	...opts.of ? { of: opts.of } : {},
	...opts.player ? { player: opts.player } : {},
	...withBind(opts.bind)
});
/**
* "Ignore one keyword on one card until the end of the round" (custom content): the card loses every `keyword` of that
* name for the duration (RRG 1.8 "'Loses'", p. 27). Engine `EffectSpec grantKeywordUntil.loses`.
*/
var loseKeywordUntil = (keyword, target, until) => ({
	kind: "grantKeywordUntil",
	keyword,
	target,
	until,
	loses: true
});
/**
* "Ignore one trait on one card until the end of the round" (custom content): the card loses the trait for the
* duration (RRG 1.8 "'Loses'", p. 27); still printed. Engine `EffectSpec grantTraitUntil.loses`.
*/
var loseTraitUntil = (t, target, until) => ({
	kind: "grantTraitUntil",
	trait: t,
	target,
	until,
	loses: true
});
/**
* "Remove an acceleration token from play" (De-escalation 60024): the chooser (default the ability's controller) picks
* a card in play holding one, any main scheme stage, in any game area, or an `acceleration` counter on another card,
* bound as `slot`, and one token comes off it; nothing is asked and nothing removed when no card holds one. The card's
* instruction overrides RRG 1.8 "Acceleration Token" (p. 5) under the Golden Rules (p. 4) and "Cannot" (p. 11).
*/
var removeAnAccelerationToken = (opts = {}) => {
	const slot = opts.slot ?? "accelerationToken";
	return [chooseTarget(slot, { hasAccelerationToken: true }, opts.chooser ? { chooser: opts.chooser } : {}), removeAccelerationToken(chosen(slot))];
};
/**
* "During the Resolve Mulligans step of game setup, each player may take 1 additional mulligan" (MC27 p. 22 reputation
* node 5, RRG 1.8 p. 67 erratum; docs/phase7-wave5.md §3.27): a campaign instruction resolved at `beforeStartingHands`.
*/
var grantAdditionalMulligans = (amount = 1) => ({
	kind: "grantAdditionalMulligans",
	amount
});
/**
* "(This card counts towards your hand size.)" (MC45 p. 20; docs/phase7-wave8.md §3.44): after a setup instruction
* put cards into `player`'s hand before the starting hands are drawn, `countTowardStartingHand(player, count)` makes
* the starting draw that much smaller. Pass a count of the search's slot so a player who found nothing draws in full.
*/
var countTowardStartingHand = (player, count = 1) => ({
	kind: "countTowardStartingHand",
	player,
	amount: amount(count)
});
/**
* "Either spend … resources or …": follow with `ifThen(not(made(bind)), …)`.
*
* `distinctTypes` (docs/phase7-wave6.md §3.69): "Spend 2 different resources" (Director's Directions, `mojo` 39033) is
* `spendResources({ generic: 2 }, bind, you, { distinctTypes: 2 })`, or `spendDifferentResources(2, bind)`.
*
* On its own the spend is the player's to decline (paying nothing sets `<bind>.made` to 0). As an effect of a
* `chooseOne` `option(…)` it is the option the player chose, and `option` makes it `required`: paid in full, and not
* offered to a player who cannot pay. `required: true` says the same of a spend written anywhere else.
*/
var spendResources = (resources, bind, player = you, opts = {}) => ({
	kind: "spendResources",
	player,
	resources,
	bind,
	...opts.distinctTypes !== void 0 ? { distinctTypes: opts.distinctTypes } : {},
	...opts.required ? { required: true } : {},
	...opts.times !== void 0 ? { times: amount(opts.times) } : {}
});
/**
* "You may spend X [mental] resources to prevent X of that threat" (Battle of Wits, `aos` 50175; A.I.M. Interference
* 50184): `player` chooses X from 0 to `max` (and no more than they could pay), then pays X times `each` in one
* payment, so a card that generates two of the type covers 2 (engine `EffectSpec spendResources.x`). `each` is the
* price of one: `{ mental: 1 }`. Read X with `varOf(`${bind}.amount`)` (0 when nothing was spent); `made(bind)` holds
* when X is at least 1. One prompt for X and, unless it is 0, one payment; with nothing they could pay, or `max` 0,
* nobody is asked. A live `Amount` for `max` is read when the effect resolves.
*/
var spendXResources = (each, max, bind, player = you) => ({
	kind: "spendResources",
	player,
	resources: each,
	bind,
	x: { max: amount(max) }
});
/** "Spend N different resources": N resources of N different types, a wild being any one type (§3.69). */
var spendDifferentResources = (count, bind, player = you) => spendResources({ generic: count }, bind, player, { distinctTypes: count });
/**
* "Choose a card type" (Psychic Override, `next_evol` 40178; docs/phase7-wave7.md §3.33): `player` chooses one of
* the fifteen card types, any of them whatever they hold (ruling, Jan 26, 2026 (4) answer 4). Later effects of the
* same ability read it with `ofChosenCardType(bind)` ("of that type") and `notOfChosenCardType(bind)` ("not of that
* type").
*/
var chooseCardType = (bind, player = you) => ({
	kind: "chooseCardType",
	player,
	bind
});
/** "Name an encounter card type" (Nervous Jitters, `shadowland` 65046): `chooseCardType` among the eight encounter types. */
var chooseEncounterCardType = (bind, player = you) => ({
	kind: "chooseCardType",
	player,
	bind,
	of: "encounter"
});
/**
* "Search your collection for 1 WEAPON upgrade from any aspect" (Armed to the Teeth, `deadpool` 44009;
* docs/phase7-wave7.md §3.81; RRG 1.8 "Search", p. 39): `player` may pick one card of the game's card pool that
* `filter` matches and that still has a copy outside the game (§4.1 Q47 = A). It joins the game as a new card they
* own, out of play, bound as `bind` for the effects that follow (`chosen(bind)`), with `<bind>.count` 1 or 0.
* `fromAnyAspect` is the "from any aspect" half of a filter.
*/
var searchCollection = (filter, bind, player = you) => ({
	kind: "searchCollection",
	player,
	filter,
	bind
});
/**
* "From any aspect" in a collection search: the five aspects, which leaves out basic, identity-specific and
* campaign cards (the Deadpool insert's FAQ on Armed to the Teeth; §4.1 Q47 = A).
*/
var fromAnyAspect = [
	"aggression",
	"justice",
	"leadership",
	"protection",
	"pool"
];
/**
* "Search their collection for **a different** Justice ally" (Wiretap, `aos` 50186, and the eight other evidence
* cards; docs/phase7-wave9.md §3.77, §4.1 Q12 = A): the "a different" half of a collection search filter, spread into
* it. No card is found whose title is the title of a card in the searching player's deck, hand, discard pile or play
* area. `searchCollection({ categories: ["ally"], aspects: ["justice"], ...aDifferentCard }, "found", player)`.
*/
var aDifferentCard = { notAmongOwnCards: true };
/**
* "Search your collection for an identity-specific ally **for an identity not in this game**" (Cameo, `wonder_man`
* 58031; docs/phase7-wave10-hero-packs.md H3.18): the "identity-specific … for an identity not in this game" half of
* a collection search filter, spread into it beside the card type:
* `searchCollection({ categories: ["ally"], ...forAnIdentityNotInThisGame }, "ally")`. A card with an identity's set
* icon (RRG 1.8 "Identity-Specific Card", p. 23) whose identity card is not in the game: no seat is using it (any
* version of a progressing identity counts) and no card effect has brought it in. Titles are not compared (ruling,
* March 19, 2026 - Ruling 6). Not with `aspects` or `heroNoCharacterIsTitledAs`, which would match no card.
*/
var forAnIdentityNotInThisGame = { identitySpecificToUnseated: true };
/**
* "Search your collection for a hero whose title does not match a character in play" (Reluctant Foe, `aos` 50171;
* docs/phase7-wave9.md §3.30; MC50 p. 22) → `searchCollection(heroNoCharacterIsTitledAs, "hero")`: an identity card
* no player is using whose hero-side title no character in play is showing (§4.1 Q40 = A, Q42 = A; Q44 = B: a seat
* in alter-ego form shows its alter-ego title, so its hero title is not in play until it flips). The scenario's
* card pool must hold the identity cards to choose from (§4.1 Q47 = A: the collection is the game's card pool).
*/
var heroNoCharacterIsTitledAs = { heroTitleNotInPlay: true };
/**
* "… and put it into play engaged with you. Attach this card to it." (Reluctant Foe, `aos` 50171; docs/phase7-wave9.md
* §3.30) → `putIntoPlayAsHost(chosen("hero"))`, one step for a card that can be in play only as what the attachment
* makes it: the identity card `card` names enters play engaged with `engagedWith` (default: you) under nobody's
* control, `attachment` (default: this card) is attached to it, and it is then announced as the minion it is (§4.1
* Q43 = A: "minion enters play" and "engages" abilities hear it). The attachment's constant carries
* `treatAttachedHeroAsMinion`. With nothing bound nothing happens, and an attachment this card's When Revealed did
* not attach is discarded by its reveal. `bind`: the card that entered play, `<bind>.count` 1 or 0.
*/
var putIntoPlayAsHost = (card, opts = {}) => ({
	kind: "putIntoPlayAsHost",
	card,
	attachment: opts.attachment ?? self,
	engagedWith: opts.engagedWith ?? you,
	...withBind(opts.bind),
	...opts.villainSide ? { villainSide: opts.villainSide } : {}
});
/**
* A fact from outside the game that is known only when the card resolves (docs/phase7-wave7.md §3.83): `player` is
* asked to report it, and the report is a recorded answer, never something the engine measures. Read it with
* `varOf(`${bind}.amount`)`: the number for `"minutesAway"` ("heal 1 damage from each identity for every minute you
* were away from the game" is `reportFact("minutesAway", "break")` then a heal of `varOf("break.amount")`), 1 for yes
* and 0 for no for `"talkedThisPhase"` ("if you have not talked this phase" is `not(varAtLeast("talked.amount"))`).
*/
var reportFact = (fact, bind, player = you) => ({
	kind: "reportFact",
	fact,
	player,
	bind
});
/**
* "You may place any number of ratings counters on The Champion to reduce this damage by 1 for each counter placed
* this way" (Break a Leg, `mojo` 39009; docs/phase7-wave6.md §3.69): `player` chooses a whole number from `min`
* (default 0) to `max`. Read it with `varOf(`${bind}.amount`)`. A live `Amount` is read when the effect resolves.
*/
var chooseNumber = (bind, max, opts = {}) => ({
	kind: "chooseNumber",
	player: opts.player ?? you,
	...opts.min !== void 0 ? { min: amount(opts.min) } : {},
	max: amount(max),
	bind
});
/**
* "Search the encounter deck (and discard pile) for X and reveal it. Shuffle
* the encounter deck." — X by exact printed name. "Reveal **it**" is one card: a card printed in several copies
* (Test Subjects, 04123 ×2) reveals one of them, not all (`oneCopyOf`, docs/phase7-wave3.md §3.50).
*/
var searchAndReveal = (name, zones = ["deck", "discard"], player = you) => [
	selectCards("found", oneCopyOf(encounterCards(zones, { name }))),
	revealCard(chosen("found"), player),
	shuffleEncounterDeck()
];
/** "An enemy" (any enemy; for non-attack damage, statuses). */
var anEnemy = (slot = "enemy", extra = {}) => chooseTarget(slot, query("enemy", extra));
/** "An enemy" your identity may attack right now (RRG "Guard"). */
var anAttackableEnemy = (slot = "enemy", categories = "enemy") => chooseTarget(slot, query(categories, { attackableBy: yourIdentity }));
var aScheme = (slot = "scheme", extra = {}) => chooseTarget(slot, query("scheme", extra));
/** "(attack): Deal N damage to an enemy." */
var attackAnEnemy = (n, opts = {}) => {
	const slot = opts.slot ?? "enemy";
	return [anAttackableEnemy(slot), attack(n, chosen(slot), {
		...opts.overkill ? { overkill: true } : {},
		...opts.moveDamageFrom ? { moveDamageFrom: opts.moveDamageFrom } : {}
	})];
};
/** "(thwart): Remove N threat from a scheme." */
var thwartAScheme = (n, slot = "scheme") => [aScheme(slot), thwart(n, chosen(slot))];
/** "Deal N damage to an enemy." (not an attack) */
var damageAnEnemy = (n, slot = "enemy") => [anEnemy(slot), dealDamage(n, chosen(slot))];
/** "Remove N threat from a scheme." (not a thwart) */
var removeThreatFromAScheme = (n, slot = "scheme") => [aScheme(slot), removeThreat(n, chosen(slot))];
/**
* "… or resolve an 'Action' ability on a card you control" (War Machine Armor, `punisher-msp`; #890 item 6): the player
* uses one Action ability of a card in play they control, paying its cost, at this moment (no Action timing asked).
* `filter` narrows the cards; `optional` lets the player use none. `EffectSpec useActionAbility`.
*/
var useActionAbility = (player = you, opts = {}) => ({
	kind: "useActionAbility",
	player,
	...opts.filter ? { filter: opts.filter } : {},
	...opts.optional ? { optional: true } : {}
});
/**
* "Deal a total of N damage divided among X you choose" (Wasp Sting) / "Remove a total of N threat from among
* schemes in play" (Inconspicuous): docs/phase7-wave2.md §3.7. A status name divides status cards: "place a total of 2
* stun status cards on up to 2 enemies" (Thwip Thwip!) is `divide("stunned", 2, query("enemy"), { maxTargets: 2 })`;
* see `EffectSpec divide.what` for the one-per-type rule it keeps. `"heal"` divides healing: "heal 3 damage from among
* characters you control" (Compassion, `mut_gen` 32182) is `divide("heal", 3, query("character", { controller: "you"
* }))`, no character healed of more than the damage on it. Threat divided by a "(thwart)"-labeled ability is thwarted:
* the shares are instances of one thwart by your identity (RRG 1.8 "Labeled Ability", p. 26; "Thwart", p. 44), so
* "after you thwart" answers the whole division once. `{ counters: type }` divides a removal of counters; write it
* with `removeCountersAmong`.
*/
var divide = (what, n, among, opts = {}) => ({
	kind: "divide",
	what,
	...typeof what === "object" ? { mode: "remove" } : {},
	amount: amount(n),
	among,
	chooser: opts.chooser ?? you,
	...withBind(opts.bind),
	...opts.upTo ? { upTo: true } : {},
	...opts.maxTargets !== void 0 ? { maxTargets: opts.maxTargets } : {}
});
/**
* "Remove N [type] counters from among X" (docs/phase7-wave9.md §3.27): "Remove 3 secret counters from among Board
* Member environments" (Baron Zemo, `aos` 50165a) is `removeCountersAmong("secret", 3, BOARD_MEMBERS, { chooser:
* firstPlayer })`. As many as `n` are removed, fewer when the cards hold fewer; the chooser splits them, from 0 to `n`
* on each card within what it holds, and is not asked when there is nothing to choose. `counterType` `"any"`: counters
* of any type (RRG 1.8 "All-Purpose Counter", p. 6). On an encounter card pass `chooser: firstPlayer` (RRG 1.8 "First
* Player", p. 19); the default is this card's controller. `upTo`: the chooser may remove fewer, at least 1. `bind`:
* `<bind>.amount` counters removed in all, `<bind>.amount.<instanceId>` from each card.
*/
var removeCountersAmong = (counterType, n, among, opts = {}) => divide({ counters: counterType }, n, among, opts);
/**
* "Choose two of the following (you may choose the same option twice)" (Double Time, `qsv`/`scw`): the plural form
* of `chooseOne`, resolving `count` options in the order chosen. `allowRepeat` permits choosing the same option
* more than once (RRG 1.8 "Choose (Option)", p. 12, forbids it otherwise).
*/
var chooseOptions = (count, opts, config = {}) => ({
	kind: "chooseOne",
	chooser: config.chooser ?? you,
	options: opts,
	count,
	...config.allowRepeat ? { allowRepeat: true } : {}
});
/**
* "Discard N cards from the encounter deck" (Taskmaster, Crossbones' Machine Gun, Luminous, …): docs/phase7-wave2.md
* §3.6. `forEachDiscarded` runs its effects once per discarded card, in discard order, that card bound to its slot.
*/
var discardEncounterCards = (n, opts = {}) => ({
	kind: "discardEncounterCards",
	count: amount(n),
	...withBind(opts.bind),
	...opts.forEachDiscarded ? { forEachDiscarded: {
		slot: opts.forEachDiscarded.slot,
		effects: flatten(opts.forEachDiscarded.effects)
	} } : {}
});
/** "Create the [name] deck" (docs/phase7-wave2.md §3.3): moves the matching encounter-deck cards out and shuffles. */
var buildScenarioDeck = (name, opts = {}) => ({
	kind: "buildScenarioDeck",
	name,
	...opts.from ? { from: opts.from } : {}
});
/** "Reveal the top card of the [name] deck" — the scenario-deck sibling of `zone`/`encounterCards`. */
var scenarioDeck = (name, opts = {}) => ({
	kind: "scenarioDeck",
	name,
	...opts.zones ? { zones: opts.zones } : {},
	...opts.top !== void 0 ? { top: amount(opts.top) } : {},
	...opts.filter ? { filter: opts.filter } : {}
});
/**
* A named scenario deck as `moveCards`' destination, for a card from anywhere (docs/phase7-wave6.md §3.66): "Shuffle
* this card into the show deck" (Cornered!, `mojo` 39017) is `moveCards(cards(self), toScenarioDeck("show"))`; "place it
* on the bottom of the show deck instead" (Across the Mojoverse 1B, 39015b) is
* `instead(moveCards(cards(eventTarget), toScenarioDeck("show", "bottom")))`. The card goes in facedown, and the deck
* becomes its home when it has a discard pile of its own or none. A player card's ability moves nothing into a deck
* closed to player cards (`ScenarioSeparateDeck.closedToPlayerCards`), nor selects, looks at or moves its cards.
*/
var toScenarioDeck = (name, at = "shuffle") => ({
	scenarioDeck: name,
	at
});
/**
* "Look at the top card of the show deck and put it on the top or bottom of that deck" (Erratic Teleportation, `mojo`
* 39019; docs/phase7-wave6.md §3.66): `viewer` looks (RRG 1.8 "Look, Looked-At", p. 27), then chooses where the card
* goes. Putting it back on top is logged as a move too, so the log shows which was chosen. An empty deck shows nothing
* and asks nothing.
*/
var lookAtTopOfScenarioDeckThenPlace = (name, viewer = you) => {
	const seen = `${name}.seen`;
	const place = (at) => moveCards(cards(chosen(seen)), toScenarioDeck(name, at));
	return [lookAt(scenarioDeck(name, { top: 1 }), {
		bind: seen,
		viewer
	}), ifThen(valueAtLeast(varOf(`${seen}.count`), 1), chooseOneBy(viewer, option(`Put it on top of the ${name} deck`, place("top")), option(`Put it on the bottom of the ${name} deck`, place("bottom"))))];
};
/**
* "The player who defeated it takes that ally into their hand" (Captured by Hydra, `trors` pack): docs/phase7-wave2.md
* §3.10; the taker becomes the card's owner. `keepOwner`: the card goes to `player`'s hand and stays its owner's
* (Plot Convenience, `deadpool` 44050, used by a player who does not own the attached card; docs/phase7-wave7.md §4.1
* Q53): discarded or spent from that hand, or played as an event, it goes to its owner's discard pile (RRG 1.8
* "Ownership and Control", p. 31).
*/
var takeIntoHand = (from, player = you, opts = {}) => ({
	kind: "takeIntoHand",
	cards: from,
	player,
	...opts.keepOwner ? { keepOwner: true } : {}
});
/**
* "Increase the amount of damage that event deals by 2" (Embiggen!, `msm` 05010) / "… the amount of threat that event
* removes" (Shrink, 05011): a bonus on the card being played, added to each damage / threat removal it produces while
* it resolves (docs/phase7-wave1.md §3.13).
*
* `note` (docs/phase7-wave6.md §3.52) records a number on that card's play, read by `playNote` while the card
* resolves: Throw de Card (Gambit 37001a, "remove up to 3 charge counters from here → that event deal +1 damage for
* each counter removed") is `modifyCardEffect(eventTarget, { damage: varOf("removed"), note: { name: "throwDeCard",
* value: varOf("removed") } })` with `removeUpToCounters("charge", 3, { bind: "removed" })`, and Charged Card (37006)
* reads `playNote("throwDeCard", 1 | 2 | 3)`. The note is written even when no bonus is given.
*/
var modifyCardEffect = (card, opts) => ({
	kind: "modifyCardEffect",
	card,
	...opts.damage !== void 0 ? { damage: amount(opts.damage) } : {},
	...opts.threatRemoved !== void 0 ? { threatRemoved: amount(opts.threatRemoved) } : {},
	...opts.note ? { note: {
		name: opts.note.name,
		value: amount(opts.note.value)
	} } : {}
});
/**
* "Until the end of the phase, each ATTACK event deals 1 additional damage" (Keep Up the Pressure, `iceman` 46018): the
* bonus of `modifyCardEffect` for every card matching `cards` that resolves until then, whoever plays it. Each instance
* of damage such a card deals is increased (owner ruling Q53), except one marked `additional` and damage its own
* player takes.
*/
var modifyCardEffectsUntil = (cards, opts, until) => ({
	kind: "modifyCardEffectsUntil",
	cards,
	...opts.damage !== void 0 ? { damage: amount(opts.damage) } : {},
	...opts.threatRemoved !== void 0 ? { threatRemoved: amount(opts.threatRemoved) } : {},
	until
});
/**
* "Return that event to your hand after resolving its effects" (Avian Anatomy, `angel` 42008;
* docs/phase7-wave7.md §3.68): the played event `card` names goes to its owner's hand, not the discard pile, once its
* effects have resolved. `card` is the event paid for: `eventTarget` in a response to `on.youSpendThis({ toPlay })`,
* `chosen("paidFor")` in a `resource(...)` ability's effects. A canceled event is still discarded, and one its own
* text moved stays where that put it.
*/
var returnToHandAfterResolving = (card) => ({
	kind: "afterResolving",
	card,
	to: "hand"
});
/**
* "Play a card from your hand, ignoring its resource cost." (Chaos Magic, `scw` pack): docs/phase7-wave2.md §3.8.
*
* docs/phase7-wave6.md §3.42 (Wolverine's Claws 35002: "… → play that event, ignoring its resource cost. That attack
* gains piercing"): `card` is a card picked already (`chooseCardCost`), played without asking; `via` records the
* ability's card on the play for `playedVia` ("If you exhausted Wolverine's Claws to play this card"); `whileResolving`
* are rules lasting exactly while the played card resolves, read in this ability's context; with `firstAttackOnly`
* they end as the played card's first attack does ("that attack" on a card that makes several; FFG ruling 190, May 16,
* 2024).
*/
var playFromHandIgnoringCost = (player = you, opts = {}) => ({
	kind: "playFromHand",
	player,
	ignoreCost: true,
	...opts.filter ? { filter: opts.filter } : {},
	...opts.optional ? { optional: true } : {},
	...opts.card ? { card: opts.card } : {},
	...opts.via ? { via: opts.via } : {},
	...opts.whileResolving && opts.whileResolving.length > 0 ? { whileResolving: opts.whileResolving } : {},
	...opts.firstAttackOnly ? { firstAttackOnly: true } : {}
});
/**
* "Play a card from your hand […], reducing its resource cost by N" (Team-Building Exercise, `ant`/`spiderham`/
* `iceman`; docs/phase7-wave2.md §9). The reduction-carrying sibling of `playFromHandIgnoringCost` — exactly one
* of the two is set, never both (an unaffordable card, after the reduction, is not offered; RRG 1.8 "Initiating
* Abilities", p. 24, step 3 — §9.2.1).
*/
var playFromHandReducingCost = (n, player = you, opts = {}) => ({
	kind: "playFromHand",
	player,
	costReduction: amount(n),
	...opts.mustPay ? { mustPay: true } : {},
	...opts.filter ? { filter: opts.filter } : {},
	...opts.optional ? { optional: true } : {},
	...opts.ignoreActionTiming ? { ignoreActionTiming: true } : {},
	...opts.ownAreaOnly ? { ownAreaOnly: true } : {}
});
/**
* "Play the set-aside Death-Glow upgrade as if it were in your hand" (Valkyrie's Death Perception, 25001a;
* docs/phase7-wave4.md §3.22): a card from your set-aside area, played and paid for as from hand (its host chosen if
* it has several). `playSetAside(query("upgrade", { name: "Death-Glow" }))`.
*/
var playSetAside = (filter, player = you) => ({
	kind: "playFromHand",
	player,
	from: "setAside",
	costReduction: amount(0),
	...filter ? { filter } : {}
});
/**
* "Search their deck for a card and play that card, ignoring its resource cost. (Shuffle.)" (Fetch Quest, 39045,
* erratum RRG 1.8 p. 69; docs/phase7-wave6.md §3.70): the whole deck is searched, only a card the player could legally
* play now is offered (never a Requirement card), and the deck is shuffled once the played card has resolved, or at
* once if none was played. "You may" by default. "In player order, each player may …" is
* `forEachPlayer(eachPlayer, playFromDeckIgnoringCost(thatPlayer))`.
*/
var playFromDeckIgnoringCost = (player = you, opts = {}) => ({
	kind: "playFromHand",
	player,
	from: "deck",
	ignoreCost: true,
	...opts.filter ? { filter: opts.filter } : {},
	...opts.optional === false ? {} : { optional: true }
});
/**
* "Search your deck for a Black Panther or Tech upgrade and play it, reducing its resource cost by 2." (Shuri's
* Inventor, `bp` 51001b; docs/phase7-wave9.md §3.37): `playFromDeckReducingCost(2, you, { filter })`, the paying
* sibling of `playFromDeckIgnoringCost`. The whole deck is searched; only a card `filter` matches that the player could
* legally play now and could pay for after the reduction is offered; the rest of its cost is paid as for any play
* (a host is asked for when the upgrade has several); it is played, so "after you play" responses answer; and the
* deck is shuffled once the played card has resolved, or at once when none was played (RRG 1.8 "Search", p. 39).
*
* Required by default: the text is "search … and play it", with no "may". An ability made of this can still be
* initiated with nothing to find (RRG 1.8 "Target", p. 43: "An ability with a search effect requires only a
* searchable game area in order to initiate"): its cost is paid, nothing is played and the deck is shuffled.
*/
var playFromDeckReducingCost = (n, player = you, opts = {}) => ({
	kind: "playFromHand",
	player,
	from: opts.asIfInHand ? {
		deck: "search",
		asIfInHand: true
	} : "deck",
	costReduction: amount(n),
	...opts.filter ? { filter: opts.filter } : {},
	...opts.optional ? { optional: true } : {}
});
/**
* "Play the ally here as if it was in your hand. It enters play exhausted." (Med Lab, 38028; docs/phase7-wave6.md
* §3.57): a card tucked under `under` (default this card) is played as if from hand. Its cost is paid normally unless
* `ignoreCost`; every play restriction applies, it counts as played ("after you play an ally" responses fire) and the
* ally limit is checked as it enters play. `entersExhausted` places it exhausted. Required by default, so an action
* ability made only of this cannot be initiated while nothing tucked there could be played and paid for. Med Lab's
* Alter-Ego Action is `playTuckedCard({ entersExhausted: true })` behind an exhaust-self cost.
*/
var playTuckedCard = (opts = {}) => ({
	kind: "playFromHand",
	player: opts.player ?? you,
	from: { tuckedUnder: opts.under ?? self },
	...opts.ignoreCost ? { ignoreCost: true } : {},
	...opts.entersExhausted ? { entersExhausted: true } : {},
	...opts.filter ? { filter: opts.filter } : {},
	...opts.optional ? { optional: true } : {}
});
/**
* "Play the top card of the Sense deck as if it were in your hand (paying its cost)." (Daredevil 60001a) is
* `playFromSeparateDeck("Sense", "top", { asIfInHand: true })`; "You may choose any upgrade from the Sense deck and
* play it, ignoring its resource cost." (Deposition 60009) is `playFromSeparateDeck("Sense", "any", { ignoreCost:
* true, filter: query("upgrade"), optional: true })` (docs/phase7-wave11.md §3.2). A play from the player's own
* separate deck: cost and play restrictions apply, an upgrade's host is asked when it has several, and `"any"`
* shuffles the deck afterwards unless it is in fixed order. Required by default, so an action made only of a `"top"`
* play cannot be initiated while that card could not be played and paid for.
*/
var playFromSeparateDeck = (name, position, opts = {}) => ({
	kind: "playFromHand",
	player: opts.player ?? you,
	from: {
		separateDeck: name,
		position,
		...opts.asIfInHand ? { asIfInHand: true } : {}
	},
	...opts.ignoreCost ? { ignoreCost: true } : {},
	...opts.costReduction !== void 0 ? { costReduction: amount(opts.costReduction) } : {},
	...opts.filter ? { filter: opts.filter } : {},
	...opts.optional ? { optional: true } : {}
});
/** "Advance the main scheme to stage N" (docs/phase7-wave2.md §1.6/§3.4). */
var advanceMainScheme = (opts = {}) => ({
	kind: "advanceMainScheme",
	...opts.to ? { to: opts.to } : {},
	...opts.scheme ? { scheme: opts.scheme } : {}
});
/**
* "Shuffle all copies of main scheme 2A and stack them under this scheme." (The Brotherhood Strikes! 1A;
* docs/phase7-wave6.md §3.18): the stages from `fromStageIndex` on are walked in a seeded random order.
*/
var shuffleMainSchemeStages = (fromStageIndex, opts = {}) => ({
	kind: "shuffleMainSchemeStages",
	fromStageIndex,
	...opts.stageNumber !== void 0 ? { stageNumber: opts.stageNumber } : {}
});
/**
* "Advance to a random stage 2A" and, later, "the other stage 2A" (docs/phase7-wave7.md §3.28): only the stages with
* this number are shuffled, in place, so a later stage stays behind them. Follow it with `advanceMainScheme()`; the
* default advance walks the order, so a stage's "When Completed: Advance to the other stage 2A. If you cannot, advance
* to stage 3A" needs no effect of its own (the completion already advances once).
*/
var shuffleMainSchemeStageGroup = (stageNumber) => shuffleMainSchemeStages(0, { stageNumber });
/**
* "Remove 1 random stage 2 from the game." (docs/phase7-wave7.md §3.28): `random` stages with this number, never the
* one showing nor one already spent, picked with the seeded RNG. `bind` records how many went as `<bind>.count`.
*/
var removeMainSchemeStages = (stageNumber, random = 1, opts = {}) => ({
	kind: "removeMainSchemeStages",
	stageNumber,
	random: amount(random),
	...opts.bind !== void 0 ? { bind: opts.bind } : {}
});
/**
* "Add this card / this scheme to the victory display" (The Brotherhood Strikes! 1B and its stage 2Bs;
* docs/phase7-wave6.md §3.19): the current stage goes to the victory display. Put it before the advance.
*/
var addMainSchemeStageToVictoryDisplay = (scheme) => ({
	kind: "addMainSchemeStageToVictoryDisplay",
	...scheme ? { scheme } : {}
});
/** "If all the players at this stage are defeated, this stage is complete." (Kang's stage 3 cards). */
var completeMainScheme = (scheme = theMainScheme) => ({
	kind: "completeMainScheme",
	scheme
});
/** "The players win/lose the game." (docs/phase7-wave2.md §3.4, used where `Scenario.victory` is `"cardAbility"`). */
var endGame = (result, reason) => {
	const why = reason ?? (result === "loss" ? "cardAbility" : void 0);
	return {
		kind: "endGame",
		result,
		...why ? { reason: why } : {}
	};
};
/** "Add [villain] to the game area" (docs/phase7-wave2.md §3.4). */
/**
* `row: "shuffled"`: "Shuffle the … villains, then reveal them in a row from left to right. Place the active counter on
* the leftmost villain" (The Horsemen of Apocalypse 1A, `aoa` 45085a; docs/phase7-wave8.md §3.7): the set-aside villains
* named enter in a seeded random order, which becomes `GameState.villainRow`, and the leftmost takes the active counter.
*/
var addVillain = (villain, opts = {}) => ({
	kind: "addVillain",
	villain,
	...opts.reveal ? { reveal: true } : {},
	...opts.bind ? { bind: opts.bind } : {},
	...opts.row ? { row: opts.row } : {},
	...opts.inPlay ? { inPlay: opts.inPlay } : {}
});
/**
* "Discard each status card, token, and attached card from it" (Chamber of Vile Secrets 2A, Shadowland 65039a): its
* stunned, confused and tough status cards, its counters, its damage and threat tokens (`EffectSpec discardTokens`, not
* a heal) and each card attached to it. A card with none of them is left as it is.
*/
var discardStatusesTokensAndAttachments = (target) => [
	removeStatus(target, "stunned"),
	removeStatus(target, "confused"),
	removeStatus(target, "tough"),
	removeAllCountersFrom(target),
	{
		kind: "discardTokens",
		target
	},
	discard({
		kind: "each",
		query: { host: target }
	})
];
/**
* "Set this villain aside." (the Sinister Six's When Defeated, MC27 p. 15): back to the set-aside area as a new copy,
* where `addVillain` can bring it back. docs/phase7-wave5.md §3.1.
*/
var setVillainAside = (villain) => ({
	kind: "setVillainAside",
	villain
});
/** "Move the active counter to the next villain in the activation order." (MC27 p. 15; docs/phase7-wave5.md §3.1) */
var moveActiveCounterToNextVillain = {
	kind: "moveActiveCounter",
	to: "nextInActivationOrder"
};
/**
* "Move the active counter to the next villain" where the villains sit in a row (The Horsemen of Apocalypse 1B, `aoa`
* 45085b; MC45 p. 11): one place to the right of the villain that holds the counter in `GameState.villainRow`, wrapping
* to the leftmost; a lone villain keeps it. Always from the holder, whichever villain's activation asked
* (docs/phase7-wave8.md §3.7, §3.8, §4.1 Q5 = A).
*/
var moveActiveCounterToNextInRow = {
	kind: "moveActiveCounter",
	to: "nextInRow"
};
/**
* "Move the glider counter to the main scheme with the least threat" (MC27 p. 17): every counter of `counterType`
* (absent: every type) on the cards `from` names goes to the first card `to` names. docs/phase7-wave5.md §3.3.
*
* `n` (docs/phase7-wave9.md §3.6): "Move 1 all-purpose counter from a S.H.I.E.L.D. support to another" is
* `moveCounters(from, to, "any", 1)`: that many, of any type, stored on `to` under the type `to` defines (RRG 1.8
* "All-Purpose Counter", p. 6). A uses card the move leaves with none of its counters is discarded.
*/
var moveCounters = (from, to, counterType, n) => ({
	kind: "moveCounters",
	from,
	to,
	...counterType !== void 0 ? { counterType } : {},
	...n !== void 0 ? { amount: amount(n) } : {}
});
/** "Remove [villain] and this stage from the game." */
var removeVillain = (villain) => ({
	kind: "removeVillain",
	villain
});
/** "Remove [stage] from the game." (a separate game area's own main scheme stage). */
var removeMainSchemeStage = (scheme) => ({
	kind: "removeMainSchemeStage",
	scheme
});
/** "Create your own game area and place this scheme in it" (Kang's stage 3A cards). */
var createGameArea = (scheme) => ({
	kind: "createGameArea",
	scheme
});
/** "Join another game area" / "combine your game area with another game area." */
var joinGameArea = () => ({ kind: "joinGameArea" });
/** "At the end of the phase, …" — the phase counterpart of `atEndOfRound`. */
var atEndOfPhase = (...effects) => ({
	kind: "atEndOfPhase",
	effects: flatten(effects)
});
/**
* "Flip this card and reveal [the villain's next stage]" / "Remove this card from the game and reveal [it]": the stage
* change of a defeat with no defeat, at the new stage's full printed hit points, everything on the villain kept
* (docs/phase7-wave8.md §3.18).
*/
var revealNextVillainStage = (villain) => ({
	kind: "revealNextVillainStage",
	villain
});
/**
* "Change Apocalypse to [Giant] form" — a three-sided villain's face change, resolved as a flip. `{ reveal: false }`:
* the change is not a reveal (MC45 p. 19; docs/phase7-wave8.md §3.26), so the new face's reveal step does not run;
* "after [the villain] changes to this form" (`cardFlipped`) still does.
*/
var changeVillainForm = (villain, toFaceWithTrait, options = {}) => ({
	kind: "changeVillainForm",
	villain,
	toFaceWithTrait,
	...options.reveal === false ? { reveal: false } : {}
});
/**
* "Setup: Put the villain into play on a random side (and reveal it)" (Disturbed Psyche, `fne` 60112;
* docs/phase7-wave11-scenarios.md §S3.4): the face the villain is put into play on, `"random"` drawn from the game's
* seed. Not a flip; step 12c reveals the face it lands on. A face change during the game is `flipCard`.
*/
var setVillainSide = (villain, side) => ({
	kind: "setVillainSide",
	villain,
	side
});
/**
* "Flip [card]" (RRG 1.8 "Flip"). `{ reveal: true }`: "Flip this card and reveal it" / "flip this card and reveal
* [its other face]" on an encounter card, whose new face then goes through the reveal (its When Revealed, the "when
* revealed" windows, incite, peril, surge; docs/phase7-wave7.md §3.14, §3.34). Without it a flip is not a reveal.
*
* `{ controller }` (docs/phase7-wave9.md §3.17): "flip this card and put Flying Inhuman into play under any player's
* control" (Holding Cell, `aos` 50105a) is `choosePlayer(slot, firstPlayer)` then
* `flipCard(self, { controller: chosenPlayer(slot) })`: the player the other face goes to when it is another card type.
*
* `{ keepCounters }` (docs/phase7-wave9.md §3.26, §4.1 Q1 = A): the counter types the card keeps when its other face is
* another card type, where RRG 1.8 "Flip" (p. 20) would discard them with its other tokens. A Board Member environment
* that flips to its attachment face holds its secret counters (MC50 pp. 11 and 19; Chief Medical Officer, `aos`
* 50181a): `flipCard(self, { keepCounters: ["secret"] })`. An attachment face finds its host by its own "Attach to"
* text, with no reveal. An empty list is the plain flip.
*
* `{ resolveToughness: true }`: a villain's new face gives its tough status card (`EffectSpec flipCard`). A villain's
* flip gives none by default (RRG 1.8 "Toughness", p. 45; docs/phase7-shadowland.md §5.1 question 10 = B); set it only
* where product rules or the card text say the new face's keyword resolves (Typhoid Mary, MC60 p. 26 FAQ).
*/
var flipCard = (target, options = {}) => ({
	kind: "flipCard",
	target,
	...options.reveal ? { reveal: true } : {},
	...options.controller ? { controller: options.controller } : {},
	...options.keepCounters && options.keepCounters.length > 0 ? { keepCounters: [...options.keepCounters] } : {},
	...options.resolveToughness ? { resolveToughness: true } : {}
});
/**
* "Change to Gamma energy form" → `changeAdditionalForm("energy", { toName: "Gamma" })`; "flip that card faceup to change
* to that energy form" → `{ to: chosen("form") }`; "Change mass form by flipping your mass form upgrade over" →
* `changeAdditionalForm("mass")` (docs/phase7-wave4.md §3.1). One single-faced form card of a type shows at a time; a
* double-sided one flips. Never the once-per-round form change; "You cannot change energy forms" stops it.
*/
var changeAdditionalForm = (formType, opts = {}) => ({
	kind: "changeAdditionalForm",
	player: opts.player ?? you,
	formType,
	...opts.to !== void 0 ? { to: opts.to } : {},
	...opts.toName !== void 0 ? { toName: opts.toName } : {}
});
/**
* "Reveal stage 2A and put it into play next to this stage so there are two main schemes and two villains in play"
* (Under Siege 1A, Tower Defense, `mts` 21098a; docs/phase7-wave4.md §3.2).
*/
var putMainSchemeStageIntoPlay = (stageNumber, name) => ({
	kind: "putMainSchemeStageIntoPlay",
	stageNumber,
	...name !== void 0 ? { name } : {}
});
/**
* "Swap Loki with a random set-aside Loki villain" (The Trickster, Casket of Ancient Winters, `mts`; Stories and Lies,
* `tt`): RRG 1.8 "'Swap'" (p. 42), everything on the villain stays, dial included (docs/phase7-wave4.md §3.7).
*/
var swapVillain = (villain = { kind: "villain" }) => ({
	kind: "swapVillain",
	villain
});
/**
* "Swap the Avatar of Loki villain in play with a random set-aside Avatar of Loki villain" (Stories and Lies, `tt`
* 55051) → `swapVillainByTrait(trait("AVATAR OF LOKI"))`; Shatter the Illusion's step 2, "Swap the Fading Figment in
* play with a random set-aside villain, Avatar of Loki side faceup, then set the hit point dial of that Avatar of Loki
* villain to its printed hit point value" → `swapVillainByTrait(trait("AVATAR OF LOKI"), { dial: "printed" })`
* (docs/phase7-wave9.md §3.60). The pool is the set-aside villain cards whose starting face has the trait; everything
* on the villain stays on it and nothing leaves or enters play (RRG 1.8 erratum, p. 70; ruling February 28, 2026 –
* Ruling 3). `dial: "printed"` leaves no damage on the new card (§4.1 Q8 = A); the default keeps the dial.
*/
var swapVillainByTrait = (setAsideTrait, opts = {}) => ({
	kind: "swapVillain",
	villain: opts.villain ?? { kind: "villain" },
	with: { setAsideTrait },
	face: "starting",
	...opts.dial ? { dial: opts.dial } : {}
});
/**
* Raises a named moment other cards answer with `on.moment(name)` (docs/phase7-wave8.md §3.39): "After you resolve a
* mission attempt", "After you resolve Bishop's 'Energy Absorption' ability". Put it where the thing it names is done:
* the effects before it have resolved when the answers resolve, and the ones after it wait. `player` is the "you" of
* the moment. The engine reads nothing into the name; a moment nobody answers does nothing.
*
* `carry` (§3.71): slots of this ability handed to the answers, with their vars. An answering ability reads the slot
* `"pulled"` as `chosen("moment.pulled")` and its vars as `"moment.pulled.count"`, `"moment.pulled.mental"`, in its
* effects and in its `while` condition alike.
*/
var raiseMoment = (name, player = you, carry = []) => ({
	kind: "raiseMoment",
	name,
	player,
	...carry.length > 0 ? { carry } : {}
});
/**
* "Choose a group in your pod" (the Fading Figments, Fenris Wolf 55042, Hraesvelgr 55043, Laufey 55044, New Jotunheim
* 55048, `tt`; docs/phase7-wave9.md §3.67): the first player picks a group of the pod, this one included (MC55 p. 23),
* bound under `bind` for `inGroup(chosenGroup(bind), …)`. In Single Group Mode the one group is bound with no
* question (MC55 p. 10).
*/
var chooseGroup = (bind = "group", chooser = firstPlayer) => ({
	kind: "chooseGroup",
	chooser,
	among: "inPod",
	bind
});
/**
* "… then place 1 synergy counter on **their** Mounting Resistance environment": effects resolved in a group's game
* area by that group (docs/phase7-wave9.md §3.67). Inside the block "you" is that group's first player, `theVillain`
* its villain and a `chooseTarget` its choice; `thisGroup` is that group. The block starts from nothing: it may read no
* slot, var or event of the ability around it, since that is all another group could be sent (the validator refuses
* one that does).
*/
var inGroup = (group, ...effects) => ({
	kind: "inGroup",
	group,
	effects: flatten(effects)
});
/**
* "Each group in your pod places 3 shatter counters on their Avatar of Loki villain and 1 synergy counter on one of
* their Synergy environments." (The Mangog 55041, Door Between Worlds 55046, `tt`): the block resolves once in every
* group of the pod, this one included.
*/
var eachGroupInPod = (...effects) => ({
	kind: "inGroup",
	group: "eachInPod",
	effects: flatten(effects)
});
/**
* "Deal damage to Loki, God of Lies equal to the number of shatter counters removed this way" (the Shatter the Illusion
* card, step 1, `tt`; docs/phase7-wave9.md §3.66): damage to the pod's shared villain, the neutral villain of an Epic
* scenario. It holds no damage of its own: this asks the pod's shared record, logged `sharedEventEmitted`. In Single
* Group Mode the record changes at once, and a flip or a defeat it brings about is applied when the ability in progress
* (and everything above it) has finished resolving (MC55 p. 20). An amount of 0 does nothing. The only way to damage
* the shared villain: `dealDamage` never finds it.
*/
var damageSharedVillain = (count) => ({
	kind: "sharedEvent",
	event: "villainDamaged",
	amount: amount(count)
});
/**
* "Place 1 threat on Worlds Collide instead" (Mischief and Mayhem 1B, `tt` 55033b; docs/phase7-wave9.md §3.66): threat
* on the pod's shared main scheme, by one of the two ways of MC55 p. 21. `cause` says which: `"schemeCompleted"` (the
* group's main scheme would have been completed) or `"identityDefeated"` (an identity would have been defeated). At the
* target the players lose: at once outside the player phase, and at the end of a player phase it happens in unless the
* shared villain is defeated first (§4.1 Q9 = A). `placeThreat` never finds the shared scheme.
*/
var placeThreatOnSharedScheme = (count, cause) => ({
	kind: "sharedEvent",
	event: "schemeThreatPlaced",
	amount: amount(count),
	cause
});
/**
* "Swap your WEATHER support in play with a support of your choice from the WEATHER deck" (Weather Control, `storm`
* 36001a): RRG 1.8 "'Swap'" (p. 42), each ref naming one card (docs/phase7-wave6.md §3.47). Different titles: the
* in-play card leaves play into the other's place and the other enters play ready; the same title: nothing enters or
* leaves play. Follow a search with `shuffleSeparateDeck` / `shuffleDeck`.
*/
var swapCards = (a, b) => ({
	kind: "swapCards",
	a,
	b
});
/**
* "Swap your main scheme with a random set-aside main scheme. Place the threat from the previous scheme on the new
* scheme." (Change of Venue, `fne` 60141; docs/phase7-wave11-scenarios.md §S3.2): bind the set-aside card first
* (`selectCards(slot, encounterSetAside(query("mainScheme"), { random: 1 }))`), then `swapMainScheme(yourMainScheme,
* chosen(slot), { placePreviousThreat: true })`. The new scheme takes the old one's place at its first stage, B side
* faceup; the old one is set aside with its attachments discarded (MC60 p. 26 FAQ). Nothing is placed when the swap
* cannot be completed (no set-aside main scheme).
*/
var swapMainScheme = (scheme, setAside, options = {}) => ({
	kind: "swapCards",
	a: scheme,
	b: setAside,
	...options.placePreviousThreat ? { placePreviousThreat: true } : {}
});
/**
* "When Loki is defeated, advance to a random set-aside Loki villain" (All Hail King Loki 1B): from a forced interrupt
* to the villain's defeat, `advanceToSetAsideVillain(eventTarget)` (docs/phase7-wave4.md §3.7).
*/
var advanceToSetAsideVillain = (villain = { kind: "villain" }) => ({
	kind: "advanceToSetAsideVillain",
	villain
});
/**
* "The first player detaches Odin from the main scheme and takes control of him" (Hall of Nastrond, `mts` 21141; Find the
* Senator, `mut_gen` 32065a; docs/phase7-wave4.md §3.8): the card stays in play, under `controller`'s control.
*/
var detach = (card, controller = { kind: "firstPlayer" }) => ({
	kind: "detach",
	card,
	controller
});
/** "Turn all your energy form upgrades facedown" (Monica Rambeau, `mts` 21001b; docs/phase7-wave4.md §3.1). */
var turnFacedown = (target) => ({
	kind: "turnFacedown",
	target
});
/** "Increase or decrease the number of boost icons on that card by 1 for this count" (Crest, `scw` pack). */
var adjustBoostCount = (delta) => ({
	kind: "adjustBoostCount",
	delta: amount(delta)
});
/** "…discard the top card of the encounter deck and count the number of boost icons on that card instead" (Chaos Control). */
var replaceBoostCount = (card) => ({
	kind: "replaceBoostCount",
	card
});
/**
* "Apply its boost icons for this activation as if it were a boost card" ("I Am Inevitable"): from a Boost ability,
* the card is applied as a boost card turned faceup, so abilities that affect boost cards may be used on it (FFG ruling
* Sept 5, 2024, post-RRG 1.6 #8, Preemptive Strike; other cards with the same wording, such as Infinite Mischief,
* follow it by analogy, an engine interpretation).
*/
var applyAsBoostCard = (card) => ({
	kind: "applyAsBoostCard",
	card
});
/**
* A card effect counting boost icons ("the number of boost icons on that card", "for each boost icon discarded this
* way"): counts `cards` and writes the total to `<bind>.boostIcons`, which the effects after it read with
* `varOf("<bind>.boostIcons")`. Each encounter card's count opens the "when boost icons on an encounter card would be
* counted" window (Chaos Control, Scarlet Witch's Crest), so use this instead of reading `boostIconsOn(...)` or a
* discard's own `<bind>.boostIcons` wherever an effect counts icons at a moment. `bind` may be the discard's own bind.
* A constant ability's read stays `boostIconsOn`.
*/
var countBoostIcons = (cards, bind) => ({
	kind: "countBoostIcons",
	cards,
	bind
});
/**
* `hideReverse`: "Attach a random Hypnotic Gaze to each identity (players cannot look at the reverse sides)" (Prime
* Real Estate 1A, `tt` 55004a; MC55 p. 7; docs/phase7-wave9.md §3.54): the attached double-sided card's other face,
* and that of each set-aside card with the same front, is hidden from every player until the card flips. The random
* card is a selector's: `forEachPlayer(eachPlayer, selectCards("gaze", encounterSetAside(filter, { random: 1 })),
* attachCard(chosen("gaze"), identityOf(thatPlayer), { hideReverse: true }))`.
*
* "Attach 1 card from your hand facedown here" (`facedown` for a facedown attach). `as: "heldMinion"`: the host holds
* the minion (`holdMinion`). `as: "captive"`: "Attach 1 Rescued ally faceup here. Attached ally is under no player's
* control." (Hostage Situation, `aos` 50121; docs/phase7-wave9.md §3.19): the ally stays in play on the host with no
* controller, used and readied by nobody and counted by no ally limit, until `detach` hands it to a player.
*/
var attachCard = (card, to, opts = {}) => ({
	kind: "attach",
	card,
	to,
	...opts.facedown ? { facedown: true } : {},
	...opts.as ? { as: opts.as } : {},
	...opts.hideReverse ? { hideReverse: true } : {}
});
/**
* "Reveal and attach the remaining set-aside Thunderbolt minion faceup here", "attach the Thunderbolt minion with the
* most damage here" (Justice, Like Lightning / Thunderbolt Backup, `aos` 50131a/b; docs/phase7-wave9.md §3.21; MC50
* p. 15): `host` (this card by default) holds `minion`, which is in play, engaged with no player, keeps everything on
* it, can be attacked and targeted by every player, does not activate, and is defeated as any minion. `engage` takes it
* off the host. "Swapping it with the minion already attached here" is `engage` of the held minion to the player the
* other was engaged with, then this.
*/
var holdMinion = (minion, host = self) => attachCard(minion, host, { as: "heldMinion" });
/** "Engage that enemy" (RRG 1.8 "Engage"). */
var engage = (minion, player = you) => ({
	kind: "engage",
	minion,
	player
});
/**
* "Each player engages each minion engaged with the player clockwise from them" (The Coming Storm, Rumbling Thunder,
* Parcours du Combattant, `aos` 50135, 50136, 50164; docs/phase7-wave9.md §3.24): every engaged minion moves at once to
* the player before its own in player order, and each has engaged its new player (RRG 1.8 "Engage", p. 18). A minion
* engaged with nobody stays; with one player nothing happens.
*/
var rotateEngagement = () => ({
	kind: "rotateEngagement",
	from: "nextPlayer"
});
/** "Put the others back in any order" (RRG 1.8 "Deck"). */
var reorderCards = (from, chooser = you) => ({
	kind: "reorderCards",
	cards: from,
	chooser,
	to: "encounterDeckTop"
});
/**
* "Place the rest on the top and/or bottom of the encounter deck in any order" (Take the Fight to Them, `gmw` 16161;
* docs/phase7-wave3.md §3.48): `chooser` sends each card to the top or the bottom, then orders each pile.
*/
var placeOnTopOrBottom = (from, chooser = you) => ({
	kind: "reorderCards",
	cards: from,
	chooser,
	to: "encounterDeckTopOrBottom"
});
/**
* "Look at the top 4 cards of a player deck … put the others on the top and/or bottom of that deck in any order"
* (Global Logistics, `sm` 27043; docs/phase7-wave5.md §4.1 Q60): `placeOnTopOrBottom` for `deckOwner`'s player deck.
*/
var placeOnTopOrBottomOfPlayerDeck = (from, deckOwner = you, chooser = you) => ({
	kind: "reorderCards",
	cards: from,
	chooser,
	to: "playerDeckTopOrBottom",
	deckOwner
});
/**
* "Deal N indirect damage to each player" / "…to you" (RRG 1.8 "Indirect Damage"): each player divides it among the
* characters they control. `to: "group"` has the first player divide it among every friendly character.
*/
var dealIndirectDamage = (to, n, opts = {}) => ({
	kind: "dealIndirectDamage",
	to,
	amount: amount(n),
	...withBind(opts.bind)
});
/** "Remove N counters from X" as an effect (not a cost — see `dsl/abilities.ts`'s `removeCounter` for the cost form). */
var removeCountersFrom = (target, counterType, n = 1) => ({
	kind: "removeCounters",
	target,
	counterType,
	amount: amount(n)
});
/**
* "Remove all bomb counters from play" (Boom Boom, `mut_gen` 32090): every counter of that type on each card `target`
* names — `each(query([], { hasCounter: type }))` for "from play". `bind`: `<bind>.amount` removed in all, and
* `varFor("<bind>.amount", card)` the number removed from that card ("for each bomb counter removed from it").
*/
var removeEachCounterFrom = (target, counterType, opts = {}) => ({
	kind: "removeCounters",
	target,
	counterType,
	...opts.bind !== void 0 ? { bind: opts.bind } : {}
});
/**
* "Discard all counters from X" (Green Gobbler, `spiderham` 30026: "discard all counters from each card you
* control") — every counter type X currently holds, each fully removed, not one named type by a fixed amount
* (`removeCountersFrom`'s own shape).
*/
var removeAllCountersFrom = (target) => ({
	kind: "removeCounters",
	target
});
/**
* "Move all threat from the side scheme with the least threat to the side scheme with the most threat" / "move 1
* threat from a scheme to here" (RRG 1.8 "Move"). `amount` absent moves all of it.
*/
var moveThreat = (from, to, opts = {}) => ({
	kind: "moveThreat",
	from,
	to,
	...opts.amount !== void 0 ? { amount: amount(opts.amount) } : {},
	...withBind(opts.bind)
});
/**
* "Shuffle each EXPERIMENTAL attachment recorded in the campaign log into the encounter deck" (MC10 p. 7): the cards
* a campaign-log field names, wherever they are. A title recorded twice names two cards (ruling June 2, 2026 (3)).
*
* `byName` instead names every card printing the name of a recorded card: "each minion with the same name as a
* villain's name recorded" (MC27 p. 17). Narrow it with `filter`.
*/
var campaignLogCards = (field, opts = {}) => ({
	kind: "campaignLog",
	field,
	...opts.seat ? { seat: opts.seat } : {},
	...opts.filter ? { filter: opts.filter } : {},
	...opts.byName ? { byName: true } : {}
});
/** "Remove it from the campaign log" (MC10 p. 3 card text): by face, per ruling April 30, 2026 (4). */
var removeFromCampaign = (from) => ({
	kind: "removeFromCampaign",
	cards: from
});
// ../cards/src/dsl/extra-encounter-deck.ts
/**
* A scenario's setup option (`Scenario.separateDecks`, or `GameSetupConfig.scenarioDecks`): a deck built during setup
* right after the encounter deck from every card in it printing `trait`, every card of `wholeEncounterSetIds` and each
* of `cardIds`. "During setup, in addition to creating the encounter deck, find each TRAP! treachery from the encounter
* deck and shuffle them together with the Deadly Contraptions set and [...] Whisper in the Dark" (MC65 p. 12).
*
* Its rules: a card printing `trait` that would be discarded goes to this deck's discard pile wherever it is, any other
* card to its encounter discard pile even when drawn from this deck (p. 13); once empty, its discard pile is shuffled
* into a new deck at once, with no acceleration token and no encounter deck reset (p. 12).
*/
var traitEncounterDeck = (name, trait, opts = {}) => ({
	name,
	contents: {
		trait,
		...opts.wholeEncounterSetIds ? { wholeEncounterSetIds: opts.wholeEncounterSetIds } : {},
		...opts.cardIds ? { cardIds: opts.cardIds } : {}
	},
	discardPile: "own",
	whenEmpty: "reshuffleDiscardWithoutPenalty",
	discardByTrait: trait,
	buildAtSetup: true
});
/**
* "Reveal a card from the trap deck" (MC65 p. 12: "that player reveals the top card of that deck and resolves the card
* as normal"): two effects to spread into an ability's list. The top card of the scenario deck `name` is bound to
* `slot` and revealed by `player` through the whole reveal procedure (RRG 1.8 "Reveal", p. 38). A surge on it deals the
* next card from the encounter deck (FAQ p. 18), as every surge does. With the deck and its discard pile both empty
* nothing is revealed and nothing else happens (an engine reading; the insert does not say).
*/
var revealTopOfScenarioDeck = (name, player = you, slot = `top-of-${name}`) => [selectCards(slot, scenarioDeck(name, { top: 1 })), {
	kind: "revealCard",
	cards: {
		kind: "slot",
		slot
	},
	player
}];
// ../cards/src/dsl/abilities.ts
var isEffectArg = (x) => Array.isArray(x) || typeof x === "object" && x !== null && "kind" in x;
function split(args) {
	const [first, ...rest] = args;
	if (first !== void 0 && !isEffectArg(first)) {
		if (rest.some((r) => !isEffectArg(r))) throw new Error("ability options must come first and only once");
		return {
			options: first,
			effects: rest
		};
	}
	if (args.some((a) => !isEffectArg(a))) throw new Error("ability options must come first");
	return {
		options: {},
		effects: args
	};
}
/** Merges cost components; a component given twice is an authoring error. */
function mergeCosts(parts) {
	const merged = {};
	for (const part of parts) for (const [key, value] of Object.entries(part)) {
		if (key in merged) throw new Error(`cost component "${key}" given twice`);
		merged[key] = value;
	}
	return merged;
}
var isCostList = (cost) => Array.isArray(cost);
function build(trigger, options, effects, generates) {
	const cost = options.cost === void 0 ? void 0 : isCostList(options.cost) ? mergeCosts(options.cost) : options.cost;
	const label = options.label === void 0 ? void 0 : typeof options.label === "string" ? [options.label] : options.label;
	return {
		trigger,
		...cost && Object.keys(cost).length > 0 ? { cost } : {},
		...options.limit ? { limit: options.limit } : {},
		...label && label.length > 0 ? { label } : {},
		effects: flatten(effects),
		...generates !== void 0 ? { generates } : {},
		...options.playCostReduction ? { playCostReduction: options.playCostReduction } : {},
		...options.readsPaidTypes ? { readsPaidTypes: options.readsPaidTypes } : {},
		...options.minX !== void 0 ? { minX: options.minX } : {},
		...options.costEffects !== void 0 ? { costEffects: options.costEffects } : {}
	};
}
/** "Action:" */
var action = (...args) => {
	const { options, effects } = split(args);
	return build({
		kind: "action",
		...options.while ? { while: options.while } : {},
		...options.firstPlayerOnly ? { firstPlayerOnly: true } : {},
		...options.triggerableBy ? { triggerableBy: options.triggerableBy } : {}
	}, options, effects);
};
/** "Hero Action:" */
var heroAction = (...args) => {
	const { options, effects } = split(args);
	return build({
		kind: "action",
		form: "hero",
		...options.while ? { while: options.while } : {},
		...options.triggerableBy ? { triggerableBy: options.triggerableBy } : {}
	}, options, effects);
};
/** "Alter-Ego Action:" */
var alterEgoAction = (...args) => {
	const { options, effects } = split(args);
	return build({
		kind: "action",
		form: "alterEgo",
		...options.while ? { while: options.while } : {},
		...options.triggerableBy ? { triggerableBy: options.triggerableBy } : {}
	}, options, effects);
};
/** "First Player Action:" (docs/phase7-wave3.md §3.13, the Milano). */
var firstPlayerAction = (...args) => {
	const [first, ...rest] = args;
	const options = !first || isEffectArg(first) ? {} : first;
	const effects = !first || isEffectArg(first) ? args : rest;
	return action({
		...options,
		firstPlayerOnly: true
	}, ...effects);
};
/**
* "Forced Action:" (RRG 1.8 "Action", p. 6, and "Forced Action", p. 20; docs/phase7-wave9.md §3.53): `forcedAction({
* cost: { exhaustSelf: true } }, addCounters(...), ...)` is "Forced Action: Exhaust this card → place 1 charm counter
* …". An action in every way (who triggers it, when, at what price) that its player must resolve before the player
* phase can end: `endTurn` is refused while they could trigger it, and one that becomes payable after their turn is put
* to them before the phase ends. It is not owed while its cost cannot be paid or a target it requires is missing.
*/
var forcedAction = (...args) => {
	const { options, effects } = split(args);
	return build({
		kind: "action",
		forced: true,
		...options.while ? { while: options.while } : {}
	}, options, effects);
};
/**
* "Resource: … generate …" (a bare number is that many wild resources). `generatesFor`: "generate a [wild]
* resource for an X card" (Expert Marksman, Finesse, `trors` pack) — usable only while paying for a card matching
* the query (FAQ "Finesse (#33)", RRG 1.8 p. 60: "its resource cost or a cost within that aspect card's ability").
* `forAnyPlayer`: "Piloting — Resource: Exhaust the Milano → generate a [wild] resource for any player" (the
* Milano, docs/phase7-wave3.md §3.13) — any player paying a cost may use it, not only its controller.
*/
/**
* "Resource:" — generates `generates`. Any `effects` resolve when the ability is used in a payment, with the payment:
* "… generate a [wild] resource for a War Machine event and place 1 ammo counter on War Machine" (Gauntlet Gun, `warm`
* 23005); "Generate [wild][wild] resources for an [Attack] or [Defense] event. Gain a tough status card. Remove this
* card from the game and the campaign pool." (War Cry, `mut_gen` 32180); "… You may flip this card." (Psi-Knife,
* `psylocke` 41002a). The card paid for is slot `paidFor` ("That event deals 1 additional damage", Cybernetic Arm).
* docs/phase7-wave4.md §3.30.
*
* `overpayOnly`: "Resource: Generate a [energy] resource **to overpay for a card**. (Limit once per card.)" (Mr.
* Hollywood, `wonder_man` 58009; docs/phase7-wave10-hero-packs.md H3.14) is `resource({ energy: 1 }, { overpayOnly:
* true, limit: oncePerPaidCard })`. The resource never goes toward the cost: the rest of the payment must cover it,
* and a payment that needs this resource to reach the cost is refused. It is always overpaid (`overpaid.total`,
* `overpaid.<type>`), which is what "for each [energy] resource you overpaid for this card" reads. Offered only while
* a card is being played (hero-packs Q20 = A), never for an ability's cost. RRG 1.8 "Cost" (p. 13).
*/
var resource = (generates, options = {}, ...effects) => {
	const { form, generatesFor, forAnyPlayer, repeatable, spentAsIfResource, overpayOnly, forAbility, inHand, ...rest } = options;
	return {
		...build({
			kind: "resource",
			...form ? { form } : {},
			...rest.while ? { while: rest.while } : {},
			...forAnyPlayer ? { forAnyPlayer: true } : {},
			...repeatable ? { repeatable: true } : {},
			...spentAsIfResource ? { spentAsIfResource: true } : {}
		}, rest, effects, generates),
		...generatesFor ? { generatesFor } : {},
		...overpayOnly ? { overpayOnly: true } : {},
		...forAbility ? { generatesForAbility: true } : {},
		...inHand ? { activeIn: "hand" } : {}
	};
};
/**
* "Interrupt: When you spend this card, [cost] → generate …" on a card spent from hand (Organizational Support, `aos`
* 50014: "exhaust up to 3 allies and/or supports you control that share a Trait with your identity → generate the
* printed resources on each card exhausted this way"). A resource trigger with `whenSpent`: used only by the payment
* entry that spends the card (`Payment.whenSpent`), once, by the player spending it, with what it generates joining
* that payment. `generates` may read the cost's picks by slot, as a resource ability's does
* (`printedResourcesOf(query(…, { inSlot: "exhausted" }))`), and the damage a chosen damage cost takes: "When you
* spend this card, take up to 3 damage → this card generates 1 additional [energy] resource for each damage taken this
* way" (Energy Siphon, `wonder_man` 58006; docs/phase7-wave10-hero-packs.md H3.14) is
* `whenSpentGenerate(generatesAmount("energy", varOf("cost.damageSelf")), { form: "hero", cost: takeAnyDamageCost(3,
* { min: 1 }) })`. The amount is named in the payment entry (`costSelection.damageSelf`), one payment option per
* amount; the damage is taken before the card paid for resolves.
*/
var whenSpentGenerate = (generates, options = {}, ...effects) => {
	const { form, generatesFor, ...rest } = options;
	const definition = build({
		kind: "resource",
		whenSpent: true,
		...form ? { form } : {},
		...rest.while ? { while: rest.while } : {}
	}, rest, effects, generates);
	return generatesFor ? {
		...definition,
		generatesFor
	} : definition;
};
/**
* "Each toon counter on Spider-Ham can be spent as if it were a [wild] resource." (`spiderham` 30001a;
* docs/phase7-wave5.md §3.25): a `repeatable` resource ability whose cost removes one counter from this card, used
* once per counter spent, as many times in one payment as there are counters. `generates` defaults to 1 wild. Spending
* one is not generating a resource (§4.1 Q5, `spentAsIfResource`; RRG 1.8 p. 13 names only hand cards and "Resource"
* abilities), so "after the engaged player generates" (M.O.R.B.I.U.S.) does not see it.
*/
var countersAsResource = (counterType, generates = 1) => resource(generates, {
	cost: removeCounter(counterType, 1),
	repeatable: true,
	spentAsIfResource: true
});
/** "Hero Resource:" */
var heroResource = (generates, options = {}, ...effects) => resource(generates, {
	...options,
	form: "hero"
}, ...effects);
var triggered = (kind, forced, form) => (on, ...args) => {
	const { options, effects } = split(args);
	if (forced && options.triggerableBy) throw new Error("a forced ability has no triggerableBy: nobody triggers it");
	return build({
		kind,
		forced,
		on,
		...form ? { form } : {},
		...options.while ? { while: options.while } : {},
		...options.firstPlayerOnly ? { firstPlayerOnly: true } : {},
		...options.triggerableBy ? { triggerableBy: options.triggerableBy } : {},
		...kind === "interrupt" && options.would ? { would: true } : {},
		...kind === "interrupt" && options.wouldBeDealt ? { wouldBeDealt: true } : {},
		...options.notWhileResolving ? { notWhileResolving: true } : {}
	}, options, effects);
};
/** "Interrupt:" — optional; "When …". */
var interrupt = triggered("interrupt", false);
var heroInterrupt = triggered("interrupt", false, "hero");
var alterEgoInterrupt = triggered("interrupt", false, "alterEgo");
/** "Forced Interrupt:" */
var forcedInterrupt = triggered("interrupt", true);
/** "Response:" — optional; "After …". */
var response = triggered("response", false);
var heroResponse = triggered("response", false, "hero");
var alterEgoResponse = triggered("response", false, "alterEgo");
/** "Forced Response:" */
var forcedResponse = triggered("response", true);
/** "Special:" — resolves only when another ability instructs it (Wakanda Forever!). */
var special = (...args) => {
	const { options, effects } = split(args);
	return build({ kind: "special" }, options, effects);
};
/**
* A tagged ability with no trigger (custom content's "speech bubbles"): it resolves only when an effect names its tag
* (`resolveTagged`, `resolveOneTagged`), and counts for `taggedAbilitiesOn` and `hasTaggedAbility` while its card has
* it. `tag` is the pack's own name for the kind ("pinkBubble"). With no effects it is text with nothing to resolve
* (a flavor bubble), which still counts: `tagged("pinkBubble")`. A pink bubble that draws a card:
* `tagged("pinkBubble", draw(1))`. Engine `AbilityTriggerSpec special.tag`.
*/
var tagged = (tag, ...args) => {
	const { options, effects } = split(args);
	return build({
		kind: "special",
		tag
	}, options, effects);
};
var whenRevealed = (...effects) => build({ kind: "whenRevealed" }, {}, effects);
/** "When Revealed (Hero):" — resolves only if the revealing player is in hero form. */
var whenRevealedHero = (...effects) => whenRevealed(ifThen(isHero(), effects));
/** "When Revealed (Alter-Ego):" */
var whenRevealedAlterEgo = (...effects) => whenRevealed(ifThen(isAlterEgo(), effects));
var whenDefeated = (...effects) => build({ kind: "whenDefeated" }, {}, effects);
/**
* "Preparation:" (MC50 rulebook p. 9; docs/phase7-wave9.md §3.2): printed in place of a Boost ability on the encounter
* cards of Black Widow's set. Never resolved from a boost card; only when another ability instructs it
* (`resolvePreparationsOf`), on a card that is usually in the encounter discard pile. `self` is that card, "you" the
* resolving player, and the triggering event the instructing ability's own ("this attack").
*/
var preparation = (...effects) => build({ kind: "preparation" }, {}, effects);
/** "[star] Boost:" — "you" is the player the activation is against. */
var boost = (...effects) => build({ kind: "boost" }, {}, effects);
/**
* "Attach to [host]. If you cannot, [effects], then attach this card to [other host]." — the "If you cannot" half,
* resolved instead of the discard when a revealed attachment has no legal `attachesTo` host (the first half is data).
* The effects must attach the card themselves (`attachCard(self, …)`); a card they leave unattached is discarded.
*/
var cannotAttach = (...effects) => build({ kind: "cannotAttach" }, {}, effects);
/**
* "If [a named card] is in play, attach to [one host]. Otherwise, attach to your identity." — an attachment's "attach
* to" text when the host depends on a condition, so it cannot be an `attachesTo` data host (Mental Transferal,
* `next_evol` 40169; docs/phase7-wave7.md §3.35). The reveal resolves it where a data host would be applied (RRG 1.8
* "Reveal", p. 38, step 2), before the card's When Revealed abilities, and a cancel of the card's "When Revealed"
* effects does not stop it. The effects must attach the card themselves (`attachCard(self, …)`); a card they leave
* unattached is discarded (RRG 1.8 "Attach To", p. 8). Not for a printed "When Revealed: Attach to …", which is
* `whenRevealed` and can be canceled.
*/
var attachInstruction = (...effects) => ({
	...build({ kind: "whenRevealed" }, {}, effects),
	attachInstruction: true
});
/** "Setup:" (main scheme 1A, identity). An empty setup is "Advance to stage 1B", which the engine always does. */
var setup = (...effects) => build({ kind: "setup" }, {}, effects);
/**
* "If <condition>, …" — a forced ability with no triggering event, checked between every two frames (Kang's stage
* 3 "If all the players at this stage are defeated, this stage is complete"; The Master of Time 2B's own "When all
* the players have joined this game area, advance to stage 4A" — docs/phase7-wave2.md §3.1). Edge-triggered: fires
* when the condition goes false → true, not continuously while true (RRG 1.8 "Uses", p. 46's own discard check).
*/
var stateCheck = (when, ...effects) => build({
	kind: "stateCheck",
	when
}, {}, effects);
/**
* "If <condition>, …" printed as a standing condition of a card in play: "If Fantomex is not in play, discard E.V.A."
* (`next_evol` 40021). Like `stateCheck`, and it also resolves when the card enters play (or flips to this face, or
* gets its text box back) with the condition already true: RRG 1.8 "Ability" (p. 4), a constant ability "becomes active
* as soon as its card enters play" and one seeking a condition is "active anytime the specific condition is met". That
* first look is immediate (owner ruling 2026-10-05, docs/phase7-wave7.md §4.1): the card is in play, then the ability
* resolves before any interrupt or response to its entering play is offered, and a card it discards gets none. The
* card's uses counters are counted as already placed; counters from a scripted "enters play with N counters" response
* are not, so do not pair this with a condition that reads those. Use `stateCheck` for a text that names a change
* ("When all the players have joined this game area"), which a condition true from the start has not had.
*/
var stateCheckFromEntering = (when, ...effects) => build({
	kind: "stateCheck",
	when,
	fromEntering: true
}, {}, effects);
/**
* RRG 1.8 "When Completed Abilities" (p. 48): "equivalent to … 'Forced Interrupt: When this scheme is
* completed…'" — resolves on a main scheme stage reaching its target threat, before it advances (never on the
* final stage, whose completion loses the game).
*/
var whenCompleted = (...effects) => build({ kind: "whenCompleted" }, {}, effects);
/** `handGenerates` "[resource] for each [card] … (to a maximum of N)" (Band Together). */
var generatesPerCard = (resource, per, max) => ({
	kind: "perCard",
	resource,
	per,
	...max !== void 0 ? { max } : {}
});
/**
* "Generate a [physical] resource for each tough status card on Colossus" (Titanium Muscles, `mut_gen` 32005;
* docs/phase7-wave6.md §3.78): `n` of `resource`, a value read as the resource is generated (to `max`). At 0 the
* ability may still be used and generates nothing (RRG 1.8 "Resource Ability", p. 37; "Cost", p. 13).
* `heroResource(generatesAmount("physical", statusCount("tough")), { cost: exhaustThis })`.
*/
var generatesAmount = (resource, n, max) => ({
	kind: "amount",
	resource,
	amount: amount(n),
	...max !== void 0 ? { max } : {}
});
/** "Generate the printed resource on [a card in play]" (Energy Duplication, `mts` 21006). */
var printedResourcesOf = (cards) => ({
	kind: "printedResourcesOf",
	cards
});
function constant(...parts) {
	const all = (key) => parts.flatMap((p) => p[key] ?? []);
	const multipliers = parts.flatMap((p) => p.resourceMultiplier ? [p.resourceMultiplier] : []);
	if (multipliers.length > 1) throw new Error("a constant ability has at most one resource multiplier");
	const spendableInList = parts.flatMap((p) => p.spendableIn ? [p.spendableIn] : []);
	if (spendableInList.length > 1) throw new Error("a constant ability has at most one spendableIn form");
	const anyPlayerList = parts.flatMap((p) => p.spendableForAnyPlayer ? [p.spendableForAnyPlayer] : []);
	if (anyPlayerList.length > 1) throw new Error("a constant ability has at most one spendableForAnyPlayer");
	const handGeneratesList = parts.flatMap((p) => p.handGenerates !== void 0 ? [p.handGenerates] : []);
	if (handGeneratesList.length > 1) throw new Error("a constant ability has at most one handGenerates");
	const playableAttachmentsList = parts.flatMap((p) => p.playableAttachments ? [p.playableAttachments] : []);
	if (playableAttachmentsList.length > 1) throw new Error("a constant ability has at most one playableAttachments query");
	const topOfDeckList = parts.flatMap((p) => p.playableTopOfDeck ? [p.playableTopOfDeck] : []);
	if (topOfDeckList.length > 1) throw new Error("a constant ability has at most one playableTopOfDeck");
	const topOfDeck = topOfDeckList[0];
	const asIfInHandList = parts.flatMap((p) => p.playableAsIfInHand ? [p.playableAsIfInHand] : []);
	if (asIfInHandList.length + topOfDeckList.length > 1) throw new Error("a constant ability has at most one playableTopOfDeck or playableTucked");
	const asIfInHand = asIfInHandList[0];
	const permissionLimit = topOfDeck?.limit ?? asIfInHand?.limit;
	const modifiers = all("modifiers");
	const keywordGrants = all("keywordGrants");
	const traitGrants = all("traitGrants");
	const rules = all("rules");
	const costModifiers = all("costModifiers");
	const paymentOnly = all("paymentOnly");
	const playableFrom = all("playableFrom");
	const basicPowerCosts = all("basicPowerCosts");
	const playConditions = parts.flatMap((p) => p.playOnlyIf ? [p.playOnlyIf] : []);
	const playOnlyIfCondition = playConditions.length > 1 ? {
		kind: "and",
		of: playConditions
	} : playConditions[0];
	return {
		trigger: {
			kind: "constant",
			...modifiers.length ? { modifiers } : {},
			...keywordGrants.length ? { keywordGrants } : {},
			...traitGrants.length ? { traitGrants } : {},
			...rules.length ? { rules } : {},
			...multipliers[0] ? { resourceMultiplier: multipliers[0] } : {},
			...handGeneratesList[0] !== void 0 ? { handGenerates: handGeneratesList[0] } : {},
			...costModifiers.length ? { costModifiers } : {},
			...paymentOnly.length ? { paymentOnly } : {},
			...parts.some((p) => p.overpaidWhenPlayed) ? { overpaidWhenPlayed: true } : {},
			...spendableInList[0] ? { spendableIn: spendableInList[0] } : {},
			...anyPlayerList[0] ? { spendableForAnyPlayer: anyPlayerList[0] } : {},
			...parts.some((p) => p.notCountedTowardHandSize) ? { notCountedTowardHandSize: true } : {},
			...parts.some((p) => p.attachedOnlyWhileInPlay) ? { attachedOnlyWhileInPlay: true } : {},
			...playableFrom.length ? { playableFrom } : {},
			...basicPowerCosts.length ? { basicPowerCosts } : {},
			...playableAttachmentsList[0] ? { playableAttachments: playableAttachmentsList[0] } : {},
			...playOnlyIfCondition ? { playOnlyIf: playOnlyIfCondition } : {},
			...topOfDeck ? { playableTopOfDeck: {
				player: topOfDeck.player,
				...topOfDeck.costReduction ? { costReduction: topOfDeck.costReduction } : {}
			} } : {},
			...asIfInHand ? { playableAsIfInHand: {
				player: asIfInHand.player,
				zone: asIfInHand.zone,
				...asIfInHand.cards ? { cards: asIfInHand.cards } : {},
				...asIfInHand.costReduction ? { costReduction: asIfInHand.costReduction } : {},
				...asIfInHand.form ? { form: asIfInHand.form } : {},
				...asIfInHand.discardSelfFromHand ? { discardSelfFromHand: true } : {},
				...asIfInHand.reducesAbilityCost ? { reducesAbilityCost: true } : {}
			} } : {}
		},
		...permissionLimit ? { limit: {
			count: 1,
			period: permissionLimit
		} } : {},
		effects: []
	};
}
/**
* "Play only if you control an Element Gun." (Sliding Shot, `stld` 17005; docs/phase7-wave3.md §3.42): a play
* restriction on any `Predicate`, checked on the card being played (RRG 1.8 "Initiating Abilities", p. 24, step 2), with
* `you` the player playing it. `constant(playOnlyIf(exists(query("upgrade", { name: "Element Gun", controller: "you" }))))`.
*/
var playOnlyIf = (condition) => ({ playOnlyIf: condition });
/**
* "While your identity has the [Civilian] trait, this card can be spent for any player" (Everyday Hero, `nova` 28019;
* docs/phase7-wave5.md §3.17): `constant(spendableForAnyPlayer(identityHasTrait(CIVILIAN)))`, "you" its owner. The
* gained "After you spend this card for a player" is a response on `resourcesSpent` with `selfIs: "source"`; "that
* player" is `eventPlayer`.
*/
var spendableForAnyPlayer = (when) => ({ spendableForAnyPlayer: when ? { while: when } : {} });
/**
* "This card … can be spent for another player whose identity has the Defender trait" (The Defenders, `iron_fist`
* 64033): `constant(spendableForPlayersWhere(youHaveTrait(DEFENDER)))`. Like `spendableForAnyPlayer`, but the condition
* is read with "you" the player the card is spent for, not its owner (engine `spendableForAnyPlayer.forPlayer`). The
* owner spending it for themselves needs no permission.
*/
var spendableForPlayersWhere = (forPlayer) => ({ spendableForAnyPlayer: { forPlayer } });
/**
* "Connection to the Worldmind does not count toward your hand size." (`nova` 28007; docs/phase7-wave5.md §3.18):
* `constant(notCountedTowardHandSize)`. Read from the card in hand by the end-of-phase discard and draw, the mulligan's
* draw back up, and "draw up to your hand size"; every other hand count still counts it.
*/
var notCountedTowardHandSize = { notCountedTowardHandSize: true };
/**
* "Yaka Arrow cannot be attached to cards unless it is in play." (community pack `yondu-dh`) →
* `constant(cannotBeAttachedUnlessInPlay)`. Read from the card wherever it is: out of play no effect attaches it (a
* find that attaches, an attach effect or cost), and played or put into play it enters play attached to nothing, in its
* controller's play area, instead of on a host. In play, effects attach it and move it as usual.
*/
var cannotBeAttachedUnlessInPlay = { attachedOnlyWhileInPlay: true };
/**
* "Upgrades cannot be removed from Sav'rkk." (community pack `yondu-dh`) → `constant(upgradesCannotBeRemoved())`: while
* this card is in play, no effect takes a card matching `what` (default: any upgrade attached to this card) off it, by
* attaching it elsewhere, returning it to hand, discarding it or any other move out of play (`RuleSpec
* cannotLeaveHost`). When the card leaves play the rule goes with it, and its attachments go as the rules send them
* (discarded with it). `what` should name cards attached to this one (`host: self`); a card attached elsewhere is held
* to its own host.
*/
var upgradesCannotBeRemoved = (what = {
	categories: ["upgrade"],
	host: { kind: "self" }
}, opts = {}) => rule({
	kind: "cannotLeaveHost",
	target: what,
	...opts.while ? { while: opts.while } : {}
});
/**
* A card you overpay for when you play it ("for each resource you overpaid for Ant-Man's cost"): read from the card
* paid for, it keeps a "while paying for" doubling (The Power of X) off its payment. FFG ruling Sep 21, 2023 (post-RRG
* 1.5 #87): "The Power Of cards will only generate one resource for these allies." `constant(overpaidWhenPlayed)`.
*/
var overpaidWhenPlayed = { overpaidWhenPlayed: true };
/** "You may play [X] events attached to this card as if they were in your hand." (Hawkeye's Quiver, `trors` pack). */
var playableAttachments = (query) => ({ playableAttachments: query });
/**
* "Once per phase, you may play the top card of your deck as if it was in your hand, reducing its resource cost by 1."
* (Magik 45030a; docs/phase7-wave8.md §3.49): `constant(playableTopOfDeck({ costReduction: 1, limit: "phase" }))`, in
* its own constant beside `constant(playWithTopOfDeckFaceup())`, since the limit is that ability's.
*
* While the constant is active (its face up, its text box not blank) and the limit unused, the top card of the deck of
* each player `player` names (default "you") is a candidate wherever a card in their hand could be played: the play
* command on their turn, an Interrupt or Response event in its timing window, an `inHand` ability that plays its own
* card (`playFromHand { card: self }`), and the card choice of a "play a card from your hand" effect
* (`playFromHandReducingCost`, `playFromHandIgnoringCost`), where both reductions apply (§4.1 Q27 = A). The card is
* played from the hand for every reader (RRG 1.8 FAQ "Magik (#30A)", p. 64): nothing is scripted for "after you play
* [card] from your hand". It is not in the hand for anything else: it cannot pay a cost, be discarded or put into
* play "from your hand", or be counted. The limit is used as the card leaves the deck, canceled or not.
*
* Do not merge it with another limited or unlimited part that should keep working once the limit is used: the limit is
* the whole ability's.
*/
var playableTopOfDeck = (opts = {}) => ({ playableTopOfDeck: {
	player: opts.player ?? { kind: "controller" },
	...opts.costReduction ? { costReduction: opts.costReduction } : {},
	...opts.limit ? { limit: opts.limit } : {}
} });
/**
* "You may play the upgrade tucked here as if it were in your hand." (Contingency Planning, `fne` 60030;
* docs/phase7-wave11.md §3.8): `constant(playableTucked({ cards: { categories: ["upgrade"] } }))`. Each card tucked
* under `under` (default this card) that matches `cards` is a candidate for each player `player` names (default "you")
* wherever a card in their hand could be played, exactly as `playableTopOfDeck`'s card is, at its own timing; it leaves
* the tuck as it is played and counts as played from the hand. `costReduction` and `limit` as for `playableTopOfDeck`.
* `cards` is the only filter on the tuck: who owns a tucked card is not checked unless `cards` says (`owner: "you"`).
*
* From the hand (docs/phase7-wave11.md §3.9): "If you are in hero form, you can discard Photographic Reflexes from
* your hand to play an event tucked under Echo as if it were in your hand. Reduce the cost to play that event by 2."
* is `inHand(constant(playableTucked({ under: your identity, cards: events, costReduction: 2, form: "hero",
* discardSelfFromHand: true, reducesAbilityCost: true })))`: read from the card in its player's hand, in that form
* only, and the card is discarded as an additional cost of each play. `reducesAbilityCost`: "the cost to play" also
* covers the event's ability cost (`PlayableAsIfInHandSpec.reducesAbilityCost`; ruling August 26, 2026 - Ruling 1).
*/
var playableTucked = (opts = {}) => ({ playableAsIfInHand: {
	player: opts.player ?? { kind: "controller" },
	zone: { tuckedUnder: opts.under ?? { kind: "self" } },
	...opts.cards ? { cards: opts.cards } : {},
	...opts.costReduction ? { costReduction: opts.costReduction } : {},
	...opts.limit ? { limit: opts.limit } : {},
	...opts.form ? { form: opts.form } : {},
	...opts.discardSelfFromHand ? { discardSelfFromHand: true } : {},
	...opts.reducesAbilityCost ? { reducesAbilityCost: true } : {}
} });
/** "Reduce the cost to play X by N [while …]" / "… costs N additional resources" (a signed `delta`). */
var costModifier = (spec) => ({ costModifiers: [spec] });
/** "As an additional cost for [this character] to attack/thwart, you must …" (Wonder Man). */
var basicPowerCost = (power, cost) => ({ basicPowerCosts: [{
	power,
	cost
}] });
/** "X gets +N [stat]" (a negative N for "-N"); `setBase` for "has a base [stat] of N". */
var gets = (stat, n, target, opts = {}) => ({ modifiers: [{
	stat,
	amount: n,
	target,
	...opts.while ? { while: opts.while } : {},
	...opts.setBase ? { setBase: true } : {}
}] });
/** "X gains [keyword]". */
var gainsKeyword = (keyword, target, opts = {}) => ({ keywordGrants: [{
	keyword,
	target,
	...opts.while ? { while: opts.while } : {}
}] });
/**
* "Magneto loses steady." (Physical Strain, `mut_gen` 32145b; docs/phase7-wave6.md §3.13): every matching card loses
* every instance of the named keyword, printed or granted, while this applies (RRG 1.8 "'Loses'", p. 27: losing beats
* gaining). Only the name is read, so a numbered keyword needs no value.
*/
var losesKeyword = (keyword, target, opts = {}) => ({ keywordGrants: [{
	keyword: { name: keyword.name },
	target,
	loses: true,
	...opts.while ? { while: opts.while } : {}
}] });
/**
* "Mandrill gains retaliate X, where X is equal to the number of confused characters in play" (`hood` 24016): a numbered
* keyword whose number is `value`, read live (docs/phase7-wave4.md §3.53). 0 or less grants nothing.
*/
var gainsKeywordX = (name, value, target, opts = {}) => ({ keywordGrants: [{
	keyword: {
		name,
		value: 0
	},
	target,
	value: amount(value),
	...opts.while ? { while: opts.while } : {}
}] });
/**
* "Each enemy in play gains 1 acceleration icon" (Secret Lair, `hood` 24061): each card in play `target` matches counts
* as `count` more `icon`s (docs/phase7-wave4.md §3.57). `while`: "While Lucia von Bardas is in play, this card gains a
* hazard icon. While Lucia von Bardas is not in play, this card gains an acceleration icon" (Rule by Force, `ironheart`
* 29029) needs two of these active on complementary conditions at once, the same `while` every other conditional
* constant part (`gainsKeyword`/`gainsTrait`) already exposes — `RuleSpec.gainsIcon`'s own `while` field
* (`packages/engine/src/abilities.ts`) predates this wrapper exposing it.
*/
var gainsIcon = (icon, target, opts = {}) => rule({
	kind: "gainsIcon",
	icon,
	target,
	...opts.count !== void 0 && opts.count !== 1 ? { count: opts.count } : {},
	...opts.while ? { while: opts.while } : {}
});
/**
* "While there is no threat here, this scheme loses the [amplify] icon" (Consume the World, 34030;
* docs/phase7-wave6.md §3.38) → `constant(losesIcon("amplify", { self: true }, { while: valueAtMost(threatOn(self),
* 0) }))`. Each matching card shows none of `icon`, printed or gained, and cannot regain it while the rule is active
* (RRG 1.8 "'Loses'", p. 27).
*/
var losesIcon = (icon, target, opts = {}) => rule({
	kind: "gainsIcon",
	icon,
	target,
	loses: true,
	...opts.while ? { while: opts.while } : {}
});
/** "X gains the [trait] trait". */
var gainsTrait = (t, target, opts = {}) => ({ traitGrants: [{
	trait: t,
	target,
	...opts.while ? { while: opts.while } : {}
}] });
/**
* "X gains the trait of each environment in play" (Absorbing Man, `trors` pack; docs/phase7-wave2.md §3.11): the
* printed traits of every card `traitsOf` matches (from the granting card's point of view) are granted.
*/
var gainsTraitsOf = (traitsOf, target, opts = {}) => ({ traitGrants: [{
	traitsOf,
	target,
	...opts.while ? { while: opts.while } : {}
}] });
/**
* "Each Avenger minion gains the printed keywords of each other Avenger minion." (Earth's Mightiest Heroes, `cw`
* 56077; docs/phase7-wave10.md §3.12) → `constant(gainsKeywordsOf(query("minion", { trait: AVENGER }), query("minion",
* { trait: AVENGER })))`. Each card `target` matches gains every keyword **printed** on each other card in play
* `keywordsOf` matches; "each other" is built in (a card is never its own source), and printed only means grants never
* chain. Traits in either query are read live, so a minion given the trait counts on both ends. A numbered keyword is
* gained as printed and adds to the card's own (Retaliate 1 twice is retaliate 2). Toughness, Quickstrike and
* Teamwork act as a card enters play, so they do nothing for a minion already there.
*/
var gainsKeywordsOf = (keywordsOf, target, opts = {}) => ({ keywordGrants: [{
	keywordsOf,
	target,
	...opts.while ? { while: opts.while } : {}
}] });
var rule = (r) => ({ rules: [r] });
/**
* "Any player can attack this card as if it were a minion." (Encased in Ice, `winter` 54035; docs/phase7-wave9.md
* §3.50) → `constant(attackableAsMinion())`. The card (default: this card) can be the target of a basic attack and is
* a candidate wherever an attack chooses "an enemy" or "a minion" (`chooseTarget` followed by an `attack`, or by an
* "(attack)" ability's damage). It is no enemy for anything else, holds the damage it is dealt, has no hit points and
* is never defeated: what its damage does is its own text (a `stateCheck`). "Attached character cannot attack enemies
* other than this card" is `rule({ kind: "cannotAttack", attacker: { hostOfSelf: true }, target: query("enemy", {
* self: false }) })`: the card is no enemy (RRG 1.8 "Enemy", p. 18), so that rule forbids attacking neither this card
* nor another copy. A `cannotAttack` rule that names minions (`target: query("minion")`) does forbid attacking it, and
* so does the unqualified `target: query("enemy")`, the printed "cannot attack".
*/
var attackableAsMinion = (card = { self: true }, opts = {}) => rule({
	kind: "attackableAsMinion",
	card,
	...opts.while ? { while: opts.while } : {}
});
/**
* "Max 1 [per player] synergy counters here." (the Synergy environments, `tt` 55052 to 55055; docs/phase7-wave9.md
* §3.61) → `constant(counterLimit("synergy", perHero(1)))`. The card (default: this card) holds at most `max` counters
* of that type, whoever places them: a placement past it places what there is room for, logs the rest as not placed
* and announces only the counters placed; counters moved onto it that do not fit stay where they were. Not the "(to a
* maximum of X)" of one placing ability, which is `addCounters`' `upTo`.
*/
var counterLimit = (counterType, max, card = { self: true }, opts = {}) => rule({
	kind: "counterLimit",
	card,
	counterType,
	max: amount(max),
	...opts.while ? { while: opts.while } : {}
});
/**
* "Max 3 cards tucked here." (Ionic Physiology, `wonder_man` 58002; docs/phase7-wave10-hero-packs.md §H3.12) →
* `constant(tuckLimit(3))`. The card (default: this card) has at most `max` cards tucked under it, whoever tucks them:
* a `tuckCards` under it tucks the first cards there is room for and logs the rest as not tucked; with no room it
* tucks nothing, so an `andThen(...)` after it is skipped, and an ability whose only effects are that tuck and its
* `andThen` is not offered. "Choose one" beside another option needs the option's own `condition`
* (`lessThan(countInRef(tuckedUnder(self)), 3)`): an option is not judged the way an ability is.
*/
var tuckLimit = (max, card = { self: true }, opts = {}) => rule({
	kind: "tuckLimit",
	card,
	max: amount(max),
	...opts.while ? { while: opts.while } : {}
});
/**
* "Any player in your pod can attack The Mangog as if it were in their game area." (`tt` 55041) →
* `constant(reachableFromPod("attack"))`; "… can thwart Door Between Worlds as if it were in their game area." (55046)
* → `constant(reachableFromPod("thwart"))` (docs/phase7-wave9.md §3.67). It changes nothing while the pod is one group
* (Single Group Mode, MC55 p. 10): every player of the pod is already in this game area. Written so the card's script
* is final when groups can reach each other.
*/
var reachableFromPod = (by, card = { self: true }) => rule({
	kind: "reachableFromPod",
	card,
	by
});
/**
* "You cannot make basic attacks" on a card attached to your identity (Seduced, `tt` 55015; docs/phase7-wave9.md
* §3.72) → `constant(cannotMakeBasicAttacks())`. `attacker` (default: the card this one is attached to) may not make a
* basic attack against anything; an attack made by a card's ability, "(attack)"-labeled or not, is untouched, and so
* are the basic attacks of the player's other characters (RRG 1.8 "You, Your", p. 49). The sentence's other half, "or
* play Attack events", is `cannotPlay`.
*/
var cannotMakeBasicAttacks = (attacker = { hostOfSelf: true }, opts = {}) => rule({
	kind: "cannotAttack",
	attacker,
	target: { categories: ["enemy"] },
	basicOnly: true,
	...opts.while ? { while: opts.while } : {}
});
/**
* "Attached villain … is considered to have at least 1 hit point" (Golden Horse, `aoa` 45090; Metal Wings 45091;
* docs/phase7-wave8.md §3.10) → `constant(consideredToHaveHitPoints(query("villain", { hostOfSelf: true })))`. Every
* reading of a matching character's remaining hit points is at least `atLeast` (default 1), and with 1 or more it is not
* defeated at zero. The dial is untouched (`RuleSpec consideredRemainingHp`).
*/
var consideredToHaveHitPoints = (target, opts = {}) => rule({
	kind: "consideredRemainingHp",
	target,
	atLeast: opts.atLeast ?? 1,
	...opts.while ? { while: opts.while } : {}
});
/**
* "Attached ally … is considered to have a wild ([wild]) resource icon in addition to its printed resource icon."
* (Desperate Measures, `aoa` 45176; docs/phase7-wave8.md §3.42) →
* `constant(..., consideredToHaveResourceIcon(query("ally", { hostOfSelf: true }), "wild"))`. One more icon for every
* reader of the icons of a card in play (a mission attempt's pairing, `pairCards`); nothing it pays with changes.
*/
var consideredToHaveResourceIcon = (target, resource, opts = {}) => rule({
	kind: "consideredResourceIcon",
	target,
	resource,
	...opts.while ? { while: opts.while } : {}
});
/**
* "Players cannot assign cards with the same resource icon ([energy], [mental], [physical], or [wild]) to more than
* one ally each mission attempt." (Mister Sinister, `aoa` 45179a; docs/phase7-wave8.md §3.36) →
* `constant(pairLimit("mission"))`: every pairing with the characters in that in-play scenario area (`pairCards`) is
* held to it while this card's constant is in effect.
*/
var pairLimit = (area, opts = {}) => rule({
	kind: "pairLimit",
	area,
	limit: { distinctBy: "resourceIcon" },
	...opts.while ? { while: opts.while } : {}
});
/**
* "While Baron Zemo is engaged with you, you cannot thwart" → `constant(cannotThwart(you))`; "The engaged player cannot
* thwart side schemes" (Life-Size Decoy, `sm` 27142) → `constant(cannotThwart(engagedPlayerOf(self), { schemes:
* query("sideScheme") }))`. Without `schemes`, every scheme. A scheme the player cannot thwart is not a legal target of
* their basic thwart or of a thwart effect they resolve (`RuleSpec cannotThwart`).
*/
var cannotThwart = (player, opts = {}) => rule({
	kind: "cannotThwart",
	player,
	...opts.schemes ? { schemes: opts.schemes } : {},
	...opts.while ? { while: opts.while } : {}
});
/**
* "Attached identity cannot thwart, attack, defend, or recover" (Wrapped in Metal, `mut_gen` 32150;
* docs/phase7-wave6.md §3.14): the recover clause is `constant(cannotRecover(controllerOf(host)))`. That player's basic
* recovery is refused and not offered; other heals are untouched (only `cannotBeHealed` stops those).
*/
var cannotRecover = (player, opts = {}) => rule({
	kind: "cannotRecover",
	player,
	...opts.while ? { while: opts.while } : {}
});
/**
* "You cannot choose the 'Avoid' effect on Trap! cards" (Iron Monk, `shadowland` 65047): `player` is not offered an
* option of a "choose one" whose `tag` is one of `tags`, on an ability of a card `sources` matches (any card when
* absent). The engine's `RuleSpec cannotChooseOption`.
*/
var cannotChooseOption = (player, tags, opts = {}) => rule({
	kind: "cannotChooseOption",
	player,
	tags,
	...opts.sources ? { sources: opts.sources } : {},
	...opts.while ? { while: opts.while } : {}
});
/**
* "Attached minion cannot activate" (Mental Paralysis, `phoenix` 34008; docs/phase7-wave6.md §3.34, §4.1 Q19) →
* `constant(cannotActivate(query("minion", { hostOfSelf: true })))`. A matching enemy's attacks and schemes do not
* begin: the villain phase's, an effect's "X attacks/schemes", quickstrike and teamwork. Its other abilities still
* resolve and it stays engaged.
*/
var cannotActivate = (target, opts = {}) => rule({
	kind: "cannotActivate",
	target,
	...opts.while ? { while: opts.while } : {}
});
/**
* "Ignore each 'Boost' ability" while the boost icons still count (The Punisher community scenario, on his attacks
* against minions) → `constant(ignoreBoostAbilities(self, { while: attackInProgress({ attacker: ..., target:
* query("minion") }) }))`: each boost card of a matching enemy's activation, or of its boosted attack on another enemy
* (`enemyAttacksEnemy(..., { boost: true })`), is turned faceup, its icons are added as usual, and its "Boost" ability
* is not resolved (nor can it be canceled). `ignoreBoost` ignores both. (`RuleSpec ignoreBoost` `only: "abilities"`.)
*/
var ignoreBoostAbilities = (enemy, opts = {}) => rule({
	kind: "ignoreBoost",
	only: "abilities",
	...enemy ? { enemy } : {},
	...opts.while ? { while: opts.while } : {}
});
/**
* "Each boost icon counts twice during The Punisher's attacks against minions." (Extreme Prejudice, The Punisher
* community scenario) → `constant(boostIconsCount(2, THE_PUNISHER, { while: attackInProgress({ attacker: THE_PUNISHER,
* target: query("minion") }) }))`: each boost card of a matching enemy's activation (absent = any enemy), or of its
* boosted attack on another enemy, adds `factor` times the icons it counts (`RuleSpec boostIconsMultiplied`).
*/
var boostIconsCount = (factor, enemy, opts = {}) => rule({
	kind: "boostIconsMultiplied",
	factor,
	...enemy ? { enemy } : {},
	...opts.while ? { while: opts.while } : {}
});
/**
* "During step 2 of the villain phase, Barracuda activates against you before The Punisher does." (The Punisher
* community scenario) → `constant(activatesBeforeVillain())`: the minion (default: this card) activates against its
* engaged player before the villain's step-2 activation against that player, not after it (RRG 1.8 "Villain Phase",
* p. 47; `RuleSpec activatesBeforeVillain`). Several such minions go in the engaged player's order.
*/
var activatesBeforeVillain = (minion = { self: true }, opts = {}) => rule({
	kind: "activatesBeforeVillain",
	target: minion,
	...opts.while ? { while: opts.while } : {}
});
/**
* "Ronan the Accuser cannot be stunned." → `constant(cannotHaveStatus(["stunned"]))`; "Minions cannot stun him" (The
* Punisher community scenario) → `constant(cannotHaveStatus(["stunned"], { from: query("minion") }))`: no status card of
* those types is placed on `target` (default: this card), or, with `from`, none that a card matching `from` gives (the
* card whose ability or constant places it). A card already held stays. (`RuleSpec cannotHaveStatus`.)
*/
var cannotHaveStatus = (statuses, opts = {}) => rule({
	kind: "cannotHaveStatus",
	target: opts.target ?? { self: true },
	statuses,
	...opts.from ? { from: opts.from } : {},
	...opts.while ? { while: opts.while } : {}
});
/**
* "Ignore the Forced Interrupt on the main scheme." (No Longer Worthy, `aoa` 45105b; docs/phase7-wave8.md §3.21) →
* `constant(ignoreAbilities(query("mainScheme"), ["45103b.the-age-of-apocalypse-forced-interrupt"]))`: while the rule
* is in effect the named abilities of each matching card in play do not trigger, do not resolve and apply nothing.
* The card's other abilities and its values stay. Named by ref id, since "the Forced Interrupt" is one printed ability.
*/
var ignoreAbilities = (on, abilities, opts = {}) => rule({
	kind: "ignoreAbilities",
	on,
	abilities: abilities.map((id) => abilityId(id)),
	...opts.while ? { while: opts.while } : {}
});
/**
* "When Dark Phoenix schemes, place that threat on Consume the World, if able" (34029; docs/phase7-wave6.md §3.37) →
* `constant(schemeThreatOn({ self: true }, named("Consume the World")))`. A scheme activation by a matching enemy
* places its threat (boost included) on that scheme while it is in play, else on the main scheme.
* `"ownSignatureSideScheme"` is the Wrecking Crew's "his side scheme".
*/
var schemeThreatOn = (enemy, scheme, opts = {}) => rule({
	kind: "schemeThreatDestination",
	enemy,
	scheme,
	...opts.while ? { while: opts.while } : {}
});
/**
* "Each encounter card without a printed 'Preparation' ability gains 'Preparation: Deal 1 damage to the attacking
* character.'" (Automated Defenses, `aos` 50074; Night Vision Goggles 50070; docs/phase7-wave9.md §3.3) →
* `constant(grantsPreparation("50074.automated-defenses-granted-preparation"))` on the granting card, with the quoted
* text as a second registry entry under that id: `preparation(...)`, listed on no card's own abilities (a card that
* listed it would print a Preparation). While the rule is in effect, each encounter card that prints no Preparation
* resolves the granted one when the villain's `resolvePreparationsOf` names it: in the order the resolving player
* chooses when another card grants one too, and counted in `<bind>.count`. Inside the granted ability `self` is the
* discarded card and `grantingCard` is this card.
*/
var grantsPreparation = (granted, opts = {}) => rule({
	kind: "grantsLabeledAbility",
	label: "preparation",
	to: "encounterCardsWithoutPrinted",
	abilityId: abilityId(granted),
	...opts.while ? { while: opts.while } : {}
});
/**
* "… this card gains: 'Response: After you play an Aerial card, exhaust this card → ready an ally you control.'"
* (Flight Squadron, `falcon` 53020) → `constant(gainsAbility(GRANTED_ID, { while }))` beside the card's other constant
* parts, with the quoted text as a second registry entry under that id (a response, interrupt, action or resource
* ability, never a constant), listed on no card's own abilities: the data keeps one ref for a constant that quotes a
* gained ability. While the rule is in effect the card has that ability with its printed ones (RRG 1.8 "'Gains'",
* p. 21): it is offered in windows, listed in legal actions, and its cost and limit are its own, counted under its
* id. `to`: the cards that gain it instead of this card ("each ally you control gains: '…'" →
* `{ to: query("ally", { controller: "you" }) }`); inside the ability `self` is the card that gained it.
*
* Not needed when the gained ability is the card's whole text ("If …, this card gains: 'Interrupt: …'", Agents of
* S.H.I.E.L.D. `aos` 50015): script the one ref as that ability with the condition as its `while`.
*/
var gainsAbility = (granted, opts = {}) => rule({
	kind: "gainsAbility",
	abilityId: abilityId(granted),
	...opts.to ? { to: opts.to } : {},
	...opts.while ? { while: opts.while } : {}
});
/**
* "Any player may spend the resource card tucked here as if it were in their hand." (Resource Reserve, `falcon` 53021;
* docs/phase7-wave9.md §3.46 (c)) → `constant(spendableFromTucked())`. Each faceup resource card tucked under this
* card is a payment source for every player: it is offered with their hand cards, generates what it would from their
* hand (its printed resources, wild included; The Power of Flight doubles for an Aerial card), is a card that paid
* (`paidCards`), and spending it discards it from under this card to its owner's discard pile. Only spending: it is
* not a card in hand for a "discard a card from your hand" cost and cannot be played.
*
* `cards`: which tucked cards (default: resource cards, "the resource card tucked here"). `by`: who may spend them
* (default: any player; `you` for "you may spend …"), read with this card's controller as "you".
*/
var spendableFromTucked = (opts = {}) => rule({
	kind: "spendableFromTucked",
	cards: opts.cards ?? { categories: ["resource"] },
	by: opts.by ?? { kind: "each" },
	...opts.while ? { while: opts.while } : {}
});
/**
* "While paying costs on attached card, any player may help pay those costs." (Coordinated Effort, `wonder_man` 58032;
* docs/phase7-wave10-hero-packs.md H3.19, owner answer 21B) → `constant(costsPayableByAnyPlayer())`. While the
* constant is active, the cost of an ability printed on the card (default: the card this one is attached to) is paid as a
* group, the way an alliance card's is: every player's hand cards and resource abilities are payment sources, a
* discard from hand or a card in play the cost picks may be another player's, and a part worded "you" with no card
* named ("take 2 damage", "discard the top card of your deck") may be handed whole to another player
* (`costSelection.paidBy`). A part that names the user's own card ("exhaust your hero", "exhaust this card") stays
* with the player using the ability, and who may trigger the ability is unchanged. It names cards in play only.
*/
var costsPayableByAnyPlayer = (card = { hostOfSelf: true }, opts = {}) => rule({
	kind: "costsPayableByAnyPlayer",
	card,
	...opts.while ? { while: opts.while } : {}
});
/**
* "Falcon does not exhaust to defend until the end of the phase." (Draw Their Fire, `falcon` 53011;
* docs/phase7-wave9.md §3.47): the rule itself, for `applyRuleUntil(doesNotExhaustToDefend(YOUR_HERO), "endOfPhase")`
* in an ability's effects. `character` is who it covers, read with the ability's controller as "you". While it lasts
* each matching character makes its basic defense without exhausting, attack after attack, ready or already exhausted
* (RRG 1.8 "Defend, Defense", p. 15: an ability that lets a character be declared the defender without exhausting "can
* be used on an exhausted hero"), and stays as it was. Everything else about the defense is unchanged: a hero's DEF
* comes off, "after you defend" abilities resolve, one defender per attack, and a hero in alter-ego form has no
* defense to make. `defendsWithoutExhausting(...)` is the same rule as a constant's part.
*/
var doesNotExhaustToDefend = (character, opts = {}) => ({
	kind: "defendsWithoutExhausting",
	character,
	...opts.while ? { while: opts.while } : {}
});
/**
* The card a granted ability's text names: "Then, discard Night Vision Goggles" inside the Preparation that Night
* Vision Goggles gives other cards (`aos` 50070; docs/phase7-wave9.md §3.3) → `discard(grantingCard)`. The card whose
* `grantsPreparation` rule gave the resolving card this ability (engine `GRANTED_BY_SLOT`), not `self`, which is the
* discarded card that gained it. No card outside a granted ability.
*/
var grantingCard = {
	kind: "slot",
	slot: GRANTED_BY_SLOT
};
/**
* "You take the first turn during the player phase" (Field Commander, `cyclops` 33004; docs/phase7-wave6.md §3.27) →
* `constant(takesFirstTurn(you))`. Read as the player phase begins (§4.1 Q16): that player's turn first, then the rest
* in player order from the first player. The first player token and every other "in player order" sequence stay.
*/
var takesFirstTurn = (player, opts = {}) => rule({
	kind: "takesFirstTurn",
	player,
	...opts.while ? { while: opts.while } : {}
});
/**
* "As an additional cost for the engaged player to ready a hero or ally they control, the player must spend a [mental]
* resource" (Mister Fear, `hood` 24027) → `constant(additionalCostToReady(query(["hero", "ally"], { controlledBy:
* engagedPlayerOf(self) }), { mental: 1 }, { player: engagedPlayerOf(self) }))`; "… for a player to ready a support, that
* player must spend 1 resource of any type" (Undermine Support, `aos` 50174) → `additionalCostToReady(query("support"),
* 1)`. The readier may decline, and then the card does not ready (RRG 1.8 "Ready", p. 36). docs/phase7-wave4.md §3.19.
*/
var additionalCostToReady = (target, resources, opts = {}) => rule({
	kind: "readyCost",
	target,
	resources,
	...opts.player ? { player: opts.player } : {},
	...opts.while ? { while: opts.while } : {}
});
/**
* "As an additional cost for a player to attack, thwart, or defend with an ally, that player must spend 1 resource of
* any type" (Divided Loyalties, `aos` 50173; docs/phase7-wave9.md §3.31) →
* `constant(additionalPowerCost(query("ally"), ["attack", "thwart", "defend"], 1))`. A number is that many resources of
* any type; a typed cost is `{ energy: 1 }`.
*
* Paid by the character's controller with the power's own costs (RRG 1.8 "Cost", p. 13): a basic attack or thwart
* carries the payment and is refused unpaid, the character unexhausted; at the Declare Defender step a character whose
* controller cannot pay is not offered, and one declared and then not paid for is not the defender and does not
* exhaust. Several rules add up. It also reaches (§4.1 Q48 = B) a matching character a card effect declares the
* defender (`declareDefender`): its controller is asked, and unpaid it is not declared and that instruction does not
* exhaust it. It does not reach an "(attack)" or "(thwart)" ability of a matching character (§4.1 Q53 = B): RRG 1.8
* "Labeled Ability" (p. 26) counts that as an attack or thwart made by the player's identity.
*/
var additionalPowerCost = (character, powers, resources, opts = {}) => rule({
	kind: "additionalPowerCost",
	character,
	powers,
	resources,
	...opts.while ? { while: opts.while } : {}
});
/**
* "As an additional cost to attack Grim Reaper, you must discard 1 card from your hand"
* (docs/phase7-wave10-hero-packs.md H3.16) → `constant(additionalAttackCost(query("enemy", { name: "Grim Reaper" }),
* discardFromHandCost(1, 1)))`. Every attack a player makes against an enemy `target` matches pays `cost`: a basic
* attack by a hero or an ally, an `attack` effect and an "(attack)" ability alike, paid by the attacking character's
* controller as the attack is made against that enemy (before its "when … attacks" window, before an "(attack)"
* ability's damage to it). An enemy that player cannot pay for is one their characters cannot attack: no legal target
* of a basic attack, not offered to a "choose an enemy" of an "(attack)" ability, skipped by "each enemy". An ability's
* one attack pays once per enemy however many instances of damage it deals (RRG 1.8 "Attack (Player Ability Type)",
* p. 10). Damage that is not an attack owes nothing.
*
* `cost` is a discard of a fixed number of cards from hand, `discardFromHandCost(n, n)` (a `filter` may narrow which);
* the payer picks the cards when there is a choice. Nothing else is paid as an attack is made, and the validator
* refuses it.
*/
var additionalAttackCost = (target, cost, opts = {}) => rule({
	kind: "additionalAttackCost",
	target,
	cost,
	...opts.while ? { while: opts.while } : {}
});
/**
* "While there are no other [Symbiote] environments in play, this card is considered a [Symbiote] environment"
* (Festering Mass, `sm` 27124; docs/phase7-wave5.md §3.9): `constant(countsAs({ self: true }, ["environment"], {
* traits: [SYMBIOTE], while: not(exists(query("environment", { trait: SYMBIOTE, self: false }))) }))`. Read by query
* category and trait matching only; `while` sees printed characteristics only.
*/
var countsAs = (target, categories, opts = {}) => rule({
	kind: "countsAs",
	target,
	categories,
	...opts.traits ? { traits: opts.traits } : {},
	...opts.while ? { while: opts.while } : {}
});
/**
* "As an additional cost to thwart this scheme, you must spend a [energy] resource" (Giant Monster Attack) is
* `constant(additionalThwartCost({ self: true }, { resources: { energy: 1 } }))`; "…, take 2 indirect damage" (Cat in a
* Tree) is `{ indirectDamage: 2 }` (docs/phase7-wave5.md §3.21). Asked of the thwarting player before each thwart of
* the scheme; a declined payment cancels the thwart.
*/
var additionalThwartCost = (scheme, cost) => rule({
	kind: "additionalThwartCost",
	scheme,
	...cost.resources ? { resources: cost.resources } : {},
	...cost.indirectDamage ? { indirectDamage: cost.indirectDamage } : {}
});
/**
* "As an additional cost to change to hero form during your turn, you must spend 2 resources of the same type"
* (Grounded 47023; docs/phase7-wave8.md §3.63) →
* `constant(formChangeCost(you, spendSameType(2), { to: "hero", during: "ownTurn" }))`. `to` absent: a change either
* way ("As an additional cost to change forms, …"); `during` absent: at any time. On an obligation "you" is the player
* whose play area holds it.
*
* The turn's own change-form option carries the payment and is refused unpaid. A change by an ability of a player card
* the player resolves asks for it and does not happen unpaid. A change an encounter card makes costs nothing (§4.2
* Q37 = A). The cost is the player's alone: no other player's hand and no resource generated "for" a kind of card.
*/
var formChangeCost = (player, cost, opts = {}) => rule({
	kind: "formChangeCost",
	player,
	cost,
	...opts.to ? { to: opts.to } : {},
	...opts.during ? { during: opts.during } : {},
	...opts.while ? { while: opts.while } : {}
});
/**
* "Until the end of the phase, reduce the cost to play each Team-Up card by 1" (Defend Our City 61029): the rule
* `applyRuleUntil(reduceCostToPlay(TEAM_UP_CARD, 1), "endOfPhase")`. Every play of a card `appliesTo` matches, by each
* player `player` names (default every player), costs `by` less while the rule lasts: cards in hand then and cards drawn
* later alike, stacked with every other cost change and floored at 0 (engine `RuleSpec playCostModifier`; RRG 1.8
* "Cost", p. 13). `by` is a reduction: a negative one is refused by the validator. In a constant, wrap it in `rule(...)`.
*/
var reduceCostToPlay = (appliesTo, by, player = eachPlayer) => {
	const delta = amount(by);
	return {
		kind: "playCostModifier",
		player,
		appliesTo,
		delta: delta.kind === "const" ? -delta.value : {
			kind: "product",
			values: [{
				kind: "const",
				value: -1
			}, delta]
		}
	};
};
/**
* "Treat the printed resource of each card in your hand as if it were [energy]." (Haywire, `ironheart` 29038;
* docs/phase7-wave5.md §3.20): `constant(printedResourcesInHandAs(you, "energy"))` on the attachment ("you" is the
* identity it is attached to). Read by payment and by every printed-resource query and count.
*/
var printedResourcesInHandAs = (player, as) => rule({
	kind: "printedResourceAs",
	player,
	as
});
/**
* "When counting resources on cards discarded from the top of your deck, count each printed [wild] icon twice."
* (Domino, `next_evol` 40037a; docs/phase7-wave7.md §3.56): `constant(deckDiscardIconsCount(you, "wild", 2))` on the
* face that prints it. Read by the `<bind>.<type>` totals of a `moveCards` that discarded from that player's deck and
* by `totalPrintedResources` over the cards an effect or a `discardFromDeckSlot` cost discarded from it. The icons
* stay wild (MC40 p. 21: "treated as two [wild] icons"), so `totalPrintedResources(ref, ["wild"])` reads 2 for one.
*/
var deckDiscardIconsCount = (player, resource, times) => rule({
	kind: "deckDiscardIconCount",
	player,
	resource,
	times
});
/**
* "Armadillo can have any number of tough status cards." (`nova` 28029; docs/phase7-wave5.md §3.19):
* `constant(anyNumberOfToughStatusCards({ self: true }))`. Each still prevents one damage event; piercing discards all.
*/
var anyNumberOfToughStatusCards = (target) => rule({
	kind: "statusLimit",
	target,
	status: "tough",
	max: "unlimited"
});
/**
* "Colossus can have 1 additional tough status card." (`mut_gen` 32001a; docs/phase7-wave6.md §3.7):
* `constant(statusLimit("tough", 2, { self: true }))`. `max` is the total held (RRG 1.8 "Status Cards", p. 41: one is
* the base); with several rules the largest wins. Each still prevents one damage event; piercing discards all.
*/
var statusLimit = (status, max, target) => rule({
	kind: "statusLimit",
	target,
	status,
	max
});
/**
* "While White Queen is engaged with you, you are confused." (`mut_gen` 32056); "While Telepathic Restraint is attached
* to your identity, you are stunned." (32059); docs/phase7-wave6.md §3.9: `constant(youAre("confused"))` on the card.
* A continuous rule: the identity of `player` (default `you`, the rule's speaker — an engaged minion's player, an
* attachment's host's controller) is kept holding as many `status` cards as it may (steady two, stalwart none), given
* again between frames whenever one is spent (RRG 1.8 FAQ "White Queen (#56)", p. 63). Nothing is taken back when the
* rule stops applying. `target` replaces the identity query for a character other than "you".
*/
var youAre = (status, options = {}) => rule({
	kind: "keepsGivingStatus",
	target: options.target ?? {
		categories: ["identity"],
		controlledBy: options.player ?? { kind: "controller" }
	},
	status,
	...options.while ? { while: options.while } : {}
});
/**
* "Increase all damage Venom takes by 1" (Bell Tower's Ringing side, `sm` 27076b; docs/phase7-wave5.md §3.8):
* `constant(increaseDamageTaken(query("villain", { name: "Venom" }), 1))`. Once per damage event (§4 Q7), summed with
* any `reduceDamageTaken`; `fromAttack` narrows it to an attack's damage. `fromSource` narrows it to damage from a
* matching card (docs/phase7-wave6.md §3.68, §4 Q39): "Troll takes 1 additional damage from each card with a printed
* [mental] resource" is `increaseDamageTaken({ self: true }, 1, { fromSource: { printedResource: "mental" } })`.
*/
var increaseDamageTaken = (target, amount, opts = {}) => rule({
	kind: "increaseDamageTaken",
	target,
	amount,
	...opts.fromAttack ? { fromAttack: true } : {},
	...opts.fromSource ? { fromSource: opts.fromSource } : {},
	...opts.while ? { while: opts.while } : {}
});
/**
* "Goblin can only take damage from cards with a printed [physical] resource" (39043; docs/phase7-wave6.md §3.68):
* `constant(takesDamageOnlyFrom({ self: true }, { printedResource: "physical" }))`, a `cannotTakeDamage` with
* `exceptFromSource`. The source card is the one the damage came through, else its source (§4 Q39): a hero's basic
* attack comes from the identity, which has no printed resource.
*/
var takesDamageOnlyFrom = (target, source, opts = {}) => rule({
	kind: "cannotTakeDamage",
	target,
	exceptFromSource: source,
	...opts.while ? { while: opts.while } : {}
});
/**
* "Characters other than Cable cannot remove threat from Technovirus Purge." (`next_evol` 40006;
* docs/phase7-wave7.md §3.51): `constant(onlyCharacterRemovesThreat({ self: true }, query("identity", { name: "Cable"
* })))`, a `threatCannotBeRemoved` with `exceptBy`. `character` is matched against the character performing the
* removal: the thwarting character, else the one the removing card acts for (an event or an upgrade of the identity's
* is that identity, an upgrade on an ally is the ally; RRG 1.8 "You, Your", p. 49). Only characters are barred (§4.1
* Q29): a support's unlabeled ability or an encounter card's effect still removes threat. A scheme a character is
* barred from is not a legal target of its basic thwart or of a thwart or removal it would make.
*/
var onlyCharacterRemovesThreat = (target, character, opts = {}) => rule({
	kind: "threatCannotBeRemoved",
	target,
	exceptBy: character,
	...opts.while ? { while: opts.while } : {}
});
/**
* "Threat cannot be removed from attached scheme except by Hercules's thwarts." (Embody Pathos, `hercules` 59003;
* docs/phase7-wave10-hero-packs.md H3.6): `constant(onlyThwartsRemoveThreat(query("sideScheme", { hostOfSelf: true }),
* query("identity", { name: "Hercules" })))`, a `threatCannotBeRemoved` with `exceptThwartBy`. Narrower than
* `onlyCharacterRemovesThreat`: every removal is stopped (RRG 1.8 "'Cannot'", p. 11), an encounter card's and a
* support's included, except a thwart made by a character matching `thwarter`: its basic thwart, and a
* "(thwart)"-labeled ability or event of its player, which is a thwart by that player's identity (RRG 1.8 "Labeled
* Ability", p. 26). An unlabeled removal on that character's own cards, an ally's thwart and another player's thwart
* remove nothing, and the scheme is not a legal target of a basic thwart or thwart ability the rule stops.
*/
var onlyThwartsRemoveThreat = (target, thwarter, opts = {}) => rule({
	kind: "threatCannotBeRemoved",
	target,
	exceptThwartBy: thwarter,
	...opts.while ? { while: opts.while } : {}
});
/**
* "Threat cannot be removed from this scheme except by Daredevil or Matt Murdock." (Focus the Senses, `fne` 60012;
* docs/phase7-wave11.md §3.5): `constant(onlySourceRemovesThreat({ self: true }, { extensionOf: <that player> }))`, a
* `threatCannotBeRemoved` with `exceptFromSource`. Every removal is stopped (RRG 1.8 "'Cannot'", p. 11), an encounter
* card's, a support's and an ally's included, except one whose removing card matches `source` (for a thwart, the
* thwarting character alone): with `extensionOf`, the identity in either form, the events its player plays and its
* upgrades not on another friendly character (RRG 1.8 "You, Your", p. 49), and a "(thwart)"-labeled ability its player
* uses, a support's or ally's included (RRG 1.8 "Labeled Ability", p. 26). For Focus the Senses, Daredevil's own hero
* card, `{ extensionOf: { kind: "controller" } }` names Daredevil's identity: its controller is his player. The scheme
* is not a legal target of a basic thwart or thwart ability the rule stops.
*/
var onlySourceRemovesThreat = (target, source, opts = {}) => rule({
	kind: "threatCannotBeRemoved",
	target,
	exceptFromSource: source,
	...opts.while ? { while: opts.while } : {}
});
/**
* "The villain cannot take damage unless the attacker or attack has the [AERIAL] trait, or the attack has ranged."
* (Out of Reach, `next_evol` 40153; docs/phase7-wave7.md §3.30): `constant(takesDamageOnlyFromAttacks(query("villain"),
* { attacker: { trait: AERIAL }, attackCard: { trait: AERIAL }, attackKeyword: "ranged" }))`, a `cannotTakeDamage`
* that an attack's damage gets past when any exception given holds. `attacker` is the attacking character;
* `attackCard` is the card whose ability makes the attack (an attack event, an upgrade's attack ability), which is
* what "the attack has the trait" means; a basic attack has none. Damage that is not from an attack is blocked
* (§4.1 Q17).
*/
var takesDamageOnlyFromAttacks = (target, except) => rule({
	kind: "cannotTakeDamage",
	target,
	...except.attacker ? { exceptAttacker: except.attacker } : {},
	...except.attackCard ? { exceptAttackCard: except.attackCard } : {},
	...except.attackKeyword ? { exceptAttackKeyword: except.attackKeyword } : {},
	...except.while ? { while: except.while } : {}
});
/**
* "Reduce the amount of damage Thumbelina takes from each attack by 1 unless the attacker has the [TINY] trait."
* (`next_evol` 40182; docs/phase7-wave7.md §3.30): `constant(reducesAttackDamageTaken({ self: true }, 1, {
* exceptAttacker: { trait: TINY } }))`, a `reduceDamageTaken` with `fromAttack`. Without `exceptAttacker` it is Wide
* Stance's shape (docs/phase7-wave3.md §3.15). Excess damage is measured on the reduced amount (RRG 1.8 "Overkill",
* p. 31). "… unless the attacker or attack has the [AERIAL] trait, or the attack has ranged" (Aerial Dogfight, `aos`
* 50159; docs/phase7-wave9.md §3.25) adds `exceptAttackCard: { trait: AERIAL }, exceptAttackKeyword: "ranged"`, read
* as `takesDamageOnlyFromAttacks` reads its `attackCard` and `attackKeyword`. `amount` may be a value read live each
* time damage is taken: "Reduce the amount of damage Echo takes from each enemy attack by your hero's DEF." (`jj`
* 61038) is `reducesAttackDamageTaken({ self: true }, statOf(yourIdentity, "def"))`.
*/
var reducesAttackDamageTaken = (target, amount, opts = {}) => rule({
	kind: "reduceDamageTaken",
	target,
	amount,
	fromAttack: true,
	...opts.exceptAttacker ? { exceptAttacker: opts.exceptAttacker } : {},
	...opts.exceptAttackCard ? { exceptAttackCard: opts.exceptAttackCard } : {},
	...opts.exceptAttackKeyword ? { exceptAttackKeyword: opts.exceptAttackKeyword } : {},
	...opts.onlyAttacker ? { onlyAttacker: opts.onlyAttacker } : {},
	...opts.onlyUndefended ? { onlyUndefended: true } : {},
	...opts.while ? { while: opts.while } : {}
});
/** "Villain and villainous attacks": the attacker is a villain or has the villainous keyword (printed or granted). */
var VILLAIN_OR_VILLAINOUS = { anyOf: [{ categories: ["villain"] }, { withKeyword: "villainous" }] };
/**
* **Agile X**, a custom-content keyword with no RRG entry, defined by its reminder text: "reduce damage taken from
* undefended villain and villainous attacks by X" (Night Thrasher's Battle Board, DesignHacker; the author confirmed it
* reaches undefended attacks only). Not a printed keyword (`KeywordInstance` is the official list): a constant
* `reduceDamageTaken` with `onlyUndefended` and `onlyAttacker: VILLAIN_OR_VILLAINOUS`, so it stacks with every other
* reduction, is read before tough (RRG 1.8 FAQ p. 58) and is skipped by "cannot be reduced" damage like any constant.
* "Night Thrasher gains agile 1" on an upgrade: `constant(agile(1, { categories: ["hero"], controller: "you" }))`.
*/
var agile = (x, target, opts = {}) => reducesAttackDamageTaken(target, x, {
	onlyAttacker: VILLAIN_OR_VILLAINOUS,
	onlyUndefended: true,
	...opts
});
/**
* "Double the amount of damage this minion takes from cards with a printed [energy] resource" (Dragon, 39042):
* `constant(doubleDamageTaken({ self: true }, { fromSource: { printedResource: "energy" } }))`; "Attacks with piercing
* deal double damage to Vampire" (39051): `doubleDamageTaken({ self: true }, { attackKeyword: "piercing" })`
* (docs/phase7-wave6.md §3.68). Doubled after every increase and reduction, before any cap (RRG 1.8 "Modifiers", p. 29).
*/
var doubleDamageTaken = (target, opts = {}) => rule({
	kind: "doubleDamageTaken",
	target,
	...opts.fromSource ? { fromSource: opts.fromSource } : {},
	...opts.attackKeyword ? { attackKeyword: opts.attackKeyword } : {},
	...opts.while ? { while: opts.while } : {}
});
/**
* "Nebula cannot take more than 5 damage from a single attack." (Cutthroat Ambition, docs/phase7-wave3.md §3.15):
* `constant(maxDamageTaken({ hostOfSelf: true }, 5))`. "Nimrod cannot take more than 3 damage each
* phase." (`mut_gen` 32166, docs/phase7-wave6.md §3.4): `constant(maxDamageTaken({ self: true }, 3, { per: "phase" }))`,
* which counts every damage event the character takes this phase and holds back the rest (neither taken nor
* prevented, §4.1 Q9).
*/
var maxDamageTaken = (target, cap, opts = {}) => rule({
	kind: "maxDamageTakenPerAttack",
	target,
	amount: cap,
	...opts.per === "phase" ? { per: "phase" } : {},
	...opts.while ? { while: opts.while } : {}
});
/**
* "Your identity cannot take damage less than its DEF from each attack." (Slothful Endurance, community pack
* `mephisto-nep` 10): `constant(minDamageTaken(YOUR_IDENTITY, statOf(theAffectedRef, "def")))`, where
* `theAffectedRef` (`{ kind: "slot", slot: "affected" }`) is the character taking the damage. A floor on one attack's
* damage event of more than 0, applied after every modifier and before any "cannot take more than" cap (engine
* `RuleSpec minDamageTakenPerAttack`).
*/
var minDamageTaken = (target, floor, opts = {}) => rule({
	kind: "minDamageTakenPerAttack",
	target,
	amount: floor,
	...opts.while ? { while: opts.while } : {}
});
/**
* "Double the THW value of your identity." (Prideful Ambitions, community pack `mephisto-nep` 08):
* `constant(multiplyStat("thw", 2, YOUR_IDENTITY))`; "halve" is a factor of 0.5. RRG 1.8 "Modifiers" (p. 29): applied
* after the base and every additive modifier, then rounded up (engine `RuleSpec multiplyStat`).
*/
var multiplyStat = (stat, factor, target, opts = {}) => rule({
	kind: "multiplyStat",
	stat,
	factor,
	target,
	...opts.while ? { while: opts.while } : {}
});
/** "Double the [stat] value of X": `multiplyStat(stat, 2, target)`. */
var doubleStat = (stat, target, opts = {}) => multiplyStat(stat, 2, target, opts);
/**
* "Each resource you generate is considered a wild ([wild]) resource instead of its current resource." (Unquenchable
* Envy, community pack `mephisto-nep` 11): `constant(resourcesGeneratedAsWild(you))`. Every resource the player
* generates, after every multiplier, counts as that many wild resources (engine `RuleSpec resourcesGeneratedAsWild`).
*/
var resourcesGeneratedAsWild = (player, opts = {}) => rule({
	kind: "resourcesGeneratedAsWild",
	player,
	...opts.while ? { while: opts.while } : {}
});
/**
* "When a card is set aside from a player's deck, put it facedown into Damnation instead." (Gateway to Corruption,
* community pack `mephisto-nep` 03a): `constant(setAsideDestination("Damnation", { facedown: true }))`. A card set aside
* (`moveCards(…, "setAside")`) from any player's deck goes to that scenario area instead; `from` widens it to their hand
* or discard pile (engine `RuleSpec setAsideDestination`).
*/
var setAsideDestination = (area, opts = {}) => rule({
	kind: "setAsideDestination",
	area,
	...opts.facedown ? { facedown: true } : {},
	...opts.from ? { from: opts.from } : {},
	...opts.while ? { while: opts.while } : {}
});
/**
* "Magneto cannot have more than 6[per_hero] sustained damage." (Boarding Party, Sabotage Master Mold, Orbital Decay;
* docs/phase7-wave6.md §3.3): `constant(maxSustainedDamage(query("villain", { name: "Magneto" }), perHero(6)))`. The
* damage taken (or placed) is lowered to what keeps sustained damage at the cap; the rest is neither taken nor prevented
* (§4.1 Q9). With several, the lowest wins; it ends when the card with the rule leaves play.
*/
var maxSustainedDamage = (target, cap, opts = {}) => rule({
	kind: "maxSustainedDamage",
	target,
	amount: amount(cap),
	...opts.while ? { while: opts.while } : {}
});
/**
* "You cannot resolve triggered abilities in your hero's printed text box." (Induced Panic, `sm` 27153;
* docs/phase7-wave5.md §4.1 Q70): `constant(cannotResolveTriggeredAbilities(query("identity", { hostOfSelf: true }),
* { identityFace: "hero" }))`. Every bold-timing ability on a matching card (actions and resources included) is neither
* offered nor resolved; `timings` narrows it to those timing words.
*
* "Other players cannot resolve player card abilities during your turn." (The Merc with the Mouth, `deadpool` 44032):
* `cannotResolveTriggeredAbilities({}, { player: otherPlayers(), playerCards: true, while: duringTurnOf() })`. `player`
* scopes it to abilities those players would resolve, whoever controls the card; `playerCards` to player cards (RRG
* 1.8 "Player Card", p. 33). An event is played, not triggered from play: pair it with `cannotPlay` over events.
*/
var cannotResolveTriggeredAbilities = (on, opts = {}) => rule({
	kind: "cannotResolveTriggeredAbilities",
	on,
	...opts.identityFace ? { identityFace: opts.identityFace } : {},
	...opts.timings ? { timings: opts.timings } : {},
	...opts.player ? { player: opts.player } : {},
	...opts.playerCards ? { playerCards: true } : {},
	...opts.while ? { while: opts.while } : {}
});
/**
* "Heroes and allies cannot be readied by player card effects" (Unnatural Storm, `mts` 21159;
* docs/phase7-wave4.md §3.19): the end-of-phase ready and encounter card effects still ready them.
*/
var cannotBeReadiedByPlayerCards = (target) => rule({
	kind: "cannotReady",
	target,
	bySource: "playerCard"
});
/**
* "Robert Kelly cannot be healed by player card effects" (Find the Senator / Protect the Senator, `mut_gen` 32065a/b;
* docs/phase7-wave6.md §3.12): `constant(cannotBeHealed(query("ally", { name: "Robert Kelly" }), { bySource:
* "playerCard" }))`. A matching heal heals nothing (logged `healBlocked`); an encounter card's heal (Medical Emergency)
* still heals. Without `bySource`, "cannot be healed": nothing heals it.
*/
var cannotBeHealed = (target, opts = {}) => rule({
	kind: "cannotBeHealed",
	target,
	...opts.bySource ? { bySource: opts.bySource } : {},
	...opts.while ? { while: opts.while } : {}
});
/**
* "Prevent all damage to Ebony Maw" (Abjuration, `mts` 21082; docs/phase7-wave4.md §3.20): the damage is dealt and this
* card prevents it, so `on.thisPreventsDamage` hears it. `constant(preventAllDamageTo(query("villain", { name: "Ebony
* Maw" })))`, or `{ hostOfSelf: true }` for "attached villain".
*/
var preventAllDamageTo = (target, opts = {}) => rule({
	kind: "preventAllDamage",
	target,
	...opts.while ? { while: opts.while } : {}
});
var consequentialScope = (opts) => ({
	consequential: {
		from: opts.from ?? "any",
		...opts.if ? { if: opts.if } : {}
	},
	...opts.while ? { while: opts.while } : {}
});
/**
* "[Ally] takes -1 consequential damage …" / "takes +1 consequential damage …" (docs/phase7-wave6.md §3.31): a
* `reduceDamageTaken` (negative `delta`) or `increaseDamageTaken` (positive) that reaches only an ally's consequential
* damage (RRG 1.8 "Consequential Damage", p. 13), read as that damage is applied. A `RuleSpec`, so it serves a constant
* (`constant(rule(takesConsequentialDamage(...)))`) and a lasting `applyRuleUntil` alike. "Cannonball takes -1
* consequential damage after he attacks and defeats a minion" (`mut_gen` 32091) is `takesConsequentialDamage({ self:
* true }, -1, { from: "attack", if: … })`.
*/
var takesConsequentialDamage = (target, delta, opts = {}) => delta < 0 ? {
	kind: "reduceDamageTaken",
	target,
	amount: -delta,
	...consequentialScope(opts)
} : {
	kind: "increaseDamageTaken",
	target,
	amount: delta,
	...consequentialScope(opts)
};
/**
* "Prevent all consequential damage each ally would take from attacking" (Group Assault, `mut_gen` 32183; "from
* thwarting", Rescue Operation 32193; docs/phase7-wave6.md §3.31): a `preventAllDamage` scoped to an ally's
* consequential damage. Dealt and prevented (RRG 1.8 "Prevent", p. 35), so none of it is taken. A `RuleSpec`, for a
* constant or `applyRuleUntil(preventConsequentialDamage(...), "endOfPhase")`.
*/
var preventConsequentialDamage = (target, opts = {}) => ({
	kind: "preventAllDamage",
	target,
	...consequentialScope(opts)
});
/**
* Focused Defense (Tower Defense, `mts` 21101): "The villain who matches the attached scheme is the active villain." Its
* host is also the scheme minions scheme onto and player constants mean by "the main scheme" (MC21 p. 10; errata RRG 1.8
* p. 67). `constant(focusedMainScheme())`. docs/phase7-wave4.md §3.2.
*/
/**
* "While Pip the Troll is in your hand, he gains '…'" / "While this card is in your hand, it gains: '…'" (Pip the Troll,
* System Shock, `mts` 21032, 21185): the ability works only while its card is in its owner's hand
* (`AbilityDefinition.activeIn`, docs/phase7-wave4.md §3.13). `inHand(interrupt(…))`.
*/
var inHand = (definition) => ({
	...definition,
	activeIn: "hand"
});
/**
* The ability "refers to the mission area" as a whole (MC45 p. 5; docs/phase7-wave8.md §3.33, §4.1 Q19 = B;
* `AbilityDefinition.reaches`): every query, "attached …" and target ref of it may match cards in that closed in-play
* scenario area as well as outside it. `reaching("mission", constant(gets("atk", 1, ATTACHED_ALLY)))` is Desperate
* Measures' kind of text, written for an ally at the mission. For an ability that names the area in words ("an ally
* at the mission") use `inScenarioPlayArea` on that query instead, so the rest of it stays closed.
*/
var reaching = (scenarioPlayArea, definition) => ({
	...definition,
	reaches: { scenarioPlayArea }
});
/**
* "While Technovirus Purge is in the victory display, Nathan Summers and Cable gain the PSIONIC trait and Cable gets +1
* THW, +1 ATK, and +1 DEF." (`next_evol` 40006): the constant applies while its card is in the victory display and at no
* other time, with "you" the card's owner (`AbilityDefinition.activeIn`, docs/phase7-wave7.md §3.50; RRG 1.8 "Victory
* Display", p. 46, and "In Play and Out of Play", p. 23). `inVictoryDisplay(constant(gains(…), gets(…)))`. Constants
* only: `validateDefinition` rejects any other kind of ability, and the parts of a constant the engine does not read
* from the victory display.
*/
var inVictoryDisplay = (definition) => ({
	...definition,
	activeIn: "victoryDisplay"
});
/**
* "Response: After this card is discarded from the top of your deck, add it to your hand." (Digging Deep, `next_evol`
* 40060): the response is read from the card where its discard from the deck left it, and nowhere else
* (`AbilityDefinition.activeIn`, docs/phase7-wave7.md §3.55; RRG 1.8 "In Play and Out of Play", p. 23).
* `inDiscard(response(on.thisDiscardedFromYourDeck(), …))`. `validateDefinition` rejects anything but a response to
* the card's own discard, and a cost.
*/
var inDiscard = (definition) => ({
	...definition,
	activeIn: "discard"
});
/**
* On a response to cards discarded from a deck: the cards it takes away are still counted by the ability that
* discarded them (`AbilityDefinition.discardsStayCounted`; docs/phase7-wave10-box-heroes.md B3.3, question 14 = A,
* provisional). Skrull Business (`cw` 56056) places the discarded cards facedown under itself, and Super Skrull's
* "if that card's printed resource has …" and You're Coming With Me!'s "for each different resource icon on the
* discarded cards" still read them. Without it the card is dropped from that ability's set (wave 7 §4.1 Q32: a card
* its own response, or another card's, took away). `validateDefinition` rejects it on anything but a response to a
* discard from a deck.
*/
var stillCountedByDiscarder = (definition) => ({
	...definition,
	discardsStayCounted: true
});
/**
* "Forced Response: After a player card effect discards this card from under an identity, that identity takes 2
* damage." (Hunting the Spider-Bride, `silk` 52031): the response is the card's own answer to its discard from under
* another card, read from the card where that discard left it, and nowhere else (`AbilityDefinition.activeIn`,
* docs/phase7-wave9.md §3.40 (b); RRG 1.8 "Tuck", p. 45, and "In Play and Out of Play", p. 23).
* `whileTucked(forcedResponse(on.thisDiscardedFromUnder({ … }), …))`. "You" is the player the host spoke to (the
* identity's controller, `eventPlayer`). `validateDefinition` rejects anything but a response to the card's own
* discard from under a card, and a cost.
*/
var whileTucked = (definition) => ({
	...definition,
	activeIn: "tucked"
});
/**
* "… This effect cannot be canceled." (the Cosmic Entities, `mts` 21042/21048/21054/21060; Longshot, `mojo` 39071):
* `uncancellable(whenRevealed(…))`. "This card cannot be canceled" read from the card itself or from play is the
* constant `cannotBeCanceled(query)`. docs/phase7-wave4.md §3.14.
*/
var uncancellable = (definition) => ({
	...definition,
	uncancellable: true
});
/** "Treacheries cannot be canceled." (Dark Scepter, `tt` 55036); "this card … cannot be canceled" (`sm` 27108). */
var cannotBeCanceled = (cards, when) => ({ rules: [{
	kind: "cannotBeCanceled",
	cards,
	...when ? { while: when } : {}
}] });
/**
* "Treat attached ally as an [Undead] minion with a blank text box. Attached minion's SCH is equal to its printed THW
* and it does not take consequential damage." (Fallen Warrior, Beguiled, `mts` 21153, 21178; the same family in
* `deadpool`, `jubilee`, `storm`): `constant(treatAttachedAllyAsMinion([UNDEAD]))`. "(except for traits)" (Manipulated
* Mind, `sm` 27171; Malice, `next_evol` 40199): `{ keepPrintedTraits: true }`. docs/phase7-wave4.md §3.9.
*
* "Attached minion's SCH is equal to its THW" with no "printed" (Malice): `{ schFromThw: "current" }`, the ally's THW
* with the modifiers still applying to it (docs/phase7-wave7.md §3.44, §4.1 Q27). The card carrying the constant may be
* the minion itself, attached by its own When Defeated (`attach(SELF, …)`).
*/
var treatAttachedAllyAsMinion = (traits, opts = {}) => ({ rules: [{
	kind: "treatHostAsMinion",
	traits,
	schFromThw: schFromThwOf(opts.schFromThw),
	...opts.keepPrintedTraits ? { keepPrintedTraits: true } : {}
}] });
var schFromThwOf = (how) => how === "current" || how === "base" ? how : true;
/**
* "Treat each ally with threat on it as a [Deceived] minion with a blank text box. Its SCH is equal to its base THW and
* it does not take consequential damage." (Baron Zemo, `fne` 60145) →
* `constant(treatAsMinion(query("ally", { hasThreat: true }), [DECEIVED], { schFromThw: "base" }))`. Every ally card in
* play the query matches (read with this card as "self") is a minion while it matches and this card's constant is
* active; an ally again, under the player who controlled it and keeping its threat, once either stops (MC60 p. 26 FAQ).
* `schFromThw` defaults to `"printed"`, as `treatAttachedAllyAsMinion`'s does. docs/phase7-wave11-scenarios.md §S3.9.
*/
var treatAsMinion = (cards, traits, opts = {}) => ({ rules: [{
	kind: "treatAsMinion",
	cards,
	traits,
	schFromThw: schFromThwOf(opts.schFromThw),
	...opts.keepPrintedTraits ? { keepPrintedTraits: true } : {},
	...opts.while ? { while: opts.while } : {}
}] });
/**
* "Treat attached hero as an Elite minion with SCH equal to its printed THW. Replace its printed text box with:
* 'Villainous. When Defeated: Remove this hero and Reluctant Foe from the game.'" (Reluctant Foe, `aos` 50171;
* docs/phase7-wave9.md §3.30; MC50 p. 22) →
* `constant(treatAttachedHeroAsMinion([ELITE]), gainsKeyword({ name: "villainous" }, { hostOfSelf: true }),
* gainsAbility(WHEN_DEFEATED_ID, { to: { hostOfSelf: true } }))`. The hero is an identity card no player is using
* (`putIntoPlayAsHost`): a minion with its hero side's ATK, SCH equal to that side's THW, its printed hit points and
* no DEF, its printed traits beside `traits` (§4.1 Q41 = A) and none of its printed keywords or abilities. The two
* quoted lines are what the attachment gives its host: the keyword, and a When Defeated that is a registry-only
* ability in which `self` is the hero. When the attachment leaves play first, the hero is removed from the game with
* it (§4.1 Q39 = A), not defeated. So that When Defeated removes the attachment first, then the hero
* (`moveCards(cards(each(query("attachment", { name, host: self }))), "removedFromGame")`, then `cards(self)`): the
* other way round the attachment is discarded with its host before the effect can name it.
*/
var treatAttachedHeroAsMinion = (traits) => ({ rules: [{
	kind: "treatHostAsMinion",
	traits,
	schFromThw: true,
	keepPrintedTraits: true
}] });
/**
* "Treat attached villain as an Elite minion with 6 printed hit points." (Whisper in the Dark, Shadowland 65040) →
* `treatAttachedVillainAsMinion([ELITE], { printedHp: 6 })`. The host is a villain card that is not one of the game's
* villains, put into play by `putIntoPlayAsHost`: a minion (never "the villain"), with the ATK and SCH of the stage it
* shows, its printed traits beside `traits`, and its own text box, keywords and abilities kept (the card blanks
* nothing; RRG 1.8 "Card Types", p. 12: a card whose type changes "functions as would any card of the new card type").
* `printedHp`: the hit points the attachment prints for it, unscaled (absent: the stage's). What it "gains" is
* `gainsKeyword` / `gainsAbility` with `to: { hostOfSelf: true }` beside this. When the attachment leaves without the
* minion leaving play, the card stays in play as one of the game's villains (`promoteLooseVillain`).
*/
var treatAttachedVillainAsMinion = (traits, opts = {}) => ({ rules: [{
	kind: "treatHostAsMinion",
	traits,
	keepPrintedTraits: true,
	keepsText: true,
	...opts.printedHp !== void 0 ? { printedHp: opts.printedHp } : {}
}] });
/**
* "Nebula ignores the guard keyword, the patrol keyword, and the crisis icon" (Evasive Maneuvering, `nebu` 22005; Wasp,
* `ironheart` 29034; Shadowcat, `mut_gen` 32002/32030a; Psionic Training, `psylocke` 41010, guard and patrol only):
* `constant(ignores(YOUR_IDENTITY, ["guard", "patrol", "crisis"], isHero()))`. docs/phase7-wave4.md §3.24.
*/
var ignores = (target, what, when) => ({ rules: [{
	kind: "characterIgnores",
	target,
	ignores: what,
	...when ? { while: when } : {}
}] });
/**
* "Attached villain … ignores the retaliate keyword while attacking a non-[AERIAL] character." (Aerial Bombardment,
* `next_evol` 40152; docs/phase7-wave7.md §3.30): `constant(ignoresRetaliate(query("villain", { hostOfSelf: true }),
* { against: { withoutTrait: AERIAL } }))`. The character's attacks are not answered by retaliate; `against` limits it to
* attacks on a matching character (absent: every attack). RRG 1.8 "Ignore" (p. 23).
*/
var ignoresRetaliate = (target, opts = {}) => ({ rules: [{
	kind: "characterIgnores",
	target,
	ignores: ["retaliate"],
	...opts.against ? { against: opts.against } : {},
	...opts.while ? { while: opts.while } : {}
}] });
/**
* "Your hero's basic thwarts ignore the crisis icon (and the patrol keyword)" (Retinal Display, `sm` 27186a/b;
* docs/phase7-wave5.md §3.22): `ignores` for basic thwarts only.
*/
var basicThwartsIgnore = (target, what, when) => ({ rules: [{
	kind: "characterIgnores",
	target,
	ignores: what,
	basicOnly: true,
	...when ? { while: when } : {}
}] });
/**
* "Your hero's basic thwart power (THW) can only remove threat from the scheme with the most threat." (Retinal
* Display; docs/phase7-wave5.md §3.22): `constant(basicThwartOnlyAgainst(query("hero", { controller: "you" }),
* superlative("highest", each(query("scheme")), threatOn(chosen("candidate")))))`.
*/
var basicThwartOnlyAgainst = (character, among) => ({ rules: [{
	kind: "basicThwartTargets",
	character,
	among
}] });
/**
* "Take control of attached minion and treat it as a [Controlled] ally with a blank text box. Its THW is equal to its
* printed SCH and it takes 1 consequential damage after it thwarts or attacks." (Mind Control, `phoenix` 34009;
* Redemption, `bp` 51036): `constant(treatAttachedMinionAsAlly([CONTROLLED], 1))`. docs/phase7-wave4.md §3.29.
*/
var treatAttachedMinionAsAlly = (traits, consequential) => ({ rules: [{
	kind: "treatHostAsAlly",
	traits,
	thwFromSch: true,
	consequential
}] });
/**
* "While there is 4 threat here, treat Black Cat as an ally that takes 2 consequential damage after she attacks or
* thwarts." (Black Cat, `fne` 60169): `constant(treatSelfAsAlly(threatAtLeast(self, 4), 2))`. The minion is an ally,
* text box and printed traits kept, of the player a `takeControl` effect named, while `when` holds; a minion again,
* engaged with that player and keeping its threat, once it stops holding. `opts.traits` are added to its printed
* traits; `opts.thwFromSch` gives it its printed SCH as THW (otherwise 0). docs/phase7-wave11-scenarios.md §S3.8.
*/
var treatSelfAsAlly = (when, consequential, opts = {}) => ({ rules: [{
	kind: "treatSelfAsAlly",
	while: when,
	consequential,
	...opts.traits ? { traits: opts.traits } : {},
	...opts.thwFromSch ? { thwFromSch: true } : {}
}] });
/**
* "Players cannot discard attachments that are attached to friendly characters." (Powerful Enchantments, `valk`
* 25030): `constant(playersCannotDiscard(query))`. A player's ability does not discard a matching card; its host's
* defeat and encounter effects still do. docs/phase7-wave4.md §3.44.
*/
var playersCannotDiscard = (target) => ({ rules: [{
	kind: "playersCannotDiscard",
	target
}] });
/** "You cannot choose to discard this card from your hand." (System Shock): `inHand(constant(cannotChooseToDiscard))`. */
var cannotChooseToDiscard = { rules: [{ kind: "cannotChooseToDiscard" }] };
/**
* "[A title] cannot enter play during this game." (MC45 p. 20; docs/phase7-wave8.md §3.43) →
* `cannotEnterPlay(query("ally", { name: "…" }))`: a scenario rule (`GameSetupConfig.scenarioRuleSpecs`, or a campaign
* node's `scenarioRuleSpecs`), matched by title so every printing is covered. The card cannot be played or put into
* play; it may still be drawn, discarded and spent as a resource.
*
* `player`: "You cannot have more than 1 Shapeshift upgrade in play." (Teddy Altman, `cw` 56029b;
* docs/phase7-wave10-box-heroes.md B3.4) → on the alter-ego face, `constant(rule(cannotEnterPlay(query("upgrade", {
* trait: SHAPESHIFT }), { while: exists(query("upgrade", { trait: SHAPESHIFT, controller: "you" })), player: you
* })))`. With `player` the rule stops a matching card from being played or put into play under that player's control
* only; with one such upgrade in play a second cannot be played, and nothing is discarded (ruling January 11, 2026 -
* Ruling 1). On a face it works only while that face is up. The refused play's message names the card the rule is on.
*/
var cannotEnterPlay = (cards, opts = {}) => ({
	kind: "cannotEnterPlay",
	cards,
	...opts.while ? { while: opts.while } : {},
	...opts.player ? { player: opts.player } : {}
});
var focusedMainScheme = () => rule({
	kind: "focusedMainScheme",
	scheme: { kind: "host" }
});
/**
* Venom Goblin's glider counter as a scenario rule (MC27 p. 17; docs/phase7-wave5.md §3.3): the main scheme with the
* counter is the one encounter cards, enemy threat, acceleration tokens, patrol and crisis mean. Put it in the
* scenario's rule specs (`GameSetupConfig.scenarioRuleSpecs`, wave 4 §3.40), not on a card.
*/
var mainSchemeMarkedBy = (counterType) => ({
	kind: "focusedMainScheme",
	scheme: {
		kind: "each",
		query: {
			categories: ["mainScheme"],
			hasCounter: counterType
		}
	},
	encounterCards: "focused"
});
/**
* "The first [X] the engaged player reveals each villain phase gains surge." (Mister Knife, `stld` 17026); "The
* first [Technique] attachment revealed each round gains surge." (Nebula I–III, `gmw`; docs/phase7-wave3.md §3.8).
* `revealer` narrows *who* has to reveal it ("the engaged player" is `engagedPlayerOf(self)`); absent matches
* anyone's reveal.
*/
var firstRevealGainsSurge = (cards, each, opts = {}) => ({ rules: [{
	kind: "firstRevealGainsSurge",
	cards,
	each,
	...opts.revealer ? { revealer: opts.revealer } : {},
	...opts.while ? { while: opts.while } : {}
}] });
/** "X does not count against your ally limit." (Stinger, `ant`; RRG 1.8 "Ally Limit", p. 7). */
var excludedFromAllyLimit = (target, opts = {}) => ({ rules: [{
	kind: "excludedFromAllyLimit",
	target,
	...opts.while ? { while: opts.while } : {}
}] });
/**
* "[star] X's base THW and base ATK are equal to the THW and ATK of your hero." (docs/phase7-wave7.md §3.25 item 3):
* two `setBase` modifiers on this card reading its controller's hero as it stands now, modifiers on the hero included
* (ruling January 17, 2026 - Ruling 1: the star is defined to "match your hero's basic powers"). Modifiers on the card
* itself apply on top (RRG 1.8 "Modifiers", p. 29). While the controller is in alter-ego form no hero is in play: the
* star is undefined and reads 0 (docs/phase7-wave7.md §4.1 Q14 = B). Follows a change of controller.
*/
var baseStatsFromYourHero = (...stats) => ({ modifiers: (stats.length > 0 ? stats : ["thw", "atk"]).map((stat) => ({
	stat,
	amount: {
		kind: "stat",
		of: {
			kind: "identityOf",
			player: { kind: "controller" }
		},
		stat
	},
	target: { self: true },
	while: isHero(),
	setBase: true
})) });
/**
* "If X leaves play, the players lose the game." (docs/phase7-wave4.md §3.8, docs/phase7-wave7.md §3.25 item 4): the
* loss comes with the move itself, by any route out of play, after any "when X leaves play" interrupt (which can
* replace the leaving and so prevent the loss). A change of controller is not leaving play. The outcome is
* `cardAbility` with this card as `sourceInstanceId`, and the card that left as `causeInstanceId` when it is another.
*/
var leavingPlayLoses = (target, opts = {}) => ({ rules: [{
	kind: "leavingPlayLoses",
	target,
	...opts.while ? { while: opts.while } : {}
}] });
/**
* "X does not count toward the player side scheme limit." (docs/phase7-wave7.md §3.2; RRG 1.8 "Player Side Scheme
* Limit", p. 34): the sibling of `excludedFromAllyLimit`.
*/
var excludedFromPlayerSideSchemeLimit = (target, opts = {}) => ({ rules: [{
	kind: "excludedFromPlayerSideSchemeLimit",
	target,
	...opts.while ? { while: opts.while } : {}
}] });
/**
* "Your allies, upgrades, and supports enter play exhausted." (Mind Trap, `next_evol` 40171; docs/phase7-wave7.md
* §3.36): `constant(entersPlayExhausted(query(["ally", "upgrade", "support"], { controlledBy: you })))`. Each matching
* card is placed exhausted as it enters play by any route (played, put into play by an effect), in place of the ready
* state of RRG 1.8 "Ready" (p. 36). It is not exhausted by an effect, so nothing responds to it, and the ready step
* readies it as normal. "You" on an attachment no player controls is the player whose card it is attached to (RRG 1.8
* "Attachment", p. 8). A card that changes controller or flips has not entered play (RRG 1.8 "Enters Play", p. 18).
*/
var entersPlayExhausted = (target, opts = {}) => ({ rules: [{
	kind: "entersPlayExhausted",
	target,
	...opts.while ? { while: opts.while } : {}
}] });
/**
* "Exhaust each ally you control." printed as a constant, with no "When Revealed" heading (The Merc with the Mouth,
* `deadpool` 44032; docs/phase7-wave7.md §4.1): `constant(keepsExhausted(query("ally", { controller: "you" })))`. A
* standing instruction (RRG 1.8 "Ability", p. 4): between frames every matching ready card in play is exhausted, so it
* covers the cards in play when this card enters, a card that enters play, and one that comes under your control. Pair
* it with a `cannotReady` rule when the card also says they cannot ready; alone, a card readied by the ready step is
* exhausted again at once.
*/
var keepsExhausted = (target, opts = {}) => ({ rules: [{
	kind: "keepsExhausted",
	target,
	...opts.while ? { while: opts.while } : {}
}] });
/**
* "You can control 1 additional [X] upgrade that has the restricted keyword." (Venom / Flash Thompson, `vnm`
* 20001a/b; Side Holster, 20021; docs/phase7-wave3.md §3.22). RRG 1.8 "Restricted" (p. 38) fixes the base limit at
* two; each rule raises it by `amount` for `player` (absent: the rule's own speaker, the card's controller —
* "you can control", not "any player can"). `cards` scopes the extra room to matching cards that weigh on the limit
* ("1 additional **[Weapon]** upgrade"; a "Counts as 2 restricted cards" Weapon matches, FFG ruling 152, Mar 22,
* 2024); omit it for an unscoped raise.
*/
var restrictedLimit = (amount, opts = {}) => ({ rules: [{
	kind: "restrictedLimit",
	amount,
	...opts.cards ? { cards: opts.cards } : {},
	...opts.player ? { player: opts.player } : {},
	...opts.while ? { while: opts.while } : {}
}] });
/**
* "Treat the printed text box of each [trait] player card as if it were blank" (Tech Theft 12026, `ant`;
* docs/phase7-wave2.md §8): the matching cards' abilities and printed keywords stop working while this card is in
* play. `target` is a category list, not `controller: "you"` — the rule sits on an encounter card, which has no
* controller for "you" to resolve to, and the printed text says "each", not "your".
*
* "Treat your identity's printed text box as if it were blank (except for traits)" (docs/phase7-wave7.md §3.19, §4.1
* Q12 = A): `constant(blanksTextBox(query("identity", { hostOfSelf: true })))` on an attachment, and
* `constant(blanksTextBox(query("identity", { controller: "you" })))` on an obligation, whose "you" is the player whose
* play area it is in (RRG 1.8 "Obligation", p. 30). Both faces are blank, keywords included; traits are outside the
* text box (RRG 1.8 "Traits", p. 45) and need no option here.
*/
var blanksTextBox = (target, opts = {}) => ({ rules: [{
	kind: "blankTextBox",
	target,
	...opts.while ? { while: opts.while } : {},
	...opts.exceptKeywords ? { exceptKeywords: true } : {}
}] });
/**
* "This card's printed text box cannot be treated as if it were blank." (SP//dr Suit 1B and SP//dr, `spdr` 31001b /
* 31002b; docs/phase7-wave5.md §3.31): `constant(textBoxCannotBeBlanked())`. Its own card only, unconditional; neither
* a lasting blank (Panic in the Streets, Vivian) nor a constant `blanksTextBox` rule reaches the face that prints it.
*/
var textBoxCannotBeBlanked = () => rule({ kind: "textBoxCannotBeBlanked" });
/**
* "This card cannot leave play while Wrecker is in play." → `constant(cannotLeavePlay(query("sideScheme", { name }),
* { while: exists(WRECKER) }))`: absolute (RRG 1.8 "'Cannot'", p. 11).
*
* "Card abilities cannot remove this ally from play." (Morlock, `next_evol` 40079; docs/phase7-wave7.md §3.10, §4.1
* Q7) → `constant(cannotLeavePlay({ self: true }, { by: "cardAbilities" }))`: a card ability's move or "defeat" does
* nothing to it and a cost cannot be paid with it, but damage from any source still defeats it at 0 hit points, and
* the ally limit, a host leaving play and player elimination still remove it.
*
* "Mission Team cannot be discarded" (`aoa` 45171a/b; docs/phase7-wave8.md §3.35) →
* `constant(cannotLeavePlay({ self: true }, { by: "discard" }))`: no discard moves it, it is no target for one and
* cannot pay a discard cost; removal from the game and a flip still work.
*/
var cannotLeavePlay = (target, opts = {}) => rule({
	kind: "cannotLeavePlay",
	target,
	...opts.while ? { while: opts.while } : {},
	...opts.by ? { by: opts.by } : {}
});
/**
* "You cannot flip your Psi-Katana upgrades." (Body Swapped, `psylocke` 41025; docs/phase7-wave7.md §3.64) →
* `constant(cannotFlip(query("upgrade", { name: "Psi-Katana", controlledBy: you })))`. RRG 1.8 "'Cannot'" (p. 11):
* a matching card in play is not turned to its other face by a `flipCard` effect (the rest of the effect resolves),
* is offered to no choice of a card to flip (so a "you may flip" with no other candidate is not asked), and cannot
* pay a flip cost (`flipThis`). `name` reads the face showing. A change of form is not a flip here
* (`cannotChangeForm`).
*/
var cannotFlip = (target, opts = {}) => rule({
	kind: "cannotFlip",
	target,
	...opts.while ? { while: opts.while } : {}
});
/**
* "After you play a THWART event, … for each different resource type used to pay for that event" (Jubilee's Coat
* 47004, Jubilee's Sunglasses 47005; docs/phase7-wave8.md §3.62) → on the upgrade, beside its response,
* `constant(readsPaymentTypesOf(query("event", { trait: THWART })))`. While the constant is active, your payment for
* a matching card is one whose wilds you declare (§4.1 Q33 = B), exactly as if that card read its own payment; the
* response then reads it with `paidTypeCount(eventTarget)` / `paidType(type, eventTarget)`. `reads`: what the response
* reads, the count by default (see `AbilityOptions.readsPaidTypes`).
*/
var readsPaymentTypesOf = (cards, opts = {}) => rule({
	kind: "readsPaymentTypesOf",
	cards,
	...opts.reads ? { reads: opts.reads } : {},
	...opts.while ? { while: opts.while } : {}
});
/**
* "Play with the top card of your deck faceup." (Magik, `aoa` 45030a; docs/phase7-wave8.md §3.48) →
* `constant(playWithTopOfDeckFaceup())` on the hero face. While the constant is active the top card of the player's
* deck is visible to every player and the log follows it (`deckTopShown` / `deckTopHidden`); nothing is looked at,
* revealed or moved, and the card is still in the deck. Off in the other form and under a blank text box as any
* constant is, and then no "the top card of your deck has" condition is met (`topOfYourDeckHas`; §4.1 Q26 = B).
*/
var playWithTopOfDeckFaceup = (player = { kind: "controller" }, opts = {}) => rule({
	kind: "topOfDeckFaceup",
	player,
	...opts.while ? { while: opts.while } : {}
});
/**
* "During the player phase, play with the top card of the encounter deck faceup." (Falcon 53001a;
* docs/phase7-wave9.md §3.42) → `constant(playWithTopOfEncounterDeckFaceup({ while: duringPlayerPhase }))` on the hero
* face. While the constant is active the top card of the encounter deck (the active villain's) is visible to every
* player and the log follows it (`encounterTopShown` / `encounterTopHidden`); nothing is looked at, revealed or moved.
* Off, the card is facedown again and no `topOfEncounterDeck…` condition is met (wave 8 §4.1 Q26 = B).
*/
var playWithTopOfEncounterDeckFaceup = (opts = {}) => rule({
	kind: "topOfDeckFaceup",
	deck: "encounter",
	...opts.while ? { while: opts.while } : {}
});
/**
* "Each of your [trait] attacks gain [keyword]" (Hawkeye's Bow, `trors`): an `AttackKeyword` granted to attacks
* matching `attacker` and/or `via`, not to a character (RRG 1.8 "Piercing"/"Ranged"/"Overkill"; `RuleSpec
* attackKeywords`, docs/phase7-wave2.md §3). `via` matches the card whose ability makes the attack (the event for a
* "Hero Action (attack)"); a persistent character/attachment granting itself the keyword should use `gainsKeyword`
* instead — this builder is for a grant that outlives the one card making the attack.
*
* `basicOnly`: "your **basic** attacks gain [keyword]" (Red Room Training 13008, Brute Force `qsv`, Psi-Katana
* `psylocke`, Wolverine's own upgrade; docs/phase7-wave2.md §17.3) — matches only how the attack was made (a basic
* attack, whoever makes it), not who made it, so `basicOnly: true` with no `attacker` reaches every basic attack in
* the game and no villain attack; pair it with `attacker` to scope to "your" basic attacks specifically. `via`
* already excludes a basic attack (a basic attack's own `viaId` is null); `basicOnly` is the opposite requirement —
* excluding an event-sourced attack — which `via` alone cannot say.
*
* `target`: "attacks **against attached minion** … gain overkill" (Cruisin' for a Bruisin' 62009;
* docs/phase7-wave11-hero-packs.md §H3.15) — matches the attacked character, the mirror of `attacksLoseKeywords`.
*/
var attacksGainKeywords = (keywords, opts = {}) => ({ rules: [{
	kind: "attackKeywords",
	keywords,
	...opts.attacker ? { attacker: opts.attacker } : {},
	...opts.via ? { via: opts.via } : {},
	...opts.target ? { target: opts.target } : {},
	...opts.while ? { while: opts.while } : {},
	...opts.basicOnly ? { basicOnly: true } : {}
}] });
/**
* "Attached character gains retaliate 1 and **attacks against them lose piercing**" (Cap's Shield, `cw` 56143;
* docs/phase7-wave10.md §3.18): `constant(gainsKeywordX("retaliate", 1, { hostOfSelf: true }),
* attacksLoseKeywords(["piercing"], { target: { hostOfSelf: true } }))`. While the card is in play, no attack has the
* keyword against a character matching `target`, whatever gave it: the attacker's own keyword, "this attack gains
* piercing" on the card making the attack, a grant made during the attack, or `attacksGainKeywords` (RRG 1.8 "Lose",
* p. 27: a loss beats a gain). The same attack keeps the keyword against any other character.
*
* `attacker`: "**Bullseye's attacks** lose ranged" (Deadly Sai 60070; docs/phase7-wave11-scenarios.md §S7 E19):
* `attacksLoseKeywords(["ranged"], { attacker: theVillain })`. An attack made by a matching character has none of these
* keywords against anyone, whatever grants them ("attached villain's attacks gain ranged", Out Front 60129a). Set
* `target`, `attacker` or both (ANDed); the validator rejects a rule with neither.
*/
var attacksLoseKeywords = (keywords, opts) => ({ rules: [{
	kind: "attacksLoseKeywords",
	keywords,
	...opts.target ? { target: opts.target } : {},
	...opts.attacker ? { attacker: opts.attacker } : {},
	...opts.while ? { while: opts.while } : {}
}] });
/**
* "Attacks against attached minion deal 2 additional damage" (Cruisin' for a Bruisin' 62009;
* docs/phase7-wave11-hero-packs.md §H3.15): `attacksDealAdditionalDamage(2, { target: { hostOfSelf: true } })`. A
* player's attack, and an enemy's attack on another enemy, deal `amount` more to each instance of attack damage dealt
* to a character matching `target`, added as "this attack deals N additional damage" is. `attacker` narrows it to
* attacks by a matching character. Not read for an enemy's attack on a hero or ally (62009 only attaches to
* minions; `RuleSpec attacksDealExtraDamage`). Pair it with `attacksGainKeywords([…], { target })` for "… and gain overkill".
*/
var attacksDealAdditionalDamage = (amount, opts) => ({ rules: [{
	kind: "attacksDealExtraDamage",
	amount,
	...opts.perCounterOnTarget ? { perCounterOnTarget: opts.perCounterOnTarget } : {},
	target: opts.target,
	...opts.attacker ? { attacker: opts.attacker } : {},
	...opts.while ? { while: opts.while } : {}
}] });
/** "Double the number of resources this card generates while paying for an [aspect] card." */
var doublesResourcesWhilePayingFor = (whilePayingFor) => ({ resourceMultiplier: {
	factor: 2,
	whilePayingFor
} });
/**
* "Double the number of [wild] resources generated while paying for this card." (Lightspeed Flight, `nova` 28004):
* on the card being paid for, doubling that type from every source of the payment (`ResourceMultiplierSpec`).
* Without a type, every resource is doubled.
*/
var doublesResourcesGeneratedForThisCard = (resource) => ({ resourceMultiplier: {
	factor: 2,
	forThisCard: true,
	...resource ? { resource } : {}
} });
/**
* What this resource card generates beyond its printed icons, whatever it pays for (docs/phase7-wave7.md §3.80), both
* read as the card is spent with "you" as the player spending it:
*
* - `additional`: "This card generates 1 additional [wild] resource for each acceleration token on the main scheme (to
*   a maximum of 3 additional resources)" (Montage 44007) is `{ wild: min(accelerationTokensOn(theMainScheme), 3) }`.
* - `factor`: "Double the number of resources this card generates if your identity has sustained less than 5 damage
*   (triple the resources instead if you have sustained no damage)" (Self Confidence 44025) is an `ifElse` over
*   `damageOn(yourIdentity)`. `resource` narrows it to one type.
*
* The additional resources are added before any multiplier, this card's own `factor` included. The printed resource
* is unchanged.
*/
var thisCardGenerates = (opts) => ({ resourceMultiplier: {
	thisCardGenerates: true,
	...opts.additional ? { additional: {
		resource: opts.additional.resource,
		amount: amount(opts.additional.amount)
	} } : {},
	...opts.factor !== void 0 ? { factor: opts.factor } : {},
	...opts.resource ? { resource: opts.resource } : {}
} });
/**
* A printed ability whose behavior is already a general engine rule (e.g. a
* facedown card leaving play goes to its owner's discard pile). It has no
* effects of its own; the registry entry exists so coverage stays exact.
*/
var coveredByEngineRule = () => ({
	trigger: { kind: "constant" },
	effects: []
});
/**
* An ability reference that is a continuation of another ref's printed text
* (an ingestion artifact: e.g. the bullet lines under Hulk's Forced Response).
* The behavior lives entirely in `of`'s definition.
*/
var partOf = (of) => {
	return {
		trigger: { kind: "constant" },
		effects: []
	};
};
/** "Exhaust [this card] →" */
var exhaustThis = { exhaustSelf: true };
/** "Discard [this card] →" */
var discardThis = { discardSelf: true };
/**
* "Change to hero form and discard this card →" (Entrapment 61024): `{ ...changeFormCost("hero"), ...discardThis }`.
* The paying player's identity changes to `to` as the cost (engine `AbilityCost.changeForm`): payable only from the
* other form and when no rule forbids the change, with any additional cost to change form (Work-Life Balance 61030)
* paid together with it, and not the once-per-round change (RRG 1.8 "Cost", pp. 13–14; "Form, Change Form", p. 21).
* The payer is always the ability's user (RRG 1.8 "Cost", p. 13), so the cost names no player.
*/
var changeFormCost = (to) => ({ changeForm: to });
/** "Spend a [energy] resource" → `spend({ energy: 1 })`; "Spend [E][M][P]" → one of each. */
var spend = (resources) => ({ resources });
/**
* "Spend [energy][mental][physical] printed resources →" (We Are One, `sm` 27120): RRG 1.8 "Printed" (p. 35), a wild
* resource cannot be spent as another type for such a cost, so each typed slot takes a resource of that type.
*/
var spendPrinted = (resources) => ({
	resources,
	printedResourcesOnly: true
});
/**
* "Spend 3 resources of the same type →" (Kree Combat Armor, `gmw` 16131; docs/phase7-wave3.md §3.43): `n` resources,
* all of one type the payer chooses. A wild counts as any type; a two-type card may give one icon and overpay the other.
*/
var spendSameType = (n) => ({
	resources: n,
	sameResourceType: true
});
/**
* "Spend X resources of any type, where X is the number of villains under Routed →" (Bolstered by Wrath, `next_evol`
* 40082): a number of resources of any type the board gives, read when the cost is determined and recorded as
* `varOf("cost.resources")`. For an X the payer chooses, see `spendX` and `spendUpTo`.
*/
var spendEqualTo = (n) => ({ resourcesEqualTo: n });
/** "Spend X [type] resources →": X is bound to var `bind`. */
var spendX = (resourceType, bind = "x", min = 1) => ({ resourcesX: {
	resource: resourceType,
	bind,
	min
} });
/**
* "Spend up to N resources of any type →" (Nebula's Ship, `gmw` 16093; docs/phase7-wave3.md §3.25): unlike `spendX`
* (a named type), this is any type, 1 to `max` (RRG 1.8 "Cost", p. 14: "up to" needs at least one, as `spendChosen`,
* issue #174: with 0 allowed the engine offered no pay step and the Milano exhausted for nothing). Overpaying is legal
* (p. 13), so X is capped at `max` rather than the payment refused.
*/
var spendUpTo = (max, bind = "x") => ({ resourcesX: {
	resource: "any",
	bind,
	min: 1,
	max
} });
/**
* "Spend up to 3 resources → if you spent at least 1: [energy] … [mental] … [physical] …" (Husk, `jubilee` 47012;
* docs/phase7-wave8.md §3.62): `spendChosen(3)` is a resource cost whose size the payer chooses, 1 to `max` resources
* of any type (RRG 1.8 "Cost", p. 14: "up to" needs at least one), and `spendChosen(3, 2)` asks for at least 2.
*
* A card with two icons is two of the size. Overpaying is legal (owner decision, 2026-10-08, §4.1 row 78; RRG 1.8
* "Cost", p. 13): a payment that generates more than `max` pays `max` and overpays the rest. The size is
* `varOf("cost.resources")`. To read the types spent, mark the ability `readsPaidTypes` and read them with `paidType`
* / `paidTypeCount`: they read the paid resources only (§4.1 Q34 = A), each wild is what its player declares (§4.1
* Q33 = B), and the player says which resources were paid when that changes a reading (§4.1 row 79).
*/
var spendChosen = (max, min = 1) => ({ resources: { choose: {
	min,
	max
} } });
/** Where a counter cost removes from: `from` (a `TargetRef`) wins over `fromIdentity`; neither is the ability's card. */
var counterCostTarget = (opts) => opts.from ? { target: opts.from } : opts.fromIdentity ? { target: "identity" } : {};
/**
* "Remove N [type] counter(s) from it →" (the ability's own card). `fromIdentity`: "Remove N growth counters from
* Groot →" (`gmw` 16008, 16010, 16011) — the paying player's own identity, a different card than the one carrying
* the ability (`AbilityCost.spendCounters.target`). `from`: any other card, the one card in play the ref names, read
* with the payer as "you": "Remove 1 power counter from Phoenix Force →" (Psionic Bond, `phoenix` 34001a;
* docs/phase7-wave6.md §3.85) is `{ from: each(query("upgrade", { name: "Phoenix Force", controller: "you" })) }`; the
* cost cannot be paid while no such card, or more than one, is in play, or it holds too few.
*/
var removeCounter = (counterType, n = 1, opts = {}) => ({ spendCounters: {
	counterType,
	amount: typeof n === "number" ? n : amount(n),
	...counterCostTarget(opts),
	...opts.bind ? { bind: opts.bind } : {}
} });
/**
* "Choose a non-Elite minion" as part of a cost (4K Digital Camcorder 61009; hero-pack spec H3.5;
* `AbilityCost.chooseTarget`): the payer picks one card in play matching `q`, any player's or an enemy, and nothing is
* done to it; the rest of the cost and the effects name it as `chosen(slot)`. Put what the effect needs of the pick in
* `q` (RRG 1.8 "Target", p. 43). Combine it with a counter cost read off it, `removeCounter(type, X, { from })` where
* X is a value naming `chosen(slot)` (read after the pick, never below 0), and a minion X is too large for is no
* legal pick. Only on an action.
*/
var chooseTargetCost = (q, slot = "costTarget") => ({ chooseTarget: {
	slot,
	query: q
} });
/** "Take N damage →" (your identity). */
/**
* "Deal yourself N facedown encounter card(s) →" (Star-Lord's "What could go wrong?"; Daring Escape; Library
* Labyrinth; Universal Weapon; docs/phase7-wave3.md §3.20, §3.26): the paying player is dealt that many facedown
* encounter cards as the cost.
*/
var dealEncounterCardsCost = (n) => ({ dealEncounterCards: n });
/**
* "Deal a player N facedown encounter card(s) →" (Aerial Recon, `falcon` 53009: "Exhaust Aerial Recon and deal a
* player 1 facedown encounter card →"): the payer picks one player still in the game, themself included, and that
* player is dealt `n` facedown encounter cards as the cost (`AbilityCost.dealEncounterCardsTo`). The pick is the
* player's identity card, bound to `slot`: "that player" in the effects is `controllerOf(chosen(slot))`. In a
* one-player game the pick is forced. As `dealEncounterCardsCost`, a deal paid as a cost is not announced to "when a
* player would be dealt an encounter card" interrupts (RRG 1.8 "Cost", p. 13: costs are paid at once). On an action
* only: a response window cannot ask for this pick.
*/
var dealEncounterCardsToChosenPlayerCost = (n = 1, slot = "dealtPlayer") => ({ dealEncounterCardsTo: {
	count: n,
	slot
} });
/**
* "Remove **up to** N [type] counters from [Groot] →" ("We Are Groot", `gmw` 16006; docs/phase7-wave3.md §3.32): the
* player picks how many, 1 to N (RRG 1.8 "Cost", p. 14: "up to" still needs at least one), in the command's
* `costSelection.counters`; the number removed is bound to var `bind` for the effects ("choose that many …").
* `fromIdentity` and `from` as `removeCounter`'s.
*/
var removeUpToCounters = (counterType, n, opts) => ({ spendCounters: {
	counterType,
	amount: n,
	upTo: true,
	bind: opts.bind,
	...counterCostTarget(opts)
} });
/**
* "Remove **each** [type] counter from [Bishop] →" (Bishop, `gambit` 37011): every counter of the type, no choice; the
* number removed is bound to var `bind` ("for each counter discarded this way"). Needs at least one counter (RRG 1.8
* "Cost", p. 14, by analogy with "any number" / "up to"). `fromIdentity` and `from` as `removeCounter`'s.
*/
var removeAllCounters = (counterType, opts) => ({ spendCounters: {
	counterType,
	amount: 1,
	all: true,
	bind: opts.bind,
	...counterCostTarget(opts)
} });
/**
* "Place N [type] counter(s) on [Gambit] →" (Natural Agility, `gambit` 37008: "When you defend against an attack, place 1
* charge counter on Gambit → for each charge counter on Gambit, you get +1 DEF for that attack"; docs/phase7-wave6.md
* §3.53): the counters go on the ability's own card, or with `onIdentity` on the paying player's identity. Always
* payable, and paid before the effects resolve, so an effect counting those counters counts the ones just placed.
*/
var placeCountersCost = (counterType, n = 1, opts = {}) => ({ placeCounters: {
	counterType,
	amount: n,
	...opts.onIdentity ? { target: "identity" } : {}
} });
/**
* "Attached villain attacks you →" (Pushed to the Limit, `next_evol` 40083; docs/phase7-wave7.md §3.19 (b)):
* `enemyAttacksYouCost(host)`. The enemy attacks the paying player in full (boost card, defense, damage, "after the
* villain attacks" responses) before the effects resolve. Not payable, so the ability is not offered, while the enemy
* could not attack (stunned, "cannot activate", a dashed ATK; §4.1 Q13 = B); an attack an interrupt cancels leaves the
* cost unpaid and the effects unresolved.
*/
var enemyAttacksYouCost = (enemy) => ({ enemyAttack: {
	enemy,
	against: "you"
} });
/**
* "Resolve its 'Forced Response' as if it just attacked you →" (Golden Horse, `aoa` 45090; Metal Wings 45091;
* docs/phase7-wave8.md §3.11): `resolveForcedResponseCost(host)`. The card's printed Forced Response resolves in full,
* with the paying player as "you", before the effects resolve; nothing attacks. Not payable, so the ability is not
* offered, while that card has no live Forced Response or resolving it would change nothing (§4.1 Q7 = A).
* `opts.abilities`: only these, by id. `opts.remainingHpAtLeast`: "as if it has at least N hit points" while it
* resolves (cards whose own constant text supplies the floor pass none).
*/
var resolveForcedResponseCost = (of, opts = {}) => ({ resolveAbility: {
	of,
	trigger: "forcedResponse",
	...opts.abilities ? { abilities: opts.abilities.map(abilityId) } : {},
	...opts.remainingHpAtLeast !== void 0 ? { asIf: { remainingHpAtLeast: opts.remainingHpAtLeast } } : {}
} });
/**
* "Resolve the 'Special' ability on the [SETTING] environment → discard this card" (Escaped Mutant, `aoa` 45137;
* High-Tech Goggles 45122; Genetic Enhancement 45123; docs/phase7-wave8.md §3.24): `resolveSpecialCost(each(query))`.
* The card's printed Special resolves in full, with the paying player as "you", before the effects resolve. Not
* payable, so the ability is not offered, with no such card in play or while resolving its Special would change
* nothing (§4.1 Q7 = A). `opts.choose`: when `of` names several cards the payer picks one, bound to this slot (§4.1
* Q15 = A); forced with exactly one. `opts.abilities`: only these, by id.
*/
var resolveSpecialCost = (of, opts = {}) => ({ resolveAbility: {
	of,
	trigger: "special",
	...opts.choose ? { choose: opts.choose } : {},
	...opts.abilities ? { abilities: opts.abilities.map(abilityId) } : {}
} });
/**
* "Look at the top 2 cards of the encounter deck. Discard 1 of those cards →" (Thief Extraordinaire, `gambit` 37001b;
* docs/phase7-wave6.md §3.54): the paying player looks at the top `look` cards of the encounter deck and chooses
* `discard` of them to discard, before the effects resolve; the rest stay on top in order. The discarded cards are
* bound to `slot` ("that card": `boostIconsOn(chosen(slot))`), with `<slot>.count` and `<slot>.boostIcons`. Payable
* only if the look can supply every discard (an empty deck is reset first); a discard that empties the deck resets it.
*/
var encounterLookDiscardCost = (look, discard, slot) => ({ encounterLookDiscard: {
	look,
	discard,
	slot
} });
/**
* "Discard the top card of the encounter deck →" (Redwing 53002, Battlefield Awareness 53010; docs/phase7-wave9.md
* §3.43 (a)): the top `n` cards of the encounter deck are discarded as the cost, before the effects resolve, and bound
* to `slot` with `<slot>.count`, `<slot>.boostIcons` and `<slot>.starIcons` ("X is the number of icons (★ and boost)
* in the discarded card's boost area" is `sum(varOf("<slot>.boostIcons"), varOf("<slot>.starIcons"))`). A deck the
* discard empties is reset at once and the cost is paid with what was discarded (RRG 1.8 "Encounter Deck", p. 17).
*/
var discardTopOfEncounterDeckCost = (slot, n = 1) => ({ discardFromEncounterDeck: {
	amount: n,
	slot
} });
/**
* "Choose a number from 1 to 5. Discard that many cards from the top of the encounter deck →" (Infiltration 51015;
* docs/phase7-wave9.md §3.43 (a)): the payer chooses the number as the cost is paid, from `min` to `max` whatever the
* deck holds (a deck the discard empties is reset and the cost is paid with what was discarded; RRG 1.8 "Encounter
* Deck", p. 17). "For each card discarded this way" is `varOf("<slot>.count")`; `varOf("<slot>.chosen")` is the number
* chosen; `chosen(slot)` the cards.
*/
var discardChosenFromEncounterDeckCost = (slot, range) => ({ discardFromEncounterDeck: {
	amount: { choose: {
		min: range.min,
		max: range.max
	} },
	slot
} });
/**
* "Discard the top card of your deck →" (Booster Boots, `gmw` 16052; docs/phase7-wave3.md §3.33). Payable only if the
* deck can supply every card; an empty deck with a discard pile is reset first, and a deck the cost empties is reset
* at once (RRG 1.8 "Player Deck", p. 33; ruling, Apr 30, 2026 (3) answer 7).
*/
/**
* "Discard the top N cards of your deck →"; a value for "discard that many cards" (Shield Spell, §3.42 of wave 4).
* `slot` binds the discarded cards for the effects: "… → add each SP//dr card discarded this way to your hand" (Aunt May
* & Uncle Ben, `spdr` 31007) is `moveCards(cards(chosen(slot), filter), "hand")` (`AbilityCost.discardFromDeckSlot`).
*/
var discardTopOfDeckCost = (n = 1, slot) => ({
	discardFromDeck: n,
	...slot !== void 0 ? { discardFromDeckSlot: slot } : {}
});
/**
* "Discard up to N cards from the top of your deck → … where X is the number of cards discarded this way" (Goldballs,
* `aoa` 45041; docs/phase7-wave8.md §3.55): the payer chooses how many, from 1 (RRG 1.8 "Cost", p. 14: "up to" still
* means at least one) to the smaller of `max` and the cards in the deck, as the cost is paid. The text after the arrow
* reads the count as `varOf("cost.discardFromDeck")`; `slot` binds the discarded cards as for `discardTopOfDeckCost`.
*/
var discardUpToTopOfDeckCost = (max, slot) => ({
	discardFromDeck: { choose: {
		min: 1,
		max
	} },
	...slot !== void 0 ? { discardFromDeckSlot: slot } : {}
});
/**
* "Remove 1 threat from your suit form upgrade →" (docs/phase7-wave9.md §3.7 (b)): `n` threat comes off the one card
* in play `from` names, all of it or the cost cannot be paid. The text after the arrow reads the amount removed as
* `varOf("cost.removeThreat")`.
*/
var removeThreatCost = (from, n = 1) => ({ removeThreat: {
	from,
	amount: n
} });
/**
* "Remove up to 3 threat from here → … for each threat removed this way" (docs/phase7-wave9.md §3.7 (b)): the payer
* chooses how much, from 1 (RRG 1.8 "Cost", p. 14: "up to" still means at least one) to the smaller of `max` and the
* threat on the card, as the cost is paid. The text after the arrow reads the amount removed as
* `varOf("cost.removeThreat")`.
*/
var removeThreatUpToCost = (from, max) => ({ removeThreat: {
	from,
	amount: { choose: {
		min: 1,
		max
	} }
} });
/**
* "Remove 3 threat from a scheme … →" (Cosmic Awareness, `mts` 21039): the payer picks the card, one matching `query`
* that holds all `n` threat (and that threat can come off), bound to `slot` for the effects after the arrow
* ("remove 1 additional threat from that scheme" is `chosen(slot)`). With none the cost cannot be paid, so the ability
* is not offered (RRG 1.8 "Cost", p. 13; FFG ruling November 29, 2023 #114).
*/
var removeThreatFromChosenCost = (slot, query, n) => ({ removeThreat: {
	from: {
		kind: "slot",
		slot
	},
	amount: n,
	choose: {
		slot,
		query
	}
} });
/**
* "Choose to either exhaust your hero or spend 2 resources of any type →" (The Grand Collection 1B, `gmw` 16073b;
* docs/phase7-wave3.md §3.36): exactly one branch is paid, the player's choice (`costSelection.branch`, the branch's
* index here). Each branch is one cost or a list merged like `cost: [...]`. Other components of the ability's cost
* go beside it: `cost: [exhaustThis, eitherCost(...)]`.
*/
var eitherCost = (...branches) => ({ either: branches.map((branch) => isCostList(branch) ? mergeCosts(branch) : branch) });
/**
* "Discard the top 2 cards of your deck (the top card instead if you control the Milano) →" (Reactor Core, `gmw`
* 16165; docs/phase7-wave3.md §3.49): a cost component the board picks, not the player. `then` is paid while
* `condition` holds when the cost is determined, `otherwise` if not; only that branch is checked, so an unpayable one
* makes the ability unusable even if the other could be paid ("instead" replaces the printed cost). Each branch is one
* cost or a list merged like `cost: [...]`; other components go beside it: `cost: [exhaustThis, costIf(...)]`.
*/
var costIf = (condition, then, otherwise) => ({ conditional: {
	condition,
	then: isCostList(then) ? mergeCosts(then) : then,
	else: isCostList(otherwise) ? mergeCosts(otherwise) : otherwise
} });
/**
* "Take N damage →" (Focused Rage). A value is read when the cost is determined, with the cost's own picks bound:
* "take damage equal to its printed cost" (Wolverine's Claws 35002) is `takeDamageCost(printedCostOf(chosen("event")))`
* beside `chooseCardCost("event", …)` (docs/phase7-wave6.md §3.42).
*/
var takeDamageCost = (n, opts = {}) => ({
	damageSelf: n,
	...opts.unpreventable ? { damageSelfUnpreventable: true } : {}
});
/**
* "Take any amount of damage up to your remaining hit points →" (Maximum Effort 44004, "Yoo-Hoo!" 44006;
* docs/phase7-wave7.md §3.79): the payer picks the amount, from `min` (default 0: §4.1 Q46 = B, 0 damage may be
* chosen) to `max`, as the cost is paid. The text after the arrow reads the pick as `varOf("cost.damageSelf")`. Only
* amounts the identity could take in full are offered (RRG 1.8 "Cost", p. 14). A command may name the amount up front
* (`costSelection.damageSelf`), and is then not asked. On a resource ability used in a payment (`resource`,
* `whenSpentGenerate`) the amount is always the payment's: each amount is its own payment option, `generates` reads
* it as `varOf("cost.damageSelf")`, and an entry naming none takes the least (hero-packs H3.14).
*/
var takeAnyDamageCost = (max, opts = {}) => ({ damageSelf: { choose: {
	min: amount(opts.min ?? 0),
	max: amount(max)
} } });
/**
* "Choose an ATTACK event in your hand … →" (Wolverine's Claws 35002; docs/phase7-wave6.md §3.42): a card of the
* payer's own zone picked as part of the cost (`costChoices[slot]`) and bound to `slot`, nothing done to it.
* `{ playableIgnoringCost: true }` when the effects then play it ignoring its resource cost: a card that cannot be is
* not a legal pick, so the cost is never paid for nothing.
*/
var chooseCardCost = (slot, from, options = {}) => ({ chooseCard: {
	slot,
	from,
	...options.playableIgnoringCost ? { playableIgnoringCost: true } : {}
} });
/** "Deal N damage to [this character] →" */
var damageThisCardCost = (n) => ({ damageThisCard: n });
/** "Heal N damage from [your identity] →" */
var healYourIdentityCost = (n) => ({ healIdentity: n });
/**
* "Heal 2 damage from an enemy → confuse that enemy" (docs/phase7-wave10-hero-packs.md H3.17): the payer picks one
* character in play matching `q` that holds at least `n` damage and can be healed by this card, and `n` damage is
* healed from it as the cost. The pick is bound to `opts.bind` (default `"healed"`) for the effects: "that enemy" is
* `chosen("healed")`. Any player's character and an enemy alike.
*
* Put what the effect needs of the pick in `q`. The heal is the cost, and a cost does not make a card a valid target
* (RRG 1.8 "Target", p. 43), while a cost cannot be paid without a valid target for the effect ("Cost", p. 14):
* "→ confuse that enemy" is `healCost({ ...query("enemy"), ...canTakeStatus("confused") }, 2)`, which leaves out a
* stalwart enemy and one that already holds the confused status card it has room for. Only on an action.
* `AbilityCost.healCharacter`.
*/
var healCost = (q, n, opts = {}) => ({ healCharacter: {
	slot: opts.bind ?? "healed",
	query: q,
	amount: n
} });
/**
* "Take N indirect damage →" (Kinetic Armor, `sm` 27149): divided among the characters you control, before the
* effects. Offered only while your characters can take all of it (none with a tough status card counts), and if any
* of it is prevented the cost was not paid and the effects don't resolve (RRG 1.8 "Cost", p. 14;
* `AbilityCost.indirectDamage`).
*/
var takeIndirectDamageCost = (n) => ({ indirectDamage: n });
/**
* "Give [the villain] a tough status card →" (Neocarbon Scales, `sm` 27150): payable only if every card `to` names in
* play can hold another status card of that type (`AbilityCost.giveStatus`).
*/
var giveStatusCost = (to, status) => ({ giveStatus: {
	status,
	to
} });
/**
* "Discard a tough status card from your hero →" (Made of Rage, `mut_gen` 32007; Bulletproof Protector, 32009): one
* from each card `from` names in play, offered only while every one of them holds one; announced as `statusDiscarded`
* with cause `cost`, answered before the effects (`AbilityCost.discardStatus`, docs/phase7-wave6.md §3.6).
*/
var discardStatusCost = (status, from) => ({ discardStatus: {
	status,
	from
} });
/**
* "… and 1 facedown boost card →" (Neocarbon Scales): each card `to` names in play is dealt `n` facedown boost cards
* from the encounter deck (`AbilityCost.giveBoostCards`).
*/
var giveBoostCardsCost = (to, n = 1) => ({ giveBoostCards: {
	count: n,
	to
} });
/** "Exhaust your hero →" */
var exhaustYourHero = { exhaustIdentity: true };
/**
* "Each player exhausts their identity and takes 1 damage →" (Crown of the Enchantress, `tt` 55016;
* docs/phase7-wave9.md §3.58): `eachPlayerCost({ exhaustIdentity: true, damage: 1 })`. Every player still in the game
* pays it, the one using the ability included, and one player who cannot (an exhausted identity; one holding a tough
* status card or unable to take the damage: RRG 1.8 "Cost", p. 14) makes the whole cost unpayable
* (`AbilityCost.eachPlayer`).
*/
var eachPlayerCost = (each) => ({ eachPlayer: {
	...each.exhaustIdentity ? { exhaustIdentity: true } : {},
	...each.damage !== void 0 ? { damageSelf: each.damage } : {}
} });
/**
* "Choose and discard N (up to M) cards from your hand →" — the cards are bound to slot `discard`, their count to
* `bind`. Omit `max` for "Discard X cards from your hand" with no printed cap (Shield Toss, `cap` pack): bounded
* only by hand size, since a payment can never repeat a card or pick one not in hand.
*
* `filter` narrows *which* hand cards may pay it: "Discard a [physical] resource from your hand →" (Weakened,
* `toafk` 11018) is `discardFromHandCost(1, 1, undefined, { printedResource: "physical" })`. docs/phase7-wave2.md
* §19 — the cost-side twin of the effect's own `discardFromHand`'s `filter`.
*/
var discardFromHandCost = (min, max, bind, filter) => ({ discardFromHand: {
	min,
	...max !== void 0 ? { max } : {},
	...bind ? { bind } : {},
	...filter ? { filter } : {}
} });
/**
* "Discard any number of [matching] cards from your hand with a combined [measure] of N or more →": the player picks
* any number (at least one, RRG 1.8 "Cost", p. 14) of hand cards matching `filter`, and the cost is paid only if the
* picks' summed `measure` reaches `atLeast` (`DiscardCombined`, `packages/engine/src/abilities.ts`). Advanced Glider
* (`sm` 27136): `discardFromHandCombinedCost({ trait: ATTACK }, { measure: "printedCost", atLeast: 3 })`. The cards
* are bound to slot `discard` and their count to `bind`, as with `discardFromHandCost`.
*/
var discardFromHandCombinedCost = (filter, combined, bind) => ({ discardFromHand: {
	min: 1,
	...bind ? { bind } : {},
	...filter ? { filter } : {},
	combined
} });
/**
* "Discard N card(s) at random from your hand →" (Magic Crowbar: `[exhaustYourHero, discardRandomFromHandCost(1)]`).
* The engine picks with the game's seeded RNG when the cost is paid; nothing is chosen by the player or bound.
* `filter` narrows the pick to matching cards, read as the paying player: "Discard 1 identity-specific card at random
* from your hand →" (Induced Panic, `sm` 27153) is `discardRandomFromHandCost(1, { identitySetOf: you })`.
*/
var discardRandomFromHandCost = (n = 1, filter) => ({
	discardRandomFromHand: n,
	...filter ? { discardRandomFromHandFilter: filter } : {}
});
var inPlayPick = (q, opts, defaultSlot) => {
	if (opts.each) {
		if (opts.combined) throw new Error("an `each` cost takes every matching card: `combined` is a threshold on a pick");
		if (opts.max !== void 0) throw new Error("an `each` cost takes every matching card: it has no max");
		if (opts.includingThis) throw new Error("an `each` cost takes every matching card: `includingThis` is a pick");
		return {
			slot: opts.slot ?? defaultSlot,
			query: q,
			min: opts.min ?? 0,
			each: true,
			...opts.bind ? { bind: opts.bind } : {},
			...opts.hosts ? { bindHosts: opts.hosts } : {},
			...opts.stats ? { snapshotStats: true } : {},
			...opts.superlative ? { superlative: {
				order: opts.superlative,
				measure: "printedCost"
			} } : {}
		};
	}
	const min = opts.min ?? 1;
	const max = opts.max === void 0 ? min : opts.max;
	return {
		slot: opts.slot ?? defaultSlot,
		query: q,
		min,
		...max !== "any" ? { max } : {},
		...opts.combined ? { combined: {
			stat: opts.combined.stat,
			moreThan: amount(opts.combined.moreThan)
		} } : {},
		...opts.includingThis ? { includesSelf: true } : {},
		...opts.bind ? { bind: opts.bind } : {},
		...opts.hosts ? { bindHosts: opts.hosts } : {},
		...opts.stats ? { snapshotStats: true } : {},
		...opts.superlative ? { superlative: {
			order: opts.superlative,
			measure: "printedCost"
		} } : {}
	};
};
/**
* "Exhaust [cards you control in play] →", other than this card (`exhaustThis`) or your hero (`exhaustYourHero`):
* `exhaustCardsCost(query("upgrade", { name: SHIELD }))` (Shield Block) or `exhaustCardsCost(query("ally"),
* { max: "any", bind: "n" })` (Strength in Numbers). The engine limits candidates to cards the payer controls.
* "Exhaust your identity and each support you control →" (Family Matters) is `[exhaustYourHero,
* exhaustCardsCost(query("support"), { each: true })]`.
*/
var exhaustCardsCost = (q, opts = {}) => ({ exhaustCards: inPlayPick(q, opts, "exhausted") });
/**
* "Flip [a card you control] →": the picked double-sided cards in play turn to their other face as the cost
* (`AbilityCost.flipCards`; #890 item 11). Sentinel's "destroy Arms (Intact)" is a flip plus 2 unpreventable damage,
* so with `takeDamageCost(2, { unpreventable: true })` beside it, and "exhaust or destroy it" is
* `eitherCost(exhaustCardsCost(arms), [flipCardsCost(arms), takeDamageCost(2, { unpreventable: true })])`. The picks
* are bound to `slot` (default "flipped").
*/
var flipCardsCost = (q, opts = {}) => ({ flipCards: inPlayPick(q, opts, "flipped") });
/**
* "Exhaust an [Avenger] character and a [Guardian] character →" (As One!, Stand Together, Problem Solvers; Combine
* Forces' X-Force and X-Men; docs/phase7-wave4.md §3.17): one card per slot, each slot its own query, and one card
* cannot pay two slots. `exhaustEachCost({ avenger: query(["identity", "ally"], { trait: AVENGER }), guardian: … })` binds each card to its slot, so "the combined ATK of those characters" is `sum(statOf(chosen("avenger"),
* "atk"), statOf(chosen("guardian"), "atk"))`. On an alliance card the picks may be any player's characters; otherwise
* the payer's own, as for `exhaustCardsCost`.
*/
var exhaustEachCost = (picks) => {
	const entries = Object.entries(picks);
	if (entries.length < 2) throw new Error("exhaustEachCost: name at least two slots (one pick is exhaustCardsCost)");
	return { exhaustCards: entries.map(([slot, q]) => inPlayPick(q, { slot }, slot)) };
};
/**
* "Ready your sidekick →" (Side-by-Side, `aoa` 45016; docs/phase7-wave8.md §3.54): `readyCardsCost(query("ally", {
* hasAttachment: … }))`. Cards in play the payer controls ready as the cost; only exhausted cards that can ready are
* candidates (§4.1 Q29 = A), so with none the ability cannot be used. An additional cost to ready a picked card is
* owed in the same payment. Same picking rules as `exhaustCardsCost`; the cards are bound to `"readied"`.
*/
var readyCardsCost = (q, opts = {}) => ({ readyCards: inPlayPick(q, opts, "readied") });
/** "… return [cards you control] from play to your hand →" (Shield Toss). Same picking rules as `exhaustCardsCost`. */
var returnToHandCost = (q, opts = {}) => ({ returnToHand: inPlayPick(q, opts, "returned") });
/**
* "Choose an X-Force ally and an X-Men ally and return them to their owners' hands →" (Mutant Mayhem, `jubilee`
* 47028): one card per slot, each slot its own query, and one card cannot pay two slots. `returnEachToHandCost({
* xforce: query("ally", { trait: X_FORCE }), xmen: query("ally", { trait: X_MEN }) })` binds each card to its slot for
* the effects. On an alliance card the picks may be any player's cards; otherwise the payer's own, as for
* `returnToHandCost`.
*/
var returnEachToHandCost = (picks) => {
	const entries = Object.entries(picks);
	if (entries.length < 2) throw new Error("returnEachToHandCost: name at least two slots (one pick is returnToHandCost)");
	return { returnToHand: entries.map(([slot, q]) => inPlayPick(q, { slot }, slot)) };
};
/**
* "Discard an upgrade you control →" (Lethal Weapon, `nebu` 22030); "Discard an ally you control →" (Noble Sacrifice);
* "Discard a [Tech] upgrade you control →" (Repurpose): cards in play discarded to pay. Same picking rules as
* `exhaustCardsCost`; the cards are bound to `"discarded"` ("that ally's printed hit points"). docs/phase7-wave4.md §3.25.
*/
var discardCardsCost = (q, opts = {}) => ({ discardCards: inPlayPick(q, opts, "discarded") });
/**
* "Discard a card tucked here →" (Cindy Moon, `silk` 52001b; docs/phase7-wave9.md §3.39): `min`–`max` (default 1) of
* the cards tucked under `under` (default: this card), the payer choosing which, discarded to pay. Payable only while
* that many are tucked there, under a card the payer controls. `filter` narrows which tucked cards can pay. The cards
* are bound to `"discarded"` (or `slot`), their count to `bind`. `AbilityCost.discardTucked`.
*/
var discardTuckedCost = (under = { kind: "self" }, opts = {}) => {
	const min = opts.min ?? 1;
	const max = opts.max === void 0 ? min : opts.max;
	return { discardTucked: {
		slot: opts.slot ?? "discarded",
		query: opts.filter ?? {},
		under,
		min,
		...max !== "any" ? { max } : {},
		...opts.bind ? { bind: opts.bind } : {}
	} };
};
/**
* "Deal 1 damage to a [Web-Warrior] character you control →" (Thwip Thwip!, `spdr` 31017; Quick Quip, `silk` 52034):
* the picked character is dealt `amount` damage from this card, and the cost is paid even if some or all of it is
* prevented (`AbilityCost.damageCards`; RRG 1.8 "Cost", p. 14; ruling 2026-06-25 R6 and 2026-07-09 R2). Same picking rules as `exhaustCardsCost`; the cards are bound to `"damaged"`.
*/
var damageCardsCost = (q, amount, opts = {}) => ({ damageCards: {
	...inPlayPick(q, opts, "damaged"),
	amount
} });
/**
* "Find Touched and attach it to a character other than Rogue →" (Energy Transfer, `rogue` 38007, erratum RRG 1.8 p. 69;
* docs/phase7-wave6.md §3.49): as the cost, the first card `card` names that the payer may pay with (one they control,
* or one in their own hand, deck, discard pile or set-aside area; a `find(...)` is logged and shuffles a deck it searched)
* is attached to one card in play matching `to`, which the payer picks into `slot` (forced with one candidate) for the
* rest of the cost and the effects. Any card in play may be the host (an enemy, another player's identity or ally); the
* card's controller does not change. With no card, or no host it can attach to, the ability is not offered.
* `{ bind }` binds the attached card too. `AbilityCost.attach`.
*/
var attachCost = (card, to, slot, opts = {}) => ({ attach: {
	card,
	to: {
		slot,
		query: to
	},
	...opts.bind !== void 0 ? { bind: opts.bind } : {}
} });
/**
* "Search the encounter deck and discard pile for a minion and put it into play engaged with you" as a cost (Hunted,
* `cw` 56007; docs/phase7-wave10-box-heroes.md B3.1): the payer picks one card of the active encounter deck's `zones`
* matching `q` into `slot` (forced with one candidate), the deck is shuffled when it was searched, and the card is put
* into play under the payer without being revealed, a minion engaged with them; what its entry triggers (quickstrike)
* resolves before the effects. With nothing to find the cost cannot be paid and the ability or play is not offered
* (box-heroes question 17 = A). `AbilityCost.searchEncounterIntoPlay`.
*/
var searchEncounterIntoPlayCost = (q, slot, zones = ["deck", "discard"]) => ({ searchEncounterIntoPlay: {
	slot,
	query: q,
	zones
} });
/**
* "As an additional cost to play this upgrade, [cost]. Attach Hunted to that minion and stun it." (Hunted, `cw` 56007;
* docs/phase7-wave10-box-heroes.md B3.1): a constant read from the card being played. `cost` is planned and paid with
* the card's resource cost, its picks named in the play command's `costChoices`; a card whose additional cost cannot
* be paid cannot be played. `attachTo`: the played upgrade enters play attached to the card the cost bound to that
* slot, and is discarded if that card is no longer in play. `effects` resolve as the card enters play, with the
* cost's slots bound: `additionalCostToPlay(searchEncounterIntoPlayCost(query("minion"), "hunted"), { attachTo:
* "hunted" }, stun(chosen("hunted")))`.
*
* The cost may have a `costIf` part, picked by the board for the player playing the card: "As an additional cost to
* play this card, if you do not have the Eternal trait, confuse your identity" (Gilgamesh, `hercules` 59025) is
* `additionalCostToPlay(costIf(youHaveTrait(ETERNAL), {}, giveStatusCost(yourIdentity, "confused")))`. Only the picked
* branch is checked, so the card cannot be played while that branch cannot be paid. No resources and no `eitherCost`.
*/
var additionalCostToPlay = (cost, opts = {}, ...effects) => ({
	trigger: {
		kind: "constant",
		additionalCostToPlay: opts.attachTo !== void 0 ? { attachToSlot: opts.attachTo } : {}
	},
	cost,
	effects: flatten(effects)
});
/**
* "… and deal 2 damage to that character →" (Energy Transfer; docs/phase7-wave6.md §3.49): `n` damage from this card to
* each card `target` names, read with the cost's own picks bound (`chosen(slot)` of an `attachCost`), before the
* effects. Dealing damage as a cost is paid even if the damage is prevented (RRG 1.8 "Cost", p. 14), so nothing about
* the target's toughness is checked (as for `damageCardsCost`, which picks the character it is dealt to).
* `AbilityCost.dealDamage`.
*/
var dealDamageCost = (target, n) => ({ dealDamage: {
	target,
	amount: n
} });
/**
* "Deal 1 damage to another friendly character →" (Rogue, `ncrawler` 48012; docs/phase7-wave8.md §3.74): the payer
* picks one card in play matching `q`, any player's, and this card deals it `n` damage as the cost. The pick is bound
* to `slot` ("that character" in the effects). Paid whatever the target does with the damage (RRG 1.8 "Cost", p. 14:
* "If dealing damage is a cost, that cost is considered paid even if some or all of that damage is prevented").
* `AbilityCost.dealDamage.choose`.
*/
var dealDamageToChosenCost = (q, n, slot = "damaged") => ({ dealDamage: {
	target: {
		kind: "slot",
		slot
	},
	amount: n,
	choose: {
		slot,
		query: q
	}
} });
/** "Pay the printed cost of [a card] →" */
/**
* "Pay the printed cost of an ally in any player's discard pile →" (Make the Call).
*
* Pass `{ entersPlay: true }` when the ability's effects then bring the chosen card into
* play: the engine uses it to refuse a pick that could not enter play (RRG "Unique Icon"),
* so the cost is never paid for an ability that cannot do anything.
*/
var payPrintedCostOf = (slot, from, options = {}) => ({ payPrintedCostOf: {
	slot,
	from,
	...options.entersPlay ? { entersPlay: true } : {}
} });
/** "(Limit once per round.)" */
var oncePerRound = {
	count: 1,
	period: "round"
};
/**
* "(Limit once per round per player.)" (The Grand Collection 1B, Library Labyrinth 16085a, `gmw`; docs/phase7-wave3.md
* §3.36): a shared card's ability counted separately for each player who uses it.
*/
var oncePerRoundPerPlayer = {
	count: 1,
	period: "round",
	per: "player"
};
/** "(Limit once per phase.)" (Super Speed, Quicksilver 14001a). */
var oncePerPhase = {
	count: 1,
	period: "phase"
};
/**
* "(Limit once per phase per player.)" on a forced interrupt or response (Cut Off Support 56063b, Open Rebellion
* 56172b, `cw`; docs/phase7-wave10.md §3.14): counted separately for each player the triggering event belongs to (the
* player who reveals the treachery), whoever resolves the ability. `oncePerRoundPerPlayer` counts by the player using
* a shared card's action instead. "Forced Interrupt: When a player reveals a treachery, place 1 threat here." is
* `forcedInterrupt(on.encounterCardRevealed(query("treachery")), { limit: oncePerPhasePerEventPlayer },
* placeThreat(1, self))`.
*/
var oncePerPhasePerEventPlayer = {
	count: 1,
	period: "phase",
	per: "eventPlayer"
};
/**
* "(Max 1 per event.)", "(Max 1 per attack.)", "(Max 1 per basic power use.)" (Web-Bracelet, Ghost Kick, Phantom Flip,
* `sm`; docs/phase7-wave5.md §3.14): one use per triggering event instance, shared by every copy of the card's title
* (RRG 1.8 "Max 1 per [instance]", p. 28). The instance is whatever event the ability triggers on. On an interrupt or
* response event played from hand, a second copy cannot be played for the same instance, by any player (Directed
* Force, `psylocke` 41019; docs/phase7-wave7.md §3.69).
*/
var maxOnePerTriggeringInstance = {
	count: 1,
	period: "phase",
	per: "triggeringEvent"
};
/**
* "(Limit once per card.)" on a resource ability (Falcon's Flock, `falcon` 53006; docs/phase7-wave9.md §3.46 (a)):
* `count` uses toward each card (or ability cost) being paid for, any number of cards in a round. Counted within the
* payment, so nothing is used up by a play that is refused or aborted; `period` is not read. A count above 1 needs a
* `repeatable` ability (a fixed counter cost, one use per counter).
*/
var limitPerPaidCard = (count = 1) => ({
	count,
	period: "round",
	per: "paidCard"
});
/** "(Limit once per card.)" */
var oncePerPaidCard = limitPerPaidCard(1);
var asSource = (who) => who === "self" ? { selfIs: "source" } : who === "host" ? { sourceIs: { hostOfSelf: true } } : { sourceIs: who };
var asTarget = (who) => who === "self" ? { selfIs: "target" } : who === "host" ? { targetIs: { hostOfSelf: true } } : { targetIs: who };
/** The `eventIs` part of a `tuckedCardDiscarded` pattern (`on.thisDiscardedFromUnder`); nothing when it asks nothing. */
var tuckedDiscardIs = (opts) => {
	const eventIs = {
		...opts.fromUnder === void 0 ? {} : { under: opts.fromUnder },
		...opts.by === void 0 ? {} : { by: opts.by },
		...opts.how === void 0 ? {} : { how: opts.how }
	};
	return Object.keys(eventIs).length > 0 ? { eventIs } : {};
};
var pattern = (on, ...parts) => Object.assign({ on }, ...parts);
/**
* "After **you** defeat X" (`on.defeated` / `on.schemeDefeated` `byYou`): the defeating player is the controller, and
* what defeated it (`characterDefeated` / `schemeDefeated` `sourceInstanceId`) is an extension of that player's identity
* (`extensionOf`: the identity, an event they play, an upgrade of theirs not on another friendly character), so an ally,
* support, player side scheme or encounter card does not count
* (RRG 1.8 "You, Your", p. 49; issue #817).
*/
var YOU_DEFEAT = {
	playerIs: "controller",
	sourceIs: { extensionOf: { kind: "controller" } }
};
/**
* "[enemy] attacks **you**" (`EventPattern.usesAttackedPlayer`). Who "you" is follows the timing (RRG 1.8 "Defend,
* Defense", pp. 15-16; owner ruling 2026-10-09, docs/phase7-wave8.md §4.1 row 91): an interrupt ("When [enemy]
* attacks you") is the player the attack was initiated against, and a response ("After [enemy] attacks you") is the
* player whose hero or ally defended it, who is the attacked player when nobody else's character defended.
*/
var againstYou = {
	playerIs: "controller",
	usesAttackedPlayer: true
};
/**
* "When an enemy resolves an undefended attack against you, deal that damage to Robert Kelly" is
* `forcedInterrupt(on.enemyAttacks({ categories: ["enemy"] }, { againstYou: true, atDamage: true, undefended: true }),
* modifyAttack({ damageTo: self }))`.
*/
var enemyAttacks = (by, opts = {}) => opts.atDamage ? pattern("enemyAttackDamageStep", asSource(by), opts.againstYou ? { playerIs: "controller" } : {}, opts.undefended ? { eventAtLeast: { undefended: 1 } } : {}) : pattern("enemyAttack", asSource(by), opts.againstYou || opts.damagesYou ? againstYou : {}, opts.damages || opts.damagesYou || opts.undefended ? { requireResults: {
	...opts.damages || opts.damagesYou ? { damage: 1 } : {},
	...opts.undefended ? { undefended: 1 } : {}
} } : {}, opts.damagesYou ? { youAreIdentity: true } : {});
var kindsOf = (one) => typeof one.on === "string" ? [one.on] : one.on;
var on = {
	/**
	* "After [this] **or** [that]": one ability answering either of two (or more) whole patterns, each keeping its own
	* conditions (`EventPattern.anyOf`). "After Stryfe is defeated or the last threat is removed from this scheme"
	* (`next_evol` 40168a) is `on.either(on.defeated(theVillain), on.lastThreatRemoved("self"))`. For two event kinds
	* under the same conditions ("schemes or attacks") a list of kinds is enough: `on.enemySchemesOrAttacks`.
	*/
	either: (...alternatives) => ({
		on: [...new Set(alternatives.flatMap(kindsOf))],
		anyOf: alternatives
	}),
	/** "When/After [enemy] attacks (you)" — `by: "self"` for the card's own attacks, `"host"` for the attached enemy. */
	enemyAttacks,
	/** "When the villain (initiates an) attack(s) (against you)". */
	villainAttacks: (opts = {}) => enemyAttacks({ categories: ["villain"] }, opts),
	/** "When/After [enemy] schemes". */
	enemySchemes: (by) => pattern("enemyScheme", asSource(by)),
	/**
	* "When/After [this card] is attacked", "When a character attacks [this card]": any attack on this card, a player's
	* character's (`attack`) or an enemy's (`enemyAttacksEnemy`, which a pattern on `attack` with the card as its target
	* also hears: `patternHearsKind`, RRG 1.8 "Character", p. 12). `by`: only an attacker matching it, "When The Punisher
	* attacks Jigsaw" (The Punisher community scenario); "a friendly character" is `{ not: { controller: "encounter" }
	* }`. `eventSource` is the attacker. An interrupt's `modifyAttack` changes the attack in progress, an enemy's
	* included: `modifyAttack({ extraBoostCards: 1 })` gives a boosted enemy-against-enemy attack another boost card.
	*/
	thisIsAttacked: (opts = {}) => pattern("attack", { selfIs: "target" }, opts.by ? { sourceIs: opts.by } : {}),
	/** "After [enemy] schemes or attacks". */
	enemySchemesOrAttacks: (by) => pattern(["enemyScheme", "enemyAttack"], asSource(by)),
	/**
	* "When/After [enemy] activates (against you)": its attacks and its schemes, from the villain phase or from a card
	* (RRG 1.8 "Activation", p. 6: "Some card abilities can also cause enemies to attack or scheme. These are also
	* considered activations"; docs/phase7-wave5.md §4.1 Q67). `againstYou`: an attack against you, read by timing as
	* `enemyAttacks` reads it (the defending player in a response), or a scheme against you. Not "when X would
	* activate" (`enemyActivating`).
	*/
	enemyActivates: (by, opts = {}) => pattern(["enemyAttack", "enemyScheme"], asSource(by), opts.againstYou ? againstYou : {}),
	/** A player-side attack (basic or ability): "after X attacks", "after your hero attacks and defeats an enemy". */
	attacks: (by, opts = {}) => {
		const results = {};
		if (opts.defeats) results.defeated = 1;
		if (opts.damages) results.damage = 1;
		if (opts.excessDamage) results.excessDealt = 1;
		return pattern("attack", asSource(by), opts.byYou ? { playerIs: "controller" } : {}, opts.target ? { targetIs: opts.target } : {}, opts.basic ? { attackKind: "basic" } : {}, opts.has && opts.has.length > 0 ? { attackHas: opts.has } : {}, Object.keys(results).length ? { requireResults: results } : {});
	},
	/**
	* "When you use your 'Optic Blast' ability" (Full Blast, `cyclops` 33008; docs/phase7-wave6.md §3.84): an attack made
	* by that ability (or one of those), by its registry id. Another "(attack)" ability or event by the same identity
	* (Ricochet Beam) is not heard, nor is a basic attack.
	*/
	attackFromAbility: (abilityId) => pattern("attack", { sourceAbility: abilityId }),
	/**
	* "After **you** attack or defend" (Solid / Phased, `mut_gen` 32031a/b; docs/phase7-wave6.md §3.79): your identity
	* made an attack (`attack`, basic or "(attack)") or defended (`defended`). Your allies' attacks and defenses are not
	* "you" (RRG 1.8 "You, Your", p. 49), so neither is heard and no prompt opens for them.
	*/
	youAttackOrDefend: () => pattern(["attack", "defended"], {
		playerIs: "controller",
		subjectIs: {
			categories: ["identity"],
			controller: "you"
		}
	}),
	/** "After X thwarts"; `basic`: "X makes a **basic** thwart" (Entangling Vines, `gmw` 16008). */
	thwarts: (by, opts = {}) => pattern("thwart", asSource(by), opts.basic ? { attackKind: "basic" } : {}),
	/** "When/After X attacks or thwarts" (Cosmo, Adam Warlock, `stld`): either player-side power, by source. */
	attacksOrThwarts: (by) => pattern(["attack", "thwart"], asSource(by)),
	/**
	* "When/After the player/villain phase begins" (Museum Ship, Nebula's Ship, Blazing Inferno, Sibling Rivalry,
	* the Kree Fanatic's Ronan; docs/phase7-wave3.md §3.2). Interrupt and response windows both read this pattern;
	* which one the ability resolves as is the builder (`interrupt`/`response`/`forcedResponse`) it's passed to.
	*/
	phaseBeginning: (phase) => pattern("phaseBeginning", { eventIs: { phase } }),
	/**
	* "When/After the [player/villain] phase ends" / "When/After the round ends" (the villain phase's end *is* the
	* round's end, RRG 1.8 "Villain Phase" p. 47 step 6b; docs/phase7-wave3.md §3.2): Rogue Vessel, the Collector's
	* ∞ face, Regroup.
	*/
	phaseEnding: (phase) => pattern("phaseEnding", { eventIs: { phase } }),
	/**
	* "When/After the round ends": the villain phase's end, or the round's end alone when its villain phase was skipped
	* (`skipNextVillainPhase`, docs/phase7-wave11-hero-packs.md H3.7). `phaseEnding("villain")` is "when the villain phase
	* ends", which a skipped phase never raises. `"round"` is the round's end only (`resolve/triggers.ts` `endsRound`),
	* so with two teams it does not hear the first team's villain phase ending (MC56 p. 16, one shared round).
	*/
	roundEnding: () => pattern("phaseEnding", { eventIs: { phase: "round" } }),
	/**
	* "After resolving step one of the villain phase" (docs/phase7-wave3.md §3.2): a response-only window, once per
	* villain phase, regardless of how much threat step one placed or whether it placed any. Fixes the wave 2 bug
	* the same doc section names — None Shall Pass 1B, Hunting Down Heroes, The Mad Doctor 2B previously matched
	* every `threatPlaced` on the main scheme instead.
	*/
	villainStepResolved: (step = "placeThreat") => pattern("villainStepResolved", { eventIs: { step } }),
	/**
	* "At the start of step three of the villain phase (deal encounter cards)" (Wheel of Genres, Stopped, `mojo` 39026b;
	* docs/phase7-wave6.md §3.61): an interrupt-only timing point, once per villain phase, before step three deals
	* anything (RRG 1.8 "Villain Phase", p. 47). The step's own deal follows and reads the encounter deck as the
	* interrupt left it; cards the interrupt deals are extra. Pass it to `forcedInterrupt`.
	*/
	villainStepStarting: (step = "dealEncounterCards") => pattern("villainStepStarting", { eventIs: { step } }),
	/**
	* "After [defender] defends (against an enemy attack)". `takingNoDamage`: "…and take no damage" — the attack must
	* have dealt the defender no damage, checked as part of the trigger condition, so the ability is never offered
	* and its cost is never paid when it did (FAQ "Unflappable (#20)", RRG 1.8 p. 60). The `defended` response window
	* is deferred to the end of the attack and carries that attack's own results, so damage from a Boost ability
	* during the same attack does not count against it.
	*/
	defends: (defender, opts = {}) => pattern("defended", { targetIs: defender }, opts.takingNoDamage ? { resultsAtMost: { damage: 0 } } : {}, opts.againstEnemy ? { sourceIs: { categories: ["enemy"] } } : {}),
	/**
	* "After you **exactly defend** an attack" (Redirection Mastery, `iron_fist` 64018): `defends`, for a hero's basic
	* defense whose DEF for that attack equaled the attack's modified ATK (engine `EXACTLY_DEFENDED_RESULT`; FFG rulings
	* September 10, 2026 (4) and October 12, 2026 (4): no prevention or reduction counts, and a "(defense)" event alone
	* is no basic defense). "Your DEF for that attack" is `defenderDefForAttack`.
	*/
	exactlyDefends: (defender) => pattern("defended", {
		targetIs: defender,
		requireResults: { [EXACTLY_DEFENDED_RESULT]: 1 }
	}),
	/** "After X enters play". */
	entersPlay: (what) => pattern("cardEntersPlay", asTarget(what)),
	/** "After you play [this card]" — playing, not merely putting into play. */
	youPlayThis: () => pattern("cardPlayed", { selfIs: "target" }),
	/**
	* "After you play [this card] **from your hand**" (Nova Prime 17002, Ironheart 13018, Squirrel Girl 61017): a play
	* from the hand, or one counted as one ("as if it were in your hand": Calling in Favors 61008, Med Lab 38028; RRG 1.8
	* FAQ "Magik (#30A)", p. 64). A card an effect plays from the deck without those words (Fetch Quest 39045) does not
	* answer it, nor does a card put into play (`EventPattern.playedFromHand`).
	*/
	youPlayThisFromHand: () => pattern("cardPlayed", {
		selfIs: "target",
		playedFromHand: true
	}),
	/**
	* "Interrupt: When you play [an X card]" (Superhuman Agility, 04031a) — the point of playing, before it resolves
	* (`cardBeingPlayed`, interruptible unlike `cardPlayed`/`cardEntersPlay`). `what` filters which played card.
	* `fromHand`: "When you play a card **from your hand**" (Star-Lord 17001a), as `youPlayThisFromHand`.
	*/
	youPlay: (what, opts = {}) => pattern("cardBeingPlayed", {
		targetIs: what,
		playerIs: "controller",
		...opts.fromHand ? { playedFromHand: true } : {}
	}),
	/**
	* "After you play an [X] card" (Morphogenetics, `msm` 05001a; Finesse/Precision, Gamora's own identity, `gam`
	* 18001a) — the response twin of `youPlay`: `cardPlayed`, announced once the play has resolved, rather than
	* `cardBeingPlayed`'s interrupt-time point. `what` filters which played card ("an attack event" is `query("event",
	* { trait: ATTACK })`). Promoted from the local `afterYouPlay`/`whenYouPlay` pattern `msm/kit.ts` composed by hand
	* before this builder existed.
	*/
	youPlayedCard: (what) => pattern("cardPlayed", {
		targetIs: what,
		playerIs: "controller"
	}),
	/**
	* "After **a player** plays [X]" (Knowhere, `stld` 17022: "after a player plays a guardian ally") — no `playerIs`
	* scope, unlike `youPlayThis`'s hardcoded "you"; the player who played it is named with `eventPlayer`.
	*/
	cardPlayed: (what) => pattern("cardPlayed", { targetIs: what }),
	/**
	* A character's damage: "When X would take / be dealt damage" for an interrupt, and for a response one of two
	* readings, chosen by the card's printed verb (RRG 1.8 "Prevent", p. 35: prevented damage is dealt and not taken;
	* owner ruling 2026-10-07, docs/phase7-wave7.md §4.1; every script's reading is in docs/dealt-vs-taken-audit.md):
	*
	* - `dealt`: "After X **is dealt** damage" / "after [someone] **deals** damage to X". The damage reached the
	*   damage-dealing process, whether or not a tough status card, a prevention, a constant reduction or "cannot take
	*   damage" then stopped it. A number is "N or more damage" as dealt (`dealDamage.dealt`).
	* - `taken`: "After X **takes** / **suffers** damage", "is damaged", "damage is placed here": at least 1 damage was
	*   placed on it (the damage's `amount` result, the event's `taken`).
	*
	* A response must pass one of the two (`validateDefinition`). An interrupt passes neither: nothing has been dealt
	* or taken yet, and it reads the pending amount.
	*
	* `consequential`: "When X would take any amount of consequential damage" (Field Agent, `sm` 27044) — an ally's
	* consequential damage from an attack or a thwart alike (`EventPattern.consequential`, docs/phase7-wave5.md §4.1
	* Q62); `false` excludes it. `indirect`: "After a friendly character takes any amount of indirect damage" — that
	* character's assigned share of indirect damage (RRG 1.8 "Indirect Damage", p. 24; `EventPattern.indirect`), from an
	* ability, a cost or an enemy attack that deals indirect damage; `false` excludes it.
	*/
	damage: (to, opts = {}) => pattern("dealDamage", asTarget(to), opts.fromAttack !== void 0 ? { fromAttack: opts.fromAttack } : {}, opts.fromEnemy ? { sourceIs: { categories: ["enemy"] } } : {}, opts.consequential !== void 0 ? { consequential: opts.consequential } : {}, opts.indirect !== void 0 ? { indirect: opts.indirect } : {}, opts.dealt !== void 0 ? { eventAtLeast: { dealt: opts.dealt === true ? 1 : opts.dealt } } : {}, opts.taken ? { requireResults: { amount: 1 } } : {}),
	/**
	* "After [ally] takes consequential damage from performing an attack[, if that attack defeated an enemy]" (Martyr,
	* `drax` 19012; docs/phase7-wave3.md §3.44). An ally's consequential damage carries the results of the basic power it
	* follows as `attack.*` / `thwart.*` (`made`, `damage`, `defeated`, …), and only that damage does, so `from` alone
	* says "consequential damage from an attack/thwart". "Takes" is damage taken (a tough status card that absorbs it
	* means none was taken). `defeated`: the attack defeated its target.
	*/
	consequentialDamage: (to, opts) => pattern("dealDamage", asTarget(to), { requireResults: {
		amount: 1,
		[`${opts.from}.made`]: 1,
		...opts.defeated ? { [`${opts.from}.defeated`]: 1 } : {}
	} }),
	/**
	* "Each time / After **you** deal any amount of damage to [an enemy]" (Schadenfreude, `gmw` 16032; docs/phase7-
	* wave3.md §3.30). "You" is your identity where able (RRG 1.8 "You, Your", p. 49; ruling, Dec 17, 2025 (3)): your
	* identity's attacks and effects, and the cards p. 49 calls "an extension of a player's identity" — events you
	* play, resources you spend, upgrades you control. **Not** allies or supports ("not considered to be performed by
	* that player's identity"). Known gap: an upgrade attached to a *different* friendly character is not an
	* extension either, and this query still counts it (no printed card needs the case yet). "Deal" is damage
	* **dealt**, not taken: prevention reduces what the target takes, "but the amount of damage 'dealt' is not
	* reduced" (RRG 1.8 "Prevent", p. 35), so the event's `dealt` is read, not its `amount` result: damage a tough
	* status card or a prevention stopped in full still counts (owner ruling 2026-10-07).
	*/
	youDealDamage: (to) => pattern("dealDamage", { sourceIs: {
		controller: "you",
		categories: [
			"identity",
			"event",
			"resource",
			"upgrade"
		]
	} }, asTarget(to), { eventAtLeast: { dealt: 1 } }),
	/**
	* "When threat would be placed on a scheme" / "after placing threat here". With no `where`, only a scheme's: threat
	* can sit on other cards too (Black Cat 60169, Baron Zemo's allies; docs/phase7-wave11-scenarios.md §S3.8, §S3.9),
	* and "on a scheme" does not hear it.
	*/
	threatPlaced: (where) => pattern("placeThreat", asTarget(where ?? { categories: ["scheme"] })),
	/**
	* "When a [treachery] card is revealed" / "When you reveal an encounter card": any reveal, wherever it began (under
	* a card, the set-aside area, a scenario deck, a discard pile). For printed "from the encounter deck", use
	* `encounterCardRevealedFromEncounterDeck`.
	*/
	encounterCardRevealed: (what) => pattern("encounterCardRevealing", what ? { targetIs: what } : {}),
	/**
	* "When a [treachery] card is revealed **from the encounter deck**" (Black Widow 01075, Enhanced Spider-Sense 01004):
	* a reveal that began at an encounter deck, a facedown encounter card dealt from one included
	* (`encounterCardRevealing.from`). A minion Tracksuit Mafia reveals from under itself is not (ruling September 14,
	* 2026 - Ruling 1: "an ability like Black Widow's would not cancel this reveal"; docs/phase7-wave11-scenarios.md §S7
	* E22), nor is a card found and revealed, a set-aside card or a villain's new face.
	*/
	encounterCardRevealedFromEncounterDeck: (what) => pattern("encounterCardRevealing", { eventIs: { from: "encounterDeck" } }, what ? { targetIs: what } : {}),
	/**
	* "After you reveal an encounter card" (Venom, `sm` 27190): heard once every step of the reveal has completed, the
	* card's When Revealed abilities and a treachery's discard included (RRG 1.8 "Reveal", p. 38: "Responses … to any
	* step of the revealing of an encounter card are not resolved until after all steps of the reveal process have been
	* completed"). "That card" is `eventTarget`, wherever step 2 or 4 left it.
	*/
	youRevealEncounterCard: (what) => pattern("cardRevealed", { playerIs: "controller" }, what ? { targetIs: what } : {}),
	/**
	* "After a player reveals a [Tracksuit] minion **from the encounter deck**" (Tracksuit Mafia, `fne` 60204;
	* docs/phase7-wave11-scenarios.md §S3.10): any player's reveal that began at an encounter deck, a facedown
	* encounter card dealt from one included (`cardRevealed.from`), heard once every step of the reveal has completed
	* (RRG 1.8 "Reveal", p. 38). A card revealed from under a card, a set-aside area, a scenario deck or a discard pile is
	* not heard. "That player" is `eventPlayer`; the card is `eventTarget`.
	*/
	cardRevealedFromEncounterDeck: (what) => pattern("cardRevealed", { eventIs: { from: "encounterDeck" } }, what ? { targetIs: what } : {}),
	/**
	* "After another card is revealed that gives 1 or more heroes the Unregistered trait" (Hunting Rebel Heroes, `cw`
	* 56097b; docs/phase7-wave10.md §3.16): any player's reveal of a card whose constant ability grants `t` to at least
	* one card in play, heard once every step of the reveal has completed (RRG 1.8 "Reveal", p. 38). `to`: one of the
	* cards it is given to must match ("1 or more **heroes**" is `query("hero")`). `another` leaves out this card's own
	* reveal. A card that already had the trait counts as given it (owner decision, question 12 = A, provisional). A
	* response only. "Those heroes" are `grantedTo(t, query("hero"))`:
	* `forcedResponse(on.cardRevealedGranting(t, { to: query("hero"), another: true }), dealDamage(2, grantedTo(t,
	* query("hero"))))`.
	*/
	cardRevealedGranting: (t, opts = {}) => pattern("cardRevealed", { grantsTrait: t }, opts.to ? { grantedToIs: opts.to } : {}, opts.another ? { targetIs: { self: false } } : {}),
	/**
	* "After you resolve a treachery" (Spider-Man Noir, `spdr` 31015): a treachery you revealed has resolved — one or
	* more of its abilities, surge and incite included, resolved (RRG 1.8 "Resolve", p. 37); a cancelled one has not
	* (FAQ "Spider-Man Noir (#15)", p. 63). Heard after reveal step 4 and before any surge card is revealed; "that
	* treachery" is `eventTarget`. `inDiscard`: only while step 4 left it in the encounter discard pile, not where its own
	* When Revealed moved it ("attach that treachery" takes it from there). `what` narrows the card (default: a
	* treachery).
	*/
	youResolveTreachery: (opts = {}) => pattern("encounterCardResolved", {
		playerIs: "controller",
		targetIs: opts.what ?? { categories: ["treachery"] }
	}, opts.inDiscard ? { eventIs: { to: "encounterDiscard" } } : {}),
	/**
	* "After Abjuration prevents 2 or more damage from a single attack" (docs/phase7-wave4.md §3.20): this card prevented
	* damage — by its `preventAllDamageTo` constant or a `preventDamage` effect of its own. `fromAttack`: the damage was an
	* attack's; `atLeast`: at least that much was prevented at once.
	*/
	thisPreventsDamage: (opts = {}) => pattern("damagePrevented", { selfIs: "source" }, opts.fromAttack !== void 0 ? { fromAttack: opts.fromAttack } : {}, opts.atLeast !== void 0 ? { eventAtLeast: { amount: opts.atLeast } } : {}),
	/**
	* "When/After X is defeated". `byYou`: "after *you* defeat a minion" is the player's own doing: their identity (or an
	* event, or upgrade not on another friendly character) defeated it, **not** an ally, support or other card (RRG 1.8 "You, Your",
	* p. 49: a game function "you" perform resolves as if the identity performed it; FFG ruling January 24, 2025
	* (Change of Fortune): an event a player plays counts as the identity). An ally's attack, thwart or own ability
	* damage is the ally's, so a card that does mean "a character you control" names its own `sourceIs` (it overrides
	* this one: `{ ...on.defeated(q, { byYou: true }), sourceIs: ... }`; issue #817).
	*/
	defeated: (what, opts = {}) => {
		if (opts.byYou && opts.byAttackFrom) throw new Error("on.defeated: byYou and byAttackFrom both set sourceIs");
		return pattern("characterDefeated", asTarget(what), opts.byYou ? YOU_DEFEAT : {}, opts.byAttackFrom ? {
			fromAttack: true,
			sourceIs: opts.byAttackFrom
		} : {}, opts.withAttachment ? { targetHadAttachment: opts.withAttachment } : {}, opts.consequential !== void 0 ? { consequential: opts.consequential } : {}, opts.villainStage !== void 0 ? {
			eventAtLeast: { villainStageNumber: opts.villainStage },
			eventAtMost: { villainStageNumber: opts.villainStage }
		} : {});
	},
	/**
	* "After [X] (or an event you play) defeats a minion or side scheme" (Small but Mighty, 13001a; docs/phase7-
	* wave2.md §17.2): matches both `characterDefeated` and `schemeDefeated` by *source* — which card dealt the
	* defeating damage or removed the last threat — not by player. `on.defeated({ byYou: true })` is the
	* identity-or-extension reading of "you defeat" (an ally's defeat is not heard); this one names the card(s) itself.
	*/
	defeats: (source) => pattern(["characterDefeated", "schemeDefeated"], { sourceIs: source }),
	/**
	* "When/After [a scheme] is defeated" (a side scheme reaching 0 threat, or a scenario rule's own defeat) —
	* distinct trigger event from `defeated`, which is characters only. "When attached scheme is defeated"
	* (Followed, `cap` pack): `on.schemeDefeated("host")`.
	*/
	schemeDefeated: (what, opts = {}) => pattern("schemeDefeated", asTarget(what), opts.byYou ? YOU_DEFEAT : {}),
	/**
	* "After the last threat is removed from this scheme" (docs/phase7-wave7.md §3.34): a removal that took `what` from
	* some threat to none. The way a permanent side scheme answers reaching no threat without being defeated: RRG 1.8
	* "Permanent" (p. 32), it "cannot be defeated", so no `schemeDefeated` is announced for it (owner ruling 2026-10-05,
	* docs/phase7-wave7.md §4.1). A scheme that is defeated by the removal answers this too, after its defeat.
	*/
	lastThreatRemoved: (what) => pattern("removeThreat", asTarget(what), { requireResults: { lastThreatRemoved: 1 } }),
	/**
	* "When you remove the last threat from attached scheme" (docs/phase7-wave11.md §3.4), an interrupt: the pending
	* removal will take `what` from some threat to none (`EventPattern.removesLastThreat`), before the threat goes and so
	* before the scheme's defeat (RRG 1.8 "Interrupt", p. 25). `byYou`: the removal is yours (`playerIn` you). Use
	* `lastThreatRemoved` for the response.
	*/
	removesLastThreat: (what, opts = {}) => pattern("removeThreat", asTarget(what), { removesLastThreat: true }, opts.byYou ? { playerIn: { kind: "controller" } } : {}),
	/**
	* "After this stage is complete/completed" (Kang's stage 3 cards, docs/phase7-wave2.md §3.1) — a *different*
	* stage reacting to another stage's own completion (as opposed to `whenCompleted`, printed on the completing
	* stage itself).
	*/
	mainSchemeCompleted: (what) => pattern("mainSchemeCompleted", asTarget(what)),
	/**
	* "When this stage would be completed, remove all the threat from this stage instead" (Under Siege / The Armies of
	* Thanos, `mts` 21098b/21099b; Upgrading Adaptoids 1B, `aos` 50104b; docs/phase7-wave4.md §3.4): pair with `instead`
	* on a forced interrupt, `forcedInterrupt(on.mainSchemeCompleting("self"), instead(…))`.
	*/
	mainSchemeCompleting: (what) => pattern("mainSchemeCompleting", asTarget(what)),
	/**
	* "When an enemy would activate" (Web Binding, `sm` 27006) / "When a villain would activate" (Sinister
	* Synchronization 1B, 27100b), before the activation's attack or scheme (docs/phase7-wave5.md §3.2). `who` narrows the
	* enemy; with no villain in play the villain's step-2 activation names none, so "if no villain is in play" is
	* `on.enemyActivating()` with that condition. Cancel it with `cancelIt()`; "that minion" is `eventTarget`.
	*/
	/**
	* "After an acceleration token is placed on this scheme" (Hapless Pedestrians 1B, `sm` 27064b): `"self"` on the scheme
	* (docs/phase7-wave5.md §3.4).
	*/
	accelerationTokenPlaced: (on_) => pattern("accelerationTokenPlaced", asTarget(on_)),
	enemyActivating: (who) => pattern("enemyActivating", ...who === void 0 ? [] : [asTarget(who)]),
	/**
	* "After the last invocation counter is removed from Fireball" (`mts` 21076–21079) / "When the last lock counter is
	* removed from here" (Holding Cell, `aos` 50105a) / "After the last power counter is removed from here" (Phoenix Force):
	* counters of `counterType` removed from this card by an effect, leaving none (docs/phase7-wave4.md §3.15).
	*/
	lastCounterRemoved: (counterType) => pattern("countersRemoved", {
		selfIs: "target",
		eventIs: { counterType },
		eventAtMost: { remaining: 0 }
	}),
	/**
	* "After you place a magnet counter on this scheme" (Asteroid M, `mut_gen` 32141b, errata RRG 1.8 p. 68) / "After a
	* power counter is placed here" (Phoenix Force, `phoenix` 34002b): counters of `counterType` placed on `where` (absent:
	* any card) by an effect, or moved onto it (docs/phase7-wave6.md §3.2). Once per placement, the number placed is
	* `eventAmount` (§4.1 Q8), and the placing player `eventPlayer`. `by: "you"`: only this card's controller's
	* placements; on an encounter card "you" is whoever placed them, so leave it off there.
	*/
	countersPlaced: (counterType, where, opts = {}) => pattern("countersPlaced", { eventIs: { counterType } }, where === void 0 ? {} : asTarget(where), opts.by === "you" ? { playerIs: "controller" } : {}),
	/**
	* "When a charm counter **would be placed** on the Enchantment card in your play area" (Prime Real Estate 1B,
	* Sovereign Sorceress 2B, `tt` 55004b, 55005b; docs/phase7-wave9.md §3.55; RRG 1.8 "'Would'", p. 48): counters of
	* `counterType` are about to be placed on `where` (absent: any card) by an `addCounters` effect. Use it in an
	* interrupt: the counters are not on the card yet, `eventTarget` is the card they are bound for, `eventAmount` how
	* many, and `instead(placeThreat(eventAmount, self))` is "place 1 threat here instead" for each of them. A
	* placement that is replaced or canceled is not announced to `on.countersPlaced`. Interrupt only: "after … is
	* placed" is `on.countersPlaced`. Not heard: counters moved from another card, and counters placed as a cost.
	*/
	countersWouldBePlaced: (counterType, where) => pattern("countersPlaced", { eventIs: { counterType } }, where === void 0 ? {} : asTarget(where)),
	/**
	* "After a tough status card is discarded from Colossus" (Iron Will, Organic Steel, `mut_gen` 32004, 32006): a
	* `status` card discarded from `from` (absent: any card), by any route: a tough card used up, piercing, a stun or
	* confuse spent, an effect, a status the card can no longer have (docs/phase7-wave6.md §3.5). Once per card; several
	* discarded at once share one response window (§4.1 Q5), so an ability with no limit answers each and one that
	* exhausts its card answers once. The cause is `eventIs: { cause }` when a card cares.
	*/
	statusDiscarded: (status, from) => pattern("statusDiscarded", { eventIs: { status } }, from === void 0 ? {} : asTarget(from)),
	/**
	* "After a status card is placed on Mister Sinister" (`next_evol` 40136–40138): a status card placed on `on` (absent:
	* any character) by any route: an effect or a cost, the toughness keyword, a constant's refill (docs/phase7-wave7.md
	* §3.27). `status`: only that type (absent: any). Once per card that lands, already on the character; a give the
	* character cannot hold (it has one already, stalwart) placed nothing, so nothing is heard. Several placed at once
	* share one response window. `by: "you"`: only cards this card's controller's ability placed; never an encounter
	* card's forced ability, a keyword or a constant. The placing card is `sourceIs` when a card cares.
	*/
	statusPlaced: (on, opts = {}) => pattern("statusPlaced", opts.status === void 0 ? {} : { eventIs: { status: opts.status } }, on === void 0 ? {} : asTarget(on), opts.by === "you" ? { playerIs: "controller" } : {}),
	/**
	* "When attached enemy would gain a confused or stunned status card" (Solid Sound Constructs, `aos` 50144;
	* docs/phase7-wave9.md §3.33; RRG 1.8 "'Would'", p. 48): a status card about to be given to `who` (absent: any
	* character) by an effect (`giveStatus`, a `divide` of status cards). `statuses`: one type or several (absent:
	* any). Interrupt only, once per status card, before it is on the character: `instead(...)` or `cancelIt()` leaves
	* it ungiven (a vulnerable character is then not discarded, and "status cards given this way" does not count it);
	* otherwise it lands after the interrupt. Not heard for a card the character has no room for (it already holds
	* one, stalwart: RRG 1.8 "Status Cards", p. 41), nor for one given as a cost, by the toughness keyword or by a
	* constant. The character is `eventTarget`, the giving card `eventSource`. `by: "you"`: only cards this card's
	* controller's ability gives.
	*/
	wouldGainStatus: (who, statuses, opts = {}) => pattern("statusBeingGiven", statuses === void 0 ? {} : { eventIs: { status: statuses } }, who === void 0 ? {} : asTarget(who), opts.by === "you" ? { playerIs: "controller" } : {}),
	/**
	* "After MaGog's hit points are reset" (Jolt of Adrenaline, Surge of Aggression, `mojo` 39005, 39006): `who` (absent:
	* any character) set to its maximum hit points by `setRemainingHitPoints` (docs/phase7-wave6.md §3.67), MaGog's
	* "reset his hit points instead" with `printedHpOf`/max. Response only; a villain's next stage is not a reset.
	*/
	hitPointsReset: (who) => pattern("hitPointsReset", who === void 0 ? {} : asTarget(who)),
	/**
	* "After you attach a Frostbite upgrade to an enemy" (Hot-Headed, `iceman` 46024): an ability attached `card` to a
	* host matching `to` (absent: any host), by an `attachCard` effect, a `findCard` that attaches, or an attach cost
	* (docs/phase7-wave8.md §3.61). Response only, once per card that landed on a new host; several attached by one
	* effect share one response window. `by: "you"`: only cards this card's controller's ability attached. A card
	* played or revealed onto its own printed host is not an attach by an ability: that is `entersPlay`.
	*/
	cardAttached: (card, opts = {}) => pattern("cardAttached", { sourceIs: card }, opts.to === void 0 ? {} : asTarget(opts.to), opts.by === "you" ? { playerIs: "controller" } : {}),
	/**
	* "After the Yaka Arrow upgrade is **removed from** an enemy" (community pack `yondu-dh`, D'ast Whistlin'): `card`
	* stopped being attached to a host matching `from` (absent: any host), however it went: moved to another host,
	* returned to a hand, discarded, or taken out of play with its host (`TriggerEvent cardUnattached`). `eventSource` is
	* the card, `eventTarget` the host it left (which may itself have left play). Response only. A move between hosts is
	* heard here first, then as `on.cardAttached`.
	*/
	cardUnattached: (card, opts = {}) => pattern("cardUnattached", { sourceIs: card }, opts.from === void 0 ? {} : asTarget(opts.from)),
	/**
	* "After the Yaka Arrow upgrade is **attached to or removed from** an enemy, deal 1 damage to that enemy" (community
	* pack `yondu-dh`, D'ast Whistlin'): `on.cardAttached` and `on.cardUnattached` in one pattern, `eventTarget` the host
	* it went on or came off. A move between two matching hosts is heard twice, removed first.
	*/
	cardAttachedOrRemoved: (card, opts = {}) => pattern(["cardAttached", "cardUnattached"], { sourceIs: card }, opts.host === void 0 ? {} : asTarget(opts.host)),
	/**
	* "When a non-scenario-specific Tech attachment **would be attached** to the villain" (Fixer, `falcon` 53038;
	* docs/phase7-wave9.md §3.49; RRG 1.8 "'Would'", p. 48): `card` is about to be attached to a host matching `to`
	* (absent: any host), by its own "attach to" text as it is revealed or put into play, or by another ability's
	* `attach` effect (a boost ability's "attach this card to the villain", a search that attaches). Use it in an
	* interrupt: the card is still where it was, `eventSource` is that card and `eventTarget` the host it is bound for,
	* and `replaceAttachHost(self)` is "attach it to [this card] instead". A card whose own text sends it to another host
	* first ("Attach to Fixer. Otherwise, attach to the villain") is never bound for the villain and is not heard.
	* Interrupt only: "after you attach" is `on.cardAttached`.
	*/
	cardWouldBeAttached: (card, opts = {}) => pattern("cardAttached", { sourceIs: card }, opts.to === void 0 ? {} : asTarget(opts.to)),
	/**
	* "After you ignore the guard or patrol keyword on a minion" (Acute Control, `mut_gen` 32034) with `["guard",
	* "patrol"]`; "After you ignore the crisis icon on a scheme" (Intangible Interference, 32035) with `["crisis"]`
	* (docs/phase7-wave6.md §3.8). Heard once per card whose keyword or icon would otherwise have stopped an attack or
	* thwart a character of yours made, after that attack or thwart (§4.1 Q6); `eventTarget` is that minion or the card
	* showing the crisis icon ("that minion", "that scheme"). `"retaliate"`: a character of yours whose attack ignored
	* the attacked character's retaliate through `ignoresRetaliate` (docs/phase7-wave7.md §3.30); `eventTarget` is that
	* character.
	*/
	youIgnore: (ignored) => pattern("keywordIgnored", { eventIs: { ignored } }, { playerIs: "controller" }),
	/**
	* "When [this ally] leaves play" (Spider-Man (Hobie Brown), Ghost-Spider, `sm` 27017, 27048) with `"self"`, or "After
	* a [Web-Warrior] ally leaves play" (Web of Life and Destiny 27023) with a query; the ability's trigger kind picks
	* the window (docs/phase7-wave5.md §3.13). Leaving is any departure (defeat, discard, hand, deck, victory display,
	* removal). An interrupt sees the card still in play, with its attachments and counters, and a response sees it gone
	* (§4.1 Q17); a query's traits are the card's as it left.
	*
	* `to`: only a departure that ends there (`TriggerEvent cardLeavesPlay.to`, a zone kind or any of several). "After a
	* labor card **is added to the victory display**" (Atonement, Hercules 59001a; docs/phase7-wave10-hero-packs.md
	* H3.7) is `on.leavesPlay(query([], { trait: LABOR }), { to: "victoryDisplay" })`: a Victory X attachment whose
	* host is defeated and a Victory X uses card whose last counter is removed (RRG 1.8 "Victory X", p. 46), and never
	* the same card discarded to its deck. A card moved by a replacement ("… instead") is heard where it really went.
	*/
	leavesPlay: (who, opts = {}) => pattern("cardLeavesPlay", asTarget(who), opts.to === void 0 ? {} : { eventIs: { to: opts.to } }),
	/**
	* "When a character flips" (MojoMania 1B, `mojo` 39025b): a hero's change of form (`formChanged`, the identity as its
	* target) and a villain's or other character's flip (`cardFlipped`), both flips (RRG 1.8 "Flip", p. 20; docs/phase7-
	* wave6.md §3.59, §4 Q34). `who` (absent: any character) narrows it; "that character" is `eventTarget`. An additional
	* form change (energy or mass form) targets its form card, which is not a character, so it does not match. Both are
	* announced after the flip, which keeps the card's threat and counters, so an interrupt still reads them.
	*/
	characterFlips: (who = { categories: ["character"] }) => pattern(["formChanged", "cardFlipped"], asTarget(who)),
	/**
	* "When a character flips or leaves play, move all threat from that character to this scheme" (MojoMania 1B):
	* `characterFlips` and `leavesPlay` (a minion's defeat included) in one pattern, with `forcedInterrupt` and
	* `moveThreat(eventTarget, self)`. An interrupt to the leaving sees the card still in play, holding its threat.
	*/
	characterFlipsOrLeavesPlay: (who = { categories: ["character"] }) => pattern([
		"formChanged",
		"cardFlipped",
		"cardLeavesPlay"
	], asTarget(who)),
	/**
	* "When a player card would be placed into a discard pile from play" (Pinpoint, `ironheart` 29035): a card leaving
	* play for a player's discard pile, by any route (a defeat, a discard effect or cost, a move to the discard pile, an
	* attachment going with its host). Only player cards go there (RRG 1.8 "Discard", p. 16: a player card to its
	* owner's discard pile, an encounter card to the encounter discard pile). Event cards never match: they resolve from
	* out of play and are never in play (RRG 1.8 "In Play and Out of Play", p. 23). With `instead(...)` it is a
	* replacement (RRG 1.8 "Replacement Effect", p. 37): the leaving is cancelled and the card moves where the effects say.
	*
	* `who`: which card ("a card **you control**": `query([], { controlledBy: you })`). `by`: whose card effect
	* discards it (`TriggerEvent cardLeavesPlay.by`). `by: "encounterCard"` is "When **an encounter card effect** would
	* discard a card you control" (Front Organization, `aos` 50028): the effect of any ability on a card of an encounter
	* card type (RRG 1.8 "Card Types", p. 12), a When Revealed, a Boost or a minion's Forced Response alike. With `by`
	* the routes that are no card's effect never match: a defeat at zero hit points, whatever dealt the damage ("Defeat",
	* p. 15), an attachment going with its host ("Leaves Play", p. 27), a uses card emptied ("Uses", p. 46), the ally
	* limit, and a cost ("Cost", p. 13: the arrow "distinguishes a cost from an effect").
	*/
	playerCardDiscardedFromPlay: (opts = {}) => pattern("cardLeavesPlay", opts.who === void 0 ? {} : asTarget(opts.who), { eventIs: {
		to: "discard",
		...opts.by === void 0 ? {} : { by: opts.by }
	} }),
	/**
	* "When an encounter card effect would discard **a card you control**" in full (Front Organization, `aos` 50028;
	* docs/phase7-wave9.md §4.1 Q20 = B): a card in play (`playerCardDiscardedFromPlay`, `cardLeavesPlay`) and a card in
	* a hand or a deck (`cardBeingDiscarded`), since RRG 1.8 "Ownership and Control" (p. 31) has a player control "the
	* cards in their own out-of-play areas (such as the hand, the deck, and the discard pile)". Use it in a `would`
	* interrupt with `instead(...)`: the replaced card stays where it was, in play, in the hand or on the deck.
	*
	* `who` and `by` are `playerCardDiscardedFromPlay`'s, read the same way for both events; with `by` only a card
	* ability's effect matches, never a cost or the game's own discard. From a hand or a deck the engine announces
	* `EffectSpec discardFromHand` (a random card once it is picked) and a `moveCards` to the discard pile, one event
	* per card; "discard cards from the top of your deck until …" (`discardDeckUntil`) is not announced.
	*/
	cardYouControlDiscarded: (opts = {}) => pattern(["cardLeavesPlay", "cardBeingDiscarded"], opts.who === void 0 ? {} : asTarget(opts.who), { eventIs: {
		to: "discard",
		...opts.by === void 0 ? {} : { by: opts.by }
	} }),
	/**
	* "When a SHOW environment would be discarded" (Across the Mojoverse 1B, `mojo` 39015b; docs/phase7-wave6.md §3.66):
	* the encounter-card sibling of `playerCardDiscardedFromPlay`, a card `who` names leaving play for the encounter
	* discard pile or a scenario deck's own (RRG 1.8 "Discard", p. 16), by any route. With `forcedInterrupt` and
	* `instead(moveCards(cards(eventTarget), toScenarioDeck("show", "bottom")))` it is the replacement. An encounter
	* card discarded from out of play (a cancelled reveal) is not heard here; a card of a scenario deck with no discard
	* pile then goes to the bottom of its deck by the deck's own rule.
	*/
	encounterCardDiscardedFromPlay: (who) => pattern("cardLeavesPlay", asTarget(who), { eventIs: { to: ["encounterDiscard", "scenarioDiscard"] } }),
	/**
	* "When the attached card is defeated" on a card that attaches to a minion or a side scheme (Wrist Navigator, `sm`
	* 27189a; docs/phase7-wave5.md §3.30): a character's defeat or a scheme's, the host still attached as it opens. A
	* permanent attachment stays in play, unattached, in its controller's play area only if its script marks the ability
	* `staysWhenHostLeaves: "defeated"`; otherwise RRG 1.8 "Permanent" (p. 32) removes it from the game (#238).
	*/
	attachedCardDefeated: () => pattern(["characterDefeated", "schemeDefeated"], asTarget("host")),
	/**
	* "When you would draw or discard an encounter card from your deck" (Maze of Mirrors / Edge of Reality 1B/2B, `sm`
	* 27087b/27088b; docs/phase7-wave5.md §3.5): any player's, named with `eventPlayer`; "it" is `eventTarget`. Heard
	* after the whole draw (MC27 p. 21 FAQ). `how` narrows it to a draw or a discard.
	*/
	encounterCardFromPlayerDeck: (how) => pattern("encounterCardFromPlayerDeck", ...how ? [{ eventIs: { how } }] : []),
	/**
	* "After **a player** is dealt an encounter card" (Intelligence, `aos` 50051; docs/phase7-wave9.md §3.12): any
	* player's, named with `eventPlayer`; the facedown card is `eventTarget`. Heard for every deal (RRG 1.8 "Deal, Deal
	* an Encounter Card", p. 15): step three of the villain phase and its hazard cards, a card ability's deal (an effect
	* or a cost, a card dealt "as a facedown encounter card" included), a player deck that ran out and the card the
	* surge keyword deals (RRG 1.8 "Surge", p. 42; docs/phase7-wave9.md §4.1 Q19), heard before that card is revealed.
	* `source` narrows it. One event per card, but the cards one step or one effect dealt share one response window, so
	* step three asks once, after every card is dealt and before any is revealed. Response only; "would be dealt" is
	* another event (docs/phase7-wave9.md §3.45). "Reveal the top card of the encounter deck" is not a deal.
	*/
	aPlayerIsDealtAnEncounterCard: (source) => pattern("encounterCardDealt", ...source === void 0 ? [] : [{ eventIs: { source } }]),
	/**
	* "When **a player** would be dealt an encounter card" (Aerial Recon, `falcon` 53009; docs/phase7-wave9.md §3.45;
	* RRG 1.8 "'Would'", p. 48). Use it in a `would` interrupt: any player's deal, named with `eventPlayer`; the card
	* whose ability or surge keyword deals it is `eventSource`. The card itself is not named: it is still on the
	* encounter deck. One event and one window per card, before the card leaves the deck: step three of the villain
	* phase and its hazard cards (each player's in player order), a card effect's deal, a player deck that ran out and
	* the surge keyword's card (docs/phase7-wave9.md §4.1 Q19). `source` narrows it. `replaceTriggeringEvent(…)` is
	* "… instead": the card stays on top of the encounter deck, that player is dealt nothing by that deal and a surge
	* reveals nothing (RRG 1.8 "Replacement Effect", p. 37). Interrupt only; "after a player is dealt" is
	* `aPlayerIsDealtAnEncounterCard`. Not heard: a deal paid as a cost (RRG 1.8 "Cost", p. 13) and a named card dealt
	* "as a facedown encounter card".
	*/
	aPlayerWouldBeDealtAnEncounterCard: (source) => pattern("encounterCardBeingDealt", ...source === void 0 ? [] : [{ eventIs: { source } }]),
	/**
	* "When a card would be tucked **under your identity by a player card effect**" (Silk Sense Overload, `silk` 52028;
	* docs/phase7-wave9.md §3.40 (a); RRG 1.8 "Tuck", p. 45). Use it in a `would` interrupt: the card is `eventTarget`,
	* the card whose ability tucks it `eventSource`, and `replaceTuckHost(self)` is "tuck it under here instead".
	* `under: "yourIdentity"`: the host is an identity and its controller is this card's "you" (on an obligation, the
	* player it was given to); `"identity"`: any player's identity; absent: any host. `by`: the side of the card whose
	* effect tucks it (`TriggerEvent cardBeingTucked.by`; RRG 1.8 "Card Types", p. 12): `"playerCard"` is an identity,
	* an upgrade or a player side scheme alike, and a treachery tucking itself is an `"encounterCard"`'s. A swap with a
	* tucked card (RRG 1.8 "Swap", p. 42) is no tuck and is not heard. Interrupt only.
	*/
	cardWouldBeTucked: (opts = {}) => {
		const eventIs = {
			...opts.under === void 0 ? {} : { under: "identity" },
			...opts.by === void 0 ? {} : { by: opts.by }
		};
		return pattern("cardBeingTucked", opts.under === "yourIdentity" ? { playerIs: "controller" } : {}, Object.keys(eventIs).length > 0 ? { eventIs } : {});
	},
	/**
	* "After **a player card effect** discards this card **from under an identity**" (Hunting the Spider-Bride, `silk`
	* 52031; docs/phase7-wave9.md §3.40 (b)). Pair with `whileTucked(forcedResponse(...))`: the card answers from the
	* discard pile it went to, "that identity" is `identityOf(eventPlayer)` and the discarding card `eventSource`.
	*
	* `fromUnder: "identity"`: only from under an identity card. `by`: the side of the card whose ability discarded it,
	* **as an effect or as a cost** (`TriggerEvent tuckedCardDiscarded.by`). Owner decision §4.1 Q7 = A (provisional):
	* "a player card effect" is any discard a player card causes, so 52031 is `{ fromUnder: "identity", by:
	* "playerCard" }` and hears Cindy Moon's cost and the identity's four-card cap as well as an event's effect. `how`
	* narrows it (answer B would be `how: "effect"`): `"effect"`, `"cost"` (RRG 1.8 "Cost", p. 13), or `"rule"`, the
	* game's discard of the cards under a card that leaves play (RRG 1.8 "Tuck", p. 45), which has no `by`. A card
	* that stops being tucked without a discard (swapped, returned to a hand) is not heard. Response only.
	*/
	thisDiscardedFromUnder: (opts = {}) => pattern("tuckedCardDiscarded", { selfIs: "target" }, tuckedDiscardIs(opts)),
	/**
	* "After a card is discarded from under [a card]": the same event heard by a card in play, any tucked card's
	* discard (`eventTarget`), with the options of `thisDiscardedFromUnder`. `yours`: only from under a card that
	* speaks to this card's controller (their identity, a card they control).
	*/
	tuckedCardDiscarded: (opts = {}) => pattern("tuckedCardDiscarded", opts.yours ? { playerIs: "controller" } : {}, tuckedDiscardIs(opts)),
	/**
	* "After a card is discarded [from a hand] by an ability" (issue #922; the Hulk house rule pack's "Don't Make Me
	* Angry!"), on a card in play: each card a card's ability discards from a hand, by its effect or its cost, "that card"
	* being `eventTarget` in its discard pile and the hand's player `eventPlayer`. Not the cards spent to pay, the discard
	* down to hand size or a mulligan. `card` narrows the discarded card; `by` the side of the discarding card, `how`
	* its effect or its cost; `yours`: only from this card's controller's hand. A response only: the cards one effect or
	* cost discarded share one window, which resolves before that ability goes on. Merge it with the deck and play
	* patterns in one `on: [...]` list to give one ability one limit for every place a card is discarded from.
	*/
	cardDiscardedFromHand: (opts = {}) => pattern("cardDiscardedFromHand", opts.yours ? { playerIs: "controller" } : {}, opts.card && Object.keys(opts.card).length > 0 ? { targetIs: opts.card } : {}, opts.by || opts.how ? { eventIs: {
		...opts.by ? { by: opts.by } : {},
		...opts.how ? { how: opts.how } : {}
	} } : {}),
	/**
	* "After this card enters your hand" (Infiltration, Shapeshifter Surprise, `mut_gen` 32082-32083;
	* docs/phase7-wave6.md §3.10): however it enters a hand (drawn, searched for, returned, moved there). Pair with
	* `inHand(...)`; "you" is the player whose hand it entered.
	*/
	thisEntersYourHand: () => pattern("cardEntersHand", { selfIs: "target" }),
	/**
	* "After this card is discarded from the top of your deck" (Jackpot!, White Fox, Digging Deep, `next_evol` 40043,
	* 40057, 40060; docs/phase7-wave7.md §3.55). Pair with `inDiscard(response(...))`: the card answers from where the
	* discard left it, and "you" is the player whose deck it was. Any effect or cost that discards it from that deck
	* counts, whoever's card it is (§4.1 Q31); a discard from hand or from play does not. The cards one effect discards
	* share one response window.
	*
	* When it was the deck's last card the deck has already reset with it shuffled in (RRG 1.8 "Player Deck", p. 33),
	* and the response resolves on it there (§4.1 Q33): `moveCards(self, "hand")` takes it from the new deck. `unless:
	* "deckReset"` is for "shuffle it back into your deck", which the reset has then already done (MC40 p. 21), so the
	* response is not offered.
	*/
	thisDiscardedFromYourDeck: (opts = {}) => pattern("cardDiscardedFromDeck", { selfIs: "target" }, opts.unless === "deckReset" ? { eventIs: { at: "discard" } } : {}),
	/**
	* "After you discard a card from the top of your deck" (The Painted Lady, `next_evol` 40045; docs/phase7-wave7.md
	* §3.55), on a card in play: each card discarded from its controller's deck, by any card's effect or cost (§4.1
	* Q31). "That card" is `eventTarget`, in the discard pile, or in the new deck when its discard emptied the deck.
	* Once another response has moved that card (its own "add it to your hand") a response whose every part acts on that
	* card is no longer offered for it; one that does something else ("draw 1 card") still is (issue #928). Nothing to
	* mark: the engine reads it from the effects.
	*/
	youDiscardFromYourDeck: () => pattern("cardDiscardedFromDeck", { playerIs: "controller" }),
	/**
	* "After any number of cards are discarded from the top of a player's deck" (Skrull Business, `cw` 56056;
	* docs/phase7-wave10-box-heroes.md B3.3), on a card in play: the cards one effect or one cost discarded from any
	* player's deck, answered once for all of them (`EventPattern.together`; RRG 1.8 "Triggering Condition", p. 45).
	* "Those cards" are `eventTargetsTogether`, and the deck's player is `eventPlayer`. Every discard off the top of a
	* player's deck counts, by any card's effect or cost; a discard from a hand, from play or from the encounter deck
	* does not. The card whose discard emptied the deck is read in the new deck, as for `youDiscardFromYourDeck`.
	*
	* → `stillCountedByDiscarder(forcedResponse(on.aPlayerDiscardsFromTheirDeck(), tuckCards(cards(
	* eventTargetsTogether), self, true)))`.
	*/
	aPlayerDiscardsFromTheirDeck: () => pattern("cardDiscardedFromDeck", { together: true }),
	/**
	* "After a [card] is discarded from the top of the encounter deck" (Serpent Solutions, `falcon` 53031;
	* docs/phase7-wave9.md §3.43 (b)): each card an effect or a cost discards off the top of an encounter deck, by any
	* card: `discardEncounterCards`, `discardEncounterUntil`, a `discardTopOfEncounterDeckCost` or
	* `encounterLookDiscardCost` cost, a `moveCards` from the deck. Not a boost card discarded after an activation, which
	* leaves play (RRG 1.8 "Boost, Boost Icon", p. 11). `card` narrows the discarded card ("a Serpent Society minion"),
	* which is `eventTarget` ("that minion"); `how` and `by` narrow the cause ("a player card's cost"). There is no
	* `eventPlayer`: the deck is no player's.
	*
	* A response only, on a card in play. The cards one effect or cost discarded share one response window (RRG 1.8
	* "Triggering Condition", p. 45), which resolves before the discarding ability's next effect, or before its effects
	* for a cost. A card the response moves is no longer among that ability's cards "discarded this way" (wave 7 §4.1
	* Q32), and no response whose every part needs it is offered for it (issue #928). The card whose discard emptied
	* the deck is in the new deck when the response resolves (RRG 1.8 "Encounter Deck", p. 17), and is taken from there.
	*/
	/**
	* "When a card is put into Damnation from a player's deck" (Exposing Intentions, community pack `mephisto-nep` 14):
	* `on.cardPutIntoScenarioArea("Damnation", { from: "deck" })`. One event per card, heard after the move (engine
	* `TriggerEvent cardPutIntoScenarioArea`); `eventTarget` is the card, `eventPlayer` the player whose zone it left
	* (else its owner), so "put 1 additional card into Damnation from that player's deck" is
	* `moveCards(topOfDeck(1, eventPlayer), { scenarioArea: "Damnation" }, undefined, { facedown: true })`. That card is
	* announced too: to stop a loop, narrow the pattern with `notFromSelf` (the event's source is not this card).
	*/
	cardPutIntoScenarioArea: (area, opts = {}) => pattern("cardPutIntoScenarioArea", area !== void 0 || opts.from !== void 0 ? { eventIs: {
		...area !== void 0 ? { area } : {},
		...opts.from !== void 0 ? { from: opts.from } : {}
	} } : {}, opts.notFromSelf ? { sourceIs: { not: { self: true } } } : {}),
	discardedFromEncounterDeck: (card = {}, opts = {}) => pattern("cardDiscardedFromDeck", Object.keys(card).length > 0 ? { targetIs: card } : {}, { eventIs: {
		deck: "encounter",
		...opts.how ? { how: opts.how } : {},
		...opts.by ? { by: opts.by } : {}
	} }),
	/**
	* "After you resolve [card]'s '[Name]' ability" (Talon Line, `falcon` 53012: "After you resolve Falcon's
	* 'Eagle-Eyed' ability"; docs/phase7-wave9.md §3.43 (c)): the ability with that id resolved, its controller being
	* "you". The slots that ability holds once it has resolved, what its costs and its effects bound among them, are this
	* ability's as `moment.<slot>`: "the discarded card" of a `discardTopOfEncounterDeckCost(1, "discarded")` or of a
	* `discardEncounterCards(1, { bind: "discarded" })` is `chosen("moment.discarded")`, read where the card now is
	* (`boostIcons`, `starIcons`). A card a response to its discard took away is still in that set here. Vars are not
	* handed over.
	*/
	youResolveAbility: (abilityId) => pattern("abilityResolved", { playerIs: "controller" }, { eventIs: { abilityId } }),
	/**
	* "After you resolve a boost card during [enemy]'s activation" (Mysterio I–III, `sm` 27084–27086; docs/phase7-wave5.md
	* §3.5): after its Boost ability and its icon count, before it is discarded. "That card" is `eventTarget`, "you"
	* `eventPlayer`.
	*/
	boostCardResolved: (during) => pattern("boostCardResolved", asSource(during)),
	/**
	* "After [an attacking enemy] is given a facedown boost card" (Up, Up, and Away, `falcon` 53005;
	* docs/phase7-wave9.md §3.44): each facedown boost card given, one event and one response window per card: the
	* activation's own, each additional one, and one a card ability gives. `activation: "attack"` is "an attacking
	* enemy", `"scheme"` a scheming one; left out, any boost card, one given outside an activation included. `to`
	* narrows who is given it ("the villain"); `againstYou`: the activation is against you. "That card" is
	* `eventTarget`, facedown: look at it with `lookAt` or `lookAtAndRearrange`, never narrow the pattern by it. The
	* enemy is `eventSource`.
	*
	* A response only. During its own activation an enemy is given its boost cards one at a time, each window resolved
	* before the next card leaves the deck. A second copy may answer the same boost card (RRG 1.8 "Triggering
	* Condition", p. 45); once a swap has put another card in its place, `eventTarget` is that card.
	*/
	boostCardGiven: (opts = {}) => pattern("boostCardGiven", opts.to !== void 0 ? asSource(opts.to) : {}, opts.activation ? { activation: opts.activation } : {}, opts.againstYou ? { playerIs: "controller" } : {}),
	/**
	* "When an enemy **would be given** a facedown boost card" (Public Support 60163b, `fne`;
	* docs/phase7-wave11-scenarios.md E23; RRG 1.8 "'Would'", p. 48). Use it in a `would` interrupt: one event and one
	* window per card, before it is given: an activation's own boost card and each additional one, and one a card
	* ability gives (`giveBoostCard`). The holder is `eventSource`; `to` narrows it (an enemy is `query(["villain",
	* "minion"])`: a card ability may give one to an identity). `activation` and `againstYou` read the holder's
	* activation in progress, as `boostCardGiven`'s do. A named card (`giveBoostCard(…, { card })`) is `eventTarget`;
	* a card off the encounter deck is not named, still on the deck. `replaceTriggeringEvent(…)` (`instead`) is
	* "… instead": nothing is given. Interrupt only: after the card is given is `boostCardGiven`. Not heard: a boost card
	* given as a cost, a defeated card given to the enemy leader, a villainous character's basic power's.
	*/
	boostCardWouldBeGiven: (opts = {}) => pattern("boostCardBeingGiven", opts.to !== void 0 ? asSource(opts.to) : {}, opts.activation ? { activation: opts.activation } : {}, opts.againstYou ? { playerIs: "controller" } : {}),
	/** "After your deck runs out of cards" (Soul World, `mts` 21033; docs/phase7-wave4.md §3.11): your deck reset. */
	yourDeckRunsOut: () => pattern("deckRanOut", {
		playerIs: "controller",
		eventIs: { deck: "player" }
	}),
	/** "After a player resets their deck" (Universal Church of Truth, 21068): any player's; name them with `eventPlayer`. */
	aPlayerResetsTheirDeck: () => pattern("deckRanOut", { eventIs: { deck: "player" } }),
	/** "After the infinity stone deck runs out" (Thanos I–III, 21111–21113): a scenario deck by name. */
	scenarioDeckRunsOut: (name) => pattern("deckRanOut", { eventIs: {
		deck: "scenario",
		name
	} }),
	/**
	* "After the encounter deck resets" (Wheel of Genres, `mojo` 39026a; docs/phase7-wave6.md §3.60): the encounter deck
	* emptied and its discard pile was shuffled into a new one, with the acceleration token already placed (RRG 1.8
	* "Encounter Deck", p. 17). Any encounter deck by default; `deckId` narrows it to one villain's deck in a scenario
	* with several (The Wrecking Crew).
	*/
	encounterDeckResets: (deckId) => pattern("deckRanOut", { eventIs: {
		deck: "encounter",
		...deckId === void 0 ? {} : { deckId }
	} }),
	/**
	* "After Loki is swapped with a set-aside Loki villain" (Loki's Cape, `mts` 21172): the `villainSwapped` event
	* `EffectSpec swapVillain` announces (docs/phase7-wave4.md §3.7; `packages/engine/src/villain-swap.test.ts`'s own
	* `villainSwapped` trigger). There is only ever one villain in play whenever this fires, so no `Who` scope is
	* needed to say which one — the same reading `on.mainSchemeCompleted` gives a scenario with one main scheme.
	*/
	villainSwapped: () => pattern("villainSwapped"),
	/**
	* "When **you** choose the 'Avoid' effect or the 'Trip' effect on a Trap! card" (`TriggerEvent optionChoosing`): a
	* player chose an option of a "choose one" whose `tag` is one of `tags`, on an ability of a card `source` matches
	* (any card when absent). Written with `forcedInterrupt`, it resolves after the choice and before the option (RRG
	* 1.8 "Interrupt", p. 25). `anyPlayer`: "when **a player** chooses …".
	*/
	optionChosen: (tags, opts = {}) => pattern("optionChoosing", opts.anyPlayer ? {} : { playerIs: "controller" }, { eventIs: { tag: tags } }, opts.source ? { sourceIs: opts.source } : {}),
	/**
	* "After **you** resolve [a named procedure or ability]": the moment a script raises with `raiseMoment(name, player)`
	* (docs/phase7-wave8.md §3.39), "you" being the player it was raised for. "Forced Response: After you resolve a
	* mission attempt" is `forcedResponse(on.moment("missionAttempt"), …)`. `anyPlayer`: "after **a player** resolves
	* …", named in the effects with `eventPlayer`. Narrow the raising card with `sourceIs` when the text names it.
	*/
	moment: (name, opts = {}) => pattern("momentRaised", opts.anyPlayer ? {} : { playerIs: "controller" }, { eventIs: { name } }),
	/**
	* "If Loki, God of Lies is defeated, all players in all groups win the game." (`tt` 55027b; docs/phase7-wave9.md
	* §3.66): the pod's shared villain has no hit points left, answered once nothing is resolving.
	* `forcedResponse(on.sharedVillainDefeated(), endGame("win"))`, on the neutral villain's own card.
	*/
	sharedVillainDefeated: () => pattern("momentRaised", { eventIs: { name: POD_MOMENT.sharedVillainDefeated } }),
	/**
	* The pod's shared villain flipped (MC55 p. 20), after its new face's When Revealed has resolved. That face's own
	* `whenRevealed` ability is the card's text; this is for another card that answers the flip.
	*/
	sharedVillainFlipped: () => pattern("momentRaised", { eventIs: { name: POD_MOMENT.sharedVillainFlipped } }),
	/**
	* "If this stage is completed, the players lose the game." (Worlds Collide, `tt` 55028b; docs/phase7-wave9.md §3.66,
	* §4.1 Q9 = A): the pod has lost to its shared scheme. Raised at once when the scheme is completed outside the player
	* phase, and at the end of a player phase it was completed in, unless the shared villain was defeated first (MC55
	* p. 21). `forcedResponse(on.sharedSchemeCompleted(), endGame("loss"))`, on the neutral scheme's own card.
	*/
	sharedSchemeCompleted: () => pattern("momentRaised", { eventIs: { name: POD_MOMENT.sharedSchemeCompleted } }),
	/** "After you change to this form". */
	youChangeForm: () => pattern("formChanged", { playerIs: "controller" }),
	/**
	* "After **a player** changes to [hero/alter-ego] form" (Taskmaster I–III, 04093–04095) — no `playerIs` scope, so
	* this is "a player", not "you" (`on.youChangeForm`'s own hardcoded scope). Name them with `eventPlayer`.
	*
	* `fromTrait`: the identity had that trait just before the change, on the face it left, printed or granted ("After a
	* MUTANT alter-ego changes into hero form", Moira MacTaggert, `rogue` 38018; docs/phase7-wave6.md §3.56). It emits a
	* `targetIs` trait clause, which a `formChanged` event answers from its `fromTraits`.
	*/
	playerChangesForm: (to, opts = {}) => pattern("formChanged", { eventIs: {
		to,
		change: "identity"
	} }, opts.fromTrait !== void 0 ? { targetIs: { trait: opts.fromTrait } } : {}),
	/**
	* "After you change to this form" printed on an **identity face** whose player also has additional forms (Spectrum,
	* Vision): the hero/alter-ego change only, never an energy or mass form change (docs/phase7-wave4.md §3.1). Plain
	* `youChangeForm` hears both, which is what "After you change form" (Moxie) means (RRG 1.8 "Form, Change Form", p. 21).
	*/
	youChangeIdentityForm: () => pattern("formChanged", {
		playerIs: "controller",
		eventIs: { change: "identity" }
	}),
	/**
	* "**Interrupt**: When you change to hero form, …" (Illyana Rasputin, `aoa` 45030b): your identity's hero/alter-ego
	* change, heard before the identity turns (`formChanging`), while the face being left is still the one showing. `to`
	* narrows it to one direction. Interrupts only; "After you change form" is `youChangeForm` / `youChangeIdentityForm`.
	*/
	youWouldChangeIdentityForm: (to) => pattern("formChanging", { playerIs: "controller" }, to ? { eventIs: { to } } : {}),
	/**
	* "After you change to this energy form" / "After you change to this mass form" printed on the form card itself (Gamma,
	* Dense): an additional form change that turned this card's face up (docs/phase7-wave4.md §3.1).
	*/
	youChangeToThisForm: () => pattern("formChanged", {
		playerIs: "controller",
		selfIs: "target",
		eventIs: { change: "additional" }
	}),
	/** "After you change energy forms" / "After you change mass form" (Density Control, `vision` 26007): any change of that type. */
	youChangeAdditionalForm: (formType) => pattern("formChanged", {
		playerIs: "controller",
		eventIs: {
			change: "additional",
			formType
		}
	}),
	/** "After your turn begins" (Quinjet, `cap` pack). */
	yourTurnBegins: () => pattern("turnStarted", { playerIs: "controller" }),
	/**
	* "After you ready your cards at the end of the player phase" (Web-Sling, `spider-punisher-tw`; #890 item 1): the
	* cards the step readied are slot `readied.cards`, so "for each 2 upgrades you readied this way" counts
	* `countOf(query("upgrade", { inSlot: "readied.cards" }))`.
	*/
	yourCardsReadiedAtPhaseEnd: () => pattern("endPhaseCardsReadied", { playerIs: "controller" }),
	/**
	* "After you use a basic power" (Quicksilver's Super Speed, Captain Marvel ally 04032, Rapid Growth; docs/phase7-
	* wave2.md §3.11). The engine's `EventPattern` has no field to narrow by *which* power (attack/thwart/defense/
	* recover) — every wave 2 card needing this reacts to any basic power, so no filter is needed today; a future
	* card that needs one is a `game-rules-architect` follow-up (`TriggerEventBody.basicPowerUsed`'s `power` field
	* would need to be exposed on `EventPattern`).
	*/
	basicPowerUsed: (who) => pattern("basicPowerUsed", asTarget(who)),
	/**
	* "When you use one of your hero's basic powers (THW, ATK, or DEF)" (Rapid Growth 13005, Venom's Pistol;
	* docs/phase7-wave2.md §17.4) — the *interrupt* twin of `basicPowerUsed`, pushed before the power's own value is
	* read, which is what "get +N to that power for this use" (`modifyBasicPower`) needs to precede. `power` narrows
	* to one named power ("your basic ATK") via `eventIs`; omit it for "one of … (THW, ATK, or DEF)", which reacts to
	* any power — a Hero Interrupt never sees `"recover"`, which is an alter-ego power.
	*/
	basicPowerUsing: (who, opts = {}) => pattern("basicPowerUsing", asTarget(who), opts.power ? { eventIs: { power: opts.power } } : {}),
	/**
	* "When you make a basic recovery" (Death Factor, 35030; docs/phase7-wave6.md §3.40): the recovery's healing, so
	* `instead(...)` on it is "… instead of healing damage" — the identity still exhausts and has still recovered
	* (§4.1 Q20; "after you recover" is `basicPowerUsed` narrowed to `power: "recover"`).
	*/
	basicRecovery: (who) => pattern("basicRecovery", asTarget(who)),
	/**
	* "When attached character would … thwart, or attack" (Tangled Up, `cw` 56181; docs/phase7-wave10.md §3.21) →
	* `forcedInterrupt(on.characterWouldAct("host"), instead(discard(self)))`. One point for a player
	* character's attack or thwart however it is made: a basic attack or thwart of that character, or an attack- or
	* thwart-labeled ability of the player whose identity it is (an event included), announced once its costs are paid
	* and before anything of it resolves. `instead(...)` replaces the whole use: nothing is dealt or removed, the
	* character has not attacked or thwarted, and what was paid stays paid (the character exhausted, the event
	* discarded). `act` narrows it to one of the two. A stunned attack or a confused thwart does not reach it (the
	* status card is discarded first), and neither does a defense, a recovery, or an attack or thwart an unlabeled
	* effect has a character make. The "would scheme" third of the sentence is an enemy's, on `on.enemySchemes`.
	*/
	characterWouldAct: (who, opts = {}) => pattern("characterWouldAct", asTarget(who), opts.act ? { eventIs: { act: opts.act } } : {}),
	/** "When attached character would ready" (Frozen in Time; docs/phase7-wave2.md §3.11). */
	cardReadying: (what) => pattern("cardReadying", asTarget(what)),
	/**
	* "Hero Response: After you ready Quicksilver, ready this card." (Friction Resistance, `qsv` 14009): the "-ed"
	* twin of `cardReadying`, an announcement pushed only once a ready actually happens (a "cannot ready" rule in
	* play, or a card already ready, announces nothing — docs/phase7-wave2.md §21). The readied card is the event's
	* own target, matching `cardReadying`; "after **you** ready X" is said by the query's own `controller: "you"`.
	*/
	cardReadied: (what) => pattern("cardReadied", asTarget(what)),
	/** "When boost icons on an encounter card would be counted" (Chaos Control, Crest; docs/phase7-wave2.md §3.6). */
	boostIconsCounted: () => pattern("boostIconsCounting", {}),
	/**
	* "When/After you spend this card [to play X]" (docs/phase7-wave2.md §12) — a card spent from hand as a resource.
	* `toPlay` narrows it to paying for a card being played that matches ("to play an Attack event", "to play an
	* ally"); an ability's cost or an effect's "spend X resources" never matches it. Works from the discard pile: the
	* engine keeps the spent card's own ability on this event live while it resolves (RRG 1.8 "Resource Card", p. 37).
	* "For a player" / "that player" is `PlayerRef { kind: "eventPlayer" }`.
	*/
	youSpendThis: (opts = {}) => pattern("resourcesSpent", {
		selfIs: "source",
		playerIs: "controller"
	}, opts.toPlay ? {
		targetIs: opts.toPlay,
		eventIs: { purpose: "playCard" }
	} : {}),
	/**
	* "After [a player] generates any number of resources" (docs/phase7-wave5.md §3.25), once per payment per player who
	* generated at least 1; the number generated is `eventAmount`, the player `eventPlayer`. `by: "engaged"`: "the
	* engaged player" (M.O.R.B.I.U.S., `spdr` 31027 errata, RRG 1.8 p. 68), the player this card is engaged with;
	* `by: "you"`: this card's controller (or, on an encounter card, its "you"); absent: any player.
	*/
	resourcesGenerated: (opts = {}) => pattern("resourcesGenerated", opts.by === "you" ? { playerIs: "controller" } : {}, opts.by === "engaged" ? { playerIn: {
		kind: "engagedWith",
		of: { kind: "self" }
	} } : {})
};
/** Interrupt wording: `heroInterrupt(when.villainAttacks({ againstYou: true }), …)`. */
var when = on;
/** Response wording: `forcedResponse(after.entersPlay("self"), …)`. */
var after = on;
// ../cards/src/dsl/validate.ts
/**
* Opts one ability out of `checkLabels`'s "an attack effect belongs to an (attack)-labeled ability" rule.
*
* The rule holds for almost every Core and wave 1 card: a stunned identity cancels a labeled ability's attack
* outright, so the engine needs the label to know what a stun touches. **Dance of Death** is the documented
* exception: it prints no "(attack)" label at all, and FAQ "Dance of Death (#4)" (RRG 1.8 p. 59) rules that its
* first sentence "defines each damage-dealing effect ... as an individual attack" anyway, with a stun cancelling
* only the first of the three. `dsl/validate.ts` cannot tell that apart from a card that simply forgot its label,
* so the opt-out must be requested by name, with a citation, right where the ability is defined, never a blanket
* relaxation of the check.
*
* The opt-out is plain data (`AbilityDefinition.unlabeledAttack`, ignored by the engine), so it survives a JSON round
* trip: a pack's built `abilities.json` validates the same as its source.
*
* Use only when a card's own text (or an FAQ ruling on it) makes an unlabeled attack effect correct; every other
* ability with an `attack` effect must still carry `{ label: "attack" }`.
*/
function allowUnlabeledAttack(definition, reason) {
	if (!reason.citation.trim()) throw new Error("allowUnlabeledAttack needs a citation");
	return {
		...definition,
		unlabeledAttack: { citation: reason.citation }
	};
}
var hasUnlabeledAttackOptOut = (definition) => typeof definition.unlabeledAttack?.citation === "string" && definition.unlabeledAttack.citation.trim() !== "";
/**
* Shape validation for compiled abilities. The engine trusts its registry, so
* authoring mistakes that TypeScript can't see are caught here, when a card
* module is defined:
* - the definition is plain JSON (no `undefined`, functions, NaN);
* - triggers are well formed (interrupts/responses have a pattern, constants have no effects);
* - "(attack)"/"(thwart)" labels have a matching attack/thwart effect;
* - every slot or var an effect reads was bound earlier (by a cost, a choice, or a `bind`).
*/
function validateDefinition(definition) {
	const problems = [];
	checkPlain(definition, "definition", problems);
	checkTrigger(definition, problems);
	checkLabels(definition, problems);
	checkBoostCards(definition, problems);
	checkMoments(definition, problems);
	checkEncounterDeckDiscard(definition, problems);
	checkSchemeDivert(definition, problems);
	checkCardTotals(definition, problems);
	checkFinds(definition, problems);
	checkPreparations(definition, problems);
	checkBorrowedBoosts(definition, problems);
	checkTaggedAbilities(definition, problems);
	checkAttackPrevention(definition, problems);
	checkRearranges(definition, problems);
	checkRandomPicks(definition, "definition", problems);
	checkEncounterTopIcons(definition, "definition", problems);
	checkHiddenPiles(definition, problems);
	checkCampaignLogReads(definition, "definition", problems);
	checkPlays(definition, problems);
	checkNextCardCost(definition, problems);
	checkOwnerZones(definition, "definition", problems);
	checkCollectionSearches(definition, "definition", problems);
	checkTuckReplacement(definition, problems);
	checkAttachReplacement(definition, problems);
	checkLeaveReplacement(definition, problems);
	checkBoostCardDestination(definition, problems);
	checkTraitReveal(definition, problems);
	checkAttackUsedAtk(definition, problems);
	checkAttackKeywordLoss(definition, "definition", problems);
	checkCounterDivision(definition, problems);
	checkSpendX(definition, problems);
	checkFacedownAreaMoves(definition, problems);
	checkStatMultipliers(definition, problems);
	checkPod(definition, problems);
	checkCompetitiveOnly(definition.effects, false, problems);
	checkCost(definition, problems);
	checkAttackCostRules(definition, problems);
	checkSharedCostRules(definition, problems);
	checkScaled(definition, "definition", problems);
	checkBindings(definition, problems);
	return problems;
}
/**
* `RuleSpec costsPayableByAnyPlayer` (docs/phase7-wave10-hero-packs.md H3.19): the rule names the cards whose
* abilities' costs any player may help pay. A query with no clause matches every card in play, which would open every cost on
* the table to every player; no card prints that, so the slip (`costsPayableByAnyPlayer({})`) is rejected.
*/
function checkSharedCostRules(definition, problems) {
	const trigger = definition.trigger;
	if (trigger.kind !== "constant") return;
	for (const rule of trigger.rules ?? []) {
		if (rule.kind !== "costsPayableByAnyPlayer") continue;
		if (Object.keys(rule.card).length === 0) problems.push("costsPayableByAnyPlayer: the rule names the card whose costs are shared (default: the attached card); an empty query names every card in play");
	}
}
/**
* `RuleSpec additionalAttackCost` (docs/phase7-wave10-hero-packs.md H3.16): the cost is paid in a step of its own as
* the attack is made (engine `attack-cost.ts`), where only a discard of a fixed number of cards from hand is asked
* and paid. Resources, a pick among cards in play and every other cost part have no way to be asked there.
*/
function checkAttackCostRules(definition, problems) {
	const trigger = definition.trigger;
	if (trigger.kind !== "constant") return;
	for (const rule of trigger.rules ?? []) {
		if (rule.kind !== "additionalAttackCost") continue;
		const parts = Object.keys(rule.cost);
		const discard = rule.cost.discardFromHand;
		if (parts.length !== 1 || !discard) {
			problems.push("additionalAttackCost: the cost is a discard from hand (discardFromHandCost(n, n)); nothing else is paid as an attack is made");
			continue;
		}
		if (!Number.isInteger(discard.min) || discard.min < 1 || discard.max !== discard.min) problems.push("additionalAttackCost: the discard is of a fixed number of cards, at least 1 (min equal to max)");
		if (discard.bind !== void 0 || discard.combined !== void 0) problems.push("additionalAttackCost: the discard has no bind and no combined threshold (nothing reads them)");
	}
}
/**
* `giveBoostCard` is a boost card dealt *outside* an activation, waiting facedown for the enemy's next one (RRG 1.8
* "Boost, Boost Icon", p. 11). Inside a Boost ability the printed shape is always "1 additional boost card for this
* activation", which is `modifyAttack({ extraBoostCards })`; the two would resolve differently when the Boost ability
* belongs to a minion's activation, so the likely slip is rejected. The exception is a Boost that names the enemy
* receiving the card (anything but the bare default `theVillain`, which `giveBoostCard()` also produces): "Give Magneto a
* tough status card and a facedown boost card" (M-Type Sentinel, `mut_gen` 32146) gives it to Magneto whichever enemy is
* activating. A constant count below 1 gives nothing.
*/
function checkBoostCards(definition, problems) {
	for (const effect of allEffects(definition.effects)) {
		if (effect.kind !== "giveBoostCard") continue;
		if (definition.trigger.kind === "boost" && effect.enemy.kind === "villain") problems.push("giveBoostCard deals a facedown boost card outside an activation; inside a Boost ability use modifyAttack({ extraBoostCards }) for \"for this activation\"");
		if (effect.count?.kind === "const" && (!Number.isInteger(effect.count.value) || effect.count.value < 1)) problems.push("giveBoostCard: a constant count must be a whole number of at least 1");
		if (effect.card && effect.count) problems.push("giveBoostCard: a chosen card is given once; drop count");
	}
}
/**
* A named moment (docs/phase7-wave8.md §3.39): the name is all that ties `raiseMoment` to the abilities answering it,
* so a raise with no name, or a pattern hearing `momentRaised` without naming one (it would answer every moment any
* card raises), is an authoring slip. So is an interrupt on one: the engine gives a moment a response window only.
*/
function checkMoments(definition, problems) {
	for (const effect of allEffects(definition.effects)) if (effect.kind === "raiseMoment" && effect.name.trim() === "") problems.push("raiseMoment: a moment needs a name");
	const trigger = definition.trigger;
	if (trigger.kind !== "interrupt" && trigger.kind !== "response" || !trigger.on) return;
	if (!namesItsMoment(trigger.on)) problems.push("a pattern on momentRaised must name its moment: use on.moment(name)");
	if (trigger.kind === "interrupt" && kindsOfPattern(trigger.on).includes("momentRaised")) problems.push("an interrupt cannot answer momentRaised: a raised moment has already happened; use a response");
}
/**
* The pod's shared villain and scheme (docs/phase7-wave9.md §3.66): threat on the shared scheme names which of the two
* ways of MC55 p. 21 placed it, damage to the shared villain names none, and a constant amount is a whole number of at
* least 1 (an amount of 0 is never sent).
*/
function checkPod(definition, problems) {
	for (const effect of allEffects(definition.effects)) {
		if (effect.kind !== "sharedEvent") continue;
		if (effect.event === "schemeThreatPlaced" && effect.cause === void 0) problems.push("sharedEvent: threat on the shared scheme names its cause; use placeThreatOnSharedScheme");
		if (effect.event === "villainDamaged" && effect.cause !== void 0) problems.push("sharedEvent: damage to the shared villain has no cause");
		if (effect.amount.kind === "const" && (!Number.isInteger(effect.amount.value) || effect.amount.value < 1)) problems.push("sharedEvent: a constant amount must be a whole number of at least 1");
	}
}
/**
* `competitiveOnly` stands for printed text a cooperative game never resolves (docs/phase7-wave10.md §3.4), so it sits
* only where the game mode has already been asked: in the `then` of an `if` on `inCompetitiveMode()` (or the
* `otherwise` of one on the cooperative mode), at any depth. Anywhere else a cooperative game would reach it and
* silently do nothing. It carries the printed sentence, which is what lists it.
*/
function checkCompetitiveOnly(effects, competitive, problems) {
	for (const effect of effects) {
		if (effect.kind === "competitiveOnly") {
			if (effect.text.trim() === "") problems.push("competitiveOnly: give the printed text it stands for");
			if (!competitive) problems.push("competitiveOnly: only in the competitive branch of an if on inCompetitiveMode()");
		}
		if (effect.kind === "if" && effect.condition.kind === "gameMode") {
			const whenTrue = effect.condition.is === "competitive";
			checkCompetitiveOnly(effect.then, competitive || whenTrue, problems);
			checkCompetitiveOnly(effect.otherwise ?? [], competitive || !whenTrue, problems);
			continue;
		}
		for (const list of nestedLists(effect)) checkCompetitiveOnly(list, competitive, problems);
	}
}
/**
* "After a card is discarded from the top of the encounter deck" (docs/phase7-wave9.md §3.43 (b)): the engine gives it
* a response window only, the deck is no player's (so `playerIs` never matches), and no card answers its own discard
* from an encounter deck (`inDiscard` is a player deck's).
*/
function checkEncounterDeckDiscard(definition, problems) {
	const trigger = definition.trigger;
	if (trigger.kind !== "interrupt" && trigger.kind !== "response" || !trigger.on) return;
	if (!hearsEncounterDeckDiscard(trigger.on)) return;
	const told = "a pattern on a discard from the encounter deck";
	if (trigger.kind === "interrupt") problems.push(`${told} is a response: the card has already been discarded`);
	if (trigger.on.playerIs !== void 0) problems.push(`${told} cannot ask playerIs: the deck is no player's`);
	if (definition.activeIn === "discard") problems.push(`${told} is heard by a card in play: inDiscard answers a player deck's discard only`);
}
var kindsOfPattern = (pattern) => typeof pattern.on === "string" ? [pattern.on] : pattern.on;
/** Whether a pattern that hears `momentRaised` names the moment, itself or in each alternative that hears it. */
function namesItsMoment(pattern) {
	if (!kindsOfPattern(pattern).includes("momentRaised")) return true;
	const name = pattern.eventIs?.name;
	if (typeof name === "string" ? name !== "" : name !== void 0 && name.length > 0) return true;
	return pattern.anyOf !== void 0 && pattern.anyOf.length > 0 && pattern.anyOf.every(namesItsMoment);
}
/** Cost shapes TypeScript can't see. */
function checkCost(definition, problems) {
	const cost = definition.cost;
	if (!cost) return;
	for (const variant of costVariants(cost)) checkCostShape(variant, problems);
	const looks = [
		cost,
		...cost.either ?? [],
		...cost.conditional ? [cost.conditional.then, cost.conditional.else] : []
	];
	if (definition.trigger.kind === "resource" && looks.some((part) => part.encounterLookDiscard)) problems.push("cost encounterLookDiscard: not on a resource ability");
	if (definition.trigger.kind === "resource" && looks.some((part) => part.discardFromEncounterDeck)) problems.push("cost discardFromEncounterDeck: not on a resource ability");
	if (definition.trigger.kind === "resource" && looks.some((part) => part.enemyAttack)) problems.push("cost enemyAttack: not on a resource ability");
	if (definition.trigger.kind === "resource" && looks.some((part) => part.resolveAbility)) problems.push("cost resolveAbility: not on a resource ability");
	if (definition.trigger.kind === "resource" && looks.some((part) => part.changeForm !== void 0)) problems.push("cost changeForm: not on a resource ability");
	if (looks.some((part) => part.changeFormFolded !== void 0)) problems.push("cost changeFormFolded: the engine's own marker, never scripted");
	if (definition.trigger.kind !== "action" && looks.some((part) => part.dealEncounterCardsTo)) problems.push("cost dealEncounterCardsTo: only on an action (a window cannot ask which player is dealt the card)");
	if (definition.trigger.kind !== "action" && looks.some((part) => part.healCharacter)) problems.push("cost healCharacter: only on an action (a window cannot ask which character is healed)");
	if (definition.trigger.kind !== "action" && looks.some((part) => part.chooseTarget)) problems.push("cost chooseTarget: only on an action (a window cannot ask which card is chosen)");
	for (const part of looks) {
		if (!part.damageSelfUnpreventable) continue;
		if (part.damageSelf === void 0) problems.push("cost damageSelfUnpreventable: needs damageSelf");
		else if (typeof part.damageSelf === "object" && "choose" in part.damageSelf) problems.push("cost damageSelfUnpreventable: not with a chosen damageSelf amount");
	}
	for (const part of looks) {
		const each = part.eachPlayer;
		if (!each) continue;
		if (!each.exhaustIdentity && each.damageSelf === void 0) problems.push("cost eachPlayer: needs exhaustIdentity or damageSelf");
		if (each.damageSelf !== void 0 && (!Number.isInteger(each.damageSelf) || each.damageSelf < 1)) problems.push("cost eachPlayer: damageSelf must be a whole number of at least 1");
		if (each.exhaustIdentity && part.exhaustIdentity) problems.push("cost eachPlayer: exhaustIdentity already exhausts the payer's identity; drop the cost's own");
		if (definition.trigger.kind === "resource") problems.push("cost eachPlayer: not on a resource ability");
	}
	for (const part of looks) {
		const floor = part.resolveAbility?.asIf?.remainingHpAtLeast;
		if (floor !== void 0 && (!Number.isInteger(floor) || floor < 1)) problems.push("cost resolveAbility: asIf.remainingHpAtLeast must be a whole number of at least 1");
	}
	if (!cost.conditional) return;
	const { conditional, ...common } = cost;
	for (const branch of [conditional.then, conditional.else]) {
		if (branch.conditional) problems.push("cost conditional: a branch cannot itself be conditional");
		const shared = Object.keys(branch).filter((key) => key in common);
		if (shared.length > 0) problems.push(`cost conditional: a branch repeats the cost's own ${shared.join(", ")}`);
	}
}
/** The concrete costs a written cost can become: one per `conditional` branch (§3.49), else the cost itself. */
function costVariants(cost) {
	if (!cost.conditional) return [cost];
	const { conditional, ...common } = cost;
	return [{
		...common,
		...conditional.then
	}, {
		...common,
		...conditional.else
	}];
}
function checkCostShape(cost, problems) {
	for (const { mode, pick } of inPlayPicksOf(cost)) {
		const names = {
			exhaust: "exhaustCards",
			ready: "readyCards",
			discard: "discardCards",
			return: "returnToHand",
			damage: "damageCards",
			flip: "flipCards"
		};
		const tucked = tuckedPickOf(pick);
		const name = tucked ? "discardTucked" : names[mode];
		if (pick.combined && (tucked || pick.each)) problems.push(`cost ${name}: combined sums the powers of picked cards in play; not for each or tucked cards`);
		if (tucked && (pick.each || pick.includesSelf || pick.superlative || pick.bindHosts || pick.snapshotStats)) problems.push(`cost ${name}: each, includesSelf, superlative, bindHosts and snapshotStats read cards in play, not tucked cards`);
		if (pick.includesSelf && pick.each) problems.push(`cost ${name}: includesSelf is a pick the card is part of, not an each cost`);
		if (pick.includesSelf && mode === "exhaust" && cost.exhaustSelf) problems.push(`cost ${name}: includesSelf already exhausts this card; with exhaustSelf it would pay twice (RRG 1.8 "Cost", p. 13)`);
		if (pick.each) {
			if (!Number.isInteger(pick.min) || pick.min < 0) problems.push(`cost ${name}: an each cost's min must be a whole number of at least 0`);
			if (pick.max !== void 0) problems.push(`cost ${name}: an each cost takes every matching card and has no max`);
			continue;
		}
		if (!Number.isInteger(pick.min) || pick.min < 1) problems.push(`cost ${name}: min must be a whole number of at least 1 (RRG 1.8 "Cost", p. 14)`);
		if (pick.max !== void 0 && (!Number.isInteger(pick.max) || pick.max < pick.min)) problems.push(`cost ${name}: max must be a whole number no smaller than min`);
	}
	const discard = cost.discardFromHand;
	if (discard && discard.max !== void 0 && discard.max < discard.min) problems.push("cost discardFromHand: max must be no smaller than min");
	if (discard?.combined) {
		const { atLeast } = discard.combined;
		if (!Number.isInteger(atLeast) || atLeast < 1) problems.push("cost discardFromHand combined: atLeast must be a whole number of at least 1");
		if (discard.min < 1) problems.push("cost discardFromHand combined: min must be at least 1 (RRG 1.8 \"Cost\", p. 14)");
	}
	const random = cost.discardRandomFromHand;
	if (random !== void 0 && (!Number.isInteger(random) || random < 1)) problems.push("cost discardRandomFromHand: must be a whole number of at least 1");
	if (cost.discardRandomFromHandFilter !== void 0 && random === void 0) problems.push("cost discardRandomFromHandFilter: only narrows a discardRandomFromHand cost");
	const counters = [cost.spendCounters, ...(cost.either ?? []).map((branch) => branch.spendCounters)];
	for (const component of counters) {
		if (component?.upTo && typeof component.amount === "number" && (!Number.isInteger(component.amount) || component.amount < 1)) problems.push("cost spendCounters: an \"up to\" amount must be a whole number of at least 1 (RRG 1.8 \"Cost\", p. 14)");
		if (component?.upTo && component.all) problems.push("cost spendCounters: a counter cost is either \"up to\" or \"each\", not both");
		if (component && typeof component.amount !== "number" && (component.upTo || component.all)) problems.push("cost spendCounters: an amount read from the board is a fixed X, not \"up to\" or \"each\"");
	}
	const placed = cost.placeCounters;
	if (placed && (!Number.isInteger(placed.amount) || placed.amount < 1 || placed.counterType === "")) problems.push("cost placeCounters: needs a counter type and a whole number of at least 1");
	const look = cost.encounterLookDiscard;
	if (look && (!Number.isInteger(look.look) || !Number.isInteger(look.discard) || look.discard < 1 || look.discard > look.look || look.slot === "")) problems.push("cost encounterLookDiscard: needs a slot and whole numbers with 1 <= discard <= look");
	const fromEncounter = cost.discardFromEncounterDeck;
	if (fromEncounter) {
		if (fromEncounter.slot === "") problems.push("cost discardFromEncounterDeck: needs a slot for the discarded cards");
		if (typeof fromEncounter.amount === "number") {
			if (!Number.isInteger(fromEncounter.amount) || fromEncounter.amount < 1) problems.push("cost discardFromEncounterDeck: must be a whole number of at least 1");
		} else {
			const { min, max } = fromEncounter.amount.choose;
			if (!Number.isInteger(min) || min < 1) problems.push("cost discardFromEncounterDeck: a chosen number has a min of at least 1 (RRG 1.8 \"Cost\", p. 14)");
			if (!Number.isInteger(max) || max < min) problems.push("cost discardFromEncounterDeck: a chosen number's max must be a whole number no smaller than min");
		}
	}
	if (isResourcesChoice(cost.resources)) {
		const { min, max } = cost.resources.choose;
		if (!Number.isInteger(min) || min < 1) problems.push("cost resources choose: min must be a whole number of at least 1 (RRG 1.8 \"Cost\", p. 14)");
		if (!Number.isInteger(max) || max < min) problems.push("cost resources choose: max must be a whole number no smaller than min");
		if (cost.resourcesX) problems.push("cost resources choose: not with resourcesX (two sizes of one payment)");
		if (cost.resourcesEqualTo !== void 0) problems.push("cost resources choose: not with resourcesEqualTo (two sizes of one payment)");
	}
	if (cost.sameResourceType && (typeof cost.resources !== "number" || cost.resources < 1)) problems.push("cost sameResourceType: needs `resources` as a whole number of at least 1");
	if (typeof cost.discardFromDeck === "number" && (!Number.isInteger(cost.discardFromDeck) || cost.discardFromDeck < 1)) problems.push("cost discardFromDeck: must be a whole number of at least 1");
	if (typeof cost.discardFromDeck === "object" && "choose" in cost.discardFromDeck) {
		const { min, max } = cost.discardFromDeck.choose;
		if (!Number.isInteger(min) || min < 1) problems.push("cost discardFromDeck: a chosen size has a min of at least 1 (RRG 1.8 \"Cost\", p. 14)");
		if (!Number.isInteger(max) || max < min) problems.push("cost discardFromDeck: a chosen size's max must be a whole number no smaller than min");
	}
	if (cost.removeThreat) {
		const { amount } = cost.removeThreat;
		if (typeof amount === "number") {
			if (!Number.isInteger(amount) || amount < 1) problems.push("cost removeThreat: must be a whole number of at least 1");
		} else {
			const { min, max } = amount.choose;
			if (!Number.isInteger(min) || min < 1) problems.push("cost removeThreat: a chosen amount has a min of at least 1 (RRG 1.8 \"Cost\", p. 14)");
			if (!Number.isInteger(max) || max < min) problems.push("cost removeThreat: a chosen amount's max must be a whole number no smaller than min");
		}
	}
	if (cost.discardFromDeckSlot !== void 0 && cost.discardFromDeck === void 0) problems.push("cost discardFromDeckSlot: only binds the cards a discardFromDeck cost discarded");
	if (cost.indirectDamage !== void 0 && (!Number.isInteger(cost.indirectDamage) || cost.indirectDamage < 1)) problems.push("cost indirectDamage: must be a whole number of at least 1");
	const damage = cost.damageCards?.amount;
	if (damage !== void 0 && (!Number.isInteger(damage) || damage < 1)) problems.push("cost damageCards: amount must be a whole number of at least 1");
	if (cost.attach && cost.attach.to.slot === "") problems.push("cost attach: needs a slot for the host");
	if (cost.searchEncounterIntoPlay) {
		if (cost.searchEncounterIntoPlay.slot === "") problems.push("cost searchEncounterIntoPlay: needs a slot for the card found");
		if (cost.searchEncounterIntoPlay.zones.length === 0) problems.push("cost searchEncounterIntoPlay: names the encounter deck, its discard pile or both");
	}
	if (cost.attach?.bind === "") problems.push("cost attach: bind needs a slot name");
	const dealt = cost.dealDamage?.amount;
	if (dealt !== void 0 && (!Number.isInteger(dealt) || dealt < 1)) problems.push("cost dealDamage: amount must be a whole number of at least 1");
	const healed = cost.healCharacter;
	if (healed && (!Number.isInteger(healed.amount) || healed.amount < 1)) problems.push("cost healCharacter: amount must be a whole number of at least 1");
	if (healed && healed.slot === "") problems.push("cost healCharacter: needs a slot for the character healed");
	if (cost.chooseTarget?.slot === "") problems.push("cost chooseTarget: needs a slot for the card chosen");
	const dealtTo = cost.dealEncounterCardsTo;
	if (dealtTo && (!Number.isInteger(dealtTo.count) || dealtTo.count < 1)) problems.push("cost dealEncounterCardsTo: count must be a whole number of at least 1");
	if (dealtTo && dealtTo.slot === "") problems.push("cost dealEncounterCardsTo: needs a slot for the player's identity");
	const boosts = cost.giveBoostCards?.count;
	if (boosts !== void 0 && (!Number.isInteger(boosts) || boosts < 1)) problems.push("cost giveBoostCards: count must be a whole number of at least 1");
	if (cost.either) {
		if (cost.either.length < 2) problems.push("cost either: needs at least two branches");
		for (const branch of cost.either) {
			if (branch.either) problems.push("cost either: a branch cannot itself be an either/or cost");
			const shared = Object.keys(branch).filter((key) => key !== "either" && key in cost);
			if (shared.length > 0) problems.push(`cost either: a branch repeats the cost's own ${shared.join(", ")}`);
		}
	}
	const slots = [
		...cost.discardFromHand ? ["discard"] : [],
		...cost.payPrintedCostOf ? [cost.payPrintedCostOf.slot] : [],
		...cost.chooseCard ? [cost.chooseCard.slot] : [],
		...cost.discardFromDeckSlot !== void 0 ? [cost.discardFromDeckSlot] : [],
		...cost.encounterLookDiscard ? [cost.encounterLookDiscard.slot] : [],
		...cost.discardFromEncounterDeck ? [cost.discardFromEncounterDeck.slot] : [],
		...cost.attach ? [cost.attach.to.slot, ...cost.attach.bind ? [cost.attach.bind] : []] : [],
		...cost.searchEncounterIntoPlay ? [cost.searchEncounterIntoPlay.slot] : [],
		...cost.dealDamage?.choose ? [cost.dealDamage.choose.slot] : [],
		...cost.removeThreat?.choose ? [cost.removeThreat.choose.slot] : [],
		...cost.dealEncounterCardsTo ? [cost.dealEncounterCardsTo.slot] : [],
		...cost.healCharacter ? [cost.healCharacter.slot] : [],
		...cost.chooseTarget ? [cost.chooseTarget.slot] : [],
		...inPlayPicksOf(cost).flatMap(({ pick }) => [pick.slot, ...pick.bindHosts ? [pick.bindHosts] : []])
	];
	if (new Set(slots).size !== slots.length) problems.push(`cost components pick into the same slot (${slots.join(", ")}); give each its own slot`);
}
/** `scaled.divide` needs a positive whole divisor; the engine would otherwise read the value as 0. */
function checkScaled(value, path, problems) {
	if (Array.isArray(value)) {
		value.forEach((item, i) => checkScaled(item, `${path}[${i}]`, problems));
		return;
	}
	if (value === null || typeof value !== "object") return;
	const record = value;
	if (record.kind === "scaled" && record.divide !== void 0) {
		const divide = record.divide;
		if (typeof divide.by !== "number" || !Number.isInteger(divide.by) || divide.by < 1) problems.push(`${path}: scaled divide.by must be a whole number of at least 1`);
		if (divide.round !== "down" && divide.round !== "up") problems.push(`${path}: scaled divide.round must be "down" or "up"`);
	}
	if (record.kind === "playCostModifier" && typeof record.delta === "number" && record.delta > 0) problems.push(`${path}: reduceCostToPlay needs a reduction of 0 or more, not ${-record.delta}`);
	if (record.kind === "sum" && (!Array.isArray(record.values) || record.values.length === 0)) problems.push(`${path}: sum needs at least one value`);
	if (Array.isArray(record.anyTrait) && record.anyTrait.length === 0) problems.push(`${path}: anyTrait needs at least one trait`);
	if (Array.isArray(record.anyPrintedResource) && record.anyPrintedResource.length === 0) problems.push(`${path}: anyPrintedResource needs at least one resource type`);
	if (Array.isArray(record.anyOf) && record.anyOf.length === 0) problems.push(`${path}: anyOf needs at least one query`);
	const printsAbility = record.printsAbility;
	if (printsAbility !== void 0 && (!Array.isArray(printsAbility.kinds) || printsAbility.kinds.length === 0)) problems.push(`${path}: printsAbility needs at least one ability kind`);
	for (const [key, item] of Object.entries(record)) checkScaled(item, `${path}.${key}`, problems);
}
function checkPlain(value, path, problems) {
	if (value === null || typeof value === "string" || typeof value === "boolean") return;
	if (typeof value === "number") {
		if (!Number.isFinite(value)) problems.push(`${path} is not a finite number`);
		return;
	}
	if (Array.isArray(value)) {
		value.forEach((item, index) => checkPlain(item, `${path}[${index}]`, problems));
		return;
	}
	if (typeof value === "object") {
		if (Object.getPrototypeOf(value) !== Object.prototype) problems.push(`${path} is not a plain object`);
		for (const [key, item] of Object.entries(value)) if (item === void 0) problems.push(`${path}.${key} is undefined (omit the key instead)`);
		else checkPlain(item, `${path}.${key}`, problems);
		return;
	}
	problems.push(`${path} is a ${typeof value}, not JSON`);
}
/**
* Rule kinds the engine collects by its own scan of the cards in play or in hand rather than through `activeRules`, so
* one on a victory display constant would silently do nothing (docs/phase7-wave7.md §3.50).
*/
var VICTORY_DISPLAY_UNREAD_RULES = [
	"blankTextBox",
	"countsAs",
	"textBoxCannotBeBlanked",
	"cannotChooseToDiscard",
	"staysInHand",
	"cannotBeCanceled",
	"treatHostAsMinion",
	"treatHostAsAlly"
];
var patternKinds = (pattern) => typeof pattern.on === "string" ? [pattern.on] : pattern.on;
/**
* A response to damage says which of the two amounts its card's text reads: damage **dealt** ("after X deals / is dealt
* damage": `eventAtLeast.dealt`, `on.damage`'s `dealt`) or damage **taken** ("after X takes damage": the `amount`
* result or `eventAtLeast.taken`, `on.damage`'s `taken`). RRG 1.8 "Prevent" (p. 35) tells them apart, so a pattern that
* names neither would silently pick one (docs/dealt-vs-taken-audit.md).
*/
function unreadDamage(pattern) {
	const reads = (part) => part.eventAtLeast?.dealt !== void 0 || part.eventAtLeast?.taken !== void 0 || part.requireResults?.amount !== void 0;
	if (!patternKinds(pattern).includes("dealDamage") || reads(pattern)) return [];
	const alternatives = (pattern.anyOf ?? []).filter((alternative) => patternKinds(alternative).includes("dealDamage"));
	if (alternatives.length > 0 && alternatives.every(reads)) return [];
	return ["a response to damage says whether it reads damage dealt or damage taken (on.damage's \"dealt\" or \"taken\")"];
}
function unlistedAlternativeKinds(pattern) {
	const listed = patternKinds(pattern);
	return (pattern.anyOf ?? []).flatMap((alternative) => [...patternKinds(alternative).filter((kind) => !listed.includes(kind)).map((kind) => `an event pattern alternative hears ${kind}, which the pattern's own "on" does not list`), ...unlistedAlternativeKinds(alternative)]);
}
function checkTrigger(definition, problems) {
	const trigger = definition.trigger;
	if ((trigger.kind === "interrupt" || trigger.kind === "response") && !trigger.on) problems.push(`${trigger.kind} needs an event pattern`);
	if ((trigger.kind === "interrupt" || trigger.kind === "response") && trigger.on) problems.push(...unlistedAlternativeKinds(trigger.on));
	if (trigger.kind === "response" && trigger.on) problems.push(...unreadDamage(trigger.on));
	if (trigger.kind === "interrupt" && trigger.wouldBeDealt && !patternKinds(trigger.on).includes("dealDamage")) problems.push("wouldBeDealt marks a damage interrupt: its pattern must hear dealDamage");
	if (trigger.kind === "interrupt" && trigger.wouldBeDealt && trigger.would) problems.push("wouldBeDealt and would: a damage interrupt is staged by wouldBeDealt alone (\"would take\" is unmarked)");
	const additionalPlayCost = trigger.kind === "constant" ? trigger.additionalCostToPlay : void 0;
	if (trigger.kind === "constant" && definition.effects.length > 0 && !additionalPlayCost) problems.push("a constant ability has no effects");
	if (additionalPlayCost) {
		if (!definition.cost) problems.push("an additional cost to play needs the cost");
		const slot = additionalPlayCost.attachToSlot;
		if (slot !== void 0 && definition.cost?.searchEncounterIntoPlay?.slot !== slot) problems.push(`an additional cost to play attaches to a slot its cost puts into play (${slot})`);
		if ((definition.cost ? costVariants(definition.cost) : []).some((part) => part.resources !== void 0 || part.either?.some((branch) => branch.resources))) problems.push("an additional cost to play has no resources");
	}
	if (trigger.kind === "constant") {
		for (const grant of trigger.keywordGrants ?? []) if (grant.keyword === void 0 === (grant.keywordsOf === void 0)) problems.push("a keyword grant needs exactly one of keyword and keywordsOf");
		else if (grant.keywordsOf !== void 0 && (grant.value !== void 0 || grant.loses)) problems.push("a keywordsOf grant gains keywords as printed: no value, no loses");
	}
	if (definition.generates !== void 0 && trigger.kind !== "resource") problems.push("only resource abilities generate resources");
	const permissionLimit = playableAsIfInHandOf(trigger) !== void 0;
	if (trigger.kind === "constant" && trigger.playableTopOfDeck && trigger.playableAsIfInHand) problems.push("a constant ability has at most one of playableTopOfDeck and playableAsIfInHand");
	if (trigger.kind === "constant" && trigger.playableAsIfInHand?.discardSelfFromHand && definition.activeIn !== "hand") problems.push("a playableAsIfInHand that discards its own card from hand works from the hand (activeIn: hand)");
	if (trigger.kind === "constant" && (definition.cost && !additionalPlayCost || definition.limit && !permissionLimit || definition.label)) problems.push("a constant ability has no cost, limit or label");
	if (permissionLimit && definition.limit?.per === "triggeringEvent") problems.push("a playableTopOfDeck limit is per turn, phase or round, not per triggering event");
	if (trigger.kind === "resource" && trigger.repeatable) {
		const cost = definition.cost ?? {};
		const others = Object.keys(cost).filter((key) => key !== "spendCounters");
		if (!cost.spendCounters || cost.spendCounters.upTo || cost.spendCounters.all || typeof cost.spendCounters.amount !== "number" || others.length > 0 || definition.limit && definition.limit.per !== "paidCard") problems.push("a repeatable resource ability needs a fixed spendCounters cost only, and no limit but one per card paid for");
	}
	if (definition.limit?.per === "eventPlayer" && trigger.kind !== "interrupt" && trigger.kind !== "response") problems.push("a limit per event player is a triggered ability's: an interrupt or a response");
	if (definition.limit?.per === "paidCard") {
		if (trigger.kind !== "resource") problems.push("a limit per card paid for is a resource ability's");
		else if (trigger.whenSpent) problems.push("a when-spent ability is used once with its card: no limit per card");
		else if (definition.limit.count > 1 && !trigger.repeatable) problems.push("a resource ability used more than once per card paid for must be repeatable");
	}
	if (definition.generatesForAbility) {
		if (trigger.kind !== "resource" || trigger.whenSpent) problems.push("generatesForAbility is a resource ability's (not a when-spent one)");
		if (!definition.generatesFor) problems.push("generatesForAbility needs generatesFor (the ability's card)");
		if (definition.overpayOnly) problems.push("generatesForAbility and overpayOnly never meet (an ability vs a play)");
	}
	if (definition.overpayOnly) {
		if (trigger.kind !== "resource") problems.push("overpayOnly is a resource ability's");
		else if (trigger.whenSpent) problems.push("a when-spent ability generates with its card: it cannot be overpayOnly");
		else if (trigger.spentAsIfResource) problems.push("a counter spent as if it were a resource is not generated: it cannot be overpayOnly");
	}
	if (definition.minX !== void 0) {
		if (!Number.isInteger(definition.minX) || definition.minX < 1) problems.push("minX is a whole number of at least 1 (leave it out for an X that may be 0)");
		if (trigger.kind !== "action" && trigger.kind !== "interrupt" && trigger.kind !== "response") problems.push("minX is read from the ability a played card triggers: an action, interrupt or response");
	}
	if (definition.activeIn === "victoryDisplay") {
		if (trigger.kind !== "constant") {
			const article = /^[aeiou]/.test(trigger.kind) ? "an" : "a";
			problems.push(`only a constant ability works from the victory display (inVictoryDisplay on ${article} ${trigger.kind} ability)`);
		} else {
			const read = [
				"kind",
				"modifiers",
				"traitGrants",
				"keywordGrants",
				"rules"
			];
			const unread = Object.keys(trigger).filter((key) => !read.includes(key));
			if (unread.length > 0) problems.push(`a victory display constant cannot carry ${unread.join(", ")}: not read from out of play`);
			const unreadRules = (trigger.rules ?? []).map((rule) => rule.kind).filter((kind) => VICTORY_DISPLAY_UNREAD_RULES.includes(kind));
			if (unreadRules.length > 0) problems.push(`a victory display constant cannot carry a ${unreadRules.join(", ")} rule: read from play only`);
		}
	}
	if (definition.activeIn === "discard") {
		const kinds = trigger.kind === "response" ? typeof trigger.on.on === "string" ? [trigger.on.on] : trigger.on.on : [];
		if (trigger.kind !== "response" || kinds.length !== 1 || kinds[0] !== "cardDiscardedFromDeck" || trigger.on.selfIs !== "target") problems.push("only a response to the card's own discard from its deck works from the discard pile (inDiscard needs response(on.thisDiscardedFromYourDeck(), …))");
		if (definition.cost) problems.push("an ability used from the discard pile has no cost");
	}
	if (definition.discardsStayCounted) {
		if (!(trigger.kind === "response" ? typeof trigger.on.on === "string" ? [trigger.on.on] : trigger.on.on : []).includes("cardDiscardedFromDeck")) problems.push("stillCountedByDiscarder needs a response to cards discarded from a deck (on.aPlayerDiscardsFromTheirDeck(), …)");
	}
	if (definition.activeIn === "tucked") {
		const kinds = trigger.kind === "response" ? typeof trigger.on.on === "string" ? [trigger.on.on] : trigger.on.on : [];
		if (trigger.kind !== "response" || kinds.length !== 1 || kinds[0] !== "tuckedCardDiscarded" || trigger.on.selfIs !== "target") problems.push("only a response to the card's own discard from under a card works for a tucked card (whileTucked needs response(on.thisDiscardedFromUnder(), …))");
		if (definition.cost) problems.push("an ability of a tucked card has no cost");
	}
	if (trigger.kind === "interrupt" && patternKinds(trigger.on).includes("cardDiscardedFromHand")) problems.push("cardDiscardedFromHand is response-only: when a card would be discarded is on.cardBeingDiscarded");
	if (trigger.kind === "response") {
		const kinds = typeof trigger.on.on === "string" ? [trigger.on.on] : trigger.on.on;
		if (kinds.includes("cardBeingTucked")) problems.push("cardBeingTucked is interrupt-only: a tuck about to happen has no response window");
		if (kinds.includes("cardBeingDiscarded")) problems.push("cardBeingDiscarded is interrupt-only: a discard about to happen has no response window");
		if (kinds.includes("statusBeingGiven")) problems.push("statusBeingGiven is interrupt-only: after a status card is placed is on.statusPlaced");
		if (kinds.includes("encounterCardBeingDealt")) problems.push("encounterCardBeingDealt is interrupt-only: after a player is dealt a card is encounterCardDealt");
		if (kinds.includes("boostCardBeingGiven")) problems.push("boostCardBeingGiven is interrupt-only: after a boost card is given is boostCardGiven");
		if (kinds.includes("encounterCardBeingRevealed")) problems.push("encounterCardBeingRevealed is interrupt-only: after a card is revealed is cardRevealed");
		if (kinds.includes("boostCardTurningFaceup")) problems.push("boostCardTurningFaceup is interrupt-only: after a boost card is turned faceup is boostCardTurnedFaceup");
	}
	if (definition.attachInstruction) {
		if (trigger.kind !== "whenRevealed") problems.push("an attachInstruction ability is built on a whenRevealed trigger");
		if (definition.cost || definition.limit || definition.label || definition.uncancellable) problems.push("an attachInstruction ability has no cost, limit, label or uncancellable flag");
		if (!allEffects(definition.effects).some((effect) => effect.kind === "attach" && effect.card.kind === "self")) problems.push("an attachInstruction ability must attach its own card (attachCard(self, …))");
	}
}
/**
* `enemyScheme.divert` (docs/phase7-wave9.md §3.9): a constant amount below 1 diverts nothing, and the bare villain or
* main scheme as the card to divert to is a slip (the threat is diverted *from* the main scheme).
*/
function checkSchemeDivert(definition, problems) {
	for (const effect of allEffects(definition.effects)) {
		if (effect.kind !== "enemyScheme" || !effect.divert) continue;
		const { amount, to } = effect.divert;
		const constant = typeof amount === "number" ? amount : amount.kind === "const" ? amount.value : null;
		if (constant !== null && (!Number.isInteger(constant) || constant < 1)) problems.push("enemyScheme divert: a constant amount must be a whole number of at least 1");
		if (to.kind === "mainScheme") problems.push("enemyScheme divert: the threat is diverted from the main scheme, so `to` names another card");
	}
}
/** `chooseCards.maxTotal` (docs/phase7-wave9.md §3.11): the limit is a whole number of at least 0. */
function checkCardTotals(definition, problems) {
	for (const effect of allEffects(definition.effects)) {
		if (effect.kind !== "chooseCards" || !effect.maxTotal) continue;
		if (!Number.isInteger(effect.maxTotal.atMost) || effect.maxTotal.atMost < 0) problems.push("chooseCards maxTotal: atMost must be a whole number of at least 0");
	}
}
/**
* `perPlayerAs` on `revealCard` and `findCard` (docs/phase7-wave10-hero-packs.md H3.5): what each per player icon on
* the card is treated as while it is revealed. A whole number of at least 0, and on a find only with `to: "reveal"`.
*/
function checkFinds(definition, problems) {
	const whole = (n) => Number.isInteger(n) && n >= 0;
	for (const effect of allEffects(definition.effects)) {
		if (effect.kind === "revealCard" && effect.perPlayerAs !== void 0 && !whole(effect.perPlayerAs)) problems.push("revealCard perPlayerAs: a whole number of at least 0");
		if (effect.kind !== "findCard") continue;
		if (effect.perPlayerAs !== void 0) {
			if (effect.to !== "reveal") problems.push("findCard perPlayerAs: only a find with `to: \"reveal\"` reveals a card");
			if (!whole(effect.perPlayerAs)) problems.push("findCard perPlayerAs: a whole number of at least 0");
		}
	}
}
/**
* `resolveSpecials` with `trigger: "preparation"` (docs/phase7-wave9.md §3.2): the card is out of play, in the
* encounter discard pile, so it is named with `of` (`cards` reads cards in play only and would find nothing). The "as
* if" floor and the When Revealed keywords belong to other kinds.
*/
function checkPreparations(definition, problems) {
	for (const effect of allEffects(definition.effects)) {
		if (effect.kind !== "resolveSpecials" || effect.trigger !== "preparation") continue;
		if (!effect.of) problems.push("resolveSpecials preparation: name the card with `of` (it is in the encounter discard pile)");
		if (effect.asIf) problems.push("resolveSpecials preparation: `asIf` is not read for a Preparation ability");
		if (effect.excludeKeywords) problems.push("resolveSpecials preparation: `excludeKeywords` is for When Revealed abilities");
	}
}
/**
* `resolveSpecials` with `trigger: "boost"` (docs/phase7-wave10.md §3.11): `borrowedBoostIcons` is that kind's own
* option and takes one of its two names (question 10: `"nothing"`, the default, or `"joinActivation"`). The "as if"
* floor and the When Revealed keywords belong to other kinds.
*/
function checkBorrowedBoosts(definition, problems) {
	for (const effect of allEffects(definition.effects)) {
		if (effect.kind !== "resolveSpecials") continue;
		const option = effect.borrowedBoostIcons;
		if (effect.trigger !== "boost") {
			if (option !== void 0) problems.push("resolveSpecials: `borrowedBoostIcons` is for `trigger: \"boost\"`");
			continue;
		}
		if (option !== void 0 && option !== "nothing" && option !== "joinActivation") problems.push("resolveSpecials boost: `borrowedBoostIcons` is \"nothing\" or \"joinActivation\"");
		if (effect.asIf) problems.push("resolveSpecials boost: `asIf` is not read for a Boost ability");
		if (effect.excludeKeywords) problems.push("resolveSpecials boost: `excludeKeywords` is for When Revealed abilities");
	}
}
/**
* Tagged abilities (custom content's "speech bubbles"; `tagged`, `resolveTagged`): a tag is a non-empty name, and only
* Specials carry one, so a `resolveSpecials` that names a tag resolves Specials.
*/
function checkTaggedAbilities(definition, problems) {
	if (definition.trigger.kind === "special" && definition.trigger.tag === "") problems.push("tagged ability: the tag is a non-empty name");
	for (const effect of allEffects(definition.effects)) {
		if (effect.kind !== "resolveSpecials" || effect.tag === void 0) continue;
		if (effect.tag === "") problems.push("resolveSpecials: the tag is a non-empty name");
		if (effect.trigger !== void 0 && effect.trigger !== "special") problems.push("resolveSpecials: `tag` names tagged abilities, which are `trigger: \"special\"`");
	}
}
/**
* `modifyAttack`'s `bind` (docs/phase7-wave9.md §3.4) names where a "prevent all damage from this attack" reports what
* it stopped, so it needs `preventAllDamage` and a name. The numbers are the attack's results, known once it has dealt
* its damage: a var read under that name in the same ability (`varOf("<bind>.amount")`) is the likely slip, and is
* already rejected as a var nothing bound.
*/
function checkAttackPrevention(definition, problems) {
	for (const effect of allEffects(definition.effects)) {
		if (effect.kind !== "modifyAttack" || effect.bind === void 0) continue;
		if (effect.bind === "") problems.push("modifyAttack: bind needs a name");
		if (!effect.preventAllDamage) problems.push("modifyAttack: bind reports what preventAllDamage stops; it needs preventAllDamage");
	}
}
/**
* `replaceTuckHost` changes the tuck its ability interrupts (docs/phase7-wave9.md §3.40 (a)), so it is read only in an
* interrupt whose one triggering condition is `cardBeingTucked`; anywhere else it would find no pending tuck.
*/
function checkTuckReplacement(definition, problems) {
	if (!allEffects(definition.effects).some((effect) => effect.kind === "replaceTuckHost")) return;
	const trigger = definition.trigger;
	const kinds = trigger.kind === "interrupt" ? typeof trigger.on.on === "string" ? [trigger.on.on] : trigger.on.on : [];
	if (kinds.length !== 1 || kinds[0] !== "cardBeingTucked") problems.push("replaceTuckHost needs an interrupt on a tuck about to happen (interrupt(on.cardWouldBeTucked(…), …))");
}
/**
* `replaceAttachHost` changes the attach its ability interrupts (docs/phase7-wave9.md §3.49), so it is read only in an
* interrupt whose one triggering condition is `cardAttached` (`on.cardWouldBeAttached`); anywhere else it would find no
* pending attach.
*/
function checkAttachReplacement(definition, problems) {
	if (!allEffects(definition.effects).some((effect) => effect.kind === "replaceAttachHost")) return;
	const trigger = definition.trigger;
	const kinds = trigger.kind === "interrupt" ? typeof trigger.on.on === "string" ? [trigger.on.on] : trigger.on.on : [];
	if (kinds.length !== 1 || kinds[0] !== "cardAttached") problems.push("replaceAttachHost needs an interrupt on an attach about to happen (forcedInterrupt(on.cardWouldBeAttached(…), …))");
}
/**
* A `divide` of counters (docs/phase7-wave9.md §3.27) says what happens to each point (`mode`; only `"remove"` exists),
* names a counter type, and no other division takes a `mode`. `"allPurpose"` is the word for a counter placed; one
* taken is `"any"` (`counter-types.ts`).
*/
function checkCounterDivision(definition, problems) {
	for (const effect of allEffects(definition.effects)) {
		if (effect.kind !== "divide") continue;
		if (typeof effect.what !== "object") {
			if (effect.mode !== void 0) problems.push("divide: mode is for a division of counters ({ counters: type })");
			continue;
		}
		if (effect.mode !== "remove") problems.push("divide: a division of counters needs mode \"remove\"");
		if (effect.what.counters === "") problems.push("divide: a division of counters names a counter type");
		if (effect.what.counters === "allPurpose") problems.push("divide: counters of any type are removed as \"any\", not \"allPurpose\"");
	}
}
/**
* `replaceLeaveDestination` changes where the leaving its ability interrupts ends (docs/phase7-wave9.md §3.20), so it
* is read only in an interrupt whose one triggering condition is `cardLeavesPlay`: a response finds the card gone, and
* any other event has no leaving to send elsewhere.
*/
/**
* "Spend X [type] resources" (`EffectSpec spendResources.x`): `resources` is the price of one, so it must ask for at
* least 1 resource, and X is the player's to set, so the spend is neither `required` nor of `distinctTypes`.
*/
function checkSpendX(definition, problems) {
	for (const effect of allEffects(definition.effects)) {
		if (effect.kind !== "spendResources" || !effect.x) continue;
		if (Object.values(effect.resources).reduce((sum, count) => sum + (count ?? 0), 0) < 1) problems.push("spendResources x: resources is the price of one and must ask for at least 1 resource");
		if (effect.required) problems.push("spendResources x: not with required (X of 0 is the player's to choose)");
		if (effect.distinctTypes !== void 0) problems.push("spendResources x: not with distinctTypes");
	}
}
/**
* `EffectSpec moveCards.facedown` (community pack `mephisto-nep`'s Damnation): only a scenario out-of-play area takes
* cards facedown by this flag; every other destination sets its own face, so the flag would be silently ignored there.
*/
function checkFacedownAreaMoves(definition, problems) {
	for (const effect of allEffects(definition.effects)) {
		if (effect.kind !== "moveCards" || effect.facedown !== true) continue;
		if (typeof effect.to !== "object" || !("scenarioArea" in effect.to)) problems.push("moveCards facedown is only for a { scenarioArea } destination");
	}
	for (const effect of allEffects(definition.effects)) if (effect.kind === "moveCards" && effect.encounterTop !== void 0 && effect.to !== "encounterDeckShuffle") problems.push("moveCards encounterTop is only for to: \"encounterDeckShuffle\"");
}
/**
* `RuleSpec multiplyStat`: a factor of 0 or less (or not a finite number) is no "double" or "halve"; "has a base … of
* 0" is `gets(..., { setBase: true })`.
*/
function checkStatMultipliers(definition, problems) {
	const rules = [...definition.trigger.kind === "constant" ? definition.trigger.rules ?? [] : [], ...allEffects(definition.effects).flatMap((effect) => effect.kind === "applyRuleUntil" ? [effect.rule] : [])];
	for (const rule of rules) if (rule.kind === "multiplyStat" && !(Number.isFinite(rule.factor) && rule.factor > 0)) problems.push(`multiplyStat ${rule.stat}: the factor must be a number above 0`);
}
/**
* A defeat destination that is an enemy's boost cards (`setDefeatDestination(boostCardOf(…))`, docs/phase7-wave10.md
* §3.10) is read in the two places a defeat's destination can still change: the defeated card's own When Defeated
* ability, and an interrupt whose one triggering condition is a character's defeat. Anywhere else the effect does
* nothing, which for "give this card … as a facedown boost card" is a card silently discarded.
*/
function checkBoostCardDestination(definition, problems) {
	if (!allEffects(definition.effects).some((effect) => effect.kind === "setDefeatDestination" && typeof effect.to === "object" && "kind" in effect.to)) return;
	const trigger = definition.trigger;
	if (trigger.kind === "whenDefeated") return;
	const kinds = trigger.kind === "interrupt" ? typeof trigger.on.on === "string" ? [trigger.on.on] : trigger.on.on : [];
	if (kinds.length !== 1 || kinds[0] !== "characterDefeated") problems.push("setDefeatDestination boostCardOf needs a When Defeated ability or an interrupt on a character's defeat (interrupt(on.defeated(…), …))");
}
/**
* "A card is revealed that gives … the [trait] trait" (`EventPattern.grantsTrait`, docs/phase7-wave10.md §3.16): what
* a revealed card gives is read once its reveal has completed, so the pattern is a response's and hears `cardRevealed`
* alone; `grantedToIs` narrows that read and means nothing without it. "Those heroes" (`TargetRef grantedTo`) are read
* off that event, so the ref belongs to an ability whose pattern asks for the same trait: anywhere else it names no card.
*/
function checkTraitReveal(definition, problems) {
	const trigger = definition.trigger;
	const asked = /* @__PURE__ */ new Set();
	const visit = (pattern) => {
		if (pattern.grantedToIs !== void 0 && pattern.grantsTrait === void 0) problems.push("a pattern's grantedToIs narrows grantsTrait: name the trait (on.cardRevealedGranting(trait, { to }))");
		if (pattern.grantsTrait !== void 0) {
			asked.add(pattern.grantsTrait);
			const kinds = kindsOfPattern(pattern);
			if (trigger.kind !== "response" || kinds.length !== 1 || kinds[0] !== "cardRevealed") problems.push("a pattern's grantsTrait is read after a card is revealed: a response on cardRevealed alone (response(on.cardRevealedGranting(…), …))");
		}
		for (const alternative of pattern.anyOf ?? []) visit(alternative);
	};
	if ((trigger.kind === "interrupt" || trigger.kind === "response") && trigger.on !== void 0) visit(trigger.on);
	const seen = /* @__PURE__ */ new Set();
	const refs = (value) => {
		if (Array.isArray(value)) {
			for (const item of value) refs(item);
			return;
		}
		if (typeof value !== "object" || value === null) return;
		const record = value;
		if (record.kind === "grantedTo" && typeof record.trait === "string") seen.add(record.trait);
		for (const item of Object.values(record)) refs(item);
	};
	refs(definition.effects);
	for (const named of seen) if (!asked.has(named)) problems.push(`grantedTo("${named}") reads the revealed card of on.cardRevealedGranting("${named}", …): this ability's trigger does not ask for that trait`);
}
/** The events `Predicate attackUsedAtk` can read (docs/phase7-wave10.md §3.17). */
var ATTACK_USED_ATK_EVENTS = [
	"dealDamage",
	"attack",
	"enemyAttack",
	"enemyAttacksEnemy"
];
/**
* "Uses their ATK to attack and damage" (`attackUsedAtk()`, docs/phase7-wave10.md §3.17) is read from the damage or
* attack an ability answers, so it is false anywhere else: only an interrupt or response whose pattern hears nothing
* but damage and attacks may ask it. `usesAtk` on a `dealDamage` that is never an attack's (`fromAttack: false`) says
* nothing and is a slip.
*/
function checkAttackUsedAtk(definition, problems) {
	for (const effect of allEffects(definition.effects)) if (effect.kind === "dealDamage" && effect.usesAtk && effect.fromAttack === false) problems.push("dealDamage: usesAtk marks an attack's damage; this instruction is fromAttack: false");
	if (!readsKind(definition, (kind) => kind === "attackUsedAtk")) return;
	const trigger = definition.trigger;
	const heard = (trigger.kind === "interrupt" || trigger.kind === "response") && trigger.on !== void 0 ? [trigger.on, ...trigger.on.anyOf ?? []].flatMap(kindsOfPattern) : [];
	if (heard.length === 0 || heard.some((kind) => !ATTACK_USED_ATK_EVENTS.includes(kind))) problems.push("attackUsedAtk reads the damage or attack an ability answers: only in an interrupt or response on dealDamage, attack, enemyAttack or enemyAttacksEnemy");
}
var ATTACK_KEYWORD_NAMES = [
	"piercing",
	"ranged",
	"overkill"
];
/**
* "Attacks against them lose piercing" (`attacksLoseKeywords`, docs/phase7-wave10.md §3.18), wherever the rule is
* written (a constant, or a rule an effect applies for a time): it names at least one attack keyword, each once, and
* only the three an attack can have (RRG 1.8 "Piercing", p. 32; "Ranged", p. 35; "Overkill", p. 31). A character's own
* keyword is lost with `losesKeyword`.
*/
function checkAttackKeywordLoss(value, path, problems) {
	if (Array.isArray(value)) {
		value.forEach((item, index) => checkAttackKeywordLoss(item, `${path}[${index}]`, problems));
		return;
	}
	if (typeof value !== "object" || value === null) return;
	const record = value;
	if (record.kind === "attacksLoseKeywords") {
		const keywords = Array.isArray(record.keywords) ? record.keywords : [];
		if (keywords.length === 0) problems.push(`${path}: attacksLoseKeywords names at least one attack keyword`);
		if (new Set(keywords).size !== keywords.length) problems.push(`${path}: attacksLoseKeywords names each keyword once`);
		for (const keyword of keywords) if (typeof keyword !== "string" || !ATTACK_KEYWORD_NAMES.includes(keyword)) problems.push(`${path}: attacksLoseKeywords takes piercing, ranged or overkill, not ${JSON.stringify(keyword)} (a character's own keyword is lost with losesKeyword)`);
		const names = (end) => typeof end === "object" && end !== null && Object.keys(end).length > 0;
		if (!names(record.target) && !names(record.attacker)) problems.push(`${path}: attacksLoseKeywords names the attacked character (target) or the attacker (attacker)`);
	}
	for (const [key, item] of Object.entries(record)) checkAttackKeywordLoss(item, `${path}.${key}`, problems);
}
function checkLeaveReplacement(definition, problems) {
	if (!allEffects(definition.effects).some((effect) => effect.kind === "replaceLeaveDestination")) return;
	const trigger = definition.trigger;
	const kinds = trigger.kind === "interrupt" ? typeof trigger.on.on === "string" ? [trigger.on.on] : trigger.on.on : [];
	if (kinds.length !== 1 || kinds[0] !== "cardLeavesPlay") problems.push("replaceLeaveDestination needs an interrupt on a card leaving play (interrupt(on.leavesPlay(…), …))");
}
/**
* `playFromHand`'s cost modes (docs/phase7-wave9.md §3.37): the cost is ignored or reduced, never both, and a constant
* reduction is a whole number of at least 0. A play from a searched deck picks its card from what the search finds, so
* it does not name one already picked.
*/
function checkPlays(definition, problems) {
	for (const effect of allEffects(definition.effects)) {
		if (effect.kind !== "playFromHand") continue;
		if (effect.ignoreCost && effect.costReduction !== void 0) problems.push("playFromHand: the cost is ignored or reduced, not both");
		const reduction = effect.costReduction;
		if (reduction?.kind === "const" && (!Number.isInteger(reduction.value) || reduction.value < 0)) problems.push("playFromHand costReduction: a constant reduction must be a whole number of at least 0");
		if ((effect.from === "deck" || typeof effect.from === "object" && "deck" in effect.from) && effect.card) problems.push("playFromHand from deck: the card is picked from the searched deck, so `card` is not read");
		if (typeof effect.from === "object" && "separateDeck" in effect.from && effect.card) problems.push("playFromHand from a separate deck: the card is picked from that deck, so `card` is not read");
	}
}
/**
* `reduceNextCardCost` (docs/phase7-wave10-hero-packs.md H3.10, H3.11). "To 0" is for a play to the player's own area:
* a reduction by destination is an amount (`into`, docs/phase7-wave8.md §3.35). A reduction bound to the cards a ref
* names (`cards`) is used by each card's own next play, so it has no filter, destination or "any player" of its own,
* and it ends at a phase, turn or round: "the next card that player plays" (`untilPlayed`) is a player's timing point.
*/
function checkNextCardCost(definition, problems) {
	for (const effect of allEffects(definition.effects)) {
		if (effect.kind !== "reduceNextCardCost") continue;
		if (effect.toZero && effect.into) problems.push("reduceNextCardCost: a cost is reduced to 0 for a play to the player's own area, not with `into`");
		if (!effect.cards) continue;
		if (effect.duration === "untilPlayed") problems.push("reduceNextCardCost cards: a reduction bound to cards ends at a phase, turn or round");
		if (effect.cardFilter || effect.into || effect.anyPlayer) problems.push("reduceNextCardCost cards: the ref names the cards, so cardFilter, into and anyPlayer are not read");
	}
}
/**
* `searchCollection` with `identitySpecificToUnseated` (docs/phase7-wave10-hero-packs.md H3.18): the field reads a
* card's identity set icon, which the card data carries in the field `aspects` reads, and it never matches an identity
* card, the one card `heroTitleNotInPlay` matches. Beside either the search would find no card, silently. It names no
* card type either, so the printed type ("ally") is `categories`; without it every card of the identity's set matches.
*/
function checkCollectionSearches(value, path, problems) {
	if (Array.isArray(value)) {
		value.forEach((item, index) => checkCollectionSearches(item, `${path}[${index}]`, problems));
		return;
	}
	if (value === null || typeof value !== "object") return;
	const record = value;
	const filter = record.kind === "searchCollection" ? record.filter : void 0;
	if (filter?.identitySpecificToUnseated !== void 0) {
		if (filter.aspects !== void 0) problems.push(`${path}: identitySpecificToUnseated with aspects matches no card (an identity-specific card's aspect is its identity's set)`);
		if (filter.heroTitleNotInPlay !== void 0) problems.push(`${path}: identitySpecificToUnseated with heroTitleNotInPlay matches no card (an identity card is not a card of its own set)`);
		if (!Array.isArray(filter.categories) || filter.categories.length === 0) problems.push(`${path}: identitySpecificToUnseated names no card type: give the printed one as categories ("ally")`);
	}
	for (const [key, item] of Object.entries(record)) checkCollectionSearches(item, `${path}.${key}`, problems);
}
var OWNER_ZONES = [
	"hand",
	"deck",
	"discard"
];
/**
* `cardsFrom(zone, ref)` (`CardSelector ref.ownerZone`, docs/phase7-wave10-hero-packs.md H3.12): the zone is one of a
* player's own out-of-play zones. Any other word would match no card, and the ability would silently never resolve.
*/
function checkOwnerZones(value, path, problems) {
	if (Array.isArray(value)) {
		value.forEach((item, index) => checkOwnerZones(item, `${path}[${index}]`, problems));
		return;
	}
	if (value === null || typeof value !== "object") return;
	const record = value;
	if (record.kind === "ref" && record.ownerZone !== void 0 && !OWNER_ZONES.includes(record.ownerZone)) problems.push(`${path}: ownerZone is hand, deck or discard, not ${JSON.stringify(record.ownerZone)}`);
	for (const [key, item] of Object.entries(record)) checkOwnerZones(item, `${path}.${key}`, problems);
}
/**
* `lookAt` with `rearrange` (docs/phase7-wave9.md §3.12): the cards are assigned back over the positions they hold, so
* the selector names positions that hold a facedown card out of play: dealt encounter cards and decks. The engine
* leaves any other card out of the look, which would silently drop what the text names. In an answer to a boost card
* being given, "that card" (`eventTarget`) is a position too: the facedown boost card (docs/phase7-wave9.md §3.44).
*
* `bindAt` names the looked-at positions, so it belongs to a look that rearranges them.
*/
function checkRearranges(definition, problems) {
	const trigger = definition.trigger;
	const answersBoostGiven = (trigger.kind === "interrupt" || trigger.kind === "response") && trigger.on !== void 0 && kindsOfPattern(trigger.on).includes("boostCardGiven");
	const positional = (selector) => {
		switch (selector.kind) {
			case "ref": return answersBoostGiven && selector.ref.kind === "eventTarget" && selector.filter === void 0;
			case "anyOf": return selector.of.every(positional);
			case "atMost": return positional(selector.of);
			case "dealtEncounter": return true;
			case "encounter": return selector.zones.every((zone) => zone === "deck");
			case "scenarioDeck":
			case "separateDeck": return (selector.zones ?? ["deck"]).every((zone) => zone === "deck");
			case "zone": return [selector.zone].flat().every((zone) => zone === "deck");
			default: return false;
		}
	};
	for (const effect of allEffects(definition.effects)) {
		if (effect.kind !== "lookAt") continue;
		if (effect.bindAt && !effect.rearrange) problems.push("lookAt bindAt: names the positions of a look that rearranges them (lookAtAndRearrange)");
		if (!effect.rearrange) continue;
		if (!positional(effect.cards)) problems.push("lookAt rearrange: the cards are dealt encounter cards (dealtEncounterCards), deck cards and, answering on.boostCardGiven, the boost card given (eventTarget) only");
	}
	if ((trigger.kind === "interrupt" || trigger.kind === "response") && answersBoostGiven) {
		if (trigger.kind === "interrupt") problems.push("a pattern on boostCardGiven is a response: the boost card has already been given");
		if (trigger.on?.targetIs !== void 0) problems.push("a pattern on boostCardGiven cannot ask targetIs: the boost card is facedown, its face nobody's to read");
	}
}
/**
* Hidden piles (docs/phase7-wave9.md §3.29 (a)) are tied to the effects that read them by name alone, so a pile with
* no name is an authoring slip, as is a deal whose two piles are one pile (the card set apart from each group would be
* shuffled back in with the rest) or that names no encounter set. A constant gain of less than one card gains nothing.
*/
function checkHiddenPiles(definition, problems) {
	for (const effect of allEffects(definition.effects)) {
		if (effect.kind === "dealHiddenPiles") {
			if (effect.from === "") problems.push("dealHiddenPiles: names no encounter set to deal from");
			if (effect.onePerGroupTo === "" || effect.restTo === "") problems.push("dealHiddenPiles: a pile has no name");
			else if (effect.onePerGroupTo === effect.restTo) problems.push("dealHiddenPiles: onePerGroupTo and restTo must be two different piles");
		}
		if (effect.kind === "seedHiddenPiles") {
			const names = Object.keys(effect.piles);
			if (names.length === 0) problems.push("seedHiddenPiles: names no pile to fill from the campaign log");
			if (names.includes("") || effect.rest.to === "") problems.push("seedHiddenPiles: a pile has no name");
			if (names.includes(effect.rest.to)) problems.push("seedHiddenPiles: rest.to must not be one of the piles filled from the campaign log");
			if (effect.rest.set === "") problems.push("seedHiddenPiles: names no encounter set for the rest of the cards");
			if (Object.values(effect.piles).some((source) => source.campaignLogField === "") || effect.revealed.campaignLogField === "") problems.push("seedHiddenPiles: a campaign log field has no name");
		}
		if (effect.kind === "gainFromHiddenPile" || effect.kind === "revealHiddenPile") {
			if (effect.pile === "") problems.push(`${effect.kind}: the pile has no name`);
		}
		if (effect.kind === "accuse" || effect.kind === "identifyMole") {
			if (effect.grid.length === 0) problems.push(`${effect.kind}: the grid has no rows`);
			if (new Set(effect.grid.map((row) => `${row.means}+${row.motive}+${row.opportunity}`)).size !== effect.grid.length) problems.push(`${effect.kind}: two rows of the grid have the same means, motive and opportunity`);
		}
		if (effect.kind === "identifyMole" && effect.hidden === "") problems.push("identifyMole: the pile has no name");
		if (effect.kind === "gainFromHiddenPile" && effect.count.kind === "const" && (!Number.isInteger(effect.count.value) || effect.count.value < 1)) problems.push("gainFromHiddenPile: a constant count must be a whole number of at least 1");
	}
}
/** The card selectors that take `random`: that many of their cards, by the game's seeded RNG. */
var RANDOM_SELECTORS = [
	"ref",
	"scenarioArea",
	"zone",
	"encounter",
	"encounterSetAside",
	"setAside",
	"victoryDisplay",
	"tucked"
];
/**
* A selector's `random` is a number of cards to pick ("1 of those cards at random", docs/phase7-wave9.md §3.40): a
* constant must be a whole number of at least 1, since the engine reads anything less as picking nothing, which would
* silently drop what the text names. A computed count is read when the effect resolves.
*/
function checkRandomPicks(value, path, problems) {
	if (Array.isArray(value)) {
		value.forEach((item, i) => checkRandomPicks(item, `${path}[${i}]`, problems));
		return;
	}
	if (value === null || typeof value !== "object") return;
	const record = value;
	const random = record.random;
	if (typeof record.kind === "string" && RANDOM_SELECTORS.includes(record.kind) && typeof random === "object" && random.kind === "const" && (typeof random.value !== "number" || !Number.isInteger(random.value) || random.value < 1)) problems.push(`${path}: a ${record.kind} selector's random count must be a whole number of at least 1`);
	for (const [key, item] of Object.entries(record)) checkRandomPicks(item, `${path}.${key}`, problems);
}
/**
* `Predicate topOfDeckFaceup { deck: "encounter", boostAreaIcons }` (docs/phase7-wave9.md §3.42): a bound on the icons
* the showing card prints. An empty bound asks nothing, and one no count can meet is always false; both are slips.
*/
function checkEncounterTopIcons(value, path, problems) {
	if (Array.isArray(value)) {
		value.forEach((item, i) => checkEncounterTopIcons(item, `${path}[${i}]`, problems));
		return;
	}
	if (value === null || typeof value !== "object") return;
	const record = value;
	if (record.kind === "topOfDeckFaceup" && record.boostAreaIcons !== void 0) {
		const bound = record.boostAreaIcons;
		const whole = (n) => typeof n === "number" && Number.isInteger(n) && n >= 0;
		if (record.deck !== "encounter") problems.push(`${path}: boostAreaIcons reads the encounter deck's top card`);
		if (bound.atLeast === void 0 && bound.atMost === void 0) problems.push(`${path}: boostAreaIcons needs atLeast or atMost`);
		else if (bound.atLeast !== void 0 && !whole(bound.atLeast) || bound.atMost !== void 0 && !whole(bound.atMost)) problems.push(`${path}: boostAreaIcons bounds must be whole numbers of at least 0`);
		else if (whole(bound.atLeast) && whole(bound.atMost) && bound.atLeast > bound.atMost) problems.push(`${path}: boostAreaIcons atLeast is above atMost`);
	}
	for (const [key, item] of Object.entries(record)) checkEncounterTopIcons(item, `${path}.${key}`, problems);
}
/**
* A `campaignLog` read of a `cardState` field (docs/phase7-wave9.md §3.74): `counter` (a value) and `face` (a
* predicate) each say something about one recorded card, so either without `card` reads nothing, and the two together
* are a value and a predicate in one spec.
*/
function checkCampaignLogReads(value, path, problems) {
	if (Array.isArray(value)) {
		value.forEach((item, i) => checkCampaignLogReads(item, `${path}[${i}]`, problems));
		return;
	}
	if (value === null || typeof value !== "object") return;
	const record = value;
	if (record.kind === "campaignLog" && typeof record.field === "string") {
		if (record.counter !== void 0 && record.card === void 0) problems.push(`${path}: a campaignLog counter read names no card`);
		if (record.face !== void 0 && record.card === void 0) problems.push(`${path}: a campaignLog face read names no card`);
		if (record.counter !== void 0 && record.face !== void 0) problems.push(`${path}: a campaignLog read takes counter (a value) or face (a predicate), not both`);
		if (record.counter === "") problems.push(`${path}: a campaignLog counter read names no counter`);
	}
	for (const [key, item] of Object.entries(record)) checkCampaignLogReads(item, `${path}.${key}`, problems);
}
/** Whether anything inside `value` is a spec whose `kind` passes `test`. */
function readsKind(value, test) {
	if (Array.isArray(value)) return value.some((item) => readsKind(item, test));
	if (typeof value !== "object" || value === null) return false;
	const record = value;
	if (typeof record.kind === "string" && test(record.kind)) return true;
	return Object.values(record).some((item) => readsKind(item, test));
}
/** Every effect in the tree, including nested branches and deferred effects. */
function allEffects(effects) {
	return effects.flatMap((effect) => [effect, ...allEffects(nestedLists(effect).flat())]);
}
function nestedLists(effect) {
	switch (effect.kind) {
		case "if": return [effect.then, effect.otherwise ?? []];
		case "chooseOne": return effect.options.map((o) => o.effects);
		case "forEachPlayer":
		case "inGroup":
		case "sentence":
		case "atEndOfAttack":
		case "atEndOfActivation":
		case "atEndOfThwart":
		case "atEndOfRound":
		case "afterNextCardPlayed": return [effect.effects];
		case "replaceTriggeringEvent": return [effect.with];
		case "repeatWhile":
		case "repeatTimes":
		case "forEachCard": return [effect.effects];
		case "enemyScheme": return effect.wouldPlaceThreat ? [effect.wouldPlaceThreat] : [];
		default: return [];
	}
}
/**
* An attack/thwart effect is what the engine resolves as the labeled action, so
* it must sit on an ability with that label (stunned/confused cancel it). The
* converse isn't required: a label can decorate other effects (Emergency is a
* "(thwart)" that reduces the threat a scheme activation places).
*/
function checkLabels(definition, problems) {
	const kinds = new Set(allEffects(definition.effects).map((e) => e.kind));
	if (kinds.has("attack") && !(definition.label ?? []).includes("attack") && !hasUnlabeledAttackOptOut(definition)) problems.push("an attack effect belongs to an (attack)-labeled ability (opt out with allowUnlabeledAttack for a documented exception like Dance of Death, FAQ \"Dance of Death (#4)\", RRG 1.8 p. 59)");
	if (kinds.has("thwart") && !(definition.label ?? []).includes("thwart")) problems.push("a thwart effect belongs to a (thwart)-labeled ability");
}
var known = (scope, set, name) => set.has(name) || [...scope.prefixes].some((prefix) => name.startsWith(prefix));
/** Scans an effect's own fields (not its nested effect lists) for slot and var references. */
function checkRefs(value, scope, where, problems) {
	if (Array.isArray(value)) {
		for (const item of value) checkRefs(item, scope, where, problems);
		return;
	}
	if (typeof value !== "object" || value === null) return;
	const record = value;
	if (record.kind === "superlative") {
		checkRefs(record.among, scope, where, problems);
		const candidate = typeof record.slot === "string" ? record.slot : "candidate";
		checkRefs(record.measure, {
			...scope,
			slots: /* @__PURE__ */ new Set([...scope.slots, candidate])
		}, where, problems);
		return;
	}
	if (record.kind === "modifyStatUntil") {
		const { amount, kind: _kind, ...rest } = record;
		checkRefs(amount, {
			...scope,
			slots: /* @__PURE__ */ new Set([...scope.slots, "affected"])
		}, where, problems);
		checkRefs(rest, scope, where, problems);
		return;
	}
	if (record.kind === "dealDamage" && record.perTarget === true) {
		const { amount, kind: _kind, ...rest } = record;
		checkRefs(amount, {
			...scope,
			slots: /* @__PURE__ */ new Set([...scope.slots, "affected"])
		}, where, problems);
		checkRefs(rest, scope, where, problems);
		return;
	}
	if (record.kind === "slot" && typeof record.slot === "string" && !known(scope, scope.slots, record.slot)) problems.push(`${where}: slot "${record.slot}" is read before it is bound`);
	if ((record.kind === "var" || record.kind === "varAtLeast") && typeof record.name === "string" && !known(scope, scope.vars, record.name)) problems.push(`${where}: var "${record.name}" is read before it is bound`);
	const counted = record.kind === "groupPlayerCount" ? record.group : void 0;
	if (typeof counted === "object" && typeof counted.var === "string" && !known(scope, scope.vars, `${counted.var}.group`)) problems.push(`${where}: group "${counted.var}" is read before chooseGroup binds it`);
	const cardTypeIs = record.cardTypeIs;
	if (typeof cardTypeIs?.chosen === "string" && !known(scope, scope.vars, `${cardTypeIs.chosen}.made`)) problems.push(`${where}: card type "${cardTypeIs.chosen}" is read before it is chosen`);
	if (Array.isArray(record.excludeSlots)) {
		for (const slot of record.excludeSlots) if (typeof slot === "string" && !known(scope, scope.slots, slot)) problems.push(`${where}: excluded slot "${slot}" is never bound`);
	}
	if (typeof record.inSlot === "string" && !known(scope, scope.slots, record.inSlot)) problems.push(`${where}: slot "${record.inSlot}" is read before it is bound`);
	const consequential = record.consequential;
	if (typeof consequential === "object" && consequential !== null && "if" in consequential) {
		const reported = {
			...scope,
			prefixes: /* @__PURE__ */ new Set([
				...scope.prefixes,
				"attack.",
				"thwart."
			])
		};
		checkRefs(consequential.if, reported, where, problems);
	}
	if ((record.kind === "leader" || record.kind === "team") && record.of !== "yours" && record.of !== "enemy") problems.push(`${where}: ${record.kind} is of "yours" or "enemy"`);
	const playerOfKind = record.kind === "others" || record.kind === "nextAfter";
	for (const [key, item] of Object.entries(record)) {
		const kind = typeof item === "object" && item !== null ? item.kind : void 0;
		if (kind === "leader" && (PLAYER_FIELDS.has(key) || key === "of" && playerOfKind)) problems.push(`${where}: ${key} needs a player, and a leader is a card (yourTeam / enemyTeam name players)`);
		if (kind === "team" && TARGET_FIELDS.has(key)) problems.push(`${where}: ${key} needs a card, and a team is players (identityOf(team) names their identities)`);
		if (kind === "enemyTeamDecider" && TARGET_FIELDS.has(key)) problems.push(`${where}: ${key} needs a card, and enemyTeamChooses is the player who chooses for the enemy team`);
		if (key === "effects" || key === "then" || key === "otherwise" || key === "with" || key === "options") continue;
		if (key === "consequential") continue;
		checkRefs(item, scope, where, problems);
	}
}
/** Spec fields that only ever hold a `PlayerRef`, and ones that only ever hold a `TargetRef` (engine `spec.ts`). */
var PLAYER_FIELDS = /* @__PURE__ */ new Set([
	"player",
	"players",
	"chooser",
	"controller",
	"seat",
	"against",
	"owner",
	"deckOwner",
	"viewer",
	"controlledBy",
	"engagedWithPlayer",
	"inPlayAreaOf"
]);
var TARGET_FIELDS = /* @__PURE__ */ new Set([
	"target",
	"targets",
	"card",
	"cards",
	"character",
	"enemy",
	"enemies",
	"villain",
	"scheme",
	"attacker",
	"minion",
	"attachTo"
]);
function bindsOf(effect, scope) {
	switch (effect.kind) {
		case "chooseTarget":
		case "chooseCards":
			scope.slots.add(effect.slot);
			scope.vars.add(UNRESOLVED_VAR);
			return;
		case "choosePlayer":
		case "bindTargets":
			scope.slots.add(effect.slot);
			return;
		case "selectCards":
			scope.slots.add(effect.slot);
			scope.vars.add(`${effect.slot}.count`);
			return;
		case "assignDamage":
			if (effect.bind) scope.prefixes.add(`${effect.bind}.`);
			return;
		case "pairCards":
			scope.slots.add(`${effect.bind}.matched`);
			scope.slots.add(`${effect.bind}.paired`);
			scope.vars.add(`${effect.bind}.pairs`);
			scope.vars.add(`${effect.bind}.count`);
			return;
		case "findCard":
			if (effect.bind) scope.slots.add(effect.bind);
			return;
		case "gainFromHiddenPile":
		case "revealHiddenPile":
			if (effect.bind) scope.vars.add(`${effect.bind}.count`);
			return;
		case "draw":
		case "lookAt":
			if (effect.bind) {
				scope.slots.add(effect.bind);
				scope.vars.add(`${effect.bind}.count`);
			}
			if (effect.kind === "lookAt") for (const name of effect.bindAt ?? []) scope.slots.add(name);
			return;
		case "putIntoPlay":
		case "putIntoPlayAsHost":
		case "addVillain":
			if (effect.bind) {
				scope.slots.add(effect.bind);
				scope.vars.add(`${effect.bind}.count`);
			}
			return;
		case "resolveSpecials":
			if (effect.bind) {
				scope.vars.add(`${effect.bind}.count`);
				scope.prefixes.add(`${effect.bind}.`);
			}
			return;
		case "discardEncounterUntil":
		case "discardDeckUntil":
		case "searchCollection":
			scope.slots.add(effect.bind);
			scope.vars.add(`${effect.bind}.count`);
			if (effect.kind === "discardDeckUntil" && effect.bindAll !== void 0) {
				scope.slots.add(effect.bindAll);
				scope.prefixes.add(`${effect.bindAll}.`);
			}
			return;
		case "moveCards":
		case "enemyAttack":
		case "enemyScheme":
		case "enemyActivation":
		case "attack":
		case "thwart":
		case "dealDamage":
		case "heal":
		case "placeThreat":
		case "removeThreat":
		case "discardEncounterCards":
			if (effect.bind) {
				scope.slots.add(effect.bind);
				scope.prefixes.add(`${effect.bind}.`);
			}
			return;
		case "spendResources":
		case "chooseNumber":
		case "chooseGroup":
		case "countBoostIcons":
		case "chooseCardType":
		case "reportFact":
			scope.prefixes.add(`${effect.bind}.`);
			return;
		case "setVar":
			scope.vars.add(effect.name);
			return;
		case "cancelBoostIcons":
		case "discardBoostCard":
		case "cancelBoostAbility":
		case "enemyAttacksEnemy":
		case "friendlyCharacterAttacks":
		case "dealIndirectDamage":
		case "moveThreat":
		case "divide":
		case "preventDamage":
		case "reduceDamageTo":
		case "shuffleInSetAsideModularSet":
			if (effect.bind) scope.prefixes.add(`${effect.bind}.`);
			return;
		case "addCounters":
		case "giveStatus":
		case "removeStatus":
		case "removeCounters":
			if (effect.bind) scope.prefixes.add(`${effect.bind}.`);
			return;
		default: return;
	}
}
/**
* `loops`: the `bind` names of the bound `forEachPlayer` / `forEachCard` loops `walk` is inside, outermost first (a
* nested loop must not reuse one).
*/
function walk(effects, scope, path, problems, loops = []) {
	effects.forEach((effect, index) => {
		const where = `${path}[${index}] ${effect.kind}`;
		if (effect.kind === "chooseOne") {
			effect.options.forEach((option, i) => {
				if (option.condition) checkRefs(option.condition, scope, `${where} option ${i}`, problems);
				walk(option.effects, scope, `${where}.options[${i}]`, problems, loops);
			});
			return;
		}
		if (effect.kind === "repeatWhile") {
			walk(effect.effects, scope, `${where}/0`, problems, loops);
			checkRefs(effect.while, scope, `${where} while`, problems);
			return;
		}
		if (effect.kind === "repeatTimes") {
			if (effect.times.kind === "const" && !(Number.isInteger(effect.times.value) && effect.times.value >= 1)) problems.push(`${where}: times must be a whole number of at least 1`);
			if (effect.effects.length === 0) problems.push(`${where}: repeats no effects`);
			checkRefs(effect.times, scope, `${where} times`, problems);
			const pass = {
				slots: new Set(scope.slots),
				vars: new Set(scope.vars),
				prefixes: new Set(scope.prefixes)
			};
			walk(effect.effects, pass, `${where}/0`, problems, loops);
			return;
		}
		if (effect.kind === "forEachPlayer" && effect.bind !== void 0) {
			const prefix = `${effect.bind}.`;
			if (effect.bind.length === 0) problems.push(`${where}: forEachPlayer bind needs a name`);
			else if (scope.prefixes.has(prefix) || [...scope.vars, ...scope.slots].some((name) => name.startsWith(prefix)) || loops.includes(effect.bind)) problems.push(`${where}: forEachPlayer bind "${effect.bind}" is already bound earlier in the ability`);
			checkRefs(effect.players, scope, `${where} players`, problems);
			const bound = {
				slots: /* @__PURE__ */ new Set(),
				vars: /* @__PURE__ */ new Set(),
				prefixes: /* @__PURE__ */ new Set()
			};
			for (const inner of allEffects(effect.effects)) bindsOf(inner, bound);
			for (const name of [...bound.vars, ...bound.slots]) if (scope.vars.has(name) || scope.slots.has(name)) problems.push(`${where}: a forEachPlayer bind pass binds "${name}", which the ability already holds; use a new name`);
			const pass = {
				slots: new Set(scope.slots),
				vars: new Set(scope.vars),
				prefixes: new Set(scope.prefixes)
			};
			walk(effect.effects, pass, `${where}/0`, problems, [...loops, effect.bind]);
			scope.prefixes.add(prefix);
			return;
		}
		if (effect.kind === "forEachCard") {
			if (effect.slot.length === 0) problems.push(`${where}: forEachCard needs a slot name for the pass's card`);
			if (scope.slots.has(effect.slot)) problems.push(`${where}: forEachCard slot "${effect.slot}" is already bound earlier in the ability`);
			if (effect.effects.length === 0) problems.push(`${where}: forEachCard repeats no effects`);
			checkRefs(effect.cards, scope, `${where} cards`, problems);
			const pass = {
				slots: /* @__PURE__ */ new Set([...scope.slots, effect.slot]),
				vars: new Set(scope.vars),
				prefixes: new Set(scope.prefixes)
			};
			if (effect.bind !== void 0 && loops.includes(effect.bind)) problems.push(`${where}: forEachCard bind "${effect.bind}" is already an enclosing loop's bind`);
			walk(effect.effects, pass, `${where}/0`, problems, effect.bind === void 0 ? loops : [...loops, effect.bind]);
			if (effect.bind !== void 0) {
				if (effect.bind.length === 0) problems.push(`${where}: forEachCard bind needs a name`);
				scope.prefixes.add(`${effect.bind}.`);
			}
			return;
		}
		if (effect.kind === "inGroup") {
			if (effect.effects.length === 0) problems.push(`${where}: inGroup resolves no effects`);
			if (typeof effect.group === "object" && !known(scope, scope.vars, `${effect.group.var}.group`)) problems.push(`${where}: group "${effect.group.var}" is read before chooseGroup binds it`);
			if (readsKind(effect.effects, (kind) => kind === "inGroup" || kind === "chooseGroup")) problems.push(`${where}: a block resolved in a group's area cannot name another group`);
			if (readsKind(effect.effects, (kind) => kind.startsWith("event"))) problems.push(`${where}: a block resolved in a group's area cannot read the triggering event`);
			walk(effect.effects, {
				slots: /* @__PURE__ */ new Set(),
				vars: /* @__PURE__ */ new Set(),
				prefixes: /* @__PURE__ */ new Set()
			}, `${where}/0`, problems, loops);
			return;
		}
		if (effect.kind === "enemyScheme" && effect.wouldPlaceThreat) {
			const { wouldPlaceThreat, ...scheme } = effect;
			if (wouldPlaceThreat.length === 0) problems.push(`${where}: wouldPlaceThreat resolves no effects`);
			checkRefs(scheme, scope, where, problems);
			walk(wouldPlaceThreat, {
				slots: new Set(scope.slots),
				vars: new Set(scope.vars),
				prefixes: new Set(scope.prefixes)
			}, `${where}/0`, problems, loops);
			bindsOf(effect, scope);
			return;
		}
		if (effect.kind === "giveStatus" && effect.replacing === effect.status) problems.push(`${where}: a status card is replaced with a different status card (replacing equals status)`);
		if (effect.kind === "removeStatus" && effect.count !== void 0 && !(Number.isInteger(effect.count) && effect.count >= 1)) problems.push(`${where}: count must be a whole number of at least 1`);
		if (effect.kind === "attach" && effect.as === "heldMinion" && effect.facedown === true) problems.push(`${where}: a held minion is attached faceup (as: "heldMinion" with facedown)`);
		if (effect.kind === "attach" && effect.as === "captive" && effect.facedown === true) problems.push(`${where}: a captive ally is attached faceup (as: "captive" with facedown)`);
		if (effect.kind === "defeat" && effect.ignoreWhenDefeated !== void 0 && effect.ignoreWhenDefeated !== true) problems.push(`${where}: ignoreWhenDefeated is true or absent`);
		if (effect.kind === "grantTraitUntil" && effect.trait === void 0 === (effect.traitsOf === void 0)) problems.push(`${where}: needs exactly one of trait and traitsOf`);
		if (effect.kind === "raiseMoment") {
			for (const slot of effect.carry ?? []) if (!scope.slots.has(slot)) problems.push(`${where}: carried slot "${slot}" is not bound before the moment`);
		}
		checkRefs(effect, scope, where, problems);
		nestedLists(effect).forEach((list, i) => walk(list, scope, `${where}/${i}`, problems, loops));
		bindsOf(effect, scope);
	});
}
function checkBindings(definition, problems) {
	const scope = {
		slots: /* @__PURE__ */ new Set(),
		vars: /* @__PURE__ */ new Set(["x"]),
		prefixes: /* @__PURE__ */ new Set([
			"paid.",
			"overpaid.",
			"sequence.",
			"self.counters."
		])
	};
	const trigger = definition.trigger;
	if (trigger.kind === "response" && trigger.on && kindsOfPattern(trigger.on).includes("momentRaised")) scope.prefixes.add(MOMENT_PREFIX);
	if (trigger.kind === "response" && trigger.on && kindsOfPattern(trigger.on).includes("abilityResolved")) scope.prefixes.add(MOMENT_PREFIX);
	if (trigger.kind === "response" && trigger.on && kindsOfPattern(trigger.on).includes("endPhaseCardsReadied")) scope.slots.add(READIED_CARDS_SLOT);
	if ((trigger.kind === "response" || trigger.kind === "interrupt") && trigger.on?.together === true) scope.slots.add(TOGETHER_TARGETS_SLOT);
	if (trigger.kind === "preparation") scope.slots.add(GRANTED_BY_SLOT);
	const additionalPlayCost = trigger.kind === "constant" && trigger.additionalCostToPlay !== void 0;
	if (definition.cost?.conditional && !additionalPlayCost) scope.vars.add("cost.condition");
	if (definition.trigger.kind === "resource") scope.slots.add(PAID_FOR_SLOT);
	for (const cost of definition.cost ? costVariants(definition.cost) : []) {
		if (cost.discardFromHand) {
			scope.slots.add("discard");
			if (cost.discardFromHand.bind) scope.vars.add(cost.discardFromHand.bind);
		}
		if (cost.discardSelf) {
			scope.vars.add("self.threat");
			scope.vars.add("self.damage");
		}
		if (cost.payPrintedCostOf) scope.slots.add(cost.payPrintedCostOf.slot);
		if (cost.chooseCard) scope.slots.add(cost.chooseCard.slot);
		if (cost.discardFromDeckSlot !== void 0) scope.slots.add(cost.discardFromDeckSlot);
		if (cost.attach) {
			scope.slots.add(cost.attach.to.slot);
			if (cost.attach.bind) scope.slots.add(cost.attach.bind);
		}
		if (cost.searchEncounterIntoPlay) scope.slots.add(cost.searchEncounterIntoPlay.slot);
		for (const component of [cost, ...cost.either ?? []]) {
			const look = component.encounterLookDiscard;
			if (!look) continue;
			scope.slots.add(look.slot);
			scope.vars.add(`${look.slot}.count`);
			scope.vars.add(`${look.slot}.boostIcons`);
		}
		for (const component of [cost, ...cost.either ?? []]) {
			const fromEncounter = component.discardFromEncounterDeck;
			if (!fromEncounter) continue;
			scope.slots.add(fromEncounter.slot);
			for (const total of [
				"count",
				"chosen",
				"boostIcons",
				"starIcons",
				"physical",
				"mental",
				"energy",
				"wild"
			]) scope.vars.add(`${fromEncounter.slot}.${total}`);
		}
		if (cost.resourcesX) scope.vars.add(cost.resourcesX.bind);
		if (cost.resourcesEqualTo !== void 0) scope.vars.add("cost.resources");
		if (isResourcesChoice(cost.resources)) scope.vars.add("cost.resources");
		if (cost.damageSelf !== void 0 && typeof cost.damageSelf !== "number") scope.vars.add("cost.damageSelf");
		if (cost.removeThreat) scope.vars.add("cost.removeThreat");
		if (typeof cost.discardFromDeck === "object" && "choose" in cost.discardFromDeck) scope.vars.add("cost.discardFromDeck");
		for (const component of [cost, ...cost.either ?? []]) if (component.spendCounters?.bind) scope.vars.add(component.spendCounters.bind);
		if (cost.either) scope.vars.add("cost.branch");
		for (const component of [cost, ...cost.either ?? []]) {
			if (component.removeThreat?.choose) scope.slots.add(component.removeThreat.choose.slot);
			if (component.dealDamage?.choose) scope.slots.add(component.dealDamage.choose.slot);
			if (component.dealEncounterCardsTo) scope.slots.add(component.dealEncounterCardsTo.slot);
			if (component.healCharacter) scope.slots.add(component.healCharacter.slot);
			if (component.chooseTarget) scope.slots.add(component.chooseTarget.slot);
		}
		for (const { pick } of [cost, ...cost.either ?? []].flatMap((component) => inPlayPicksOf(component))) {
			scope.slots.add(pick.slot);
			if (pick.bindHosts) scope.slots.add(pick.bindHosts);
			if (pick.snapshotStats) for (const stat of [
				"thw",
				"atk",
				"def"
			]) scope.vars.add(`${pick.slot}.${stat}`);
			if (pick.bind) scope.vars.add(pick.bind);
		}
	}
	if (definition.trigger.kind === "constant") {
		const { modifiers, rules, ...rest } = definition.trigger;
		checkRefs(rest, scope, "constant", problems);
		rules?.forEach((rule) => {
			checkRefs(rule, rule.kind === "minDamageTakenPerAttack" || rule.kind === "multiplyStat" ? {
				...scope,
				slots: /* @__PURE__ */ new Set([...scope.slots, "affected"])
			} : scope, "constant", problems);
		});
		if (modifiers !== void 0) {
			const reading = {
				...scope,
				slots: /* @__PURE__ */ new Set([...scope.slots, "affected"])
			};
			modifiers.forEach((modifier, index) => {
				const { while: condition, amount, ...other } = modifier;
				checkRefs(other, scope, "constant", problems);
				if (condition !== void 0) checkRefs(condition, reading, `constant modifiers[${index}] while`, problems);
				if (typeof amount !== "number") checkRefs(amount, reading, `constant modifiers[${index}] amount`, problems);
			});
		}
		if (definition.trigger.additionalCostToPlay) walk(definition.effects, scope, "effects", problems);
		return;
	}
	walk(definition.effects, scope, "effects", problems);
}
/**
* Defines a module of card abilities keyed by their `AbilityReference` ids
* (`<cardCode>.<slug>`). Throws on the first import if any definition is
* malformed, so a broken card fails loudly in every test that loads it.
*/
function defineAbilities(definitions) {
	return definitions;
}
/** Merges ability modules into one registry; an id defined twice is an error. */
function mergeRegistries(...modules) {
	const merged = {};
	for (const module of modules) for (const [id, definition] of Object.entries(module)) {
		if (id in merged) throw new Error(`ability ${id} is defined twice`);
		merged[id] = definition;
	}
	return merged;
}
// ../cards/src/dsl/engine-only-features.ts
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
var ALREADY_STEADY_OR_STALWART = query("villain", {
	hostOfSelf: true,
	anyOf: [{
		withKeyword: "steady",
		keywordNotFromSelf: true
	}, {
		withKeyword: "stalwart",
		keywordNotFromSelf: true
	}]
});
var ENGINE_ONLY_DSL_EXAMPLES = {
	"engine-only.agile": constant(agile(1, {
		categories: ["hero"],
		controller: "you"
	})),
	"engine-only.last-played": constant(costModifier({
		delta: -1,
		appliesTo: { self: true },
		activeIn: "hand",
		while: lastPlayedThisRound(query("event", { identitySetOf: you }))
	})),
	"engine-only.per-player-blank": action(blankTextBoxForPlayers(self, eachPlayer, "endOfPhase")),
	"engine-only.basic-power-boost": heroInterrupt(on.basicPowerUsing(YOUR_IDENTITY), giveBasicPowerBoostCard()),
	"engine-only.tagged": tagged("pinkBubble", draw(1)),
	"engine-only.resolve-one-tagged": action(resolveOneTagged("pinkBubble")),
	"engine-only.resolve-all-tagged": action(resolveTagged("pinkBubble", {
		of: self,
		bind: "bubbles"
	})),
	"engine-only.tagged-count": action(dealDamage(taggedAbilitiesOn("pinkBubble", { controller: "you" }), theVillain)),
	"engine-only.has-tagged": constant(costModifier({
		delta: 2,
		appliesTo: query("upgrade", {
			controller: "you",
			...hasTaggedAbility("pinkBubble")
		})
	})),
	"engine-only.extra-player-phase": forcedInterrupt(on.phaseBeginning("villain"), cancelIt(), replaceNextVillainPhaseWithPlayerPhase()),
	"engine-only.boost-cancels-activation": boost(cancelBoostedActivation()),
	"engine-only.lose-keyword": action(loseKeywordUntil({ name: "guard" }, theVillain, "endOfRound")),
	"engine-only.lose-trait": action(loseTraitUntil(trait("ELITE"), theVillain, "endOfRound")),
	"engine-only.lasting-flip-lock": action(applyRuleUntil({
		kind: "cannotFlip",
		target: query("upgrade", { controller: "you" })
	}, "nextVillainPhaseBegins")),
	"engine-only.random-in-play": action(selectCards("upgrade", cards(each(query("upgrade", { controller: "you" })), void 0, { random: 1 })), discard(chosen("upgrade"))),
	"engine-only.enemy-attacks-enemy-bind": forcedInterrupt(on.enemyAttacks("self"), instead(enemyAttacksEnemy(self, theVillain, { bind: "hit" }))),
	"engine-only.facedown-into-area": action(moveCards(topOfDeck(1), { scenarioArea: "Damnation" }, void 0, { facedown: true })),
	"engine-only.random-from-area": action(moveCards(scenarioArea("Damnation", void 0, { random: 1 }), "deckShuffle")),
	"engine-only.set-aside-destination": constant(setAsideDestination("Damnation", {
		facedown: true,
		from: ["deck"]
	})),
	"engine-only.double-stat": constant(doubleStat("thw", YOUR_IDENTITY)),
	"engine-only.min-damage-taken": constant(minDamageTaken(YOUR_IDENTITY, statOf({
		kind: "slot",
		slot: "affected"
	}, "def"))),
	"engine-only.resources-as-wild": constant(resourcesGeneratedAsWild(you)),
	"engine-only.facedown-from-discard": action(putIntoPlayFacedown(you, {
		kind: "minion",
		traits: [trait("MYSTIC")]
	}, 1, { from: "discard" })),
	"engine-only.put-into-area": forcedResponse(on.cardPutIntoScenarioArea("Damnation", {
		from: "deck",
		notFromSelf: true
	}), moveCards(topOfDeck(1, eventPlayer), { scenarioArea: "Damnation" }, void 0, { facedown: true })),
	"engine-only.activation-boost-card": response(on.yourTurnBegins(), { cost: discardThis }, enemyActivates(theVillain, {
		against: you,
		boostCards: self
	})),
	"engine-only.attached-only-in-play": constant(cannotBeAttachedUnlessInPlay),
	"engine-only.keyword-not-from-self": constant(gainsKeyword({ name: "steady" }, query("villain", { hostOfSelf: true }), { while: not(exists(ALREADY_STEADY_OR_STALWART)) }), gets("hp", perHero(4), query("villain", { hostOfSelf: true }), { while: exists(ALREADY_STEADY_OR_STALWART) })),
	"engine-only.cards-readied-at-phase-end": response(on.yourCardsReadiedAtPhaseEnd(), repeatTimes(min(scaled(countOf(query("upgrade", { inSlot: "readied.cards" })), { divide: {
		by: 2,
		round: "down"
	} }), 3), chooseOne(option("Deal 1 damage to an enemy", chooseTarget("enemy", query("enemy")), dealDamage(1, chosen("enemy"))), option("Remove 1 threat from a scheme", chooseTarget("scheme", query("scheme")), removeThreat(1, chosen("scheme")))))),
	"engine-only.use-action-ability": heroResponse(after.defends(YOUR_IDENTITY), { cost: exhaustThis }, useActionAbility()),
	"engine-only.extra-damage-per-counter": constant(attacksDealAdditionalDamage(1, {
		target: query("enemy"),
		perCounterOnTarget: "exposed"
	})),
	"engine-only.overdefeated": response(on.schemeDefeated(query("sideScheme"), { byYou: true }), { while: overdefeated }, discard(self)),
	"engine-only.card-unattached": response(on.cardUnattached(query("upgrade", { name: "Yaka Arrow" }), { from: query("enemy") }), dealDamage(1, eventTarget)),
	"engine-only.card-discarded-from-hand": response(on.cardDiscardedFromHand({
		card: query([], { classification: "identitySpecific" }),
		yours: true
	}), moveCards(cards(eventTarget), "hand")),
	"engine-only.double-next-card-spent": response(on.youSpendThis(), applyRuleUntil(doubleNextCardSpent(), "endOfRound")),
	"engine-only.cannot-leave-host": constant(upgradesCannotBeRemoved()),
	"engine-only.find-anywhere": action(findCard(query("upgrade", { name: "Tahlei" }), "hand", {
		owner: you,
		anywhere: true
	})),
	"engine-only.ignore-boost-abilities": constant(ignoreBoostAbilities({ self: true }, { while: attackInProgress({
		attacker: { self: true },
		target: query("minion")
	}) })),
	"engine-only.boost-icons-multiplied": constant(boostIconsCount(2, query("villain"), { while: attackInProgress({
		attacker: query("villain"),
		target: query("minion")
	}) })),
	"engine-only.activates-before-villain": constant(activatesBeforeVillain()),
	"engine-only.cannot-have-status-from": constant(cannotHaveStatus(["stunned"], { from: query("minion") })),
	"engine-only.attacked-by-enemy-extra-boost": forcedInterrupt(on.thisIsAttacked({ by: query("villain") }), modifyAttack({ extraBoostCards: 1 })),
	"engine-only.attack-ignores-guard": heroAction({ label: ["attack"] }, anAttackableEnemy("enemy"), attack(4, chosen("enemy"), { ignores: ["guard"] })),
	"engine-only.flip-cards-cost": heroAction({ cost: eitherCost(exhaustCardsCost(query("upgrade", { name: "Arms (Intact)" })), [flipCardsCost(query("upgrade", { name: "Arms (Intact)" })), takeDamageCost(2, { unpreventable: true })]) }, draw(1)),
	"engine-only.generates-for-ability": resource({ wild: 1 }, {
		cost: exhaustThis,
		generatesFor: query("upgrade"),
		forAbility: true
	}),
	"engine-only.hand-resource-for-itself": resource(generatesAmount("wild", countOf(query("upgrade", { inSlot: "exhausted" }))), {
		inHand: true,
		cost: exhaustCardsCost(query("upgrade", {
			controller: "you",
			anyTrait: [trait("Weapon"), trait("Tech")]
		}), {
			min: 1,
			slot: "exhausted"
		})
	}),
	"engine-only.generates-for-aspect": resource({ wild: 1 }, {
		cost: exhaustThis,
		generatesFor: query([], { aspect: "pool" })
	})
};
// ../cards/src/playable/unscripted.ts
var UNSCRIPTED_ENCOUNTER_SET_IDS = /* @__PURE__ */ new Set([]);
/** Whether a scenario is playable: none of its own sets (or its villains' own sets) is gated. */
function scenarioIsScripted(scenario) {
	return ![...scenario.encounterSetIds, ...scenario.multipleVillains?.villains.flatMap((v) => v.encounterSetIds) ?? []].some((id) => UNSCRIPTED_ENCOUNTER_SET_IDS.has(id));
}
/**
* The scenario as the playable pool offers it: a restricted or open pool of modular sets (Thunderbolts' ten) without
* the gated sets, and a recommendation without them. A scenario with no pool is returned as it is.
*/
function playableScenarioRecord(scenario) {
	const pool = scenario.modularSetPool;
	const recommended = scenario.recommendedModularSetIds.filter((id) => !UNSCRIPTED_ENCOUNTER_SET_IDS.has(id));
	if (!pool && recommended.length === scenario.recommendedModularSetIds.length) return scenario;
	return {
		...scenario,
		recommendedModularSetIds: recommended,
		...pool ? { modularSetPool: {
			...pool,
			setIds: pool.setIds.filter((id) => !UNSCRIPTED_ENCOUNTER_SET_IDS.has(id))
		} } : {}
	};
}
// ../cards/src/modular-pool.ts
/**
* Which modular encounter sets a scenario's setup uses (docs/phase7-wave6.md §3.63): the sets shuffled in, the sets
* set aside, and the extra sets the players add on top. Generic over `Scenario.modularSetPool`,
* `Scenario.setAsideModularSetCount` and `EncounterSet.extraModular`; a scenario builder calls it and turns the ids into
* `GameSetupConfig.encounterDeck` / `setAsideModularSets`.
*
* - A restricted pool (Spiral 39015a, Mojo 39025a; §4 Q44): every pick, the players' or a random one, comes from it.
* - An unrestricted pool (MaGog 39002a's italic "1 random modular set from the MojoMania scenario pack"): the players
*   may name any modular set; a random pick draws from the pool.
* - Without a pool the scenario keeps its old default, `recommendedModularSetIds`.
* - An extra modular set (Longshot; §4 Q43, MojoMania insert p. 2: "Longshot does not count as one of those sets") is
*   added only when the players ask for it, never counted, never a random pick and never set aside.
*
* Random picks use their own stream seeded from the game's seed, so the same seed always builds the same game and the
* engine's own RNG (`GameState.rng`, started from the same seed) is untouched.
*/
/** Every encounter set of the playable pool, each once, in wave order: what a modular pick is checked against at any scenario. */
var PLAYABLE_ENCOUNTER_SETS = [...new Map([
	...CORE_ENCOUNTER_SETS,
	...WAVE1_ENCOUNTER_SETS,
	...WAVE2_ENCOUNTER_SETS,
	...WAVE3_ENCOUNTER_SETS,
	...WAVE4_ENCOUNTER_SETS,
	...WAVE5_ENCOUNTER_SETS,
	...WAVE6_ENCOUNTER_SETS,
	...WAVE7_ENCOUNTER_SETS,
	...WAVE8_ENCOUNTER_SETS,
	...WAVE9_ENCOUNTER_SETS,
	...WAVE10_ENCOUNTER_SETS
].filter((set) => !UNSCRIPTED_ENCOUNTER_SET_IDS.has(set.id)).map((set) => [set.id, set])).values()];
/**
* Sets that are never a modular choice because the scenarios that use them bring them in themselves. Hope Summers
* (MC40 p. 5, "required when playing" Juggernaut, Mister Sinister and Stryfe; docs/phase7-wave7.md §1.12): her card has
* the setup keyword and "if Hope Summers leaves play, the players lose the game", so shuffling her into any other
* scenario is not a choice the game offers. The spec calls the set `extraModular`, which the data does not carry and
* which would offer her at every scenario, so the exclusion lives here until that is settled.
*
* Prelates (MC45 p. 14; docs/phase7-wave8.md section 1.12): the five Prelate minions are the reverse sides of the
* campaign's Overseer minions and are set aside by the Apocalypse scenario, whose own cards are the only ones that put
* one into play. The set holds no villain or main scheme card, so the data alone would call it modular.
*/
var SCENARIO_BOUND_SET_IDS = /* @__PURE__ */ new Set([
	"hope_summers",
	"prelates",
	"executive_board_evidence"
]);
/** Every scenario of the playable pool, in wave order. */
var PLAYABLE_SCENARIO_RECORDS = [
	...CORE_SCENARIOS,
	...WAVE1_SCENARIOS,
	...WAVE2_SCENARIOS,
	...WAVE3_SCENARIOS,
	...WAVE4_SCENARIOS,
	...WAVE5_SCENARIOS,
	...WAVE6_SCENARIOS,
	...WAVE7_SCENARIOS,
	...WAVE8_SCENARIOS,
	...WAVE9_SCENARIOS.filter(scenarioIsScripted).map(playableScenarioRecord),
	...WAVE10_SCENARIOS.filter(scenarioIsScripted).map(playableScenarioRecord)
];
/** Every set some scenario names as its Standard or Expert set: never a modular choice anywhere (RRG 1.8 pp. 40, 19). */
var DIFFICULTY_SET_IDS = new Set(PLAYABLE_SCENARIO_RECORDS.flatMap((scenario) => [...scenario.standardEncounterSetIds, ...scenario.expertEncounterSetIds]));
/**
* A set that belongs to one scenario (RRG 1.8 Appendix IV FAQ, "Modular Encounter Sets": a set is modular unless it is
* scenario-specific): it holds a villain or main scheme card, which names the scenario it is for.
*/
var SCENARIO_SPECIFIC_SET_IDS = (() => {
	const ids = /* @__PURE__ */ new Set();
	for (const card of PLAYABLE_CARDS) if ("encounterSetIds" in card && (card.type === "villain" || card.type === "main_scheme")) for (const id of card.encounterSetIds) ids.add(id);
	return ids;
})();
function isScenarioSpecificSet(setId) {
	return SCENARIO_SPECIFIC_SET_IDS.has(setId);
}
/** Every set a scenario builds its game from itself: its own sets and each villain's. (A separate deck's set, Future Past, is drawn from the cards the set brings: it is a modular set.) */
function scenarioOwnSetIds(scenario) {
	return /* @__PURE__ */ new Set([...scenario.encounterSetIds, ...scenario.multipleVillains?.villains.flatMap((v) => v.encounterSetIds) ?? []]);
}
/**
* Who leads a sided scenario and which side, as a refusal says it: "Captain America leads the resistance", "Iron Man
* leads the registration side". The leader is the scenario's villain card (docs/phase7-wave10.md §1.4).
*/
function scenarioSideClause(scenario) {
	return `${PLAYABLE_CARDS.find((card) => card.id === scenario.villainCardId)?.name ?? scenario.name} leads the ${scenario.side === "resistance" ? "resistance" : "registration side"}`;
}
/**
* Why `id` cannot be one of `scenario`'s modular sets, or null when it can. RRG 1.8 "Modular Encounter Set" (p. 29):
* "added to a scenario ... as an entire set"; the Standard and Expert sets are never a modular choice (pp. 40, 19), a
* nemesis set is its hero's (p. 30), a campaign-specific set is for its campaign (p. 11); MC21 p. 16: the Infinity
* Gauntlet set "cannot be used" with more than one villain.
*
* The Civil War side rule (MC56 p. 4: "You cannot mix registration and resistance modular sets."; ruling Jan 11, 2026:
* "you cannot use Registration modular sets with a Resistance leader, nor vice versa"): a set of the other side is
* refused. A set with no side is neutral and allowed at a sided scenario (MC56 p. 5, "modular sets from other products
* may be included"), and a sided set is allowed at a scenario with no side (p. 5, "fully compatible with the rest of
* Marvel Champions").
*/
function modularPickProblem(scenario, id, encounterSets) {
	const set = encounterSets.find((candidate) => candidate.id === id);
	if (!set) return `${id} is not an encounter set`;
	if (set.extraModular) return `${id} is an extra modular set and never counts as one (Q43)`;
	if (set.autoIncluded) return `${id} is included by a setup condition, never chosen (wave 7 Q44)`;
	if (SCENARIO_BOUND_SET_IDS.has(id)) return `${id} is brought in by the scenarios that require it, never chosen`;
	if (scenarioOwnSetIds(scenario).has(id)) return `${id} is already part of ${scenario.name}`;
	if (set.classification !== void 0 || DIFFICULTY_SET_IDS.has(id)) return `${id} is a Standard or Expert set, never a modular choice (RRG pp. 40, 19)`;
	if (set.nemesisOfIdentityId !== void 0) return `${id} is a hero's nemesis set`;
	if (set.campaignSpecific) return `${id} is a campaign set`;
	if (set.competitiveOnly) return `${id} is a competitive-mode set`;
	if (isScenarioSpecificSet(id)) return `${id} belongs to another scenario`;
	if (set.side !== void 0 && scenario.side !== void 0 && set.side !== scenario.side) return `${set.name} is a ${set.side} set; ${scenarioSideClause(scenario)} (MC56 p. 4)`;
	if (set.singleVillainOnly && scenario.multipleVillains) return `${id} cannot be used with more than one villain (MC21 p. 16)`;
	return null;
}
/**
* The picks for a scenario without a modular pool, checked: a scenario that takes no modular set (Breakout, The Hood, The
* Sinister Six) takes none, each pick is a set `modularPickProblem` accepts, none twice. No picks (`undefined`) is the
* scenario's recommendation, unchecked. How many picks a scenario wants is `checkModularPickCount`, asked by the app's
* entry point (`playableScenario`): the builders also serve tests that seat a partial list on purpose.
*/
function chosenModularSetIds(scenario, picks, encounterSets = PLAYABLE_ENCOUNTER_SETS) {
	if (picks === void 0) return scenario.recommendedModularSetIds;
	const label = scenario.name;
	if (modularPickCountRange(scenario).max === 0 && picks.length > 0) throw new Error(`${label} uses no modular encounter sets, got ${picks.length}`);
	if (new Set(picks).size !== picks.length) throw new Error(`${label}: a modular set is chosen twice`);
	for (const id of picks) {
		const problem = modularPickProblem(scenario, id, encounterSets);
		if (problem) throw new Error(`${label}: ${problem}`);
	}
	return picks;
}
/**
* How many modular sets the players pick at a scenario without a pool: the record's range when it has one (a Civil War
* leader's three or four, MC56 p. 4, through `modularSetCountRangeOf`), otherwise exactly `modularSetCount` (the
* recommendation's length when unset).
*/
function modularPickCountRange(scenario) {
	if (scenario.modularSetCountRange) return modularSetCountRangeOf(scenario);
	const count = scenario.modularSetCount ?? scenario.recommendedModularSetIds.length;
	return {
		min: count,
		max: count
	};
}
/** Why `count` modular picks is not a number this scenario takes, or null when it is (or the scenario draws from a pool). */
function modularPickCountProblem(scenario, count) {
	if (scenario.modularSetPool) return null;
	const { min, max } = modularPickCountRange(scenario);
	if (count >= min && count <= max) return null;
	return min === max ? `${scenario.name} uses ${min} modular set(s), got ${count}` : `${scenario.name} uses ${min} to ${max} modular sets, got ${count}`;
}
/** A scenario without a modular pool wants a number of picks in its range (`modularPickCountRange`). */
function checkModularPickCount(scenario, picks, customPicks = 0) {
	if (picks === void 0) return;
	const problem = modularPickCountProblem(scenario, picks.length + customPicks);
	if (problem) throw new Error(problem);
}
function randomPicks(from, count, rng) {
	const [shuffled, next] = shuffle(from, rng);
	return [shuffled.slice(0, count), next];
}
/** The modular, set-aside and extra sets for one game of `scenario`. Throws on a choice the scenario forbids. */
function chooseModularSets(scenario, encounterSets, options) {
	const label = scenario.name;
	const byId = new Map(encounterSets.map((set) => [set.id, set]));
	const pool = scenario.modularSetPool;
	const poolIds = pool?.setIds ?? [];
	const checkPicks = (ids, what) => {
		if (new Set(ids).size !== ids.length) throw new Error(`${label}: a ${what} set is chosen twice`);
		for (const id of ids) {
			if (byId.get(id)?.extraModular) throw new Error(`${label}: ${id} is an extra modular set and never counts as one (Q43)`);
			if (pool?.restricted) {
				if (!poolIds.includes(id)) throw new Error(`${label}: ${id} is not in the scenario's modular set pool (Q44)`);
			} else {
				const problem = modularPickProblem(scenario, id, encounterSets);
				if (problem) throw new Error(`${label}: ${id} is not a modular set (${problem})`);
			}
		}
	};
	let rng = createRng(options.seed);
	let modularSetIds;
	if (!pool) modularSetIds = chosenModularSetIds(scenario, options.modularSetIds, encounterSets);
	else {
		const count = scenario.modularSetCount ?? 1;
		if (options.modularSetIds) {
			if (options.modularSetIds.length !== count) throw new Error(`${label} uses ${count} modular set(s), got ${options.modularSetIds.length}`);
			checkPicks(options.modularSetIds, "modular");
			modularSetIds = options.modularSetIds;
		} else [modularSetIds, rng] = randomPicks(poolIds, count, rng);
	}
	const setAsideCount = setAsideModularSetCountFor(scenario, options.playerCount);
	let setAsideModularSetIds = [];
	if (options.setAsideModularSetIds || setAsideCount > 0) {
		if (options.setAsideModularSetIds) {
			if (options.setAsideModularSetIds.length !== setAsideCount) throw new Error(`${label}: expected ${setAsideCount} set-aside modular sets`);
			checkPicks(options.setAsideModularSetIds, "set-aside");
			setAsideModularSetIds = options.setAsideModularSetIds;
		} else {
			if (!pool) throw new Error(`${label}: choose its ${setAsideCount} set-aside modular sets`);
			[setAsideModularSetIds] = randomPicks(poolIds.filter((id) => !modularSetIds.includes(id)), setAsideCount, rng);
		}
		const both = setAsideModularSetIds.filter((id) => modularSetIds.includes(id));
		if (both.length > 0) throw new Error(`${label}: ${both.join(", ")} is both shuffled in and set aside`);
	}
	const extraModularSetIds = options.extraModularSetIds ?? [];
	if (new Set(extraModularSetIds).size !== extraModularSetIds.length) throw new Error(`${label}: an extra modular set is added twice`);
	for (const id of extraModularSetIds) if (!byId.get(id)?.extraModular) throw new Error(`${label}: ${id} is not an extra modular set`);
	return {
		modularSetIds,
		setAsideModularSetIds,
		extraModularSetIds
	};
}
/**
* The cards an extra modular set shuffles in. Longshot's set is one player-type ally with an encounter card back
* (39071, MojoMania insert p. 2: "has an encounter card back and forms its own one-card modular encounter set"), so
* its card names the set through `specificTo` rather than `encounterSetIds`; either link counts.
*/
function extraModularCardIds(setIds, pool) {
	const deck = [];
	for (const setId of setIds) {
		const members = pool.filter((card) => "encounterSetIds" in card && card.encounterSetIds.includes(setId) || "specificTo" in card && card.specificTo?.kind === "scenario" && card.specificTo.encounterSetId === setId && card.cardBack === "encounter");
		if (members.length === 0) throw new Error(`extra modular set ${setId} has no cards in this pool`);
		for (const card of members) for (let copy = 0; copy < card.quantityInSet; copy++) deck.push(card.id);
	}
	return deck;
}
// ../cards/src/core/setup.ts
/**
* The one place the old `difficulty` option and the new mode set (`@mc/content`'s `schema/modes.ts`, RRG 1.8
* pp. 28–29) are reconciled, shared by every scenario builder in this package.
*
* `modes` wins when both are given, so a caller that has a real mode set (a campaign, later a heroic level)
* doesn't have to keep a redundant `difficulty` in sync — but the two may not *disagree* about expert mode,
* because silently preferring one would change which villain stages a game starts at without saying so. A
* caller that passes neither gets standard mode, exactly as `options.difficulty ?? "standard"` did.
*
* `difficulty` is typed loosely because each builder's own option type already narrows it, and wave 1's
* `"extreme"` (The Wrecking Crew's per-villain version choice, `wave1/setup.ts`) is deliberately *not* an RRG
* mode: any value other than `"expert"` is non-expert as far as the mode set is concerned.
*/
function resolveModes(difficulty, modes) {
	if (!modes) return difficulty === "expert" ? { expert: true } : {};
	if (difficulty !== void 0 && difficulty === "expert" !== (modes.expert === true)) throw new Error(`difficulty "${difficulty}" and modes disagree about expert mode (modes.expert is ${modes.expert === true ? "set" : "absent"}); pass one or the other`);
	return modes;
}
var cardsById = new Map(CORE_CARDS.map((card) => [card.id, card]));
/** A Core starter deck as a player seat (quantities expanded; the identity isn't part of the deck). */
function starterDeckSetup(starterDeckId) {
	const starter = CORE_STARTER_DECKS.find((deck) => deck.id === starterDeckId);
	if (!starter) throw new Error(`no Core starter deck ${starterDeckId}`);
	return {
		identityCardId: starter.identityCardId,
		aspects: starter.aspects,
		deck: starter.cards.flatMap(({ cardId, quantity }) => Array.from({ length: quantity }, () => cardId))
	};
}
/**
* Every encounter card in these sets (`quantityInSet` copies each). The villain and main scheme cards aren't dealt,
* nor is a card that is only the other face of one (`otherFaceId`; Venom Goblin's Manhattan environments,
* docs/phase7-wave5.md §1.1), which enters play by that card flipping.
*/
function encounterCardsOf(setIds, pool = CORE_CARDS) {
	const deck = [];
	const setupTypes = ["villain", "main_scheme"];
	const faceOfSetupCard = (card) => card.otherFaceId !== void 0 && pool.some((other) => other.id === card.otherFaceId && setupTypes.includes(other.type));
	for (const setId of setIds) {
		const members = pool.filter((card) => "encounterSetIds" in card && card.encounterSetIds.includes(setId) && !setupTypes.includes(card.type) && !faceOfSetupCard(card));
		if (members.length === 0) throw new Error(`encounter set ${setId} has no cards in the card pool`);
		for (const card of members) for (let copy = 0; copy < card.quantityInSet; copy++) deck.push(card.id);
	}
	return deck;
}
/**
* Cards that belong to a modular set through `specificTo: { kind: "scenario" }` instead of `encounterSetIds` and carry the
* setup keyword: the Milano (16142, Ship Command: "Permanent. Setup."). RRG 1.8 "Setup (Keyword)" (p. 40) and setup
* step 11 (p. 51): a card with the setup keyword begins the game in play wherever its set is in the game. They are
* dealt with the encounter deck so the engine's step 11 finds and puts them into play (a scenario that owns the set,
* the four GMW Ship Command scenarios, sets the card aside instead and its own Setup text places it).
*/
function modularSetupCardIds(setIds, pool) {
	const ids = [];
	for (const card of pool) {
		if (!("specificTo" in card) || card.specificTo?.kind !== "scenario") continue;
		if (!setIds.includes(card.specificTo.encounterSetId)) continue;
		if ("encounterSetIds" in card && card.encounterSetIds.includes(card.specificTo.encounterSetId)) continue;
		if ("cardBack" in card && card.cardBack === "encounter") continue;
		if (!("keywords" in card) || !card.keywords.some((k) => k.name === "setup")) continue;
		for (let copy = 0; copy < card.quantityInSet; copy++) ids.push(card.id);
	}
	return ids;
}
/**
* The decks the encounter sets in a game bring with them (`EncounterSet.separateDecks`: the Infinity Gauntlet set's
* Infinity Stone deck, MC21 p. 16: "shuffle the six Infinity Stone environment cards together and set them aside,
* facedown"), built at setup with no card text asking. Keyed on the set, not the scenario: the Gauntlet "may be used in
* other scenarios", so every builder asks this of the sets it shuffles in.
*/
function setSeparateDecks(setIds) {
	return PLAYABLE_ENCOUNTER_SETS.filter((set) => setIds.includes(set.id) && set.separateDecks).flatMap((set) => set.separateDecks.map((deck) => ({
		...deck,
		buildAtSetup: true
	})));
}
/** A double-sided encounter card whose two faces are both in one deck is one card: its front face (the waves' `withoutBackFaces`). */
function withoutBackFaces(deck, pool) {
	const byId = new Map(pool.map((card) => [card.id, card]));
	const inDeck = new Set(deck);
	return deck.filter((id) => {
		const other = byId.get(id)?.otherFaceId;
		return other === void 0 || !inDeck.has(other) || String(id) < String(other);
	});
}
/**
* Player-typed cards with an encounter back that belong to a modular set through `specificTo` and are dealt with its
* encounter deck: Hope Summers (setup keyword, wave 7's `setupKeywordCardIds`) and Shop Proprietor (revealed from the
* deck, wave 11's `encounterBackedCardIds`). `modularSetupCardIds` leaves encounter-back cards out.
*/
function encounterBackedModularCardIds(setIds, pool) {
	const ids = [];
	for (const card of pool) {
		if (!("specificTo" in card) || card.specificTo?.kind !== "scenario") continue;
		if (!("cardBack" in card) || card.cardBack !== "encounter") continue;
		if (!setIds.includes(card.specificTo.encounterSetId)) continue;
		if ("encounterSetIds" in card && card.encounterSetIds.length > 0) continue;
		for (let copy = 0; copy < card.quantityInSet; copy++) ids.push(card.id);
	}
	return ids;
}
/**
* What a modular set adds to a game, built the way the later waves' builders build a counted modular: its encounter
* cards with a double-sided card dealt once (its front), the Setup-keyword cards that begin in play
* (`modularSetupCardIds`), the player-typed cards with an encounter back it owns, and the separate decks it brings
* (`setSeparateDecks`, the Infinity Stones). The "Allow extra modular sets" house rule (#761) adds sets the builders
* refuse to count; `playableScenario` adds their contents with this, ahead of its set-dependent setup options.
*/
function modularSetContents(setIds, pool = CORE_CARDS) {
	return {
		encounterDeck: withoutBackFaces([
			...encounterCardsOf(setIds, pool),
			...modularSetupCardIds(setIds, pool),
			...encounterBackedModularCardIds(setIds, pool)
		], pool),
		scenarioDecks: setSeparateDecks(setIds)
	};
}
/**
* `config` with these sets' contents (`modularSetContents`) added: the encounter cards on top of the deck and the
* separate decks (the Infinity Stones, set aside facedown) merged into `scenarioDecks`. Where a scenario's villains
* each carry their own deck, the first villain's takes the cards (as a set an added rule shuffles in does); otherwise
* the deck. The engine shuffles at the deal, so the cards mix in like any others.
*/
function withModularSetContents(config, extra) {
	const cardIds = extra.encounterDeck;
	const decks = extra.scenarioDecks ?? [];
	if (cardIds.length === 0 && decks.length === 0) return config;
	const withDecks = decks.length > 0 ? {
		...config,
		scenarioDecks: [...config.scenarioDecks ?? [], ...decks]
	} : config;
	if (cardIds.length === 0) return withDecks;
	if (withDecks.villains && withDecks.villains.length > 0 && withDecks.sharedEncounterDeck !== true) return {
		...withDecks,
		villains: withDecks.villains.map((villain, index) => index === 0 ? {
			...villain,
			encounterDeck: [...villain.encounterDeck, ...cardIds]
		} : villain)
	};
	return {
		...withDecks,
		encounterDeck: [...withDecks.encounterDeck, ...cardIds]
	};
}
/**
* A Core scenario set up from the scenario record (RRG Appendix II): the
* villain stages for the difficulty (standard I–II, expert II–III), the
* scenario's own set + modular set(s) + Standard (+ Expert), and each hero's
* obligation and nemesis set, which the engine shuffles in / sets aside from
* the card pool. The whole Core card pool is passed so saves replay standalone.
*/
/** The scenario that prints each `ScenarioSetupOptions` flag; every other scenario refuses it. */
var SETUP_OPTION_SCENARIO = { towerDefenseSetupDamage: "tower-defense" };
/**
* Refuses an optional setup rule the scenario does not print, rather than building the game without it: a player who
* asked for Tower Defense's setup damage (MC21 p. 11) at another scenario gets an error, not a silently easier game.
*/
function checkScenarioSetupOptions(scenarioId, options) {
	for (const [flag, owner] of Object.entries(SETUP_OPTION_SCENARIO)) if (options?.[flag] && owner !== scenarioId) throw new Error(`setup option "${flag}" belongs to ${owner}, not ${scenarioId}`);
}
function coreScenario(scenarioId, options) {
	const scenario = CORE_SCENARIOS.find((s) => s.id === scenarioId);
	if (!scenario) throw new Error(`no Core scenario ${scenarioId}`);
	checkScenarioSetupOptions(scenarioId, options.setupOptions);
	const difficulty = difficultyOf(resolveModes(options.difficulty, options.modes));
	const villain = cardsById.get(scenario.villainCardId);
	if (!villain || villain.type !== "villain") throw new Error(`${scenario.villainCardId} is not a villain`);
	const side = villain.sides[0];
	if (!side) throw new Error(`${villain.name} has no sides`);
	const stageIndex = (stageNumber) => {
		const index = side.stages.findIndex((stage) => stage.stageNumber === stageNumber);
		if (index < 0) throw new Error(`${villain.name} has no stage ${stageNumber}`);
		return index;
	};
	const [firstStage, lastStage] = scenario.villainStages[difficulty];
	const modular = chosenModularSetIds(scenario, options.modularSetIds);
	const sets = [...scenario.encounterSetIds, ...modular];
	const difficultySets = difficultyEncounterSetIds(scenario, difficulty, options.difficultySets);
	const difficultyPool = options.difficultySets ? options.cardPool ?? CORE_CARDS : CORE_CARDS;
	if (options.players.length < 1 || options.players.length > 4) throw new Error("a game has 1–4 players");
	return {
		seed: options.seed,
		cards: options.cardPool ?? CORE_CARDS,
		villainCardId: scenario.villainCardId,
		villainSide: side.side,
		villainStartStageIndex: stageIndex(firstStage),
		villainLastStageIndex: stageIndex(lastStage),
		mainSchemeCardId: scenario.mainSchemeCardId,
		encounterDeck: [
			...encounterCardsOf(sets, options.cardPool ?? CORE_CARDS),
			...encounterCardsOf(difficultySets, difficultyPool),
			...modularSetupCardIds(modular, options.cardPool ?? CORE_CARDS)
		],
		players: options.players.map((seat) => "starterDeckId" in seat ? starterDeckSetup(seat.starterDeckId) : {
			identityCardId: seat.identityCardId,
			deck: seat.deck,
			...seat.aspects ? { aspects: seat.aspects } : {}
		}),
		requireIdentitySets: true,
		requireLegalDecks: true,
		...setSeparateDecks(sets).length > 0 ? { scenarioDecks: setSeparateDecks(sets) } : {},
		...difficulty === "expert" ? { difficulty: "expert" } : {},
		...options.firstPlayerIndex !== void 0 ? { firstPlayerIndex: options.firstPlayerIndex } : {},
		...options.stack ? { stack: options.stack } : {},
		...options.gameMode !== void 0 ? { gameMode: options.gameMode } : {}
	};
}
export { cannotBeHealed as $, declareDefender as $a, separateDeckCards as $c, handSizeOf as $d, paidWithResourceCard as $f, atEndOfPhase as $i, accelerationTokensOn as $l, onlySourceRemovesThreat as $n, ifThen as $o, thwartTarget as $p, stateCheckFromEntering as $r, reduceDamageTo as $s, exhaustEachCost as $t, chosenVillain as $u, additionalCostToReady as A, chooseNumber as Aa, resolveSpecials as Ac, eventDamageTaken as Ad, min as Af, ANY_ASPECT_CARD as Ai, thatAttackGainsKeywords as Al, zoneCountOf as Am, ignores as An, firstPlayerPicksFromHand as Ao, self as Ap, resolveForcedResponseCost as Ar, placeOnTopOrBottom as As, discardCardsCost as At, campaignLogAtLeast as Au, attackableAsMinion as B, countTowardStartingHand as Ba, revealHeldMinion as Bc, exactlyDefeated as Bd, ofIdentitySetTitled as Bf, adjustBoostCount as Bi, victoryDisplayCards as Bl, losesKeyword as Bn, gainKeywordUntil as Bo, superlative as Bp, setup as Br, playTuckedCard as Bs, discardUpToTopOfDeckCost as Bt, canFlip as Bu, allowUnlabeledAttack as C, changeToHeroFormWithTrait as Ca, resetHitPoints as Cc, encounterSetOf as Cd, isConfused as Cf, whenRevealedAlterEgo as Ci, swapIdentity as Cl, youAreNamed as Cm, healCost as Cn, enemyCanAttackAnother as Co, resourceTypesOf as Cp, reducesAttackDamageTaken as Cr, moveCounters as Cs, damageCardsCost as Ct, attackingEnemy as Cu, action as D, chooseCards as Da, resolveForcedResponseOf as Dc, enemyTeamFirstPlayer as Dd, mainSchemeAdvancedBy as Df, youAre as Di, takeControl as Dl, yourLeadersMainScheme as Dm, heroResource as Dn, exhaust as Do, scaled as Dp, removeThreatFromChosenCost as Dr, pairCards as Ds, dealEncounterCardsCost as Dt, boostAreaIconsOn as Du, validateDefinition as E, chooseCardType as Ea, resolveForcedInterruptOf as Ec, enemyTeamChooses as Ed, made as Ef, whileTucked as Ei, swapVillainByTrait as El, yourLeader as Em, heroInterrupt as En, engage as Eo, sameClassificationAs as Ep, removeThreatCost as Er, option as Es, dealDamageToChosenCost as Et, basicPowerStatIs as Eu, alterEgoInterrupt as F, choosePlayerWithEngaged as Fa, retargetPlayerAttack as Fc, eventResult as Fd, not as Ff, addAccelerationToken as Fi, treatAsAlly as Fl, increaseDamageTaken as Fn, forEachPlayer as Fo, sharesTraitWithHeroOf as Fp, returnEachToHandCost as Fr, playFromDeckReducingCost as Fs, discardStatusCost as Ft, campaignLogValue as Fu, basicPowerCost as G, damageSharedVillain as Ga, rotateEngagement as Gc, find as Gd, outsideFact as Gf, anEnemy as Gi, FRIENDLY_CHARACTER as Gl, notCountedTowardHandSize as Gn, giveStatus as Go, theAccused as Gp, spendPrinted as Gr, putIntoPlayFacedown as Gs, eachPlayerCost as Gt, canUseBasicPower as Gu, attacksGainKeywords as H, createScenarioArea as Ha, revealNextVillainStage as Hc, exists as Hd, onChosenMainScheme as Hf, advanceToSetAsideVillain as Hi, zone as Hl, maxDamageTaken as Hn, gainTraitsOfUntil as Ho, teamUpCharacter as Hp, spend as Hr, preventThreat as Hs, doubleDamageTaken as Ht, canPlayFromHand as Hu, alterEgoResponse as I, chooseTarget as Ia, returnToHandAfterResolving as Ic, eventSource as Id, notMatching as If, addCounters as Ii, tuckCards as Il, interrupt as In, forEachPlayerInChosenOrder as Io, statCompare as Ip, returnToHandCost as Ir, playFromHandIgnoringCost as Is, discardThis as It, canAttachTo as Iu, blanksTextBox as J, dealEncounterCard as Ja, searchAndReveal as Jc, firstThisRound as Jd, paidType as Jf, applyAsBoostCard as Ji, PLAYER_SIDE_SCHEME as Jl, oncePerPhase as Jn, grantOwnedCards as Jo, theMole as Jp, spendX as Jr, putMainSchemeStageIntoPlay as Js, enemyAttacksYouCost as Jt, characterDidThisPhase as Ju, basicThwartOnlyAgainst as K, dealAsEncounterCard as Ka, scenarioArea as Kc, firstAttackThisTurn as Kd, ownerOf as Kf, andThen as Ki, PAID_CARDS as Kl, on as Kn, giveTough as Ko, theAffectedCard as Kp, spendSameType as Kr, putIntoPlayFromSetAside as Ks, eitherCost as Kt, cannotBeDefeated as Ku, anyNumberOfToughStatusCards as L, completeMainScheme as La, revealCard as Lc, eventSourceEnemy as Ld, notOfChosenCardType as Lf, addMainSchemeStageToVictoryDisplay as Li, tuckedUnder as Ll, keepsExhausted as Ln, friendlyCharacterAttacks as Lo, statOf as Lp, rule as Lr, playFromHandReducingCost as Ls, discardTopOfDeckCost as Lt, canAttachToCategory as Lu, additionalThwartCost as M, chooseOneBy as Ma, resolveWhenDefeatedOf as Mc, eventDealt as Md, named as Mf, aDifferentCard as Mi, thwartAScheme as Ml, inDiscard as Mn, flipCard as Mo, setAsideModularSetCount as Mp, resource as Mr, placeThreat as Ms, discardFromHandCombinedCost as Mt, campaignLogCardRecorded as Mu, after as N, chooseOptions as Na, resolveWhenRevealedOf as Nc, eventKindIs as Nd, namedByTeamUpOf as Nf, aScheme as Ni, toScenarioDeck as Nl, inHand as Nn, forAnIdentityNotInThisGame as No, sharesTitleWith as Np, response as Nr, placeThreatOnSharedScheme as Ns, discardFromHandCost as Nt, campaignLogHas as Nu, additionalAttackCost as O, chooseEncounterCardType as Oa, resolvePreparationsOf as Oc, engagedPlayerOf as Od, mainSchemeStageNumber as Of, revealTopOfScenarioDeck as Oi, takeDamage as Ol, yourMainScheme as Om, heroResponse as On, extraBoostCardsForVillain as Oo, scenarioAreaCount as Op, removeThreatUpToCost as Or, passEncounterCard as Os, dealEncounterCardsToChosenPlayerCost as Ot, boostCardsFromSet as Ou, alterEgoAction as P, choosePlayer as Pa, retargetAttack as Pc, eventPlayer as Pd, nextAfter as Pf, accuse as Pi, topOfDeck as Pl, inVictoryDisplay as Pn, forEachCard as Po, sharesTraitWith as Pp, restrictedLimit as Pr, playFromDeckIgnoringCost as Ps, discardRandomFromHandCost as Pt, campaignLogIsSet as Pu, cannotBeCanceled as Q, dealtEncounterCards as Qa, sentence as Qc, handCountOf as Qd, paidWithOnly as Qf, atEndOfAttack as Qi, YOUR_IDENTITY as Ql, onlyCharacterRemovesThreat as Qn, identifyMole as Qo, thwartInProgress as Qp, stateCheck as Qr, reduceDamage as Qs, exhaustCardsCost as Qt, chosenPlayer as Qu, attachCost as R, confuse as Ra, revealEncounterCard as Rc, eventTarget as Rd, ofChosenCardType as Rf, addToVictoryDisplay as Ri, turnFacedown as Rl, leavingPlayLoses as Rn, fromAnyAspect as Ro, statusCount as Rp, schemeThreatOn as Rr, playFromSeparateDeck as Rs, discardTopOfEncounterDeckCost as Rt, canChangeForm as Ru, ENGINE_ONLY_DSL_EXAMPLES as S, changeToHeroFormNamed as Sa, reportFact as Sc, encounterIconsInPlay as Sd, isAttached as Sf, whenRevealed as Si, swapCards as Sl, you as Sm, grantsPreparation as Sn, enemyAttacksEnemy as So, remainingHpOf as Sp, reduceCostToPlay as Sr, moveCardsInto as Ss, coveredByEngineRule as St, attackedThisPhase as Su, mergeRegistries as T, changeVillainForm as Ta, resolveBoostAbilitiesOf as Tc, enemyTeam as Td, isStunned as Tf, whenSpentGenerate as Ti, swapVillain as Tl, yourIdentity as Tm, heroAction as Tn, enemyToAttack as To, revealedFromEncounterDeck as Tp, removeCounter as Tr, oneCopyOf as Ts, dealDamageCost as Tt, basicPowerIs as Tu, attacksLoseKeywords as U, createScenarioPlayArea as Ua, revealSetAside as Uc, faceNamed as Ud, otherFaceOf as Uf, afterNextCardPlayed as Ui, CAN_TAKE_THIS_ATTACK as Ul, maxOnePerTriggeringInstance as Un, giveBoostCard as Uo, teamUpCharacters as Up, spendChosen as Ur, putIntoPlay as Us, doublesResourcesGeneratedForThisCard as Ut, canRemoveThreatFrom as Uu, attacksDealAdditionalDamage as V, createGameArea as Va, revealInstead as Vc, exactlyDefeatedByPower as Vd, ofTeamUpSet as Vf, advanceMainScheme as Vi, yourLeadersSetAsideCards as Vl, mainSchemeMarkedBy as Vn, gainTraitUntil as Vo, superlativePlayer as Vp, special as Vr, preventDamage as Vs, doesNotExhaustToDefend as Vt, canPayResources as Vu, baseStatsFromYourHero as W, damageAnEnemy as Wa, revealTopOfSeparateDeck as Wc, finalStep as Wd, otherPlayers as Wf, anAttackableEnemy as Wi, ENCOUNTER_SIDE_SCHEME as Wl, maxSustainedDamage as Wn, giveHeldBoostCard as Wo, thatPlayer as Wp, spendEqualTo as Wr, putIntoPlayAsHost as Ws, doublesResourcesWhilePayingFor as Wt, canTakeStatus as Wu, cannotActivate as X, dealIndirectDamage as Xa, seedHiddenPiles as Xc, grantedTo as Xd, paidUsingResourceFrom as Xf, assignDamage as Xi, TRAIT as Xl, oncePerRound as Xn, heroNoCharacterIsTitledAs as Xo, threatAtLeast as Xp, spendableForPlayersWhere as Xr, ready as Xs, excludedFromAllyLimit as Xt, chosen as Xu, boost as Y, dealHiddenPiles as Ya, searchCollection as Yc, gameAreasSplit as Yd, paidTypeCount as Yf, applyRuleUntil as Yi, TEAM_UP_CARD as Yl, oncePerPhasePerEventPlayer as Yn, heal as Yo, theVillain as Yp, spendableForAnyPlayer as Yr, raiseMoment as Ys, entersPlayExhausted as Yt, choiceFoundNothing as Yu, cannotAttach as Z, dealPoolOneAtATime as Za, selectCards as Zc, groupPlayerCount as Zd, paidWith as Zf, atEndOfActivation as Zi, YOUR_HERO as Zl, oncePerRoundPerPlayer as Zn, holdMinion as Zo, threatOn as Zp, spendableFromTucked as Zr, reduceCostOfCards as Zs, excludedFromPlayerSideSchemeLimit as Zt, chosenGroup as Zu, modularPickProblem as _, cannotReadyUntil as _a, replaceAttachHost as _c, duringTurnOf as _d, inMode as _f, tuckLimit as _i, spendDifferentResources as _l, victoryCondition as _m, generatesPerCard as _n, encounterCards as _o, product as _p, printedResourcesOf as _r, modifyThwart as _s, costModifier as _t, attackTarget as _u, modularSetupCardIds as a, attackAnEnemy as aa, removeEachCounterFrom as ac, damagedAtLeast as ad, hiddenPileCount as af, takesConsequentialDamage as ai, setVillainAside as al, totalStatOf as am, forcedAction as an, discardDeckUntil as ao, playedThisTurn as ap, placeCountersCost as ar, joinGameArea as as, cannotLeavePlay as at, activationOrderOf as au, UNSCRIPTED_ENCOUNTER_SET_IDS as b, changeAdditionalForm as ba, replaceStatus as bc, eachPlayer as bd, inScenarioPlayArea as bf, whenCompleted as bi, stun as bl, whileOnChosenMainScheme as bm, giveStatusCost as bn, enemyActivates as bo, refMatches as bp, readsPaymentTypesOf as br, moveBoostCards as bs, countersAsResource as bt, attackedBy as bu, withModularSetContents as c, blankTextBoxUntil as ca, removeMainSchemeStages as cc, defeatExcessDamage as cd, host as cf, takesFirstTurn as ci, shuffleEncounterDeck as cl, tuckedUnderRef as cm, formChangeCost as cn, discardFacedownBoostCards as co, playersWhere as cp, playWithTopOfEncounterDeckFaceup as cr, lookAtTopOfScenarioDeckThenPlace as cs, cannotResolveTriggeredAbilities as ct, anyIn as cu, checkModularPickCount as d, campaignLogCards as da, removeThreatFromAScheme as dc, defeatingPlayer as dd, inAdditionalForm as df, treatAsMinion as di, shuffleMainSchemeStageGroup as dl, valueAtLeast as dm, gainsKeyword as dn, divide as do, printedCostOf as dp, playableTucked as dr, modifyBasicPower as ds, chooseCardCost as dt, areaPlayersDefeated as du, atEndOfRound as ea, reduceNextCardCost as ec, controllerOf as ed, hasAttachment as ef, statusLimit as ei, setActiveVillain as el, titled as em, exhaustThis as en, defeat as eo, payingFor as ep, onlyThwartsRemoveThreat as er, ignoreBoostForThisAttack as es, cannotBeReadiedByPlayerCards as et, accusationWrongGuesses as eu, chooseModularSets as f, cancelConsequentialDamage as fa, removeVillain as fc, defenderDefForAttack as fd, inCampaign as ff, treatAttachedAllyAsMinion as fi, shuffleMainSchemeStages as fl, valueAtMost as fm, gainsKeywordX as fn, draw as fo, printedForm as fp, playersCannotDiscard as fr, modifyCardEffect as fs, chooseTargetCost as ft, attackDamageDealt as fu, modularPickCountRange as g, cannotChangeFormUntil as ga, repeatWhile as gc, duringPlayerPhase as gd, inForm as gf, treatSelfAsAlly as gi, skipNextVillainPhase as gl, varOf as gm, generatesAmount as gn, eachTimeUntil as go, printsAbility as gp, printedResourcesInHandAs as gr, modifyStatOf as gs, costIf as gt, attackResolvedLabeled as gu, modularPickCountProblem as h, cancelWhenRevealed as ha, repeatTimes as hc, distinctTraitsOf as hd, inEncounterSet as hf, treatAttachedVillainAsMinion as hi, sitOut as hl, varFor as hm, gainsTraitsOf as hn, eachGroupInPod as ho, printedStatOf as hp, preventConsequentialDamage as hr, modifyStat as hs, constant as ht, attackPreventedAmount as hu, modularSetContents as i, attack as ia, removeCountersFrom as ic, damageOn as id, hasTrait as if, takeIndirectDamageCost as ii, setVar as il, totalPrintedResources as im, focusedMainScheme as in, discardBoostCard as io, playedThisRound as ip, payPrintedCostOf as ir, instead as is, cannotFlip as it, activationIs as iu, additionalPowerCost as j, chooseOne as ja, resolveSpecialsOf as jc, eventDamageTakenBy as jd, mostCommonHandTypeCount as jf, ANY_RESOURCE as ji, thwart as jl, ignoresRetaliate as jn, flatten as jo, separateDeckCountOf as jp, resolveSpecialCost as jr, placeOnTopOrBottomOfPlayerDeck as js, discardChosenFromEncounterDeckCost as jt, campaignLogCardCounter as ju, additionalCostToPlay as k, chooseGroup as ka, resolveSetups as kc, eventAmount as kd, max as kf, traitEncounterDeck as ki, takeIntoHand as kl, yourTeam as km, ignoreAbilities as kn, findCard as ko, schemeStartedByAttackBoost as kp, removeUpToCounters as kr, placeDamage as ks, deckDiscardIconsCount as kt, boostIconsOn as ku, PLAYABLE_ENCOUNTER_SETS as l, boostCardOf as la, removeStatus as lc, defeatedWithExcessConsequentialDamage as ld, identityOf as lf, textBoxCannotBeBlanked as li, shuffleInSetAsideModularSet as ll, undefendedAttack as lm, gainsAbility as ln, discardFromHand as lo, printedBoostAreaIconsOn as lp, playableAttachments as lr, mayLookAtTopOfEncounterDeckUntil as ls, cannotThwart as lt, anyOf as lu, extraModularCardIds as m, cancelRevealedCard as ma, reorderCards as mc, distinctAspectsOf as md, inCompetitiveMode as mf, treatAttachedMinionAsAlly as mi, shuffleTopOfSeparateDeckIntoEncounterDeck as ml, varAtLeast as mm, gainsTrait as mn, droneFromDeck as mo, printedHpOf as mp, preventAllDamageTo as mr, modifyConsequentialDamage as ms, consideredToHaveResourceIcon as mt, attackInProgress as mu, coreScenario as n, atMost as na, removeAnAccelerationToken as nc, countOf as nd, hasPrintedBoostAbility as nf, takeAnyDamageCost as ni, setDefeatDestination as nl, topOfYourDeckHas as nm, firstPlayerAction as nn, discard as no, playNote as np, pairLimit as nr, increaseDamage as ns, cannotChooseToDiscard as nt, actingCharacter as nu, resolveModes as o, basicPowerBy as oa, removeFromCampaign as oc, dealtEncounterCount as od, highestStatAmong as of, takesDamageOnlyFrom as oi, setVillainSide as ol, traitNumber as om, forcedInterrupt as on, discardEncounterCards as oo, playedVia as op, playOnlyIf as or, lookAt as os, cannotMakeBasicAttacks as ot, allOf as ou, chosenModularSetIds as p, cancelIt as pa, removedFromGameCards as pc, defendingCharacter as pd, inCampaignLogField as pf, treatAttachedHeroAsMinion as pi, shuffleSeparateDeck as pl, valueEquals as pm, gainsKeywordsOf as pn, drawUpTo as po, printedHpNumeralOf as pp, preparation as pr, modifyCardEffectsUntil as ps, consideredToHaveHitPoints as pt, attackExcessAsDealt as pu, basicThwartsIgnore as q, dealDamage as qa, scenarioDeck as qc, firstPlayer as qd, paidCards as qf, anyOfCards as qi, PAID_IN_PLAY_CARDS as ql, oncePerPaidCard as qn, grantAdditionalMulligans as qo, theMainScheme as qp, spendUpTo as qr, putLinkedAllyIntoPlay as qs, encounterLookDiscardCost as qt, centralMainScheme as qu, encounterCardsOf as r, attachCard as ra, removeCountersAmong as rc, countersOn as rd, hasStatus as rf, takeDamageCost as ri, setRemainingHitPoints as rl, totalPrintedCost as rm, firstRevealGainsSurge as rn, discardAtRandom as ro, playedThisPhase as rp, partOf as rr, increaseNextCardCost as rs, cannotEnterPlay as rt, activatingEnemy as ru, setSeparateDecks as s, bindTargets as sa, removeMainSchemeStage as sc, deckCountOf as sd, hitPointsOf as sf, takesDamageOnlyFromAttacks as si, shuffleDeck as sl, tuckedCount as sm, forcedResponse as sn, discardEncounterUntil as so, playerOrElse as sp, playWithTopOfDeckFaceup as sr, lookAtAndRearrange as ss, cannotRecover as st, amount as su, checkScenarioSetupOptions as t, atEndOfThwart as ta, removeAllCountersFrom as tc, countAmong as td, hasNamedResource as tf, stillCountedByDiscarder as ti, setAside as tl, topOfEncounterDeckShowsNoIcons as tm, exhaustYourHero as tn, detach as to, perHero as tp, overpaidWhenPlayed as tr, inGroup as ts, cannotChooseOption as tt, accusedWrong as tu, PLAYABLE_SCENARIO_RECORDS as u, buildScenarioDeck as ua, removeThreat as uc, defeatedWithExcessDamage as ud, ifElse as uf, thisCardGenerates as ui, shuffleIntoSeparateDeck as ul, usingBasicPower as um, gainsIcon as un, discardStatusesTokensAndAttachments as uo, printedCostAtLeast as up, playableTopOfDeck as ur, modifyAttack as us, changeFormCost as ut, anyPlayerEliminated as uu, scenarioOwnSetIds as v, cards as va, replaceBoostCount as vc, duringVillainPhaseStepOne as vd, inPlay as vf, uncancellable as vi, spendResources as vl, victoryDisplayCount as vm, gets as vn, encounterSetAside as vo, query as vp, reachableFromPod as vr, moveActiveCounterToNextInRow as vs, costsPayableByAnyPlayer as vt, attackTotalAtk as vu, defineAbilities as w, changeToOtherHeroForm as wa, resolveAttackAgainst as wc, enemyLeader as wd, isHero as wf, whenRevealedHero as wi, swapMainScheme as wl, youHaveTrait as wm, healYourIdentityCost as wn, enemyScheme as wo, resourcesPaidBy as wp, removeAllCounters as wr, moveThreat as ws, damageThisCardCost as wt, baseStatOf as wu, scenarioIsScripted as x, changeForm as xa, replaceTuckHost as xc, encounterCard as xd, isAlterEgo as xf, whenDefeated as xi, surge as xl, withFewestCounters as xm, grantingCard as xn, enemyAttack as xo, remainingHpCompare as xp, readyCardsCost as xr, moveCards as xs, countsAs as xt, attackedPlayer as xu, scenarioSideClause as y, cardsFrom as ya, replaceLeaveDestination as yc, each as yd, inPlayAreaOf as yf, when as yi, spendXResources as yl, villainStageNumberOf as ym, giveBoostCardsCost as yn, endGame as yo, refCount as yp, reaching as yr, moveActiveCounterToNextVillain as ys, counterLimit as yt, attackUsedAtk as yu, attachInstruction as z, countBoostIcons as za, revealFromSetAsideModularSet as zc, eventTargetsTogether as zd, ofClassification as zf, addVillain as zi, useThwInsteadOfAtk as zl, losesIcon as zn, gainFromHiddenPile as zo, sum as zp, searchEncounterIntoPlayCost as zr, playSetAside as zs, discardTuckedCost as zt, canEnterPlay as zu };
