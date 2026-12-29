/**
 * The cards attached to a hero that only count toward something (Enchantress's Hypnotic Gaze, "4 of 5"): they lie with
 * their count as small cards on a hero who is a side of the table, else as tiles in the play area, instead of lines of
 * words.
 */

import type { InstanceId } from "@mc/engine";
import type { AttachmentChip } from "./board-model.js";
import type { CardMark } from "./loose-marks.js";

export interface CountedCard {
  readonly chip: AttachmentChip;
  readonly mark: CardMark;
}

/** Its text has something more to say than the count: damage on it, what discarding it costs, a card under it. */
const saysMore = (chip: AttachmentChip): boolean =>
  chip.damage > 0 ||
  chip.damageThreshold !== null ||
  (chip.removalCost ?? null) !== null ||
  chip.tuckedCount > 0 ||
  chip.dormant === true ||
  chip.exhausted;

export function countedCards(
  attachments: readonly AttachmentChip[],
  marks: ReadonlyMap<InstanceId, readonly CardMark[]> | undefined,
  /** The table has to name it: an ability to use, or no picture. */
  named: (chip: AttachmentChip) => boolean,
): readonly CountedCard[] {
  return attachments.flatMap((chip) => {
    const mark = marks?.get(chip.instanceId)?.find((one) => one.kind === "countdown");
    return mark && !saysMore(chip) && !named(chip) ? [{ chip, mark }] : [];
  });
}
