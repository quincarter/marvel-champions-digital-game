/**
 * Which "What's different in this mission" points (#1681, `campaign/differences/`) are true for one run, worded in the
 * app language. Pure; the Briefing and the Mission guide both ask here.
 */
import type { PlayModes } from "@mc/content";
import type { LogValue } from "@mc/engine";
import type { Bilingual, DifferenceGate, MissionDifference } from "../campaign/differences/difference.js";
import { missionDifferencesFor } from "../campaign/differences/index.js";
import { citationIn } from "../campaign/briefing-text.js";
import { POOL_SCENARIOS } from "../content/pool.js";
import { languageNow } from "../i18n/translate.js";
import { conditionsOf, logConditionHolds } from "./battle-story-model.js";

export interface ShownDifference {
  readonly id: string;
  readonly title: string;
  readonly text: string;
  /** The point in short: its first sentence, or all of it where that sentence only leads into the rest. */
  readonly lead: string;
  /** The sentences shown as a list under `text`; empty for most points. */
  readonly items: readonly string[];
  /** Absent where only the cards say it. */
  readonly page?: string;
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
  /** The villain picked, by its encounter set (`SessionConfig.villainSetId`); absent where there is no pick. */
  readonly villain?: string | undefined;
  /** The campaign instructions this game was composed with, by id. */
  readonly instructions?: readonly string[];
  /** The house rule's toggles that are on, by id. */
  readonly toggles?: readonly string[];
}

function holds(gate: DifferenceGate, run: DifferencesRun): boolean {
  const campaign = run.inCampaign ? run.modes?.campaign : undefined;
  const toggles = campaign?.balanced ? (run.toggles ?? []) : [];
  const is = (wanted: boolean | undefined, now: boolean): boolean => wanted === undefined || wanted === now;
  const conditions = conditionsOf(gate.when);
  return (
    (conditions.length === 0 ||
      (run.inCampaign && conditions.every((when) => logConditionHolds(when, run.shared ?? {})))) &&
    is(gate.expert, run.modes?.expert === true) &&
    is(gate.expertCampaign, campaign?.expertCampaign === true) &&
    is(gate.balanced, campaign?.balanced === true) &&
    (gate.toggle === undefined || toggles.includes(gate.toggle)) &&
    (gate.withoutToggle === undefined || !toggles.includes(gate.withoutToggle)) &&
    (gate.seatsAtLeast === undefined || (run.seats ?? 1) >= gate.seatsAtLeast) &&
    (gate.villain === undefined || gate.villain === run.villain) &&
    (gate.instruction === undefined || (run.inCampaign && !!run.instructions?.includes(gate.instruction)))
  );
}

/** `Scenario.victoryCondition` for the modes played, keyed as `@mc/cards`' scenario builder reads it. */
function victoryCountOf(run: DifferencesRun): string {
  const counts = POOL_SCENARIOS.find((scenario) => (scenario.id as string) === run.scenarioId)?.victoryCondition;
  const { modes } = run;
  const key = modes?.skirmish ? "skirmish" : modes?.heroic ? "heroic" : modes?.expert ? "expert" : "standard";
  return String(counts?.[key] ?? "");
}

/** A stop ends the sentence where a capital follows it, but not one that belongs to a name (Dr. Doom, Mr. Sinister). */
const FIRST_SENTENCE = /^.*?(?<!\b(?:Dr|Mr|Mrs|Ms|Sr|Sra|St|vs|p|n\.º))[.!?:](?=\s+[\p{Lu}¡¿]|$)/su;
const firstSentenceOf = (text: string): string => FIRST_SENTENCE.exec(text)?.[0] ?? text;

function shown(point: MissionDifference, run: DifferencesRun): ShownDifference | null {
  if (point.from === "campaign" && !run.inCampaign) return null;
  if (!holds(point, run)) return null;
  const added = (point.add ?? []).filter((each) => (run.inCampaign || !each.campaign) && holds(each, run));
  if (point.onlyWithAdd && added.length === 0) return null;
  const lang = languageNow() === "es" ? "es" : "en";
  const words = (each: Bilingual): string => each[lang].replaceAll("{victoryCount}", victoryCountOf(run));
  const text = (point.list ? [point.text] : [point.text, ...added]).map(words).join(" ");
  const items = point.list ? added.map(words) : [];
  const first = firstSentenceOf(text);
  return {
    id: point.id,
    title: point.title[lang],
    text,
    lead: point.onlyWithAdd || first.endsWith(":") ? [text, ...items].join(" ") : first,
    items,
    ...(point.page === undefined ? {} : { page: citationIn(point.page, lang) }),
  };
}

export const missionDifferencesOf = (run: DifferencesRun): readonly ShownDifference[] =>
  missionDifferencesFor(run.campaignId, run.nodeId).flatMap((point) => shown(point, run) ?? []);
