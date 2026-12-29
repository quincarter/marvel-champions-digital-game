/**
 * What the mission card says as a campaign battle opens (#1681): the mission's points, and the battle's first
 * story line. Pure; `scenes/board/mission-card-mount.ts` mounts it.
 */
import type { GameEvent, PlayerId } from "@mc/engine";
import type { MissionCardModel } from "../components/mission-card/mc-mission-card/mc-mission-card.types.js";
import { t } from "../i18n/translate.js";
import type { BattleLine } from "./battle-story-model.js";
import type { ShownDifference } from "./mission-differences-model.js";

export interface MissionCardInput {
  /** The scenario's. */
  readonly id: string;
  readonly mission: string;
  readonly points: readonly ShownDifference[];
  readonly line: BattleLine | null;
  readonly closeGlyph: MissionCardModel["closeGlyph"];
  /** The issue's number, or null where it has none to say. */
  readonly issueNumber?: number | null;
  /** The cards in play that head the mission's rules. */
  readonly cards?: MissionCardModel["cards"];
}

export function missionCardModelOf({
  id,
  mission,
  points,
  line,
  closeGlyph,
  issueNumber,
  cards,
}: MissionCardInput): MissionCardModel {
  return {
    id,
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
    ...(issueNumber ? { issue: t("briefing.hero.issue", { number: issueNumber }) } : {}),
    ...(cards?.length ? { cards } : {}),
    labels: {
      guide: t("differences.guide"),
      close: t("missionCard.close"),
    },
    closeGlyph,
  };
}

/**
 * Whether one of the commands since version `from` was played on this device. The store adds one's own command to the trail
 * only after the state it brings has gone out, and another device's before: a trail that lags is this device's.
 */
export const playedHere = (
  state: { readonly version: number; readonly commandTrail: readonly { readonly playerId: PlayerId }[] },
  from: number,
  seatsHere: readonly PlayerId[],
): boolean =>
  state.commandTrail.length < state.version ||
  state.commandTrail.slice(from).some(({ playerId }) => seatsHere.includes(playerId));

/** Whether one of this device's players has played a command since the setup ended (their mulligans are part of it). */
export function playedSinceSetup(
  trail: readonly { readonly playerId: PlayerId; readonly events: readonly GameEvent[] }[],
  seatsHere: readonly PlayerId[],
): boolean {
  const end = trail.findIndex(({ events }) =>
    events.some((event) => event.type === "stepChanged" && event.from.phase === "setup" && event.to.phase !== "setup"),
  );
  return end >= 0 && trail.slice(end + 1).some(({ playerId }) => seatsHere.includes(playerId));
}
