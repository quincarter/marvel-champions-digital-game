// How a hand card's tag ("NOTHING TO HEAL", "CAN'T AFFORD") fits over its card on one line (#1126). A tag that wrapped
// to two lines at full size on a phone's card ("NOTHING TO / HEAL") put its second line on the card's top edge, under
// the focus ring. One line reads better, so the tag first shrinks toward the caption floor at its own tracking, then
// tries again untracked; only when no step fits does it wrap (`fitWrapped`).

export interface TagFitStep {
  readonly size: number;
  readonly letterSpacing: number;
}

/** The one-line attempts, in order: every size from `startSize` down to `floor` tracked, then the same untracked. */
export function oneLineTagSteps(startSize: number, floor: number, letterSpacing: number): readonly TagFitStep[] {
  const sizes: number[] = [];
  for (let size = startSize; size >= Math.min(floor, startSize); size--) sizes.push(size);
  const tracked = sizes.map((size) => ({ size, letterSpacing }));
  if (letterSpacing <= 0) return tracked;
  return [...tracked, ...sizes.map((size) => ({ size, letterSpacing: 0 }))];
}

/** The first step whose one-line width (`measure`) fits `maxWidth`, or null when the tag has to wrap. */
export function oneLineTagFit(
  steps: readonly TagFitStep[],
  maxWidth: number,
  measure: (step: TagFitStep) => number,
): TagFitStep | null {
  return steps.find((step) => measure(step) <= maxWidth) ?? null;
}
