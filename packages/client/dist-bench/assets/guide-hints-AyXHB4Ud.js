import { Bn as hasKeyword, Cn as iconsInPlay, Ct as minionsEngagedWith, Fo as satisfies, Ft as remainingHitPoints, G as characterProfile, Q as getPlayer, U as cardOf, V as activeVillain, bt as mainSchemeValue, qi as mainSchemeCompletionLoses, qn as statusActive, ti as legalActions, tn as statBonus } from "./setup-DwgtlrGq.js";
import "./src-Bd5ah3Vu.js";
import { t as cardName } from "./names-Bs13_Idf.js";
import { I as schemePanel } from "./board-model-BGIy28j4.js";
// src/view/attacker-choice.ts
var KIND = {
	attack: "basicAttack",
	thwart: "basicThwart"
};
/**
* RRG 1.8 "Assault" (p. 8): a character thwarting a scheme with the assault keyword uses its ATK, and an ally takes
* the consequential damage under its ATK. The keyword is read through the engine's `hasKeyword` (a granted assault
* counts). True only when there is at least one scheme and every one of them has assault.
*/
function thwartUsesAtk(state, deps, schemeIds) {
	return schemeIds.length > 0 && schemeIds.every((id) => hasKeyword(state, id, "assault", deps));
}
/**
* What follows "Thwart" in the targeting panel's source line when assault is in play, or null for an ordinary thwart:
* "1 · ATK 3 vs assault" when the schemes are mixed, "ATK 3 · assault" when every one has assault.
*/
function assaultThwartSuffix(source) {
	if (source.why === null) return null;
	const rest = source.stat.replace(/^THW /, "");
	return source.why === "ATK vs assault" ? `${rest} vs assault` : `${rest} · assault`;
}
/** Every legal basic attack (or thwart) entry, in `legalActions`' order: the hero, then each ally. */
function powerEntries(actions, power) {
	if (actions?.kind !== "turn") return [];
	return actions.legal.filter((entry) => entry.action.kind === KIND[power]);
}
function powerSources(state, entries, power, deps, targetId) {
	return entries.flatMap((entry) => {
		const ref = entry.action;
		if (ref.kind !== "basicAttack" && ref.kind !== "basicThwart") return [];
		const id = ref.instanceId;
		const profile = characterProfile(state, id, deps);
		const targets = targetId ? [targetId] : entry.targets;
		const assault = power === "thwart" && thwartUsesAtk(state, deps, targets);
		const mixed = power === "thwart" && !assault && targets.some((target) => hasKeyword(state, target, "assault", deps)) && targets.some((target) => !hasKeyword(state, target, "assault", deps));
		const useAtk = power === "attack" || assault;
		const value = useAtk ? profile?.atk : profile?.thw;
		const status = power === "attack" ? "stunned" : "confused";
		const cancelledBy = statusActive(state, id, status, deps) ? status : null;
		const card = cardOf(state, id);
		const consequentialFor = (atkColumn) => card?.type === "ally" ? Math.max(0, (atkColumn ? card.consequentialDamage.attack : card.consequentialDamage.thwart) + statBonus(state, deps, id, atkColumn ? "consequentialAttack" : "consequentialThwart")) : 0;
		const consequential = consequentialFor(useAtk);
		const otherConsequential = mixed ? consequentialFor(true) : consequential;
		const split = mixed && otherConsequential !== consequential;
		const damageNote = (long) => {
			if (consequential === 0 && !split) return long ? "No consequential damage" : "No damage";
			const base = long ? `Takes ${consequential} consequential damage` : `Takes ${consequential} damage`;
			return split ? `${base} (${otherConsequential} vs assault)` : base;
		};
		const note = cancelledBy ? `${cancelledBy === "stunned" ? "Stunned" : "Confused"}: exhausts, removes the ${cancelledBy === "stunned" ? "stun" : "confusion"}, no ${power}` : damageNote(true);
		const shortNote = cancelledBy ? `${cancelledBy === "stunned" ? "Stunned" : "Confused"}: no ${power}` : damageNote(false);
		return [{
			instanceId: id,
			name: cardName(state, id),
			stat: mixed ? `THW ${profile?.thw ?? "—"} · ATK ${profile?.atk ?? "—"}` : `${useAtk ? "ATK" : "THW"} ${value ?? "—"}`,
			why: assault ? "ATK · assault" : mixed ? "ATK vs assault" : null,
			cancelledBy,
			consequential,
			note,
			shortNote,
			entry
		}];
	});
}
// src/view/guide-hints.ts
/**
* Guided mode's hint warnings (G9a, docs/guided-mode.md §5.2, §3.13): five named heuristics that catch a costly
* mistake before it happens — a scheme about to complete, lethal damage about to come in, a scheme one or two
* threat from completing, flipping into a scheme that completes unopposed, and a payment that spends more (or a
* better card) than it needs to.
*
* Each heuristic is a pure function over engine queries only — `characterProfile`, `mainSchemeValue`, `iconsInPlay`,
* `legalActions`, `schemePanel` — never its own arithmetic over hidden state. In particular nothing here reads a
* facedown boost card or the encounter deck's order (`view/visibility.ts`'s rule): `schemeFinishHint` stops at "the
* villain's own SCH plus what's already on the table", and `lethalHint` stops at the villain's and engaged minions'
* own ATK against the best possible block, exactly as §5.2 specifies, so a boost card that hasn't been flipped never
* moves the number a hint shows.
*
* `hintsFor` is the one export a controller (G9b) calls: it picks which heuristics apply to the command about to
* go out (`HintTrigger`), and drops anything the player has silenced or that the guide level says should stay
* quiet (`GuidePrefs.level`, `docs/guided-mode.md` §3.6 — hints fire at "full" and "hints", never "off").
*/
/** The threat the main scheme is about to gain next villain phase's step 1: acceleration + tokens + icons in play. */
function stepOneThreatOf(state, deps) {
	return mainSchemeValue(state, "acceleration", deps) + state.mainScheme.accelerationTokens + iconsInPlay(state, deps, "acceleration");
}
/**
* Ending the turn, with the main scheme's threat plus the minimum visible threat next villain phase adds (step
* one, plus the villain's SCH if the deciding player is in alter-ego) reaching its target (§5.2).
*
* A side scheme with the crisis icon stops player cards removing threat from the main scheme (RRG 1.8 p. 14), so
* while one is in play this never offers "Thwart first" — thwarting the main scheme wouldn't do anything.
*/
function schemeFinishHint(state, deps, playerId) {
	const player = getPlayer(state, playerId);
	if (!player) return null;
	const panel = schemePanel(state, state.mainScheme.instanceId, deps, true);
	if (panel.target === null) return null;
	const remaining = panel.target - panel.threat;
	if (remaining <= 0) return null;
	const villain = activeVillain(state);
	const villainProfile = villain.defeated ? void 0 : characterProfile(state, villain.instanceId, deps);
	const schAgainstAlterEgo = player.identity.form === "alterEgo" ? villainProfile?.sch ?? 0 : 0;
	const projected = stepOneThreatOf(state, deps) + schAgainstAlterEgo;
	if (projected < remaining) return null;
	const loses = mainSchemeCompletionLoses(state, state.mainScheme.instanceId);
	const bestThwart = bestThwartOf(state, deps, playerId, panel.instanceId);
	const safeAction = !panel.crisis && bestThwart > 0 ? { label: `Thwart first −${bestThwart}` } : null;
	return {
		key: "schemeFinish",
		title: "The scheme could complete",
		body: `[[mainScheme|The main scheme]] is at ${panel.threat} of ${panel.target} [[threat|threat]]. Next [[villainPhase|villain phase]] could add ${projected} more — enough to ${loses ? "lose the game" : "complete this stage"}.`,
		facts: {
			threat: panel.threat,
			target: panel.target,
			projected,
			remaining
		},
		safeAction,
		anywayAction: { label: "End turn anyway" }
	};
}
/** The best legal basic thwart's own THW (its ATK against an assault scheme) against the main scheme, or 0 when none is legal — shared by
* `schemeFinishHint` and `schemeCloseHint`, whose safe actions both offer "Thwart first −N". */
function bestThwartOf(state, deps, playerId, mainSchemeInstanceId) {
	const legal = legalActions(state, playerId, deps);
	return (legal.kind === "turn" ? legal.legal.filter((entry) => entry.action.kind === "basicThwart" && entry.targets.includes(mainSchemeInstanceId)) : []).reduce((max, entry) => {
		const action = entry.action;
		return action.kind === "basicThwart" ? Math.max(max, (thwartUsesAtk(state, deps, [mainSchemeInstanceId]) ? characterProfile(state, action.instanceId, deps)?.atk : characterProfile(state, action.instanceId, deps)?.thw) ?? 0) : max;
	}, 0);
}
/**
* Ending the turn with the main scheme within 2 [[threat|threat]] of its target *after* next villain phase's
* visible step-1 add (the same projection `schemeFinishHint` uses), but that add alone not enough to complete it
* — 1 or 2 away lands here; `schemeFinishHint` already covers 0 or less, and the two never both fire for the same
* state (`hintsFor`'s priority order stops at the first match). Encounter cards and boost stay unknown, so this
* only ever says the scheme "could" finish, never that it will (§5.2/§3.13).
*/
function schemeCloseHint(state, deps, playerId) {
	const player = getPlayer(state, playerId);
	if (!player) return null;
	const panel = schemePanel(state, state.mainScheme.instanceId, deps, true);
	if (panel.target === null) return null;
	const remaining = panel.target - panel.threat;
	if (remaining <= 0) return null;
	const villain = activeVillain(state);
	const villainProfile = villain.defeated ? void 0 : characterProfile(state, villain.instanceId, deps);
	const schAgainstAlterEgo = player.identity.form === "alterEgo" ? villainProfile?.sch ?? 0 : 0;
	const projected = stepOneThreatOf(state, deps) + schAgainstAlterEgo;
	if (projected >= remaining) return null;
	const away = remaining - projected;
	if (away > 2) return null;
	const afterThreat = panel.threat + projected;
	const schemeName = cardName(state, panel.instanceId);
	const bestThwart = bestThwartOf(state, deps, playerId, panel.instanceId);
	const safeAction = !panel.crisis && bestThwart > 0 ? { label: `Thwart first −${bestThwart}` } : null;
	return {
		key: "schemeClose",
		title: "Close to losing",
		body: `[[mainScheme|${schemeName}]] will reach at least ${afterThreat} of ${panel.target} [[threat|threat]] in the next [[villainPhase|villain phase]]. An encounter card could finish it. Thwart now?`,
		facts: {
			threat: panel.threat,
			target: panel.target,
			projected,
			afterThreat,
			away
		},
		safeAction,
		anywayAction: { label: "End turn anyway" }
	};
}
/**
* The visible attacks next villain phase would make against `playerId` — villain ATK plus each engaged minion's
* ATK, boost never counted (§5.2) — largest first, skipping a stunned attacker (a stunned enemy doesn't activate,
* RRG 1.8 "Stun", p. 41).
*/
function queuedAttacksAgainst(state, deps, playerId) {
	const villain = activeVillain(state);
	const attackers = [];
	if (!villain.defeated && !statusActive(state, villain.instanceId, "stunned", deps)) attackers.push({
		instanceId: villain.instanceId,
		atk: characterProfile(state, villain.instanceId, deps)?.atk ?? 0,
		overkill: hasKeyword(state, villain.instanceId, "overkill", deps)
	});
	for (const id of minionsEngagedWith(state, playerId)) {
		if (statusActive(state, id, "stunned", deps)) continue;
		attackers.push({
			instanceId: id,
			atk: characterProfile(state, id, deps)?.atk ?? 0,
			overkill: hasKeyword(state, id, "overkill", deps)
		});
	}
	return [...attackers].sort((a, b) => b.atk - a.atk);
}
/**
* The damage the hero still takes after the best possible block: every ally in play blocks one attack, largest
* first (an ally with Overkill's attacker passes the excess over the ally's remaining HP to the hero, RRG 1.8
* "Overkill", p. 31); the hero defends one remaining attack, reduced by DEF; anything left over hits unblocked. By
* end of turn every hero and ally is ready (RRG 1.8 "End of Player Phase" step 3, p. 14 — simultaneous readying —
* so a currently-exhausted hero or ally is not excluded here).
*/
function bestBlockDamage(state, deps, attackers, allies, heroDef) {
	let heroDefended = false;
	let allyIndex = 0;
	let damage = 0;
	for (const attacker of attackers) {
		if (allyIndex < allies.length) {
			const allyId = allies[allyIndex];
			allyIndex++;
			if (attacker.overkill) {
				const allyHp = remainingHitPoints(state, allyId, deps) ?? 0;
				damage += Math.max(0, attacker.atk - allyHp);
			}
			continue;
		}
		if (!heroDefended) {
			heroDefended = true;
			damage += Math.max(0, attacker.atk - heroDef);
			continue;
		}
		damage += attacker.atk;
	}
	return damage;
}
/**
* Ending the turn in hero form, with the visible attacks next villain phase would make against this player —
* villain ATK plus engaged minions' ATK, Overkill excess included, boost never counted — able to defeat the hero
* even with the best possible block (§5.2). Everyone readies at end of turn (RRG 1.8 p. 14), so this checks the
* best block available then, not whatever is currently exhausted.
*/
function lethalHint(state, deps, playerId) {
	const player = getPlayer(state, playerId);
	if (!player || player.identity.form !== "hero") return null;
	const heroId = player.identity.instanceId;
	const heroInstance = state.instances[heroId];
	const heroProfile = characterProfile(state, heroId, deps);
	if (!heroInstance || !heroProfile) return null;
	const currentHp = heroProfile.maxHp - heroInstance.damage;
	if (currentHp <= 0) return null;
	const attackers = queuedAttacksAgainst(state, deps, playerId);
	if (attackers.length === 0) return null;
	const totalAtk = attackers.reduce((sum, a) => sum + a.atk, 0);
	const bestCaseDamage = bestBlockDamage(state, deps, attackers, player.playArea.filter((id) => cardOf(state, id)?.type === "ally"), heroProfile.def);
	if (bestCaseDamage < currentHp) return null;
	const legal = legalActions(state, playerId, deps);
	const canFlip = legal.kind === "turn" && legal.legal.some((entry) => entry.action.kind === "changeForm");
	const heroName = cardName(state, heroId);
	const villain = activeVillain(state);
	const villainName = cardName(state, villain.instanceId);
	return {
		key: "lethal",
		title: "You could take lethal damage",
		body: `${heroName} is at ${currentHp} of ${heroProfile.maxHp} HP. Even with the best block, ${villainName}'s ATK${attackers.length > 1 ? " plus engaged minions'" : ""} could deal ${bestCaseDamage} next [[villainPhase|villain phase]] — and a boost card could add more.`,
		facts: {
			currentHp,
			maxHp: heroProfile.maxHp,
			totalAtk,
			bestCaseDamage
		},
		safeAction: canFlip ? { label: "Flip to alter-ego" } : null,
		anywayAction: { label: "End turn anyway" }
	};
}
/**
* Flipping to alter-ego when the villain's SCH plus the step-1 threat would complete the scheme, or ending the
* turn already in alter-ego with that same condition (§5.2). `trigger` picks which of those two moments this is,
* for wording only — the underlying check is identical either way.
*/
function flipDangerHint(state, deps, playerId, trigger) {
	const player = getPlayer(state, playerId);
	if (!player) return null;
	if (trigger === "flip" && player.identity.form !== "hero") return null;
	if (trigger === "endTurn" && player.identity.form !== "alterEgo") return null;
	const panel = schemePanel(state, state.mainScheme.instanceId, deps, true);
	if (panel.target === null) return null;
	const remaining = panel.target - panel.threat;
	if (remaining <= 0) return null;
	const villain = activeVillain(state);
	if (villain.defeated) return null;
	const villainSch = characterProfile(state, villain.instanceId, deps)?.sch ?? 0;
	const projected = stepOneThreatOf(state, deps) + villainSch;
	if (projected < remaining) return null;
	const loses = mainSchemeCompletionLoses(state, state.mainScheme.instanceId);
	return {
		key: "flipDanger",
		title: "Alter-ego lets the scheme through",
		body: `In alter-ego form, ${cardName(state, villain.instanceId)}'s SCH plus next [[villainPhase|villain phase]]'s threat could ${loses ? "lose the game" : "complete this stage"}. [[mainScheme|The main scheme]] is at ${panel.threat} of ${panel.target}.`,
		facts: {
			threat: panel.threat,
			target: panel.target,
			projected,
			sch: villainSch
		},
		safeAction: { label: "Stay in hero form" },
		anywayAction: { label: trigger === "flip" ? "Flip anyway" : "End turn anyway" }
	};
}
var poolTotal = (pool) => pool.physical + pool.mental + pool.energy + pool.wild;
var FREE = 0;
var SPARE = 1;
var IDLE = 2;
var KEEPER = 3;
/** The hand card a source discards, or null for a resource ability on a card that stays in play. */
var cardSpentBy = (source) => source.kind === "handCard" || source.spendsHandCard ? source.instanceId : null;
function spendRungOf(state, legal, source) {
	const card = cardSpentBy(source);
	if (card === null) return source.costSelection ? SPARE : FREE;
	if (cardOf(state, card)?.type === "resource") return SPARE;
	if (isDuplicateUnique(legal(), card)) return SPARE;
	return isGenuinelyPlayableNow(legal(), card) ? KEEPER : IDLE;
}
/**
* Whether `instanceId` (a hand card) has a legal, affordable play *right now*, in the legal actions for the state as
* it stood before this payment opened — `legalActions`' own `playCard` evaluation already resolves a target and a
* working payment for it (`evaluatePlay`, `packages/engine/src/legal.ts`), so this is never re-derived here. A card
* with no legal target (Spider-Tracer with no minion in play) or the wrong form for its play restriction reports
* `illegal` there instead, and is not "genuinely playable" for this hint's purposes.
*/
function isGenuinelyPlayableNow(legal, instanceId) {
	if (legal.kind !== "turn") return false;
	return legal.legal.some((entry) => entry.action.kind === "playCard" && entry.action.instanceId === instanceId);
}
/** A hand card the engine refuses only because a copy of its unique card is already in play. */
function isDuplicateUnique(legal, instanceId) {
	if (legal.kind !== "turn") return false;
	return legal.illegal.some((entry) => entry.action.kind === "playCard" && entry.action.instanceId === instanceId && entry.reason === "duplicate_unique_card");
}
/** Every subset of `items`, smallest first, so the fewest sources kept beside a swap are tried first. */
function subsetsOf(items) {
	const all = [[]];
	for (const item of items) for (const subset of [...all]) all.push([...subset, item]);
	return all.sort((a, b) => a.length - b.length);
}
var RESOURCE_TYPES = [
	"physical",
	"mental",
	"energy",
	"wild"
];
/** The resources a set of sources generates together. */
var sumPools = (sources) => {
	const pool = {
		physical: 0,
		mental: 0,
		energy: 0,
		wild: 0
	};
	for (const source of sources) for (const type of RESOURCE_TYPES) pool[type] += source.pool[type];
	return pool;
};
/**
* Confirming a payment that overpays, or that spends a card worth keeping when something cheaper to lose pays the
* same cost (§5.2).
*
* The swap is only ever suggested when it is a real improvement (issue #299, where the suggestion was whichever card
* came first and could leave the cost unpaid by type):
*
* - The spent card is a `keeper`, a legal, affordable play right now — not merely "not a bare resource card", which
*   flagged cards with no target (Spider-Tracer with no minion in play) and made the warning ping-pong between two
*   cards (Aunt May paid with Spider-Tracer vs. with For Justice!, each suggesting the other).
* - The suggestion is on a lower rung (`SpendRung`), and the lowest one that works: a resource ability before a
*   resource card, a resource card before a card with no play this round, then the engine's own order. The warning
*   says which rung it is, so the suggestion never reads as a random card.
* - The swap pays the cost exactly, by type ("1 energy" needs an energy or a wild, `satisfies`) — a suggestion that
*   overpays or can't pay would only trade this warning for another or for a refusal. The other picks may stay
*   beside it, or drop out when the suggestion covers their share too (a double resource card in place of two cards).
*
* A "spend up to N" cost is the player's own choice of how much to spend, so it is never second-guessed here.
*/
function wastedPayHint(state, deps, playerId, payment, given) {
	const { paid, required, requirement, overpaid, spent, spendable } = payment;
	let listed = given;
	const legal = () => listed ??= legalActions(state, playerId, deps);
	const excess = overpaid - poolTotal(sumPools([...spent.values()].filter((source) => source.overpayOnly)));
	if (excess > 0) return {
		key: "wastedPay",
		title: "This pays more than needed",
		body: `The [[cost|cost]] is ${required}, and this payment adds up to ${paid}.`,
		facts: {
			paid,
			required,
			overpay: excess
		},
		safeAction: { label: "Change payment" },
		anywayAction: { label: "Confirm payment" }
	};
	if (paid !== required) return null;
	const picks = [...spent.values()].filter((source) => !source.overpayOnly);
	const pickedCards = new Set(picks.map(cardSpentBy));
	const alternatives = [...spendable.values()].filter((alt) => !alt.overpayOnly && (cardSpentBy(alt) === null || !pickedCards.has(cardSpentBy(alt)))).map((alt) => ({
		alt,
		rung: spendRungOf(state, legal, alt)
	})).filter(({ rung }) => rung < KEEPER).sort((a, b) => a.rung - b.rung);
	if (alternatives.length === 0) return null;
	const keepers = picks.filter((source) => spendRungOf(state, legal, source) === KEEPER);
	for (const source of keepers) {
		const others = picks.filter((other) => other !== source);
		for (const { alt, rung } of alternatives) {
			const kept = subsetsOf(others).find((subset) => {
				const pool = sumPools([...subset, alt]);
				return poolTotal(pool) === required && satisfies(pool, requirement);
			});
			if (kept) return wastedCardHint(state, source, alt, rung, kept.length === 0, paid, required);
		}
	}
	return null;
}
function wastedCardHint(state, spent, alt, rung, alone, paid, required) {
	const spentName = cardName(state, spent.instanceId);
	const altName = cardName(state, alt.instanceId);
	return {
		key: "wastedPay",
		title: "This spends a card you could keep",
		body: `${spentName} could be played right now, but it is spent for [[resource|resources]] here. ${rung === FREE ? `${altName} pays without spending a card` : rung === IDLE ? `${altName} has no play right now` : cardOf(state, alt.instanceId)?.type === "resource" ? `${altName} is a resource card` : alt.kind === "resourceAbility" && cardSpentBy(alt) === null ? `${altName} can pay` : `${altName} can't be played while its unique copy is in play`}, ${alone ? "and alone could cover the [[cost|cost]] instead" : `and could pay ${spentName}'s share instead`}.`,
		facts: {
			paid,
			required
		},
		safeAction: { label: "Change payment" },
		anywayAction: { label: "Confirm payment" }
	};
}
/**
* Every hint that fires for `trigger`, most relevant first, with silenced keys and an "off" guide level already
* filtered out. Empty means "let the command through with no warning."
*/
function hintsFor(context, prefs) {
	if (prefs.level === "off") return [];
	const { state, deps, playerId, trigger, legal } = context;
	return (trigger.kind === "endTurn" ? [
		schemeFinishHint(state, deps, playerId),
		lethalHint(state, deps, playerId),
		schemeCloseHint(state, deps, playerId),
		flipDangerHint(state, deps, playerId, "endTurn")
	] : trigger.kind === "flip" ? [flipDangerHint(state, deps, playerId, "flip")] : [wastedPayHint(state, deps, playerId, trigger.payment, legal)]).filter((hint) => hint !== null && !prefs.silencedWarnings.includes(hint.key));
}
export { assaultThwartSuffix as a, schemeFinishHint as i, lethalHint as n, powerEntries as o, schemeCloseHint as r, powerSources as s, hintsFor as t };
