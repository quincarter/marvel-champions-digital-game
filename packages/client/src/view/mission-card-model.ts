/**
 * What the mission card says as a campaign battle opens (#1681): the mission's points, and the battle's first
 * story line. Pure; `scenes/board/mission-card-mount.ts` mounts it.
 */
import type { PlayerId } from "@mc/engine";
import type { MissionCardModel } from "../components/mission-card/mc-mission-card/mc-mission-card.types.js";
import { t } from "../i18n/translate.js";
import type { BattleLine } from "./battle-story-model.js";
import type { ShownDifference } from "./mission-differences-model.js";

export interface MissionCardInput {
  readonly mission: string;
  readonly points: readonly ShownDifference[];
  readonly line: BattleLine | null;
  readonly closeGlyph: MissionCardModel["closeGlyph"];
}

export function missionCardModelOf({ mission, points, line, closeGlyph }: MissionCardInput): MissionCardModel {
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
    labels: {
      guide: t("differences.guide"),
      close: t("missionCard.close"),
    },
    closeGlyph,
  };
}

/**
 * Whether the command that brought this state was played on this device. The store adds one's own command to the trail
 * only after the state it brings has gone out, and another device's before: a trail that lags is this device's.
 */
export const playedHere = (
  state: { readonly version: number; readonly commandTrail: readonly { readonly playerId: PlayerId }[] },
  seatsHere: readonly PlayerId[],
): boolean => {
  const last = state.commandTrail.at(-1);
  return state.commandTrail.length < state.version || (last !== undefined && seatsHere.includes(last.playerId));
};
