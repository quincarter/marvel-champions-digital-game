import { describe, expect, test } from "vitest";
import { EngineSessionCore } from "../engine/session-core.js";
import type { LessonObservation } from "../view/lesson-model.js";
import { GuideController } from "./guide-controller.js";
import { tutorialCheckpointFor, tutorialLessonsDoneBefore } from "./tutorial-checkpoints.js";
import { TUTORIAL_CONFIG, TUTORIAL_PLAYER_ID, TUTORIAL_SCRIPT } from "./tutorial-config.js";
import { TUTORIAL_LESSONS } from "./tutorial-lessons.js";

describe("the tutorial's lessons when the player skips a step", () => {
  test("skipping the defend step shows Backflip's own lesson, which waits for Backflip to be offered", async () => {
    const core = new EngineSessionCore();
    let { snapshot } = await core.start(TUTORIAL_CONFIG);
    const look = (): LessonObservation => ({
      game: snapshot.state as unknown as LessonObservation["game"],
      lastEvents: snapshot.events,
      perspectiveId: TUTORIAL_PLAYER_ID,
    });
    let at = 0;
    const play = (): void => {
      const result = core.dispatch(TUTORIAL_SCRIPT[at++]!);
      if (!result.ok) throw new Error(`command ${at - 1}: ${result.error.message}`);
      snapshot = result.snapshot;
    };
    while (at < tutorialCheckpointFor("acting-on-his-turn")) play();

    const guide = new GuideController(
      {
        lessons: TUTORIAL_LESSONS,
        alreadyDone: tutorialLessonsDoneBefore("acting-on-his-turn"),
        onLessonDone: () => undefined,
        onComplete: () => undefined,
      },
      look(),
    );
    while (snapshot.state.pendingChoice?.prompt.kind !== "declareDefender") {
      play();
      guide.onObservation(look());
    }
    expect(guide.step?.id).toBe("take-the-hit");

    guide.skip();
    expect(guide.step?.id).toBe("play-backflip");
    play(); // No defense: now Backflip is offered
    guide.onObservation(look());
    expect(guide.step?.id).toBe("play-backflip");
    play();
    guide.onObservation(look());
    expect(guide.step?.id).toBe("encounter-choice");
  });
});
