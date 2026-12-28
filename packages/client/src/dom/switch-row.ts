/**
 * The one presenter of a switch row (`mc-switch-row`): Settings, Unlocks, the settings search results and the room lobby
 * all map their own row model to `SwitchRowView` and draw it through `switchRow`, so the title / detail / state / on mapping,
 * the focus stop, the paper look and the accessibility meaning of each variant live in one place.
 *
 * Three explicit modes, each with one meaning for the control (`role=switch`, `aria-checked`, and `aria-disabled` or
 * `aria-readonly` from `McPress.semantics()`):
 * - `editable`: a stop and an action; a tap or Enter raises the action.
 * - `readonly`: a state to read, not to press (a guest's view of a host's setting): full strength, no action, `aria-readonly`.
 * - `unavailable`: dimmed in place with no action; its detail says why (`aria-disabled`).
 * Any mode keeps the `stop` it is given (a read-only or dimmed row can still be focused and read); only an editable one acts.
 * The row knows no screen: `action` is what its owner wants back, read through the owner's relay.
 */
import { html, nothing, type TemplateResult } from "lit";

export type SwitchRowMode = "editable" | "readonly" | "unavailable";

export interface SwitchRowView {
  /** The focus stop's key (empty: a row in view only). */
  readonly stop: string;
  readonly title: string;
  readonly detail: string;
  /** The switch's word ("ON", "OFF", "Open"). */
  readonly state: string;
  readonly on: boolean;
  /** Default `editable`. */
  readonly mode?: SwitchRowMode;
  /** What the owner gets back on a press; an editable row with none is drawn read-only. */
  readonly action: unknown;
  /** Ink words and an ink frame, for a paper ground (the lobby). */
  readonly paper?: boolean;
  /** A row of a paper page (Settings): larger words, a hairline under it. */
  readonly page?: boolean;
  /** A marker for scrolling the row into view (`data-row`). */
  readonly rowId?: string;
}

/** The mode a row is really drawn in: an editable row that has nothing to press is read-only. */
export function effectiveSwitchMode(row: SwitchRowView): SwitchRowMode {
  const mode = row.mode ?? "editable";
  if (mode !== "editable") return mode;
  return row.action !== null && row.action !== undefined ? "editable" : "readonly";
}

/** An `mc-switch-row` for `row`. */
export function switchRow(row: SwitchRowView): TemplateResult {
  const mode = effectiveSwitchMode(row);
  const editable = mode === "editable";
  return html`<mc-switch-row
    data-row=${row.rowId ?? nothing}
    .stop=${row.stop}
    .titleText=${row.title}
    .detail=${row.detail}
    .state=${row.state}
    ?on=${row.on}
    ?unavailable=${mode === "unavailable"}
    ?readonly=${mode === "readonly"}
    ?onpaper=${row.paper === true}
    ?page=${row.page === true}
    .action=${editable ? row.action : null}
  ></mc-switch-row>`;
}
