import { afterEach, describe, expect, test } from "vitest";
import { TUTORIAL_LESSONS_ES } from "../content/tutorial-lessons-es.js";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import { parseTermText } from "../view/term-text-model.js";
import type { LessonStepCopy } from "../view/lesson-model.js";
import { TUTORIAL_LESSONS } from "./tutorial-lessons.js";
import { wordTutorialLesson } from "./tutorial-text.js";

afterEach(useEnglish);

/** The glossary terms a text links, in order. */
const termsOf = (body: string): readonly string[] =>
  parseTermText(body).flatMap((run) => (run.kind === "term" ? [run.id] : []));

describe("the tutorial in Spanish", () => {
  test("has every lesson and step, and nothing else", () => {
    expect(
      Object.fromEntries(Object.entries(TUTORIAL_LESSONS_ES).map(([id, { steps }]) => [id, Object.keys(steps)])),
    ).toEqual(Object.fromEntries(TUTORIAL_LESSONS.map((lesson) => [lesson.id, lesson.steps.map((step) => step.id)])));
  });

  for (const lesson of TUTORIAL_LESSONS) {
    test(`${lesson.id} words every field its English has`, () => {
      const text = TUTORIAL_LESSONS_ES[lesson.id]!;
      expect(text.waitingCopy !== undefined).toBe(lesson.waitingCopy !== undefined);
      for (const step of lesson.steps) {
        const spanish = text.steps[step.id]!;
        expect(Object.keys(spanish).sort(), step.id).toEqual(Object.keys(step.copy).sort());
        expect(spanish.payWith?.length, step.id).toBe(step.copy.payWith?.length);
        expect([...termsOf(spanish.body)].sort(), step.id).toEqual([...termsOf(step.copy.body)].sort());
        expect(spanish.title.includes("{threat}"), step.id).toBe(step.copy.title.includes("{threat}"));
      }
    });
  }
});

describe("wordTutorialLesson", () => {
  const payLines = (copy: LessonStepCopy) => copy.payWith?.map((payer) => payer.doThis);
  const webKick = TUTORIAL_LESSONS.find((lesson) => lesson.id === "events")!;

  test("keeps the English text, titles the lesson from the app's own list and numbers the steps", () => {
    for (const lesson of TUTORIAL_LESSONS) expect(wordTutorialLesson(lesson).title).toBe(lesson.title);
    const worded = wordTutorialLesson(webKick);
    expect(worded.steps.map((step) => step.copy.stepLabel)).toEqual(["STEP 1 OF 3", "STEP 2 OF 3", "STEP 3 OF 3"]);
    expect(worded.steps[0]!.copy.body).toBe(webKick.steps[0]!.copy.body);
  });

  test("words the step and its payers in Spanish, and leaves what it does alone", () => {
    useSpanish();
    const worded = wordTutorialLesson(webKick);
    expect(worded.title).toBe("Eventos");
    const [step] = worded.steps;
    expect(step!.copy.title).toBe("Una carta más que jugar");
    expect(step!.copy.stepLabel).toBe("PASO 1 DE 3");
    expect(payLines(step!.copy)).toEqual(["Toca Genio: da 2", "Toca Equipo de vigilancia para el que falta"]);
    expect(step!.copy.payWith?.map((payer) => payer.kind)).toEqual(["handCard", "handCard"]);
    expect(step!.completes).toBe(webKick.steps[0]!.completes);
  });
});
