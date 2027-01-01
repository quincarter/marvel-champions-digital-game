/**
 * Drives `GuideController` through `TUTORIAL_CONFIG`/`TUTORIAL_SCRIPT` (`guide/tutorial-config.ts`) via the real
 * session core — the same layer `guide/tutorial-config.test.ts` and `view/lesson-model.test.ts` already drive —
 * asserting the panel content and gate at each lesson point, plus Back, Skip, Stop and Escape (§3.10). Mirrors
 * `guide-store.test.ts`'s own `localStorage` fake so `markLessonDone`/`endTutorialRun` land somewhere real
 * rather than throwing in a Vitest DOM-less environment.
 */
import { beforeEach, describe, expect, test, vi } from "vitest";
import { abilityId, cardId } from "@mc/content";
import { instanceId, playerId } from "@mc/engine";
import { EngineSessionCore, type Snapshot } from "../engine/session-core.js";
import { TUTORIAL_CONFIG, TUTORIAL_PLAYER_ID, TUTORIAL_SCRIPT } from "./tutorial-config.js";
import { TUTORIAL_LESSONS } from "./tutorial-lessons.js";
import { startTutorialRun } from "./guide-prefs.js";
import { guidePrefs, resetGuidePrefsCacheForTests, setGuidePrefs } from "./guide-store.js";
import { GuideController } from "./guide-controller.js";
import { currentStep, type LessonObservation } from "../view/lesson-model.js";
import { waitingNoteKeyOf, waitingNoteVisible } from "../view/guide-waiting-note.js";

const BLACK_CAT_ID = instanceId("i4");
const OTHER_PLAYER = playerId("p2");

/** A minimal `Storage` stand-in, matching `guide-store.test.ts`'s own fake. */
function fakeStorage(): Storage {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
    clear: () => data.clear(),
    key: () => null,
    get length() {
      return data.size;
    },
  };
}

beforeEach(() => {
  resetGuidePrefsCacheForTests();
  vi.stubGlobal("localStorage", fakeStorage());
});

/** Drives one `TUTORIAL_SCRIPT` command through a real core, throwing on a refusal — same shape as
 * `tutorial-config.test.ts`'s own `dispatch`. */
function dispatch(core: EngineSessionCore, index: number): Snapshot {
  const command = TUTORIAL_SCRIPT[index];
  if (!command) throw new Error(`TUTORIAL_SCRIPT has no command at index ${index}`);
  const result = core.dispatch(command);
  if (!result.ok) {
    throw new Error(`command ${index} (${command.type}) was refused: ${result.error.code} ${result.error.message}`);
  }
  return result.snapshot;
}

/**
 * `Snapshot.state` (`engine/session-core.ts`) is `StateWithoutPool` — the cross-thread-safe engine state with
 * `cardPool` stripped. Every predicate `TUTORIAL_LESSONS` uses reads fields `StateWithoutPool` still has, so this
 * cast is the same one `view/lesson-model.test.ts`'s own real-session fixture makes.
 */
function observationOf(snapshot: Snapshot, perspectiveId = TUTORIAL_PLAYER_ID): LessonObservation {
  return { game: snapshot.state as unknown as LessonObservation["game"], lastEvents: snapshot.events, perspectiveId };
}

/** The lessons before the first play: the pre-game screen, and the look around the table. */
const BEFORE_FIRST_PLAY = ["how-to-win", "the-table"];
/** Every lesson of round 1's player turn. */
const BEFORE_VILLAIN_PHASE = [...BEFORE_FIRST_PLAY, "paying-for-cards", "hero-and-alter-ego", "end-your-turn"];

/** A fresh controller against `TUTORIAL_LESSONS`, at the first play. */
function newController(observation: LessonObservation): GuideController {
  return new GuideController(
    { lessons: TUTORIAL_LESSONS, alreadyDone: BEFORE_FIRST_PLAY, holdGate: true },
    observation,
  );
}

/**
 * Dispatches `TUTORIAL_SCRIPT[index]` *and* feeds the controller the result — this module's own header (and
 * `guide/guide-controller.ts`'s own contract) requires an `onObservation` call on *every* store update, not just
 * the ones a test happens to care about: `cardPlayed`/`defenderDeclared` etc. only ever look at the most recent
 * command's own events (`view/lesson-model.ts`'s own doc comment on why), so skipping a call here would silently
 * make this test suite more forgiving than the real board ever is.
 */
function run(core: EngineSessionCore, controller: GuideController, index: number): Snapshot {
  const snapshot = dispatch(core, index);
  controller.onObservation(observationOf(snapshot));
  return snapshot;
}

