/**
 * The pure decision behind `scenes/board/guide-mount.ts#syncPickOverride` for a step with a `pickTarget`
 * (`LessonStepCopy.pickTarget`): while the board asks what the taught action is aimed at and the suggested card is one
 * of the candidates, `TRY THIS` sits on that card. The open question is the table's own selection, which
 * `LessonObservation` never carries, so this is an override like `guide-source-override.ts`.
 */
import type { GuideStepOverride } from "../guide/guide-controller.js";
import type { LessonStep } from "./lesson-model.js";

export function targetOverrideFor(
  step: LessonStep | null,
  suggestedId: string | null,
  targetIds: readonly string[] | null,
): GuideStepOverride | null {
  const pick = step?.copy.pickTarget;
  if (!pick || suggestedId === null || !targetIds?.includes(suggestedId)) return null;
  return { anchor: { kind: "card", code: pick.code }, doThis: pick.doThis };
}
