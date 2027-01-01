/**
 * The pure decision behind `scenes/board/guide-mount.ts#syncPickOverride` for a step with a `pickTarget`
 * (`LessonStepCopy.pickTarget`): while the board asks what the taught action is aimed at and the suggested card is one
 * of the candidates, `TRY THIS` sits on that card. The open question is the table's own selection, which
 * `LessonObservation` never carries, so this is an override like `guide-source-override.ts`.
 */
import type { GuideStepOverride } from "../guide/guide-controller.js";
import type { LessonStep } from "./lesson-model.js";

/** The card a step suggests as the target, unless it names who should act and someone else is aiming. */
export function suggestedTarget<Id extends string>(
  targetId: Id | null,
  source: { readonly named: string | null; readonly aiming: string | null } | null,
): Id | null {
  return source && source.named !== source.aiming ? null : targetId;
}

export function targetOverrideFor(
  step: LessonStep | null,
  suggestedId: string | null,
  targetIds: readonly string[] | null,
): GuideStepOverride | null {
  const pick = step?.copy.pickTarget;
  if (!pick || suggestedId === null || !targetIds?.includes(suggestedId)) return null;
  return { anchor: { kind: "card", code: pick.code }, doThis: pick.doThis };
}

/** While the game asks what the taught card is aimed at, the step says that: the card itself has been used. */
export function targetQuestionOverrideFor(step: LessonStep | null, asked: string | null): GuideStepOverride | null {
  const doThis = step?.copy.confirmTarget;
  return doThis !== undefined && asked === "chooseTarget" ? { doThis } : null;
}