describe("GuideController — the tutorial script", () => {
  test("opens on the play-aunt-may step, gated to Aunt May and her payer", async () => {
    const core = new EngineSessionCore();
    const started = await core.start(TUTORIAL_CONFIG);
    const controller = newController(observationOf(started.snapshot));

    const view = controller.view();
    expect(view.active).toBe(true);
    expect(view.step?.id).toBe("play-aunt-may");
    expect(view.anchor).toEqual({ kind: "card", code: "01006" });
    expect(view.tagVariant).toBe("tryThis");
    expect(view.panel?.title).toBe("Play Aunt May, as Peter Parker");
    expect(view.panel?.contextLabel).toBe("Lesson 3 of 11");
    // The rail has room for five lessons: the one before, this one, and what comes next.
    expect(view.panel?.lessons?.map((row) => [row.number, row.id, row.status])).toEqual([
      [2, "the-table", "done"],
      [3, "paying-for-cards", "current"],
      [4, "hero-and-alter-ego", "upcoming"],
      [5, "end-your-turn", "upcoming"],
      [6, "villain-phase", "upcoming"],
    ]);
    // The step's own `doThis` copy, not the generic fallback (G5c fix: every await step names its own action).
    expect(view.panel?.continueHint).toBe("Tap Aunt May to play her");
    expect(view.panel?.primaryLabel).toBeNull();
    expect(view.panel?.tip).toContain("Any resource type pays any cost");
    expect(view.gate?.actions.size).toBe(0);
    // Only what the step needs stays tappable (#554): the rest of the hand can't run ahead of the lesson.
    expect(view.gate?.cards.has(instanceId("i12"))).toBe(true);
    expect(view.gate?.cards.has(BLACK_CAT_ID)).toBe(false);
    expect(view.gate?.cards.has(instanceId("i27"))).toBe(false);
  });

  test("the mulligan alone does not advance past the play-aunt-may step", async () => {
    const core = new EngineSessionCore();
    const started = await core.start(TUTORIAL_CONFIG);
    const controller = newController(observationOf(started.snapshot));

    run(core, controller, 0);
    expect(controller.view().step?.id).toBe("play-aunt-may");
  });

  test("each play opens the next, then the flip", async () => {
    const core = new EngineSessionCore();
    const started = await core.start(TUTORIAL_CONFIG);
    const controller = newController(observationOf(started.snapshot));
    run(core, controller, 0);
    run(core, controller, 1);
    expect(controller.view().step?.id).toBe("play-black-cat");
    run(core, controller, 2);
    expect(controller.view().step?.id).toBe("play-interrogation-room");
    run(core, controller, 3);
    expect(controller.view().step?.id).toBe("flip");
  });

  test("a step that needs a Black Cat who was skipped moves on by itself (#554)", async () => {
    const core = new EngineSessionCore();
    const started = await core.start(TUTORIAL_CONFIG);
    const controller = newController(observationOf(started.snapshot));
    run(core, controller, 0);
    controller.skip(); // Aunt May
    controller.skip(); // Black Cat
    controller.skip(); // Interrogation Room
    expect(controller.view().step?.id).toBe("flip");
    run(core, controller, 4); // flip, with Black Cat still in hand
    expect(controller.view().step?.id).toBe("attack-with-spidey");
  });

  test("Spider-Man attacking first still finishes both attack steps: the order is the player's", async () => {
    const core = new EngineSessionCore();
    const started = await core.start(TUTORIAL_CONFIG);
    const controller = newController(observationOf(started.snapshot));
    for (let i = 0; i < 5; i++) run(core, controller, i);
    run(core, controller, 6); // Spider-Man attacks
    expect(controller.view().step?.id).toBe("attack-with-black-cat");
    run(core, controller, 5); // Black Cat attacks
    expect(controller.view().step?.id).not.toBe("attack-with-spidey");
    expect(guidePrefs().tutorial.lessonsDone).toContain("hero-and-alter-ego");
  });

  test("Back only offers a step that can be read again", async () => {
    const core = new EngineSessionCore();
    const started = await core.start(TUTORIAL_CONFIG);
    const controller = newController(observationOf(started.snapshot));
    run(core, controller, 0);
    run(core, controller, 1);
    expect(controller.view().step?.id).toBe("play-black-cat");
    expect(controller.view().panel?.backLabel).toBeNull();
  });

  test("a Try-it's gate doesn't hold, and leaves the hand tappable", async () => {
    const core = new EngineSessionCore();
    const started = await core.start(TUTORIAL_CONFIG);
    const controller = new GuideController(
      { lessons: TUTORIAL_LESSONS, alreadyDone: BEFORE_FIRST_PLAY },
      observationOf(started.snapshot),
    );
    const gate = controller.view().gate;
    expect(gate?.holds).toBe(false);
    expect(gate?.cards.has(BLACK_CAT_ID)).toBe(true);
  });

  test("a step waiting on Got it holds the table, and the villain phase's own step leaves it to the walkthrough (#554)", async () => {
    const core = new EngineSessionCore();
    const started = await core.start(TUTORIAL_CONFIG);
    const controller = newController(observationOf(started.snapshot));
    for (let i = 0; i < 9; i++) run(core, controller, i);
    expect(controller.view().step?.id).toBe("villain-phase-order");
    expect(controller.view().gate).toBeNull();
    controller.primary();
    run(core, controller, 9);
    run(core, controller, 10);
    const scheme = controller.view();
    expect(scheme.step?.id).toBe("spotlight-scheme");
    expect(scheme.gate?.actions.size).toBe(0);
    expect(scheme.gate?.cards.size).toBe(0);
  });

  test("setOverride redirects the play-black-cat step's anchor/doThis, driven by the payment bar (G5c)", async () => {
    const core = new EngineSessionCore();
    const started = await core.start(TUTORIAL_CONFIG);
    const controller = newController(observationOf(started.snapshot));
    run(core, controller, 0);
    run(core, controller, 1); // play Aunt May
    expect(controller.view().step?.id).toBe("play-black-cat");

    // Before the payment bar opens, the step still names Black Cat herself.
    expect(controller.view().anchor).toEqual({ kind: "card", code: "01002" });
    expect(controller.view().panel?.continueHint).toBe("Tap Black Cat to play her");

    // The payment bar opens on Black Cat, nothing tapped yet: TRY THIS moves to Scientist, the first payer.
    const SPIDER_MAN_IDENTITY = instanceId("i3");
    controller.setOverride("play-black-cat", {
      anchor: { kind: "control", id: `card:${SPIDER_MAN_IDENTITY}` },
      doThis: "Tap Scientist to generate a resource",
    });
    expect(controller.view().anchor).toEqual({ kind: "control", id: `card:${SPIDER_MAN_IDENTITY}` });
    expect(controller.view().tagVariant).toBe("tryThis");
    expect(controller.view().panel?.continueHint).toBe("Tap Scientist to generate a resource");

    // Scientist used: TRY THIS moves to Interrogation Room, the second payer.
    const INTERROGATION_ROOM = cardId("01063");
    controller.setOverride("play-black-cat", {
      anchor: { kind: "card", code: INTERROGATION_ROOM },
      doThis: "Tap Interrogation Room, then Pay",
    });
    expect(controller.view().anchor).toEqual({ kind: "card", code: INTERROGATION_ROOM });
    expect(controller.view().panel?.continueHint).toBe("Tap Interrogation Room, then Pay");

    // Both payers spent: TRY THIS moves to the Pay control.
    controller.setOverride("play-black-cat", { anchor: { kind: "control", id: "payment:pay" }, doThis: "Tap Pay" });
    expect(controller.view().anchor).toEqual({ kind: "control", id: "payment:pay" });
    expect(controller.view().tagVariant).toBe("tryThis");
    expect(controller.view().panel?.continueHint).toBe("Tap Pay");

    // Clearing the override (payment cancelled) falls back to the step's own anchor/copy.
    controller.setOverride("play-black-cat", null);
    expect(controller.view().anchor).toEqual({ kind: "card", code: "01002" });
    expect(controller.view().panel?.continueHint).toBe("Tap Black Cat to play her");
  });

  test("play-black-cat's own data carries the ordered payWith TRY THIS walks through (guided mode G10d fix, extended)", () => {
    const lesson = TUTORIAL_LESSONS.find((l) => l.id === "paying-for-cards")!;
    const step = lesson.steps.find((s) => s.id === "play-black-cat")!;
    expect(step.copy.payWith).toEqual([{ kind: "handCard", code: cardId("01088"), doThis: "Tap Energy, then Pay" }]);
    const auntMay = lesson.steps.find((s) => s.id === "play-aunt-may")!;
    expect(auntMay.copy.payWith).toEqual([
      {
        kind: "identityAbility",
        abilityId: abilityId("01001b.scientist"),
        doThis: "Tap Scientist to generate a resource",
      },
    ]);
  });

  test("the last play finishes its lesson and opens the next on the flip step", async () => {
    const core = new EngineSessionCore();
    const started = await core.start(TUTORIAL_CONFIG);
    const controller = newController(observationOf(started.snapshot));
    run(core, controller, 0);
    run(core, controller, 1); // play Aunt May
    run(core, controller, 2); // play Black Cat
    run(core, controller, 3); // play Interrogation Room

    const view = controller.view();
    expect(view.step?.id).toBe("flip");
    expect(view.anchor).toEqual({ kind: "action", id: "flip" });
    expect(view.tagVariant).toBe("tryThis");
    expect(view.gate?.actions.has("changeForm")).toBe(true);
    expect(view.gate?.cards.size).toBe(0);

    // The paying lesson is done in the live prefs (this module's own `markLessonDone` contract).
    expect(guidePrefs().tutorial.lessonsDone).toContain("paying-for-cards");
  });

  test("attacking with Black Cat, then Spider-Man, leads to ending the turn", async () => {
    const core = new EngineSessionCore();
    const started = await core.start(TUTORIAL_CONFIG);
    const controller = newController(observationOf(started.snapshot));
    run(core, controller, 0);
    run(core, controller, 1); // play Aunt May
    run(core, controller, 2); // play Black Cat
    run(core, controller, 3); // play Interrogation Room
    run(core, controller, 4); // flip to hero form

    const catStep = controller.view();
    expect(catStep.step?.id).toBe("attack-with-black-cat");
    expect(catStep.anchor).toEqual({ kind: "action", id: "attack" });
    expect(catStep.tagVariant).toBe("tryThis");
    expect(catStep.gate?.actions.has("attack")).toBe(true);
    // The "Attack with" picker's own suggestion (`guide-source-override.ts`): Black Cat's button, not Spider-Man's.
    expect(currentStep(controller.state)?.copy.pickSource?.code).toBe("01002");

    run(core, controller, 5); // Black Cat attacks Rhino
    const spideyStep = controller.view();
    expect(spideyStep.step?.id).toBe("attack-with-spidey");
    expect(spideyStep.anchor).toEqual({ kind: "action", id: "attack" });
    expect(spideyStep.gate?.actions.has("attack")).toBe(true);

    run(core, controller, 6); // Spider-Man attacks Rhino
    expect(guidePrefs().tutorial.lessonsDone).toContain("hero-and-alter-ego");
    // Nothing left to do this turn, so the guide says how to end it rather than leaving the player waiting.
    const endTurn = controller.view();
    expect(endTurn.step?.id).toBe("end-turn");
    expect(endTurn.gate?.actions.has("endTurn")).toBe(true);
    run(core, controller, 7); // end the turn
    // The discard question a new player stops at has its own step.
    expect(controller.view().step?.id).toBe("keep-your-cards");
  });

  test("the villain phase opens its lesson, which recommends Spider-Sense, then Black Cat", async () => {
    const core = new EngineSessionCore();
    const started = await core.start(TUTORIAL_CONFIG);
    const controller = newController(observationOf(started.snapshot));
    run(core, controller, 0);
    run(core, controller, 1); // play Aunt May
    run(core, controller, 2); // play Black Cat
    run(core, controller, 3); // play Interrogation Room
    run(core, controller, 4);
    run(core, controller, 5); // Spider-Man attacks Rhino
    run(core, controller, 6); // Black Cat attacks Rhino
    run(core, controller, 7); // end the turn
    run(core, controller, 8); // end-of-phase discard (nothing to discard) — this is what actually opens the villain phase

    const orderStep = controller.view();
    expect(orderStep.step?.id).toBe("villain-phase-order");
    expect(orderStep.anchor).toEqual({ kind: "zone", id: "villain" });
    // A bare zone anchor gets no tag and no gate (§4 G4c "For G5c": TRY THIS only on action/card anchors).
    expect(orderStep.tagVariant).toBeNull();
    expect(orderStep.gate).toBeNull();
    expect(orderStep.panel?.primaryLabel).toBe("Got it");

    controller.primary();
    const sense = controller.view();
    expect(sense.step?.id).toBe("spider-sense");
    expect(sense.tagVariant).toBe("guidePick");
    run(core, controller, 9); // decline the Spider-Sense interrupt

    const defendStep = controller.view();
    expect(defendStep.step?.id).toBe("declare-defender");
    expect(defendStep.anchor).toMatchObject({ kind: "choice", pick: { kind: "defender", code: "01002" } });
    expect(defendStep.tagVariant).toBe("guidePick");
    // The defend sheet already owns input exclusively while it's open, so the board gate stays empty.
    expect(defendStep.gate).toBeNull();
  });

  test("declaring Black Cat finishes the villain phase lesson and opens the thwart lesson on round 2", async () => {
    const core = new EngineSessionCore();
    const started = await core.start(TUTORIAL_CONFIG);
    const controller = newController(observationOf(started.snapshot));
    for (let i = 0; i < 9; i++) run(core, controller, i);
    controller.primary(); // acknowledge "villain-phase-order" (this module's own step 0 of the villain phase lesson)
    run(core, controller, 9);
    run(core, controller, 10); // declare Black Cat as defender

    expect(guidePrefs().tutorial.lessonsDone).toContain("villain-phase");
    const view = controller.view();
    expect(view.step?.id).toBe("spotlight-scheme");
    expect(view.anchor).toEqual({ kind: "zone", id: "mainScheme" });
    expect(view.panel?.title).toContain("threat");

    controller.primary();
    const thwartStep = controller.view();
    expect(thwartStep.step?.id).toBe("thwart");
    expect(thwartStep.anchor).toEqual({ kind: "action", id: "thwart" });
    expect(thwartStep.gate?.actions.has("thwart")).toBe(true);
  });
});

