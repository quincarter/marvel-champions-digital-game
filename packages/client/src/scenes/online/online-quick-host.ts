/**
 * When Quick match found no open room and the player says yes to hosting one with their picks (#1599): the room is
 * opened as any Host a room is, and once it is up this sets the table the picks name, so the lobby (and Live now) shows
 * it. A scenario pick becomes the host's table plan (the kept draft, which `platform/room.ts` publishes), Epic and
 * Competitive set the room's mode the way the lobby's mode picker does. "Any" leaves that to the host.
 */
import { currentScenarios } from "../../content/pool.js";
import { setCompetitive, setEpic } from "../../platform/room.js";
import { newCompetitivePlan } from "../../view/competitive-lobby-model.js";
import { newEpicPlan } from "../../view/epic-lobby-model.js";
import { keepRoomDraft } from "../../view/room-table-setup.js";
import { difficultyOptionsFor, setDifficulty, setScenario } from "../../view/setup-draft.js";
import { newGameDraft } from "../title-draft.js";
import type { QuickPicks } from "./quick-match.js";

export function applyQuickHostPicks(picks: QuickPicks): void {
  const scenario = picks.scenario ? currentScenarios().find((s) => (s.id as string) === picks.scenario) : undefined;
  if (scenario) {
    let draft = setScenario(newGameDraft(true), scenario, scenario.id as string);
    if (picks.difficulty && difficultyOptionsFor(scenario).includes(picks.difficulty))
      draft = setDifficulty(draft, picks.difficulty);
    keepRoomDraft(draft);
  }
  if (picks.kind === "epic") {
    const plan = newEpicPlan();
    setEpic(plan.tables, plan.pods, plan.seats);
  } else if (picks.kind === "competitive") setCompetitive(newCompetitivePlan(1));
}
