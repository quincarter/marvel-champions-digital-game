import { Ct as minionsEngagedWith, Dt as playerCardOwnerOf, Ft as remainingHitPoints, Z as getInstance, ot as isMinion, sr as controllerOf, xt as maxHitPoints } from "./setup-DwgtlrGq.js";
import "./src-Bd5ah3Vu.js";
var blankSeatBoosts = () => ({
	luckyStreakMax: 0,
	bigBoosts: 0,
	remoteDefeats: []
});
var init = () => ({
	seats: {},
	leaderRedirects: {}
});
/** `state` with one seat's counters patched. A seat not seen before starts blank. */
function onSeat$1(state, playerId, patch) {
	const before = state.seats[playerId];
	const after = patch(before ?? blankSeatBoosts());
	if (after === before) return state;
	return {
		...state,
		seats: {
			...state.seats,
			[playerId]: after
		}
	};
}
/** `state` with its open activations replaced, the key dropped when none is left. */
function withOpen(state, open) {
	const { open: _old, ...rest } = state;
	return open.length > 0 ? {
		...rest,
		open
	} : rest;
}
/** The index of the innermost open activation matching `test`, or -1. */
function innermost(state, test) {
	const open = state.open ?? [];
	for (let index = open.length - 1; index >= 0; index--) if (test(open[index])) return index;
	return -1;
}
/** `state` with the open activation at `at` patched. */
function patchOpen(state, at, patch) {
	return withOpen(state, (state.open ?? []).map((entry, index) => index === at ? patch(entry) : entry));
}
/** Credits a closed activation to its seat: big boosts, and an attack's step of the lucky streak. */
function credit(state, entry) {
	if (entry.redirected) return state;
	const seat = entry.playerId;
	const big = entry.flips.filter((icons) => icons >= 3).length;
	let next = big > 0 ? onSeat$1(state, seat, (s) => ({
		...s,
		bigBoosts: s.bigBoosts + big
	})) : state;
	if (entry.activation !== "attack" || entry.flips.length === 0) return next;
	const run = entry.flips.every((icons) => icons === 0) ? (next.streaks?.[seat] ?? 0) + 1 : 0;
	next = {
		...next,
		streaks: {
			...next.streaks,
			[seat]: run
		}
	};
	return onSeat$1(next, seat, (s) => run > s.luckyStreakMax ? {
		...s,
		luckyStreakMax: run
	} : s);
}
/** The active villain of a team's game area (its enemy leader), defeated or not. */
function leaderInAreaOf(state, areaId) {
	if (areaId === null) return null;
	return state.gameAreas.find((area) => area.areaId === areaId)?.activeVillainId ?? null;
}
/**
* The team whose enemy leader `attacker` is, when `target` is that team's own leader and `playerId` sits on it (the
* module header's `leaderRedirects`). Null outside a two-team game.
*/
function redirectedTeam(state, attacker, target, playerId) {
	const teams = state.teams ?? [];
	if (teams.length !== 2) return null;
	const team = teams.find((candidate) => candidate.playerIds.includes(playerId));
	const enemy = teams.find((candidate) => candidate !== team);
	if (!team || !enemy) return null;
	const enemyLeader = leaderInAreaOf(state, team.areaId);
	const ownLeader = leaderInAreaOf(state, enemy.areaId);
	return enemyLeader === attacker && ownLeader === target ? team.teamId : null;
}
function step$2(fold, event, ctx) {
	const state = fold.seats ? fold : {
		...fold,
		...init()
	};
	switch (event.type) {
		case "triggerEvent": {
			const trigger = event.event;
			if (trigger.kind !== "enemyAttack" && trigger.kind !== "enemyScheme") return state;
			const activation = trigger.kind === "enemyAttack" ? "attack" : "scheme";
			const playerId = trigger.kind === "enemyAttack" ? trigger.attackedPlayerId : trigger.playerId;
			if (event.phase === "initiated") {
				const entry = {
					activation,
					enemyInstanceId: trigger.enemyInstanceId,
					playerId,
					flips: []
				};
				return withOpen(state, [...state.open ?? [], entry]);
			}
			const at = innermost(state, (entry) => entry.activation === activation && entry.enemyInstanceId === trigger.enemyInstanceId);
			if (at < 0) return state;
			const closed = {
				...state.open[at],
				playerId
			};
			return credit(withOpen(state, state.open.filter((_, index) => index !== at)), closed);
		}
		case "boostCardFlipped": {
			const at = innermost(state, (entry) => entry.enemyInstanceId === event.enemyInstanceId);
			if (at < 0) return state;
			return patchOpen(state, at, (entry) => ({
				...entry,
				flips: [...entry.flips, event.boostIcons]
			}));
		}
		case "enemyAttackedEnemy": {
			const at = innermost(state, (entry) => entry.activation === "attack" && entry.enemyInstanceId === event.attackerInstanceId);
			if (at < 0) return state;
			const entry = state.open[at];
			let next = patchOpen(state, at, (open) => ({
				...open,
				redirected: true
			}));
			if (event.skipped) return next;
			const team = redirectedTeam(ctx.state, event.attackerInstanceId, event.targetInstanceId, entry.playerId);
			const cardId = ctx.cardIdAt(event.targetInstanceId);
			if (team === null || cardId === void 0) return next;
			next = {
				...next,
				leaderRedirects: {
					...next.leaderRedirects,
					[team]: [...next.leaderRedirects[team] ?? [], cardId]
				}
			};
			return next;
		}
		case "remotePowerSettled":
			if (!event.defeated) return state;
			return onSeat$1(state, event.playerId, (seat) => ({
				...seat,
				remoteDefeats: [...seat.remoteDefeats, {
					cardId: event.cardId,
					power: event.power
				}]
			}));
		default: return state;
	}
}
/** The counters, crediting any activation the game ended inside (the module header). */
function finish(fold) {
	if (!fold.seats) return {
		seats: {},
		leaderRedirects: {}
	};
	const done = [...fold.open ?? []].reverse().reduce(credit, fold);
	return {
		seats: done.seats,
		leaderRedirects: done.leaderRedirects
	};
}
var boostsFold = {
	init,
	step: step$2,
	finish
};
// src/engine/record-feats.ts
/**
* The feat counters of a game (#909, `docs/multiplayer-achievements-plan.md` package A2): what a seat pulled off in one
* game (minions defeated, Overkill excess, a deck reset twice, an obligation of its own dealt with). Folded over the
* game record's events with the acting player (`record-actor.ts`); read back as `GameSummary.feats`, one entry per seat
* (engine player id).
*
* Every counter is a count of events the engine emitted, attributed by the readings below; none decides a rule.
*
* - **Credit for a hit** (`hitterOf`): the seat whose player card dealt the damage (its controller, else its owner, as
*   `game-record.ts` `seatFor` reads it); damage with no source, the acting seat; damage from an encounter card, or
*   marked `noPlayer`, nobody.
* - **Credit for a minion's defeat**: the seat of the last hit on it this turn (an encounter card's hit: nobody), else
*   the seat acting as it is defeated. Engine reading: a minion's `characterDefeated` names no source, so a minion hit
*   by one seat and then defeated by another seat's "defeat" effect in the same turn reads as the hitter's.
* - **"After each command"** checks (`maxEngagedMinions`, `fellBelowHalf`) read the state after the command the event
*   belongs to (`RecordFoldContext.state`), so a dip inside one command that the same command undoes (damage healed by
*   an interrupt before the command ends) is not seen. A hero defeated in the command is caught by its defeat instead.
*
* Plain serializable data, never mutated: each step returns a new state. No storage, no Phaser.
*/
var blankSeatFeats = () => ({
	minionsDefeated: 0,
	maxEngagedMinions: 0,
	maxExcess: 0,
	deckResets: 0,
	stunDefeats: 0,
	maxPaidForOneCard: 0,
	fellBelowHalf: false,
	ownObligationRemoved: false,
	maxSurgeChain: 0
});
/** `record` without `key` (absent when nothing is left), or `record` itself when `key` is not in it. */
function without$1(record, key) {
	if (!record || !(key in record)) return record;
	const { [key]: _gone, ...rest } = record;
	return Object.keys(rest).length > 0 ? rest : void 0;
}
/** `state` with `key` set (or removed, for undefined), the key dropped when the record empties. */
function withEntry(state, key, entryKey, value) {
	const current = state[key];
	const next = value === void 0 ? without$1(current, entryKey) : {
		...current,
		[entryKey]: value
	};
	const { [key]: _old, ...rest } = state;
	return next ? {
		...rest,
		[key]: next
	} : rest;
}
/** `state` with one seat's feats patched. A seat not seen before starts blank. */
function onSeat(state, playerId, patch) {
	if (!playerId) return state;
	const before = state.seats[playerId];
	const after = patch(before ?? blankSeatFeats());
	if (after === before) return state;
	return {
		...state,
		seats: {
			...state.seats,
			[playerId]: after
		}
	};
}
var max = (field, value) => (seat) => value > seat[field] ? {
	...seat,
	[field]: value
} : seat;
var add = (field) => (seat) => ({
	...seat,
	[field]: seat[field] + 1
});
var flag = (field) => (seat) => seat[field] ? seat : {
	...seat,
	[field]: true
};
/** The seat a player card counts toward: its controller, else its owner. Null for an encounter card. */
function playerSeatOf(state, id) {
	if (!playerCardOwnerOf(state, id)) return null;
	return controllerOf(state, id) ?? getInstance(state, id)?.ownerId ?? null;
}
/** The seat credited with a damage event (the module header's reading). */
function hitterOf(event, ctx) {
	if (event.noPlayer) return null;
	if (event.sourceInstanceId === null) return ctx.actor;
	return playerSeatOf(ctx.state, event.sourceInstanceId);
}
/** An enemy: a character no player has as a player card (a minion or a villain). */
var isEnemy = (state, id) => !playerCardOwnerOf(state, id) && !state.players.some((player) => player.identity.instanceId === id);
/** Whether `id` is (or, gone from play, was) a minion: an effect's treatment first, then the state, then its card. */
function wasMinion(state, fold, id, cardId) {
	const treated = fold.treatedAs?.[id];
	if (treated) return treated === "minion";
	if (isMinion(state, id)) return true;
	const card = cardId ?? getInstance(state, id)?.cardId;
	return !!card && state.cardPool[card]?.type === "minion";
}
/** One snapshot per state object: every event of a command shares its state, and hit points are not cheap to read. */
var SNAPSHOTS = /* @__PURE__ */ new WeakMap();
function snapshotOf(state, deps) {
	const cached = SNAPSHOTS.get(state);
	if (cached) return cached;
	const snapshot = state.players.map((player) => {
		if (player.eliminated) return {
			playerId: player.playerId,
			engaged: 0,
			belowHalf: false
		};
		const identity = player.identity.instanceId;
		const most = maxHitPoints(state, identity, deps);
		const left = remainingHitPoints(state, identity, deps);
		return {
			playerId: player.playerId,
			engaged: minionsEngagedWith(state, player.playerId).length,
			belowHalf: most !== void 0 && left !== void 0 && left * 2 < most
		};
	});
	SNAPSHOTS.set(state, snapshot);
	return snapshot;
}
/** Folds the state after the command into every seat's "after each command" feats. */
function afterCommand(fold, ctx) {
	let next = fold;
	for (const seat of snapshotOf(ctx.state, ctx.deps)) {
		next = onSeat(next, seat.playerId, max("maxEngagedMinions", seat.engaged));
		if (seat.belowHalf) next = onSeat(next, seat.playerId, flag("fellBelowHalf"));
	}
	return next;
}
/** No hit or stun carries across a turn's start or end, or a round's: "the same turn" ends there. */
function endTurnWindow(fold) {
	if (!fold.hits && !fold.stuns) return fold;
	const { hits: _hits, stuns: _stuns, ...rest } = fold;
	return rest;
}
function step$1(fold, event, ctx) {
	const { state } = ctx;
	let next = afterCommand(fold.seats ? fold : {
		...fold,
		seats: {}
	}, ctx);
	switch (event.type) {
		case "turnStarted":
		case "turnEnded": return endTurnWindow(next);
		case "roundStarted": {
			const { revealRun: _runs, surgeRun: _surges, lastDealt: _dealt, ...rest } = endTurnWindow(next);
			return rest;
		}
		case "treatedAsChanged": return withEntry(next, "treatedAs", event.instanceId, event.as ?? void 0);
		case "damageDealt": {
			const target = event.targetInstanceId;
			if (!isEnemy(state, target)) return next;
			const hitter = hitterOf(event, ctx);
			if (event.excess !== void 0 && event.excess > 0) next = onSeat(next, hitter, max("maxExcess", event.excess));
			return withEntry(next, "hits", target, hitter);
		}
		case "statusGiven":
			if (event.status !== "stunned" || !wasMinion(state, next, event.instanceId)) return next;
			return withEntry(next, "stuns", event.instanceId, ctx.actor);
		case "characterDefeated": {
			const id = event.instanceId;
			const owner = state.players.find((player) => player.identity.instanceId === id);
			if (owner) return onSeat(next, owner.playerId, flag("fellBelowHalf"));
			if (!(event.facedownAs?.kind === "minion" || wasMinion(state, next, id, event.cardId))) return withEntry(withEntry(next, "hits", id, void 0), "treatedAs", id, void 0);
			const hits = next.hits;
			const credited = hits && id in hits ? hits[id] ?? null : ctx.actor;
			next = onSeat(next, credited, add("minionsDefeated"));
			const stunner = next.stuns?.[id];
			if (credited && stunner === credited) next = onSeat(next, credited, add("stunDefeats"));
			next = withEntry(next, "hits", id, void 0);
			next = withEntry(next, "stuns", id, void 0);
			return withEntry(next, "treatedAs", id, void 0);
		}
		case "playerDeckReset": return onSeat(next, event.playerId, add("deckResets"));
		case "cardPlayed": return onSeat(next, event.playerId, max("maxPaidForOneCard", event.paidCount ?? event.resourcesPaid));
		case "cardMoved":
			if (event.to.kind === "dealtEncounter") return withEntry(next, "lastDealt", event.to.playerId, event.instanceId);
			if (event.to.kind !== "removedFromGame" || state.cardPool[event.cardId]?.type !== "obligation") return next;
			for (const player of state.players) {
				const identity = state.cardPool[player.identity.cardId];
				if (identity && "obligationCardId" in identity && identity.obligationCardId === event.cardId) next = onSeat(next, player.playerId, flag("ownObligationRemoved"));
			}
			return next;
		case "encounterCardRevealed": {
			const run = next.surgeRun?.[event.instanceId] ?? 1;
			next = withEntry(next, "surgeRun", event.instanceId, void 0);
			next = withEntry(next, "revealRun", event.instanceId, run);
			return onSeat(next, event.playerId, max("maxSurgeChain", run));
		}
		case "surgeTriggered": {
			const dealt = next.lastDealt?.[event.playerId];
			const run = next.revealRun?.[event.instanceId] ?? 1;
			next = withEntry(next, "revealRun", event.instanceId, void 0);
			return dealt ? withEntry(next, "surgeRun", dealt, run + 1) : next;
		}
		default: return next;
	}
}
var featsFold = {
	init: () => ({ seats: {} }),
	step: step$1,
	finish: (state) => state.seats ?? {}
};
// src/engine/record-together.ts
/**
* The "Playing together" counters of a game (#909, `docs/multiplayer-achievements-plan.md` package A1): what one seat
* did for or to another (an upgrade given, a hit taken for a friend, an ally paid for together). Folded over the game
* record's events with the acting player (`record-actor.ts`); read back as `GameSummary.together`.
*
* A seat is an engine player id, and "another seat" is another player whoever sits there: a multi-seat solo game counts
* the same as a room game. Each counter is a reading of the log, not a rule, and the reading of each is on its key in
* `TogetherCounter`. Where the log does not say a thing outright, the fold uses the best signal it has and says so.
*
* `ctx.state` is the state after the whole command, so the fold reads it only for what a command does not change in a
* way that matters (a card's type, its owner, who controls a host) and tracks the rest from the events themselves (an
* attack's target, a minion's engagement, the last hit on a character).
*
* Plain serializable data, never mutated: each step returns a new state. No storage, no Phaser.
*/
/** Every counter, per seat. */
var TOGETHER_COUNTERS = [
	"defendedForOthers",
	"healedOthers",
	"upgradesGiven",
	"multiPayerPlays",
	"killSteals",
	"drewForOthers",
	"cancelledForOthers",
	"takenFromOthers",
	"oopsMinions",
	"friendlyFire"
];
/** Friendly fire's hit point line (#909, "Friendly Fire"): a hero at 6 or fewer before the hit. */
var FRIENDLY_FIRE_HP = 6;
var initTogether = () => ({
	counts: {},
	attackOn: {},
	payers: [],
	upgradePlayed: null,
	engaged: {},
	lethal: {},
	threatBy: {},
	reveals: [],
	drawsAreRules: false,
	oopsArmed: null,
	oops: {},
	fire: null
});
var bump = (state, seat, key, by = 1) => {
	if (by <= 0) return state;
	const seatCounts = state.counts[seat] ?? {};
	return {
		...state,
		counts: {
			...state.counts,
			[seat]: {
				...seatCounts,
				[key]: (seatCounts[key] ?? 0) + by
			}
		}
	};
};
var without = (map, key) => {
	if (!(key in map)) return map;
	const { [key]: _gone, ...rest } = map;
	return rest;
};
/** The seat a card acts for: its controller (an identity's player), else its owner; null for an encounter card. */
var seatOf = (state, id) => controllerOf(state, id) ?? playerCardOwnerOf(state, id);
/** The player whose identity this is, else null. */
var identityPlayer = (state, id) => state.players.find((player) => player.identity.instanceId === id)?.playerId ?? null;
/** The seat an event with a source acts for: the source's seat, nobody for `noPlayer`, the actor with no source. */
var sourceSeat = (ctx, source, noPlayer) => {
	if (noPlayer) return null;
	return source ? seatOf(ctx.state, source) : ctx.actor;
};
var typeOf = (state, cardId) => cardId ? state.cardPool[cardId]?.type : void 0;
/** Zones a card is in play in (a minion moving between these did not enter play). */
var IN_PLAY = /* @__PURE__ */ new Set([
	"playArea",
	"identity",
	"villainArea",
	"attachment",
	"scenarioPlayArea"
]);
/** The seat that gets a card moved to `to`: a player's hand, play area or resolving pile, or a host's controller. */
function receiver(state, to) {
	switch (to.kind) {
		case "hand":
		case "playArea":
		case "resolving": return to.playerId;
		case "attachment":
		case "tucked": return seatOf(state, to.hostInstanceId);
		default: return null;
	}
}
/** Ends the arms that last only until the next player action, step or turn (`oopsArmed`, `fire`). */
var disarm = (state) => state.oopsArmed === null && state.fire === null ? state : {
	...state,
	oopsArmed: null,
	fire: null
};
function step(state, event, ctx) {
	const game = ctx.state;
	switch (event.type) {
		case "stepChanged": {
			const drawsAreRules = event.to.phase === "setup" || event.to.kind === "endPhaseDraw";
			return {
				...disarm(state),
				drawsAreRules,
				payers: []
			};
		}
		case "turnStarted": {
			const oops = Object.fromEntries(Object.entries(state.oops).filter(([, entry]) => entry.by !== event.playerId));
			return {
				...disarm(state),
				oops,
				payers: []
			};
		}
		case "turnEnded":
		case "roundStarted": return {
			...disarm(state),
			payers: [],
			upgradePlayed: null
		};
		case "abilityResolved": return event.controllerId === null ? state : {
			...disarm(state),
			payers: []
		};
		case "enemyActivated": return {
			...disarm(state),
			...event.activation === "attack" ? { attackOn: {
				...state.attackOn,
				[event.enemyInstanceId]: event.playerId
			} } : {}
		};
		case "attackRetargeted": return {
			...state,
			attackOn: {
				...state.attackOn,
				[event.enemyInstanceId]: event.playerId
			}
		};
		case "attackResolved":
		case "activationCancelled": return {
			...state,
			attackOn: without(state.attackOn, event.enemyInstanceId)
		};
		case "defenderDeclared": {
			const attacked = state.attackOn[event.attackInstanceId];
			const defender = seatOf(game, event.defenderInstanceId) ?? event.playerId;
			return attacked && defender !== attacked ? bump(state, defender, "defendedForOthers") : state;
		}
		case "damageHealed": {
			const patient = identityPlayer(game, event.targetInstanceId);
			const healer = event.sourceInstanceId !== void 0 ? seatOf(game, event.sourceInstanceId) : ctx.actor;
			return patient && healer && healer !== patient ? bump(state, healer, "healedOthers", event.amount) : state;
		}
		case "paymentCommitted": return {
			...state,
			payers: [...state.payers, ...event.fromHand.map((spent) => spent.spenderId)]
		};
		case "resourcesGenerated": return {
			...state,
			payers: [...state.payers, event.playerId]
		};
		case "costPartPaidBy": return {
			...state,
			payers: [...state.payers, event.helperId]
		};
		case "cardPlayed": {
			const payers = [...new Set(state.payers)];
			let next = {
				...disarm(state),
				payers: [],
				upgradePlayed: null
			};
			if (payers.length >= 2) for (const payer of payers) next = bump(next, payer, "multiPayerPlays");
			if (typeOf(game, event.cardId) === "upgrade") next = {
				...next,
				upgradePlayed: {
					instanceId: event.instanceId,
					by: event.playerId
				}
			};
			return next;
		}
		case "controllerChanged": {
			const played = state.upgradePlayed;
			if (!played || played.instanceId !== event.instanceId || event.reason !== "attachedTo") return state;
			if (event.to === played.by) return state;
			return bump({
				...state,
				upgradePlayed: null
			}, played.by, "upgradesGiven");
		}
		case "cardMoved": return cardMoved(state, event, ctx);
		case "damageDealt": {
			let next = state;
			const target = event.targetInstanceId;
			const dealer = sourceSeat(ctx, event.sourceInstanceId, event.noPlayer);
			if (event.excess !== void 0 && identityPlayer(game, target) === null) next = {
				...next,
				lethal: {
					...next.lethal,
					[target]: dealer
				}
			};
			return friendlyFire(next, event, ctx);
		}
		case "characterDefeated": {
			const id = event.instanceId;
			const killer = id in state.lethal ? state.lethal[id] ?? null : ctx.actor;
			const victim = state.engaged[id];
			let next = {
				...state,
				lethal: without(state.lethal, id),
				engaged: without(state.engaged, id),
				oops: without(state.oops, id)
			};
			if (victim !== void 0 && killer && killer !== victim) next = bump(next, killer, "killSteals");
			if (typeOf(game, event.cardId) === "villain" && killer) next = {
				...next,
				oopsArmed: killer
			};
			return next;
		}
		case "threatRemoved": {
			const by = sourceSeat(ctx, event.sourceInstanceId, event.noPlayer);
			const next = {
				...state,
				threatBy: {
					...state.threatBy,
					[event.schemeInstanceId]: by
				}
			};
			return by && event.amount > 0 ? {
				...next,
				oopsArmed: by
			} : next;
		}
		case "schemeDefeated": {
			const id = event.instanceId;
			const by = id in state.threatBy ? state.threatBy[id] ?? null : ctx.actor;
			const next = {
				...state,
				threatBy: without(state.threatBy, id),
				fire: null
			};
			if (!by) return next;
			const side = typeOf(game, event.cardId) === "side_scheme";
			return {
				...next,
				oopsArmed: by,
				...side ? { fire: {
					by,
					scheme: id,
					hit: []
				} } : {}
			};
		}
		case "encounterCardDealt": return disarm(state);
		case "cardDrawn": {
			const giver = ctx.actor;
			if (state.drawsAreRules || !giver || giver === event.playerId) return state;
			return bump(state, giver, "drewForOthers");
		}
		case "encounterCardRevealed": {
			const reveal = {
				instanceId: event.instanceId,
				cardId: event.cardId,
				playerId: event.playerId
			};
			const reveals = [...state.reveals.filter((entry) => entry.instanceId !== event.instanceId), reveal];
			return {
				...state,
				reveals: reveals.slice(-8)
			};
		}
		case "revealCancelled": {
			const reveal = state.reveals.find((entry) => entry.instanceId === event.instanceId);
			const by = ctx.actor;
			if (!reveal || !by || by === reveal.playerId || typeOf(game, reveal.cardId) !== "treachery") return state;
			return bump(state, by, "cancelledForOthers");
		}
		default: return state;
	}
}
/** `cardMoved`: engagement, an upgrade played into another's play area, oops candidates, and cards taken. */
function cardMoved(state, event, ctx) {
	const game = ctx.state;
	const { instanceId: id, from, to } = event;
	let next = state;
	if (typeOf(game, event.cardId) === "minion" || isMinion(game, id)) {
		if (to.kind === "playArea") {
			next = {
				...next,
				engaged: {
					...next.engaged,
					[id]: to.playerId
				}
			};
			const armer = next.oopsArmed;
			if (armer && armer !== to.playerId && !IN_PLAY.has(from.kind)) next = {
				...next,
				oops: {
					...next.oops,
					[id]: {
						by: armer,
						victim: to.playerId
					}
				}
			};
		} else if (IN_PLAY.has(to.kind)) next = {
			...next,
			engaged: without(next.engaged, id),
			oops: without(next.oops, id)
		};
		else next = {
			...next,
			oops: without(next.oops, id)
		};
	}
	const played = next.upgradePlayed;
	if (played?.instanceId === id && to.kind === "playArea" && to.playerId !== played.by) next = bump({
		...next,
		upgradePlayed: null
	}, played.by, "upgradesGiven");
	if ((from.kind === "deck" || from.kind === "discard") && playerCardOwnerOf(game, id) !== null) {
		const taker = receiver(game, to);
		if (taker && taker !== from.playerId && ctx.actor !== from.playerId) next = bump(next, taker, "takenFromOthers");
	}
	return next;
}
/** `damageDealt` to another player's identity from the side scheme this seat just defeated (`fire`). */
function friendlyFire(state, event, ctx) {
	const fire = state.fire;
	if (!fire || event.sourceInstanceId !== null && event.sourceInstanceId !== fire.scheme) return state;
	const victim = identityPlayer(ctx.state, event.targetInstanceId);
	if (!victim || victim === fire.by || fire.hit.includes(victim) || event.amount <= 0) return state;
	if ((event.excess !== void 0 ? event.amount - event.excess : (remainingHitPoints(ctx.state, event.targetInstanceId, ctx.deps) ?? Number.POSITIVE_INFINITY) + event.amount) > FRIENDLY_FIRE_HP) return state;
	return bump({
		...state,
		fire: {
			...fire,
			hit: [...fire.hit, victim]
		}
	}, fire.by, "friendlyFire");
}
/** The oops candidate attacks the player it came in engaged with: counted for the seat that set it off. */
function oopsAttack(state, event) {
	if (event.type !== "enemyActivated" || event.activation !== "attack") return state;
	const candidate = state.oops[event.enemyInstanceId];
	if (!candidate || candidate.victim !== event.playerId) return state;
	return bump({
		...state,
		oops: without(state.oops, event.enemyInstanceId)
	}, candidate.by, "oopsMinions");
}
var zeroes = () => Object.fromEntries(TOGETHER_COUNTERS.map((key) => [key, 0]));
var togetherFold = {
	init: initTogether,
	step: (state, event, ctx) => step(oopsAttack({
		...initTogether(),
		...state
	}, event), event, ctx),
	finish: (state) => Object.fromEntries(Object.entries(state.counts ?? {}).filter(([, counts]) => Object.values(counts).some((value) => (value ?? 0) > 0)).map(([seat, counts]) => [seat, {
		...zeroes(),
		...counts
	}]))
};
export { featsFold as n, boostsFold as r, togetherFold as t };