describe("GuideController — the whole tutorial, rounds 1 to 3 (#1753)", () => {
  test("every command of the script finds the guide on the step that teaches it, and the run ends complete", async () => {
    const core = new EngineSessionCore();
    const started = await core.start(TUTORIAL_CONFIG);
    const controller = new GuideController(
      { lessons: TUTORIAL_LESSONS, alreadyDone: ["how-to-win"], holdGate: true },
      observationOf(started.snapshot),
    );
    const seen: string[] = [];
    /** Presses Got it through the steps that only explain something, as a player does, then notes the one to act on. */
    const settle = (): void => {
      for (let view = controller.view(); view.panel?.primaryLabel === "Got it"; view = controller.view()) {
        seen.push(view.step!.id);
        controller.primary();
      }
      seen.push(controller.view().step?.id ?? controller.view().panel!.title);
    };
    run(core, controller, 0);
    settle();
    for (let index = 1; index < TUTORIAL_SCRIPT.length; index++) {
      run(core, controller, index);
      settle();
    }
    expect(seen).toEqual([
      "table-villain",
      "table-scheme",
      "table-identity",
      "table-hand",
      "table-encounter",
      "play-aunt-may",
      "play-black-cat",
      "play-interrogation-room",
      "flip",
      "attack-with-black-cat",
      "attack-with-spidey",
      "end-turn",
      "keep-your-cards",
      "villain-phase-order",
      "spider-sense",
      "declare-defender",
      // Round 2
      "spotlight-scheme",
      "thwart",
      "play-web-kick",
      "play-web-kick", // its target is still being asked
      "why-keep-cards",
      "end-turn-again",
      "end-turn-again", // the discard question
      "boost-cards",
      "take-the-hit",
      "play-backflip",
      "encounter-choice",
      // Round 3
      "spotlight-minion",
      "play-jessica",
      "attack-bomber",
      "interrogation-room",
      "interrogation-room", // which scheme
      "attack-with-jessica",
      "flip-back",
      "aunt-may-heals",
      "play-web-shooter",
      "turn-in-short",
      "Tutorial complete",
    ]);
    expect(guidePrefs().tutorial.finished).toBe(true);
  });

  test("a player who ends round 2's turn at once is not left on a step of it", async () => {
    const core = new EngineSessionCore();
    const started = await core.start(TUTORIAL_CONFIG);
    const controller = newController(observationOf(started.snapshot));
    for (let i = 0; i < 11; i++) run(core, controller, i);
    controller.primary();
    expect(controller.view().step?.id).toBe("thwart");
    run(core, controller, 14); // end the turn without thwarting or playing anything
    // Web Kick was never played, so there is no payment to explain either.
    expect(controller.view().step?.id).toBe("end-turn-again");
  });

  test("a lesson is worded through wordLesson wherever its text shows", async () => {
    const core = new EngineSessionCore();
    const started = await core.start(TUTORIAL_CONFIG);
    const controller = new GuideController(
      {
        lessons: TUTORIAL_LESSONS,
        alreadyDone: BEFORE_FIRST_PLAY,
        wordLesson: (lesson) => ({
          ...lesson,
          title: `<${lesson.title}>`,
          steps: lesson.steps.map((step) => ({ ...step, copy: { ...step.copy, title: `<${step.copy.title}>` } })),
        }),
      },
      observationOf(started.snapshot),
    );
    expect(controller.view().panel?.title).toBe("<Play Aunt May, as Peter Parker>");
    expect(controller.view().panel?.lessons?.[1]?.label).toBe("<Paying for cards>");
    expect(controller.lessons()[0]?.lesson.title).toBe("<How to win>");
    expect(controller.step?.copy.title).toBe("<Play Aunt May, as Peter Parker>");
  });
});

