import { Ic as abilityId, Rc as cardId } from "./src-CjKF1qqL.js";
// src/view/lesson-model.ts
/** True while `perspectiveId`'s player is in `form`. False with no `perspectiveId` (nothing to watch yet). */
function formIs(form) {
	return (observation) => {
		return observation.game.players.find((p) => p.playerId === observation.perspectiveId)?.identity.form === form;
	};
}
/** True once the most recent command played the card with this code. */
function cardPlayed(code) {
	return (observation) => observation.lastEvents.some((event) => event.type === "cardPlayed" && event.cardId === code);
}
/**
* True while `perspectiveId`'s hand contains a card with this code — from the moment it's drawn (or, more often
* here, from a stacked opening hand at game start) until it leaves the hand. Unlike `cardPlayed`, this reads live
* state rather than `lastEvents`, so a lesson gated on it (`Lesson.when`, guided mode G10d's aspect "Try it"
* lessons, `guide/aspect-lessons.ts`) becomes eligible the instant the observation shows the card already there,
* not only on the command that put it there.
*/
function cardInHand(code) {
	return (observation) => {
		const player = observation.game.players.find((p) => p.playerId === observation.perspectiveId);
		if (!player) return false;
		return player.hand.some((id) => observation.game.instances[id]?.cardId === code);
	};
}
/** True once the most recent command produced an event of this type, whatever its other fields. */
function eventSeen(type) {
	return (observation) => observation.lastEvents.some((event) => event.type === type);
}
/** True while the live game step matches `phase` (and `kind`, when given). */
function stepIs(phase, kind) {
	return (observation) => {
		const step = observation.game.step;
		if (step.phase !== phase) return false;
		return kind === void 0 || step.kind === kind;
	};
}
/**
* True once the most recent command dealt attack damage to a villain from an attacker whose own card is `code` —
* the tutorial's own "Attack Rhino" steps (guided mode, `docs/guided-mode.md` §3.10, lesson 3's owner-requested
* addition), each teaching one specific attacker (Black Cat, then Spider-Man). Reads the engine's `damageDealt`
* event, the same one a player-initiated `basicAttack` (and any other source of attack damage) always produces —
* `sourceInstanceId` names the character whose ATK dealt it, resolved back to a card code via `game.instances` so
* this stays card-code-based like `cardPlayed`, never a hardcoded instance id.
*/
function villainDamagedBy(code) {
	return (observation) => observation.lastEvents.some((event) => {
		if (event.type !== "damageDealt" || event.sourceInstanceId === null) return false;
		if (observation.game.instances[event.sourceInstanceId]?.cardId !== code) return false;
		return observation.game.villains.some((villain) => villain.instanceId === event.targetInstanceId);
	});
}
/** True while a card with this code is in the perspective player's play area (live state, like `cardInHand`). */
function cardInPlay(code) {
	return (observation) => {
		return observation.game.players.find((p) => p.playerId === observation.perspectiveId)?.playArea.some((id) => observation.game.instances[id]?.cardId === code) ?? false;
	};
}
/** True once the most recent command removed threat from the main scheme (a thwart landing). */
function threatRemovedFromMainScheme() {
	return (observation) => observation.lastEvents.some((event) => event.type === "threatRemoved" && event.schemeInstanceId === observation.game.mainScheme.instanceId && event.amount > 0);
}
/**
* True once the defend decision for the most recent attack has been made, whichever way: a defender was declared
* (`defenderDeclared`) or the hero took the hit (`defenseDeclined`). Named for the declare-defender prompt lesson 4
* teaches, which either outcome resolves. Event-based (see the module header on `lessonEvents`) — `observe` merges
* in everything seen since this lesson became current, so this still catches a decision made before this step (an
* earlier step of the same lesson) got a chance to notice it.
*/
function defenderDeclared() {
	return (observation) => observation.lastEvents.some((event) => event.type === "defenderDeclared" || event.type === "defenseDeclined");
}
/**
* True once the villain phase's enemy-activation step (`placeThreat`/`enemyActivations`) is behind us — either a
* defend decision is now pending (`declareDefender`), or the live step has moved past activation (an encounter
* card, `passFirstPlayer`, `endOfRound`), or the phase has ended entirely. Drives `villain-phase-order`'s
* auto-advance (lesson 4, §5.1): the step teaches "he'll attack now, you'll pick who takes it", so it's done the
* moment either of those has actually happened, whether or not the player pressed "Got it".
*/
function villainActivationPast() {
	return (observation) => {
		if (observation.game.pendingChoice?.prompt.kind === "declareDefender") return true;
		const step = observation.game.step;
		if (step.phase !== "villain") return true;
		return step.kind !== "placeThreat" && step.kind !== "enemyActivations";
	};
}
/**
* True once the declare-defender decision this round is resolved, however the guide finds out: the event fired
* (`defenderDeclared`, robust via `lessonEvents` even if this step became current late), or there's no
* `declareDefender` choice pending and the villain phase's activation step is already behind us (no attack came, or
* the whole villain phase — and the teaching moment with it — has already ended). Drives `declare-defender`'s
* auto-advance (lesson 4, §5.1) so it never sits current after the moment it teaches is gone.
*/
function declareDefenderResolved() {
	return (observation) => {
		if (defenderDeclared()(observation)) return true;
		if (observation.game.pendingChoice?.prompt.kind === "declareDefender") return false;
		return villainActivationPast()(observation);
	};
}
var PLACEHOLDER_PATTERN = /\{(\w+)}/g;
/**
* Values `fillCopy` can resolve straight from `GameState` with no other input. `{threat}` is the main scheme's
* current threat count (`game.instances[game.mainScheme.instanceId].threat`). A scheme's *target* threshold is
* card data (`@mc/content`, scaled by player count — see `view/board-model.ts`'s `schemePanel`), not part of
* `GameState`, so `{target}` (or anything else content-derived) has to come through `fillCopy`'s `extra` argument;
* this module stays free of a content-pool dependency on purpose.
*/
function builtinValues(observation) {
	return { threat: observation.game.instances[observation.game.mainScheme.instanceId]?.threat ?? 0 };
}
/**
* Substitutes `{name}` placeholders in `copy`'s text fields (title, body, tip, each row) with values from
* `observation` (see `builtinValues`) and `extra` (content-derived numbers the caller already resolved — `extra`
* wins on a key collision). An unresolved placeholder is left as-is rather than throwing, so a content typo shows
* up as a literal `{oops}` in a click-through instead of crashing the guide.
*/
function fillCopy(copy, observation, extra) {
	const values = {
		...builtinValues(observation),
		...extra
	};
	const fill = (text) => text.replace(PLACEHOLDER_PATTERN, (match, key) => key in values ? String(values[key]) : match);
	return {
		...copy,
		title: fill(copy.title),
		body: fill(copy.body),
		...copy.tip !== void 0 ? { tip: fill(copy.tip) } : {},
		...copy.short !== void 0 ? { short: fill(copy.short) } : {},
		...copy.rows ? { rows: copy.rows.map(fill) } : {},
		...copy.doThis !== void 0 ? { doThis: fill(copy.doThis) } : {},
		...copy.doThisTabbed !== void 0 ? { doThisTabbed: fill(copy.doThisTabbed) } : {},
		...copy.payWith ? { payWith: copy.payWith.map((payer) => ({
			...payer,
			doThis: fill(payer.doThis)
		})) } : {},
		...copy.pickSource ? { pickSource: {
			...copy.pickSource,
			doThis: fill(copy.pickSource.doThis)
		} } : {}
	};
}
var NO_LESSONS_DONE = [];
function result(state, lessonDone = NO_LESSONS_DONE) {
	return {
		state,
		lessonDone
	};
}
/**
* Starts (or resumes) a run over `lessons`, with `alreadyDone` (e.g. `GuidePrefs.tutorial.lessonsDone` or
* `aspectLessonsDone`) marking lessons already complete. Nothing becomes current yet — `active` starts `null`;
* call `observe` with the live game state to let a lesson's `when` decide whether it's eligible right now.
*/
function startLessons(lessons, alreadyDone = []) {
	return {
		lessons,
		doneLessonIds: [...alreadyDone],
		skipped: false,
		active: null,
		lessonEvents: []
	};
}
/**
* The next lesson to make current, or `null` if none is ready yet. Lessons run in strict order: this skips past
* ones already done, but stops (rather than skipping ahead) at the first not-done lesson whose `when` doesn't hold
* yet — lesson 5 shouldn't jump ahead of lesson 4 just because round 2's condition happens to be satisfiable
* before the villain phase runs. A caller that wants an out-of-order lesson uses `replay`, not `observe`.
*/
function findEligibleLesson(state, observation) {
	for (let i = 0; i < state.lessons.length; i++) {
		const lesson = state.lessons[i];
		if (state.doneLessonIds.includes(lesson.id)) continue;
		if (lesson.when && !lesson.when(observation)) return null;
		return i;
	}
	return null;
}
/**
* Feeds a store observation to the machine: auto-advances the current step once its `completes` predicate holds
* (required on `"await"`, optional on `"acknowledge"` — see the module header), finishing the lesson and starting
* the next eligible one when it does, and — with no lesson current — looks for the next lesson whose `when` now
* holds. Loops until nothing more changes, bounded by the total step count so a predicate that's already true
* doesn't require a second `observe` call to be noticed.
*
* Before evaluating `completes`, this merges `state.lessonEvents` (everything seen since the current lesson became
* current) ahead of `observation.lastEvents`, so an event-based predicate on a *later* step still catches an event
* that fired while an *earlier* step in the same lesson was current (see `LessonRunnerState.lessonEvents`'s own
* doc comment). When the step doesn't complete, this call's `lastEvents` is folded into `lessonEvents` for next
* time.
*/
function observe(state, observation) {
	if (state.skipped) return result(state);
	let current = state;
	const finished = [];
	let guard = current.lessons.reduce((n, l) => n + l.steps.length, 0) + current.lessons.length + 1;
	while (guard-- > 0) {
		if (current.active === null) {
			const nextIndex = findEligibleLesson(current, observation);
			if (nextIndex === null) break;
			current = {
				...current,
				active: {
					lessonIndex: nextIndex,
					stepIndex: 0
				},
				lessonEvents: []
			};
			continue;
		}
		const { lessonIndex, stepIndex } = current.active;
		const lesson = current.lessons[lessonIndex];
		const step = lesson.steps[stepIndex];
		const merged = current.lessonEvents.length ? {
			...observation,
			lastEvents: [...current.lessonEvents, ...observation.lastEvents]
		} : observation;
		if (!step.completes || !step.completes(merged)) {
			if (observation.lastEvents.length > 0) current = {
				...current,
				lessonEvents: [...current.lessonEvents, ...observation.lastEvents]
			};
			break;
		}
		if (stepIndex + 1 < lesson.steps.length) {
			current = {
				...current,
				active: {
					lessonIndex,
					stepIndex: stepIndex + 1
				}
			};
			continue;
		}
		finished.push(lesson.id);
		current = {
			...current,
			doneLessonIds: [...current.doneLessonIds, lesson.id],
			active: null,
			lessonEvents: []
		};
	}
	return result(current, finished);
}
/**
* Advances the current step, if it's `"acknowledge"` mode (the primary button's action). A no-op — same state, no
* `lessonDone` — with no active lesson, or when the current step is `"await"` (those only ever advance via
* `observe`).
*/
function acknowledge(state) {
	if (state.skipped || state.active === null) return result(state);
	const { lessonIndex, stepIndex } = state.active;
	const lesson = state.lessons[lessonIndex];
	if (lesson.steps[stepIndex].mode !== "acknowledge") return result(state);
	if (stepIndex + 1 < lesson.steps.length) return result({
		...state,
		active: {
			lessonIndex,
			stepIndex: stepIndex + 1
		}
	});
	return result({
		...state,
		doneLessonIds: [...state.doneLessonIds, lesson.id],
		active: null,
		lessonEvents: []
	}, [lesson.id]);
}
/** Steps back one step within the current lesson. A no-op at the lesson's first step, or with no active lesson. */
function back(state) {
	if (state.active === null || state.active.stepIndex === 0) return result(state);
	return result({
		...state,
		active: {
			...state.active,
			stepIndex: state.active.stepIndex - 1
		}
	});
}
/** Ends scripted lessons for this run (§3.10): no lesson becomes current again until a fresh `startLessons`. */
function skipLesson(state) {
	if (state.skipped) return result(state);
	return result({
		...state,
		skipped: true,
		active: null,
		lessonEvents: []
	});
}
/**
* "Skip this step" (§3.10): advances past only the current step, whatever its mode — unlike `acknowledge`, this
* works on an `"await"` step too, since skipping *is* the player's way past a step they don't want to do right
* now. If this was the lesson's last step, the lesson counts as done (folded into `doneLessonIds`, same as
* finishing it normally) rather than staying current — `observe` picks up the next eligible lesson from there,
* still gated by that lesson's own `when` (lesson 4 shouldn't show up before the villain phase just because
* lesson 3 was skipped). A no-op — same state, no `lessonDone` — once the run itself is `skipped`, or with no
* lesson current.
*/
function skipStep(state) {
	if (state.skipped || state.active === null) return result(state);
	const { lessonIndex, stepIndex } = state.active;
	const lesson = state.lessons[lessonIndex];
	if (stepIndex + 1 < lesson.steps.length) return result({
		...state,
		active: {
			lessonIndex,
			stepIndex: stepIndex + 1
		}
	});
	return result({
		...state,
		doneLessonIds: [...state.doneLessonIds, lesson.id],
		active: null,
		lessonEvents: []
	}, [lesson.id]);
}
/** The step G4a/G4b/G4c should show right now, or `null` with no lesson current. */
function currentStep(state) {
	if (state.active === null) return null;
	return state.lessons[state.active.lessonIndex]?.steps[state.active.stepIndex] ?? null;
}
/** The lesson `currentStep` belongs to, or `null` with no lesson current. */
function currentLesson(state) {
	if (state.active === null) return null;
	return state.lessons[state.active.lessonIndex] ?? null;
}
/**
* Every lesson in this run's order, with its status — G4b's lesson list. `"current"` wins over `"done"`: `replay`
* can re-enter an already-done lesson, and the list should show it as the one being walked through right now, not
* fold it back into "done" the instant it's reopened.
*/
function lessonList(state) {
	const currentId = state.active !== null ? state.lessons[state.active.lessonIndex]?.id : void 0;
	return state.lessons.map((lesson) => ({
		lesson,
		status: lesson.id === currentId ? "current" : state.doneLessonIds.includes(lesson.id) ? "done" : "upcoming"
	}));
}
/** The current lesson's step position plus the run's overall progress — G4b's progress ticks. `null` if none is current. */
function progressOf(state) {
	if (state.active === null) return null;
	const lesson = state.lessons[state.active.lessonIndex];
	if (!lesson) return null;
	return {
		lessonId: lesson.id,
		stepIndex: state.active.stepIndex,
		totalSteps: lesson.steps.length,
		doneCount: state.doneLessonIds.length,
		totalCount: state.lessons.length
	};
}
// src/guide/tutorial-lessons.ts
/**
* The tutorial's five scripted lessons (`docs/guided-mode.md` §5.1), as `view/lesson-model.ts` data. Written against
* `guide/tutorial-config.ts`'s `TUTORIAL_CONFIG`/`TUTORIAL_SCRIPT` — the stacked opening hand and encounter deck
* that guarantee each lesson's precondition, proved by `tutorial-config.test.ts`. Nothing here hardcodes an
* instance id: every predicate reads the live perspective player, the live main scheme, or the most recent events,
* so the same data would still make sense against a differently-stacked replay of the same matchup.
*
* Copy is short and original, in the guide's own voice (`docs/guided-mode.md` §1). Mid-sentence terms use
* `[[id|label]]` so a lowercase mention doesn't draw the glossary's capitalized display name
* (`view/term-text-model.ts`'s header). Glossary ids are `@mc/content`'s concept entries (G3a): `mainScheme`,
* `threat`, `heroAlterEgoForm`, `flip`, `cost`, `resource`, `mentalResource`, `aspect`, `villainPhase`, `defend`, `exhaustCost`,
* `thwart`, `attack`, `consequentialDamage`.
*
* `McGuideCalloutContent`'s own fields (`ui/guide-callout.ts`: `continueHint`, `primaryLabel`, `skipLabel`, …) are
* G5c's concern, not this module's — a `LessonStep`'s `copy` only carries `title`/`body`/`tip`/`stepLabel`/`rows`
* (`view/lesson-model.ts`); the controller decides how an `"await"` step's missing primary button is worded.
*/
var BLACK_CAT = cardId("01002");
var AUNT_MAY = cardId("01006");
var ENERGY = cardId("01088");
var FOR_JUSTICE = cardId("01060");
var INTERROGATION_ROOM = cardId("01063");
var SCIENTIST = abilityId("01001b.scientist");
/** Spider-Man's identity card — one physical card, so its instance's `cardId` is this on both faces
* (`tutorial-config.ts`'s own header: `i3` is Spider-Man's identity, whatever form he's currently in). */
var SPIDER_MAN = cardId("01001a");
/**
* The tutorial's five lessons, in §5.1's order (owner's reorder, 2026-09-29: "the very first [thing] a user
* does is flipping the hero side, but this is Peter Parker and he himself in his card text can be used as a
* resource" — paying for cards as Peter now comes before the flip, not after). `guide/guide-store.ts`'s prefs
* track completion by `Lesson.id`.
*/
var TUTORIAL_LESSONS = [
	{
		id: "how-to-win",
		title: "How to win",
		steps: [{
			id: "how-to-win-intro",
			copy: {
				title: "One way to win, two ways to lose",
				body: "Defeat Rhino through both his stages and you win. Let [[mainScheme|The Break-In!]] reach its target [[threat|threat]], or let Spider-Man fall, and you lose. Every round: you act and draw back up, then Rhino acts."
			},
			mode: "acknowledge"
		}]
	},
	{
		id: "paying-for-cards",
		title: "Paying for cards",
		steps: [
			{
				id: "play-aunt-may",
				anchor: {
					kind: "card",
					code: AUNT_MAY
				},
				copy: {
					stepLabel: "STEP 1 OF 9",
					title: "Play Aunt May, as Peter Parker",
					body: "A card's [[cost|cost]] is just a number. Pay it with [[resource|resources]] from any source: discard a hand card for its printed icon, or use an ability like Peter's own Scientist on his identity card. Using Scientist doesn't exhaust Peter, so he can still act.",
					tip: "Any resource type pays any cost.",
					doThis: "Tap Aunt May to play her",
					doThisTabbed: "Tap Aunt May, then Play",
					payWith: [{
						kind: "identityAbility",
						abilityId: SCIENTIST,
						doThis: "Tap Scientist to generate a resource"
					}]
				},
				mode: "await",
				completes: cardPlayed(AUNT_MAY)
			},
			{
				id: "play-black-cat",
				anchor: {
					kind: "card",
					code: BLACK_CAT
				},
				copy: {
					stepLabel: "STEP 2 OF 9",
					title: "Play Black Cat",
					body: "Scientist only works once a round, so this one comes from your hand. Energy prints two [[resource|resources]], which pays Black Cat's cost of 2 on its own. A type only matters when a card says so, like Black Cat caring about [[mentalResource|mental]] ones.",
					tip: "Spending a card from your hand discards it.",
					doThis: "Tap Black Cat to play her",
					doThisTabbed: "Tap Black Cat, then Play",
					payWith: [{
						kind: "handCard",
						code: ENERGY,
						doThis: "Tap Energy, then Pay"
					}]
				},
				mode: "await",
				completes: cardPlayed(BLACK_CAT)
			},
			{
				id: "play-interrogation-room",
				anchor: {
					kind: "card",
					code: INTERROGATION_ROOM
				},
				copy: {
					stepLabel: "STEP 3 OF 9",
					title: "Play Interrogation Room",
					body: "Most cards can pay, not only resource cards. For Justice! prints one [[resource|resource]], so discarding it pays for the room, but you give up what For Justice! does. Choosing what to spend is the real decision in this game.",
					tip: "Use your hand each turn: you draw back up at the end of it.",
					doThis: "Tap Interrogation Room to play it",
					doThisTabbed: "Tap Interrogation Room, then Play",
					payWith: [{
						kind: "handCard",
						code: FOR_JUSTICE,
						doThis: "Tap For Justice!, then Pay"
					}]
				},
				mode: "await",
				completes: cardPlayed(INTERROGATION_ROOM)
			}
		]
	},
	{
		id: "hero-and-alter-ego",
		title: "Hero & alter-ego",
		steps: [
			{
				id: "flip",
				anchor: {
					kind: "action",
					id: "flip"
				},
				copy: {
					stepLabel: "STEP 4 OF 9",
					title: "You're Peter Parker",
					body: "Scientist is an [[heroAlterEgoForm|alter-ego]] ability, so it only works while you're Peter. In alter-ego form Rhino schemes instead of attacking, and you can't attack or thwart. [[flip|Flip]] once per turn to become Spider-Man — your hand size changes with you.",
					doThis: "Flip to Spider-Man"
				},
				mode: "await",
				completes: formIs("hero")
			},
			{
				id: "attack-with-black-cat",
				anchor: {
					kind: "action",
					id: "attack"
				},
				copy: {
					stepLabel: "STEP 5 OF 9",
					title: "Attack Rhino",
					body: "As Spider-Man you can [[attack|attack]], and so can Black Cat. Each attack deals damage equal to that character's ATK and [[exhaustCost|exhausts]] them. With two ready, Attack asks who goes first, and the order is yours: it matters when one hits much harder than the other, or has a keyword like Piercing that gets past a villain's Tough. Start with Black Cat: her attack has no [[consequentialDamage|consequential damage]].",
					tip: "Who attacks first is always your choice.",
					doThis: "Press Attack, then pick Black Cat",
					pickSource: {
						code: BLACK_CAT,
						doThis: "Pick Black Cat to attack first"
					}
				},
				mode: "await",
				completes: (observation) => villainDamagedBy(BLACK_CAT)(observation) || !cardInPlay(BLACK_CAT)(observation)
			},
			{
				id: "attack-with-spidey",
				anchor: {
					kind: "action",
					id: "attack"
				},
				copy: {
					stepLabel: "STEP 6 OF 9",
					title: "Now Spider-Man",
					body: "Black Cat is exhausted, so Spider-Man is the only one left and Attack goes straight to him. Everything readies at the end of your turn, so she'll still be ready to block Rhino.",
					doThis: "Attack with Spider-Man"
				},
				mode: "await",
				completes: villainDamagedBy(SPIDER_MAN)
			}
		]
	},
	{
		id: "villain-phase",
		title: "The villain phase",
		when: stepIs("villain"),
		waitingCopy: "It starts when you end your turn.",
		steps: [{
			id: "villain-phase-order",
			overWalkthrough: true,
			anchor: {
				kind: "zone",
				id: "villain"
			},
			copy: {
				stepLabel: "STEP 7 OF 9",
				title: "Now it's his turn",
				body: "The [[villainPhase|villain phase]] always goes the same three steps, in order — you'll see them at the left. He'll attack you now, since you're a hero. You'll make one choice along the way: who takes his hit.",
				short: "Always the same order: threat, his attack, then an encounter card."
			},
			mode: "acknowledge",
			completes: villainActivationPast()
		}, {
			id: "declare-defender",
			overWalkthrough: true,
			anchor: {
				kind: "choice",
				id: "defend"
			},
			copy: {
				stepLabel: "STEP 8 OF 9",
				title: "Who takes the hit?",
				body: "[[defend|Defend]] with Black Cat and she takes the damage instead of you, [[exhaustCost|exhausting]] her to do it. You could defend yourself, or just take it — but she's why you played her.",
				short: "No wrong answer. Allies are there to soak hits — that's what you paid for.",
				doThis: "Pick who takes the hit"
			},
			mode: "await",
			completes: declareDefenderResolved()
		}]
	},
	{
		id: "threat-and-thwarting",
		title: "Threat & thwarting",
		when: stepIs("player", "turn"),
		waitingCopy: "It starts at the top of round 2, after the villain phase.",
		steps: [{
			id: "spotlight-scheme",
			anchor: {
				kind: "zone",
				id: "mainScheme"
			},
			copy: {
				stepLabel: "STEP 9 OF 9",
				title: "The main scheme has {threat} threat",
				body: "[[threat|Threat]] goes on [[mainScheme|the main scheme]] every villain phase. Reach its target and the villain wins — so it's worth clearing before it gets there. A rule of thumb: thwart once it's past halfway to target.",
				secondaryLabel: "How do I stop it?"
			},
			mode: "acknowledge"
		}, {
			id: "thwart",
			anchor: {
				kind: "action",
				id: "thwart"
			},
			copy: {
				title: "Thwart it",
				body: "[[thwart|Thwart]] removes threat equal to your THW, the same way attacking uses your ATK. It [[exhaustCost|exhausts]] Spider-Man, so he can't also attack this round, but you can still play cards.",
				doThis: "Click Thwart"
			},
			mode: "await",
			completes: threatRemovedFromMainScheme()
		}]
	}
];
export { startLessons as _, cardPlayed as a, defenderDeclared as c, formIs as d, lessonList as f, skipStep as g, skipLesson as h, cardInHand as i, eventSeen as l, progressOf as m, acknowledge as n, currentLesson as o, observe as p, back as r, currentStep as s, TUTORIAL_LESSONS as t, fillCopy as u, threatRemovedFromMainScheme as v, villainActivationPast as y };
