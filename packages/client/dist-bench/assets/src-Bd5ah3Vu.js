import { Bn as hasKeyword, Bo as campaignFaceOf, Ct as minionsEngagedWith, Er as printedAbilityRefs, Fs as applyLogWrite, Ft as remainingHitPoints, G as characterProfile, Gr as availableNodeIds, Gs as workingOfSnapshot, Is as fieldDefOf, J as encounterDeckOf, Ji as flattenEffects, Jr as evaluateCampaignPredicate, Kr as campaignAnswerMap, Ks as EngineInvariantError, Lr as createCtx, Or as resolveValue, Q as getPlayer, R as zoneHidden, Rr as frameCardId, Sn as iconsBlankedOn, Tn as losesIcon, Tr as offSchemeAccelerationTokens, U as cardOf, Us as withoutSealedFields, Va as nextUint32, Vs as withoutRemovedCards, Ws as workingOf, X as getCard, Xn as activeAbilityRefs, Xr as runCampaignInstruction, Yi as selectCards, Yr as mixWithAttempt, Ys as applySharedEvent, Z as getInstance, Zr as runCampaignInstructions, aa as includedGrantsOf, bn as grantedIcons, bs as DEFAULT_DEPS, bt as mainSchemeValue, fr as evaluate, gr as gliderMainSchemeId, ia as grantDeckSizesOf, j as hiddenPileCardIds, k as faceHidden, kn as nonSchemeIcons, mc as matchesModes, nc as sharedLost, nr as categoriesOf, ot as isMinion, pt as mainSchemeStage, q as discardZoneFor, qr as campaignChoiceKey, si as applyCommand, ta as CAMPAIGN_WINDOW_ORDER, tr as cardsInPlay, ut as locateCard, vr as hitPointFloor, vt as mainSchemeStateOf, wr as matchesQuery, xt as maxHitPoints, yt as mainSchemeStates, za as createRng, zr as moveCard, zs as snapshotOf } from "./setup-DwgtlrGq.js";
import "./src-CjKF1qqL.js";
// ../engine/src/pod-coordinator.ts
var fail = (code, message) => ({
	ok: false,
	error: {
		code,
		message
	}
});
/** The coordinator at the start of the game. Throws on a malformed setup (a configuration bug, not a game event). */
function createPodCoordinator(setup) {
	const ids = setup.groups.map((group) => group.groupId);
	if (ids.length === 0) throw new Error("a pod coordinator needs at least one group");
	if (new Set(ids).size !== ids.length) throw new Error("a pod coordinator names each group once");
	for (const group of setup.groups) if (!Number.isInteger(group.players) || group.players < 1 || group.players > 4) throw new Error(`group ${group.groupId} has ${group.players} players; a group is 1 to 4 (MC55 p. 13)`);
	return {
		shared: setup.shared,
		outcome: "playing",
		groups: setup.groups.map((group) => ({
			groupId: group.groupId,
			podId: group.podId,
			players: group.players,
			received: 0,
			inbound: [],
			status: group.status ?? {
				phase: "setup",
				round: 0,
				halted: false
			},
			reachable: [],
			dropped: false
		})),
		log: []
	};
}
/** A group of the coordinator, or undefined. */
var coordinatorGroup = (state, groupId) => state.groups.find((group) => group.groupId === groupId);
/**
* The groups of `groupId`'s pod, it included, in setup order: what "your pod" means for it (Epic Multiplayer Reminder
* card: groups that began the scenario in that pod (cf. RRG Per Player Icon p. 32)). Dropped groups stay listed.
*/
var podmatesOf = (state, groupId) => {
	const podId = coordinatorGroup(state, groupId)?.podId;
	return podId === void 0 ? [] : state.groups.filter((g) => g.podId === podId).map((g) => g.groupId);
};
/** The inbound events sent to `groupId` after `afterSequence`: what a reconnecting group's host re-sends. */
var inboundSince = (state, groupId, afterSequence) => coordinatorGroup(state, groupId)?.inbound.filter((entry) => entry.sequence > afterSequence) ?? [];
/** Accumulates one step's changes: groups by id, and the deliveries in the order made. */
var Step = class {
	state;
	groups;
	delivered = [];
	shared;
	outcome;
	pending;
	constructor(state) {
		this.state = state;
		this.groups = new Map(state.groups.map((group) => [group.groupId, group]));
		this.shared = state.shared;
		this.outcome = state.outcome;
		this.pending = state.pending ?? [];
	}
	update(groupId, change) {
		const group = this.groups.get(groupId);
		if (group) this.groups.set(groupId, change(group));
	}
	send(groupId, event) {
		this.update(groupId, (group) => {
			const sequence = group.inbound.length + 1;
			this.delivered.push({
				groupId,
				sequence,
				event
			});
			return {
				...group,
				inbound: [...group.inbound, {
					sequence,
					event
				}]
			};
		});
	}
	/** To every group of the game, in setup order (Q5, Q6: the shared villain and scheme concern all of them). */
	broadcast(event) {
		for (const group of this.state.groups) this.send(group.groupId, event);
	}
	finish(entry) {
		return {
			ok: true,
			state: {
				shared: this.shared,
				outcome: this.outcome,
				...this.pending.length > 0 ? { pending: this.pending } : {},
				groups: this.state.groups.map((group) => this.groups.get(group.groupId) ?? group),
				log: [...this.state.log, entry]
			},
			delivered: this.delivered,
			duplicate: false
		};
	}
};
/** A group no longer playing for the stop rule: halted, its game over, or dropped. */
var finished = (group) => group.dropped || group.status.halted || group.status.phase === "over";
/**
* MC55 p. 21: "if Loki, God of Lies remains undefeated when all player phases in all groups end, all players in all
* groups lose the game." Each group reports its halt once the shared scheme's completion has stopped it (at once in a
* villain phase or in setup, at its player phase's end otherwise; M4, owner question 1 option A pending), so the loss
* lands when the last group still playing halts.
*/
function settleLoss(step) {
	if (step.outcome !== "playing" || step.shared.status !== "schemeCompleted") return;
	if (![...step.groups.values()].every(finished)) return;
	step.shared = sharedLost(step.shared);
	step.outcome = "lost";
	step.broadcast({
		kind: "sharedStateChanged",
		shared: step.shared
	});
	step.broadcast({ kind: "gameLost" });
}
/**
* Applies one outbound event of `groupId`, numbered `seq`. A number already applied is a duplicate (no change, nothing
* delivered); a number past the next one is `out_of_order`, so the group's host re-sends from the first missing.
*/
function receiveOutbound(state, groupId, outbound) {
	const group = coordinatorGroup(state, groupId);
	if (!group) return fail("unknown_group", `${groupId} is not a group of this game`);
	if (outbound.seq <= group.received) return {
		ok: true,
		state,
		delivered: [],
		duplicate: true
	};
	if (outbound.seq !== group.received + 1) return fail("out_of_order", `${groupId} sent ${outbound.seq}; the next expected is ${group.received + 1}`);
	const { event } = outbound;
	if (event.groupId !== groupId) return fail("unknown_group", `${groupId} sent an event of ${event.groupId}`);
	const step = new Step(state);
	step.update(groupId, (g) => ({
		...g,
		received: outbound.seq
	}));
	const inPod = (other) => other !== groupId && podmatesOf(state, groupId).includes(other);
	switch (event.type) {
		case "sharedVillainDamaged":
		case "sharedSchemeThreatPlaced": {
			const { shared, results } = applySharedEvent(step.shared, event);
			if (shared !== step.shared) {
				step.shared = shared;
				step.broadcast({
					kind: "sharedStateChanged",
					shared
				});
			}
			for (const result of results) if (result === "sharedVillainFlipped") step.broadcast({ kind: "sharedVillainFlipped" });
			else if (result === "sharedSchemeCompleted") step.broadcast({ kind: "stopAfterPhase" });
			else if (step.outcome === "playing") {
				step.outcome = "won";
				step.broadcast({ kind: "gameWon" });
			}
			settleLoss(step);
			step.send(groupId, {
				kind: "sharedAck",
				seq: outbound.seq
			});
			break;
		}
		case "podEffectRequested":
			if (inPod(event.toGroupId) && step.outcome === "playing") step.send(event.toGroupId, {
				kind: "podEffect",
				fromGroupId: groupId,
				sourceCardId: event.sourceCardId,
				abilityId: event.abilityId,
				block: event.block
			});
			break;
		case "groupStatus":
			step.update(groupId, (g) => ({
				...g,
				status: event.status
			}));
			if (event.status.phase === "over") settlePendingOf(step, groupId, "that group is no longer playing");
			settleLoss(step);
			break;
		case "reachableCards":
			step.update(groupId, (g) => ({
				...g,
				reachable: event.cards
			}));
			for (const mate of podmatesOf(state, groupId)) if (mate !== groupId) step.send(mate, {
				kind: "podReachable",
				groupId,
				cards: event.cards
			});
			break;
		case "remotePowerUsed": {
			const target = coordinatorGroup(state, event.toGroupId);
			const reported = target?.reachable.some((card) => card.instanceId === event.targetInstanceId && card.by === event.power);
			const refused = step.outcome !== "playing" ? "the game is over" : !target || !inPod(event.toGroupId) ? "that group is not in your pod" : target.dropped || target.status.phase === "over" ? "that group is no longer playing" : !reported ? "that card is no longer reachable from your pod" : null;
			if (refused === null) {
				step.pending = [...step.pending, {
					fromGroupId: groupId,
					toGroupId: event.toGroupId,
					ref: event.ref,
					targetInstanceId: event.targetInstanceId,
					power: event.power
				}];
				step.send(event.toGroupId, {
					kind: "remotePower",
					fromGroupId: groupId,
					playerId: event.playerId,
					targetInstanceId: event.targetInstanceId,
					ref: event.ref,
					power: event.power,
					amount: event.amount,
					overkill: event.overkill,
					piercing: event.piercing
				});
			} else step.send(groupId, {
				kind: "remotePowerResolved",
				fromGroupId: event.toGroupId,
				ref: event.ref,
				targetInstanceId: event.targetInstanceId,
				power: event.power,
				retaliate: 0,
				refused
			});
			break;
		}
		case "remotePowerResolved": {
			const index = step.pending.findIndex((p) => p.fromGroupId === event.toGroupId && p.toGroupId === groupId && p.ref === event.ref && p.targetInstanceId === event.targetInstanceId && p.power === event.power);
			if (index < 0) break;
			step.pending = step.pending.filter((_, i) => i !== index);
			if (inPod(event.toGroupId)) step.send(event.toGroupId, {
				kind: "remotePowerResolved",
				fromGroupId: groupId,
				ref: event.ref,
				targetInstanceId: event.targetInstanceId,
				power: event.power,
				retaliate: event.retaliate,
				...event.refused === void 0 ? {} : { refused: event.refused },
				...event.lost ? { lost: true } : {}
			});
			break;
		}
		case "remotePowerSettled":
			if (inPod(event.toGroupId)) step.send(event.toGroupId, {
				kind: "remotePowerSettled",
				fromGroupId: groupId,
				ref: event.ref,
				playerId: event.playerId,
				cardId: event.cardId,
				power: event.power,
				defeated: event.defeated
			});
			break;
		case "overkillExcess": if (inPod(event.toGroupId) && step.outcome === "playing") step.send(event.toGroupId, {
			kind: "overkillExcess",
			fromGroupId: groupId,
			ref: event.ref,
			amount: event.amount
		});
	}
	return step.finish({
		kind: "outbound",
		groupId,
		...outbound
	});
}
/**
* A group that will take no more inbound events (dropped, or its game over) leaves the pending list. Powers sent to it
* will not be answered now: each is refused back to its own sender, so that group refunds it (not initiated). Powers it
* sent are discarded, as it cannot receive their answers. A power already answered is no longer pending, so it is
* never refunded twice; the group's events arrive in sequence order, so an answer it sent before ending is applied
* first.
*/
function settlePendingOf(step, groupId, refused) {
	for (const p of step.pending.filter((entry) => entry.toGroupId === groupId)) step.send(p.fromGroupId, {
		kind: "remotePowerResolved",
		fromGroupId: groupId,
		ref: p.ref,
		targetInstanceId: p.targetInstanceId,
		power: p.power,
		retaliate: 0,
		refused
	});
	step.pending = step.pending.filter((entry) => entry.toGroupId !== groupId && entry.fromGroupId !== groupId);
}
/**
* The organizer marks a group dropped (plan Q-C; pending the owner, default (b): the game goes on without it). A
* dropped group no longer holds up the stop rule; its threat on the shared scheme stays and the per group counts do
* not change (Q2).
*/
function markGroupDropped(state, groupId) {
	const group = coordinatorGroup(state, groupId);
	if (!group) return fail("unknown_group", `${groupId} is not a group of this game`);
	if (group.dropped) return {
		ok: true,
		state,
		delivered: [],
		duplicate: true
	};
	const step = new Step(state);
	step.update(groupId, (g) => ({
		...g,
		dropped: true
	}));
	settlePendingOf(step, groupId, "that group has dropped");
	settleLoss(step);
	return step.finish({
		kind: "dropped",
		groupId
	});
}
/**
* The coordinator rebuilt from its setup and log: the consistency check of plan §2 ("replay a pod by replaying the
* coordinator log, which regenerates the inbound events each group must have received").
*/
function replayCoordinator(setup, log) {
	let state = createPodCoordinator(setup);
	for (const entry of log) {
		const result = entry.kind === "dropped" ? markGroupDropped(state, entry.groupId) : receiveOutbound(state, entry.groupId, {
			seq: entry.seq,
			event: entry.event
		});
		if (!result.ok) throw new Error(`coordinator log entry ${state.log.length} refused: ${result.error.message}`);
		state = result.state;
	}
	return state;
}
// ../engine/src/villain/audit.ts
/**
* An independent check of the villain side's procedure over a recorded game.
*
* `auditVillainPhases` replays a `GameLog` and follows every villain phase
* through its events, keeping its own shadow of the few facts the procedure
* depends on (forms, engaged minions, side schemes in play, acceleration
* tokens, the first player). It does not reuse the engine's villain-phase code,
* so a regression there shows up as a violation instead of agreeing with
* itself. The per-phase records are also a readable trace of what the villain
* side did and which decisions it handed to players — the "why did the villain
* do that?" view for rules QA and the client's log.
*/
function shadowOf(state) {
	return {
		round: state.round,
		step: state.step,
		firstPlayerId: state.firstPlayerId,
		forms: new Map(state.players.map((p) => [p.playerId, p.identity.form])),
		engaged: new Map(state.players.map((p) => [p.playerId, new Set(p.playArea.filter((id) => isMinion(state, id)))])),
		sideSchemes: new Set(state.villainArea.filter((id) => state.cardPool[state.instances[id]?.cardId ?? ""]?.type === "side_scheme")),
		eliminated: new Set(state.players.filter((p) => p.eliminated).map((p) => p.playerId)),
		tokens: state.mainScheme.accelerationTokens,
		mainStage: state.mainScheme.stageIndex
	};
}
function observeShadow(shadow, state, event) {
	switch (event.type) {
		case "stepChanged":
			shadow.step = event.to;
			return;
		case "roundStarted":
			shadow.round = event.round;
			return;
		case "firstPlayerChanged":
			shadow.firstPlayerId = event.playerId;
			return;
		case "formChanged":
			shadow.forms.set(event.playerId, event.to);
			return;
		case "playerEliminated":
			shadow.eliminated.add(event.playerId);
			return;
		case "accelerationTokenAdded":
			if (event.schemeInstanceId === void 0) shadow.tokens = event.total;
			return;
		case "mainSchemeAdvanced":
			shadow.mainStage = event.stageIndex;
			return;
		case "cardPutIntoPlayFacedown":
			shadow.engaged.get(event.playerId)?.add(event.instanceId);
			return;
		case "cardMoved": {
			const type = state.cardPool[event.cardId]?.type;
			if (event.from.kind === "playArea") shadow.engaged.get(event.from.playerId)?.delete(event.instanceId);
			if (event.to.kind === "playArea" && (type === "minion" || type === "hero_identity")) shadow.engaged.get(event.to.playerId)?.add(event.instanceId);
			if (event.from.kind === "villainArea") shadow.sideSchemes.delete(event.instanceId);
			if (event.to.kind === "villainArea" && type === "side_scheme") shadow.sideSchemes.add(event.instanceId);
			return;
		}
		default: return;
	}
}
/**
* The scheme icons the shadow's stage and side schemes show; a blanked one shows none (`rules.ts` `iconsBlankedOn`),
* nor one that loses the icon (`losesIcon`).
*/
var schemeIcons = (state, deps, shadow, icon) => {
	const main = state.cardPool[state.mainScheme.cardId];
	let total = main?.type === "main_scheme" && !iconsBlankedOn(state, deps, state.mainScheme.instanceId) && !losesIcon(state, deps, state.mainScheme.instanceId, icon) ? main.stages[shadow.mainStage]?.icons.filter((i) => i === icon).length ?? 0 : 0;
	for (const id of shadow.sideSchemes) {
		const card = state.cardPool[state.instances[id]?.cardId ?? ""];
		if (card?.type === "side_scheme" && !iconsBlankedOn(state, deps, id) && !losesIcon(state, deps, id, icon)) total += card.icons.filter((i) => i === icon).length;
	}
	return total;
};
function nextClockwise(seats, from, eliminated) {
	const start = seats.indexOf(from);
	for (let i = 1; i <= seats.length; i++) {
		const candidate = seats[(start + i) % seats.length];
		if (!eliminated.has(candidate)) return candidate;
	}
	return null;
}
/** Any of the scenario's villains (the active one activates; any villain may be given a boost card by an effect). */
var isAVillain = (state, id) => state.villains.some((villain) => villain.instanceId === id);
/**
* A minion with Villainous, printed or gained, less a blanked printed one: the engine's own keyword read (RRG 1.8
* "Villainous", p. 47; "Gains", p. 21). Asked of the state at the start and the end of the command that dealt the card,
* so a grant that arrives or leaves within that command (Solus entering play, `spiderham` 30037) still counts.
*/
var isVillainous = (states, deps, id) => states.some((state) => isMinion(state, id) && hasKeyword(state, id, "villainous", deps));
var VILLAIN_STEPS = [
	"placeThreat",
	"enemyActivations",
	"dealEncounterCards",
	"revealEncounterCards",
	"passFirstPlayer",
	"endOfRound"
];
var PhaseTracker = class {
	state;
	seats;
	violations;
	deps;
	round;
	firstPlayerId;
	order;
	engagedAtStart;
	steps = [];
	accelerationThreat = null;
	activations = [];
	boostCards = [];
	dealt = [];
	/** The player of each step-three deal that was replaced (`TriggerEvent encounterCardBeingDealt`, cancelled). */
	replacedDeals = [];
	/** Cards passed to another player since they were dealt (`encounterCardPassed`). */
	passed = /* @__PURE__ */ new Set();
	revealed = [];
	decisions = [];
	nextFirstPlayerId = null;
	/** Index into `order` of the next villain activation. */
	activationCursor = 0;
	activatingFor = null;
	minionsActivated = /* @__PURE__ */ new Map();
	villainAttacksAndSchemes = 0;
	villainBoosts = 0;
	unflippedBoosts = /* @__PURE__ */ new Set();
	/** Enemies whose activation a boost card's "Boost" ability just cancelled (`activationCancelled`), until its line. */
	cancelledByBoost = /* @__PURE__ */ new Set();
	dealAtStep = null;
	/** Between `villainStepStarting`'s initiation and its end: step three has not begun to deal. */
	beforeStepDeal = false;
	lastRevealIndex = 0;
	/** The states at the start and end of the command whose events are being observed (`commandApplied`). */
	commandStates;
	constructor(state, seats, shadow, violations, deps) {
		this.state = state;
		this.seats = seats;
		this.violations = violations;
		this.deps = deps;
		this.round = shadow.round;
		this.firstPlayerId = shadow.firstPlayerId;
		this.order = this.playerOrder(shadow);
		this.engagedAtStart = new Map([...shadow.engaged].map(([p, ids]) => [p, new Set(ids)]));
		this.commandStates = [state];
	}
	/** Called before a command's events are observed, with the states either side of it. */
	commandApplied(before, after) {
		this.commandStates = [before, after];
	}
	playerOrder(shadow) {
		const start = Math.max(0, this.seats.indexOf(shadow.firstPlayerId));
		const ordered = [];
		for (let i = 0; i < this.seats.length; i++) {
			const id = this.seats[(start + i) % this.seats.length];
			if (!shadow.eliminated.has(id)) ordered.push(id);
		}
		return ordered;
	}
	violate(rule, message) {
		this.violations.push({
			round: this.round,
			rule,
			message
		});
	}
	get step() {
		return this.steps[this.steps.length - 1];
	}
	/** Called with the shadow as it was just before `event`. */
	observe(event, shadow) {
		switch (event.type) {
			case "stepChanged": {
				if (event.to.kind !== this.step) this.steps.push(event.to.kind);
				const finished = event.to.phase !== "gameOver";
				if (finished && event.from.kind === "enemyActivations" && event.to.kind !== "enemyActivations") this.checkActivations(shadow);
				if (event.to.kind === "dealEncounterCards") this.expectDeal(shadow);
				if (finished && event.from.kind === "dealEncounterCards" && event.to.kind !== "dealEncounterCards") this.checkDealt();
				if (finished && event.from.kind === "revealEncounterCards" && event.to.kind !== "revealEncounterCards") this.checkRevealed(shadow);
				return;
			}
			case "triggerEvent": {
				const trigger = event.event;
				const villainActs = (trigger.kind === "enemyAttack" || trigger.kind === "enemyScheme") && isAVillain(this.state, trigger.enemyInstanceId) && !(trigger.kind === "enemyAttack" && trigger.additionalResolution) && trigger.noBoost !== true;
				const byBoost = event.phase === "cancelled" && (trigger.kind === "enemyAttack" || trigger.kind === "enemyScheme") && this.cancelledByBoost.delete(trigger.enemyInstanceId);
				if (event.phase === "cancelled" && villainActs && !byBoost) this.villainAttacksAndSchemes--;
				if (trigger.kind === "villainStepStarting") {
					this.beforeStepDeal = event.phase === "initiated";
					if (!this.beforeStepDeal) this.expectDeal(shadow);
				}
				if (trigger.kind === "encounterCardBeingDealt" && event.phase === "cancelled" && (trigger.source === "villainPhase" || trigger.source === "hazard")) this.replacedDeals.push(trigger.playerId);
				if (event.phase !== "initiated") return;
				if (trigger.kind === "placeThreat" && this.step === "placeThreat" && this.accelerationThreat === null && trigger.sourceInstanceId === null && trigger.schemeInstanceId === this.state.mainScheme.instanceId) {
					const atStage = {
						...this.state,
						mainScheme: {
							...this.state.mainScheme,
							stageIndex: shadow.mainStage
						}
					};
					const expected = mainSchemeValue(atStage, "acceleration", this.deps) + shadow.tokens + ((gliderMainSchemeId(this.state, this.deps) ?? this.state.mainScheme.instanceId) === this.state.mainScheme.instanceId ? offSchemeAccelerationTokens(this.state) : 0) + schemeIcons(this.state, this.deps, shadow, "acceleration") + nonSchemeIcons(this.state, this.deps, "acceleration") + grantedIcons(this.state, this.deps, "acceleration");
					this.accelerationThreat = {
						placed: trigger.amount,
						expected
					};
					if (trigger.amount !== expected) this.violate("step1.acceleration", `step one placed ${trigger.amount} threat; acceleration calls for ${expected}`);
				}
				if (villainActs) this.villainAttacksAndSchemes++;
				return;
			}
			case "enemyActivated": return this.onActivation(event, shadow);
			case "boostCardDealt":
				this.boostCards.push({
					enemyInstanceId: event.enemyInstanceId,
					instanceId: event.instanceId,
					boostIcons: null
				});
				if (event.outsideActivation) return;
				this.unflippedBoosts.add(event.instanceId);
				if (isAVillain(this.state, event.enemyInstanceId)) this.villainBoosts++;
				else if (!isVillainous(this.commandStates, this.deps, event.enemyInstanceId)) this.violate("boost.recipient", `${event.enemyInstanceId} got a boost card but is neither the villain nor villainous`);
				return;
			case "boostWithheld":
				if (isAVillain(this.state, event.enemyInstanceId)) this.villainAttacksAndSchemes--;
				return;
			case "boostCardMoved": {
				const record = this.boostCards.find((b) => b.instanceId === event.instanceId && b.boostIcons === null);
				if (record) record.enemyInstanceId = event.toInstanceId;
				return;
			}
			case "activationCancelled":
				this.cancelledByBoost.add(event.enemyInstanceId);
				for (const id of event.discardedBoostCards) {
					if (!this.unflippedBoosts.delete(id)) continue;
					const record = this.boostCards.find((b) => b.instanceId === id && b.boostIcons === null);
					if (record) record.boostIcons = 0;
				}
				return;
			case "boostCancelled": {
				if (event.scope !== "discarded" || !this.unflippedBoosts.delete(event.instanceId)) return;
				const record = this.boostCards.find((b) => b.instanceId === event.instanceId && b.boostIcons === null);
				if (record) record.boostIcons = 0;
				return;
			}
			case "boostCardFlipped": {
				this.unflippedBoosts.delete(event.instanceId);
				const record = this.boostCards.find((b) => b.instanceId === event.instanceId && b.boostIcons === null);
				if (record) record.boostIcons = event.boostIcons;
				return;
			}
			case "cardMoved":
				if (this.step === "dealEncounterCards" && !this.beforeStepDeal && event.to.kind === "dealtEncounter") this.dealt.push({
					playerId: event.to.playerId,
					instanceId: event.instanceId
				});
				return;
			case "encounterCardPassed":
				this.passed.add(event.instanceId);
				return;
			case "encounterCardRevealed": {
				this.revealed.push({
					playerId: event.playerId,
					instanceId: event.instanceId
				});
				if (this.step !== "revealEncounterCards") return;
				if (this.passed.has(event.instanceId)) return;
				if (!this.dealt.some((d) => d.instanceId === event.instanceId && d.playerId === event.playerId)) return;
				const index = this.order.indexOf(event.playerId);
				if (index < this.lastRevealIndex) this.violate("step4.order", `${event.playerId} revealed after a later player in player order had started revealing`);
				this.lastRevealIndex = Math.max(this.lastRevealIndex, index);
				return;
			}
			case "firstPlayerChanged": {
				if (this.step !== "passFirstPlayer") return;
				this.nextFirstPlayerId = event.playerId;
				const expected = nextClockwise(this.seats, shadow.firstPlayerId, shadow.eliminated);
				if (event.playerId !== expected) this.violate("step5.firstPlayer", `the first player token went to ${event.playerId}; ${expected ?? "nobody"} is next clockwise from ${shadow.firstPlayerId}`);
				return;
			}
			case "choiceRequested": {
				const { choice } = event;
				this.decisions.push({
					choiceId: choice.choiceId,
					playerId: choice.playerId,
					prompt: choice.prompt.kind,
					authority: choice.authority
				});
				if (choice.authority !== "player" && choice.playerId !== shadow.firstPlayerId) this.violate("authority.firstPlayer", `${choice.prompt.kind} (${choice.authority}) went to ${choice.playerId}, not the first player ${shadow.firstPlayerId}`);
				if (choice.prompt.kind === "chooseMinionToActivate" && choice.playerId !== this.activatingFor) this.violate("step2.minionOrder", `minion order asked of ${choice.playerId} during ${this.activatingFor ?? "no"} player's activations`);
				return;
			}
			default: return;
		}
	}
	onActivation(event, shadow) {
		this.activations.push({
			enemyInstanceId: event.enemyInstanceId,
			playerId: event.playerId,
			activation: event.activation
		});
		if (this.step !== "enemyActivations") {
			this.violate("step2.timing", `${event.enemyInstanceId} activated outside step two`);
			return;
		}
		const expected = shadow.forms.get(event.playerId) === "hero" ? "attack" : "scheme";
		if (event.activation !== expected) this.violate("step2.form", `${event.enemyInstanceId} ${event.activation}ed against ${event.playerId}, who is in ${shadow.forms.get(event.playerId)} form`);
		if (isAVillain(this.state, event.enemyInstanceId)) {
			while (this.activationCursor < this.order.length && shadow.eliminated.has(this.order[this.activationCursor])) this.activationCursor++;
			const due = this.order[this.activationCursor];
			if (event.playerId !== due) this.violate("step2.villainOrder", `the villain activated against ${event.playerId}; ${due ?? "nobody"} was next`);
			this.activationCursor++;
			this.activatingFor = event.playerId;
			this.minionsActivated.set(event.playerId, /* @__PURE__ */ new Set());
			return;
		}
		if (event.playerId !== this.activatingFor) this.violate("step2.minionTiming", `${event.enemyInstanceId} activated against ${event.playerId} during ${this.activatingFor ?? "no"} player's activations`);
		if (!shadow.engaged.get(event.playerId)?.has(event.enemyInstanceId)) this.violate("step2.engagement", `${event.enemyInstanceId} activated against ${event.playerId} but isn't engaged with them`);
		const done = this.minionsActivated.get(event.playerId) ?? /* @__PURE__ */ new Set();
		if (done.has(event.enemyInstanceId)) this.violate("step2.once", `${event.enemyInstanceId} activated twice against ${event.playerId}`);
		done.add(event.enemyInstanceId);
		this.minionsActivated.set(event.playerId, done);
	}
	checkActivations(shadow) {
		for (const pending of this.order.slice(this.activationCursor)) if (!shadow.eliminated.has(pending)) this.violate("step2.villainOnce", `the villain never activated against ${pending}`);
		for (const [playerId, activated] of this.minionsActivated) {
			if (shadow.eliminated.has(playerId)) continue;
			for (const minion of this.engagedAtStart.get(playerId) ?? []) if (shadow.engaged.get(playerId)?.has(minion) && !activated.has(minion)) this.violate("step2.minions", `${minion}, engaged with ${playerId}, never activated`);
		}
	}
	/** What step three is to deal, from the shadow as it is now: 1 + the heroic level each, then one per hazard icon. */
	expectDeal(shadow) {
		this.dealAtStep = {
			players: this.order.filter((p) => !shadow.eliminated.has(p)),
			hazards: schemeIcons(this.state, this.deps, shadow, "hazard") + nonSchemeIcons(this.state, this.deps, "hazard") + grantedIcons(this.state, this.deps, "hazard")
		};
	}
	checkDealt() {
		if (!this.dealAtStep) return;
		const { players, hazards } = this.dealAtStep;
		const expected = new Map(players.map((p) => [p, 1 + (this.state.scenarioRules.heroicLevel ?? 0)]));
		for (let i = 0; i < hazards && players.length > 0; i++) {
			const p = players[i % players.length];
			expected.set(p, (expected.get(p) ?? 0) + 1);
		}
		for (const [playerId, count] of expected) {
			const got = this.dealt.filter((d) => d.playerId === playerId).length;
			if (got + this.replacedDeals.filter((p) => p === playerId).length !== count) this.violate("step3.deal", `${playerId} was dealt ${got} encounter card(s); expected ${count} (${hazards} hazard icon(s))`);
		}
	}
	checkRevealed(shadow) {
		for (const card of this.dealt) {
			if (shadow.eliminated.has(card.playerId) || this.passed.has(card.instanceId)) continue;
			if (!this.revealed.some((r) => r.instanceId === card.instanceId && r.playerId === card.playerId)) this.violate("step4.reveal", `${card.instanceId}, dealt to ${card.playerId}, was never revealed by them`);
		}
	}
	close(completed, shadow, finalState) {
		if (completed) {
			let cursor = 0;
			for (const step of this.steps) if (step === VILLAIN_STEPS[cursor]) cursor++;
			if (cursor < VILLAIN_STEPS.length) this.violate("steps", `villain phase steps ran as ${this.steps.join(" → ")}`);
			if (this.accelerationThreat === null) this.violate("step1.acceleration", "no step-one threat was placed");
			if (Object.values(finalState.encounterDecks).some((piles) => piles.deck.length + piles.discard.length > 0) && this.villainBoosts < this.villainAttacksAndSchemes) this.violate("boost.villain", `the villain attacked or schemed ${this.villainAttacksAndSchemes} time(s) but got ${this.villainBoosts} boost card(s)`);
			for (const id of this.unflippedBoosts) this.violate("boost.flipped", `boost card ${id} was dealt but never flipped`);
			if (this.nextFirstPlayerId === null) this.violate("step5.firstPlayer", "the first player token was never passed");
		}
		return {
			round: this.round,
			firstPlayerId: this.firstPlayerId,
			playerOrder: this.order,
			accelerationThreat: this.accelerationThreat,
			activations: this.activations,
			boostCards: this.boostCards,
			dealt: this.dealt,
			revealed: this.revealed,
			nextFirstPlayerId: this.nextFirstPlayerId,
			decisions: this.decisions,
			completed
		};
	}
};
/**
* Replays `log` and audits every villain phase in it. A command the engine
* rejects is reported as a `replay` violation and ends the audit there.
*/
function auditVillainPhases(log, deps = DEFAULT_DEPS) {
	const phases = [];
	const violations = [];
	const seats = [...log.initialState.players].sort((a, b) => a.seatIndex - b.seatIndex).map((p) => p.playerId);
	let state = log.initialState;
	let open = null;
	let shadow = shadowOf(state);
	for (const [index, command] of log.commands.entries()) {
		const result = applyCommand(state, command, deps);
		if (!result.ok) {
			violations.push({
				round: state.round,
				rule: "replay",
				message: `command ${index} (${command.type}) was rejected: ${result.error.message}`
			});
			break;
		}
		shadow = shadowOf(state);
		for (const event of result.events) {
			if (event.type === "stepChanged" && event.to.kind === "placeThreat" && !event.to.placed) open = new PhaseTracker(state, seats, shadow, violations, deps);
			open?.commandApplied(state, result.state);
			open?.observe(event, shadow);
			observeShadow(shadow, state, event);
			if (open && (event.type === "roundStarted" || event.type === "gameEnded")) {
				phases.push(open.close(event.type === "roundStarted", shadow, result.state));
				open = null;
			}
		}
		state = result.state;
	}
	if (open) phases.push(open.close(false, shadow, state));
	return {
		phases,
		violations
	};
}
// ../engine/src/campaign/result.ts
var contextFor = (state, playerId, deps) => ({
	selfInstanceId: null,
	controllerId: playerId,
	event: null,
	bindings: {},
	deps,
	scopedPlayerId: playerId
});
var matching = (state, ids, query, context) => ids.filter((id) => getInstance(state, id) && matchesQuery(state, id, query, context));
/** Every card that entered play at any point, in the order it did (RRG "Enter Play"); duplicates are kept. */
var enteredPlay = (events) => events.flatMap((event) => event.type === "triggerEvent" && event.phase === "resolved" && event.event.kind === "cardEntersPlay" ? [event.event.instanceId] : []);
/**
* Each card moved into a player's hand from anywhere but their deck, with the player whose hand it went into: the
* first such move of a card is the one that counts, whoever holds the card later.
*/
var takenIntoHand = (events) => {
	const taken = /* @__PURE__ */ new Map();
	for (const event of events) if (event.type === "cardMoved" && event.to.kind === "hand" && event.from.kind !== "deck" && !taken.has(event.instanceId)) taken.set(event.instanceId, event.to.playerId);
	return taken;
};
/** MC60 p. 13: "each unique ally and support that was removed from the game". Read off the zone transitions. */
var removedFromGame = (events) => events.flatMap((event) => event.type === "cardMoved" && event.to.kind === "removedFromGame" ? [event.instanceId] : []);
/** Every scheme and character defeated, with the card it was at the moment of defeat (`cardsDefeated`). */
var defeated = (events) => events.flatMap((event) => event.type === "schemeDefeated" || event.type === "characterDefeated" ? [{
	instanceId: event.instanceId,
	cardId: event.cardId
}] : []);
var countOf = (value) => {
	switch (value.kind) {
		case "cards": return value.instanceIds.length;
		case "number": return value.value;
		case "boolean": return value.value ? 1 : 0;
		case "string": return Number.isFinite(Number(value.value)) ? Number(value.value) : 0;
		case "cardState": return value.entries.length;
	}
};
/** One query against the finished game. Exhaustive: a member no built box uses must still have an answer. */
function evaluateQuery(state, events, query, playerId, deps) {
	const context = contextFor(state, playerId, deps);
	switch (query.kind) {
		case "cardsThatEnteredPlay": {
			if (!query.orTakenIntoHand) {
				const entered = enteredPlay(events);
				return {
					kind: "cards",
					instanceIds: matching(state, query.distinct ? [...new Set(entered)] : entered, query.query, context)
				};
			}
			const taken = takenIntoHand(events);
			const { controller: _controller, ...rescued } = query.query;
			const entered = events.flatMap((event) => {
				if (event.type === "triggerEvent" && event.phase === "resolved" && event.event.kind === "cardEntersPlay") return taken.has(event.event.instanceId) ? [] : [event.event.instanceId];
				if (event.type === "cardMoved" && event.to.kind === "hand" && taken.get(event.instanceId) === event.to.playerId) return playerId === null || event.to.playerId === playerId ? [event.instanceId] : [];
				return [];
			});
			return {
				kind: "cards",
				instanceIds: (query.distinct ? [...new Set(entered)] : entered).filter((id) => getInstance(state, id) && matchesQuery(state, id, taken.has(id) ? rescued : query.query, context))
			};
		}
		case "cardsRemovedFromGame": return {
			kind: "cards",
			instanceIds: matching(state, removedFromGame(events), query.query, context)
		};
		case "cardsDefeated": return {
			kind: "cards",
			instanceIds: defeated(events).filter((entry) => getCard(state, entry.cardId)?.name === query.name).map((entry) => entry.instanceId)
		};
		case "cardsInPlay": return {
			kind: "cards",
			instanceIds: matching(state, cardsInPlay(state), query.query, context)
		};
		case "cardsInEncounterDeckAndDiscard": {
			const piles = state.encounterDeckOrder.flatMap((deckId) => {
				const deck = encounterDeckOf(state, deckId);
				return [...deck.deck, ...deck.discard];
			});
			const scenario = (query.scenarioDecks ?? []).flatMap((name) => {
				const deck = state.scenarioDecks[name];
				return deck ? [...deck.deck, ...deck.discard] : [];
			});
			return {
				kind: "cards",
				instanceIds: matching(state, [.../* @__PURE__ */ new Set([
					...piles,
					...query.inPlay ? cardsInPlay(state) : [],
					...scenario
				])], query.query, context)
			};
		}
		case "cardsTuckedUnder": return {
			kind: "cards",
			instanceIds: matching(state, matching(state, cardsInPlay(state), query.under, context).flatMap((id) => getInstance(state, id)?.tucked ?? []), query.query, context)
		};
		case "cardsInVictoryDisplay": return {
			kind: "cards",
			instanceIds: matching(state, state.victoryDisplay, query.query, context)
		};
		case "cardsInScenarioArea": return {
			kind: "cards",
			instanceIds: matching(state, state.scenarioAreas?.[query.name] ?? [], query.query, context)
		};
		case "countersOn": {
			const counter = query.counter;
			return {
				kind: "number",
				value: matching(state, cardsInPlay(state), query.query, context).reduce((sum, id) => sum + (getInstance(state, id)?.counters[counter] ?? 0), 0)
			};
		}
		case "cardStateOf": return {
			kind: "cardState",
			withFace: query.withFace === true,
			entries: matching(state, cardsInPlay(state), query.query, context).map((instanceId) => ({
				instanceId,
				counters: Object.fromEntries(query.counters.map((counter) => [counter, getInstance(state, instanceId)?.counters[counter] ?? 0]))
			}))
		};
		case "threatOn": return {
			kind: "number",
			value: matching(state, cardsInPlay(state), query.query, context).reduce((sum, id) => sum + (getInstance(state, id)?.threat ?? 0), 0)
		};
		case "damageOn": return {
			kind: "number",
			value: matching(state, cardsInPlay(state), query.query, context).reduce((sum, id) => sum + (getInstance(state, id)?.damage ?? 0), 0)
		};
		case "accelerationTokensInPlay": return {
			kind: "number",
			value: mainSchemeStates(state).reduce((sum, scheme) => sum + scheme.accelerationTokens, 0) + offSchemeAccelerationTokens(state)
		};
		case "defeatedIdentities": return {
			kind: "number",
			value: state.players.filter((player) => player.eliminated).length
		};
		case "cardsInPlayerDecks": return {
			kind: "cards",
			instanceIds: state.players.flatMap((player) => player.eliminated ? [] : matching(state, player.deck, query.query, context))
		};
		case "playersInScenario": return {
			kind: "number",
			value: state.startingPlayerCount
		};
		case "keywordValueSum": return {
			kind: "number",
			value: matching(state, state.victoryDisplay, query.query, context).reduce((sum, id) => {
				const card = cardOf(state, id);
				const keyword = card && "keywords" in card ? card.keywords.find((entry) => entry.name === query.keyword) : void 0;
				return sum + (keyword && "value" in keyword ? keyword.value : 0);
			}, 0)
		};
		case "remainingHitPointsCappedAtBase": {
			if (playerId === null) return {
				kind: "number",
				value: 0
			};
			const identity = state.players.find((player) => player.playerId === playerId)?.identity.instanceId;
			if (identity === void 0) return {
				kind: "number",
				value: 0
			};
			const remaining = remainingHitPoints(state, identity, deps) ?? 0;
			const base = maxHitPoints(state, identity, deps) ?? remaining;
			return {
				kind: "number",
				value: Math.max(0, Math.min(remaining, base))
			};
		}
		case "isEngagedWithEnemy": return {
			kind: "boolean",
			value: playerId !== null && minionsEngagedWith(state, playerId).length > 0
		};
		case "mainSchemeStageNumber": return {
			kind: "number",
			value: mainSchemeStage(state).stageNumber
		};
		case "const": return typeof query.value === "number" ? {
			kind: "number",
			value: query.value
		} : typeof query.value === "boolean" ? {
			kind: "boolean",
			value: query.value
		} : {
			kind: "string",
			value: query.value
		};
		case "count": return {
			kind: "number",
			value: countOf(evaluateQuery(state, events, query.of, playerId, deps))
		};
		case "atLeast": return {
			kind: "boolean",
			value: countOf(evaluateQuery(state, events, query.of, playerId, deps)) >= query.amount
		};
		case "atMost": return {
			kind: "boolean",
			value: countOf(evaluateQuery(state, events, query.of, playerId, deps)) <= query.amount
		};
		case "equals": return {
			kind: "boolean",
			value: countOf(evaluateQuery(state, events, query.of, playerId, deps)) === query.amount
		};
		case "capAt": return {
			kind: "number",
			value: Math.min(countOf(evaluateQuery(state, events, query.of, playerId, deps)), query.amount)
		};
	}
}
var cardIdsOf = (state, value) => {
	return (value.kind === "cards" ? value.instanceIds : value.kind === "cardState" ? value.entries.map((entry) => entry.instanceId) : []).flatMap((id) => {
		const instance = getInstance(state, id);
		return instance ? [instance.cardId] : [];
	});
};
var stringOf = (state, value) => {
	switch (value.kind) {
		case "cards":
		case "cardState": return cardIdsOf(state, value)[0] ?? "";
		case "number": return String(value.value);
		case "boolean": return String(value.value);
		case "string": return value.value;
	}
};
/**
* A `cardStateOf` answer as a `cardState` field holds it (MC50 pp. 9 to 15; docs/phase7-wave9.md §3.74).
*
* Each card is keyed by the id the field lists for it: its own card id while it is on that face, and the id of its
* other face (`BaseCard.otherFaceId`) once it has flipped to a face that is a card record of its own. The face is
* named only when the query asked for it and the card is not on the listed face: the showing card's id for a card of
* two records, the printed name of the flip side for a card of one (`campaignFaceOf`).
*
* A card the field does not list is refused, and so are two cards in play that would be written under one key: the
* field holds one state for each listed card, and a silent overwrite would lose one of them.
*/
function cardStateValueOf(state, declared, cardIds, value) {
	const cards = {};
	for (const entry of value.entries) {
		const instance = getInstance(state, entry.instanceId);
		if (!instance) continue;
		const other = getCard(state, instance.cardId)?.otherFaceId;
		const key = cardIds.includes(instance.cardId) ? instance.cardId : other !== void 0 && cardIds.includes(other) ? other : void 0;
		if (key === void 0) throw new EngineInvariantError(`campaign log field "${declared.id}" records the state of ${cardIds.join(", ")}, and a record instruction named ${instance.cardId}, which is not one of them`);
		if (Object.hasOwn(cards, key)) throw new EngineInvariantError(`campaign log field "${declared.id}" holds one state for ${key}, and a record instruction found two such cards in play`);
		const face = key !== instance.cardId ? instance.cardId : campaignFaceOf(state, entry.instanceId)?.face;
		cards[key] = {
			counters: entry.counters,
			...value.withFace && face !== void 0 ? { face } : {}
		};
	}
	return {
		kind: "cardState",
		cards
	};
}
/** The `LogValue` a query becomes in a field of the declared kind. Exhaustive, so no field kind is forgotten. */
function logValueOf(state, declared, mode, value) {
	if (mode === "strike") return {
		kind: "strikeList",
		struck: [stringOf(state, value)]
	};
	switch (declared.type.kind) {
		case "number": return {
			kind: "number",
			value: countOf(value)
		};
		case "flag": return {
			kind: "flag",
			value: value.kind === "boolean" ? value.value : countOf(value) > 0
		};
		case "cardList": return {
			kind: "cardList",
			cardIds: cardIdsOf(state, value)
		};
		case "cardRef": {
			const [first] = cardIdsOf(state, value);
			return {
				kind: "cardRef",
				cardId: first ?? stringOf(state, value)
			};
		}
		case "choice": return {
			kind: "choice",
			option: stringOf(state, value)
		};
		case "strikeList": return {
			kind: "strikeList",
			struck: [stringOf(state, value)]
		};
		case "instructionList": return {
			kind: "instructionList",
			ids: [stringOf(state, value)]
		};
		case "text": return {
			kind: "text",
			value: stringOf(state, value)
		};
		case "cardState":
			if (value.kind !== "cardState" || mode !== "set") throw new EngineInvariantError(`campaign log field "${declared.id}" is a cardState field, which a record instruction writes with mode "set" and a cardStateOf query only`);
			return cardStateValueOf(state, declared, declared.type.cardIds, value);
	}
}
/**
* The seats a `LogWriteSpec` writes, as `(seatNumber, playerId)` pairs.
*
* A shared field is one write with no seat. Both `"each"` and `"self"` write every seat: a record instruction
* reads a *finished game*, where there is no "self" to scope to — "each player records their remaining hit
* points" and "record your remaining hit points" are the same sentence once the game is over.
*
* A seat sitting out the Victory steps (§4.6b, `sittingOutOf`) gets no per-seat write at all.
*/
function seatsFor(state, spec, sittingOut) {
	if (spec.seat === void 0) return [[null, null]];
	return (state.campaign?.seats ?? []).flatMap((seat, index) => sittingOut.includes(seat.seatNumber) ? [] : [[seat.seatNumber, state.players[index]?.playerId ?? null]]);
}
/**
* The seats that do not participate in this scenario's Victory steps (§4.6b; MC16 p. 5 "Elimination and Victory",
* printed in every box's expert rules): eliminated during a game the team won, when the definition declares the
* policy for these modes. `state.players[i]` is `state.campaign.seats[i]`, the same pairing `seatsFor` uses.
*/
function sittingOutOf(definition, log, state) {
	const policy = definition.elimination;
	if (!policy || state.outcome?.result !== "win") return [];
	if (!log.attempt || !matchesModes(log.attempt.modes, policy.whenModes)) return [];
	return (state.campaign?.seats ?? []).flatMap((seat, index) => state.players[index]?.eliminated ? [seat.seatNumber] : []);
}
/**
* MC16 p. 5: the eliminated seat "can rejoin their teammates for the next scenario, healing their identity to its
* printed hit point value" — its printed hit points, not whatever its identity was showing when it was eliminated,
* written under the policy's own instruction id so the runner traces it as one step.
*/
function rejoinRecords(definition, state, sittingOut) {
	const policy = definition.elimination;
	const rejoin = policy?.rejoinAtPrintedHitPoints;
	if (!policy || !rejoin) return [];
	const declared = fieldDefOf(definition, rejoin.field);
	if (declared.scope !== "perSeat" || declared.type.kind !== "number") throw new EngineInvariantError(`campaign ${definition.campaignId}'s elimination policy writes "${rejoin.field}", which is not a per-seat number field`);
	return (state.campaign?.seats ?? []).flatMap((seat, index) => {
		if (!sittingOut.includes(seat.seatNumber)) return [];
		const identity = state.players[index]?.identity;
		const card = identity ? getCard(state, identity.cardId) : void 0;
		if (!card || card.type !== "hero_identity") throw new EngineInvariantError(`seat ${seat.seatNumber} has no identity card to read printed hit points from`);
		return [{
			instructionId: policy.id,
			write: {
				field: rejoin.field,
				seatNumber: seat.seatNumber,
				mode: "set",
				value: {
					kind: "number",
					value: card.hp
				}
			}
		}];
	});
}
var recordInstructions = (definition, node, won) => won ? [...definition.everyNodeVictory ?? [], ...node.victory] : [...node.defeat ?? [], ...definition.loss.everyNodeDefeat ?? []];
/**
* What the finished game hands the campaign.
*
* Takes the whole `CampaignLog` rather than the node the design sketched, because the attempt in the log is what
* says which node was played and under which modes, and because `expiringGrants` is a fact about the log's grants
* (`permanence: "thisGame"`, MC32 p. 5) that no game state can tell you.
*
* Every `record` instruction of the matching branch is computed, whatever its `when` predicate says: the predicate
* reads the *log*, which is `applyCampaignResult`'s job, so gating here would compute the answer twice against two
* different states. Unused records are simply never folded in.
*/
function campaignResultOf(definition, log, state, events, deps = DEFAULT_DEPS) {
	const attempt = log.attempt;
	if (!attempt) throw new EngineInvariantError(`campaign ${log.id} has no game in progress to take a result from`);
	const node = definition.graph.nodes.find((candidate) => candidate.id === attempt.nodeId);
	if (!node) throw new EngineInvariantError(`campaign ${log.campaignId} has no node "${attempt.nodeId}"`);
	if (!state.outcome) throw new EngineInvariantError(`the game for campaign node "${attempt.nodeId}" has not ended`);
	const outcome = state.outcome.result === "win" ? "won" : "lost";
	const sittingOut = sittingOutOf(definition, log, state);
	const records = [];
	for (const instruction of recordInstructions(definition, node, outcome === "won")) {
		if (instruction.step.kind !== "record") continue;
		if (!matchesModes(attempt.modes, instruction.whenModes)) continue;
		for (const spec of instruction.step.writes) {
			const declared = fieldDefOf(definition, spec.field);
			for (const [seatNumber, playerId] of seatsFor(state, spec, sittingOut)) {
				const value = evaluateQuery(state, events, spec.value, playerId, deps);
				records.push({
					instructionId: instruction.id,
					write: {
						field: spec.field,
						seatNumber,
						mode: spec.mode,
						value: logValueOf(state, declared, spec.mode, value),
						...spec.distinct ? { distinct: true } : {}
					}
				});
			}
		}
	}
	records.push(...rejoinRecords(definition, state, sittingOut));
	return {
		nodeId: attempt.nodeId,
		outcome,
		records,
		removedFromCampaign: state.campaignWrites?.removedFromCampaign ?? [],
		logWrites: state.campaignWrites?.logWrites ?? [],
		expiringGrants: log.seats.flatMap((seat) => seat.grants.flatMap((grant) => grant.permanence === "thisGame" ? [grant.cardId] : [])),
		...sittingOut.length > 0 ? { sittingOut } : {}
	};
}
// ../engine/src/campaign/runner.ts
/** The reserved instruction id of the runner's own "which scenario next?" prompt (MC60 p. 9 step 4). */
var CAMPAIGN_NEXT_NODE_INSTRUCTION = "campaign.nextNode";
/** `CampaignLogSetup.hiddenFields`, checked: each names a declared hidden field, holds its kind and is not sealed. */
function seededHiddenFields(definition, seeds = {}) {
	for (const [field, value] of Object.entries(seeds)) {
		const declared = fieldDefOf(definition, field);
		if (!declared.hidden) throw new EngineInvariantError(`campaign log field "${field}" is not a hidden field`);
		if (value.kind !== declared.type.kind) throw new EngineInvariantError(`campaign log field "${field}" holds a ${declared.type.kind}, and was seeded with a ${value.kind}`);
		if (value.sealed === true) throw new EngineInvariantError(`campaign log field "${field}" cannot be seeded with a sealed value`);
	}
	return { ...seeds };
}
/** A fresh log at the start of a campaign, positioned on the first node a `linear` graph plays. */
function createCampaignLog(definition, setup) {
	const first = definition.graph.kind === "linear" ? definition.graph.nodes[0]?.id ?? null : null;
	return {
		schema: 1,
		id: setup.id,
		campaignId: definition.campaignId,
		definitionVersion: definition.version,
		poolVersion: setup.poolVersion,
		modes: setup.modes,
		seats: setup.seats.map((seat) => ({
			seatNumber: seat.seatNumber,
			identityCardId: seat.identityCardId,
			deck: seat.deck,
			grants: [],
			fields: {}
		})),
		shared: {},
		hidden: seededHiddenFields(definition, setup.hiddenFields),
		removedFromCampaign: [],
		position: {
			nextNodeId: first,
			resolved: {},
			progress: {}
		},
		seed: setup.seed,
		rng: createRng(setup.seed),
		history: [],
		status: "active"
	};
}
function newRun(definition, deps, modes, answers, phase, working, nodeId, history, records = /* @__PURE__ */ new Map(), sittingOut = []) {
	return {
		definition,
		deps,
		modes,
		answers: campaignAnswerMap(answers),
		phase,
		records,
		sittingOut,
		history,
		working,
		nodeId,
		steps: [],
		pending: null,
		instructions: [],
		composedVillain: null,
		composedEncounterSets: {
			deck: [],
			setAside: []
		},
		setAsideCards: [],
		slots: /* @__PURE__ */ new Map(),
		sealedSlots: /* @__PURE__ */ new Set(),
		sealedUse: null,
		sealedRead: false,
		instructionId: "",
		writes: [],
		choices: [],
		removed: [],
		grants: [],
		seatScope: null
	};
}
var nodeOf = (definition, nodeId) => {
	const node = definition.graph.nodes.find((candidate) => candidate.id === nodeId);
	if (!node) throw new EngineInvariantError(`campaign ${definition.campaignId} has no node "${nodeId}"`);
	return node;
};
/** Writes the working log back over the log it came from. The identity fields a runner never touches stay put. */
var withWorking = (log, working) => ({
	...log,
	seats: working.seats,
	shared: working.shared,
	hidden: working.hidden,
	removedFromCampaign: working.removedFromCampaign,
	position: {
		nextNodeId: working.nextNodeId,
		resolved: working.resolved,
		progress: working.progress
	},
	rng: working.rng,
	status: working.status
});
/**
* MC32 p. 5's "use it or lose it": a `thisGame` grant is in the deck "for that game", so it leaves both the
* grant list and the deck when the game ends — whatever the outcome, because the game happened either way.
*/
function expireThisGameGrants(working) {
	working.seats = working.seats.map((seat) => {
		const expiring = seat.grants.filter((grant) => grant.permanence === "thisGame");
		if (expiring.length === 0) return seat;
		const owed = /* @__PURE__ */ new Map();
		for (const grant of expiring) owed.set(grant.cardId, (owed.get(grant.cardId) ?? 0) + 1);
		return {
			...seat,
			deck: {
				...seat.deck,
				cards: seat.deck.cards.flatMap((line) => {
					const back = owed.get(line.cardId) ?? 0;
					const left = line.quantity - back;
					return left > 0 ? [{
						...line,
						quantity: left
					}] : [];
				})
			},
			grants: seat.grants.filter((grant) => grant.permanence !== "thisGame")
		};
	});
}
/**
* The instructions a `kind: "instructionList"` log field adds to this node (MC27 p. 22's reputation track, the
* only place a box makes the instruction list itself a function of the log).
*
* Shared fields first, then each seat's, in seat order, and each id once: an instruction that resolved twice
* because two seats named it would place its threat twice, and no rulebook prints that. Flagged as the engine's
* reading rather than a printed rule.
*/
function conditionalInstructions(definition, working) {
	const named = [];
	const collect = (fields) => {
		for (const [field, value] of Object.entries(fields)) {
			if (value.kind !== "instructionList") continue;
			if (fieldDefOf(definition, field).type.kind !== "instructionList") continue;
			named.push(...value.ids);
		}
	};
	collect(working.shared);
	collect(working.hidden);
	for (const seat of working.seats) collect(seat.fields);
	return [...new Set(named)].map((id) => {
		const instruction = definition.conditionalInstructions?.[id];
		if (!instruction) throw new EngineInvariantError(`campaign ${definition.campaignId} log names conditional instruction "${id}", which it does not declare`);
		return instruction;
	});
}
/** Every log field an `EffectSpec` tree reads, found structurally so no spec shape has to be enumerated here. */
function fieldsReadBy(effects, found = /* @__PURE__ */ new Set()) {
	if (Array.isArray(effects)) {
		for (const item of effects) fieldsReadBy(item, found);
		return found;
	}
	if (effects !== null && typeof effects === "object") {
		const record = effects;
		if (record.kind === "campaignLog" && typeof record.field === "string") found.add(record.field);
		if (typeof record.campaignLogField === "string") found.add(record.campaignLogField);
		for (const value of Object.values(record)) fieldsReadBy(value, found);
	}
	return found;
}
/**
* The frozen view a game reads.
*
* A `hidden` field (MC50 p. 5's A.I.M. envelope) is included only when one of *this* game's instructions, or a rule
* its node puts in force (`CampaignNode.scenarioRuleSpecs`), reads it: the envelope stays shut otherwise, and the view
* lands in the save's replay baseline, so anything put here is readable forever. A card script's read is not seen
* here, so a hidden field a card's ability reads must also be read by the node.
*
* A hidden field holding a **sealed** value (`LogValueSeal`, docs/phase7-wave9.md §3.75) goes to `hidden` and nowhere
* else, where no ordinary in-game read reaches it. A hidden field holding an ordinary value is a box's own scratch
* and goes to `shared` as it always has, so the boxes that read one in a game are unchanged.
*/
function logViewFor(definition, working, instructions, rules = []) {
	const read = fieldsReadBy([instructions.map((instruction) => instruction.effects), rules]);
	const shared = { ...working.shared };
	const hidden = {};
	for (const field of read) {
		const value = working.hidden[field];
		if (value === void 0 || !fieldDefOf(definition, field).hidden) continue;
		if (value.sealed === true) hidden[field] = value;
		else shared[field] = value;
	}
	return {
		shared,
		...Object.keys(hidden).length > 0 ? { hidden } : {},
		perSeat: working.seats.map((seat) => ({
			seatNumber: seat.seatNumber,
			fields: { ...seat.fields }
		}))
	};
}
/**
* Where a seat's grants and its deck list disagree about an optional grant (`CampaignGrant.optional`, `leftOut`; MC45
* p. 24), as messages; empty when they agree. The flag and the list are written by whoever edits the deck between
* games, and the game is built from both, so a mismatch would deal a wrong deck or exempt the wrong copies.
*
* - `leftOut` is only for an optional grant: any other grant's copy must be in the deck (MC10 p. 3).
* - An included copy is in the deck: for a title with an optional grant, the list holds at least as many copies as
*   the seat's grants of it that are not left out.
*
* The other direction cannot be read off a record: a left-out reward whose copy was never taken off the list looks
* exactly like a copy of the same title the player chose (`CampaignGrant.leftOut`). `setCampaignGrantLeftOut` is what
* keeps that half true, by changing the flag and the list together.
*/
function campaignGrantInclusionProblems(seat) {
	const problems = [];
	const listed = (cardId) => seat.deck.cards.filter((line) => line.cardId === cardId).reduce((sum, line) => sum + line.quantity, 0);
	for (const grant of seat.grants) if (grant.leftOut === true && grant.optional !== true) problems.push(`seat ${seat.seatNumber}'s grant of ${grant.cardId} is marked as left out of the deck, and it is not an optional grant`);
	const optionalTitles = new Set(seat.grants.filter((grant) => grant.optional === true).map((grant) => grant.cardId));
	for (const cardId of optionalTitles) {
		const included = includedGrantsOf(seat.grants).filter((grant) => grant.cardId === cardId).length;
		const inDeck = listed(cardId);
		if (included > inDeck) problems.push(`seat ${seat.seatNumber} holds ${included} granted ${included === 1 ? "copy" : "copies"} of ${cardId} that ${included === 1 ? "is" : "are"} not marked as left out, and its deck lists ${inDeck}`);
	}
	return problems;
}
function assertGrantInclusion(logId, seats) {
	const problems = seats.flatMap(campaignGrantInclusionProblems);
	if (problems.length > 0) throw new EngineInvariantError(`campaign ${logId}: optional grants and deck lists disagree: ${problems.join("; ")}`);
}
/**
* Leaves an optional grant's copy out of a seat's deck, or puts it back (MC45 p. 24: "They may include 1 copy of that
* card in their deck"): the grant's `leftOut` flag and the deck list change together, so they cannot disagree.
* `grantIndex` is the grant's place in `CampaignSeat.grants` (`grantsOf`). A grant already in the asked state returns
* the log unchanged. Between games only; a grant that is not optional, or a copy that is not in the list to take out,
* is an `EngineInvariantError`.
*/
function setCampaignGrantLeftOut(log, seatNumber, grantIndex, leftOut) {
	if (log.attempt) throw new EngineInvariantError(`campaign ${log.id} has a game in progress: its decks are fixed`);
	const seat = log.seats.find((candidate) => candidate.seatNumber === seatNumber);
	const grant = seat?.grants[grantIndex];
	if (!seat || !grant) throw new EngineInvariantError(`campaign ${log.id} has no grant ${grantIndex} for seat ${seatNumber}`);
	if (grant.optional !== true) throw new EngineInvariantError(`seat ${seatNumber}'s grant of ${grant.cardId} is not optional: its copy must be in the deck`);
	if (grant.leftOut === true === leftOut) return log;
	const line = seat.deck.cards.find((entry) => entry.cardId === grant.cardId);
	if (leftOut && !line) throw new EngineInvariantError(`seat ${seatNumber}'s deck lists no copy of ${grant.cardId} to leave out, though its grant says the copy is included`);
	const cards = leftOut ? seat.deck.cards.flatMap((entry) => entry.cardId !== grant.cardId || entry !== line ? [entry] : entry.quantity > 1 ? [{
		...entry,
		quantity: entry.quantity - 1
	}] : []) : line ? seat.deck.cards.map((entry) => entry === line ? {
		...entry,
		quantity: entry.quantity + 1
	} : entry) : [...seat.deck.cards, {
		cardId: grant.cardId,
		quantity: 1
	}];
	const { leftOut: _was, ...included } = grant;
	const changed = leftOut ? {
		...grant,
		leftOut: true
	} : included;
	const updated = {
		...seat,
		deck: {
			...seat.deck,
			cards
		},
		grants: seat.grants.map((entry, at) => at === grantIndex ? changed : entry)
	};
	assertGrantInclusion(log.id, [updated]);
	return {
		...log,
		seats: log.seats.map((entry) => entry === seat ? updated : entry)
	};
}
var seatInputOf = (seat) => ({
	seatNumber: seat.seatNumber,
	identityCardId: seat.identityCardId,
	deck: seat.deck.cards.flatMap((line) => Array.from({ length: line.quantity }, () => line.cardId)),
	aspects: seat.deck.aspects,
	grantedCardIds: includedGrantsOf(seat.grants).map((grant) => grant.cardId),
	...grantDeckSizesOf(seat.grants).length > 0 ? { grantDeckSizes: grantDeckSizesOf(seat.grants) } : {},
	...grantFacesOf(seat.grants).length > 0 ? { grantFaces: grantFacesOf(seat.grants) } : {}
});
/**
* The included grants on another face (MC10 p. 12's "Improved" side), one entry per copy. Without this the log knew
* the face and the game never did: the upgrade entered the next scenario on its "Basic" side (issue #873). A grant
* whose face is reached by a Setup flip each game (`faceAtSetup`; MC27 p. 22, RRG v1.8 p. 51 step 13) is left out:
* the copy enters play on its front, or the Setup flip would turn it back.
*/
var grantFacesOf = (grants) => includedGrantsOf(grants).flatMap((grant) => grant.face === void 0 || grant.faceAtSetup === true ? [] : [{
	cardId: grant.cardId,
	face: grant.face
}]);
var windowIndex = (instruction) => CAMPAIGN_WINDOW_ORDER.indexOf(instruction.window);
/**
* `CampaignDefinition.logUpgrades`, run on the working log in place. A throwaway run of its own, so nothing it does
* is traced into the attempt's steps: an upgrade is the engine reading an older save, not a printed instruction.
*
* It may only rewrite log data (fields, grants, decks, removals). Whatever else an op can do would be lost with the
* throwaway run (cards set aside, a composed villain or encounter sets) or would move the campaign itself (the next
* node, a node's mark or progress, the campaign's status), so each is refused rather than dropped or applied quietly.
*/
function applyLogUpgrades(definition, deps, modes, working) {
	const upgrades = definition.logUpgrades ?? [];
	if (upgrades.length === 0) return;
	const refuse = (what) => {
		throw new EngineInvariantError(`campaign ${definition.campaignId} log upgrades ${what}`);
	};
	const rngBefore = working.rng;
	const positionOf = () => JSON.stringify([
		working.nextNodeId,
		working.resolved,
		working.progress,
		working.status
	]);
	const positionBefore = positionOf();
	const run = newRun(definition, deps, modes, [], "beforeGame", working, "", []);
	for (const upgrade of upgrades) {
		if (upgrade.step.kind !== "betweenGames") refuse(`must be betweenGames steps (${upgrade.id} is ${upgrade.step.kind})`);
		runCampaignInstruction(run, upgrade);
		if (run.pending) refuse(`must not ask for a choice (${upgrade.id} does)`);
	}
	if (run.setAsideCards.length > 0) refuse("must not set cards aside");
	if (run.composedVillain !== null) refuse("must not compose a villain");
	if (run.composedEncounterSets.deck.length > 0 || run.composedEncounterSets.setAside.length > 0) refuse("must not compose encounter sets");
	if (positionOf() !== positionBefore) refuse("must not move the campaign's position or status");
	if (working.rng.value !== rngBefore.value || working.rng.draws !== rngBefore.draws) refuse("must not draw from the campaign RNG");
}
/**
* Composes the next game.
*
* For a `choice` graph the order is the printed one (MC60 p. 9): the graph's `beforeChoice` block first, then the
* node, then that node's `composition`, then its setup. `logBefore` is taken before any of it, so
* `retryBaseline: "nodeStart"` restores the log to before the whole between-games block — including the
* progression draw, which then re-runs from the restored RNG and reproduces itself exactly. Under `"keepLog"` a
* loss keeps that block's writes, and the next call runs `beforeChoice` again from where the RNG was left.
*/
function resolveBetweenGames(definition, log, deps, modes = log.modes, answers = []) {
	if (log.definitionVersion !== definition.version) throw new EngineInvariantError(`campaign log ${log.id} was written against definition version ${log.definitionVersion}, not ${definition.version}`);
	if (log.status !== "active") throw new EngineInvariantError(`campaign ${log.id} is ${log.status}, not active`);
	if (log.attempt) throw new EngineInvariantError(`campaign ${log.id} already has a game in progress`);
	const working = workingOf(log);
	working.seats = withoutRemovedCards(working.seats, working.removedFromCampaign);
	applyLogUpgrades(definition, deps, modes, working);
	assertGrantInclusion(log.id, working.seats);
	const logBefore = snapshotOf(working, log.definitionVersion);
	const run = newRun(definition, deps, modes, answers, "beforeGame", working, "", log.history);
	const graph = definition.graph;
	if (graph.kind === "choice") {
		runCampaignInstructions(run, graph.beforeChoice);
		if (run.pending) return {
			kind: "pending",
			choice: run.pending
		};
		if (run.working.status !== "active") return {
			kind: "done",
			value: withWorking(log, run.working)
		};
	}
	const chosen = chooseNode(run, answers);
	if (chosen.kind !== "node") return chosen.result(log, run);
	run.nodeId = chosen.nodeId;
	const node = nodeOf(definition, chosen.nodeId);
	runCampaignInstructions(run, node.composition ?? []);
	if (run.pending) return {
		kind: "pending",
		choice: run.pending
	};
	runCampaignInstructions(run, [
		...definition.everyNodeSetup ?? [],
		...conditionalInstructions(definition, run.working),
		...node.setup
	]);
	if (run.pending) return {
		kind: "pending",
		choice: run.pending
	};
	if (run.working.status !== "active") return {
		kind: "done",
		value: withWorking(log, run.working)
	};
	run.working.seats = withoutRemovedCards(run.working.seats, run.working.removedFromCampaign);
	const instructions = [...run.instructions].sort((a, b) => windowIndex(a) - windowIndex(b));
	const [drawn, rng] = nextUint32(run.working.rng);
	run.working.rng = rng;
	const seed = mixWithAttempt(drawn, log.history.filter((entry) => entry.nodeId === node.id).length);
	const input = {
		campaignId: definition.campaignId,
		nodeId: node.id,
		definitionVersion: definition.version,
		modes,
		log: logViewFor(definition, run.working, instructions, node.scenarioRuleSpecs),
		instructions,
		removedFromCampaign: run.working.removedFromCampaign,
		seats: run.working.seats.map(seatInputOf),
		seed,
		...run.setAsideCards.length > 0 ? { setAsideCards: run.setAsideCards } : {},
		...requiredModularSetIdsOf(node).length > 0 ? { requiredModularSetIds: requiredModularSetIdsOf(node) } : {},
		...node.scenarioRuleSpecs && node.scenarioRuleSpecs.length > 0 ? { scenarioRuleSpecs: node.scenarioRuleSpecs } : {}
	};
	const attempt = {
		nodeId: node.id,
		modes,
		logBefore,
		steps: run.steps,
		input,
		composedVillain: run.composedVillain,
		composedEncounterSets: run.composedEncounterSets
	};
	return {
		kind: "done",
		value: {
			...withWorking(log, run.working),
			attempt
		}
	};
}
/**
* Which node is played next.
*
* A `linear` graph plays the next unresolved node (MC10 p. 3: "in numerical order"). A `choice` graph offers the
* available ones (MC60 p. 8), takes the only one when there is only one, and falls to the `finale` once nothing
* else is available and its condition holds (MC60 p. 9 step 4). With neither, every node is resolved and the
* campaign ends — `won` if every node was completed, `lost` otherwise, which is only the fallback for a box that
* did not print an `endCampaign` instruction of its own (MC45 p. 20 is why the op exists).
*/
function chooseNode(run, answers) {
	if (run.working.nextNodeId !== null) return {
		kind: "node",
		nodeId: run.working.nextNodeId
	};
	const graph = run.definition.graph;
	const unresolved = availableNodeIds(run, "unresolved");
	if (graph.kind === "linear") {
		const next = unresolved[0];
		return next === void 0 ? {
			kind: "other",
			result: finish
		} : {
			kind: "node",
			nodeId: next
		};
	}
	const available = availableNodeIds(run, "available");
	if (available.length === 1) return {
		kind: "node",
		nodeId: available[0]
	};
	if (available.length === 0) {
		const finale = graph.finale;
		if (finale && unresolved.includes(finale.nodeId) && evaluateCampaignPredicate(run, finale.when)) return {
			kind: "node",
			nodeId: finale.nodeId
		};
		return {
			kind: "other",
			result: finish
		};
	}
	const key = {
		instructionId: CAMPAIGN_NEXT_NODE_INSTRUCTION,
		slot: "node",
		seatNumber: null
	};
	const picked = answers.find((candidate) => campaignChoiceKey(candidate) === campaignChoiceKey(key))?.picked[0];
	if (picked !== void 0 && available.includes(picked)) return {
		kind: "node",
		nodeId: picked
	};
	return {
		kind: "other",
		result: () => ({
			kind: "pending",
			choice: {
				...key,
				text: "Choose which scenario to play next.",
				citation: "RRG 1.8 p. 29",
				chooser: "group",
				options: available,
				count: 1,
				optional: false
			}
		})
	};
}
/** Every node is resolved and no instruction said otherwise: the campaign is over. */
var finish = (log, run) => {
	const won = run.definition.graph.nodes.every((node) => run.working.resolved[node.id] === "completed");
	run.working.status = won ? "won" : "lost";
	run.working.nextNodeId = null;
	return {
		kind: "done",
		value: withWorking(log, run.working)
	};
};
/** A node's required modular sets, each once, in the order the definition lists them. */
var requiredModularSetIdsOf = (node) => [...new Set(node.requiredModularSetIds ?? [])];
/**
* The modular sets to build a campaign game with: the campaign's required sets first, then the caller's choice
* without the sets already listed. `picked` is what the players (or a test) chose and `recommended` is the scenario's
* own recommendation (`Scenario.recommendedModularSetIds`), used when nothing was picked.
*
* - The node requires nothing: `picked` comes back untouched (`undefined` stays `undefined`, so a builder keeps its
*   own default, a random pool draw included).
* - The node requires sets: they are **added to** the choice, never replaced by it, and a set named twice (required
*   and picked, or picked twice) is in the result once.
*
* The count is not trimmed. A required set is one of the scenario's modular sets, so it fills one of the scenario's
* modular slots: with nothing picked, Juggernaut's recommendation is Black Tom Cassidy itself and the result is that
* one set. A caller that picks a different set for a one-set scenario gets both back, which is one more than the
* scenario's count; a builder that enforces the count refuses it. A picker should therefore offer only the slots the
* required sets leave (the scenario's count minus `start.requiredModularSetIds.length`; none for Juggernaut, MC40
* p. 14).
*/
function campaignModularSetIds(start, recommended, picked) {
	if (start.requiredModularSetIds.length === 0) return picked;
	return [.../* @__PURE__ */ new Set([...start.requiredModularSetIds, ...picked ?? recommended])];
}
function startGameFromLog(definition, log) {
	const attempt = log.attempt;
	if (!attempt) throw new EngineInvariantError(`campaign ${log.id} has no game composed to start`);
	const node = nodeOf(definition, attempt.nodeId);
	return {
		nodeId: attempt.nodeId,
		node,
		modes: attempt.modes,
		input: attempt.input,
		scenarioId: node.scenario.kind === "fixed" ? node.scenario.scenarioId : null,
		villain: attempt.composedVillain,
		encounterSets: attempt.composedEncounterSets,
		requiredModularSetIds: requiredModularSetIdsOf(node)
	};
}
var recordsByInstruction = (result) => {
	const map = /* @__PURE__ */ new Map();
	for (const record of result.records) {
		const list = map.get(record.instructionId) ?? [];
		list.push(record.write);
		map.set(record.instructionId, list);
	}
	return map;
};
/**
* The elimination policy's rejoin write (design §4.6b), run after the node's own Victory instructions so it
* overrides anything they wrote for the seat. A `record` step whose writes `campaignResultOf` computed under the
* policy's id; it only exists when a seat sat out, so an ordinary win's trace is unchanged.
*/
var rejoinInstruction = (definition, sittingOut) => {
	const policy = definition.elimination;
	if (!policy?.rejoinAtPrintedHitPoints || sittingOut.length === 0) return [];
	const grant = policy.rejoinGrant;
	return [{
		id: policy.id,
		text: policy.text,
		citation: policy.citation,
		...policy.whenModes ? { whenModes: policy.whenModes } : {},
		step: {
			kind: "record",
			writes: []
		}
	}, ...grant ? [{
		id: `${policy.id}.obligation`,
		text: policy.text,
		citation: policy.citation,
		...policy.whenModes ? { whenModes: policy.whenModes } : {},
		step: {
			kind: "betweenGames",
			ops: [{
				kind: "forEachSeat",
				scope: "sittingOut",
				ops: [
					{
						kind: "random",
						slot: "obligation",
						from: grant.from
					},
					{
						kind: "grantCard",
						seat: "self",
						card: {
							kind: "choice",
							slot: "obligation"
						},
						permanence: "campaign"
					},
					...grant.appendToField ? [{
						kind: "appendToList",
						field: grant.appendToField,
						seat: "self",
						value: {
							kind: "choice",
							slot: "obligation"
						}
					}] : []
				]
			}]
		}
	}] : []];
};
/** Folds the writes a *game* made into the log. They stick whatever the outcome (RRG 1.8 p. 29; design §6.2). */
function applyInGameWrites(definition, working, result) {
	for (const write of result.logWrites) applyLogWrite(definition, working, write);
	for (const face of result.removedFromCampaign) if (!working.removedFromCampaign.some((existing) => existing.cardId === face.cardId && existing.face === face.face)) working.removedFromCampaign = [...working.removedFromCampaign, face];
}
/** A won node is completed whether or not the box printed "check the Completed box", then the graph advances. */
function advanceAfterWin(run) {
	if (run.working.status !== "active") {
		run.working.nextNodeId = null;
		return;
	}
	if (run.working.resolved[run.nodeId] === void 0) run.working.resolved = {
		...run.working.resolved,
		[run.nodeId]: "completed"
	};
	const nodes = run.definition.graph.nodes;
	const unresolved = nodes.filter((node) => run.working.resolved[node.id] === void 0);
	if (unresolved.length === 0) {
		run.working.status = nodes.every((node) => run.working.resolved[node.id] === "completed") ? "won" : "lost";
		run.working.nextNodeId = null;
		return;
	}
	run.working.nextNodeId = run.definition.graph.kind === "linear" ? unresolved[0]?.id ?? null : null;
}
/**
* Folds a finished game into the log (design §7.2).
*
* On a **win**: the game's own writes, then the node's victory instructions, then the graph advances.
*
* On a **loss**: the log is restored to `LossPolicy.retryBaseline` — `"nodeStart"`, the snapshot
* `resolveBetweenGames` took before this attempt's instructions ran — and then three things are put back on top,
* because RRG 1.8 p. 29 keeps a removal "even if players retry the scenario wherein that card was removed" and
* design Q6 reads an in-game log write and a printed DEFEAT instruction the same way: every `removeFromCampaign`
* (from the game *and* from this node's between-games steps), every in-game `recordInCampaignLog` write, and
* whatever the `defeat` instructions write. Everything else — a reward chosen during the node, units spent during
* it, a side scheme picked for it — is rolled back, which is half of MC40 p. 7's "they must choose the same player
* side scheme … even if they defeated it during a game they lost"; the other half, not offering the choice again, is
* `choose.repeatOnRetry` reading this attempt's entry in the history written below.
*
* The campaign's RNG is rolled back with the rest, unless the DEFEAT block itself draws (MC50 p. 19 prepares the
* evidence again). Such a block draws on from the RNG as it stood when the lost game was composed, and the log keeps
* the RNG where the block left it. Its draws are therefore never the values that made the lost game's seed, and a
* second loss of the same node starts its block from another state than the first did.
*
* Under `retryBaseline: "keepLog"` (MC60 p. 8) nothing is restored: the log, the RNG included, stays as the attempt
* left it, the game's writes and the DEFEAT block go on top, and a `choice` graph asks for the next node again.
*/
function applyCampaignResult(definition, log, result, meta, deps, answers = []) {
	const attempt = log.attempt;
	if (!attempt) throw new EngineInvariantError(`campaign ${log.id} has no game in progress to resolve`);
	if (result.nodeId !== attempt.nodeId) throw new EngineInvariantError(`a result for campaign node "${result.nodeId}" cannot resolve the attempt at "${attempt.nodeId}"`);
	const node = nodeOf(definition, attempt.nodeId);
	const records = recordsByInstruction(result);
	const won = result.outcome === "won";
	const keepLog = definition.loss.retryBaseline === "keepLog";
	let working = workingOf(log);
	if (!won && !keepLog) {
		const removed = [...working.removedFromCampaign];
		working = workingOfSnapshot(attempt.logBefore, log.status);
		working.removedFromCampaign = removed;
		working.rng = { ...log.rng };
	}
	expireThisGameGrants(working);
	applyInGameWrites(definition, working, result);
	const sittingOut = won ? result.sittingOut ?? [] : [];
	const run = newRun(definition, deps, attempt.modes, answers, "afterGame", working, attempt.nodeId, log.history, records, sittingOut);
	const instructions = won ? [
		...definition.everyNodeVictory ?? [],
		...node.victory,
		...rejoinInstruction(definition, sittingOut)
	] : definition.loss.retry === "byInstruction" ? [...node.defeat ?? [], ...definition.loss.everyNodeDefeat ?? []] : [];
	runCampaignInstructions(run, instructions);
	if (run.pending) return {
		kind: "pending",
		choice: run.pending
	};
	if (!won && !keepLog && run.working.rng.value === log.rng.value && run.working.rng.draws === log.rng.draws) run.working.rng = { ...attempt.logBefore.rng };
	if (won) advanceAfterWin(run);
	else if (run.working.status === "active") {
		const backToChoice = keepLog && definition.graph.kind === "choice";
		run.working.nextNodeId = run.working.resolved[attempt.nodeId] === void 0 && !backToChoice ? attempt.nodeId : definition.graph.kind === "linear" ? definition.graph.nodes.find((candidate) => run.working.resolved[candidate.id] === void 0)?.id ?? null : null;
		if (run.working.nextNodeId === null && definition.graph.nodes.every((n) => run.working.resolved[n.id])) run.working.status = definition.graph.nodes.every((n) => run.working.resolved[n.id] === "completed") ? "won" : "lost";
	}
	run.working.seats = withoutRemovedCards(run.working.seats, run.working.removedFromCampaign);
	const entry = {
		nodeId: attempt.nodeId,
		modes: attempt.modes,
		outcome: result.outcome,
		gameId: meta.gameId ?? null,
		logBefore: attempt.logBefore,
		steps: [...attempt.steps, ...run.steps],
		at: meta.at,
		seed: attempt.input.seed
	};
	const { attempt: _finished, ...rest } = log;
	return {
		kind: "done",
		value: {
			...withWorking(rest, run.working),
			history: [...log.history, entry]
		}
	};
}
/**
* The snapshot a `nodeStart` retry restores, exposed so a client can show "this is where the scenario began". Under
* `keepLog` nothing is restored; it is still the log as the scenario began.
*/
var retryBaselineOf = (log) => log.attempt?.logBefore ?? null;
/** Grants a seat currently holds, for the deck-edit screen and for `DeckContext` (design §8). */
var grantsOf = (log, seatNumber) => log.seats.find((seat) => seat.seatNumber === seatNumber)?.grants ?? [];
// ../engine/src/campaign/seal.ts
var sealSnapshot = (snapshot) => {
	const { rng: _rng, ...rest } = snapshot;
	return {
		...rest,
		hidden: withoutSealedFields(snapshot.hidden)
	};
};
/**
* The log for a reader who is not its authority: every sealed value keeps its kind and its size and names nothing
* (`withoutSealedContents`), and the seed, every RNG state and every game seed are left out. Everything a player may
* know stays as it is: the open fields, the decks, the position, the history's steps and choices.
*/
function sealCampaignLog(log) {
	const { seed: _seed, rng: _rng, history, attempt, ...rest } = log;
	const sealedAttempt = () => {
		if (!attempt) return void 0;
		const { seed: _gameSeed, ...input } = attempt.input;
		return {
			...attempt,
			logBefore: sealSnapshot(attempt.logBefore),
			input: {
				...input,
				log: {
					...input.log,
					...input.log.hidden !== void 0 ? { hidden: withoutSealedFields(input.log.hidden) } : {}
				}
			}
		};
	};
	const composed = sealedAttempt();
	return {
		...rest,
		hidden: withoutSealedFields(log.hidden),
		history: history.map((entry) => {
			const { seed: _gameSeed, ...kept } = entry;
			return {
				...kept,
				logBefore: sealSnapshot(entry.logBefore)
			};
		}),
		...composed ? { attempt: composed } : {}
	};
}
// ../engine/src/stack-view.ts
/**
* A readable, read-only view of `state.stack` for a client that wants to show what is resolving and what is queued.
*
* `describeFrame`/`viewStack` stay what they are — one debug string per frame, good for a log. This is the structured
* half: every field a row of a stack panel needs, as data, so the client words it and the engine never grows prose.
*
* Nothing here is a rule. It restates no rule either: every value is read straight off the frame that is already on
* the stack. The one derived field is `openWindow`, which is `PendingChoice.frameId` (`choices.ts`) matched against
* each frame — the engine already records which frame an open decision belongs to, so "← you are answering this one"
* needs no new state.
*/
/** The enemy an activation procedure frame belongs to, on top of the card `frameCardId` names. */
function subjectOf(frame) {
	if (frame.kind === "enemyAttack" || frame.kind === "enemyScheme") return frame.enemyInstanceId;
	if (frame.kind === "characterBoost") return frame.characterInstanceId;
	return frameCardId(frame);
}
var eventKindOf = (frame) => {
	switch (frame.kind) {
		case "event":
		case "window": return frame.event.kind;
		case "damageGroup": return "dealDamage";
		case "ability":
		case "effects":
		case "playCard": return frame.event?.kind ?? null;
		default: return null;
	}
};
var stageOf = (frame) => "stage" in frame && typeof frame.stage === "string" ? frame.stage : null;
var varsOf = (frame) => "vars" in frame && frame.vars ? frame.vars : {};
/**
* `state.stack` as rows, innermost first. Pure: it reads state and returns data, changes nothing, and is safe to call
* as often as a client likes.
*/
function stackEntries(state) {
	const openFrameId = state.pendingChoice?.frameId ?? null;
	return state.stack.map((frame, depth) => ({
		frameId: frame.frameId,
		depth,
		kind: frame.kind,
		subjectInstanceId: subjectOf(frame),
		eventKind: eventKindOf(frame),
		timing: frame.kind === "window" ? frame.timing : null,
		stage: stageOf(frame),
		awaiting: frame.kind === "window" ? frame.awaiting : null,
		openWindow: openFrameId !== null && frame.frameId === openFrameId,
		vars: varsOf(frame)
	}));
}
// ../engine/src/preview.ts
/**
* "What would this command do?" — an outcome preview, computed by running the command through the engine and throwing
* the resulting state away.
*
* This is the same trick `legalActions` uses to decide legality (`legal.ts`'s `probe`), and it works for the same
* reason: `applyCommand` is pure and `Ctx.state` is *replaced*, never mutated, so a probe cannot touch the caller's
* state — its RNG included, since `RngState` is a field of `GameState`. A preview is a query. It never enters a
* `GameLog`, never advances `rng`/`nextChoiceSeq`/`nextFrameSeq`, and is invisible to `replay()`.
*
* **The diff is the events, with totals read off the two states.** A numeric diff of `instances` can say
* `damage: 9 → 14` but cannot say *why*; the engine already emits the distinctions a player asks about —
* `damagePrevented{reason:"tough"}`, `overkillSpilled`, `threatRemovalBlocked`, `uniqueEntryBlocked`,
* `leavePlayBlocked`, `activationSkipped` — and events carry order, which a state diff does not. So `events` is the
* probe's own event list and `counters` is before/after for each instance those events named, read through the same
* selectors the live board reads. Nothing here is recomputed and no rule is restated: `OutcomePreview` contains no
* prose and no arithmetic of its own.
*
* **What it will not tell you.** A preview stops rather than peek — see `PreviewStop` and `truncate` below. It also
* never auto-answers a nested choice: that would be the engine deciding, and would be wrong exactly when the answer
* matters. A client that wants "and then, whichever you pick, …" calls `preview` again on each answer.
*
* A preview is what happens *if nobody responds*: an optional interrupt/response window parks a choice and stops the
* preview there, while a *forced* one resolves inside it (RRG 1.8 "Ability", p. 5, simultaneous timing priority;
* "Attack (Enemy Activation)" step 6, p. 9) — correct, because a forced ability is mandatory and public, and whether
* another player will spend a card is not something the engine may predict.
*/
var EMPTY_STATUSES = {
	stunned: 0,
	confused: 0,
	tough: 0
};
function snapshot(state, id, deps, showThreat) {
	const instance = getInstance(state, id);
	if (!instance) return {
		inPlay: false,
		damage: 0,
		remainingHitPoints: null,
		maxHitPoints: null,
		threat: null,
		threatLimit: null,
		exhausted: false,
		statuses: EMPTY_STATUSES
	};
	const mainScheme = mainSchemeStateOf(state, id);
	const hasHitPoints = characterProfile(state, id, deps) !== void 0;
	const floor = hasHitPoints ? hitPointFloor(state, id, deps) : void 0;
	return {
		inPlay: cardsInPlay(state).includes(id),
		damage: instance.damage,
		remainingHitPoints: hasHitPoints ? remainingHitPoints(state, id, deps) ?? null : null,
		maxHitPoints: hasHitPoints ? maxHitPoints(state, id, deps) ?? null : null,
		...floor !== void 0 ? { consideredHp: floor } : {},
		threat: showThreat ? instance.threat : null,
		threatLimit: mainScheme ? mainSchemeValue(state, "targetThreat", deps, mainScheme) : null,
		exhausted: instance.exhausted,
		statuses: instance.statuses
	};
}
/**
* Every instance id an event names, wherever it names it.
*
* A structural walk rather than a per-event-kind list on purpose: a new event kind gets the truncation rule for free,
* and there is no table to forget to update. An id is anything that is a key of `instances` — including an option id
* inside a `choiceRequested`, which is exactly a card the choice is offering.
*/
function namedInstances(event, state, into) {
	const walk = (value) => {
		if (typeof value === "string") {
			if (state.instances[value]) into.add(value);
			return;
		}
		if (Array.isArray(value)) {
			for (const item of value) walk(item);
			return;
		}
		if (value !== null && typeof value === "object") for (const item of Object.values(value)) walk(item);
	};
	walk(event);
}
/** Whether an event carries one of these strings anywhere in it (the same structural walk as `namedInstances`). */
function namesAny(event, ids) {
	const walk = (value) => {
		if (typeof value === "string") return ids.has(value);
		if (Array.isArray(value)) return value.some(walk);
		return value !== null && typeof value === "object" && Object.values(value).some(walk);
	};
	return walk(event);
}
/**
* How many events are certain, stated over zones rather than over a list of risky event kinds.
*
* Every instance is classified against the **pre-probe** state, and the prefix ends at the first event that
*  (a) names a card inside a closed deck (`zoneHidden`) — a drawn card, a dealt boost card, a searched deck, a
*      shuffle's new order; or
*  (b) names a card that was facedown out of a deck and is faceup once the command finishes (`faceHidden` then
*      revealed) — a boost card left over from an earlier round being flipped, a facedown Drone turned over.
*  (c) names a card that was in a hidden pile (`GameState.hiddenPiles`, docs/phase7-wave9.md §3.29 (a)) — a card gained
*      from a pile or a pile turned faceup. A pile's card is a card id and never an instance, and no other event names
*      it by that id while it is hidden, so any mention is the reveal. Needed beside `randomPrefix`: taking a pile's
*      last cards, or all of them, draws nothing from the random stream.
*
*  (d) names a double-sided card whose other face no player may look at (`CardInstance.reverseHidden`,
*      docs/phase7-wave9.md §3.54) and that has flipped once the command finishes: what its other face is, and all it
*      then does, is not the previewing player's to know. Like (b), a mention of a card that stays as it is does not
*      truncate (a counter placed on it that is not the last one).
*
* Damaging a facedown Drone does *not* truncate: naming a facedown card is not reading it, and the Drone is still
* facedown afterwards. That distinction is why (b) asks about the post-state's `faceup` rather than treating every
* mention of a facedown card as a reveal.
*/
function certainPrefix(before, after, events, deps) {
	const hidden = /* @__PURE__ */ new Set();
	const revealable = /* @__PURE__ */ new Set();
	for (const id of Object.keys(before.instances)) {
		const instanceId = id;
		if (zoneHidden(before, instanceId, { deps })) hidden.add(id);
		else if (faceHidden(before, instanceId)) revealable.add(id);
	}
	const piled = hiddenPileCardIds(before);
	const turning = new Set(Object.values(before.instances).filter((instance) => instance.reverseHidden && after.instances[instance.instanceId]?.reverseHidden !== true).map((instance) => instance.instanceId));
	if (hidden.size === 0 && revealable.size === 0 && piled.size === 0 && turning.size === 0) return events.length;
	for (const [index, event] of events.entries()) {
		if (piled.size > 0 && namesAny(event, piled)) return index;
		const named = /* @__PURE__ */ new Set();
		namedInstances(event, before, named);
		for (const id of named) {
			if (turning.has(id)) return index;
			if (hidden.has(id)) return index;
			if (revealable.has(id) && after.instances[id]?.faceup === true) return index;
		}
	}
	return events.length;
}
/**
* How many events are certain *against randomness*.
*
* `state.rng` is part of `GameState`, so a probe walks the real random stream and would happily report the card a
* "discard 1 at random" is about to take. The honest bound is found rather than guessed: re-run the same command on
* the same state with a different seed and take the first event that differs. Anything before it did not depend on
* the random stream; the first divergence is where it started to.
*
* Skipped entirely when the command consumed no randomness at all, which is nearly every command.
*/
function randomPrefix(before, after, events, command, deps) {
	if (before.rng.draws === after.rng.draws && before.rng.value === after.rng.value) return events.length;
	const reseeded = {
		...before,
		rng: {
			...before.rng,
			value: (before.rng.value ^ 2654435769) >>> 0
		}
	};
	const shadow = applyCommand(reseeded, command, deps);
	if (!shadow.ok) return 0;
	const limit = Math.min(events.length, shadow.events.length);
	for (let index = 0; index < limit; index++) if (JSON.stringify(events[index]) !== JSON.stringify(shadow.events[index])) return index;
	return shadow.events.length === events.length ? events.length : limit;
}
/**
* Runs `command` against `state` and reports what it would do, without changing anything.
*
* Cheap enough to call per candidate target and re-call on every state change: a single probe is well under a
* millisecond, and there is deliberately no caching — a preview must always be computed against the state as it is
* right now.
*/
function preview(state, command, deps = DEFAULT_DEPS) {
	const result = applyCommand(state, command, deps);
	if (!result.ok) return {
		stop: {
			kind: "rejected",
			reason: result.error.code,
			message: result.error.message
		},
		events: [],
		counters: [],
		outcome: null
	};
	const all = result.events;
	const cut = Math.min(certainPrefix(state, result.state, all, deps), randomPrefix(state, result.state, all, command, deps));
	const events = cut < all.length ? all.slice(0, cut) : all;
	const truncated = cut < all.length;
	const named = /* @__PURE__ */ new Set();
	for (const event of events) namedInstances(event, result.state, named);
	const counters = [];
	for (const id of named) {
		const instanceId = id;
		const holdsThreat = (s) => categoriesOf(s, instanceId).includes("scheme") || (getInstance(s, instanceId)?.threat ?? 0) > 0;
		const showThreat = holdsThreat(state) || holdsThreat(result.state);
		counters.push({
			instanceId,
			before: snapshot(state, instanceId, deps, showThreat),
			after: snapshot(result.state, instanceId, deps, showThreat)
		});
	}
	const pending = result.state.pendingChoice;
	return {
		stop: truncated ? {
			kind: "hiddenInformation",
			at: all[cut].type
		} : pending ? {
			kind: "choice",
			playerId: pending.playerId,
			prompt: pending.prompt,
			soleDecider: pending.soleDecider
		} : { kind: "complete" },
		events,
		counters,
		outcome: truncated ? null : result.state.outcome
	};
}
// ../engine/src/damage-threshold.ts
/**
* The damage at which a card's own text does something to it, read from its scripted abilities on the face in play:
* "If there is 5 or more damage here, discard Crossbones' Armor" (`trors` 04065), "Then, if there is at least 5
* damage here, discard Armored Rhino Suit" (`core` 01098), "if there is at least 9[per_hero] damage here, remove all
* of it. Then flip Avengers Tower over" (`mts` 21100a). That is any `if` whose condition asks whether the card itself
* holds at least N damage (`damagedAtLeast` on `self`, or `compare` of `damage` on `self` against a value, resolved
* for this game so a [per_hero] threshold reads as the real number). Null when the card has no such clause.
*
* Display information only: the board shows "2/5" beside the card so the table can see how close it is. The ability
* itself still decides what happens and when.
*/
function selfDamageThreshold(state, id, deps) {
	const context = {
		selfInstanceId: id,
		controllerId: null,
		event: null,
		bindings: {},
		deps
	};
	const thresholdOf = (condition) => {
		if (condition.kind === "damagedAtLeast" && condition.of.kind === "self") return condition.amount;
		if (condition.kind === "compare" && condition.op === "atLeast" && condition.left.kind === "damage" && condition.left.of.kind === "self") return resolveValue(state, condition.right, context, deps);
		return null;
	};
	const search = (effects) => {
		for (const effect of effects) {
			if (effect.kind === "if") {
				const found = thresholdOf(effect.condition);
				if (found !== null) return found;
				if (MODE_PREDICATES.has(effect.condition.kind)) {
					const taken = evaluate(state, effect.condition, context) ? effect.then : effect.otherwise ?? [];
					const inBranch = search(taken);
					if (inBranch !== null) return inBranch;
					continue;
				}
			}
			const nested = Object.values(effect).flatMap((field) => Array.isArray(field) ? field.filter(isEffect) : []);
			const found = nested.length > 0 ? search(nested) : null;
			if (found !== null) return found;
		}
		return null;
	};
	for (const ref of activeAbilityRefs(state, id, deps)) {
		const definition = deps.abilities[ref.id];
		const found = definition ? search(definition.effects) : null;
		if (found !== null) return found;
	}
	return null;
}
/** Conditions that read only the game's settings, so they can be judged for the display with no event in hand. */
var MODE_PREDICATES = /* @__PURE__ */ new Set(["inMode", "gameMode"]);
var isEffect = (value) => typeof value === "object" && value !== null && typeof value.kind === "string";
// ../engine/src/search-findable.ts
var NOTHING_TO_SAY = {
	found: true,
	findableIfSpent: []
};
/** Whether this selector reads a player's discard pile, deterministically (a random pick is no search to hint at). */
function searchesDiscard(selector) {
	switch (selector.kind) {
		case "zone": return (typeof selector.zone === "string" ? [selector.zone] : selector.zone).includes("discard") && selector.random === void 0;
		case "anyOf": return selector.of.some(searchesDiscard);
		case "atMost": return searchesDiscard(selector.of);
		default: return false;
	}
}
/** The ability's first `chooseCards` over a player's discard pile, branches and options included, or undefined. */
function firstDiscardSearch(definition) {
	return flattenEffects(definition.effects).find((effect) => effect.kind === "chooseCards" && searchesDiscard(effect.from));
}
/**
* For the card `playerId` is playing (`playedCardInstanceId`): whether its search of the discard pile finds anything
* now, and which other cards in their hand it would find if spent to pay for it.
*
* The ability read is `abilityId` when given, else the first ability printed on an event that has such a search (an
* event's Action, Interrupt or Response: the text playing it resolves). Any other card, or an ability with no such
* search, answers `{ found: true, findableIfSpent: [] }`.
*
* Pure: each "as if spent" state is a throwaway copy with that one card moved to its discard pile the way a payment
* moves it; `state` is never changed. Candidates come from `selectCards`, the same reader the choice uses as it
* resolves (`executeChooseCards`) and as initiation judges it (`choiceCandidates`). The played card itself is never a
* candidate: it is out of play while it resolves (RRG 1.8 "Event", p. 18).
*/
function searchFindableIfSpent(state, deps, playerId, playedCardInstanceId, abilityId) {
	const player = getPlayer(state, playerId);
	const card = cardOf(state, playedCardInstanceId);
	if (!player || !card) return NOTHING_TO_SAY;
	let choice;
	if (abilityId !== void 0) {
		const definition = deps.abilities[abilityId];
		choice = definition ? firstDiscardSearch(definition) : void 0;
	} else if (card.type === "event") for (const ref of printedAbilityRefs(card)) {
		const definition = deps.abilities[ref.id];
		choice = definition ? firstDiscardSearch(definition) : void 0;
		if (choice) break;
	}
	if (!choice) return NOTHING_TO_SAY;
	const search = choice;
	const context = {
		selfInstanceId: playedCardInstanceId,
		controllerId: playerId,
		event: null,
		bindings: {},
		vars: {},
		deps
	};
	const candidates = (s) => selectCards(createCtx(s, deps), search.from, context).filter((id) => id !== playedCardInstanceId);
	return {
		found: candidates(state).some((id) => locateCard(state, id)?.kind === "discard"),
		findableIfSpent: player.hand.filter((id) => {
			if (id === playedCardInstanceId) return false;
			const ctx = createCtx(state, deps);
			moveCard(ctx, id, discardZoneFor(state, id), "top");
			return candidates(ctx.state).includes(id);
		})
	};
}
// ../engine/src/index.ts
var ENGINE_VERSION = "1.0.0";
export { podmatesOf as C, markGroupDropped as S, replayCoordinator as T, campaignResultOf as _, stackEntries as a, createPodCoordinator as b, applyCampaignResult as c, createCampaignLog as d, grantsOf as f, startGameFromLog as g, setCampaignGrantLeftOut as h, preview as i, campaignGrantInclusionProblems as l, retryBaselineOf as m, searchFindableIfSpent as n, sealCampaignLog as o, resolveBetweenGames as p, selfDamageThreshold as r, CAMPAIGN_NEXT_NODE_INSTRUCTION as s, ENGINE_VERSION as t, campaignModularSetIds as u, auditVillainPhases as v, receiveOutbound as w, inboundSince as x, coordinatorGroup as y };