describe("GuideController — Back, Skip, Stop, Escape (§3.10)", () => {
  test("Back returns to the villain phase's first step", async () => {
    const core = new EngineSessionCore();
    const started = await core.start(TUTORIAL_CONFIG);
    const controller = newController(observationOf(started.snapshot));
    for (let i = 0; i < 9; i++) run(core, controller, i);
    expect(controller.view().step?.id).toBe("villain-phase-order");

    controller.primary();
    expect(controller.view().step?.id).toBe("spider-sense");

    controller.back();
    expect(controller.view().step?.id).toBe("villain-phase-order");
  });

  test("Skip (§3.10) advances past only the current step, never the whole run", async () => {
    const core = new EngineSessionCore();
    const started = await core.start(TUTORIAL_CONFIG);
    const controller = newController(observationOf(started.snapshot));
    expect(controller.view().step?.id).toBe("play-aunt-may");

    controller.skip();
    controller.skip();
    controller.skip();
    expect(controller.stopped).toBe(false);
    // Skipping the paying lesson's three plays finishes the lesson — and
    // the hero lesson ("hero-and-alter-ego") has no `when` of its own, so it becomes current immediately (unlike the
    // old order, where the flip lesson gated the payment lesson behind hero form).
    expect(guidePrefs().tutorial.lessonsDone).toContain("paying-for-cards");
    const flipStep = controller.view();
    expect(flipStep.active).toBe(true);
    expect(flipStep.step?.id).toBe("flip");

    // The tutorial keeps running: flipping still advances the hero lesson, same as if the paying lesson's own step had
    // completed normally rather than being skipped. (Black Cat was never actually played — the paying lesson was
    // skipped, not completed — but the flip command doesn't depend on her.) The two "Attack Rhino" steps that follow
    // the flip need no Black Cat: her own step passes itself, since she isn't in play, and skipping Spider-Man's
    // finishes the hero lesson.
    run(core, controller, 0);
    run(core, controller, 4);
    expect(controller.view().step?.id).toBe("attack-with-spidey");
    controller.skip();
    expect(guidePrefs().tutorial.lessonsDone).toContain("hero-and-alter-ego");
  });

  test("Stop ends guidance for this game and records it in the live guide prefs", async () => {
    const core = new EngineSessionCore();
    const started = await core.start(TUTORIAL_CONFIG);
    const controller = newController(observationOf(started.snapshot));
    setGuidePrefs(startTutorialRun(guidePrefs(), "g1", ["how-to-win"]));

    controller.stop();
    expect(controller.stopped).toBe(true);
    expect(controller.view().active).toBe(false);
    expect(guidePrefs().tutorial.run?.over).toBe(true);
  });

  test("Escape's own release (onGateReleased) advances past only the current step, same as Skip — the tutorial keeps running", async () => {
    const core = new EngineSessionCore();
    const started = await core.start(TUTORIAL_CONFIG);
    const controller = newController(observationOf(started.snapshot));
    expect(controller.view().step?.id).toBe("play-aunt-may");
    const gate = controller.view().gate;
    expect(gate).not.toBeNull();

    gate!.onGateReleased?.();
    expect(controller.stopped).toBe(false);
    // The lesson moves on to its next play — the run itself is not skipped, same as the Skip test above.
    expect(controller.view().active).toBe(true);
    expect(controller.view().step?.id).toBe("play-black-cat");

    // The hero lesson finishes once the player flips and attacks with each character in turn — Escape never locked the
    // tutorial out of it.
    controller.skip(); // Black Cat
    controller.skip(); // Interrogation Room
    run(core, controller, 0);
    run(core, controller, 4);
    controller.skip(); // attack-with-spidey (attack-with-black-cat passed itself: Black Cat isn't on the table here)
    expect(guidePrefs().tutorial.lessonsDone).toContain("hero-and-alter-ego");
  });

  test("two inert clicks (onGateEscaped) only arm the nudge line, never skip on their own", async () => {
    const core = new EngineSessionCore();
    const started = await core.start(TUTORIAL_CONFIG);
    const controller = newController(observationOf(started.snapshot));
    const gate = controller.view().gate;

    gate!.onGateEscaped?.();
    const view = controller.view();
    expect(view.active).toBe(true);
    expect(view.panel?.nudge).toBe("Want to do something else? Skip this step");
  });

  test("nothing here ever reads or acts for a player other than the perspective player", async () => {
    const core = new EngineSessionCore();
    const started = await core.start(TUTORIAL_CONFIG);
    const controller = new GuideController(
      { lessons: TUTORIAL_LESSONS, alreadyDone: BEFORE_FIRST_PLAY },
      observationOf(started.snapshot, OTHER_PLAYER),
    );
    // The card anchor's own instance lookup is keyed to whichever `perspectiveId` the observation carries — a
    // wrong or absent seat simply resolves no card, rather than reading someone else's hand.
    dispatch(core, 0);
    const afterPlay = dispatch(core, 1);
    controller.onObservation(observationOf(afterPlay, OTHER_PLAYER));
    expect(controller.view().gate?.cards.size).toBe(0);
  });
});

