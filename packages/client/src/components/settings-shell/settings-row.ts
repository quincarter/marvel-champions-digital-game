/**
 * The one presenter of a settings-style switch row: Settings' sections, the Unlocks list and switches, and the search results
 * all map their own row model to this one shape and draw it through `settingsSwitchRow`, so the title / detail / state / on
 * / unavailable mapping, the stop and the unavailable rule (dimmed in place, no action, its detail says why) live in one place.
 * The row knows no screen: `action` is what its owner wants back (read through the owner's relay).
 */
import { html, nothing, type TemplateResult } from "lit";

export interface SettingsSwitchRowView {
  /** The focus stop's key; empty draws a row that is in view only. */
  readonly stop: string;
  readonly title: string;
  readonly detail: string;
  /** The switch's word ("ON", "OFF", "Open"). */
  readonly state: string;
  readonly on: boolean;
  /** Dimmed in place and not pressable. */
  readonly unavailable?: boolean;
  /** What the owner gets back on a press; null makes the row view-only. */
  readonly action: unknown;
  /** A marker for scrolling the row into view (`data-row`). */
  readonly rowId?: string;
}

/** An `mc-switch-row` for `row`. A row with no `action` is view-only: no stop, nothing to press. */
export function settingsSwitchRow(row: SettingsSwitchRowView): TemplateResult {
  const pressable = row.action !== null && row.action !== undefined && row.stop !== "";
  return html`<mc-switch-row
    data-row=${row.rowId ?? nothing}
    .stop=${pressable ? row.stop : ""}
    .titleText=${row.title}
    .detail=${row.detail}
    .state=${row.state}
    ?on=${row.on}
    ?unavailable=${row.unavailable ?? false}
    .action=${pressable ? row.action : null}
  ></mc-switch-row>`;
}
