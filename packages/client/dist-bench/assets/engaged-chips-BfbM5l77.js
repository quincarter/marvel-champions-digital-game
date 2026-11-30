import { d as hit } from "./tokens-73oS1jOt.js";
import { Ia as DEFENSE_BAR_MESSAGE, Ii as ENEMY_TEAM_CHOICE_INSTRUCTION, La as defenseBarFor, Li as ENEMY_TEAM_CHOICE_RULE, Q as getPlayer, U as cardOf, Ui as playDestinationOfOption, Xn as activeAbilityRefs, ut as locateCard } from "./setup-DwgtlrGq.js";
import "./src-Bd5ah3Vu.js";
import { n as en } from "./es-BWBBODjg.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { a as logLine, i as keepsDealtBefore, n as beatTextWithStatus } from "./log-lines-BpMwm75_.js";
import { r as heroFaceNameAt } from "./hero-names-Ca-JpI-O.js";
import { c as playerName, g as facedownUntilLater, l as seatFormName, n as faceUpName, o as numberWord, p as shortSeatName, r as formWords, s as optionLabelOf, t as cardName } from "./names-Bs13_Idf.js";
import { d as keywordAbilityLabel, s as abilityLabelOf } from "./foe-words-1gIsln3S.js";
import { s as setupCallCopyFor } from "./story-BYbBQe1z.js";
import { Dt as eventStopsUndo, Nt as usedRandomness } from "./room-Dz31bzXh.js";
import { t as abilityFaceOf } from "./board-model-BGIy28j4.js";
import { a as triggerLabel, n as inspectModel } from "./inspect-model-x0RNV9Ub.js";
import { l as cardStatColumn } from "./layout-DGbpO-ga.js";
import { a as peekTopClear, n as peekBannerLayout, r as peekEdge } from "./peek-banner-B-Knf6sZ.js";
// src/view/defense-lockout.ts
/**
* The defense cards a player holds while another player's defense has closed the attack in progress (RRG 1.8 "Defend,
* Defense", pp. 14-15). The engine owns the rule (`defenseBarFor`) and its wording (`DEFENSE_BAR_MESSAGE`); this reads
* them and never decides who may defend. Wave 7 QA: the defend sheet read "Nothing playable in hand right now." for a
* player holding Barely a Scratch, which looks like a lockout of nothing instead of one of that card.
*/
/** The short tag on a hand card. */
var DEFENSE_LOCKOUT_TAG = "locked out";
var BAR_MESSAGES = new Set(Object.values(DEFENSE_BAR_MESSAGE));
/** Whether an illegal-reason message is one of the engine's defense bars. */
var isDefenseBarMessage = (message) => BAR_MESSAGES.has(message);
/** The viewer's bar for the attack in progress, and the "(defense)"-labeled cards in their hand it closes. */
function defenseLockoutOf(state, viewer, deps) {
	const bar = defenseBarFor(state, viewer);
	if (bar === null) return null;
	const cards = (state.players.find((candidate) => candidate.playerId === viewer)?.hand ?? []).filter((id) => activeAbilityRefs(state, id, deps).some((ref) => deps.abilities[ref.id]?.label?.includes("defense") === true));
	return cards.length > 0 ? {
		bar,
		cards
	} : null;
}
/** `marks` with each locked-out defense card in hand dimmed and carrying the engine's reason. */
function withDefenseLockout(marks, state, viewer, deps) {
	const lockout = defenseLockoutOf(state, viewer, deps);
	if (!lockout) return marks;
	const unplayable = new Map(marks.unplayable);
	const reason = {
		code: "choice_pending",
		message: DEFENSE_BAR_MESSAGE[lockout.bar]
	};
	for (const id of lockout.cards) if (!marks.playable.has(id)) unplayable.set(id, reason);
	return {
		...marks,
		unplayable
	};
}
// src/view/choice-peek.ts
/**
* PEEK AT TABLE on the full-screen decision sheet (#231, the owner's follow-up: She-Hulk's "Do You Even Lift?" target
* pick covered the table as the villain phase's decisions used to). The sheet steps aside for a compact banner (at the foot of
* the screen unless the player moved it, #329) that keeps the question and a way back, and the table above it is the player's to look over, tabs and
* all, until they go back to the decision.
*
* Pure: `scenes/choice.ts` draws into these rectangles. While a sheet is peeking, `choicePeeking()` says so, so the
* Board's hover popover works over the table as it does beside a docked sheet (`scenes/board.ts`).
*/
var INSET = 8;
/**
* The compact banner (#329, `view/peek-banner.ts`) at the player's chosen edge: the foot of the screen by default,
* over the action bar, or under the title bar and tab rail at the top.
*/
function choicePeekBannerLayout(viewport, formFactor, edge = peekEdge(), seatCount = 0) {
	const phone = formFactor === "phone" || formFactor === "phoneLandscape";
	const top = viewport.y + peekTopClear(formFactor);
	const bottom = viewport.y + viewport.height - INSET;
	const area = {
		x: viewport.x + INSET,
		y: top,
		width: Math.max(0, viewport.width - 16),
		height: Math.max(0, bottom - top)
	};
	return peekBannerLayout(area, edge, phone, 720, seatCount);
}
/** The thumb strip PEEK AT TABLE takes under the sheet on a tabbed layout: a full-size control and its gap. */
var CHOICE_PEEK_STRIP = hit.target + 12;
/** PEEK AT TABLE's place in the sheet's title bar, at its right end (left of Back out when that is there too). */
function choicePeekButtonRect(bar, rightEdge, phone) {
	const width = phone ? 84 : 132;
	const height = Math.min(28, bar.height - 10);
	return {
		x: rightEdge - width,
		y: bar.y + (bar.height - height) / 2,
		width,
		height
	};
}
/** The peek control's label: short on a phone's narrow title bar. */
function choicePeekLabel(phone) {
	return phone ? "Peek ▾" : "Peek at table ▾";
}
var peeking = false;
function setChoicePeeking(next) {
	peeking = next;
}
/** True while the decision sheet has stepped aside for its banner. */
function choicePeeking() {
	return peeking;
}
/** COLLAPSE's place in the sheet's title bar, at its right end, when the sheet was EXPANDed out of a dock. */
function choiceCollapseButtonRect(bar, rightEdge) {
	const width = 104;
	const height = Math.min(28, bar.height - 10);
	return {
		x: rightEdge - width,
		y: bar.y + (bar.height - height) / 2,
		width,
		height
	};
}
/**
* PEEK AT TABLE and COLLAPSE at the right end of the full-screen defend sheet's header, when the docked villain phase
* offers them (#231). Vertically on the header's title line, which sits under its eyebrow.
*/
function defendHeaderControls(header, offer) {
	const height = Math.min(32, Math.max(24, header.height - 28));
	const y = header.y + header.height / 2 + 10 - height / 2;
	const peekWidth = offer.phone ? 84 : 132;
	const collapseWidth = offer.phone ? 92 : 104;
	let right = header.x + header.width - 12;
	let collapse = null;
	let peek = null;
	if (offer.collapse) {
		collapse = {
			x: right - collapseWidth,
			y,
			width: collapseWidth,
			height
		};
		right = collapse.x - 8;
	}
	if (offer.peek) {
		peek = {
			x: right - peekWidth,
			y,
			width: peekWidth,
			height
		};
		right = peek.x - 8;
	}
	return {
		peek,
		collapse,
		left: peek || collapse ? right + 8 : null
	};
}
// src/view/choice-source.ts
/**
* The card with exactly one currently active ability — the one case an
* ability-less `effects`/`enemyAttack`/… frame can still name an ability by
* deduction rather than a guess (see this module's own "KNOWN GAP").
*/
function onlyActiveAbility(state, instanceId) {
	const refs = activeAbilityRefs(state, instanceId);
	return refs.length === 1 ? refs[0].id : null;
}
/** `choice`'s own frame on `state.stack`, or null when it names none (a phase-owned choice, e.g. a mulligan) or the frame has already resolved. */
function frameOf(state, choice) {
	if (choice.frameId === null) return null;
	return state.stack.find((frame) => frame.frameId === choice.frameId) ?? null;
}
/**
* The card (and ability, where it can be pinned down) a pending choice is
* actually about. Null when nothing in `PendingChoice`/`state.stack` names
* one — a phase-owned choice (mulligan, discard to hand size), or a
* multi-member `damageGroup` frame with no single source.
*/
function choiceSourceOf(state, choice) {
	const prompt = choice.prompt;
	if (prompt.kind === "payForCard" || prompt.kind === "payForAbility") return {
		instanceId: prompt.instanceId,
		abilityId: prompt.abilityId
	};
	if (prompt.kind === "declareDefender") return {
		instanceId: prompt.attack.enemyInstanceId,
		abilityId: null
	};
	if (prompt.kind === "choosePaidResources") return {
		instanceId: prompt.instanceId,
		abilityId: prompt.abilityId ?? null
	};
	if (prompt.kind === "chooseCostCards") return {
		instanceId: prompt.instanceId,
		abilityId: prompt.abilityId
	};
	const frame = frameOf(state, choice);
	if (!frame) return null;
	switch (frame.kind) {
		case "ability": return {
			instanceId: frame.instanceId,
			abilityId: frame.abilityId
		};
		case "effects": return frame.selfInstanceId ? {
			instanceId: frame.selfInstanceId,
			abilityId: onlyActiveAbility(state, frame.selfInstanceId)
		} : null;
		case "window": {
			const candidate = frame.paying ?? frame.pending[0] ?? frame.queue[0];
			return candidate ? {
				instanceId: candidate.instanceId,
				abilityId: candidate.abilityId
			} : null;
		}
		case "enemyAttack": return {
			instanceId: frame.enemyInstanceId,
			abilityId: null
		};
		case "enemyScheme": return {
			instanceId: frame.enemyInstanceId,
			abilityId: null
		};
		case "reveal": return {
			instanceId: frame.instanceId,
			abilityId: null
		};
		case "characterBoost": return {
			instanceId: frame.characterInstanceId,
			abilityId: null
		};
		case "playCard": return {
			instanceId: frame.instanceId,
			abilityId: frame.triggeredAbilityId
		};
		case "event":
		case "damageGroup": return null;
	}
}
/**
* The printed setup instruction a pending choice is raised by, when it is one rather than a card: a campaign
* instruction ("Setup: In player order, each player must search the encounter deck and discard pile for a minion…",
* MC27 p. 22's reputation node 9) or a scenario's own setup instruction. The engine carries it on every effects frame
* such an instruction pushes (`StackFrame` "effects" `instruction`), so this is a straight read. Null for a choice a
* card raises (`choiceSourceOf` names that one) and for a phase-owned choice.
*/
function choiceInstructionOf(state, choice) {
	const frame = frameOf(state, choice);
	return frame?.kind === "effects" ? frame.instruction ?? null : null;
}
/** The header's name for a setup instruction: which printed setup is asking, not its full text. */
function instructionHeaderName(instruction) {
	const copy = instruction.kind === "campaign" ? setupCallCopyFor(instruction.instructionId) : null;
	if (copy) return copy.name;
	return instruction.kind === "campaign" ? "Campaign setup" : "Scenario setup";
}
/** Who pays a delegable part of a cost (`DelegableCostPart`), by part. */
var COST_PART_TITLES = {
	damageSelf: "Who takes the cost's damage?",
	indirectDamage: "Who takes the cost's indirect damage?",
	discardFromDeck: "Who discards from their deck?",
	discardRandomFromHand: "Who discards at random?",
	dealEncounterCards: "Who is dealt the encounter cards?"
};
/**
* The question a campaign setup instruction's "choose a player" asks, by instruction id: the engine's `choosePlayer`
* carries no prompt text, so the sheet would read "Longshot: choose a player" with no hint what the pick does.
* MojoMania's Longshot reveal (insert p. 13/17): the chosen seat reveals him and he joins that player.
*/
var SETUP_PLAYER_QUESTIONS = {
	"mojo.s2.setup.longshot": "Who reveals Longshot? He joins that player.",
	"mojo.s3.setup.longshot": "Who reveals Longshot? He joins that player."
};
function setupPlayerQuestionFor(instruction, prompt) {
	if (instruction.kind !== "campaign" || prompt.kind !== "choosePlayer") return null;
	return SETUP_PLAYER_QUESTIONS[instruction.instructionId] ?? null;
}
/**
* The question of an expert campaign's heal instruction (`healForThreat`, `healWithFacedownCard`; MC45 pp. 12 to 20):
* the engine's `chooseOption` carries only the two answers, so the sheet would read "Campaign setup: choose one". A
* defeated seat is asked to rejoin ("Rejoin at full · +3 threat" / "Sit this scenario out"); a living one, whether to
* heal. Read off the first option's label, since the instruction ids differ in each scenario. Null for any other
* option choice.
*/
function setupOptionQuestionFor(instruction, prompt, options) {
	if (instruction.kind !== "campaign" || prompt.kind !== "chooseOption") return null;
	const first = options[0]?.label ?? "";
	if (first.startsWith("Rejoin at full") || first.startsWith("Rejoin and heal REC")) return "Rejoin your team?";
	if (first.startsWith("Heal to full")) return "Heal your identity to full?";
	if (first.startsWith("Heal REC")) return "Heal your identity?";
	return null;
}
/**
* The overlay title for a `chooseCostCards` prompt (docs/phase7-wave4.md §3.17: Stand Together's "exhaust an
* [Avenger] character and a [Guardian] character" cost, `InPlayCostMode`), one verb per mode. Falls back to a
* generic phrase for a mode this module doesn't recognize rather than the sheet's own bare "Choose".
*
* `damage` (Thwip Thwip!, `spdr` 31017: "Deal 1 damage to a [Web-Warrior] character you control →") names the
* amount when the caller has it (`promptTitleOf`, reading it off the ability's own `AbilityCost.damageCards`), and
* falls back to the bare verb when it doesn't (this function's own unit tests, which pass no amount at all).
*/
function costCardsPromptTitleOf(mode, damageAmount) {
	if (mode === "damage") return damageAmount === void 0 ? "Choose a character to take damage" : `Choose a character to take ${damageAmount} damage`;
	return (mode && {
		exhaust: "Choose a card to exhaust",
		ready: "Choose a card to ready",
		return: "Choose a card to return to hand",
		discard: "Choose a card to discard",
		discardFromHand: "Choose cards to discard from hand"
	}[mode]) ?? "Choose a card for this cost";
}
/** `StatusName` as `AbilityCost.divide`'s own printed noun: "stun"/"confuse"/"tough" cards. */
var STATUS_NOUN = {
	stunned: "stun",
	confused: "confuse",
	tough: "tough"
};
/**
* The overlay title for a `divide` prompt (`EffectSpec divide`, docs/phase7-wave2.md §3.7): "Divide 2 damage among
* these characters", or, for a status division (Thwip Thwip!, `spdr` 31017: "deal 2 stun cards, divided as you
* choose, among up to 2 enemies"), "Divide 2 stun cards among up to 2 enemies" — the `maxTargets` cap is worth
* naming up front, since it is the reason the same 2 cards can't all go on one enemy.
*/
function dividePromptTitleOf(what, amount, maxTargets) {
	if (what === "damage" || what === "threat") return `Divide ${amount} ${what}`;
	if (what === "heal") return `Heal ${amount} damage`;
	const cards = `${STATUS_NOUN[what] ?? what} card${amount === 1 ? "" : "s"}`;
	return maxTargets === void 0 ? `Divide ${amount} ${cards}` : `Divide ${amount} ${cards} among up to ${maxTargets} enemies`;
}
/**
* "Spend 2 resources?", or with a `distinctTypes` rule (docs/phase7-wave6.md §3.69) "Spend 2 different resources?" when
* every spent resource must differ, else "Spend 3 resources, at least 2 different?". The count is the requirement's
* total; a requirement of nothing keeps the bare title.
*/
function spendResourcesTitleOf(requirement, distinctTypes, required) {
	const total = (requirement.generic ?? 0) + (requirement.physical ?? 0) + (requirement.mental ?? 0) + (requirement.energy ?? 0) + (requirement.wild ?? 0);
	if (total <= 0) return required ? "Spend resources" : "Spend resources?";
	const noun = total === 1 ? "resource" : "resources";
	if (required) return `Spend ${total} ${noun}`;
	if (distinctTypes === void 0 || distinctTypes <= 1) return `Spend ${total} ${noun}?`;
	if (distinctTypes >= total) return `Spend ${total} different ${noun}?`;
	return `Spend ${total} ${noun}, at least ${distinctTypes} different?`;
}
/**
* "Spend 2 resources of the same type to change to hero form?" (`RuleSpec formChangeCost`, docs/phase7-wave8.md
* §3.63): the additional cost to change form, asked as a card's effect changes the player's form. Selecting nothing
* declines, so the title is a yes/no question like the other payment prompts. `sameType` below the total reads
* "Spend 3 resources, 2 of one type, to change to hero form?".
*/
function formChangeCostTitleOf(requirement, formChangeCost) {
	const total = (requirement.generic ?? 0) + (requirement.physical ?? 0) + (requirement.mental ?? 0) + (requirement.energy ?? 0) + (requirement.wild ?? 0);
	const destination = `to change to ${formWords(formChangeCost.to)}?`;
	if (total <= 0) return `Pay ${destination}`;
	const noun = total === 1 ? "resource" : "resources";
	const { sameType } = formChangeCost;
	if (sameType === void 0 || sameType <= 1) return `Spend ${total} ${noun} ${destination}`;
	if (sameType >= total) return `Spend ${total} ${noun} of the same type ${destination}`;
	return `Spend ${total} ${noun}, ${sameType} of one type, ${destination}`;
}
var DAMAGE_POOL_LEFT = "_pool.left";
/** The damage left in the pool the choice's frame is dealing out, or null when that frame is not dealing one. */
function damagePoolLeft(state, choice) {
	if (!state || choice.frameId === null || choice.frameId === void 0) return null;
	const frame = state.stack.find((candidate) => candidate.frameId === choice.frameId);
	if (frame?.kind !== "effects" || frame.effects[frame.cursor]?.kind !== "assignDamage") return null;
	return frame.vars[DAMAGE_POOL_LEFT] ?? null;
}
/** "Mission damage pool, 3 left: choose a target" / "...: deal how much?"; "N left" is left out when the pool is unreadable. */
function damagePoolTitleOf(step, left) {
	return `${left === null ? "Mission damage pool" : `Mission damage pool, ${left} left`}: ${step === "target" ? "choose a target" : "deal how much?"}`;
}
/** "Pair the cards with characters" (`pairCards`, wave 8 §3.36): the pairing model is `view/pair-cards-model.ts`. */
var PAIR_CARDS_TITLE = "Pair the cards with characters";
/** "Choose who attacks", "Choose who thwarts", "Choose who attacks or thwarts" (`chooseBasicPower`, wave 8 §3.64). */
function basicPowerTitleOf(powers) {
	const hasAttack = powers.includes("attack");
	const hasThwart = powers.includes("thwart");
	if (hasAttack && hasThwart) return "Choose who attacks or thwarts";
	return hasThwart ? "Choose who thwarts" : "Choose who attacks";
}
/** The target half of a card-instructed basic power (`chooseBasicPowerTarget`). */
var basicPowerTargetTitleOf = (power, mayDivide) => {
	const base = power === "thwart" ? "Choose a scheme to thwart" : "Choose an enemy to attack";
	return mayDivide ? `${base}, or several to divide` : base;
};
/** "Which resources paid?" (`choosePaidResources`, wave 8 row 79): the sets differ to a card reading the payment. */
var CHOOSE_PAID_RESOURCES_TITLE = "Which resources paid?";
/** "Choose what your wild counts as" (`declareWildTypes`, wave 8 §3.62): one declaration for each wild paid. */
var declareWildTypesTitleOf = (wilds) => wilds === 1 ? "Choose what your wild counts as" : `Choose what your ${numberWord(wilds)} wilds count as`;
/**
* The size of a "discard up to N cards from the top of your deck" cost (`AbilityCost.discardFromDeck` with `choose`,
* wave 8 §3.55). The engine raises it as a plain `chooseNumber` whose very next step is `payDeckDiscardChoice`, so the
* title is read off the choice's own frame ("Discard up to 3 cards from your deck"); false for any other number.
*/
function isDeckDiscardSize(state, choice) {
	if (!state || choice.frameId === null || choice.frameId === void 0) return false;
	const frame = state.stack.find((candidate) => candidate.frameId === choice.frameId);
	return frame?.kind === "effects" && frame.effects[frame.cursor + 1]?.kind === "payDeckDiscardChoice";
}
/** What a `chooseFromList` prompt asks for, by its list (docs/phase7-wave7.md §3.33). */
var CHOICE_LIST_TITLES = { cardType: "Choose a card type" };
/**
* "Where does Colossus go?" for the engine's effect-path destination question (`EffectSpec playFromHand` while a
* mission is in play, MC45 p. 5): a `chooseOption` whose every option id names a place (`playDestinationOfOption`)
* and whose `ref` is the card being played. The same words as the hand's destination bar
* (`play-destination.ts`'s `PlayDestinationChoice.prompt`). Null for any other `chooseOption`.
*/
function playDestinationTitleOf(state, options) {
	if (options.length === 0 || options.some((option) => playDestinationOfOption(option.optionId) === void 0)) return null;
	const ref = options[0].ref;
	if (state && ref.kind === "card") return `Where does ${cardName(state, ref.instanceId)} go?`;
	const named = /^Play (.+) to (?:your area|the .+)$/.exec(options[0].label);
	return named ? `Where does ${named[1]} go?` : "Where does it go?";
}
/** The end-of-phase prompt for a Forced Action that is still owed: nothing else can be done until one is used. */
var FORCED_ACTION_TITLE = "Forced Action: you must use one";
/** A target pick that moves the active counter (Breakout stage 1B, Buddy System). */
var CHOOSE_ACTIVE_VILLAIN_TITLE = "Choose the new active villain";
/**
* The design's overlay titles for every `PendingChoice.prompt` kind (`scenes/choice.ts`'s own overlay header, moved
* here so it can be unit tested the way every other view model in this file is). `orderCards`/`chooseBottomCards`
* (`reorderCards`'s three-step split, `packages/engine/src/resolve/effects-frame.ts`) share one kind family across
* several different piles — give each its own title instead of reusing one pile's for all of them, including the
* player-deck top/bottom split Global Logistics (`gmw` 16034) reorders, not just the encounter deck's.
*/
function promptTitleOf(prompt, deps, counts, state) {
	const kind = prompt.kind;
	if (kind === "discardDownToHandSize" && counts) return counts.minSelections > 0 ? `Discard at least ${counts.minSelections} (hand size ${prompt.handSize})` : "Discard any cards?";
	if (kind === "orderCards") {
		if (prompt.to === "playerDeckTop") return "Put the top of your deck back in order";
		if (prompt.to === "playerDeckBottom") return "Put the bottom of your deck back in order";
		return prompt.to === "encounterDeckBottom" ? "Put the bottom pile back in order" : "Put the top pile back in order";
	}
	if (kind === "chooseCostCards") {
		const amount = prompt.mode === "damage" ? deps.abilities[prompt.abilityId]?.cost?.damageCards?.amount : void 0;
		return costCardsPromptTitleOf(prompt.mode, amount);
	}
	if (kind === "divide") {
		const base = dividePromptTitleOf(prompt.what, prompt.amount, prompt.maxTargets);
		return prompt.eachAtLeast === void 0 ? base : `${base}, at least ${prompt.eachAtLeast} each`;
	}
	if (kind === "choosePaidResources") return CHOOSE_PAID_RESOURCES_TITLE;
	if (kind === "pairCards") return PAIR_CARDS_TITLE;
	if (kind === "chooseTarget" && prompt.slot === "assignDamage") return damagePoolTitleOf("target", counts ? damagePoolLeft(state, counts) : null);
	if (kind === "chooseNumber") {
		const left = counts ? damagePoolLeft(state, counts) : null;
		if (left !== null) return damagePoolTitleOf("amount", left);
		if (counts && isDeckDiscardSize(state, { frameId: counts.frameId ?? null })) {
			const noun = prompt.max === 1 ? "card" : "cards";
			return prompt.min <= 1 ? `Discard up to ${prompt.max} ${noun} from your deck` : `Discard ${prompt.min} to ${prompt.max} cards from your deck`;
		}
		return prompt.min === prompt.max ? `Choose a number: ${prompt.min}` : `Choose a number from ${prompt.min} to ${prompt.max}`;
	}
	if (kind === "spendResources") return prompt.formChangeCost ? formChangeCostTitleOf(prompt.requirement, prompt.formChangeCost) : spendResourcesTitleOf(prompt.requirement, prompt.distinctTypes, prompt.required === true);
	if (kind === "chooseOption" && prompt.forcedAction) return FORCED_ACTION_TITLE;
	if (kind === "chooseOption" && counts?.options) {
		const destination = playDestinationTitleOf(state, counts.options);
		if (destination) return destination;
	}
	if (kind === "chooseBasicPower") return basicPowerTitleOf(prompt.powers);
	if (kind === "chooseBasicPowerTarget") return basicPowerTargetTitleOf(prompt.power, prompt.mayDivide === true);
	if (kind === "declareWildTypes") return declareWildTypesTitleOf(prompt.wilds);
	if (kind === "chooseFromList") return CHOICE_LIST_TITLES[prompt.list];
	if (kind === "reportFact") return prompt.fact === "minutesAway" ? "On a break" : "Did you talk this phase?";
	if (kind === "choosePlayer" && prompt.slot.startsWith("costPart.")) return COST_PART_TITLES[prompt.slot.slice(9)] ?? "Who pays this cost?";
	if (kind === "choosePlayer" && prompt.cardInstanceId !== void 0 && state) return `Who controls ${cardName(state, prompt.cardInstanceId)}?`;
	if (kind === "discardRestricted") return `Discard to ${numberWord(prompt.limit)} restricted cards`;
	if (kind === "chooseTarget" && prompt.title) return Object.hasOwn(en, prompt.title) ? t(prompt.title) : prompt.title;
	if (kind === "divideEvenlyRemainder") return "Place the leftover damage";
	return {
		declareDefender: "Declare a defender",
		discardDownToHandSize: "Discard to hand size",
		mulligan: "Mulligan",
		chooseMinionToActivate: "Choose a minion to activate",
		orderEnemies: "Order the enemies",
		orderPlayers: "Order the players",
		chooseBottomCards: "Choose which cards go to the bottom",
		orderTriggers: "Order these effects",
		orderKeywords: "Choose which keyword resolves first",
		orderLoopKeywords: "Order the keywords",
		orderWhenRevealed: "Order the When Revealed abilities",
		chooseTriggers: "Trigger an ability?",
		chooseTarget: "Choose a target",
		chooseAttachmentTarget: "Choose a host",
		chooseCards: "Choose cards",
		lookAt: "Look at these cards",
		searchCollection: "Search your collection",
		chooseOption: "Choose one",
		choosePlayer: "Choose a player",
		orderSpecials: "Order these abilities",
		payForCard: "Pay for this card?",
		payForAbility: "Pay for this ability?",
		spendResources: "Spend resources?",
		discardOverAllyLimit: "Discard to your ally limit",
		discardOverPlayerSideSchemeLimit: "Discard to the player side scheme limit",
		assignIndirectDamage: "Divide this damage"
	}[kind] ?? "Choose";
}
/**
* The choice sheet's header line: "Crimson Bands of Cyttorak — Special:
* choose a target", "Doctor Strange: choose a target", "Campaign setup:
* choose cards" for a choice a setup instruction raises
* (`choiceInstructionOf`), or `genericTitle` unchanged when nothing can be
* traced back at all — the sheet's own previous, anonymous title, never
* blanked out.
*
* `genericTitle` is `scenes/choice.ts`'s own `promptTitle(choice.prompt.kind)`
* ("Choose a target", "Pay for this ability?", …): this module adds *who's
* asking* in front of it rather than re-wording what it already says, so a
* prompt kind this module doesn't specially recognize still reads sensibly.
*/
function choiceHeaderText(state, choice, deps, genericTitleIn) {
	if (choice.prompt.kind === "chooseOption" && choice.prompt.forcedAction) return genericTitleIn;
	const genericTitle = choosesActiveVillain(state, choice, deps) ? CHOOSE_ACTIVE_VILLAIN_TITLE : genericTitleIn;
	const source = choiceSourceOf(state, choice);
	const instruction = source ? null : choiceInstructionOf(state, choice);
	let named;
	if (source) named = source.abilityId ? abilityLabelOf(state, source.instanceId, source.abilityId, deps) : cardName(state, source.instanceId);
	else if (instruction) {
		const question = setupPlayerQuestionFor(instruction, choice.prompt);
		if (question) return question;
		const optionQuestion = setupOptionQuestionFor(instruction, choice.prompt, choice.options);
		if (optionQuestion) return optionQuestion;
		named = instructionHeaderName(instruction);
	} else return genericTitle;
	return `${named}: ${genericTitle.charAt(0).toLowerCase()}${genericTitle.slice(1)}`;
}
/**
* The deck every option of a card pick sits in, named for the title ("the encounter deck", "your deck", "Tigra's
* deck"), or null when the options are not all cards of one deck. The pick is the same whether the cards are the whole
* deck (a search) or its top few (a look), so the words say only where they are.
*/
function pickedFromDeck(state, choice) {
	if (choice.prompt.kind !== "chooseCards" || choice.options.length === 0) return null;
	let found = null;
	for (const option of choice.options) {
		if (option.ref.kind === "facedownCard") {
			const here = `${seatFormName(state, option.ref.ownerId)}'s hand`;
			if (found !== null && found !== here) return null;
			found = here;
			continue;
		}
		if (option.ref.kind !== "card") return null;
		const zone = locateCard(state, option.ref.instanceId);
		let here = null;
		if (zone?.kind === "encounterDeck") here = "the encounter deck";
		else if (zone?.kind === "deck") here = zone.playerId === choice.playerId ? "your deck" : `${seatFormName(state, zone.playerId)}'s deck`;
		if (here === null || found !== null && found !== here) return null;
		found = here;
	}
	return found;
}
/** `orderLoopKeywords`' subtitle: why the first player is ordering keywords at all. */
var LOOP_KEYWORDS_SUBTITLE = "These minions entered play together: pick the order";
/**
* The sheet's header as two lines. A card pick out of a deck is titled by what the player is doing ("Choose cards from
* the encounter deck") with the card or setup instruction that asks as the subtitle, rather than "Iron Man: choose
* cards", which read as if Iron Man were the one choosing. Every other choice keeps 's one line,
* which already leads with its source, and has no subtitle.
*/
function choiceHeaderOf(state, choice, deps, genericTitle) {
	if (choice.prompt.kind === "orderLoopKeywords") return {
		title: choiceHeaderText(state, choice, deps, genericTitle),
		subtitle: LOOP_KEYWORDS_SUBTITLE
	};
	const deck = pickedFromDeck(state, choice);
	if (deck === null) return {
		title: choiceHeaderText(state, choice, deps, genericTitle),
		subtitle: null
	};
	const source = choiceSourceOf(state, choice);
	const instruction = source ? null : choiceInstructionOf(state, choice);
	const subtitle = source ? source.abilityId ? abilityLabelOf(state, source.instanceId, source.abilityId, deps) : cardName(state, source.instanceId) : instruction ? instructionHeaderName(instruction) : null;
	return {
		title: `Choose cards from ${deck}`,
		subtitle
	};
}
/**
* The count line under the end-of-phase discard's title. A bare "select 2–7" reads as a range of how many to discard
* that the player must hit; the rule is a floor (RRG 1.8 "End of Player Phase", p. 18: "may discard any number ... and
* must discard down to their hand size"), so the line says "at least" and that more may go. Null for any other prompt.
*/
function discardCountNoteOf(prompt, counts) {
	if (prompt.kind !== "discardDownToHandSize") return null;
	if (counts.minSelections <= 0) return "select any number to discard";
	const more = counts.maxSelections > counts.minSelections ? " · you may discard more" : "";
	return `select at least ${counts.minSelections}${more}`;
}
/** True when `node`, anywhere in an ability's effect tree, is a `setActiveVillain` that reads the answer bound to `slot`. */
function setsActiveVillainFrom(node, slot) {
	if (Array.isArray(node)) return node.some((child) => setsActiveVillainFrom(child, slot));
	if (typeof node !== "object" || node === null) return false;
	const record = node;
	const villain = record.villain;
	if (record.kind === "setActiveVillain" && villain?.kind === "slot" && villain.slot === slot) return true;
	return Object.values(record).some((child) => setsActiveVillainFrom(child, slot));
}
/**
* True when a `chooseTarget` is the pick that decides the new active villain (Breakout's stage 1B, Buddy System): the
* asking card's ability moves the active counter to whatever this slot was answered with. Read off the ability's own
* effects, so the prompt can say so without the client knowing any card.
*/
function choosesActiveVillain(state, choice, deps) {
	const prompt = choice.prompt;
	if (prompt.kind !== "chooseTarget") return false;
	const source = choiceSourceOf(state, choice);
	if (!source) return false;
	return (source.abilityId ? [source.abilityId] : activeAbilityRefs(state, source.instanceId, deps).map((ref) => ref.id)).some((id) => setsActiveVillainFrom(deps.abilities[id], prompt.slot));
}
// src/view/choice-source-panel.ts
/**
* A source-card panel for a specific, already-known instance — the shape `choiceSourcePanelOf` returns, built
* directly rather than traced back through `choiceSourceOf`. The villain-phase inline interrupt uses this for the
* enemy actually activating (`ActivationBeat.enemyInstanceId`, which it already tracks beat by beat), because that
* is a more precise answer to "what is this window about" than a `window` `StackFrame`'s own candidate — which
* names one of the player's *own* interruptible cards, not the thing being interrupted (see `choice-source.ts`'s
* own "KNOWN GAP" for why the frame can't yet say more).
*/
function sourceCardPanelFor(state, instanceId, perspectiveId, deps, abilityLine = null, abilityId = null) {
	const model = inspectModel(state, instanceId, null, perspectiveId, deps, { face: abilityFaceOf(state, instanceId, abilityId) });
	const trigger = abilityId ? deps.abilities[abilityId]?.trigger : void 0;
	return {
		instanceId,
		art: model.art,
		name: model.name,
		typeLine: model.typeLine,
		rulesText: trigger ? abilityFirst(model.rulesText, triggerLabel(trigger)) : model.rulesText,
		abilityLine
	};
}
/**
* The card's rules text with the ability being offered first. A card prints several abilities (Jean Grey's Setup, then
* her Response), and a sheet that has room for a line or two used to show the Setup and clip the Response that was the
* whole question. The paragraph that starts with the trigger's own keyword ("Response:", "Forced Interrupt:") moves to
* the top; if that does not pick out exactly one paragraph the text is left as printed (never a guess).
*/
function abilityFirst(rulesText, triggerName) {
	const paragraphs = rulesText.split(/\n+/);
	if (paragraphs.length < 2) return rulesText;
	const keyword = triggerName.replace(/^(Hero|Alter-Ego) /, "").toLowerCase();
	const starts = (paragraph) => {
		const head = paragraph.replace(/^[^A-Za-z]+/, "").toLowerCase();
		const named = head.match(/^[^:]{1,40}?\s[-\u2013\u2014]\s+/);
		const rest = (named ? head.slice(named[0].length) : head).replace(/^(hero|alter-ego) /, "");
		return rest.startsWith(keyword) && /^[:\s(]|^$/.test(rest.slice(keyword.length));
	};
	const matches = paragraphs.flatMap((paragraph, index) => starts(paragraph) ? [index] : []);
	const [only] = matches;
	if (matches.length !== 1 || only === void 0 || only === 0) return rulesText;
	return [paragraphs[only], ...paragraphs.filter((_, index) => index !== only)].join("\n");
}
/**
* The pending choice's own source card, panel-ready. Null exactly when `choiceSourceOf` is — a phase-owned choice
* with no single source (a mulligan, discard to hand size).
*/
function choiceSourcePanelOf(state, choice, perspectiveId, deps) {
	const source = choiceSourceOf(state, choice);
	if (!source) return null;
	return sourceCardPanelFor(state, source.instanceId, perspectiveId, deps, abilityLineFor(state, choice, source, deps), source.abilityId);
}
/**
* "Paying 2 for Backflip" when the prompt itself is the payment (`payForCard`/`payForAbility` already carry their
* own `cost` — full fidelity, straight off the engine, same as `choice-source.ts`'s own header text). Otherwise,
* when the traced-back card's one active ability is known, its structural trigger header ("Response", "Forced
* Interrupt", …), plus the card's own printed sub-ability label when it has one ("Response — Discard"). Null
* otherwise — never an invented description of what the ability *does*.
*/
function abilityLineFor(state, choice, source, deps) {
	const { prompt } = choice;
	if ((prompt.kind === "payForCard" || prompt.kind === "payForAbility") && prompt.instanceId === source.instanceId) return `Paying ${prompt.cost} for ${abilityDisplayName(state, source.instanceId, prompt.abilityId, deps)}`;
	if (!source.abilityId) return null;
	const keyword = keywordAbilityLabel(source.abilityId);
	if (keyword) return keyword;
	const trigger = deps.abilities[source.abilityId]?.trigger;
	if (!trigger) return null;
	const printed = activeAbilityRefs(state, source.instanceId).find((ref) => ref.id === source.abilityId)?.label;
	return printed ? `${triggerLabel(trigger)} — ${printed}` : triggerLabel(trigger);
}
/** The name to put after "Paying N for …": the card's own printed sub-ability label, else its structural trigger header, else just the card's name. */
function abilityDisplayName(state, instanceId, abilityId, deps) {
	const printed = activeAbilityRefs(state, instanceId).find((ref) => ref.id === abilityId)?.label;
	if (printed) return printed;
	const keyword = keywordAbilityLabel(abilityId);
	if (keyword) return keyword;
	const trigger = deps.abilities[abilityId]?.trigger;
	return trigger ? triggerLabel(trigger) : cardName(state, instanceId);
}
// src/view/trigger-event-words.ts
/**
* A player-readable noun phrase for every event kind the engine can put on the stack (`StackEntry.eventKind`), for the
* stack panel's "Response window — <phrase>" rows. A `Record` over the engine's own union, so a new kind that has no
* words fails the typecheck rather than reaching the screen as a camelCase id (wave 7 QA: "Response window —
* enemyAttack").
*/
var TRIGGER_EVENT_WORDS = {
	dealDamage: "damage",
	healDamage: "healing",
	placeThreat: "threat placed",
	removeThreat: "threat removed",
	attack: "an attack",
	thwart: "a thwart",
	defended: "a defense",
	enemyAttack: "an enemy attack",
	enemyAttackDamageStep: "an enemy attack about to deal its damage",
	enemyScheme: "an enemy scheme",
	boostCardBeingGiven: "a boost card about to be given",
	encounterCardBeingRevealed: "an encounter card about to be revealed",
	boostCardTurningFaceup: "a boost card about to be turned up",
	boostCardGiven: "a boost card given to an enemy",
	boostCardTurnedFaceup: "a boost card turned up",
	enemyAttacksEnemy: "an enemy attacking an enemy",
	characterAttacked: "a character attacked",
	cardEntersPlay: "a card entering play",
	cardPlayed: "a card played",
	cardBeingPlayed: "a card being played",
	cardRevealed: "a card revealed",
	encounterCardResolved: "an encounter card resolved",
	resourcesSpent: "resources spent",
	resourcesGenerated: "resources generated",
	characterDefeated: "a character defeated",
	encounterCardRevealing: "an encounter card being revealed",
	schemeDefeated: "a scheme defeated",
	villainStageAdvanced: "the villain's next stage",
	mainSchemeAdvanced: "the main scheme advancing",
	mainSchemeCompleted: "the main scheme completed",
	deckRanOut: "a deck running out",
	countersRemoved: "counters removed",
	countersPlaced: "counters placed",
	statusDiscarded: "a status discarded",
	statusPlaced: "a status placed",
	statusBeingGiven: "a status about to be given",
	hitPointsReset: "hit points reset",
	cardAttached: "a card attached",
	cardUnattached: "a card removed from a card",
	keywordIgnored: "a keyword ignored",
	villainSwapped: "the villain swapped",
	mainSchemeCompleting: "the main scheme completing",
	mainSchemeTurnsToB: "the main scheme turning to its B side",
	accelerationTokenPlaced: "an acceleration token placed",
	encounterCardFromPlayerDeck: "an encounter card from a player deck",
	cardEntersHand: "a card entering a hand",
	encounterCardDealt: "an encounter card dealt",
	encounterCardBeingDealt: "an encounter card about to be dealt",
	cardBeingTucked: "a card about to be tucked",
	cardBeingDiscarded: "a card about to be discarded",
	tuckedCardDiscarded: "a tucked card discarded",
	cardDiscardedFromDeck: "a card discarded from a deck",
	cardDiscardedFromHand: "a card discarded from a hand",
	cardLeavesPlay: "a card leaving play",
	boostCardResolved: "a boost card resolved",
	enemyActivating: "an enemy activating",
	boostIconsCounting: "boost icons counted",
	basicPowerUsed: "a basic power used",
	basicPowerUsing: "a basic power being used",
	basicRecovery: "a recovery",
	characterWouldAct: "a character about to attack or thwart",
	cardReadying: "a card readying",
	cardReadied: "a card readied",
	turnStarted: "a turn starting",
	minionEngaged: "a minion engaging",
	turnEnding: "a turn ending",
	surgeResolving: "a surge",
	optionChoosing: "an option chosen",
	abilityResolved: "an ability resolved",
	momentRaised: "an ability resolved",
	cardFlipped: "a card flipped",
	cardPutIntoScenarioArea: "a card put into a scenario area",
	formChanged: "a form change",
	formChanging: "a form change",
	playerPhaseEnded: "the player phase ending",
	endPhaseCardsReadied: "cards readying at the end of the player phase",
	villainPhaseEnded: "the villain phase ending",
	phaseBeginning: "a phase beginning",
	phaseEnding: "a phase ending",
	villainStepResolved: "a villain step resolved",
	villainStepStarting: "a villain step starting",
	discardRedirected: "a discard redirected",
	damagePrevented: "damage prevented"
};
/** The words for one event kind. */
function triggerEventWords(kind) {
	return TRIGGER_EVENT_WORDS[kind];
}
// src/view/trigger-window-context.ts
/**
* What an optional interrupt or response window is about, in plain words.
*
* A `chooseTriggers` sheet used to open as "JENNIFER WALTERS - I OBJECT!: TRIGGER AN ABILITY?" with a card and two
* buttons: nothing said that Defense Network was placing threat, or why a scheme was being revealed during setup.
* This reads the prompt's own `TriggerEvent`, the stack and the step, so the sheet can say what is about to happen
* (an interrupt) or what just happened (a response), why now, and what saying yes does. Every word is the event's
* fields, a card's name, or the ability's own printed text; nothing is invented.
*/
var count = (n, word) => `${n} ${word}`;
/** "you" for the viewer's own identity card, else the card's name. */
function characterName(state, id, viewer) {
	const me = getPlayer(state, viewer);
	if (me && me.identity.instanceId === id) return {
		name: "you",
		you: true
	};
	return {
		name: cardName(state, id),
		you: false
	};
}
function playerRef(state, id, viewer) {
	return id === viewer ? "you" : playerName(state, id);
}
/** The headline for one event. An interrupt reads "is about to", a response the past tense. */
function triggerHeadlineOf(state, event, timing, viewer) {
	const before = timing === "interrupt";
	switch (event.kind) {
		case "placeThreat": {
			const scheme = cardName(state, event.schemeInstanceId);
			return before ? `${scheme} is about to get ${count(event.amount, "threat")}` : `${scheme} got ${count(event.amount, "threat")}`;
		}
		case "removeThreat": {
			const scheme = cardName(state, event.schemeInstanceId);
			return before ? `${scheme} is about to lose ${count(event.amount, "threat")}` : `${scheme} lost ${count(event.amount, "threat")}`;
		}
		case "dealDamage": {
			const target = characterName(state, event.targetInstanceId, viewer);
			const amount = before ? event.amount : event.taken ?? event.amount;
			if (before) return `${target.you ? "You are" : `${target.name} is`} about to take ${count(amount, "damage")}`;
			return `${target.you ? "You" : target.name} took ${count(amount, "damage")}`;
		}
		case "enemyAttack": {
			const enemy = cardName(state, event.enemyInstanceId);
			const against = playerRef(state, event.attackedPlayerId, viewer);
			return before ? `${enemy} is about to attack ${against}` : `${enemy} attacked ${against}`;
		}
		case "enemyScheme": {
			const enemy = cardName(state, event.enemyInstanceId);
			return before ? `${enemy} is about to scheme` : `${enemy} schemed`;
		}
		case "cardRevealed": return before ? `${cardName(state, event.instanceId)} is about to be revealed` : `${cardName(state, event.instanceId)} was revealed`;
		case "encounterCardRevealing": return `${cardName(state, event.instanceId)} is about to be revealed`;
		case "encounterCardBeingRevealed": return "A facedown encounter card is about to be revealed";
		case "cardEntersPlay": return before ? `${cardName(state, event.instanceId)} is about to enter play` : `${cardName(state, event.instanceId)} entered play`;
		case "characterDefeated": {
			const who = characterName(state, event.instanceId, viewer);
			const name = who.you ? "You" : who.name;
			return before ? `${name} ${who.you ? "are" : "is"} about to be defeated` : `${name} ${who.you ? "were" : "was"} defeated`;
		}
		case "cardPlayed": return `${cardName(state, event.instanceId)} was played`;
		case "cardBeingPlayed": return `${cardName(state, event.instanceId)} is about to be played`;
		case "attack": {
			const attacker = cardName(state, event.attackerInstanceId);
			return before ? `${attacker} is about to attack` : `${attacker} attacked`;
		}
		case "cardDiscardedFromDeck": return `${cardName(state, event.instanceId)} was discarded from the top of ${event.playerId === null ? "the encounter deck" : event.playerId === viewer ? "your deck" : `${playerName(state, event.playerId)}'s deck`}${event.sourceInstanceId === null ? "" : ` by ${cardName(state, event.sourceInstanceId)}`}`;
		case "cardDiscardedFromHand": return `${cardName(state, event.instanceId)} was discarded from ${event.playerId === viewer ? "your hand" : `${playerName(state, event.playerId)}'s hand`}${event.sourceInstanceId === null ? "" : ` by ${cardName(state, event.sourceInstanceId)}`}`;
		case "boostCardTurnedFaceup": {
			const boost = cardName(state, event.boostInstanceId);
			const icons = count(event.boostIcons, event.boostIcons === 1 ? "boost icon" : "boost icons");
			return before ? `${boost} is being turned up as a boost card (${icons})` : `${boost} was turned up as a boost card (${icons})`;
		}
		case "boostCardTurningFaceup": return before ? "A facedown boost card is about to be turned up" : "A boost card was turned up";
		case "thwart": {
			const thwarter = cardName(state, event.thwarterInstanceId);
			return before ? `${thwarter} is about to thwart` : `${thwarter} thwarted`;
		}
		case "formChanging":
		case "formChanged": {
			const who = playerRef(state, event.playerId, viewer);
			const Who = who === "you" ? "You" : who;
			const face = formChangeTarget(state, event);
			if (before) return `${Who} ${who === "you" ? "are" : "is"} about to change to ${face}`;
			return `${Who} changed to ${face}`;
		}
		default: {
			const words = triggerEventWords(event.kind);
			return before ? `About to happen: ${words}` : `Just happened: ${words}`;
		}
	}
}
/** What a form change changes to: the named hero face of an identity with several, an additional form's name. */
function formChangeTarget(state, event) {
	if (event.kind === "formChanged" && event.change === "additional") {
		if (!event.formName) return "another form";
		return event.formType ? `${event.formName} ${event.formType} form` : event.formName;
	}
	if (event.to === "alterEgo") return "alter-ego form";
	const seat = getPlayer(state, event.playerId);
	const identity = seat ? cardOf(state, seat.identity.instanceId) : void 0;
	if (identity?.type !== "hero_identity" || (identity.additionalHeroForms ?? []).length === 0) return "hero form";
	const index = event.kind === "formChanging" ? event.heroFormIndex : event.toHeroForm ?? 0;
	return heroFaceNameAt(identity, index) ?? "hero form";
}
/** The card whose reveal is running, innermost first: its When Revealed (or setup reveal) is what is resolving. */
function revealingCard(state) {
	for (let i = state.stack.length - 1; i >= 0; i--) {
		const frame = state.stack[i];
		if (frame.kind === "reveal" && frame.stage === "faceup") continue;
		if (frame.kind === "reveal" && !frame.whenRevealedCancelled && !frame.effectsCancelled) return frame.instanceId;
	}
	return null;
}
var DOING = {
	placeThreat: "places threat",
	removeThreat: "removes threat",
	dealDamage: "deals damage",
	enemyAttack: "makes an attack",
	enemyScheme: "schemes",
	cardEntersPlay: "puts a card into play"
};
var VILLAIN_STEP_WORDS = {
	placeThreat: "the main scheme gets its threat",
	enemyActivations: "enemies are activating"
};
/** Where the game is, when the event is not plain play. */
function triggerWhyNowOf(state, event) {
	const settingUp = state.step.phase === "setup";
	const revealed = revealingCard(state);
	if (revealed) {
		const doing = DOING[event.kind];
		const tail = doing ? `, and its When Revealed ${doing}` : ", and its When Revealed is resolving";
		const what = `${cardName(state, revealed)} was revealed${settingUp ? " as a setup card" : ""}${tail}`;
		return settingUp ? `Setting up: ${what}` : what;
	}
	if (settingUp) return "Setting up the table";
	if (state.step.phase === "villain") {
		const words = VILLAIN_STEP_WORDS[state.step.kind];
		return words ? `Villain phase: ${words}` : "Villain phase";
	}
	return null;
}
/**
* "Use I Object! to prevent 1 of that threat (once per round)" from the ability's own printed paragraph: the quoted
* name, the trigger keyword and the "When ... ," condition come off the front. A paragraph that does not take that
* shape is shown whole after the name rather than guessed at.
*/
function effectLineOf(name, paragraph) {
	let text = paragraph.trim();
	const named = text.match(/^["\u201c]?([^"\u201d\u2014\u2013]{1,40}?)["\u201d]?\s*[-\u2013\u2014]\s*(?=(?:Hero |Alter-Ego )?(?:Forced )?(?:Interrupt|Response)\b)/i);
	let shown = name;
	if (named) {
		shown = named[1].trim();
		text = text.slice(named[0].length);
	}
	text = text.replace(/^(?:Hero |Alter-Ego )?(?:Forced )?(?:Interrupt|Response)\s*:\s*/i, "");
	const rest = text.replace(/^(?:When|After|If)\b[^,]*,\s*/i, "");
	const tidy = (s) => s.replace(/\.\s*\(Limit ([^)]*?)\.?\)\s*$/i, " ($1)").replace(/\.$/, "").trim();
	if (rest !== text && /^[a-z]/.test(rest)) return `Use ${shown} to ${tidy(rest)}`;
	return `Use ${shown}: ${tidy(text)}`;
}
/**
* A response that takes a card away after a mission attempt discarded it from a deck (Digging Deep to hand): the card
* no longer counts for the attempt (ruling April 30, 2026 - Ruling 4, answer 1), which the card text does not say. Any
* other deck discard keeps counting a card taken away (Jackpot! shuffled back still counts for Luck Be a Lady;
* docs/phase7-wave7.md §4.1 Q32 = A), so nothing is said there. The attempt's set is marked `takenAwayNotCounted`.
*/
function deckDiscardWarningOf(state, event) {
	if (event.kind !== "cardDiscardedFromDeck" || event.at !== "discard") return null;
	const source = event.sourceInstanceId;
	if (source === null || source === event.instanceId) return null;
	if (!(state.deckDiscardWindows ?? []).some((window) => window.discards.some((d) => d.instanceId === event.instanceId && d.boundOn?.takenAwayNotCounted === true))) return null;
	return `Heads up: if ${cardName(state, event.instanceId)} leaves the discard pile, it won't count for ${cardName(state, source)}. Decline to keep it counted.`;
}
/**
* The triggering conditions a `chooseTriggers` choice's options answer, each once, in the order they happened. A
* sentence's held responses open one window for all of the sentence's conditions (RRG 1.8 "Triggering Condition",
* p. 45; `resolve/sentence-hold.ts`), and the prompt's own `event` is only the last of them: a form change's Response
* offered after Gamma Blast's attack answers the form change, not the attack. The window's frame says which condition
* each offered ability answers (`TriggerCandidate.sharedEvent`); without the frame (a beat read back after the window
* closed), the prompt's event stands.
*/
function answeredEventsOf(state, choice) {
	const { prompt } = choice;
	if (prompt.kind !== "chooseTriggers") return [];
	const frame = state.stack.find((f) => f.frameId === choice.frameId);
	if (!frame || frame.kind !== "window" || !frame.alsoEvents?.length) return [prompt.event];
	const answered = /* @__PURE__ */ new Set();
	const last = frame.alsoEvents.length;
	for (const option of choice.options) {
		const { ref } = option;
		if (ref.kind !== "ability") continue;
		for (const candidate of frame.pending) {
			if (candidate.instanceId !== ref.instanceId || candidate.abilityId !== ref.abilityId) continue;
			answered.add(candidate.sharedEvent ? candidate.sharedEvent.index : last);
		}
	}
	if (answered.size === 0) return [prompt.event];
	return [...answered].sort((a, b) => a - b).map((index) => frame.alsoEvents[index] ?? frame.event);
}
/**
* The headline for a `chooseTriggers` choice: the condition its options answer, or each of them in turn when they
* answer several ("You changed to Hulk form, then you attacked Rhino").
*/
function triggerChoiceHeadlineOf(state, choice, timing, viewer) {
	const lines = answeredEventsOf(state, choice).map((event) => triggerHeadlineOf(state, event, timing, viewer));
	return lines.filter((line, index) => lines.indexOf(line) === index).map((line, index) => index === 0 ? line : line.replace(/^(You|Just happened|About to happen)\b/, (lead) => lead.toLowerCase())).join(", then ");
}
/**
* True while a sentence's combined response window offers its early round (`Frame<"window">.earlyOptional`): optional
* responses to the conditions no forced response answers, ahead of the forced ones (RRG 1.8 p. 5, p. 20, p. 45). One
* declined there is offered again once the forced responses have resolved, so declining is "Not now", not "Decline".
*/
function offeredAgainLater(state, choice) {
	if (choice.prompt.kind !== "chooseTriggers") return false;
	const frame = state.stack.find((f) => f.frameId === choice.frameId);
	return frame?.kind === "window" && frame.earlyOptional === "offering";
}
/** The decline button's label for a choice: "Not now" for the early round of a combined window, else "Decline". */
function declineLabelOf(state, choice) {
	return state && offeredAgainLater(state, choice) ? "Not now" : "Decline";
}
/**
* The context for a `chooseTriggers` prompt, or null for any other prompt. `effects` has one line per distinct
* offered ability.
*/
function triggerWindowContextOf(state, choice, viewer, deps) {
	const { prompt } = choice;
	if (prompt.kind !== "chooseTriggers") return null;
	const effects = [];
	for (const option of choice.options) {
		const { ref } = option;
		if (ref.kind !== "ability") continue;
		const panel = sourceCardPanelFor(state, ref.instanceId, viewer, deps, null, ref.abilityId);
		const trigger = deps.abilities[ref.abilityId]?.trigger;
		const ordered = abilityFirst(panel.rulesText, trigger ? triggerLabel(trigger) : "");
		const line = effectLineOf(faceUpName(state, ref.instanceId), ordered.split(/\n+/)[0] ?? ordered);
		if (!effects.includes(line)) effects.push(line);
	}
	const answered = answeredEventsOf(state, choice);
	return {
		headline: triggerChoiceHeadlineOf(state, choice, prompt.timing, viewer),
		whyNow: triggerWhyNowOf(state, answered[0] ?? prompt.event),
		effects,
		warning: prompt.timing === "response" ? answered.map((event) => deckDiscardWarningOf(state, event)).find((line) => line !== null) ?? null : null,
		later: offeredAgainLater(state, choice) ? "Not now: you'll be offered these again after the forced responses resolve. Pick one now to use it first." : null
	};
}
// src/view/villain-walkthrough.ts
/** The engine's own villain-phase steps, in RRG order. */
var VILLAIN_STEPS = [
	"placeThreat",
	"enemyActivations",
	"dealEncounterCards",
	"revealEncounterCards",
	"passFirstPlayer"
];
var STEP_TITLES = {
	placeThreat: "Place threat",
	enemyActivations: "Villain and minions activate",
	dealEncounterCards: "Deal encounter cards",
	revealEncounterCards: "Reveal encounter cards",
	passFirstPlayer: "Pass the first player token"
};
/** The window a pending choice is in: its own `prompt.timing` when it has one, else the interrupt the screen opened for. */
function windowTimingOf(choice) {
	return ("timing" in choice.prompt ? choice.prompt.timing : void 0) === "response" ? "response" : "interrupt";
}
/**
* "Your interrupt window" / "Your response window", as the overlay heads the inline panel. With more than one seat
* playing, the seat is named first ("She-Hulk — Your interrupt window"): on a shared screen "your" is whoever holds it.
*/
var windowTitleOf = (timing, seat = null) => seat ? `${seat} — Your ${timing} window` : `Your ${timing} window`;
/** The seat an event names itself as belonging to, if it does. */
var seatOfEvent = (event) => {
	if ("playerId" in event && typeof event.playerId === "string") return event.playerId;
	if ("controllerId" in event && typeof event.controllerId === "string") return event.controllerId;
	return null;
};
var emptyEncounterTracking = () => ({
	dealt: [],
	revealed: [],
	current: null
});
/** Whether the screen, `shown` beats into the phase, has got as far as dealing this card (issue #386). */
var dealtByBeat = (card, shown) => card.atBeat === void 0 || card.atBeat < shown;
/**
* A walkthrough for a villain phase that opens after the cards a surge dealt earlier (in the player phase, where the
* engine deals the card facedown until the phase's reveal step): seeded with the log's marks so their reveal beats read
* "(from surge)" as the log's lines do.
*/
var walkthroughSeededFrom = (round, surgeDealt, dealtBefore) => ({
	...emptyWalkthrough(round),
	...surgeDealt && surgeDealt.length > 0 ? { surgeDealt: [...surgeDealt] } : {},
	...dealtBefore && dealtBefore.length > 0 ? { dealtBefore: [...dealtBefore] } : {}
});
var emptyWalkthrough = (round) => ({
	round,
	encounter: emptyEncounterTracking(),
	tables: [],
	steps: VILLAIN_STEPS.map((kind, index) => ({
		kind,
		number: index + 1,
		title: STEP_TITLES[kind],
		beats: [],
		status: "pending"
	})),
	activeStep: null,
	pausedAt: null,
	complete: false,
	nextBeatId: 1,
	activation: null
});
/**
* Folds one command's events onto the walkthrough. Events from outside the
* villain phase are ignored, so the Board scene can hand it every update
* without first deciding which phase it is in.
*/
function appendWalkthrough(current, events, state, viewer, deps, states = []) {
	let working = current;
	let tables = [...working.tables];
	const stateAt = new Map(states.map((entry) => [entry.at, entry.state]));
	let beats = working.steps.map((step) => [...step.beats]);
	let activeIndex = working.activeStep === null ? -1 : working.activeStep - 1;
	let pausedAt = working.pausedAt;
	let nextBeatId = working.nextBeatId;
	let complete = working.complete;
	let activation = working.activation;
	/** Set when an event starts an activation, and stamped on the next beat pushed (an event with no wording pushes none). */
	let startsActivation = false;
	let dealt = [...working.encounter.dealt];
	let revealed = [...working.encounter.revealed];
	let surged = [...working.encounter.surged ?? []];
	let surgedAt = [...working.encounter.surgedAt ?? []];
	let surgeRevealedIds = [...working.encounter.surgeRevealed ?? []];
	let carriedIn = [...working.encounter.dealtBefore ?? []];
	const surgeDealt = [...working.surgeDealt ?? []];
	const dealtBefore = [...working.dealtBefore ?? []];
	const unmark = (id) => {
		const i = surgeDealt.indexOf(id);
		if (i >= 0) surgeDealt.splice(i, 1);
		const j = dealtBefore.findIndex((card) => card.instanceId === id);
		if (j >= 0) dealtBefore.splice(j, 1);
	};
	/**
	* The round this phase belongs to, frozen when the phase starts.
	*
	* It cannot simply track `roundStarted`, because the engine can hand over a
	* whole villain phase *and* the start of the next round in one command: round
	* 1's villain phase arrives alongside `roundStarted(2)`, and reading the last
	* one seen labels it "Round 2". Nor can it read `state.round`, which is the
	* state *after* the command and has already moved on for the same reason.
	* So: start from the round the command began in (the post-command round, less
	* the rounds this command started), follow `roundStarted` as the events walk
	* past, and freeze at the moment the phase opens.
	*/
	let round = working.round;
	let liveRound = state.round - events.reduce((n, event) => n + (event.type === "roundStarted" ? 1 : 0), 0);
	/** The activation in hand is `enemyId`'s and has not resolved yet: the next event about that enemy belongs to it. */
	const ongoing = (enemyId) => activation !== null && activation.enemyInstanceId === enemyId && activation.resolved === null;
	/** Inside the five steps: recording beats. Outside them, events are ignored. */
	const inPhase = () => activeIndex >= 0 && !complete;
	const beatCount = () => beats.reduce((sum, step) => sum + step.length, 0);
	/**
	* Keeps the state event `at` left, if the host recorded one, against the beats pushed so far: it goes up with the
	* next beat (this event's own, when it has wording). Of several events before one beat, the last one's state wins.
	* The phase's opening is kept apart (`atBeat` -1): it is the table before anything of the phase was shown.
	*/
	const noteTable = (at, opening = false) => {
		const game = stateAt.get(at);
		if (!game) return;
		const atBeat = opening ? -1 : beatCount();
		if (tables.at(-1)?.atBeat === atBeat) tables[tables.length - 1] = {
			atBeat,
			game
		};
		else tables.push({
			atBeat,
			game
		});
	};
	const push = (text, pause, event) => {
		if (!inPhase()) return;
		const revealing = activeIndex === VILLAIN_STEPS.indexOf("revealEncounterCards") ? revealed.at(-1) : void 0;
		beats[activeIndex].push({
			id: `beat-${nextBeatId++}`,
			text,
			pause,
			activation,
			encounterInstanceId: revealing?.instanceId ?? null,
			...event ? {
				eventType: event.type,
				seatId: seatOfEvent(event)
			} : {},
			...startsActivation ? { startsActivation: true } : {},
			...event?.type === "damageDealt" && event.retaliate ? { retaliate: true } : {},
			...event?.type === "activeVillainChanged" ? { activeChange: {
				from: event.from,
				to: event.to,
				reason: event.reason,
				via: revealing?.instanceId ?? null
			} } : {}
		});
	};
	for (const [at, event] of events.entries()) {
		if (event.type === "encounterCardDealt") {
			unmark(event.instanceId);
			if (event.source === "surge") surgeDealt.push(event.instanceId);
			else if (keepsDealtBefore(event.source)) dealtBefore.push({
				instanceId: event.instanceId,
				playerId: event.playerId,
				source: event.source
			});
		}
		if (event.type === "cardMoved" && (event.to.kind === "encounterDiscard" || event.to.kind === "encounterDeck")) {
			unmark(event.instanceId);
			const left = event.instanceId;
			carriedIn = carriedIn.filter((card) => card.instanceId !== left);
		}
		const surgeRevealed = event.type === "encounterCardRevealed" && surgeDealt.includes(event.instanceId);
		if (event.type === "encounterCardRevealed") unmark(event.instanceId);
		if (event.type === "roundStarted") {
			liveRound = event.round;
			continue;
		}
		if (event.type === "stepChanged") {
			if (event.to.phase !== "villain") {
				if (inPhase()) complete = true;
				continue;
			}
			const stepIndex = VILLAIN_STEPS.indexOf(event.to.kind);
			if (stepIndex < 0) {
				if (inPhase()) complete = true;
				continue;
			}
			const opening = !inPhase();
			if (opening) {
				round = liveRound;
				working = {
					...emptyWalkthrough(round),
					nextBeatId
				};
				beats = working.steps.map(() => []);
				complete = false;
				pausedAt = null;
				activation = null;
				dealt = [];
				revealed = [];
				surged = [];
				surgedAt = [];
				surgeRevealedIds = [];
				carriedIn = [...dealtBefore];
				tables = [];
			}
			activeIndex = stepIndex;
			noteTable(at, opening);
			if (stepIndex !== VILLAIN_STEPS.indexOf("enemyActivations")) activation = null;
			continue;
		}
		if (!inPhase()) continue;
		noteTable(at);
		if (event.type === "choiceRequested") {
			const pause = pauseFor(event.choice, state, viewer, activation);
			pausedAt = pause;
			push(pause.label, pause);
			continue;
		}
		if (event.type === "choiceResolved") {
			pausedAt = null;
			continue;
		}
		switch (event.type) {
			case "cardMoved":
				if (event.to.kind === "dealtEncounter") dealt.push({
					instanceId: event.instanceId,
					playerId: event.to.playerId,
					duringReveal: activeIndex >= VILLAIN_STEPS.indexOf("revealEncounterCards"),
					atBeat: beatCount()
				});
				break;
			case "encounterCardDealt":
				if (event.source === "surge") {
					let at = dealt.length - 1;
					while (at >= 0 && dealt[at].instanceId !== event.instanceId) at--;
					if (at >= 0) dealt[at] = {
						...dealt[at],
						fromSurge: true
					};
				}
				break;
			case "surgeTriggered":
				surged.push(event.instanceId);
				surgedAt.push({
					instanceId: event.instanceId,
					atBeat: beatCount()
				});
				break;
			case "encounterCardRevealed":
				revealed.push({
					instanceId: event.instanceId,
					cardId: event.cardId,
					playerId: event.playerId
				});
				if (surgeRevealed) surgeRevealedIds.push(event.instanceId);
				if (activeIndex === VILLAIN_STEPS.indexOf("revealEncounterCards") && activation?.resolved !== null) activation = null;
				break;
			case "enemyActivated":
				activation = event.activation === "attack" ? {
					kind: "attack",
					enemyInstanceId: event.enemyInstanceId,
					attackedPlayerId: event.playerId,
					boosts: [],
					defender: null,
					resolved: null
				} : {
					kind: "scheme",
					enemyInstanceId: event.enemyInstanceId,
					playerId: event.playerId,
					boosts: [],
					resolved: null
				};
				startsActivation = true;
				break;
			case "boostCardFlipped":
				if (ongoing(event.enemyInstanceId)) activation = {
					...activation,
					boosts: [...activation.boosts, {
						instanceId: event.instanceId,
						boostIcons: event.boostIcons,
						cancelled: null
					}]
				};
				else {
					activation = {
						kind: "scheme",
						enemyInstanceId: event.enemyInstanceId,
						playerId: revealed.at(-1)?.playerId ?? state.firstPlayerId,
						boosts: [{
							instanceId: event.instanceId,
							boostIcons: event.boostIcons,
							cancelled: null
						}],
						resolved: null,
						provisional: true
					};
					startsActivation = true;
				}
				break;
			case "boostCancelled":
				if (activation) {
					const listed = event.scope !== "discarded" || activation.boosts.some((b) => b.instanceId === event.instanceId);
					activation = {
						...activation,
						boosts: listed ? activation.boosts.map((b) => b.instanceId === event.instanceId ? {
							...b,
							cancelled: event.scope
						} : b) : [...activation.boosts, {
							instanceId: event.instanceId,
							boostIcons: 0,
							cancelled: event.scope
						}]
					};
				}
				break;
			case "defenderDeclared":
				if (activation?.kind === "attack" && activation.enemyInstanceId === event.attackInstanceId) activation = {
					...activation,
					defender: {
						instanceId: event.defenderInstanceId,
						declined: false
					}
				};
				break;
			case "cardPlayed":
				if (activation?.kind === "attack" && !activation.defender?.instanceId && activeAbilityRefs(state, event.instanceId, deps).some((ref) => deps.abilities[ref.id]?.label?.includes("defense") === true)) activation = {
					...activation,
					defender: {
						instanceId: event.instanceId,
						declined: false,
						labeled: true
					}
				};
				break;
			case "defenseDeclined":
				if (activation?.kind === "attack" && activation.enemyInstanceId === event.attackInstanceId) activation = {
					...activation,
					defender: {
						instanceId: null,
						declined: true
					}
				};
				break;
			case "attackResolved": {
				const resolved = {
					targetInstanceId: event.targetInstanceId,
					baseAtk: event.baseAtk,
					boostIcons: event.boostIcons,
					defenseReduction: event.defenseReduction,
					damageDealt: event.damageDealt
				};
				if (activation?.kind === "attack" && ongoing(event.enemyInstanceId)) activation = {
					...activation,
					resolved
				};
				else {
					const hit = state.players.find((seat) => seat.identity.instanceId === event.targetInstanceId);
					const carried = ongoing(event.enemyInstanceId) ? activation.boosts : [];
					activation = {
						kind: "attack",
						enemyInstanceId: event.enemyInstanceId,
						attackedPlayerId: hit?.playerId ?? revealed.at(-1)?.playerId ?? state.firstPlayerId,
						boosts: carried,
						defender: null,
						resolved
					};
					if (carried.length === 0) startsActivation = true;
				}
				break;
			}
			case "schemeResolved": {
				const resolved = {
					schemeInstanceId: event.schemeInstanceId,
					baseSch: event.baseSch,
					boostIcons: event.boostIcons,
					threatBonus: event.threatBonus,
					threatPlaced: event.threatPlaced
				};
				if (activation?.kind === "scheme" && ongoing(event.enemyInstanceId)) {
					const { provisional: _provisional, ...settled } = activation;
					activation = {
						...settled,
						resolved
					};
				} else {
					activation = {
						kind: "scheme",
						enemyInstanceId: event.enemyInstanceId,
						playerId: revealed.at(-1)?.playerId ?? state.firstPlayerId,
						boosts: [],
						resolved
					};
					startsActivation = true;
				}
				break;
			}
		}
		if (activation && activation.enemyFacedownAs === void 0) {
			const role = facedownUntilLater(events, at, activation.enemyInstanceId);
			if (role) activation = {
				...activation,
				enemyFacedownAs: role
			};
		}
		const described = logLine(event, state, viewer, deps, false, void 0, {
			events,
			at,
			surgeDealt: surgeRevealed && event.type === "encounterCardRevealed" ? [event.instanceId] : surgeDealt
		});
		if (described) {
			push(beatTextWithStatus(described), null, event);
			startsActivation = false;
		}
	}
	return {
		round,
		tables,
		encounter: {
			dealt,
			revealed,
			surged,
			surgedAt,
			surgeRevealed: surgeRevealedIds,
			dealtBefore: carriedIn,
			current: !complete && activeIndex === VILLAIN_STEPS.indexOf("revealEncounterCards") ? revealed.at(-1) ?? null : null
		},
		steps: working.steps.map((step, index) => ({
			...step,
			beats: beats[index],
			status: statusOf(index, activeIndex, complete)
		})),
		activeStep: activeIndex < 0 ? null : activeIndex + 1,
		pausedAt: complete ? null : pausedAt,
		complete,
		nextBeatId,
		surgeDealt: surgeDealt.slice(-40),
		dealtBefore: dealtBefore.slice(-40),
		activation
	};
}
function statusOf(index, activeIndex, complete) {
	if (activeIndex < 0) return complete ? "done" : "pending";
	if (complete) return "done";
	if (index < activeIndex) return "done";
	return index === activeIndex ? "active" : "pending";
}
/**
* Whose decision this is, as a standalone sentence — used by the choice overlay,
* which can be open in any phase. `authority` is the rule that decided *who*
* answers: Phase 3's whole point is that the encounter side never chooses for
* itself, so a decision made on its behalf should say which rule put it there.
*/
function decisionLabel(choice, state, viewer) {
	const yours = choice.playerId === viewer;
	const who = shortSeatName(state, choice.playerId, viewer);
	switch (choice.authority) {
		case "firstPlayerTargets": return yours ? "As first player, you pick the target" : `${who} picks the target as first player`;
		case "firstPlayerOrders": return yours ? "As first player, you order these effects" : `${who} orders these effects as first player`;
		case "enemyTeam": return yours ? "As first player, you choose for the enemy team" : `${who} chooses for the enemy team as first player`;
		default:
			if (choice.prompt.kind === "declareDefender") return yours ? "Declare your defender" : `${who} declares a defender`;
			if (choice.prompt.kind === "discardRestricted") {
				const over = `over the limit of ${numberWord(choice.prompt.limit)} restricted cards`;
				return yours ? `You are ${over}` : `${who} is ${over}`;
			}
			return yours ? "Your decision" : `${who} decides`;
	}
}
/**
* The line under an attack's breakdown naming who defended, or null when nobody did. RRG "Defend": an ally's DEF never
* reduces the attack, so a defending ally says so; a "(defense)" card says that it was the defense. Readable from
* `defenderDeclared` / the labeled play without waiting for the resolved beat.
*/
function defenderLineOf(state, activation) {
	if (activation.kind !== "attack" || !activation.defender || activation.defender.declined) return null;
	const id = activation.defender.instanceId;
	if (!id) return null;
	if (activation.defender.labeled) return `${cardName(state, id)} defended.`;
	return cardOf(state, id)?.type === "ally" ? `${cardName(state, id)} defended — no DEF reduction.` : null;
}
/** RRG "Peril": no table talk, and nobody else may act while it is open. */
var perilNote = (state, playerId) => ` · Peril — only ${playerName(state, playerId)} may decide`;
/**
* The same decision, worded for the auto-advancing villain-phase screen. Only
* this screen says "auto-advance paused", because only this screen auto-
* advances — the overlay uses `decisionLabel` instead.
*/
function pauseFor(choice, state, viewer, activation = null) {
	const yours = choice.playerId === viewer;
	const who = shortSeatName(state, choice.playerId, viewer);
	const counted = countedBoostOf(choice, state, activation);
	const about = choice.prompt.kind === "chooseTriggers" ? triggerChoiceHeadlineOf(state, choice, windowTimingOf(choice), viewer ?? choice.playerId) : null;
	const base = counted ? `${yours ? "Your" : `${who}'s`} ${windowTimingOf(choice)}: ${counted.reason === "turnedUp" ? `${counted.name} turned up` : `counting the boost icons on ${counted.name}`}${counted.icons === null ? "" : ` (${counted.icons} icon${counted.icons === 1 ? "" : "s"})`}` : choice.authority === "player" && choice.prompt.kind !== "declareDefender" ? about ? yours ? about : `${about} · ${who}'s ${windowTimingOf(choice)}` : yours ? `Auto-advance paused for your ${windowTimingOf(choice)}` : `Auto-advance paused for ${who}` : `Auto-advance paused — ${yours ? lowerFirst(decisionLabel(choice, state, viewer)) : decisionLabel(choice, state, viewer)}`;
	return {
		playerId: choice.playerId,
		promptKind: choice.prompt.kind,
		authority: choice.authority,
		timing: windowTimingOf(choice),
		label: choice.soleDecider ? `${base}${perilNote(state, choice.playerId)}` : base,
		soleDecider: choice.soleDecider,
		offer: offerFor(choice, state),
		...counted ? { countedBoost: counted } : {}
	};
}
/**
* The boost card a window is about, off the window's own event: a "boost icons would be counted" window
* (`boostIconsCounting.cardInstanceId`), with the icon count its flip reported in this activation's beats, or a
* "boost card turned faceup" window (`boostCardTurnedFaceup.boostInstanceId`), with the icons that event announces.
*/
function countedBoostOf(choice, state, activation) {
	if (choice.prompt.kind !== "chooseTriggers") return null;
	const event = choice.prompt.event;
	if (event?.kind === "boostCardTurnedFaceup") {
		const instanceId = event.boostInstanceId;
		return {
			instanceId,
			name: cardName(state, instanceId),
			icons: event.boostIcons,
			reason: "turnedUp"
		};
	}
	if (event?.kind !== "boostIconsCounting") return null;
	const instanceId = event.cardInstanceId;
	const beat = activation?.boosts.find((boost) => boost.instanceId === instanceId);
	const icons = beat ? beat.cancelled === "icons" ? 0 : beat.boostIcons : null;
	return {
		instanceId,
		name: cardName(state, instanceId),
		icons,
		reason: "counting"
	};
}
/**
* The docked panel's boost line under "happening now": the card a boost-count window is counting, with its icons, while
* one is open; else the boost cards flipped so far by name; else that one is still facedown.
*/
function activationBoostLineOf(activation, counted, state) {
	if (counted) {
		const icons = counted.icons === null ? "" : ` · ${counted.icons} boost icon${counted.icons === 1 ? "" : "s"}`;
		return counted.reason === "turnedUp" ? `${counted.name} turned up${icons}` : `Counting ${counted.name}${icons}`;
	}
	if (activation.boosts.length > 0) return `Boost: ${activation.boosts.map((boost) => cardName(state, boost.instanceId)).join(", ")}`;
	return activation.resolved ? null : "Boost card facedown · flips after interrupts";
}
/**
* What a paused decision is offering, in the same terms an answer sheet would
* show a card by. For a defend it names the attack first (attacker → target),
* because "declare your defender" alone doesn't say which enemy or who it's
* hitting; everything else lists the options the engine actually parked
* (`PendingChoice.options`), capped so a wide "choose target" doesn't run off
* the panel.
*/
function offerFor(choice, state) {
	const context = choice.prompt.kind === "declareDefender" ? `${cardName(state, choice.prompt.attack.enemyInstanceId)} → ${cardName(state, choice.prompt.attack.targetCharacterInstanceId)}. ` : "";
	const labels = choice.options.map((option) => optionLabelOf(state, option));
	if (labels.length === 0) return context.trim();
	const shown = labels.slice(0, 4);
	const rest = labels.length - shown.length;
	return `${context}Options: ${shown.join(", ")}${rest > 0 ? ` (+${rest} more)` : ""}.`;
}
/** The authority tag on a choice sheet's bar: Peril outranks it, since Peril forbids any table talk. */
function authorityTagOf(choice) {
	if (choice.soleDecider) return "PERIL";
	return choice.authority === "enemyTeam" ? "ENEMY TEAM'S CHOICE" : "AUTHORITY: PLAYER";
}
function enemyTeamNoticeOf(choice, state, viewer) {
	if (choice.authority !== "enemyTeam") return null;
	const facing = choice.onBehalfOf?.facingPlayerId ?? null;
	return {
		tag: authorityTagOf(choice),
		decider: decisionLabel(choice, state, viewer),
		against: facing === null ? null : `The enemy team acts against ${facing === viewer ? "you" : playerName(state, facing)}.`,
		instruction: ENEMY_TEAM_CHOICE_INSTRUCTION,
		whyTitle: "Why?",
		rule: `“${ENEMY_TEAM_CHOICE_RULE}” (rulebook, p. 6)`
	};
}
var lowerFirst = (text) => text.charAt(0).toLowerCase() + text.slice(1);
/**
* The inline interrupt window (D11/P09/L02): when an optional interrupt or
* response is open and it is *this* viewer's own decision, the walkthrough can
* show each of their legal cards right there, with "Let it resolve" beside it,
* instead of only narrating that a pause happened.
*
* Only `chooseTriggers` qualifies — every other prompt kind is either a
* required decision with no "let it resolve" (a defend, an ordering) or not
* the viewer's own card to play. Null whenever there is nothing of the
* viewer's own to interrupt with, so the walkthrough falls back to the plain
* narration (`pauseFor`) exactly as before.
*
* `optionId` is submitted through the same `resolveChoice([optionId])` the
* choice overlay would use for the same option, and an empty selection
* (`resolveChoice([])`) is "let it resolve" — `chooseTriggers` is always
* parked with `minSelections: 0` (`resolve/window.ts`) for exactly that
* reason. Nothing here invents a new answer shape.
*/
function inlineInterruptFor(choice, viewer) {
	if (choice.prompt.kind !== "chooseTriggers" || choice.playerId !== viewer) return null;
	const options = choice.options.flatMap((option) => option.ref.kind === "card" || option.ref.kind === "ability" ? [{
		optionId: option.optionId,
		instanceId: option.ref.instanceId,
		abilityId: option.ref.kind === "ability" ? option.ref.abilityId : null
	}] : []);
	return options.length > 0 ? options : null;
}
/**
* Where a card offered by a window is played from: a hand, or the top of a deck (Magik's "you may play the top card of
* your deck as if it was in your hand", the case in issue #253); null for a card in play.
*/
function offeredFrom(state, instanceId) {
	if (state.players.some((player) => player.hand.includes(instanceId))) return "hand";
	if (state.players.some((player) => player.deck[0] === instanceId)) return "deckTop";
	return null;
}
/**
* What the option's button says. A card in a hand is *played* ("Play Backflip"); an ability on a card already in
* play — an identity's own, an upgrade's — is *used*, and by its printed name where it has one ("Use Spider-Sense"),
* since "Play Spider-Man" names something the player cannot do. The verb comes from where the card is, never from
* the card's type: an ally's in-play response is used, and the same ally in hand would be played.
*/
function interruptActionLabel(state, option) {
	const name = cardName(state, option.instanceId);
	if (offeredFrom(state, option.instanceId) !== null) return `Play ${name}`;
	return `Use ${(option.abilityId ? activeAbilityRefs(state, option.instanceId).find((ref) => ref.id === option.abilityId)?.label : null) || name}`;
}
/**
* One `chooseTriggers` prompt is ONE multi-select (min 0, max N): every response the player wants from the same
* condition goes in one answer (RRG 1.8 "Response", p. 36), so a window that offers two or more options cannot answer
* "just this one" per button without forfeiting the others. With two or more options the buttons become toggles and
* one control answers; with exactly one option the press stays a one-press answer (`inlineSingle`).
*/
var inlineSingle = (options) => options.length < 2;
/** The window now drawn for `choiceId`: the same window keeps the time it first appeared, a new one starts its own. */
var inlineShownFor = (shown, choiceId, now) => shown?.choiceId === choiceId ? shown : {
	choiceId,
	at: now
};
/**
* Whether a press on a window drawn for `drawnFor` answers it: that window is still the open decision (`open`), it is
* the one on screen, and it has been up for `INLINE_ARM_MS`. A press on a window that has since been answered never
* answers the next one.
*/
var inlinePressAnswers = (shown, drawnFor, open, now) => shown !== null && shown.choiceId === drawnFor && open === drawnFor && now - shown.at >= 500;
/** Toggles one option in the picks (kept in pick order, which is the order they resolve in); no more than `max`. */
function toggleInlinePick(picked, optionId, max) {
	if (picked.includes(optionId)) return picked.filter((id) => id !== optionId);
	return picked.length >= max ? picked : [...picked, optionId];
}
/** The picks that are still on offer (a rebuilt window may have dropped one). */
var livePicks = (picked, options) => picked.filter((id) => options.some((option) => option.optionId === id));
/** The one control that answers: "Let it resolve" with none picked, "Use Steel Skin" with one, "Use 2" with more. */
function inlineConfirmLabel(state, options, picked) {
	if (picked.length === 0) return "Let it resolve";
	if (picked.length > 1) return `Use ${picked.length}`;
	const option = options.find((candidate) => candidate.optionId === picked[0]);
	return option ? interruptActionLabel(state, option) : "Use 1";
}
/** An option button's label while the buttons are toggles: its pick number in front once picked ("1 · Use Steel Skin"). */
function inlinePickLabel(action, picked, optionId) {
	const index = picked.indexOf(optionId);
	return index < 0 ? action : `${index + 1} · ${action}`;
}
/**
* The villain-phase screen's reveal/close pacing (`scenes/villain-phase.ts`'s `#syncTiming`), pulled out as plain
* functions of the numbers the scene already tracks, so the decision itself is testable without a Phaser scene.
*
* `total` can grow between two calls to `advanceReveal` — the engine can hand over the *rest* of a villain phase
* (a defended attack's damage, the remaining steps, the phase ending) in the very command that resolves the pause
* the player was looking at, so the screen's reveal cursor can go from "a few beats behind" to "caught up" without
* any further command ever arriving. That is exactly why `readyToAutoClose` must be re-checked on *every* tick of
* the reveal timer, not only when a fresh store update lands: a phase that finishes revealing between two store
* updates — the ordinary case, since nothing else happens on the table until the player's next action — would
* otherwise sit fully shown and `complete` but never get checked again, and stay open until Skip. Regression: a
* defended attack that resolved the rest of round 1's villain phase in the same command as the defend choice used
* to hang exactly this way (found 2026-09-29 against `guide/tutorial-config.ts`'s scripted defend).
*/
/** One more beat shown, capped at `total` — what the reveal timer's own tick advances by. */
function advanceReveal(revealed, total) {
	return Math.min(revealed + 1, total);
}
/** Whether the screen should be starting its close timer: the engine actually left the phase, and every beat it
* currently knows about has been shown. Depends on nothing but these three numbers — not on whether `revealed`
* just moved because a store update landed or because the reveal timer ticked — so it must be safe, and correct,
* to call this again after *either* kind of change. */
function readyToAutoClose(complete, revealed, total) {
	return complete && revealed >= total;
}
/**
* The recap against an open decision. While the recap is still narrating a decision that the sheet answers, the sheet
* is above it and the recap takes no click, so nothing on the recap catches a press meant for the sheet. Once the
* recap is finished (Continue is showing) it keeps the top and its input whatever decision is open: a response that
* opens as the player phase begins is already pending behind the last step, and a Continue that did nothing there
* read as a hung game. Continue closes the recap, and the sheet is then the screen's top. The inline interrupt the
* recap answers itself also keeps the top.
*/
function recapPlacementFor(input) {
	if (!input.pending) return {
		recapOnTop: true,
		recapTakesInput: true
	};
	const onTop = input.inline || input.finished || input.held === true;
	return {
		recapOnTop: onTop,
		recapTakesInput: onTop || input.docked === true
	};
}
/**
* The decision a HIDE press puts away, so the hidden rail does not come straight back for it: the open choice only once
* the replay has reached it and the player has seen it. Pressed while the engine is parked on a choice the replay has
* not shown yet, it is none, so that choice brings the rail back when the replay gets there. Remembering it then left
* the window hidden behind the handle with no prompt and no PLAY NOW tag, read as "my interrupt was never offered".
*/
function choiceHiddenBy(pendingChoiceId, decisionDue) {
	return decisionDue ? pendingChoiceId : null;
}
// src/view/choice-sheet-sync.ts
/**
* What the sheet knows a decision by, wherever it compares "the one I drew" with "the one the store carries": its
* picks, its privacy cover's reveal and its own answer-in-flight hold all belong to one decision.
*
* The choice id alone does not name one. Ids count up with the engine's `nextChoiceSeq`, which Undo and Back out
* (`SessionStore.rewindTo`) rewind with the rest of the state, and which starts again in every new game. So the next
* decision after an undo can carry the very id of the one undone: a target picked on the undone sheet (the villain)
* stayed picked under the end-of-turn discard that took its id, invisible and counted, and the hand's last card could
* not be picked (issue #211). The seat, the question and its options tell two such decisions apart.
*/
function choiceSheetKey(choice) {
	return [
		choice.choiceId,
		choice.playerId,
		choice.prompt.kind,
		choice.options.map((o) => o.optionId).join(",")
	].join("|");
}
function choiceSheetAction(input) {
	if (input.pendingChoiceId === null) return "hold";
	if (!input.leaving) return "draw";
	return input.pendingChoiceId === input.shownChoiceId ? "hold" : "restart";
}
/**
* True when an answered sheet should come back: it is marked as leaving, the *same* decision is still open, and no
* command is on its way. After a Confirm the store marks a command in flight at once, and the engine's reply either
* raises a different decision (`choiceSheetAction`'s "restart") or is refused (the sheet's own `#confirm` brings it
* back) — so this state should never last. If it ever does, the sheet would sit there ignoring every click with the
* engine waiting on it (the 2026-09-21 "frozen on the defend screen, a refresh fixed it" report, which could not be
* reproduced), so after a short grace it simply becomes answerable again.
*/
function stuckSheetShouldRecover(input) {
	return input.leaving && !input.inFlight && input.pendingChoiceId !== null && input.pendingChoiceId === input.shownChoiceId && input.idleForMs >= 1200;
}
/**
* True when another screen is drawn over the decision sheet and answers its decision itself: the villain-phase
* walkthrough's inline interrupt window (`scenes/villain-phase.ts`) sits above the sheet and offers the same answers.
* The covered sheet must not take a press, answer a key, or publish rects a click test could aim at: "Confirm" on a
* sheet nobody can see is how a hidden control sits where the visible "Let it resolve" is.
*/
function sheetIsCovered(order) {
	return order.coverActive && order.coverIndex > order.sheetIndex;
}
// src/view/keyword-tags.ts
/**
* The keyword tags a character tile carries beyond what its scan prints.
*
* A tile is a few dozen characters wide, so the active tag is one row of whole words: when the full list does not
* fit, it keeps the first tag and says how many more there are ("handspring +1"), and the full list is Inspect's. It
* is never wrapped, so a word is never broken and the stat badges above keep their place. A keyword the card prints
* but that does nothing right now (Guard on a held minion) is a separate, dimmed note that says "off" in words.
*/
/** Roughly one uppercase 9 px caption character, letter spacing included (`foot-strip-layout`'s own estimate). */
var CHAR_WIDTH = 7.2;
/** Left bar, padding and a little slack, the same `12` `drawFootStrip` takes off a one-row strip's width. */
var STRIP_PADDING = 12;
/** How many caption characters a one-row strip `width` wide holds. */
function tagCapacity(width) {
	return Math.max(4, Math.floor((width - STRIP_PADDING) / CHAR_WIDTH));
}
/**
* The tag for the keywords a card has right now and does not print, one row: "guard · handspring", or the first with
* "+N" when the list does not fit `capacity` characters. Keywords in `inactive` are left out (`inactiveKeywordNote`
* says them). Null when there is nothing to say.
*/
function activeKeywordTag(granted, inactive, capacity) {
	const tags = granted.filter((name) => !inactive.includes(name));
	if (tags.length === 0) return null;
	const joined = tags.join(" · ");
	return joined.length <= capacity || tags.length === 1 ? joined : `${tags[0]} +${tags.length - 1}`;
}
/** "guard off": what a held minion's printed Guard does right now, in words. Null when no keyword is off. */
function inactiveKeywordNote(inactive) {
	return inactive.length === 0 ? null : `${inactive.join(" · ")} off`;
}
/** The smallest stat badge a tile may be squeezed to by an optional strip before the strip is left off. */
var STAT_BADGE_MIN = 18;
/**
* Whether a tile with `reserved` pixels of strips already under its art can take one more `rowHeight` tall and still
* keep its stat badges at a readable size (`cardStatColumn`). The tag is the least of the strips: the table needs the
* numbers more, and the full keyword list is in Inspect.
*/
function stripKeepsStats(innerHeight, innerWidth, reserved, rowHeight, statCount, withHp) {
	if (statCount === 0) return true;
	return (cardStatColumn({
		x: 0,
		y: 0,
		width: innerWidth,
		height: innerHeight - reserved - rowHeight
	}, statCount, withHp).badges[0]?.size ?? 0) >= STAT_BADGE_MIN;
}
var isEndTurn = (command) => command.type === "endTurn";
/** The `stepChanged` that begins the villain phase (the one `BoardScene.#openVillainWalkthrough` launches on). */
var beginsVillainPhase = (event) => event.type === "stepChanged" && event.to.phase === "villain" && event.to.kind === "placeThreat";
/** A hand that changed on the table once the villain phase had begun: the gate cannot hide that. */
var touchesHand = (event) => event.type === "cardDrawn" || event.type === "cardDiscardedFromHand" || event.type === "cardMoved" && (event.from.kind === "hand" || event.to.kind === "hand");
/**
* Whether `event`, in the command that ended a turn or answered its end-of-phase discard, leaves everything a rewind
* puts back unseen. The end-of-phase discard ("discard any cards", RRG 1.8 p. 18) goes face up onto the player's own
* discard pile whoever makes it, so it is not a reveal; a draw is one only when `TAKEBACK_AFTER_OWN_DRAW` is off.
*/
function endOfTurnEventOk(event, mover) {
	switch (event.type) {
		case "turnEnded":
		case "stepChanged":
		case "cardDiscardedFromHand": return true;
		case "cardDrawn": return false;
		case "cardMoved":
			if (event.from.kind === "hand" && event.to.kind === "discard") return true;
			if (event.from.kind === "deck" && event.to.kind === "hand") return false;
			return !eventStopsUndo(event, mover);
		case "choiceRequested": return event.choice.prompt.kind === "discardDownToHandSize" || !eventStopsUndo(event, mover);
		default: return !eventStopsUndo(event, mover);
	}
}
/**
* The End turn that began the trail's tail: the index of the last `endTurn` entry when every entry after it is a
* `resolveChoice` (the end-of-phase discards), or -1.
*/
function endTurnIndexOf(trail) {
	let cursor = trail.length - 1;
	while (cursor >= 0 && trail[cursor].command.type === "resolveChoice") cursor -= 1;
	return cursor >= 0 && isEndTurn(trail[cursor].command) ? cursor : -1;
}
/**
* Handover: End turn passed the turn to the next hero and nothing else. Every event is bookkeeping the rewind puts
* back, so the command count to rewind to is simply the count before it. Null when the last command was anything else.
*/
function handoverTakebackOf(trail, game) {
	if (game.outcome || game.pendingChoice) return null;
	const { step } = game;
	if (step.phase !== "player" || step.kind !== "turn" || step.ended) return null;
	const last = trail[trail.length - 1];
	if (!last || !isEndTurn(last.command) || usedRandomness(last)) return null;
	if (!last.events.some((event) => event.type === "turnStarted" && event.playerId === step.activePlayerId)) return null;
	if (!last.events.every((event) => {
		if (event.type === "turnEnded" || event.type === "turnStarted") return true;
		if (event.type === "stepChanged") return event.to.phase === "player" && event.to.kind === "turn";
		return !eventStopsUndo(event, last.playerId);
	})) return null;
	return {
		target: trail.length - 1,
		command: last.command
	};
}
/**
* The end-of-phase discard sheet: the open choice is "discard any cards" (`discardDownToHandSize`) and the End turn
* that asked it, with any earlier seat's discards, is all that has happened since. Nothing has been drawn or revealed.
* Returns the command count to rewind to, or null.
*/
function choiceTakebackOf(trail, choice, perspectiveId) {
	if (choice.prompt.kind !== "discardDownToHandSize") return null;
	const at = endTurnIndexOf(trail);
	if (at < 0 || trail[at].playerId !== perspectiveId) return null;
	for (const entry of trail.slice(at)) {
		if (usedRandomness(entry)) return null;
		if (entry.events.some((event) => beginsVillainPhase(event) || !endOfTurnEventOk(event, entry.playerId))) return null;
		if (entry.events.some((event) => event.type === "cardDrawn")) return null;
	}
	return at;
}
/**
* The villain phase gate: the End turn that began the end of the player phase, and the discards that answered it, are
* all that has happened, and what they showed the player before the phase began was at most the hand refill. Returns
* the command count to rewind to, or null. The caller still checks that START has not been pressed.
*/
function gateTakebackOf(trail, perspectiveId, game) {
	if (game.outcome) return null;
	const at = endTurnIndexOf(trail);
	if (at < 0 || trail[at].playerId !== perspectiveId) return null;
	const tail = trail.slice(at);
	const last = tail[tail.length - 1];
	const begins = last.events.findIndex(beginsVillainPhase);
	if (begins < 0) return null;
	for (const entry of tail.slice(0, -1)) {
		if (usedRandomness(entry)) return null;
		if (entry.events.some((event) => beginsVillainPhase(event) || !endOfTurnEventOk(event, entry.playerId))) return null;
	}
	if (!last.events.slice(0, begins).every((event) => endOfTurnEventOk(event, last.playerId))) return null;
	if (last.events.slice(begins).some(touchesHand)) return null;
	return at;
}
// src/view/local-choice.ts
var current = null;
var listeners = /* @__PURE__ */ new Set();
var localChoice = () => current;
/** Sets or clears the local decision; listeners hear only a real change (a new question or none). */
function setLocalChoice(next) {
	if (next === current) return;
	const changed = (next?.choice.choiceId ?? null) !== (current?.choice.choiceId ?? null);
	current = next;
	if (changed) for (const listener of [...listeners]) listener();
}
function onLocalChoiceChange(listener) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}
/** What one uppercase caption character takes at the caption floor with its letter spacing taken off (a high estimate). */
var CHIP_CHAR_WIDTH = 5.8;
/** What one uppercase character of the engaged chip takes at the caption floor, tracking off, as measured on a desktop tile ("VS WONDER M…" was cut at 88 px). */
var ENGAGED_CHAR_WIDTH = 7.4;
/**
* "vs Wonder Man", or its short form "vs W. Man" when the whole would be cut on a tile `tileWidth` wide: every word but
* the last becomes an initial ("Captain Marvel" is "C. Marvel", "Spider-Man" is "S.-Man"). A name that is one word, or
* still too long short, stays whole: the scene may cut it, but never a name that fits.
*/
function engagedChipWords(name, tileWidth) {
	const room = Math.max(88, tileWidth - 14);
	const whole = `vs ${name}`;
	if (whole.length * ENGAGED_CHAR_WIDTH <= room) return whole;
	const base = name.replace(/\s*\([^)]*\)\s*$/, "") || name;
	if (base !== name && `vs ${base}`.length * ENGAGED_CHAR_WIDTH <= room) return `vs ${base}`;
	const parts = base.split(/([\s-]+)/);
	const lastWord = parts.length - 1;
	return `vs ${parts.map((part, index) => index < lastWord && index % 2 === 0 && part !== "" ? `${part[0]}.` : part).join("")}`;
}
/** The rows a minion carries without counting a keyword tag a tile had no room for (that one is known only when drawn). */
function engagedChipRows(minion, maxRows = Infinity, tileWidth = Infinity) {
	const held = minion.heldBy;
	const words = held ? held.kind : minion.engagedName;
	const offNote = held ? inactiveKeywordNote(minion.inactiveKeywords) : null;
	return [...words ? [{
		words: held ? words : engagedChipWords(words, tileWidth),
		bounded: held !== null,
		bar: held ? 4 : 0
	}] : [], ...offNote ? [{
		words: offNote,
		bounded: true,
		bar: 4
	}] : []].slice(0, maxRows);
}
/**
* How many lines a row needs on a tile `tileWidth` wide: a bounded row stays on one line when it fits whole at the
* caption floor (letter spacing taken off), else wraps onto two; any other row stays on one.
*/
function chipLinesFor(row, tileWidth) {
	if (!row.bounded) return 1;
	const room = Math.max(24, tileWidth - 4 - row.bar - 8);
	return row.words.length * CHIP_CHAR_WIDTH <= room ? 1 : 2;
}
var chipHeight = (lines) => lines * 11 + 4;
/** The vertical room one minion's stack needs above its tile. */
function engagedChipStackHeight(minion, tileWidth, maxRows = Infinity) {
	const rows = engagedChipRows(minion, maxRows);
	if (rows.length === 0) return 0;
	return rows.reduce((sum, row) => sum + chipHeight(chipLinesFor(row, tileWidth)) + 2, 0);
}
/** The headroom a row of tiles reserves above itself: the tallest stack of any minion in it, 0 when none carries a chip. */
function engagedChipHeadroom(minions, tileWidth, maxRows = Infinity) {
	return minions.reduce((most, minion) => Math.max(most, engagedChipStackHeight(minion, tileWidth, maxRows)), 0);
}
/** The gap a row of tiles keeps under the villain band anyway; headroom only costs what it adds beyond this. */
var ROW_GAP = 8;
/**
* How much room the chips take above a row of minion tiles, given the height the row has (`available`, under the
* villain band and the zone's foot margin) and how wide a tile comes out at a given row height. The tiles get
* narrower as the headroom takes height, which can wrap a chip onto a second line, so the headroom is measured again
* on the shrunken row (two passes settle it). When the full stack would leave tiles under `CHIP_MIN_TILE_HEIGHT`
* (1024x768 beside a tall environment), only the primary chip ("held", "vs Spider-Man") stays: the dimmed "guard off"
* note is one tap away in Inspect, and a row of tiles too small to read is worse.
*/
function settleChipRoom(minions, available, tileWidthAt) {
	const attempt = (maxRows) => {
		let room = engagedChipHeadroom(minions, tileWidthAt(available), maxRows);
		for (let pass = 0; pass < 2; pass += 1) {
			const rowHeight = available - Math.max(0, room - ROW_GAP);
			room = Math.max(room, engagedChipHeadroom(minions, tileWidthAt(rowHeight), maxRows));
		}
		return {
			room,
			maxRows
		};
	};
	const full = attempt(Infinity);
	if (available - Math.max(0, full.room - ROW_GAP) >= 100) return full;
	return attempt(1);
}
export { discardCountNoteOf as $, inlineInterruptFor as A, toggleInlinePick as B, choiceHiddenBy as C, emptyWalkthrough as D, defenderLineOf as E, interruptActionLabel as F, triggerEventWords as G, windowTitleOf as H, livePicks as I, sourceCardPanelFor as J, abilityFirst as K, offeredFrom as L, inlinePressAnswers as M, inlineShownFor as N, enemyTeamNoticeOf as O, inlineSingle as P, choosesActiveVillain as Q, readyToAutoClose as R, authorityTagOf as S, decisionLabel as T, declineLabelOf as U, walkthroughSeededFrom as V, triggerWindowContextOf as W, choiceHeaderText as X, choiceHeaderOf as Y, choiceInstructionOf as Z, stuckSheetShouldRecover as _, onLocalChoiceChange as a, choicePeekButtonRect as at, advanceReveal as b, gateTakebackOf as c, defendHeaderControls as ct, inactiveKeywordNote as d, defenseLockoutOf as dt, instructionHeaderName as et, stripKeepsStats as f, isDefenseBarMessage as ft, sheetIsCovered as g, choiceSheetKey as h, localChoice as i, choicePeekBannerLayout as it, inlinePickLabel as j, inlineConfirmLabel as k, handoverTakebackOf as l, setChoicePeeking as lt, choiceSheetAction as m, engagedChipWords as n, CHOICE_PEEK_STRIP as nt, setLocalChoice as o, choicePeekLabel as ot, tagCapacity as p, withDefenseLockout as pt, choiceSourcePanelOf as q, settleChipRoom as r, choiceCollapseButtonRect as rt, choiceTakebackOf as s, choicePeeking as st, engagedChipRows as t, promptTitleOf as tt, activeKeywordTag as u, DEFENSE_LOCKOUT_TAG as ut, VILLAIN_STEPS as v, dealtByBeat as w, appendWalkthrough as x, activationBoostLineOf as y, recapPlacementFor as z };
