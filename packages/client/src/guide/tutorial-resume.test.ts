/**
 * `tutorial-resume.ts` (guided mode §3.12): the pure lesson-to-resume pick and the prompt decision, independent
 * of any scene or store — `scenes/title.ts` is what actually wires this to a real save/prefs pair.
 */
import { describe, expect, test } from "vitest";
import type { SessionConfig } from "../engine/host.js";
import type { SaveMeta } from "../engine/game-storage.js";
import { SAVE_SCHEMA } from "../engine/game-storage.js";
import { defaultGuidePrefs, type GuidePrefs, type TutorialProgress } from "./guide-prefs.js";
import { firstUnfinishedTutorialLesson, tutorialResumeDecisionFor } from "./tutorial-resume.js";
import { TUTORIAL_LESSONS } from "./tutorial-lessons.js";

const CONFIG: SessionConfig = {
  scenarioId: "rhino",
  difficulty: "standard",
  players: [{ starterDeckId: "core-spider-man-justice" }],
  seed: 43523,
};

const save = (overrides: Partial<SaveMeta> = {}): SaveMeta => ({
  id: "g1",
  schema: SAVE_SCHEMA,
  config: CONFIG,
  createdAt: 0,
  updatedAt: 0,
  status: "active",
  round: 1,
  commandCount: 0,
  outcome: null,
  campaignId: null,
  campaignNodeId: null,
  ...overrides,
});

const prefs = (tutorial: Partial<TutorialProgress> = {}): GuidePrefs => ({
  ...defaultGuidePrefs,
  tutorial: { ...defaultGuidePrefs.tutorial, ...tutorial },
});

const TUTORIAL = save({ guided: { kind: "tutorial" } });
const ALL = TUTORIAL_LESSONS.map((lesson) => lesson.id);
const FIRST_THREE = ["how-to-win", "the-table", "paying-for-cards"];

describe("firstUnfinishedTutorialLesson", () => {
  test("skips how-to-win and returns the first lesson not done", () => {
    expect(firstUnfinishedTutorialLesson([])).toBe("the-table");
    expect(firstUnfinishedTutorialLesson(FIRST_THREE)).toBe("hero-and-alter-ego");
  });

  test("null once every lesson is done", () => {
    expect(firstUnfinishedTutorialLesson(ALL)).toBeNull();
  });
});

describe("tutorialResumeDecisionFor", () => {
  test("plain for a save with no guided marker", () => {
    expect(tutorialResumeDecisionFor(save(), prefs())).toEqual({ kind: "plain" });
  });

  test("tutorial, naming the first lesson not done in that game", () => {
    const run = { gameId: "g1", lessonsDone: FIRST_THREE, over: false };
    const wanted = { kind: "tutorial", lessonId: "hero-and-alter-ego", title: "Hero & alter-ego" };
    expect(tutorialResumeDecisionFor(TUTORIAL, prefs({ run }))).toEqual(wanted);
    // Lessons done in an earlier game, or a tutorial finished before, don't move it on.
    expect(tutorialResumeDecisionFor(TUTORIAL, prefs({ run, lessonsDone: ALL, finished: true }))).toEqual(wanted);
  });

  test("plain once the tutorial was stopped or finished in it", () => {
    const run = { gameId: "g1", lessonsDone: FIRST_THREE, over: true };
    expect(tutorialResumeDecisionFor(TUTORIAL, prefs({ run }))).toEqual({ kind: "plain" });
    expect(tutorialResumeDecisionFor(TUTORIAL, prefs({ run: { ...run, lessonsDone: ALL, over: false } }))).toEqual({
      kind: "plain",
    });
  });

  test("plain for a game older than the newest tutorial, the first tutorial's included", () => {
    const run = { gameId: "g2", lessonsDone: FIRST_THREE, over: false };
    expect(tutorialResumeDecisionFor(TUTORIAL, prefs({ run }))).toEqual({ kind: "plain" });
    expect(tutorialResumeDecisionFor(TUTORIAL, prefs({ finishedFirst: true }))).toEqual({ kind: "plain" });
  });

  test("aspect saves always prompt, regardless of tutorial progress", () => {
    const decision = tutorialResumeDecisionFor(
      save({ guided: { kind: "aspect", aspect: "justice" } }),
      prefs({ finished: true }),
    );
    expect(decision).toEqual({ kind: "aspect", aspect: "justice" });
  });

  test("mechanic Try-it saves prompt a restart, and a retired lesson opens plainly", () => {
    expect(
      tutorialResumeDecisionFor(save({ guided: { kind: "mechanic", mechanic: "storm" } }), prefs({ finished: true })),
    ).toEqual({ kind: "mechanic", mechanic: "storm" });
    expect(tutorialResumeDecisionFor(save({ guided: { kind: "mechanic", mechanic: "gone" } }), prefs())).toEqual({
      kind: "plain",
    });
  });
});