describe("GuideController — waiting and complete (G5c part 2, §4 G5c item 0)", () => {
  test("the waiting state names the next lesson and what starts it, with no anchor/gate", async () => {
    const core = new EngineSessionCore();
    const started = await core.start(TUTORIAL_CONFIG);
    const controller = new GuideController(
      {
        lessons: TUTORIAL_LESSONS,
        alreadyDone: BEFORE_VILLAIN_PHASE,
        runLabel: () => "First game",
      },
      observationOf(started.snapshot),
    );

    // The villain phase lesson waits on the villain phase starting, which the tutorial's own opening (round 1's
    // player phase) doesn't hold yet — nothing is current, but the guide surface stays up rather than going blank.
    const view = controller.view();
    expect(view.active).toBe(true);
    expect(view.step).toBeNull();
    expect(view.anchor).toBeNull();
    expect(view.gate).toBeNull();
    expect(view.tagVariant).toBeNull();
    // `runLabel` ("First game" for the tutorial), not a hardcoded "Guide" — the `GUIDE` stamp itself is drawn
    // separately by `ui/guide-panel.ts`, so this used to read "GUIDE GUIDE".
    expect(view.panel?.contextLabel).toBe("First game");
    expect(view.panel?.title).toBe("Next: The villain phase");
    expect(view.panel?.body).toBe("It starts when you end your turn.");
    expect(view.panel?.lessons?.map((row) => row.status)).toEqual([
      "done",
      "upcoming",
      "upcoming",
      "upcoming",
      "upcoming",
    ]);
    expect(view.panel?.primaryLabel).toBeNull();
    expect(view.panel?.continueHint).toBeNull();

    // Ending the turn resolves the wait, same as if the player had reached this point mid-run.
    run(core, controller, 0); // mulligan
    run(core, controller, 1); // play Aunt May
    run(core, controller, 2); // play Black Cat
    run(core, controller, 3); // play Interrogation Room
    run(core, controller, 4); // flip
    run(core, controller, 5); // Spider-Man attacks Rhino
    run(core, controller, 6); // Black Cat attacks Rhino
    run(core, controller, 7); // end turn
    run(core, controller, 8); // end-of-phase discard — what actually opens the villain phase
    expect(controller.view().step?.id).toBe("villain-phase-order");
  });

  // Owner phone bug report (`docs/guided-mode.md` §3.10, `scenes/board/guide-mount.ts`'s own compact waiting/
  // complete strip): the strip's × only hides *this* note via `view/guide-waiting-note.ts` — it never calls
  // anything on `GuideController` at all. These prove that at the controller level: "dismissing" (which this test
  // simulates the exact same way the mount does, by tracking a key outside the controller) neither stops the run
  // nor blocks the next lesson from starting, and a later, different note is never left suppressed by an earlier
  // dismissal.
  test("dismissing the waiting note doesn't stop the run", async () => {
    const core = new EngineSessionCore();
    const started = await core.start(TUTORIAL_CONFIG);
    const controller = new GuideController(
      { lessons: TUTORIAL_LESSONS, alreadyDone: BEFORE_VILLAIN_PHASE },
      observationOf(started.snapshot),
    );

    const key = waitingNoteKeyOf(controller.view());
    expect(key).toBe("Next: The villain phase");
    // The mount's own × handler: remember this key as dismissed. It never calls `controller.stop()`/`skip()`/
    // anything else — that's the whole fix, and this asserts it by simply never calling them and checking the run
    // is still exactly as untouched as before.
    const dismissedKey = key;
    expect(waitingNoteVisible(key, dismissedKey)).toBe(false);
    expect(controller.stopped).toBe(false);
    expect(controller.hidden).toBe(false);
  });

  test("the note returns hidden and the next lesson still starts", async () => {
    const core = new EngineSessionCore();
    const started = await core.start(TUTORIAL_CONFIG);
    const controller = new GuideController(
      { lessons: TUTORIAL_LESSONS, alreadyDone: BEFORE_VILLAIN_PHASE },
      observationOf(started.snapshot),
    );

    const dismissedKey = waitingNoteKeyOf(controller.view());
    expect(waitingNoteVisible(waitingNoteKeyOf(controller.view()), dismissedKey)).toBe(false);

    // The villain phase lesson starting, unaffected by the dismissed note above — the strip has no way to reach the
    // controller at all, so this is exactly the same sequence the "names the next lesson" test above already drives.
    run(core, controller, 0); // mulligan
    run(core, controller, 1); // play Aunt May
    run(core, controller, 2); // play Black Cat
    run(core, controller, 3); // play Interrogation Room
    run(core, controller, 4); // flip
    run(core, controller, 5); // Spider-Man attacks Rhino
    run(core, controller, 6); // Black Cat attacks Rhino
    run(core, controller, 7); // end turn
    run(core, controller, 8); // end-of-phase discard — what actually opens the villain phase
    expect(controller.view().step?.id).toBe("villain-phase-order");
    // Once a step is current there's no note to show at all — a fresh "current step" key of `null` is never
    // suppressed by the earlier dismissal, since `waitingNoteVisible` requires a real key to ever show anything.
    expect(waitingNoteKeyOf(controller.view())).toBeNull();
    expect(waitingNoteVisible(waitingNoteKeyOf(controller.view()), dismissedKey)).toBe(false);
    expect(controller.stopped).toBe(false);

    // Finishing the villain phase lesson reaches the thwarting lesson's own wait — a genuinely different note, never
    // dismissed, so it shows even though the round-1 dismissal above is still recorded in `dismissedKey`.
    controller.skip(); // villain-phase-order
    controller.skip(); // spider-sense
    controller.skip(); // declare-defender
    const nextKey = waitingNoteKeyOf(controller.view());
    expect(nextKey).not.toBeNull();
    expect(nextKey).not.toBe(dismissedKey);
    expect(waitingNoteVisible(nextKey, dismissedKey)).toBe(true);
  });

  test('a caller with no runLabel falls back to "Guide"', async () => {
    const core = new EngineSessionCore();
    const started = await core.start(TUTORIAL_CONFIG);
    const controller = new GuideController(
      { lessons: TUTORIAL_LESSONS, alreadyDone: BEFORE_VILLAIN_PHASE },
      observationOf(started.snapshot),
    );
    expect(controller.view().panel?.contextLabel).toBe("Guide");
  });

  test("the complete state shows once every lesson is done, and Close hides the guide for the rest of this game", async () => {
    const core = new EngineSessionCore();
    const started = await core.start(TUTORIAL_CONFIG);
    const controller = new GuideController(
      {
        lessons: TUTORIAL_LESSONS,
        alreadyDone: TUTORIAL_LESSONS.map((lesson) => lesson.id),
        runLabel: () => "First game",
      },
      observationOf(started.snapshot),
    );

    const view = controller.view();
    expect(view.active).toBe(true);
    expect(view.step).toBeNull();
    expect(view.anchor).toBeNull();
    expect(view.gate).toBeNull();
    expect(view.panel?.contextLabel).toBe("First game");
    expect(view.panel?.title).toBe("Tutorial complete");
    expect(view.panel?.primaryLabel).toBe("Close");
    expect(view.panel?.lessons).toBeNull();

    // "Close" (the complete panel's own primary action, routed by `primary()`) hides the guide surface outright —
    // unlike `stop()`, this changes nothing in prefs, since it finished normally. `hidden` (not
    // the narrower `stopped`, which only reflects "Stop tutorial") is the shared "nothing should show" check.
    const before = guidePrefs();
    controller.primary();
    expect(controller.view().active).toBe(false);
    expect(controller.hidden).toBe(true);
    expect(guidePrefs()).toBe(before);
  });

  test("finishing the last lesson records markTutorialFinished in the live guide prefs, once", async () => {
    const core = new EngineSessionCore();
    const started = await core.start(TUTORIAL_CONFIG);
    const controller = new GuideController(
      { lessons: TUTORIAL_LESSONS, alreadyDone: TUTORIAL_LESSONS.slice(0, -1).map((lesson) => lesson.id) },
      observationOf(started.snapshot),
    );
    expect(guidePrefs().tutorial.finished).toBe(false);

    // Peter Parker with no damage and no Web-Shooter: every step of "Back to Peter" but its summary is already true.
    run(core, controller, 0); // mulligan
    expect(controller.view().step?.id).toBe("turn-in-short");
    controller.primary();

    expect(guidePrefs().tutorial.finished).toBe(true);
    expect(controller.view().panel?.title).toBe("Tutorial complete");
  });
});

