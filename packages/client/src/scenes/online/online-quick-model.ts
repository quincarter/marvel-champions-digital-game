/**
 * The Quick match block of Play online (#1599) as the element's model: the scenario search and its matches, the
 * difficulty and the mode, each "Any" or one value, and the picks in words. A scenario search is the shared fuzzy one
 * (`queryScoreOf`, accents and typos forgiven).
 */
import type { OnlineEventDetail } from "../../components/online/shared/online-events.types.js";
import type {
  OnlineQuickChip,
  OnlineQuickGroup,
  OnlineQuickModel,
} from "../../components/online/mc-online-quick/mc-online-quick.types.js";
import { currentScenarios } from "../../content/pool.js";
import { t } from "../../i18n/translate.js";
import { queryScoreOf } from "../../view/deck-search.js";
import { picksSentence } from "./quick-picks.js";
import { QUICK_KINDS, type QuickPicks } from "./quick-match.js";

/** The scenario chips shown at once (the search narrows the rest). */
export const QUICK_SCENARIO_CHIPS = 8;

const pickEvent = (pick: "scenario" | "difficulty" | "kind", value: string | null): OnlineEventDetail => ({
  type: "quick-pick",
  pick,
  value,
});

const chip = (pick: "scenario" | "difficulty" | "kind", value: string | null, label: string, picked: string | null) =>
  ({
    key: `quick:${pick}:${value ?? "any"}`,
    label,
    selected: picked === value,
    action: pickEvent(pick, value),
  }) satisfies OnlineQuickChip;

/** "Any scenario" first, the picked scenario, then the best matches of the search (the first scenarios when it is empty). */
export function scenarioChips(picks: QuickPicks, query: string): OnlineQuickChip[] {
  const all = currentScenarios();
  const scored = all.flatMap((scenario) => {
    const score = query.trim() === "" ? 0 : queryScoreOf(query, { primary: [scenario.name], secondary: [] });
    return score === null ? [] : [{ scenario, score }];
  });
  if (query.trim() !== "") scored.sort((a, b) => b.score - a.score);
  const shown = scored.slice(0, QUICK_SCENARIO_CHIPS).map((s) => s.scenario);
  const picked = picks.scenario ? all.find((s) => (s.id as string) === picks.scenario) : undefined;
  // The pick stays on screen whatever the search says, so what is chosen is always visible.
  const list = picked && !shown.includes(picked) ? [picked, ...shown] : shown;
  return [
    chip("scenario", null, t("online.quickAnyScenario"), picks.scenario),
    ...list.map((s) => chip("scenario", s.id as string, s.name, picks.scenario)),
  ];
}

export function quickModelOf(input: {
  readonly open: boolean;
  readonly busy: boolean;
  readonly looking: boolean;
  readonly picks: QuickPicks;
  readonly query: string;
}): OnlineQuickModel {
  const { picks } = input;
  const groups: OnlineQuickGroup[] = [
    { id: "scenario", label: t("online.quickScenario"), chips: scenarioChips(picks, input.query) },
    {
      id: "difficulty",
      label: t("online.quickDifficulty"),
      chips: [
        chip("difficulty", null, t("online.quickAnyDifficulty"), picks.difficulty),
        ...(["standard", "expert", "extreme"] as const).map((d) =>
          chip("difficulty", d, t(`room.table.difficulty.${d}`), picks.difficulty),
        ),
      ],
    },
    {
      id: "kind",
      label: t("online.quickMode"),
      chips: [
        chip("kind", null, t("online.quickAnyMode"), picks.kind),
        ...QUICK_KINDS.map((k) => chip("kind", k, t(`online.quickKind.${k}`), picks.kind)),
      ],
    },
  ];
  return {
    detail: t("online.quickDetail"),
    toggle: { label: t("online.quick"), open: input.open, action: { type: "quick-open" } },
    form:
      input.open && !input.looking
        ? {
            query: input.query,
            placeholder: t("online.quickSearch"),
            groups,
            summary: t("online.quickSummary", { picks: picksSentence(picks) }),
            go: { label: t("online.quickGo"), action: { type: "quick-go" } },
          }
        : null,
    looking: input.looking
      ? { label: t("online.quickLooking"), cancel: t("online.quickCancel"), action: { type: "quick-cancel" } }
      : null,
    disabled: input.busy,
  };
}
