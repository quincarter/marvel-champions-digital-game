import { Dt as playerCardOwnerOf, U as cardOf, Z as getInstance, ot as isMinion, sr as controllerOf } from "./setup-DwgtlrGq.js";
import "./src-Bd5ah3Vu.js";
import { n as featsFold, r as boostsFold, t as togetherFold } from "./record-together-BEyVKPiQ.js";
// src/engine/acting-player.ts
/**
* The player who must act right now: the one a pending choice is addressed to,
* else the active player of a player turn. Null while the engine is inside a
* step that needs no input (the villain phase between choices, end-of-phase
* bookkeeping) or once the game is over.
*/
function actingPlayer$1(state) {
	if (state.outcome) return null;
	if (state.pendingChoice) return state.pendingChoice.playerId;
	const { step } = state;
	if (step.phase === "player" && step.kind === "turn") return step.activePlayerId;
	return null;
}
// src/engine/record-actor.ts
var initActor = () => ({ open: [] });
/** The index of the innermost open entry matching `test`, or -1. */
function innermost(open, test) {
	for (let index = open.length - 1; index >= 0; index--) if (test(open[index])) return index;
	return -1;
}
/** Names the actor of the innermost unfilled frame of `kind` (else the innermost unfilled frame), if any is open. */
function fill(state, kind, actor) {
	let at = innermost(state.open, (entry) => entry.frame === kind && entry.actor === void 0);
	if (at < 0) at = innermost(state.open, (entry) => entry.actor === void 0);
	if (at < 0) return state;
	const open = state.open.map((entry, index) => index === at ? {
		...entry,
		actor
	} : entry);
	return {
		...state,
		open
	};
}
/** The parked frames with `entry` added, when its actor is known: newest last, at most `PARKED_LIMIT`. */
var parkedWith = (parked, entry) => {
	if (entry.actor === void 0) return parked ?? [];
	return [...(parked ?? []).filter((other) => other.frameId !== entry.frameId), {
		frameId: entry.frameId,
		actor: entry.actor
	}].slice(-32);
};
/** Folds one event onto the tracker. */
function stepActor(state, event) {
	const { batchAt: wasBatchAt, ...rest } = state;
	switch (event.type) {
		case "framePushed": {
			const parked = state.parked?.find((entry) => entry.frameId === event.frameId);
			const taken = event.frame === "playCard" && !parked && state.pendingPlay !== void 0;
			const actor = parked ? { actor: parked.actor } : taken ? { actor: state.pendingPlay } : {};
			const entry = {
				frameId: event.frameId,
				frame: event.frame,
				...actor
			};
			const at = wasBatchAt ?? state.open.length;
			const stillParked = parked ? state.parked.filter((p) => p.frameId !== event.frameId) : state.parked;
			return {
				open: [
					...state.open.slice(0, at),
					entry,
					...state.open.slice(at)
				],
				batchAt: at,
				...!taken && state.pendingPlay !== void 0 ? { pendingPlay: state.pendingPlay } : {},
				...stillParked && stillParked.length > 0 ? { parked: stillParked } : {}
			};
		}
		case "framePopped": {
			const entry = state.open.find((open) => open.frameId === event.frameId);
			if (!entry) return rest;
			const parked = parkedWith(state.parked, entry);
			const { parked: _old, ...base } = rest;
			return {
				...base,
				open: state.open.filter((open) => open.frameId !== event.frameId),
				...parked.length > 0 ? { parked } : {}
			};
		}
		case "abilityResolved": return fill(rest, "ability", event.controllerId);
		case "cardPlayed": return {
			...rest,
			pendingPlay: event.playerId
		};
		default: return rest;
	}
}
/** The player acting now: the card being played, else the innermost frame whose actor is known; null for nobody. */
function actingPlayer(state) {
	if (state.pendingPlay !== void 0) return state.pendingPlay;
	const at = innermost(state.open, (entry) => entry.actor !== void 0);
	return at < 0 ? null : state.open[at].actor ?? null;
}
/**
* Brings the tracker in line with the state after a command: its open frames in the real stack's order, any frame no
* longer on the stack dropped (parked if its actor is known: it may come back), no play waiting for its frame, and no
* batch carried into the next command.
*/
function settleActor(state, stack) {
	const onStack = stack ?? [];
	const byId = new Map(state.open.map((entry) => [entry.frameId, entry]));
	const open = [...onStack].reverse().flatMap((frame) => {
		const entry = byId.get(frame.frameId);
		return entry ? [entry] : [];
	});
	const kept = new Set(open.map((entry) => entry.frameId));
	const parked = state.open.filter((entry) => !kept.has(entry.frameId)).reduce((list, entry) => parkedWith(list, entry), state.parked ?? []);
	return {
		open,
		...parked.length > 0 ? { parked } : {}
	};
}
// src/engine/game-record.ts
/** A card with the Team-Up keyword (RRG 1.8 "Team-Up", p. 43). */
var isTeamUpCard = (card) => !!card && "keywords" in card && card.keywords.some((keyword) => keyword.name === "teamUp");
var emptyRecord = () => ({
	round: 1,
	seats: [],
	rounds: [],
	threatPlaced: 0,
	threatRemoved: 0,
	damageToEnemies: 0,
	damageToVillain: 0,
	lastThreat: null,
	lastVillainDamage: null,
	lastEliminated: null,
	activation: null
});
var blankSeat = (state, playerId) => ({
	playerId,
	deck: deckAtStart(state, playerId),
	damage: 0,
	thwart: 0,
	cardsPlayed: 0,
	defeatedInRound: null
});
var blankRound = (round) => ({
	round,
	threatPlaced: 0,
	threatRemoved: 0,
	damageToVillain: 0,
	crisisBlocks: 0,
	heroesDefeated: [],
	villainStageAdvanced: false
});
/**
* The seat a card's effects count toward: its controller, or else its owner.
*
* The owner fallback matters for events. A played event has usually left play
* by the time the state after its command is read, and `controllerOf` only
* answers for identities and controlled cards; the card's owner is still the
* seat that played it. Encounter cards have no owner, so they count toward nobody.
*/
function seatFor(state, id) {
	if (!id) return null;
	return controllerOf(state, id) ?? getInstance(state, id)?.ownerId ?? null;
}
/**
* The villain by card type rather than by `state.villain.instanceId`, so a hit
* is still counted if the instance id changes when a stage advances in the same
* command.
*/
var isVillain = (state, id) => cardOf(state, id)?.type === "villain";
/** Every card in the seat's deck and hand, once each. */
function deckAtStart(state, playerId) {
	const player = state.players.find((p) => p.playerId === playerId);
	if (!player) return [];
	const ids = /* @__PURE__ */ new Set();
	for (const id of [...player.deck, ...player.hand]) {
		const instance = getInstance(state, id);
		if (instance) ids.add(instance.cardId);
	}
	return [...ids].sort();
}
/** In-play zones a side scheme can enter. */
var IN_PLAY = /* @__PURE__ */ new Set([
	"villainArea",
	"playArea",
	"scenarioPlayArea"
]);
/**
* Whether the player chose to use this ability (RRG 1.8 "Abilities", p. 9): an action, a resource ability, or an
* interrupt or response that is not forced. The same reading as the engine's `byPlayer` (`resolve/ability.ts`).
* Without the ability registry only a forced action and a keyword ability can be told apart, so the rest count.
*/
function playerChose(event, deps) {
	if (event.abilityId.startsWith("keyword:") || event.forced) return false;
	if (!deps) return true;
	const trigger = deps.abilities[event.abilityId]?.trigger;
	if (!trigger) return false;
	if (trigger.kind === "action" || trigger.kind === "resource") return true;
	return (trigger.kind === "interrupt" || trigger.kind === "response") && !trigger.forced;
}
var bump = (counts, key, by = 1) => ({
	...counts,
	[key]: (counts?.[key] ?? 0) + by
});
var addPool = (sum, pool) => ({
	physical: (sum?.physical ?? 0) + pool.physical,
	mental: (sum?.mental ?? 0) + pool.mental,
	energy: (sum?.energy ?? 0) + pool.energy,
	wild: (sum?.wild ?? 0) + pool.wild
});
var isAlly = (state, id) => !!id && cardOf(state, id)?.type === "ally";
/** An identity (either form) or an ally: a character on the players' side. */
var isPlayerCharacter = (state, id) => isAlly(state, id) || state.players.some((player) => player.identity.instanceId === id);
/**
* Folds one command's events onto the record. `state` is the state *after*
* those events — what a host publishes — and is only read for ownership and
* card types, which don't change within a command in any way that matters here.
*/
function recordEvents(record, events, state, deps) {
	let round = record.round;
	const seats = new Map((record.seats.length > 0 ? record.seats : state.players.map((player) => blankSeat(state, player.playerId))).map((seat) => [seat.playerId, seat]));
	const rounds = new Map(record.rounds.map((entry) => [entry.round, entry]));
	let { threatPlaced, threatRemoved, damageToEnemies, damageToVillain, lastThreat, lastVillainDamage, lastEliminated, activation } = record;
	let schemeSwaps = record.schemeSwaps ?? [];
	let { sideSchemesSeen, sideSchemesDefeated, sideSchemesInPlay } = record;
	let { turn, allyDefending, encounterRevealed, hurtBy, lastHits, lastPhase } = record;
	let actor = record.actor ?? initActor();
	let together = record.together ?? togetherFold.init();
	let feats = record.feats ?? featsFold.init();
	let boosts = record.boosts ?? boostsFold.init();
	/**
	* Each instance's card as the events reach it: a card that flips to its other face in this command
	* (`cardFlippedToOtherFace`) was its `from` face until then, whatever `state` (after the command) says.
	*/
	const faceNow = /* @__PURE__ */ new Map();
	for (const event of events) if (event.type === "cardFlippedToOtherFace" && !faceNow.has(event.instanceId)) faceNow.set(event.instanceId, event.from);
	const cardIdAt = (id) => faceNow.get(id) ?? getInstance(state, id)?.cardId;
	/** A side scheme is in play: a new appearance unless this one is already counted. */
	const sideScheme = (instanceId, cardId) => {
		if (sideSchemesInPlay?.[instanceId] !== void 0) return;
		sideSchemesInPlay = {
			...sideSchemesInPlay,
			[instanceId]: cardId
		};
		sideSchemesSeen = bump(sideSchemesSeen, cardId);
	};
	const sideSchemeGone = (instanceId) => {
		if (sideSchemesInPlay?.[instanceId] === void 0) return;
		const { [instanceId]: _left, ...rest } = sideSchemesInPlay;
		sideSchemesInPlay = rest;
	};
	const onRound = (patch) => {
		rounds.set(round, patch(rounds.get(round) ?? blankRound(round)));
	};
	const onSeat = (playerId, patch) => {
		if (!playerId) return;
		const seat = seats.get(playerId);
		if (seat) seats.set(playerId, patch(seat));
	};
	const identityOf = (id) => state.players.some((player) => player.identity.instanceId === id);
	/** Damage placed on an identity in this command, by what placed it (`damagePlaced`). */
	const placed = /* @__PURE__ */ new Map();
	/** What defeated an identity in this command: its `characterDefeated` comes just before its `playerEliminated`. */
	const identityBlows = /* @__PURE__ */ new Map();
	/**
	* A defeat's source as a `HitMark`: `hurt` for an enemy or a card no player owns. Never an earlier hit: a defeat needs
	* no damage. A facedown Drone is a player's card underneath, and that card is hidden, so it goes unnamed.
	*/
	const defeatBlowOf = (blow) => {
		const source = blow.sourceInstanceId;
		const sourceCardId = source ? cardIdAt(source) : void 0;
		if (!source || !sourceCardId) return void 0;
		const owned = !!playerCardOwnerOf(state, source);
		return {
			sourceInstanceId: source,
			...owned && blow.role ? {} : { sourceCardId },
			...owned && !blow.role ? {} : { hurt: true },
			...blow.attack ? { attack: true } : {},
			...blow.role ? { role: blow.role } : {}
		};
	};
	const markHit = (target, mark) => {
		lastHits = {
			...lastHits,
			[target]: mark
		};
	};
	/** The hit an Overkill spill from `target` came from, taken off the record: one hit spills once. */
	const takeHit = (target) => {
		const mark = lastHits?.[target];
		if (!lastHits || !mark) return void 0;
		const { [target]: _taken, ...rest } = lastHits;
		lastHits = rest;
		return mark;
	};
	/** Damage to an enemy from `source` (negative: an Overkill excess taken back), on its seat, its ally and its turn. */
	const enemyDamage = (source, amount) => {
		const playerId = seatFor(state, source);
		const allyCardId = source && isAlly(state, source) ? cardIdAt(source) : void 0;
		onSeat(playerId, (seat) => ({
			...seat,
			damage: seat.damage + amount,
			...allyCardId ? { allyDamage: bump(seat.allyDamage, allyCardId, amount) } : {}
		}));
		if (turn && playerId === turn.playerId) turn = {
			...turn,
			damage: turn.damage + amount
		};
	};
	/** Folds the turn so far into its seat's best: at the turn's end, and at a game's end during one. */
	const foldTurn = () => {
		const current = turn;
		if (!current) return;
		onSeat(current.playerId, (seat) => ({
			...seat,
			bestTurn: {
				damage: Math.max(seat.bestTurn?.damage ?? 0, current.damage),
				thwart: Math.max(seat.bestTurn?.thwart ?? 0, current.thwart)
			}
		}));
	};
	/** Ends every ally defense whose attack has resolved: the next attack means it is over. */
	const endResolvedDefenses = () => {
		if (!allyDefending) return;
		allyDefending = Object.fromEntries(Object.entries(allyDefending).filter(([, defense]) => !defense.resolved));
	};
	/**
	* No attack is in progress as a turn or round begins, or as an encounter card is revealed: one that never resolved
	* (canceled) is over too. (Engine-specific reading: an effect revealing an encounter card in the middle of an attack
	* would end that attack's defense here early.)
	*/
	const endAllDefenses = () => {
		allyDefending = void 0;
	};
	const patchDefense = (enemy, patch) => {
		const defense = allyDefending?.[enemy];
		if (!allyDefending || !defense) return;
		const { [enemy]: _old, ...rest } = allyDefending;
		const next = patch(defense);
		allyDefending = next ? {
			...rest,
			[enemy]: next
		} : rest;
	};
	/** Damage to a player character: an encounter source's hurt, and the hit a defending ally takes from its attack. */
	const playerCharacterHurt = (event) => {
		const source = event.sourceInstanceId;
		const sourceCardId = source ? cardIdAt(source) : void 0;
		const hurt = !!source && !!sourceCardId && !playerCardOwnerOf(state, source);
		if (hurt) hurtBy = bump(hurtBy, sourceCardId, event.amount);
		markHit(event.targetInstanceId, {
			sourceInstanceId: source,
			...sourceCardId ? { sourceCardId } : {},
			...hurt ? { hurt: true } : {}
		});
		for (const [enemy, defense] of Object.entries(allyDefending ?? {})) {
			if (defense.allyInstanceId !== event.targetInstanceId || !defense.resolved) continue;
			patchDefense(enemy, (current) => source === enemy ? {
				...current,
				hit: true
			} : null);
		}
	};
	/**
	* The cards this command's payments spent from hand (`paymentCommitted`): a card's own "when you spend this card"
	* ability logs a `resourcesGenerated` too (before the payment's event), and the card is counted once, as a hand card.
	*/
	const handSpent = new Set(events.flatMap((event) => event.type === "paymentCommitted" ? event.fromHand.map((card) => card.instanceId) : []));
	for (const event of events) {
		const actorBefore = actingPlayer(actor);
		actor = stepActor(actor, event);
		switch (event.type) {
			case "stepChanged":
				if (event.to.phase === "gameOver" && (event.from.phase === "player" || event.from.phase === "villain")) lastPhase = event.from.phase;
				break;
			case "roundStarted":
				round = event.round;
				endAllDefenses();
				lastHits = void 0;
				break;
			case "cardFlippedToOtherFace":
				faceNow.set(event.instanceId, event.to);
				break;
			case "overkillSpilled": {
				const hit = takeHit(event.fromInstanceId);
				if (hit?.hurt && hit.sourceCardId && isPlayerCharacter(state, event.fromInstanceId)) hurtBy = bump(hurtBy, hit.sourceCardId, -event.amount);
				if (!(isVillain(state, event.fromInstanceId) || isMinion(state, event.fromInstanceId))) break;
				damageToEnemies -= event.amount;
				enemyDamage(hit?.sourceInstanceId ?? null, -event.amount);
				if (isVillain(state, event.fromInstanceId)) {
					damageToVillain -= event.amount;
					onRound((entry) => ({
						...entry,
						damageToVillain: entry.damageToVillain - event.amount
					}));
				}
				break;
			}
			case "enemyActivated":
				activation = {
					enemyInstanceId: event.enemyInstanceId,
					playerId: event.playerId
				};
				endResolvedDefenses();
				break;
			case "damageDealt": {
				const villain = isVillain(state, event.targetInstanceId);
				if (!villain && !isMinion(state, event.targetInstanceId)) {
					if (isPlayerCharacter(state, event.targetInstanceId)) playerCharacterHurt(event);
					break;
				}
				damageToEnemies += event.amount;
				const sourceCardId = event.sourceInstanceId ? cardIdAt(event.sourceInstanceId) : void 0;
				markHit(event.targetInstanceId, {
					sourceInstanceId: event.sourceInstanceId,
					...sourceCardId ? { sourceCardId } : {}
				});
				enemyDamage(event.sourceInstanceId, event.amount);
				if (villain) {
					damageToVillain += event.amount;
					lastVillainDamage = {
						targetInstanceId: event.targetInstanceId,
						amount: event.amount,
						sourceInstanceId: event.sourceInstanceId,
						...sourceCardId ? { sourceCardId } : {},
						round
					};
					onRound((entry) => ({
						...entry,
						damageToVillain: entry.damageToVillain + event.amount
					}));
				}
				break;
			}
			case "damagePlaced":
				if (identityOf(event.targetInstanceId)) placed.set(event.targetInstanceId, event.sourceInstanceId);
				break;
			case "threatPlaced": {
				threatPlaced += event.amount;
				const against = activation && activation.enemyInstanceId === event.sourceInstanceId ? activation.playerId : null;
				lastThreat = {
					schemeInstanceId: event.schemeInstanceId,
					amount: event.amount,
					sourceInstanceId: event.sourceInstanceId,
					againstPlayerId: against,
					round
				};
				onRound((entry) => ({
					...entry,
					threatPlaced: entry.threatPlaced + event.amount
				}));
				break;
			}
			case "threatRemoved": {
				threatRemoved += event.amount;
				const playerId = seatFor(state, event.sourceInstanceId);
				onSeat(playerId, (seat) => ({
					...seat,
					thwart: seat.thwart + event.amount
				}));
				if (turn && playerId === turn.playerId) turn = {
					...turn,
					thwart: turn.thwart + event.amount
				};
				onRound((entry) => ({
					...entry,
					threatRemoved: entry.threatRemoved + event.amount
				}));
				break;
			}
			case "threatRemovalBlocked":
				if (event.reason === "crisis") onRound((entry) => ({
					...entry,
					crisisBlocks: entry.crisisBlocks + 1
				}));
				break;
			case "cardPlayed":
				onSeat(event.playerId, (seat) => ({
					...seat,
					cardsPlayed: seat.cardsPlayed + 1,
					alliesPlayed: (seat.alliesPlayed ?? 0) + (state.cardPool[event.cardId]?.type === "ally" ? 1 : 0),
					teamUpsPlayed: (seat.teamUpsPlayed ?? 0) + (isTeamUpCard(state.cardPool[event.cardId]) ? 1 : 0),
					plays: bump(seat.plays, event.cardId)
				}));
				break;
			case "abilityResolved": {
				const source = event.grantedByInstanceId ?? event.instanceId;
				const owner = playerCardOwnerOf(state, source);
				const cardId = getInstance(state, source)?.cardId;
				if (!owner || !cardId || state.cardPool[cardId]?.type === "event" || !playerChose(event, deps)) break;
				onSeat(event.controllerId ?? owner, (seat) => ({
					...seat,
					activations: bump(seat.activations, cardId)
				}));
				break;
			}
			case "cardMoved":
				if (state.cardPool[event.cardId]?.type === "side_scheme") {
					if (IN_PLAY.has(event.to.kind)) sideScheme(event.instanceId, event.cardId);
					else sideSchemeGone(event.instanceId);
				}
				if (event.to.kind === "playArea") {
					const owner = playerCardOwnerOf(state, event.instanceId);
					if (owner) onSeat(owner, (seat) => ({
						...seat,
						entered: bump(seat.entered, event.cardId)
					}));
				}
				break;
			case "encounterCardRevealed":
				if (state.cardPool[event.cardId]?.type === "side_scheme") sideScheme(event.instanceId, event.cardId);
				if (!playerCardOwnerOf(state, event.instanceId)) encounterRevealed = bump(encounterRevealed, event.cardId);
				endAllDefenses();
				break;
			case "turnStarted":
				foldTurn();
				turn = {
					playerId: event.playerId,
					damage: 0,
					thwart: 0
				};
				endAllDefenses();
				break;
			case "turnEnded":
				foldTurn();
				turn = void 0;
				break;
			case "cardDrawn":
				onSeat(event.playerId, (seat) => {
					const cardId = cardIdAt(event.instanceId);
					return {
						...seat,
						drawn: (seat.drawn ?? 0) + 1,
						...cardId ? { drawnCards: bump(seat.drawnCards, cardId) } : {}
					};
				});
				break;
			case "paymentCommitted":
				for (const spent of event.fromHand) onSeat(spent.spenderId, (seat) => ({
					...seat,
					paidWith: bump(seat.paidWith, spent.cardId),
					discardedToPay: (seat.discardedToPay ?? 0) + 1,
					resources: addPool(seat.resources, spent.resources)
				}));
				break;
			case "resourcesGenerated": {
				const cardId = cardIdAt(event.instanceId);
				const trigger = deps?.abilities[event.abilityId]?.trigger;
				const generates = !(trigger?.kind === "resource" && trigger.spentAsIfResource === true);
				onSeat(event.playerId, (seat) => ({
					...seat,
					...generates ? { resources: addPool(seat.resources, event.pool) } : {},
					...cardId && !handSpent.has(event.instanceId) ? { paidWith: bump(seat.paidWith, cardId) } : {}
				}));
				break;
			}
			case "defenderDeclared": {
				const allyCardId = isAlly(state, event.defenderInstanceId) ? cardIdAt(event.defenderInstanceId) : void 0;
				if (!allyCardId) break;
				const playerId = seatFor(state, event.defenderInstanceId) ?? event.playerId;
				onSeat(playerId, (seat) => ({
					...seat,
					allyBlocks: bump(seat.allyBlocks, allyCardId)
				}));
				allyDefending = {
					...allyDefending,
					[event.attackInstanceId]: {
						allyInstanceId: event.defenderInstanceId,
						allyCardId,
						playerId
					}
				};
				break;
			}
			case "attackResolved":
				patchDefense(event.enemyInstanceId, (defense) => ({
					...defense,
					resolved: true
				}));
				break;
			case "defenderLeftPlay":
				patchDefense(event.enemyInstanceId, () => null);
				break;
			case "characterDefeated": {
				if (identityOf(event.instanceId)) identityBlows.set(event.instanceId, {
					sourceInstanceId: event.sourceInstanceId ?? placed.get(event.instanceId) ?? null,
					...event.fromAttack ? { attack: true } : {},
					...event.sourceRole ? { role: event.sourceRole } : {}
				});
				const found = Object.entries(allyDefending ?? {}).find(([, defense]) => defense.allyInstanceId === event.instanceId && (!defense.resolved || defense.hit));
				if (!found) break;
				const [enemy, defense] = found;
				onSeat(defense.playerId, (seat) => ({
					...seat,
					allyDiedBlocking: bump(seat.allyDiedBlocking, defense.allyCardId)
				}));
				patchDefense(enemy, () => null);
				break;
			}
			case "schemeDefeated":
				if (state.cardPool[event.cardId]?.type === "side_scheme") {
					sideScheme(event.instanceId, event.cardId);
					sideSchemesDefeated = bump(sideSchemesDefeated, event.cardId);
					sideSchemeGone(event.instanceId);
				}
				break;
			case "playerEliminated": {
				onSeat(event.playerId, (seat) => ({
					...seat,
					defeatedInRound: seat.defeatedInRound ?? round
				}));
				const identity = state.players.find((player) => player.playerId === event.playerId)?.identity.instanceId;
				const blow = identity ? identityBlows.get(identity) : void 0;
				const hit = blow ? defeatBlowOf(blow) : void 0;
				lastEliminated = {
					playerId: event.playerId,
					round,
					...hit ? { hit } : {}
				};
				onRound((entry) => ({
					...entry,
					heroesDefeated: [...entry.heroesDefeated, event.playerId]
				}));
				break;
			}
			case "playerSatOut":
				onSeat(event.playerId, (seat) => ({
					...seat,
					defeatedInRound: null,
					satOut: true
				}));
				if (lastEliminated?.playerId === event.playerId) lastEliminated = null;
				onRound((entry) => ({
					...entry,
					heroesDefeated: entry.heroesDefeated.filter((id) => id !== event.playerId)
				}));
				break;
			case "villainStageAdvanced":
				onRound((entry) => ({
					...entry,
					villainStageAdvanced: true
				}));
				break;
			case "villainStageRevealed":
				onRound((entry) => ({
					...entry,
					villainStageRevealed: true
				}));
				break;
			case "mainSchemeSwapped": schemeSwaps = [...schemeSwaps, {
				outgoing: event.outgoing,
				incoming: event.incoming,
				outgoingCardId: event.cardIds[0],
				round
			}];
		}
		const ctx = {
			actor: actingPlayer(actor),
			actorBefore,
			tracker: actor,
			state,
			...deps ? { deps } : {},
			round,
			cardIdAt
		};
		together = togetherFold.step(together, event, ctx);
		feats = featsFold.step(feats, event, ctx);
		boosts = boostsFold.step(boosts, event, ctx);
	}
	if (state.outcome) foldTurn();
	actor = settleActor(actor, state.stack);
	return {
		round,
		seats: [...seats.values()],
		rounds: [...rounds.values()].sort((a, b) => a.round - b.round),
		threatPlaced,
		threatRemoved,
		damageToEnemies,
		damageToVillain,
		lastThreat,
		lastVillainDamage,
		lastEliminated,
		...schemeSwaps.length > 0 ? { schemeSwaps } : {},
		...sideSchemesSeen ? { sideSchemesSeen } : {},
		...sideSchemesDefeated ? { sideSchemesDefeated } : {},
		...sideSchemesInPlay && Object.keys(sideSchemesInPlay).length > 0 ? { sideSchemesInPlay } : {},
		activation,
		...turn ? { turn } : {},
		...lastPhase ? { lastPhase } : {},
		...allyDefending && Object.keys(allyDefending).length > 0 ? { allyDefending } : {},
		...encounterRevealed ? { encounterRevealed } : {},
		...hurtBy ? { hurtBy } : {},
		...lastHits && Object.keys(lastHits).length > 0 ? { lastHits } : {},
		actor,
		together,
		feats,
		boosts
	};
}
export { recordEvents as n, actingPlayer$1 as r, emptyRecord as t };