describe("GuideController — custom onLessonDone/onComplete/complete copy (guided mode G10d)", () => {
  test("a caller with no overrides gets the tutorial's own defaults (the run descriptor's tutorial path, unchanged)", async () => {
    const core = new EngineSessionCore();
    const started = await core.start(TUTORIAL_CONFIG);
    const controller = newController(observationOf(started.snapshot));
    run(core, controller, 0);
    run(core, controller, 1); // play Aunt May
    run(core, controller, 2); // play Black Cat
    run(core, controller, 3); // play Interrogation Room
    run(core, controller, 4);
    run(core, controller, 5);
    run(core, controller, 6);

    // No `onLessonDone`/`onComplete` was passed — `#apply`'s own default still writes the tutorial's own prefs,
    // exactly as it did before G10d generalized these into options (`guide-controller.ts`'s own header).
    expect(guidePrefs().tutorial.lessonsDone).toContain("hero-and-alter-ego");
  });

  test("a caller with overrides never touches the tutorial's own prefs, and shows its own complete copy", async () => {
    const core = new EngineSessionCore();
    const started = await core.start(TUTORIAL_CONFIG);
    const onLessonDone = vi.fn();
    const onComplete = vi.fn();
    const controller = new GuideController(
      {
        lessons: [
          { id: "solo", title: "Solo", steps: [{ id: "s1", copy: { title: "T", body: "B" }, mode: "acknowledge" }] },
        ],
        onLessonDone,
        onComplete,
        completeTitle: "Aspect complete",
        completeBody: "Nice work.",
        completePrimaryLabel: "Done",
      },
      observationOf(started.snapshot),
    );

    controller.primary(); // finishes the lesson's one step, and the run

    expect(onLessonDone).toHaveBeenCalledWith("solo");
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(guidePrefs().tutorial.lessonsDone).not.toContain("solo");
    expect(guidePrefs().tutorial.finished).toBe(false);

    const view = controller.view();
    expect(view.panel?.title).toBe("Aspect complete");
    expect(view.panel?.body).toBe("Nice work.");
    expect(view.panel?.primaryLabel).toBe("Done");
  });
});

