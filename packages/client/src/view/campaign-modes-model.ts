/**
 * The Briefing's mode choice for one campaign issue: "players can choose which other mode(s) they wish to play for each
 * individual scenario" (RRG 1.8 "Campaign Mode", p. 29; FAQ p. 61), Expert, Heroic and Skirmish in any combination.
 *
 * **Where the choice lives.** On the stored record as `CampaignRecord.issueModes`: `CampaignService.compose` joins it to
 * the campaign's own modes, so the attempt carries them and the issue's `whenModes` gates and its villain stages read
 * them like any other mode. Changing it composes the issue again. It is dropped when the game is folded, so every issue,
 * and a retry after a loss (issue #611 question 4), starts from standard and may be chosen anew.
 */
import { playableScenarioOffer, type SkirmishOffer } from "@mc/cards";
import { currentScenarios } from "../content/pool.js";
import type { IssueModes } from "../engine/campaign-storage.js";
import { applyPlayModeOption, modesOfChoice, playModeRows, reconcileSkirmish } from "./play-mode-options.js";
import type { OptionChip, SetupOptionRow } from "./setup-options.js";

/** A chip's word where it is one of the four the Briefing says in the player's language; any other label is shown as written. */
export type ModeChipWord = "standard" | "expert" | "off" | "on";

/** The row's state as data, so the Briefing says it in the player's language without reading the English `meta`. */
export interface ModeRowState {
  /** The Difficulty row: the Expert set is added. */
  readonly expert?: boolean;
  /** The Difficulty row: the scenario has no set for this difficulty (Kingpin on Standard, MC60 p. 23). */
  readonly noSet?: boolean;
  /** The Heroic row: the level, 0 for off. */
  readonly level?: number;
  /** The Skirmish row: on, and the one stage chosen (null: the scenario's own rule or every stage). */
  readonly on?: boolean;
  readonly stage?: string | null;
}

/** One row of the Briefing's mode section: a name, its line of state, and the row's chips. */
export interface IssueModeRow {
  readonly id: string;
  readonly name: string;
  readonly meta: string;
  readonly state: ModeRowState;
  readonly chips: readonly (OptionChip & { readonly word?: ModeChipWord })[];
}

/** The villain the issue is played against, where a Fear No Evil issue chose one by its set (`SessionConfig.villainSetId`). */
type IssueVillain = string | undefined;

function skirmishOfferFor(scenarioId: string, modes: IssueModes, villainSetId: IssueVillain): SkirmishOffer | null {
  try {
    return playableScenarioOffer(scenarioId, { modes, ...(villainSetId ? { villainSetId } : {}) }).skirmish;
  } catch {
    return null;
  }
}

const chipsOf = (row: SetupOptionRow): IssueModeRow["chips"] => {
  const { control } = row;
  if (control.kind === "groups")
    return control.groups.flatMap((group) =>
      group.chips.map((chip) => (chip.action === "skirmish:off" ? { ...chip, word: "off" as const } : chip)),
    );
  if (control.kind === "stepper")
    return [control.down, { action: "", label: control.valueLabel, selected: false, enabled: false }, control.up];
  const on = row.active;
  return [
    { action: on ? control.action : "", label: "Off", word: "off", selected: !on, enabled: on },
    { action: on ? "" : control.action, label: "On", word: "on", selected: on, enabled: !on },
  ];
};

const stateOf = (id: string, modes: IssueModes): ModeRowState =>
  id === "heroic"
    ? { level: modes.heroic ?? 0 }
    : id === "skirmish"
      ? { on: Boolean(modes.skirmish), stage: modes.skirmish?.villainVersion ?? null }
      : {};

/** The Standard/Expert chips, then Heroic, then Skirmish where the scenario offers it. */
export function issueModeRowsOf(
  scenarioId: string,
  modes: IssueModes,
  villainSetId?: IssueVillain,
): readonly IssueModeRow[] {
  const expert = modes.expert === true;
  const rows = playModeRows(
    { heroicLevel: modes.heroic ?? 0, skirmish: modes.skirmish ?? null },
    skirmishOfferFor(scenarioId, modes, villainSetId),
  );
  const scenario = currentScenarios().find((one) => (one.id as string) === scenarioId);
  const noSet = (expert ? scenario?.expertEncounterSetIds : scenario?.standardEncounterSetIds)?.length === 0;
  return [
    {
      id: "expert",
      name: "Difficulty",
      meta: noSet
        ? `No ${expert ? "Expert" : "Standard"} set in this scenario`
        : expert
          ? "Expert set added"
          : "Standard set only",
      state: { expert, noSet },
      chips: [
        { action: "expert:off", label: "Standard", word: "standard", selected: !expert, enabled: true },
        { action: "expert:on", label: "Expert", word: "expert", selected: expert, enabled: true },
      ],
    },
    ...rows.map((row) => ({
      id: row.id,
      name: row.name,
      meta: row.meta,
      state: stateOf(row.id, modes),
      chips: chipsOf(row),
    })),
  ];
}

/** Applies one chip's action; a skirmish version the new difficulty does not use moves to the first one it does. */
export function applyIssueMode(
  scenarioId: string,
  modes: IssueModes,
  action: string,
  villainSetId?: IssueVillain,
): IssueModes {
  const offer = skirmishOfferFor(scenarioId, modes, villainSetId);
  if (action === "expert:on" || action === "expert:off") {
    const next: IssueModes = { ...withoutExpert(modes), ...(action === "expert:on" ? { expert: true as const } : {}) };
    const skirmish = reconcileSkirmish(next.skirmish, skirmishOfferFor(scenarioId, next, villainSetId));
    const { skirmish: _old, ...rest } = next;
    return { ...rest, ...(skirmish ? { skirmish } : {}) };
  }
  const choice = applyPlayModeOption(
    { heroicLevel: modes.heroic ?? 0, skirmish: modes.skirmish ?? null },
    action,
    offer,
  );
  return { ...(modes.expert ? { expert: true as const } : {}), ...modesOfChoice(choice) };
}

function withoutExpert(modes: IssueModes): IssueModes {
  const { expert: _expert, ...rest } = modes;
  return rest;
}
