/**
 * What the mission card says as a campaign battle opens (#1681): the mission's points in short, or in full once the
 * player asks, and the battle's first story line. Pure; `scenes/board/mission-card-mount.ts` mounts it.
 */
import type { MissionCardModel } from "../components/mission-card/mc-mission-card/mc-mission-card.types.js";
import { t } from "../i18n/translate.js";
import type { BattleLine } from "./battle-story-model.js";
import type { ShownDifference } from "./mission-differences-model.js";

export interface MissionCardInput {
  readonly mission: string;
  readonly points: readonly ShownDifference[];
  readonly line: BattleLine | null;
  /** The points in full. */
  readonly open: boolean;
  readonly closeGlyph: MissionCardModel["closeGlyph"];
}

export function missionCardModelOf({ mission, points, line, open, closeGlyph }: MissionCardInput): MissionCardModel {
  return {
    mission,
    heading: t("differences.title"),
    story: line && {
      speaker: line.speaker?.name ?? null,
      text: line.text,
      meaning: line.meaning ?? null,
      note: line.note,
      citation: line.citation,
    },
    points,
    open,
    labels: {
      more: t(open ? "differences.less" : "differences.more"),
      guide: t("differences.guide"),
      close: t("missionCard.close"),
    },
    closeGlyph,
  };
}