describe("GuideController: a finished Try-it can leave for its lessons (wave 7 QA)", () => {
  const solo = [
    { id: "solo", title: "Solo", steps: [{ id: "s1", copy: { title: "T", body: "B" }, mode: "acknowledge" as const }] },
  ];

  test("the complete panel offers Back to lessons beside Keep playing; the first leaves, the second only hides the guide", async () => {
    const started = await new EngineSessionCore().start(TUTORIAL_CONFIG);
    const onLeave = vi.fn();
    const controller = new GuideController(
      { lessons: solo, onLeave, completePrimaryLabel: "Keep playing", completeLeaveShortLabel: "Lessons" },
      observationOf(started.snapshot),
    );
    controller.primary();

    const panel = controller.view().panel;
    expect(panel?.primaryLabel).toBe("Keep playing");
    expect(panel?.secondaryLabel).toBe("Back to lessons");
    expect(panel?.secondaryShortLabel).toBe("Lessons");

    controller.secondary();
    expect(onLeave).toHaveBeenCalledTimes(1);
    expect(controller.hidden).toBe(false); // leaving is the scene's job; nothing was dispatched to the game

    controller.primary();
    expect(controller.hidden).toBe(true);
    expect(onLeave).toHaveBeenCalledTimes(1);
  });

  test("without onLeave (the tutorial) the complete panel has no second button", async () => {
    const started = await new EngineSessionCore().start(TUTORIAL_CONFIG);
    const controller = new GuideController({ lessons: solo }, observationOf(started.snapshot));
    controller.primary();
    expect(controller.view().panel?.secondaryLabel).toBeUndefined();
  });
});
