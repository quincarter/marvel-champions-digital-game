/**
 * The tutorial's lessons worded for the player: each lesson's title and steps in the app's language, with every step
 * numbered within its lesson. `tutorial-lessons.ts` holds the English text and everything a step does;
 * `content/tutorial-lessons-es.ts` holds only the Spanish words, laid over it by lesson and step id. Asked for on every
 * draw (`GuideControllerOptions.wordLesson`), so a language change mid-lesson rewords it, and cached per language.
 */
import { TUTORIAL_LESSONS_ES, type TutorialStepText } from "../content/tutorial-lessons-es.js";
import { languageNow, t, type MessageKey } from "../i18n/translate.js";
import { stepCount, type Lesson, type LessonStep, type LessonStepCopy } from "../view/lesson-model.js";

const worded = new Map<string, Lesson>();

export function wordTutorialLesson(lesson: Lesson): Lesson {
  const language = languageNow();
  const key = `${language}:${lesson.id}`;
  const known = worded.get(key);
  if (known) return known;
  const text = language === "es" ? TUTORIAL_LESSONS_ES[lesson.id] : undefined;
  const result: Lesson = {
    ...lesson,
    title: t(`howToPlay.lesson.${lesson.id}` as MessageKey),
    ...(text?.waitingCopy ? { waitingCopy: text.waitingCopy } : {}),
    steps: lesson.steps.map((step, at): LessonStep => {
      const { index, total } = stepCount(lesson.steps, at);
      return {
        ...step,
        copy: {
          ...overlaid(step.copy, text?.steps[step.id]),
          ...(total > 1 ? { stepLabel: t("lesson.step", { step: index + 1, total }) } : {}),
        },
      };
    }),
  };
  worded.set(key, result);
  return result;
}

function overlaid(copy: LessonStepCopy, text: TutorialStepText | undefined): LessonStepCopy {
  if (!text) return copy;
  const { payWith, pickSource, pickTarget, ...plain } = text;
  return {
    ...copy,
    ...plain,
    ...(copy.payWith
      ? { payWith: copy.payWith.map((payer, index) => ({ ...payer, doThis: payWith?.[index] ?? payer.doThis })) }
      : {}),
    ...(copy.pickSource && pickSource ? { pickSource: { ...copy.pickSource, doThis: pickSource } } : {}),
    ...(copy.pickTarget && pickTarget ? { pickTarget: { ...copy.pickTarget, doThis: pickTarget } } : {}),
  };
}
