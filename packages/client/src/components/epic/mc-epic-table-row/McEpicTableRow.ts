import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import type { EpicTableModel } from "../epic.types.js";
import { McEpicTableRowStyles } from "./mc-epic-table-row.styles.js";

/**
 * # Epic table row
 * One table of the pod in words (its name, status and round, then its pod, difficulty and watchers) with the buttons that
 * apply to it: Watch for a watcher not already following it, and the organizer's Drop table for a table whose host is away.
 * The buttons are press controls (`mc-chip`): their typed `mc-epic` action goes up as `mc-pressed` for the sheet's relay.
 *
 * Needs `@mc/ui` defined (`mc-chip`). Focus stops: each button's `row:watch:<table>` / `row:drop:<table>` key.
 *
 * @element mc-epic-table-row
 * @prop model - The table (`EpicTableModel`).
 */
export class McEpicTableRow extends LitElement {
  static override styles = [ThemeStyles, McEpicTableRowStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: EpicTableModel | null;

  constructor() {
    super();
    this.model = null;
  }

  override render() {
    const row = this.model;
    if (!row) return nothing;
    return html`<div class="status">${row.status}</div>
      <div class="info">${row.info}</div>
      ${row.buttons.map(
        (button) =>
          html`<mc-chip
            data-stop=${button.stop}
            .label=${button.label}
            ?disabled=${button.disabled === true}
            .action=${button.action}
          ></mc-chip>`,
      )}`;
  }
}
