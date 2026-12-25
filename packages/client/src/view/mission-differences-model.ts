/**
 * Which "What's different in this mission" points (#1681, `campaign/differences/`) are true for one run, worded in the
 * app language. Pure; the Briefing and the Mission guide both ask here.
 */
import { MTS_SCENARIOS, MUT_GEN_SCENARIOS, type PlayModes } from "@mc/content";
import type { GmwBalancedToggleId } from "@mc/cards";
import type { LogValue } from "@mc/engine";
import type { Bilingual, DifferenceGate, MissionDifference } from "../campaign/differences/difference.js";
import { missionDifferencesFor } from "../campaign/differences/index.js";
import { languageNow } from "../i18n/translate.js";
import { logConditionHolds } from "./battle-story-model.js";

export interface ShownDifference {
  readonly id: string;
  readonly title: string;
  readonly text: string;
  /** The sentences shown as a list under `text`; empty for most points. */
  readonly items: readonly string[];
  readonly page: string;
}

export interface DifferencesRun {
  readonly campaignId: string;
  readonly nodeId: string;
  readonly scenarioId: string;
  /** False for the scenario played on its own: only what comes from its own cards, with no log. */
  readonly inCampaign: boolean;
  /** The campaign log's shared fields. */
  readonly shared?: Readonly<Record<string, LogValue>>;
  readonly modes?: PlayModes;
  readonly seats?: number;
  readonly toggles?: readonly GmwBalancedToggleId[];
}

function holds(gate: DifferenceGate, run: DifferencesRun): boolean {
  const campaign = run.inCampaign ? run.modes?.campaign : undefined;
  const toggles = campaign?.balanced ? (run.toggles ?? []) : [];
  const is = (wanted: boolean | undefined, now: boolean): boolean => wanted === undefined || wanted === now;
  const conditions = gate.when === undefined ? [] : [gate.when].flat();
  return (
    (conditions.length === 0 ||
      (run.inCampaign && conditions.every((when) => logConditionHolds(when, run.shared ?? {})))) &&
    is(gate.expert, run.modes?.expert === true) &&
    is(gate.expertCampaign, campaign?.expertCampaign === true) &&
    is(gate.balanced, campaign?.balanced === true) &&
    (gate.toggle === undefined || toggles.includes(gate.toggle)) &&
    (gate.withoutToggle === undefined || !toggles.includes(gate.withoutToggle)) &&
    (gate.seatsAtLeast === undefined || (run.seats ?? 1) >= gate.seatsAtLeast)
  );
}

/** `Scenario.victoryCondition` for the modes played, keyed as `@mc/cards`' scenario builder reads it. */
function victoryCount(run: DifferencesRun): string {
  const counts = [...MTS_SCENARIOS, ...MUT_GEN_SCENARIOS].find(
    (scenario) => (scenario.id as string) === run.scenarioId,
  )?.victoryCondition;
  const { modes } = run;
  const key = modes?.skirmish ? "skirmish" : modes?.heroic ? "heroic" : modes?.expert ? "expert" : "standard";
  return String(counts?.[key] ?? "");
}

function shown(point: MissionDifference, run: DifferencesRun): ShownDifference | null {
  if (point.from === "campaign" && !run.inCampaign) return null;
  if (!holds(point, run)) return null;
  const added = (point.add ?? []).filter((each) => (run.inCampaign || !each.campaign) && holds(each, run));
  if (point.onlyWithAdd && added.length === 0) return null;
  const lang = languageNow() === "es" ? "es" : "en";
  const words = (each: Bilingual): string => each[lang].replaceAll("{toWin}", victoryCount(run));
  return {
    id: point.id,
    title: point.title[lang],
    text: (point.list ? [point.text] : [point.text, ...added]).map(words).join(" "),
    items: point.list ? added.map(words) : [],
    page: point.page,
  };
}

export const missionDifferencesOf = (run: DifferencesRun): readonly ShownDifference[] =>
  missionDifferencesFor(run.campaignId, run.nodeId).flatMap((point) => shown(point, run) ?? []);
