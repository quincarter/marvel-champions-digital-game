/** Table view's Minions setting: its cells where the chosen layout has a use for it, and the pick saved. */

import type { TableViewPageModel } from "../../components/table-view/table-view.types.js";
import { appSession } from "../../session.js";
import type { MinionLayout } from "../../view/minion-layout.js";
import { minionLayoutRowInfoOf, nextSettingsAfterMinionLayout } from "../../view/settings-rows.js";
import { minionLayoutOffered } from "../../view/table-view-model.js";

export function minionChoice(): TableViewPageModel["minions"] {
  const settings = appSession().settings;
  if (!minionLayoutOffered(settings.tableLayout)) return null;
  const { title, detail, options, selected } = minionLayoutRowInfoOf(settings);
  return {
    title,
    detail,
    cells: options.map(({ value, label }) => ({
      stop: `option:minions-${value}`,
      label,
      selected: value === selected,
      action: { type: "minions", value },
    })),
  };
}

/** A value that is none of the setting's own changes nothing. */
export const pickMinionLayout = (value: string): void => {
  appSession().settings = nextSettingsAfterMinionLayout(appSession().settings, value as MinionLayout);
};
