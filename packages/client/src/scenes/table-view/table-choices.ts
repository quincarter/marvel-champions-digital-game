/**
 * Table view's settings with a few values each: their cells where the chosen layout has a use for them, and a pick
 * saved.
 */

import type { TableViewChoice } from "../../components/table-view/table-view.types.js";
import { appSession } from "../../session.js";
import type { FormPicker } from "../../view/form-picker.js";
import type { MinionLayout } from "../../view/minion-layout.js";
import type { StackFront } from "../../view/stack-front.js";
import {
  formPickerRowInfoOf,
  minionLayoutRowInfoOf,
  stackFrontRowInfoOf,
  nextSettingsAfterFormPicker,
  nextSettingsAfterMinionLayout,
  nextSettingsAfterStackFront,
  nextSettingsAfterVillainLabels,
  villainLabelsRowInfoOf,
} from "../../view/settings-rows.js";
import { formPickerOffered, minionLayoutOffered, villainLabelsOffered } from "../../view/table-view-model.js";
import type { VillainLabels } from "../../view/villain-labels.js";

interface RowInfo {
  readonly title: string;
  readonly detail: string;
  readonly options: readonly { readonly value: string; readonly label: string }[];
  readonly selected: string;
}

const choiceOf = (
  type: "minions" | "stacks" | "forms" | "labels",
  { title, detail, options, selected }: RowInfo,
): TableViewChoice => ({
  title,
  detail,
  cells: options.map(({ value, label }) => ({
    stop: `option:${type}-${value}`,
    label,
    selected: value === selected,
    action: { type, value },
  })),
});

export function minionChoice(): TableViewChoice | null {
  const { settings } = appSession();
  return minionLayoutOffered(settings.tableLayout) ? choiceOf("minions", minionLayoutRowInfoOf(settings)) : null;
}

export function stackChoice(): TableViewChoice | null {
  const { settings } = appSession();
  return minionLayoutOffered(settings.tableLayout) ? choiceOf("stacks", stackFrontRowInfoOf(settings)) : null;
}

export function formChoice(): TableViewChoice | null {
  const { settings } = appSession();
  return formPickerOffered(settings.tableLayout) ? choiceOf("forms", formPickerRowInfoOf(settings)) : null;
}

export function labelChoice(): TableViewChoice | null {
  const { settings } = appSession();
  return villainLabelsOffered(settings.tableLayout) ? choiceOf("labels", villainLabelsRowInfoOf(settings)) : null;
}

/** A value that is none of the setting's own changes nothing. */
export const pickMinionLayout = (value: string): void => {
  appSession().settings = nextSettingsAfterMinionLayout(appSession().settings, value as MinionLayout);
};

export const pickStackFront = (value: string): void => {
  appSession().settings = nextSettingsAfterStackFront(appSession().settings, value as StackFront);
};

export const pickFormPicker = (value: string): void => {
  appSession().settings = nextSettingsAfterFormPicker(appSession().settings, value as FormPicker);
};

export const pickVillainLabels = (value: string): void => {
  appSession().settings = nextSettingsAfterVillainLabels(appSession().settings, value as VillainLabels);
};
