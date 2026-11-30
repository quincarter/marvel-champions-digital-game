import "./phaser.esm-BDwlYpnm.js";
import { S as typeRole, _ as signal, a as accent, b as surface, d as hit, f as ink, o as border } from "./tokens-73oS1jOt.js";
import { l as textStyle } from "./theme-Cwdm7LOU.js";
import { Aa as defendPreview, Ft as remainingHitPoints, Ia as DEFENSE_BAR_MESSAGE, U as cardOf, ti as legalActions, tr as cardsInPlay, xt as maxHitPoints } from "./setup-DwgtlrGq.js";
import { a as stackEntries } from "./src-Bd5ah3Vu.js";
import { n as CARD_BACKS, o as artFor } from "./art-source-BkYxbMUr.js";
import { f as shortFaceUpName, n as faceUpName, p as shortSeatName, t as cardName } from "./names-Bs13_Idf.js";
import { s as setupCallCopyFor } from "./story-BYbBQe1z.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { $ as hpFraction, et as hpNumber, x as faceOf } from "./board-model-BGIy28j4.js";
import { d as formFactorFor } from "./layout-DGbpO-ga.js";
import { O as bindHoldTarget, _ as label, n as McButton, p as fitText, y as paintPanel } from "./widgets-BW_6LTr4.js";
import { n as onTap } from "./tap-Dadqy6dX.js";
import { n as drawArt, t as cardArt } from "./card-art-Bs8oR0pl.js";
import { s as noteHoverCard } from "./card-hover-preview-CFsrLbyE.js";
import { G as triggerEventWords, T as decisionLabel, dt as defenseLockoutOf, et as instructionHeaderName } from "./engaged-chips-BfbM5l77.js";
// src/view/defend-choice.ts
/**
* The `declareDefender` pending choice, worded — W6 (docs/phase4-screen-gaps.md).
*
* Every number here is read off `@mc/engine`'s own `defendPreview`/`stackEntries`/`legalActions`, never restated: this
* module only turns structured engine output into the sentences the design canvases (D10, P15) call for. The one
* exception is a handful of static captions ("range if nobody responds") that describe what the numbers *mean* rather
* than compute one.
*
* `defendChoiceViewOf` returns `null` for anything but an open `declareDefender` choice, so a caller can build the
* dedicated defend sheet exactly where the generic `ChoiceOverlay` used to fall through to its bare option list.
*/
/**
* The "+ N boost facedown" line under the attack arrow (`narrow`: the short "+N boost"), or null for a friendly
* character's attack (Old Rivals), which gets no boost card.
*/
function boostLabelOf(summary, narrow) {
	if (summary.cause.kind === "friendlyAttack") return null;
	return narrow ? `+${summary.facedownCount} boost` : `+ ${summary.facedownCount} boost facedown`;
}
/** "0 damage" / "3 damage" / "1–5 damage", off the bands' own `damageTaken` — never the client's arithmetic. */
function damageHeadline(bands) {
	const first = bands[0];
	const last = bands[bands.length - 1];
	if (!first || !last) return "No damage";
	return first.damageTaken === last.damageTaken ? `${first.damageTaken} damage` : `${first.damageTaken}–${last.damageTaken} damage`;
}
/** The hit points `bands` leave a target that has `current` now, `low` to `high`; null with no bands. */
function hpRangeFrom(current, bands) {
	const first = bands[0];
	const last = bands[bands.length - 1];
	if (!first || !last) return null;
	return {
		low: Math.max(0, current - last.damageTaken),
		high: Math.max(0, current - first.damageTaken)
	};
}
/**
* "Now 3 of 4 HP → 0–1 left" — the target's health now, then the range `hpRangeFrom` leaves it. `short` is the form
* for a narrow card, as the table writes HP: "3/4 HP → 0–1 left".
*/
function hpLineFrom(current, max, bands, short = false) {
	const now = short ? `${hpFraction(current, max)} HP` : `Now ${hpNumber(current)} of ${hpNumber(max)} HP`;
	const range = hpRangeFrom(current, bands);
	if (!range) return now;
	return `${now} → ${range.low === range.high ? hpNumber(range.low) : `${hpNumber(range.low)}–${hpNumber(range.high)}`} left`;
}
/** Whether an interrupt sent this attack's damage to another enemy (Psychic Misdirection; `damagedInstanceId`). */
var redirected = (preview) => preview.damagedInstanceId !== preview.targetInstanceId;
function hpNowOf(state, preview, deps) {
	const max = maxHitPoints(state, preview.targetInstanceId, deps);
	const current = remainingHitPoints(state, preview.targetInstanceId, deps);
	return max === void 0 || current === void 0 ? null : {
		current,
		max
	};
}
/**
* The health line of the character that takes the damage. When the damage goes to another enemy it is that enemy's,
* named first (#665: "To Hydra Mercenary: Now 4 of 4 HP → 1 left"), so a defend row cannot read as the hero's own.
*/
function hpLineOf(state, preview, deps, short = false) {
	const damaged = preview.damagedInstanceId;
	if (redirected(preview) && !cardsInPlay(state).includes(damaged)) return null;
	const max = maxHitPoints(state, damaged, deps);
	const current = remainingHitPoints(state, damaged, deps);
	if (max === void 0 || current === void 0) return null;
	const line = hpLineFrom(current, max, preview.bands, short);
	return redirected(preview) ? `To ${shortFaceUpName(state, damaged)}: ${line}` : line;
}
function hpAfterRange(state, preview, deps) {
	const current = remainingHitPoints(state, preview.targetInstanceId, deps);
	if (current === void 0) return null;
	return redirected(preview) ? {
		low: current,
		high: current
	} : hpRangeFrom(current, preview.bands);
}
function bandFactsOf(bands) {
	const defeated = bands.find((band) => band.defeated);
	const toughSpent = bands.some((band) => band.toughSpent);
	const overkillBand = [...bands].reverse().find((band) => band.overkillAmount > 0 && band.overkillToInstanceId !== null);
	const retaliating = bands.find((band) => !band.defeated);
	return {
		defeatAt: defeated ? defeated.damageTaken : null,
		toughAbsorbsUpTo: toughSpent ? bands[bands.length - 1]?.damageDealt ?? 0 : null,
		overkill: overkillBand?.overkillToInstanceId ? {
			amount: overkillBand.overkillAmount,
			recipientInstanceId: overkillBand.overkillToInstanceId
		} : null,
		retaliate: retaliating && retaliating.retaliateToAttacker > 0 ? retaliating.retaliateToAttacker : null
	};
}
/**
* `BandFacts`, worded — the design's own phrasing ("5–7 damage, and at 6 or more the ally is defeated" —
* `defend-preview.ts`'s doc comment). Pure over strings, so a case doesn't need a `GameState` to name it.
*/
function consequenceLinesFrom(facts, targetName, overkillRecipientName, attackerName) {
	const lines = [];
	if (facts.defeatAt !== null) lines.push(`At ${facts.defeatAt}+ damage, ${targetName} is defeated.`);
	if (facts.toughAbsorbsUpTo !== null) lines.push(`Tough absorbs it — up to ${facts.toughAbsorbsUpTo} damage prevented.`);
	if (facts.overkill && overkillRecipientName) lines.push(`Overkill could spill up to ${facts.overkill.amount} to ${overkillRecipientName}.`);
	if (facts.retaliate !== null) lines.push(`Retaliate ${facts.retaliate} back to ${attackerName}.`);
	return lines;
}
function consequenceLines(state, attackerInstanceId, preview) {
	const facts = bandFactsOf(preview.bands);
	const lines = consequenceLinesFrom(facts, faceUpName(state, preview.damagedInstanceId), facts.overkill ? faceUpName(state, facts.overkill.recipientInstanceId) : null, faceUpName(state, attackerInstanceId));
	if (redirected(preview) && preview.basicDefense && preview.defenseReduction > 0) return [redirectedDefenseLine(preview.defenseReduction, faceUpName(state, preview.damagedInstanceId)), ...lines];
	return lines;
}
/** "DEF 6 comes off the damage Hydra Mercenary takes." — what defending does to a redirected attack (#665). */
var redirectedDefenseLine = (defenseReduction, damagedName) => `DEF ${defenseReduction} comes off the damage ${damagedName} takes.`;
/**
* "This attack's damage goes to Hydra Mercenary instead of you." — the summary's note for a redirected attack, or, when
* that enemy has left play since it was chosen, that nobody takes it.
*/
var redirectNoteOf = (damagedName, targetName, inPlay = true) => inPlay ? `This attack's damage goes to ${damagedName} instead of ${targetName}.` : `This attack's damage was sent to ${damagedName}, which has left play: nobody takes it.`;
/** "You defend" only for the viewer's own identity; every other defender is named — RRG "Defend" lets any player's ready character answer. */
function optionTitle(state, preview, viewerId) {
	if (preview.defenderInstanceId === null) return {
		kind: "decline",
		title: "No defense"
	};
	return {
		kind: "defender",
		title: cardOf(state, preview.defenderInstanceId)?.type === "hero_identity" && preview.targetPlayerId === viewerId ? "You defend" : `${faceUpName(state, preview.defenderInstanceId)} defends`
	};
}
function optionViewOf(state, deps, attackerInstanceId, preview, viewerId, selected) {
	const { kind, title } = optionTitle(state, preview, viewerId);
	return {
		optionId: preview.optionId,
		selected: selected.includes(preview.optionId),
		kind,
		defenderInstanceId: preview.defenderInstanceId,
		pictureInstanceId: preview.defenderInstanceId ?? preview.targetInstanceId,
		title,
		exhaustsNames: preview.exhausts.map((id) => cardName(state, id)),
		baseAtk: preview.baseAtk,
		defenseReduction: preview.defenseReduction,
		damageHeadline: damageHeadline(preview.bands),
		hpLine: hpLineOf(state, preview, deps),
		hpLineShort: hpLineOf(state, preview, deps, true),
		hpNow: hpNowOf(state, preview, deps),
		hpAfterRange: hpAfterRange(state, preview, deps),
		defeatAt: bandFactsOf(preview.bands).defeatAt,
		consequences: consequenceLines(state, attackerInstanceId, preview)
	};
}
/** What a forced interrupt already changed about this activation — the event frame's own `vars` (S5.7), never re-derived. */
function forcedNotesOf(vars) {
	const notes = [];
	const atkBonus = vars.atkBonus ?? 0;
	if (atkBonus !== 0) notes.push(`Forced interrupt: ${atkBonus > 0 ? "+" : ""}${atkBonus} ATK for this activation.`);
	const extraBoost = vars.extraBoost ?? 0;
	if (extraBoost > 0) notes.push(`Forced interrupt: +${extraBoost} additional boost card${extraBoost === 1 ? "" : "s"} for this activation.`);
	if ((vars.overkill ?? 0) > 0) notes.push("Forced interrupt: this attack has gained Overkill.");
	return notes;
}
var STAGE_WORDS = {
	giveBoost: "dealing boost cards",
	declareDefender: "declaring a defender",
	flipBoosts: "flipping boost cards",
	dealDamage: "dealing damage",
	placeThreat: "placing threat",
	done: "resolved"
};
/**
* A keyword's activation initiated during an ability and waiting beneath it for the ability to finish
* (`Frame<"event">.awaitingAbility`, PR #498; rulings 137 and 194): the engine's defense lookups skip it, and so does
* this sheet.
*/
var awaitsAbility = (state, frameId) => waitingEnemyOf(state, frameId) !== null;
/**
* The enemy whose attack the frame `frameId` is, when that attack is waiting for its ability; else null. Only a
* quickstrike's attack waits this way: a teamwork activation waits as an effects frame, which has no defense to read.
*/
function waitingEnemyOf(state, frameId) {
	const frame = state.stack.find((candidate) => candidate.frameId === frameId);
	if (frame?.kind !== "event" || frame.awaitingAbility !== true) return null;
	const event = frame.event;
	return event.kind === "enemyAttack" ? event.enemyInstanceId : null;
}
/** One stack row, worded from exactly the fields `stackEntries` reports — no new engine state. */
function stackRowLabel(state, entry) {
	const waiting = entry.kind === "event" ? waitingEnemyOf(state, entry.frameId) : null;
	if (waiting) return `${faceUpName(state, waiting)}'s attack waits for the ability to finish`;
	switch (entry.kind) {
		case "enemyAttack":
		case "enemyScheme": {
			const name = entry.subjectInstanceId ? faceUpName(state, entry.subjectInstanceId) : "The enemy";
			const stage = entry.stage ? STAGE_WORDS[entry.stage] ?? entry.stage : null;
			return stage ? `${name} activates — ${stage}` : `${name} activates`;
		}
		case "event": {
			const label = entry.eventKind ? triggerEventWords(entry.eventKind) : "an event";
			if (entry.stage === "interrupts") return `Interrupt window — ${label}`;
			if (entry.stage === "responses") return `Response window — ${label}`;
			if (entry.stage === "apply") return `Resolving — ${label}`;
			return label;
		}
		case "window": {
			const half = entry.timing === "interrupt" ? "Interrupt window" : "Response window";
			const doing = entry.awaiting === "order" ? "ordering" : entry.awaiting === "pay" ? "paying for" : entry.awaiting === "select" ? "choosing" : null;
			return doing ? `${half} — ${doing}` : half;
		}
		default: {
			const name = entry.subjectInstanceId ? faceUpName(state, entry.subjectInstanceId) : null;
			return name ? `${name} resolving` : "Resolving";
		}
	}
}
function stackRowsOf(state) {
	return stackEntries(state).map((entry) => ({
		frameId: entry.frameId,
		label: stackRowLabel(state, entry),
		openWindow: entry.openWindow
	}));
}
/**
* "Play a defense event", always asked of `legalActions` — never computed here. While this exact `declareDefender`
* choice is open, `state.pendingChoice` is set, and `legalActions` (`legal.ts`) reports `{kind:"choice"}` for *any*
* player whenever a choice is open at all, regardless of whose turn it names — the engine has already made every
* other command illegal until this one is answered (`engine.ts`'s own guard, S5.9's Concede note documents the one
* exemption, and it isn't this). So this note is honestly always "nothing playable" against today's engine: a card
* whose printed timing would let it answer this exact moment must be modeled as an option of the choice itself, not
* as a separately dispatched command — S5 doesn't add that, and this module doesn't invent it. Kept as a real query
* (rather than a hardcoded string) so the day an engine change makes `legalActions` report something other than
* `{kind:"choice"}` here, this starts reporting it with no client change.
*/
function defenseEventsNoteOf(state, choice, deps) {
	const locked = defenseLockoutOf(state, choice.playerId, deps);
	if (locked) return `${locked.cards.map((id) => cardName(state, id)).join(", ")} locked out: ${DEFENSE_BAR_MESSAGE[locked.bar]}.`;
	const actions = legalActions(state, choice.playerId, deps);
	if (actions.kind !== "turn") return "Nothing playable in hand right now.";
	const events = actions.legal.filter((entry) => entry.action.kind === "playCard" && cardOf(state, entry.action.instanceId)?.type === "event");
	if (events.length === 0) return "Nothing playable in hand right now.";
	return events.map((entry) => entry.action.kind === "playCard" ? cardName(state, entry.action.instanceId) : null).filter((name) => name !== null).join(", ");
}
var EFFECT_FRAMES = /* @__PURE__ */ new Set([
	"ability",
	"effects",
	"reveal",
	"playCard"
]);
/**
* Pure over the stack rows, the step and the attacker's card type, so every branch is checkable without a game.
* `entries` is `stackEntries` order: depth 0 resolving now, deeper frames queued behind it — so "underneath the
* attack" is every entry after the `enemyAttack` procedure frame.
*/
function defendCauseFrom(entries, attackerInstanceId, attackerType, inActivationStep, nameOf) {
	const attackAt = entries.findIndex((entry) => entry.kind === "enemyAttack");
	const source = (attackAt < 0 ? [] : entries.slice(attackAt + 1)).find((entry) => EFFECT_FRAMES.has(entry.kind) && entry.subjectInstanceId !== null);
	if (source?.subjectInstanceId) {
		const own = source.subjectInstanceId === attackerInstanceId;
		return {
			kind: "cardEffect",
			eyebrow: own ? `Card effect — ${nameOf(attackerInstanceId)}'s own ability` : `Card effect — ${nameOf(source.subjectInstanceId)}`,
			sourceInstanceId: own ? null : source.subjectInstanceId
		};
	}
	if (inActivationStep) return attackerType === "minion" ? {
		kind: "minionActivation",
		eyebrow: "Villain phase · step 2 — a minion activates",
		sourceInstanceId: null
	} : {
		kind: "villainActivation",
		eyebrow: "Villain phase · step 2 — the villain activates",
		sourceInstanceId: null
	};
	return {
		kind: "attack",
		eyebrow: "Enemy attack",
		sourceInstanceId: null
	};
}
/**
* The cause of a friendly character's attack on its own player (Old Rivals: "Gamora attacks you — Old Rivals"), or null
* for an enemy's attack. The engine asks its defender from the attack's own event frame (`resolve/friendly-attack.ts`),
* which names the attacked player (`attackedPlayerId`) and the card that made the attack.
*/
function friendlyAttackCauseOf(state, choice, targetName, nameOf) {
	const frame = state.stack.find((f) => f.frameId === choice.frameId);
	if (frame?.kind !== "event" || frame.event.kind !== "attack" || frame.event.attackedPlayerId === void 0) return null;
	const source = frame.event.sourceInstanceId ?? null;
	const attacks = `${nameOf(frame.event.attackerInstanceId)} attacks ${targetName}`;
	return {
		kind: "friendlyAttack",
		eyebrow: source ? `${attacks} — ${nameOf(source)}` : attacks,
		sourceInstanceId: source
	};
}
/**
* The tag under the target's scan: "Attacking you — Spider-Man", "Attacking Spider-Man" (the seat and the character are
* one name, so it is said once), "Attacking Ana — Peter Parker". Short names throughout: the tag has a card's width.
*/
function targetCaptionOf(targetSeat, targetCardName) {
	if (targetSeat === "You") return `Attacking you — ${targetCardName}`;
	return targetSeat === targetCardName ? `Attacking ${targetSeat}` : `Attacking ${targetSeat} — ${targetCardName}`;
}
/** "Declare your defender · other players may still respond after the attack resolves." / "· Peril — nobody else may act." */
function waitingOnLine(choice, state, viewerId) {
	const reason = decisionLabel(choice, state, viewerId);
	return choice.soleDecider ? `${reason} · Peril — nobody else may act.` : `${reason} · other players may still respond after the attack resolves.`;
}
/**
* The whole defend sheet, or null when the open choice isn't `declareDefender` (or nothing is open at all) —
* `defendPreview` already returns null for exactly that case, so this module just forwards it.
*/
function defendChoiceViewOf(state, choice, deps, viewerId, selected) {
	if (choice.prompt.kind !== "declareDefender") return null;
	const previews = defendPreview(state, deps);
	if (!previews) return null;
	const [first] = previews;
	if (!first) return null;
	const attackerInstanceId = choice.prompt.attack.enemyInstanceId;
	const targetCharacterInstanceId = choice.prompt.attack.targetCharacterInstanceId;
	const forcedEntry = stackEntries(state).find((entry) => entry.kind === "event" && entry.eventKind === "enemyAttack" && !awaitsAbility(state, entry.frameId));
	const targetSeat = shortSeatName(state, choice.prompt.attack.targetPlayerId, viewerId);
	const targetCardName = shortFaceUpName(state, targetCharacterInstanceId);
	const friendly = friendlyAttackCauseOf(state, choice, targetSeat === "You" ? "you" : targetSeat, (id) => faceUpName(state, id));
	const summary = {
		attackerName: faceUpName(state, attackerInstanceId),
		targetName: targetSeat === "You" ? "you" : targetCardName,
		attackerInstanceId,
		targetInstanceId: targetCharacterInstanceId,
		targetCardName,
		targetCaption: targetCaptionOf(targetSeat, targetCardName),
		cause: friendly ?? defendCauseFrom(stackEntries(state), attackerInstanceId, cardOf(state, attackerInstanceId)?.type, state.step.phase === "villain" && state.step.kind === "enemyActivations", (id) => faceUpName(state, id)),
		baseAtk: first.baseAtk,
		facedownCount: first.boost.facedownCount,
		forcedNotes: [...redirected(first) ? [redirectNoteOf(faceUpName(state, first.damagedInstanceId), targetSeat === "You" ? "you" : targetCardName, cardsInPlay(state).includes(first.damagedInstanceId))] : [], ...forcedNotesOf(forcedEntry?.vars ?? {})],
		boostAbilityNote: first.boost.mayTriggerBoostAbility ? "One of these may also carry a Boost ability." : null
	};
	return {
		choiceId: choice.choiceId,
		summary,
		options: previews.map((preview) => optionViewOf(state, deps, attackerInstanceId, preview, viewerId, selected)),
		stack: stackRowsOf(state),
		waitingOn: waitingOnLine(choice, state, viewerId),
		defenseEventsNote: defenseEventsNoteOf(state, choice, deps),
		rangeCaveat: friendly ? null : "Ranges assume nobody plays a card in response — the boost cards are still facedown."
	};
}
// src/view/defend-choice-layout.ts
/**
* Where the dedicated defend sheet's sections sit (W6, docs/phase4-screen-gaps.md).
*
* Composition, read off the rendered canvases (docs/design-reference.md) rather than guessed:
*  - **Desktop (D10)**: an ink title bar ("Villain Phase · Step N — X activates against you", authority on the
*    right), a cream incoming-attack card, a row of cream option cards side by side under "Your options", and a
*    right-hand ink rail — "The Stack" above, "Waiting on" below it, Confirm at the rail's own width, not the
*    sheet's.
*  - **Phone (P15)**: the same sections stacked full-width top to bottom, options as rows rather than a side-by-side
*    row (there is no width to spare), Confirm full-width at the thumb.
*  - **Tablet landscape**: desktop's two-column split; the board's own team rail stays legible behind the sheet at
*    that width (L02's own rule for an interrupt over the table), so this sheet does not claim the *entire* viewport
*    the way the phone sheet does — see `sheet` below.
*
* Pure geometry, no text measurement — same rule every other layout module in this package states for itself
* (`title-layout.ts`, `overlay-layout.ts`): a caller can test it without a live Phaser scene.
*/
var HEADER_HEIGHT = 64;
var WAITING_HEIGHT = 36;
var SECTION_GAP = 10;
var SHEET_MARGIN_WIDE = 40;
var SHEET_MARGIN_NARROW = 8;
/**
* The narrow (phone/tablet-portrait) options list's own floor: one row's title, cost/exhaust line, damage headline
* and HP-after line (`#drawDefendOption`'s own fixed stack) need about this much before the next row's own panel
* starts painting over the tail of it — found in browser verification (guided mode G7c follow-up): a plain even
* split of whatever `options` had left often gave three-option rows nearer 70px, so "5-8 of 10 HP" ran straight
* under the next card's own panel. `defendChoiceLayout` now reserves this per row *before* splitting the rest of
* the sheet between the summary and the stack, rather than the other way around, so the options list is the one
* section that never gets crushed to make room for the others.
*/
var OPTION_MIN_HEIGHT_NARROW = 92;
var STACK_MIN_NARROW = 64;
var STACK_MAX_NARROW = 150;
var SUMMARY_MIN_NARROW = 90;
var SUMMARY_MAX_NARROW = 230;
function isWide(formFactor) {
	return formFactor === "desktop" || formFactor === "tabletLandscape";
}
/** `optionCount` defaults to 2 (the usual "No defense" plus one defender) for any caller that doesn't know the
* real count yet — `defendOptionSlots` is the one place that actually needs it right, so a stale default here
* only ever makes a first, throwaway layout call slightly too generous, never wrong once the real count is known. */
function defendChoiceLayout(viewport, optionCount = 2) {
	const formFactor = formFactorFor(viewport.width, viewport.height);
	const wide = isWide(formFactor);
	const margin = wide ? SHEET_MARGIN_WIDE : SHEET_MARGIN_NARROW;
	const sheet = {
		x: viewport.x + margin,
		y: viewport.y + margin,
		width: Math.max(280, viewport.width - margin * 2),
		height: Math.max(280, viewport.height - margin * 2)
	};
	const header = {
		x: sheet.x,
		y: sheet.y,
		width: sheet.width,
		height: HEADER_HEIGHT
	};
	const bodyTop = header.y + header.height + SECTION_GAP;
	if (wide) {
		const railWidth = Math.round(sheet.width * .28);
		const mainWidth = sheet.width - railWidth - SECTION_GAP;
		const railX = sheet.x + mainWidth + SECTION_GAP;
		const commit = {
			x: railX,
			y: sheet.y + sheet.height - hit.primary - SECTION_GAP,
			width: railWidth,
			height: hit.primary
		};
		const waitingOn = {
			x: railX,
			y: commit.y - WAITING_HEIGHT - SECTION_GAP,
			width: railWidth,
			height: WAITING_HEIGHT
		};
		const stack = {
			x: railX,
			y: bodyTop,
			width: railWidth,
			height: Math.max(0, waitingOn.y - SECTION_GAP - bodyTop)
		};
		const summaryHeight = Math.min(250, Math.round((sheet.y + sheet.height - bodyTop) * .45));
		const summary = {
			x: sheet.x,
			y: bodyTop,
			width: mainWidth,
			height: summaryHeight
		};
		return {
			formFactor,
			sheet,
			header,
			summary,
			options: {
				x: sheet.x,
				y: summary.y + summary.height + SECTION_GAP,
				width: mainWidth,
				height: Math.max(0, sheet.y + sheet.height - SECTION_GAP - (summary.y + summary.height + SECTION_GAP))
			},
			stack,
			waitingOn,
			commit
		};
	}
	const commit = {
		x: sheet.x,
		y: sheet.y + sheet.height - hit.primary - SECTION_GAP,
		width: sheet.width,
		height: hit.primary
	};
	const waitingOn = {
		x: sheet.x,
		y: commit.y - WAITING_HEIGHT - SECTION_GAP,
		width: sheet.width,
		height: WAITING_HEIGHT
	};
	const bodyBottomForStack = waitingOn.y - SECTION_GAP;
	const contentHeight = bodyBottomForStack - bodyTop;
	const count = Math.max(1, optionCount);
	const requiredOptionsHeight = count * OPTION_MIN_HEIGHT_NARROW + OPTION_GAP * (count - 1);
	const summaryStackFloor = 154;
	const summaryStackBudget = contentHeight - requiredOptionsHeight - 20;
	const optionsHeight = summaryStackBudget < summaryStackFloor ? Math.max(OPTION_MIN_HEIGHT_NARROW, requiredOptionsHeight - (summaryStackFloor - summaryStackBudget)) : requiredOptionsHeight;
	const summaryStackHeight = Math.max(summaryStackFloor, contentHeight - optionsHeight - 20);
	const stackHeight = Math.min(STACK_MAX_NARROW, Math.max(STACK_MIN_NARROW, Math.round(summaryStackHeight * .36)));
	const stack = {
		x: sheet.x,
		y: bodyBottomForStack - stackHeight,
		width: sheet.width,
		height: stackHeight
	};
	const summaryHeight = Math.min(SUMMARY_MAX_NARROW, Math.max(SUMMARY_MIN_NARROW, summaryStackHeight - stackHeight));
	const summary = {
		x: sheet.x,
		y: bodyTop,
		width: sheet.width,
		height: summaryHeight
	};
	return {
		formFactor,
		sheet,
		header,
		summary,
		options: {
			x: sheet.x,
			y: summary.y + summary.height + SECTION_GAP,
			width: sheet.width,
			height: Math.max(0, stack.y - SECTION_GAP - (summary.y + summary.height + SECTION_GAP))
		},
		stack,
		waitingOn,
		commit
	};
}
var OPTION_GAP = 8;
/**
* One rect per option: a row on phone/tablet-portrait (there's no width to spare for a second column), a side-by-side
* card on tablet-landscape/desktop (D10's own "Your options" row) — until there isn't room for one at a readable
* width, at which point it wraps into more rows rather than squeezing every option into an unreadable sliver, the
* same floor `cardRow`/`wrapChipsToRows` hold for their own content.
*/
function defendOptionSlots(area, count, formFactor, weights) {
	if (count <= 0) return [];
	if (!isWide(formFactor) && weights && weights.length === count) {
		const total = weights.reduce((sum, weight) => sum + weight, 0);
		const room = area.height - OPTION_GAP * (count - 1);
		let y = area.y;
		return weights.map((weight) => {
			const height = room * weight / total;
			const slot = {
				x: area.x,
				y,
				width: area.width,
				height
			};
			y += height + OPTION_GAP;
			return slot;
		});
	}
	if (!isWide(formFactor)) {
		const height = (area.height - OPTION_GAP * (count - 1)) / count;
		return Array.from({ length: count }, (_unused, index) => ({
			x: area.x,
			y: area.y + index * (height + OPTION_GAP),
			width: area.width,
			height
		}));
	}
	const perRow = Math.max(1, Math.min(count, Math.floor((area.width + OPTION_GAP) / 228)));
	const rows = Math.ceil(count / perRow);
	const rowHeight = (area.height - OPTION_GAP * (rows - 1)) / rows;
	const slots = [];
	for (let row = 0; row < rows; row++) {
		const start = row * perRow;
		const inRow = Math.min(perRow, count - start);
		const width = (area.width - OPTION_GAP * (inRow - 1)) / inRow;
		for (let col = 0; col < inRow; col++) slots.push({
			x: area.x + col * (width + OPTION_GAP),
			y: area.y + row * (rowHeight + OPTION_GAP),
			width,
			height: rowHeight
		});
	}
	return slots;
}
/** A card scan's width over its height (63mm × 88mm). */
var CARD_ASPECT = 63 / 88;
var MATCHUP_PAD = 12;
var CAPTION_HEIGHT = 16;
function defendMatchupLayout(summary, formFactor) {
	const wide = isWide(formFactor);
	const innerTop = summary.y + MATCHUP_PAD + CAPTION_HEIGHT;
	const rowHeight = wide ? summary.height - 24 - 32 : Math.round((summary.height - 24 - 32) * .62);
	const cardHeight = Math.max(40, rowHeight);
	const cardWidth = Math.round(cardHeight * CARD_ASPECT);
	const middleWidth = Math.max(96, Math.min(150, Math.round(cardWidth * 1.1)));
	const attacker = {
		x: summary.x + MATCHUP_PAD,
		y: innerTop,
		width: cardWidth,
		height: cardHeight
	};
	const middle = {
		x: attacker.x + cardWidth + 8,
		y: innerTop,
		width: middleWidth,
		height: cardHeight
	};
	const target = {
		x: middle.x + middleWidth + 8,
		y: innerTop,
		width: cardWidth,
		height: cardHeight
	};
	const captionY = innerTop + cardHeight + 3;
	const attackerCaption = {
		x: attacker.x,
		y: captionY,
		width: cardWidth + Math.round(middleWidth * .3),
		height: CAPTION_HEIGHT
	};
	const targetCaption = {
		x: target.x - Math.round(middleWidth * .65),
		y: captionY,
		width: cardWidth + Math.round(middleWidth * .65),
		height: CAPTION_HEIGHT
	};
	const matchupRight = target.x + cardWidth;
	return {
		attacker,
		middle,
		target,
		attackerCaption,
		targetCaption,
		notes: wide ? {
			x: matchupRight + 16,
			y: innerTop,
			width: Math.max(0, summary.x + summary.width - MATCHUP_PAD - (matchupRight + 16)),
			height: summary.height - 24 - CAPTION_HEIGHT
		} : {
			x: summary.x + MATCHUP_PAD,
			y: captionY + CAPTION_HEIGHT + 2,
			width: summary.width - 24,
			height: Math.max(0, summary.y + summary.height - MATCHUP_PAD - (captionY + CAPTION_HEIGHT + 2))
		}
	};
}
/**
* How tall an option card is drawn in a cell `cellHeight` tall, given the height its text stack needs (pads
* included), and the scale that stack is drawn at. The card grows past its usual height to hold the stack, up to
* the whole cell; only when the cell itself is too short does the text step down. The card never ends above its
* own last line (issue #125: "2-5 of 10 HP" ran out of the bottom of the card).
*/
function defendOptionFit(cellHeight, contentHeight) {
	const height = Math.min(cellHeight, Math.max(190, contentHeight));
	return {
		height,
		scale: contentHeight > height ? height / contentHeight : 1
	};
}
/** Where an option card's scan goes, or null when the card is too narrow to hold one beside its text. */
function defendOptionPicture(slot) {
	const height = Math.min(slot.height - 16, 160);
	const width = Math.round(height * CARD_ASPECT);
	if (height < 40 || slot.width - width - 30 < 120) return null;
	return {
		x: slot.x + 8,
		y: slot.y + 8,
		width,
		height
	};
}
/** Height of the one-line captions in the matchup's middle column ("base atk", "+1 boost"). */
var MIDDLE_LABEL_HEIGHT = 12;
/** A stat number's drawn height over its font size, with a little to spare for the glyphs' descent. */
var STAT_HEIGHT_RATIO = 1.2;
function defendMiddleLayout(mid) {
	const boostLabelY = mid.y + mid.height - MIDDLE_LABEL_HEIGHT;
	const wanted = Math.min(44, Math.max(18, Math.round(mid.height * .24)));
	const variants = [
		{
			label: true,
			half: 10
		},
		{
			label: false,
			half: 10
		},
		{
			label: false,
			half: 6
		}
	];
	let result = null;
	for (const [index, variant] of variants.entries()) {
		const atkY = mid.y + (variant.label ? 15 : 2);
		const limit = boostLabelY - 2 - variant.half;
		const roomy = atkY + wanted + 16;
		const arrowY = Math.min(roomy, limit);
		const fits = Math.floor((arrowY - variant.half - 2 - atkY) / STAT_HEIGHT_RATIO);
		const atkSize = arrowY === roomy ? wanted : Math.min(wanted, fits);
		const backsY = arrowY + 14;
		result = {
			baseLabelY: variant.label ? mid.y + 2 : null,
			atkY,
			atkSize: Math.max(10, atkSize),
			arrowY,
			arrowHalf: variant.half,
			backsY,
			backHeight: Math.min(64, boostLabelY - 4 - backsY),
			boostLabelY
		};
		if (atkSize >= 16 || index === variants.length - 1) break;
	}
	return result;
}
// src/view/villain-defend-layout.ts
/**
* The docked defend decision's geometry (B1 desktop, TB1 tablet landscape, TB3 tablet portrait in
* `artifacts/design-screenshots/villain-phase/`).
*
* The villain phase's dock grows for a defend (`view/villain-dock.ts`: the wide rail on desktop, the tall band on a
* tablet in landscape, the tab panel on a phone or a tablet in portrait), and the choice is drawn inside it instead of
* on the full-screen sheet. Top to bottom:
*  - the header: the eyebrow ("VILLAIN PHASE · STEP 2 · …"), the title ("RHINO ATTACKS YOU") and EXPAND, which opens
*    the full-screen sheet instead;
*  - the matchup: the attacker's scan, BASE ATK and the arrow, the defender's scan, the facedown boost, a note;
*  - "DECLARE A DEFENDER" and the options, as cards side by side where the width allows (the picture over the text) or
*    as rows (the picture beside the text), wrapping to more rows rather than squeezing;
*  - the stack, bottom left, and CONFIRM, bottom right. On a tabbed layout CONFIRM is in the footer (the action bar's
*    place, at the thumb), the stack takes the panel's foot.
*
* The dock is proportional to the viewport (about 600 to 1100 wide on desktop), so nothing here assumes a width: the
* options reflow between one and three across, the matchup's cards scale with the height they are given, and when the
* height is short the matchup and the option cards give back, then the stack goes, before anything overlaps.
*
* Pure geometry, no text measurement.
*/
var CARD_RATIO = 63 / 88;
var GAP = 10;
var LABEL_HEIGHT = 20;
var STACK_HEIGHT = 60;
/** The matchup chrome around its scans: the padding and the two caption lines (`defendMatchupLayout`). */
var MATCHUP_CHROME = 56;
var MATCHUP_CARD_PREF = {
	rail: 150,
	band: 96,
	tab: 130
};
var TOP_OPTION = {
	pref: 262,
	min: 196
};
var LEFT_OPTION = {
	pref: 116,
	min: 84
};
var DENSE_OPTION = {
	pref: 84,
	min: 64
};
var clamp = (value, low, high) => Math.max(low, Math.min(high, value));
function villainDefendLayout(input) {
	const { panel, kind } = input;
	const count = Math.max(1, input.optionCount);
	const pad = kind === "tab" ? 12 : 20;
	const x = panel.x + pad;
	const width = Math.max(0, panel.width - pad * 2);
	const bottom = panel.y + panel.height - pad;
	const compact = panel.height < 560 || panel.width < 480;
	const expandWidth = compact ? 104 : 116;
	const expand = {
		x: x + width - expandWidth,
		y: panel.y + pad,
		width: expandWidth,
		height: hit.target
	};
	const footerTuck = kind === "tab" && (input.footer ?? null) !== null;
	const tuckWidth = compact ? 96 : 112;
	const headerTuck = {
		x: expand.x - 8 - tuckWidth,
		y: expand.y,
		width: tuckWidth,
		height: hit.target
	};
	const headerRight = footerTuck ? expand.x : headerTuck.x;
	const eyebrow = {
		x,
		y: panel.y + pad,
		width: Math.max(0, headerRight - 12 - x),
		height: 16
	};
	const titleHeight = compact ? 28 : 36;
	const title = {
		x,
		y: eyebrow.y + 20,
		width: eyebrow.width,
		height: titleHeight
	};
	const headerBottom = Math.max(title.y + title.height, expand.y + expand.height);
	const footer = input.footer ?? null;
	const confirmInFooter = kind === "tab" && footer !== null;
	const confirmHeight = hit.primary + 4;
	const confirmWidth = clamp(Math.round(width * .46), Math.min(width, 240), 430);
	const bottomRowFor = (withStack) => confirmInFooter ? withStack ? STACK_HEIGHT : 0 : Math.max(confirmHeight, withStack ? STACK_HEIGHT : 0);
	const optionsTop0 = headerBottom + 10;
	const plan = (orientation, withStack, dense = false, noMatchup = false) => {
		const across = orientation === "top" ? clamp(Math.floor((width + GAP) / 180), 1, count) : clamp(Math.floor((width + GAP) / 310), 1, count);
		const rows = Math.ceil(count / across);
		const spec = dense ? DENSE_OPTION : orientation === "top" ? TOP_OPTION : LEFT_OPTION;
		const rowsHeight = (rowHeight) => rows * rowHeight + (rows - 1) * GAP;
		const room = bottom - bottomRowFor(withStack) - (bottomRowFor(withStack) > 0 ? 12 : 0) - optionsTop0;
		const fixed = 38;
		const matchupPref = noMatchup ? 0 : MATCHUP_CARD_PREF[kind] + MATCHUP_CHROME;
		const matchupMin = noMatchup ? 0 : 112;
		const matchupHeight = clamp(room - fixed - rowsHeight(spec.pref), matchupMin, matchupPref);
		const optionHeight = clamp((room - fixed - matchupHeight - (rows - 1) * GAP) / rows, spec.min, spec.pref);
		return {
			orientation,
			across,
			matchupHeight,
			optionHeight,
			fits: matchupHeight + fixed + rowsHeight(optionHeight) <= room + .5,
			withStack,
			dense
		};
	};
	const candidates = [
		plan("top", true),
		plan("left", true),
		plan("top", false),
		plan("left", false),
		plan("left", false, true),
		plan("left", false, true, true)
	];
	const chosen = candidates.find((candidate) => candidate.fits) ?? candidates[candidates.length - 1];
	const { orientation, across, withStack } = chosen;
	const fit = chosen;
	const matchup = {
		x,
		y: optionsTop0,
		width,
		height: Math.round(fit.matchupHeight)
	};
	const matchupParts = defendMatchupLayout(matchup, "desktop");
	const optionsLabel = {
		x,
		y: matchup.y + matchup.height + 12,
		width,
		height: LABEL_HEIGHT
	};
	const optionsTop = optionsLabel.y + LABEL_HEIGHT + 6;
	const optionHeight = Math.round(fit.optionHeight);
	const cellWidth = (width - GAP * (across - 1)) / across;
	const options = Array.from({ length: count }, (_unused, i) => ({
		x: x + i % across * (cellWidth + GAP),
		y: optionsTop + Math.floor(i / across) * (optionHeight + GAP),
		width: cellWidth,
		height: optionHeight
	}));
	const confirm = confirmInFooter && footer ? {
		x: footer.x + 8,
		y: footer.y + 6,
		width: Math.round((footer.width - 24) * .62),
		height: Math.max(hit.target, footer.height - 12)
	} : {
		x: x + width - confirmWidth,
		y: bottom - confirmHeight,
		width: confirmWidth,
		height: confirmHeight
	};
	const tuck = confirmInFooter && footer ? {
		x: confirm.x + confirm.width + 8,
		y: confirm.y,
		width: footer.x + footer.width - 8 - (confirm.x + confirm.width + 8),
		height: confirm.height
	} : headerTuck;
	const stackHeight = withStack ? STACK_HEIGHT : 0;
	return {
		kind,
		panel,
		compact,
		eyebrow,
		title,
		expand,
		tuck,
		matchup,
		matchupParts,
		optionsLabel,
		options,
		orientation,
		stack: confirmInFooter ? {
			x,
			y: bottom - stackHeight,
			width,
			height: stackHeight
		} : {
			x,
			y: bottom - Math.max(stackHeight, 0),
			width: Math.max(0, confirm.x - 16 - x),
			height: stackHeight
		},
		confirm,
		confirmInFooter,
		fits: chosen.fits,
		dense: chosen.dense
	};
}
/** What a card's text stack (title, cost, damage, HP line) needs at its least. */
var TEXT_STACK_MIN = 112;
function villainDefendOptionParts(slot, orientation) {
	if (orientation === "top") {
		const room = slot.height - 10 - TEXT_STACK_MIN - 8;
		const height = Math.min(room, 170, Math.round((slot.width - 20) / CARD_RATIO));
		if (height < 56) return {
			picture: null,
			text: {
				x: slot.x + 10,
				y: slot.y + 10,
				width: slot.width - 20,
				height: slot.height - 20
			}
		};
		const picture = {
			x: slot.x + 10,
			y: slot.y + 10,
			width: Math.round(height * CARD_RATIO),
			height
		};
		const top = picture.y + picture.height + 8;
		return {
			picture,
			text: {
				x: slot.x + 10,
				y: top,
				width: slot.width - 20,
				height: slot.y + slot.height - 10 - top
			}
		};
	}
	const height = Math.min(slot.height - 20, 150);
	const width = Math.round(height * CARD_RATIO);
	const room = slot.width - width - 30;
	if (height < 56 || room < 110) return {
		picture: null,
		text: {
			x: slot.x + 10,
			y: slot.y + 10,
			width: slot.width - 20,
			height: slot.height - 20
		}
	};
	const picture = {
		x: slot.x + 10,
		y: slot.y + 10,
		width,
		height
	};
	return {
		picture,
		text: {
			x: picture.x + width + 10,
			y: slot.y + 10,
			width: room,
			height: slot.height - 20
		}
	};
}
/** The least room beside an option's picture that holds a trigger + button glyph pair. */
var DEFEND_PICK_BESIDE = 50;
/** Below this a caption is not read at a glance across a phone; the tag then says less, larger. */
var TAG_READABLE_SIZE = 12;
/** "Villain phase · step 2 — the villain activates" as the mockups set it: "VILLAIN PHASE · STEP 2 · THE VILLAIN ACTIVATES". */
var defendEyebrowOf = (eyebrow) => eyebrow.replace(/\s+—\s+/, " · ").toUpperCase();
/** "2–5 damage" as the cards set it: "2–5 DMG". */
var defendDamageOf = (headline) => headline.replace(/\s*damage$/i, " DMG").toUpperCase();
function drawVillainDefendPanel(scene, args) {
	const { layout, view, game } = args;
	const stops = /* @__PURE__ */ new Map();
	const compact = layout.compact;
	const ground = scene.add.graphics();
	ground.fillStyle(surface.ink.hex, 1).fillRect(layout.panel.x, layout.panel.y, layout.panel.width, layout.panel.height);
	ground.lineStyle(border.object, surface.paper.hex, 1);
	ground.strokeRect(layout.panel.x, layout.panel.y, layout.panel.width, layout.panel.height);
	const cause = view.summary.cause;
	const eyebrow = label(scene, layout.eyebrow.x, layout.eyebrow.y, args.decider ? `${args.decider.toUpperCase()} · ${defendEyebrowOf(cause.eyebrow)}` : defendEyebrowOf(cause.eyebrow), {
		...typeRole.label,
		size: compact ? 9 : 11
	}, cause.kind === "cardEffect" ? signal.caution.hex : surface.paper.hex, 1);
	fitText(eyebrow, layout.eyebrow.width, compact ? 9 : 11);
	const title = scene.add.text(layout.title.x, layout.title.y, `${view.summary.attackerName} attacks ${view.summary.targetName}`.toUpperCase(), textStyle({ ...typeRole.screenTitle }, accent.heroRed.hex)).setOrigin(0, 0).setLetterSpacing(1);
	fitText(title, layout.title.width, compact ? 28 : 40);
	const expand = new McButton(scene, {
		kind: "onInk",
		label: args.expandLabel,
		type: typeRole.label,
		rect: layout.expand,
		onClick: args.onExpand
	});
	args.buttons.push(expand);
	args.hint?.(expand, ["expand"], null, false);
	stops.set("expand", {
		rect: layout.expand,
		activate: args.onExpand
	});
	if (layout.matchup.height > 0) drawMatchup(scene, layout, view, game);
	label(scene, layout.optionsLabel.x, layout.optionsLabel.y + 4, "Declare a defender", typeRole.label, surface.paper.hex, ink.label);
	view.options.forEach((option, index) => {
		const slot = layout.options[index];
		if (!slot) return;
		drawOption(scene, layout, slot, option, option.optionId === args.selected, game, args.pickHint);
		const zone = scene.add.zone(slot.x, slot.y, slot.width, slot.height).setOrigin(0, 0).setInteractive({ useHandCursor: true });
		onTap(zone, () => args.onSelect(option.optionId), `villain-defend:${option.optionId}`);
		const picture = villainDefendOptionParts(slot, layout.orientation).picture;
		const hp = option.hpNow && option.hpAfterRange ? {
			...option.hpNow,
			...option.hpAfterRange
		} : void 0;
		if (picture) readableScan(scene, option.pictureInstanceId, picture, () => args.onSelect(option.optionId), hp);
		stops.set(`option:${option.optionId}`, {
			rect: slot,
			activate: () => args.onSelect(option.optionId)
		});
	});
	drawStack(scene, layout.stack, view);
	const picked = view.options.find((option) => option.optionId === args.selected) ?? null;
	if (layout.confirmInFooter && args.footer) scene.add.graphics().fillStyle(surface.ink.hex, 1).fillRect(args.footer.x, args.footer.y, args.footer.width, args.footer.height);
	const confirm = new McButton(scene, {
		kind: "primary",
		label: picked ? `Confirm: ${picked.title} ▸` : "Confirm ▸",
		type: typeRole.barTitle,
		rect: layout.confirm,
		enabled: picked !== null,
		reason: "choose a defender to continue",
		onClick: args.onConfirm
	});
	args.buttons.push(confirm);
	args.hint?.(confirm, ["activate"], "confirm", picked !== null);
	stops.set("confirm", {
		rect: layout.confirm,
		activate: args.onConfirm
	});
	const tuck = new McButton(scene, {
		kind: "onInk",
		label: args.tuckLabel,
		type: typeRole.label,
		rect: layout.tuck,
		onClick: args.onTuck
	});
	args.buttons.push(tuck);
	args.hint?.(tuck, ["peek"], null, false);
	stops.set("tuck", {
		rect: layout.tuck,
		activate: args.onTuck
	});
	return stops;
}
/** A card's scan at its current face, with a plain ink plate until (or unless) the image arrives. */
function drawScan(scene, game, instanceId, rect) {
	const source = artFor(cardOf(game, instanceId), faceOf(game, instanceId));
	const key = source ? cardArt(scene).request(scene, source) : null;
	if (key && drawArt(scene, key, rect, { fit: "contain" })) return;
	scene.add.graphics().fillStyle(surface.ink.hex, .85).fillRect(rect.x, rect.y, rect.width, rect.height);
}
/**
* A card picture's own press target, so the desktop hover popover opens on it (it only opens over a card that is its
* own tap target) and a hold or right-click reads it in Inspect, as on the full defend sheet. A tap does `tap`, or
* opens Inspect too.
*/
function readableScan(scene, instanceId, rect, tap, hp) {
	if (rect.width <= 0 || rect.height <= 0) return;
	const zone = scene.add.zone(rect.x, rect.y, rect.width, rect.height).setOrigin(0, 0).setInteractive({ useHandCursor: true });
	const inspect = () => {
		scene.scene.launch(SCENES.inspect, { instanceId });
		scene.scene.bringToTop(SCENES.inspect);
	};
	bindHoldTarget(scene, zone, {
		key: `defend-scan:${instanceId}:${Math.round(rect.x)}`,
		onTap: tap ?? inspect,
		onInspect: inspect
	});
	noteHoverCard(scene, instanceId, rect, hp);
}
/** The attacker, BASE ATK and an arrow, the defender, the facedown boost, and the note (the sheet's "incoming attack"). */
function drawMatchup(scene, layout, view, game) {
	const parts = layout.matchupParts;
	const summary = view.summary;
	const g = scene.add.graphics();
	paintPanel(g, layout.matchup, "card", "rest");
	drawScan(scene, game, summary.attackerInstanceId, parts.attacker);
	drawScan(scene, game, summary.targetInstanceId, parts.target);
	for (const [id, rect] of [[summary.attackerInstanceId, parts.attacker], [summary.targetInstanceId, parts.target]]) readableScan(scene, id, rect);
	g.lineStyle(3, accent.heroRed.hex, 1).strokeRect(parts.target.x - 2, parts.target.y - 2, parts.target.width + 4, parts.target.height + 4);
	fitText(scene.add.text(parts.attackerCaption.x, parts.attackerCaption.y, summary.attackerName, textStyle(typeRole.rowTitle, surface.ink.hex)), parts.attackerCaption.width, typeRole.rowTitle.size);
	const targetTag = scene.add.text(parts.targetCaption.x + parts.targetCaption.width, parts.targetCaption.y, summary.targetCaption, textStyle(typeRole.rowTitle, accent.heroRed.hex)).setOrigin(1, 0);
	fitText(targetTag, parts.targetCaption.width, typeRole.rowTitle.size);
	if (Number.parseFloat(String(targetTag.style.fontSize)) < TAG_READABLE_SIZE) {
		targetTag.setText(summary.targetCardName);
		fitText(targetTag, parts.targetCaption.width, typeRole.rowTitle.size);
	}
	const mid = parts.middle;
	const midX = mid.x + mid.width / 2;
	const column = defendMiddleLayout(mid);
	if (column.baseLabelY !== null) label(scene, midX, column.baseLabelY, "base atk", typeRole.label, surface.ink.hex, ink.label).setOrigin(.5, 0);
	scene.add.text(midX, column.atkY, String(summary.baseAtk), textStyle(typeRole.stat, accent.heroRed.hex)).setOrigin(.5, 0).setFontSize(column.atkSize);
	const half = column.arrowHalf;
	g.fillStyle(accent.heroRed.hex, 1).fillRect(mid.x + 4, column.arrowY - 3, mid.width - 20, 6);
	g.fillTriangle(mid.x + mid.width - 18, column.arrowY - half, mid.x + mid.width - 18, column.arrowY + half, mid.x + mid.width - 2, column.arrowY);
	const boosts = Math.min(summary.facedownCount, 4);
	if (boosts > 0 && column.backHeight >= 22) {
		const backWidth = Math.round(column.backHeight * (63 / 88));
		const step = boosts > 1 ? Math.min(backWidth + 4, (mid.width - backWidth) / (boosts - 1)) : 0;
		const rowWidth = backWidth + step * (boosts - 1);
		const backKey = cardArt(scene).request(scene, CARD_BACKS.encounter);
		for (let index = 0; index < boosts; index++) {
			const rect = {
				x: midX - rowWidth / 2 + index * step,
				y: column.backsY,
				width: backWidth,
				height: column.backHeight
			};
			if (!drawArt(scene, backKey, rect, { fit: "cover" })) g.fillStyle(surface.ink.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
		}
	}
	const boostText = boostLabelOf(summary, mid.width < 120);
	if (boostText !== null) label(scene, midX, column.boostLabelY, boostText, typeRole.label, surface.ink.hex, ink.secondary).setOrigin(.5, 0);
	const notes = parts.notes;
	if (notes.width < 120) return;
	const lines = [
		...summary.forcedNotes.map((text) => ({
			text,
			role: "body"
		})),
		...summary.boostAbilityNote ? [{
			text: summary.boostAbilityNote,
			role: "body"
		}] : [],
		{
			text: `Play a defense event: ${view.defenseEventsNote}`,
			role: "body"
		},
		...view.rangeCaveat ? [{
			text: view.rangeCaveat,
			role: "body"
		}] : []
	];
	let y = notes.y;
	for (const line of lines) {
		const style = line.role === "label" ? textStyle(typeRole.label, surface.ink.hex, ink.label) : textStyle(typeRole.body, surface.ink.hex, ink.secondary);
		const text = scene.add.text(notes.x, y, line.text, style).setWordWrapWidth(notes.width);
		if (y + text.height > notes.y + notes.height) {
			text.destroy();
			break;
		}
		y += text.height + 4;
	}
}
/** Whether `words` fit `width` at `role`'s size, measured on a throwaway label. */
function fitsAt(scene, words, width, role) {
	const probe = label(scene, 0, 0, words, role, surface.ink.hex, 1);
	const fits = probe.width <= width;
	probe.destroy();
	return fits;
}
/** The option's HP line in full where it fits the card, else as the table writes HP ("3/4 HP → 0–1 LEFT"). */
function hpLineFitting(scene, option, width, role) {
	const full = (option.hpLine ?? "").toUpperCase();
	return fitsAt(scene, full, width, role) || !option.hpLineShort ? full : option.hpLineShort.toUpperCase();
}
/** One defender card: picture, title, what it exhausts, the damage range and what is left. Selected rings red with a check. */
function drawOption(scene, layout, slot, option, selected, game, pickHint) {
	const g = scene.add.graphics();
	paintPanel(g, slot, "card", selected ? "selected" : "rest");
	if (selected) g.lineStyle(4, accent.heroRed.hex, 1).strokeRect(slot.x - 2, slot.y - 2, slot.width + 4, slot.height + 4);
	const parts = villainDefendOptionParts(slot, layout.orientation);
	if (parts.picture) drawScan(scene, game, option.pictureInstanceId, parts.picture);
	const text = parts.text;
	const small = slot.height < 150;
	if (layout.dense) {
		drawDenseOption(scene, text, option, selected, pickHint);
		return;
	}
	let y = text.y;
	const title = scene.add.text(text.x, y, selected ? `${option.title} ✓` : option.title, textStyle({
		...typeRole.rowTitle,
		size: small ? 13 : 16
	}, surface.ink.hex));
	const picture = parts.picture;
	const besidePicture = picture && slot.x + slot.width - 10 - (picture.x + picture.width) >= DEFEND_PICK_BESIDE ? {
		x: picture.x + picture.width,
		y: picture.y,
		width: slot.x + slot.width - 10 - picture.x - picture.width,
		height: 22
	} : null;
	fitText(title, pickHint && !besidePicture ? text.width - 72 : text.width, small ? 13 : 16);
	pickHint?.(option.optionId, besidePicture ?? {
		x: text.x,
		y,
		width: text.width,
		height: title.height
	});
	y += title.height + 2;
	const costLine = option.kind === "decline" ? "Stays ready." : `Exhausts ${option.exhaustsNames.join(", ")}${option.defenseReduction > 0 ? ` · DEF ${option.defenseReduction}` : ""}.`;
	const cost = scene.add.text(text.x, y, costLine, textStyle({
		...typeRole.body,
		size: small ? 11 : 12
	}, surface.ink.hex, ink.secondary)).setWordWrapWidth(text.width).setMaxLines(2);
	y += cost.height + 4;
	const damage = scene.add.text(text.x, y, defendDamageOf(option.damageHeadline), textStyle(typeRole.stat, accent.heroRed.hex));
	fitText(damage, text.width, small ? 24 : 34);
	y += damage.height + 2;
	const hpLines = [...option.hpLine ? [hpLineFitting(scene, option, text.width, {
		...typeRole.label,
		size: small ? 9 : 10
	})] : [], ...option.defeatAt !== null ? [`DEFEATED AT ${option.defeatAt}+`] : []];
	for (const line of hpLines) {
		const hp = label(scene, text.x, y, line, {
			...typeRole.label,
			size: small ? 9 : 10
		}, surface.ink.hex, ink.secondary);
		hp.setWordWrapWidth(text.width).setMaxLines(2);
		y += hp.height + 2;
	}
	const rest = option.consequences.filter((line) => !line.endsWith(" is defeated."));
	const room = Math.floor((text.y + text.height - y) / 14);
	if (rest.length > 0 && room >= 1) scene.add.text(text.x, y + 2, rest.join(" "), textStyle({
		...typeRole.body,
		size: 11
	}, surface.ink.hex, ink.secondary)).setWordWrapWidth(text.width).setMaxLines(room);
}
/** The dense shape: the title and the damage on one line, what it exhausts and the HP left under it. */
function drawDenseOption(scene, text, option, selected, pickHint) {
	const damage = scene.add.text(text.x + text.width, text.y, defendDamageOf(option.damageHeadline), textStyle(typeRole.stat, accent.heroRed.hex)).setOrigin(1, 0);
	fitText(damage, text.width * .4, 20);
	const title = scene.add.text(text.x, text.y, selected ? `${option.title} ✓` : option.title, textStyle({
		...typeRole.rowTitle,
		size: 13
	}, surface.ink.hex));
	fitText(title, Math.max(1, text.width - damage.width - 8), 13);
	const costLine = option.kind === "decline" ? "Stays ready." : `Exhausts ${option.exhaustsNames.join(", ")}${option.defenseReduction > 0 ? ` · DEF ${option.defenseReduction}` : ""}.`;
	const cost = scene.add.text(text.x, text.y + Math.max(title.height, damage.height) + 2, costLine, textStyle({
		...typeRole.body,
		size: 11
	}, surface.ink.hex, ink.secondary)).setWordWrapWidth(pickHint ? text.width - 72 : text.width).setMaxLines(1);
	pickHint?.(option.optionId, {
		x: text.x,
		y: cost.y,
		width: text.width,
		height: cost.height
	});
	const defeat = option.defeatAt !== null ? [`DEFEATED AT ${option.defeatAt}+`] : [];
	const full = [...option.hpLine ? [option.hpLine.toUpperCase()] : [], ...defeat].join(" · ");
	const short = [...option.hpLineShort ? [option.hpLineShort.toUpperCase()] : [], ...defeat].join(" · ");
	const hp = fitsAt(scene, full, text.width, {
		...typeRole.label,
		size: 9
	}) ? full : short;
	if (hp) {
		const hpText = label(scene, text.x, cost.y + cost.height + 2, hp, {
			...typeRole.label,
			size: 9
		}, surface.ink.hex, ink.secondary);
		fitText(hpText, text.width, 9);
	}
}
/** "THE STACK · 2", the open window in yellow with "← here". */
function drawStack(scene, rect, view) {
	if (rect.height <= 0 || rect.width < 80) return;
	label(scene, rect.x, rect.y, `The stack · ${view.stack.length}`, typeRole.label, surface.paper.hex, ink.body);
	let y = rect.y + 18;
	for (const row of view.stack) {
		if (y + 14 > rect.y + rect.height) break;
		const style = row.openWindow ? textStyle({
			...typeRole.body,
			size: 12
		}, signal.caution.hex, 1) : textStyle({
			...typeRole.body,
			size: 12
		}, surface.paper.hex, ink.secondary);
		const line = scene.add.text(rect.x, y, row.openWindow ? `${row.label} ← here` : row.label, style).setWordWrapWidth(rect.width).setMaxLines(1);
		y += line.height + 2;
	}
}
// src/view/choice-source-panel-layout.ts
/**
* Rail on desktop, tablet landscape and a phone on its side: a wide sheet already sits short of the viewport's width,
* and a phone held sideways has width to spare but no height (about 390 px), where a strip above the options would
* leave them no room at all. Strip on a portrait phone and tablet portrait, where the sheet is close to the full
* width and there is nothing to put beside it.
*/
function sourcePanelModeFor(formFactor) {
	return formFactor === "desktop" || formFactor === "tabletLandscape" || formFactor === "phoneLandscape" ? "rail" : "strip";
}
/** How much width the rail needs beside the sheet, gap included — 0 in strip mode, where nothing sits beside it. */
function railReserve(formFactor) {
	return sourcePanelModeFor(formFactor) === "rail" ? 258 : 0;
}
/** How much height the strip needs at the top of the sheet, its own trailing gap included — 0 in rail mode. */
function stripReserve(formFactor) {
	return sourcePanelModeFor(formFactor) === "strip" ? 94 : 0;
}
var RAIL_PAD = 12;
var STRIP_PAD = 8;
/** A portrait scan's own height/width ratio (300×419 — the pool's own card scans), so the art slot never distorts one. */
var CARD_ASPECT_HW = 419 / 300;
/**
* The rail directly to the left of `sheet`, matching its height. Call only after `sheet` has already had
* `railReserve(formFactor)` subtracted from whatever width budget it was centered against — this function places the
* rail relative to the sheet it's handed, it does not itself make room.
*/
function sourceRailPlacement(sheet) {
	const rail = {
		x: sheet.x - 18 - 240,
		y: sheet.y,
		width: 240,
		height: sheet.height
	};
	const artWidth = Math.max(0, rail.width - 24);
	const artHeight = Math.max(0, Math.min(Math.round(artWidth * CARD_ASPECT_HW), Math.round(rail.height * .5)));
	const art = {
		x: rail.x + RAIL_PAD,
		y: rail.y + RAIL_PAD,
		width: artWidth,
		height: artHeight
	};
	const textTop = art.y + art.height + (artHeight > 0 ? 10 : 0);
	return {
		mode: "rail",
		rail,
		art,
		text: {
			x: rail.x + RAIL_PAD,
			y: textTop,
			width: artWidth,
			height: Math.max(0, rail.y + rail.height - RAIL_PAD - textTop)
		}
	};
}
/** The strip filling `area` exactly — a thumbnail on the left, the text column filling the rest. */
function sourceStripPlacement(area) {
	const thumbHeight = Math.max(0, area.height - 16);
	const thumbWidth = Math.round(thumbHeight / CARD_ASPECT_HW);
	const thumb = {
		x: area.x + STRIP_PAD,
		y: area.y + STRIP_PAD,
		width: thumbWidth,
		height: thumbHeight
	};
	const textX = thumb.x + thumb.width + (thumbWidth > 0 ? 10 : 0);
	return {
		mode: "strip",
		strip: area,
		thumb,
		text: {
			x: textX,
			y: area.y + STRIP_PAD,
			width: Math.max(0, area.x + area.width - STRIP_PAD - textX),
			height: thumbHeight
		}
	};
}
// src/ui/source-card-panel.ts
function drawSourceCardPanel(scene, placement, panel, onInspect) {
	const outer = placement.mode === "rail" ? placement.rail : placement.strip;
	if (outer.width <= 0 || outer.height <= 0) return;
	const g = scene.add.graphics();
	paintPanel(g, outer, "card", "rest");
	const art = placement.mode === "rail" ? placement.art : placement.thumb;
	if (art.width > 0 && art.height > 0) {
		scene.add.graphics().fillStyle(surface.parchment.hex, 1).fillRect(art.x, art.y, art.width, art.height);
		const key = cardArt(scene).request(scene, panel.art);
		if (!drawArt(scene, key, art, { fit: "contain" })) label(scene, art.x + art.width / 2, art.y + art.height / 2, "no scan", typeRole.label, surface.ink.hex, ink.meta).setOrigin(.5);
	}
	if (onInspect) {
		const zone = scene.add.zone(outer.x, outer.y, outer.width, outer.height).setOrigin(0, 0).setInteractive({ useHandCursor: true });
		bindHoldTarget(scene, zone, {
			key: `source:${panel.instanceId}`,
			onTap: onInspect,
			onInspect
		});
		if (art.width > 0 && art.height > 0) {
			const artZone = scene.add.zone(art.x, art.y, art.width, art.height).setOrigin(0, 0).setInteractive({ useHandCursor: true });
			bindHoldTarget(scene, artZone, {
				key: `source-art:${panel.instanceId}`,
				onTap: onInspect,
				onInspect
			});
			noteHoverCard(scene, panel.instanceId, art);
		}
	}
	const { x: textX, y: textY, width: textWidth, height: textHeight } = placement.text;
	if (textWidth <= 0 || textHeight <= 0) return;
	let cursorY = textY;
	if (placement.mode === "rail") {
		label(scene, textX, textY, "SOURCE CARD", typeRole.label, surface.ink.hex, ink.label);
		cursorY += 13;
	}
	const nameSize = placement.mode === "rail" ? 15 : 13;
	const nameText = scene.add.text(textX, cursorY, panel.name, textStyle({
		...typeRole.rowTitle,
		size: nameSize
	}, surface.ink.hex)).setOrigin(0, 0).setWordWrapWidth(textWidth).setMaxLines(placement.mode === "rail" ? 2 : 1);
	fitText(nameText, textWidth, nameSize);
	cursorY += nameText.height + 3;
	if (placement.mode === "rail" && panel.typeLine) {
		const typeText = scene.add.text(textX, cursorY, panel.typeLine, textStyle(typeRole.label, surface.ink.hex, ink.secondary)).setOrigin(0, 0).setWordWrapWidth(textWidth).setMaxLines(1);
		cursorY += typeText.height + 4;
	}
	if (panel.abilityLine) {
		const abilityText = scene.add.text(textX, cursorY, panel.abilityLine, textStyle(typeRole.emphasis, surface.ink.hex)).setOrigin(0, 0).setWordWrapWidth(textWidth).setMaxLines(placement.mode === "rail" ? 2 : 1);
		cursorY += abilityText.height + 4;
	}
	const rulesBottom = textY + textHeight;
	if (cursorY >= rulesBottom) return;
	const lineHeight = typeRole.body.size * typeRole.body.lineHeight;
	const room = Math.max(0, Math.floor((rulesBottom - cursorY) / lineHeight));
	const lines = placement.mode === "strip" ? Math.max(2, room) : room;
	if (lines <= 0) return;
	const color = placement.mode === "strip" ? ink.secondary : void 0;
	const rules = scene.add.text(textX, cursorY, panel.rulesText, textStyle(typeRole.body, surface.ink.hex, color)).setOrigin(0, 0).setWordWrapWidth(textWidth);
	if (rules.getWrappedText(panel.rulesText).length > lines) {
		const shown = Math.max(1, lines - 1);
		rules.setMaxLines(shown);
		if (onInspect) label(scene, textX, cursorY + shown * lineHeight + 2, "Tap the card to read it all", typeRole.label, surface.ink.hex, ink.label);
	}
}
var INSTRUCTION_PAD_RAIL = 12;
var INSTRUCTION_PAD_STRIP = 8;
/**
* The strip height (phone) a text-only source panel needs to show its whole rule: the printed text is never cut, so the
* sheet gives the strip as much height as the wrapped text takes (`drawInstructionSourcePanel`'s strip case). Never
* less than `minHeight`, the room a card strip gets.
*/
function instructionStripHeight(scene, instruction, stripWidth, minHeight) {
	const textWidth = Math.max(1, stripWidth - 16);
	const copy = instruction.kind === "campaign" ? setupCallCopyFor(instruction.instructionId) : null;
	const measure = (text, spec, size) => {
		const probe = scene.add.text(0, 0, text, textStyle(size ? {
			...spec,
			size
		} : spec, surface.ink.hex)).setWordWrapWidth(textWidth);
		const height = probe.height;
		probe.destroy();
		return height;
	};
	const header = measure(instructionHeaderName(instruction), typeRole.rowTitle, 13);
	const citation = measure(instruction.citation, typeRole.label);
	const body = measure(copy ? copy.explain : instruction.text, typeRole.body);
	const total = 29 + header + 3 + citation + 4 + body;
	return Math.max(minHeight, Math.ceil(total));
}
/**
* A pending choice's source panel when there is no card to show — a setup instruction instead (MC27 p. 22's
* reputation node 9: "Setup: In player order, each player must search…", `view/choice-source.ts`'s
* `choiceInstructionOf`). Same outer frame and placement as `drawSourceCardPanel`, but text-only throughout: no
* art slot to reserve, so the whole placement (minus its own padding) is the text column.
*/
function drawInstructionSourcePanel(scene, placement, instruction) {
	const outer = placement.mode === "rail" ? placement.rail : placement.strip;
	if (outer.width <= 0 || outer.height <= 0) return;
	const g = scene.add.graphics();
	paintPanel(g, outer, "card", "rest");
	const pad = placement.mode === "rail" ? INSTRUCTION_PAD_RAIL : INSTRUCTION_PAD_STRIP;
	const textX = outer.x + pad;
	const textY = outer.y + pad;
	const textWidth = Math.max(0, outer.width - pad * 2);
	const textHeight = Math.max(0, outer.height - pad * 2);
	if (textWidth <= 0 || textHeight <= 0) return;
	label(scene, textX, textY, "SOURCE", typeRole.label, surface.ink.hex, ink.label);
	let cursorY = textY + 13;
	const headerSize = placement.mode === "rail" ? 15 : 13;
	const headerText = scene.add.text(textX, cursorY, instructionHeaderName(instruction), textStyle({
		...typeRole.rowTitle,
		size: headerSize
	}, surface.ink.hex)).setOrigin(0, 0).setWordWrapWidth(textWidth).setMaxLines(2);
	fitText(headerText, textWidth, headerSize);
	cursorY += headerText.height + 3;
	const citationText = scene.add.text(textX, cursorY, instruction.citation, textStyle(typeRole.label, surface.ink.hex, ink.secondary)).setOrigin(0, 0).setWordWrapWidth(textWidth).setMaxLines(1);
	cursorY += citationText.height + 4;
	const bottom = textY + textHeight;
	if (cursorY >= bottom) return;
	const copy = instruction.kind === "campaign" ? setupCallCopyFor(instruction.instructionId) : null;
	if (copy && placement.mode === "rail") {
		const explain = scene.add.text(textX, cursorY, copy.explain, textStyle(typeRole.emphasis, surface.ink.hex)).setOrigin(0, 0).setWordWrapWidth(textWidth);
		cursorY += explain.height + 8;
		label(scene, textX, cursorY, "THE RULE", typeRole.label, surface.ink.hex, ink.label);
		cursorY += 13;
	}
	if (placement.mode === "strip") {
		scene.add.text(textX, cursorY, copy ? copy.explain : instruction.text, textStyle(typeRole.body, surface.ink.hex, ink.secondary)).setOrigin(0, 0).setWordWrapWidth(textWidth);
		return;
	}
	const lineHeight = typeRole.body.size * typeRole.body.lineHeight;
	const linesFit = Math.max(0, Math.floor((bottom - cursorY) / lineHeight));
	if (linesFit > 0) scene.add.text(textX, cursorY, instruction.text, textStyle(typeRole.body, surface.ink.hex)).setOrigin(0, 0).setWordWrapWidth(textWidth).setMaxLines(linesFit);
}
export { boostLabelOf as _, sourcePanelModeFor as a, stripReserve as c, defendChoiceLayout as d, defendMatchupLayout as f, defendOptionSlots as g, defendOptionPicture as h, railReserve as i, drawVillainDefendPanel as l, defendOptionFit as m, drawSourceCardPanel as n, sourceRailPlacement as o, defendMiddleLayout as p, instructionStripHeight as r, sourceStripPlacement as s, drawInstructionSourcePanel as t, villainDefendLayout as u, defendChoiceViewOf as v };
