/**
 * The modular sets a pack scenario's main schemes set aside with themselves (`Scenario.mainSchemeModularSets`, #1193):
 * "Setup: Choose 1 of the following modular sets and set it aside with this main scheme". Each entry with options gets one
 * setup-option stepper, ‹ the option ›, over its `choices`. An option is one or more sets set aside together. With no
 * `recommendedChoice` (the booklet's fixed pick) the first stop is Random: the builder then draws a seeded option.
 */
import type { MainSchemeModularSets, Scenario } from "@mc/content";
import type { SetupDraft } from "./setup-draft.js";
import type { SetupOptionRow } from "./setup-options.js";
import { currentCardsById, currentEncounterSets, currentScenarios, isPackScenario } from "../content/pool.js";

/** A stop of the stepper: an index into `choices`, or `null` for Random. */
type Stop = number | null;

/** The entries of the draft's scenario that offer a choice (a pack scenario only). */
export function packSchemeSetEntries(draft: Pick<SetupDraft, "scenarioId">): readonly MainSchemeModularSets[] {
  if (!isPackScenario(draft.scenarioId)) return [];
  const scenario: Scenario | undefined = currentScenarios().find((s) => (s.id as string) === draft.scenarioId);
  return (scenario?.mainSchemeModularSets ?? []).filter((entry) => (entry.choices?.length ?? 0) > 0);
}

const stopsOf = (entry: MainSchemeModularSets): readonly Stop[] => [
  ...(entry.recommendedChoice === undefined ? [null] : []),
  ...entry.choices!.map((_, index) => index),
];

/** The stop in effect: the draft's pick when the entry still has it, else the recommendation, else Random. */
export function effectiveSchemeChoice(
  draft: Pick<SetupDraft, "mainSchemeModularChoices">,
  entry: MainSchemeModularSets,
): Stop {
  const own = draft.mainSchemeModularChoices?.[entry.mainSchemeCardId as string];
  if (own !== undefined && own >= 0 && own < entry.choices!.length) return own;
  return entry.recommendedChoice ?? null;
}

/** What a game sends as `mainSchemeModularChoices`: the picks in effect (never Random), undefined when there are none. */
export function packSchemeSessionChoices(draft: SetupDraft): Readonly<Record<string, number>> | undefined {
  const picks: Record<string, number> = {};
  for (const entry of packSchemeSetEntries(draft)) {
    const own = draft.mainSchemeModularChoices?.[entry.mainSchemeCardId as string];
    if (own !== undefined && own >= 0 && own < entry.choices!.length) picks[entry.mainSchemeCardId as string] = own;
  }
  return Object.keys(picks).length > 0 ? picks : undefined;
}

/** Steps the entry's stepper; anything the scenario does not offer changes nothing. */
export function stepSchemeSets(draft: SetupDraft, schemeId: string, direction: "next" | "prev"): SetupDraft {
  const entry = packSchemeSetEntries(draft).find((candidate) => (candidate.mainSchemeCardId as string) === schemeId);
  if (!entry) return draft;
  const stops = stopsOf(entry);
  const at = stops.indexOf(effectiveSchemeChoice(draft, entry));
  const next = stops[(at + (direction === "next" ? 1 : stops.length - 1)) % stops.length]!;
  const { [schemeId]: _old, ...rest } = draft.mainSchemeModularChoices ?? {};
  // The recommendation is what absence means, so stepping back onto it drops the pick.
  const picks = next === null || next === entry.recommendedChoice ? rest : { ...rest, [schemeId]: next };
  const { mainSchemeModularChoices: _picks, ...without } = draft;
  return Object.keys(picks).length > 0 ? { ...without, mainSchemeModularChoices: picks } : without;
}

/**
 * The name of the scheme an entry is set aside with: its card's, or with a stage's `printedCardId` (schemes modelled as
 * named stages of one card, #1192) that stage's name.
 */
function schemeName(schemeId: string): string {
  const card = currentCardsById().get(schemeId);
  if (card) return card.name;
  for (const candidate of currentCardsById().values()) {
    if (candidate.type !== "main_scheme") continue;
    const stage = candidate.stages.find((s) => (s.printedCardId as string | undefined) === schemeId);
    if (stage) return stage.name ?? candidate.name;
  }
  return schemeId;
}

/** One stepper row per main scheme (or main scheme stage) with options, named for the scheme. */
export function packSchemeSetRows(draft: SetupDraft, setNames: ReadonlyMap<string, string>): readonly SetupOptionRow[] {
  return packSchemeSetEntries(draft).map((entry): SetupOptionRow => {
    const schemeId = entry.mainSchemeCardId as string;
    const scheme = schemeName(schemeId);
    const label = (ids: readonly string[]): string =>
      ids
        .map((id) => setNames.get(id) ?? currentEncounterSets().find((set) => (set.id as string) === id)?.name ?? id)
        .join(" & ");
    const stop = effectiveSchemeChoice(draft, entry);
    const stops = stopsOf(entry);
    const fixed = (entry.always ?? []) as readonly string[];
    return {
      id: `schemeSets:${schemeId}`,
      name: "Modular set",
      meta: `${scheme} · ${stop === null ? "Chosen at random" : stop === entry.recommendedChoice ? "Recommended" : "Your pick"}`,
      span: 2,
      active: stop !== null && stop !== entry.recommendedChoice,
      help: `${scheme} sets one of these modular sets aside with itself at setup and shuffles it into the encounter deck when it is revealed.${fixed.length > 0 ? ` ${label(fixed)} is always set aside with it too.` : ""}`,
      control: {
        kind: "stepper",
        down: { action: `schemeSets:${schemeId}:prev`, label: "‹", selected: false, enabled: stops.length > 1 },
        up: { action: `schemeSets:${schemeId}:next`, label: "›", selected: false, enabled: stops.length > 1 },
        valueLabel: stop === null ? "Random" : label(entry.choices![stop]! as readonly string[]),
        wide: true,
      },
    };
  });
}
