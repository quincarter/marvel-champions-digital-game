import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import "../../table-view/mc-layout-options/mc-layout-options.js";
import "../../table-view/mc-layout-picker/mc-layout-picker.js";
import type { SettingsEventDetail, SettingsRowInput } from "../settings.types.js";
import { McSettingsLayoutsStyles } from "./mc-settings-layouts.styles.js";

/**
 * # Settings layouts
 * The Table view row: its title, a line about it (or why the layout picked is not here, announced as it changes) and
 * the table layouts as tiles (`mc-layout-picker`, stops `row:<id>:<layoutId>`), and under them the options of the
 * layout in use (`mc-layout-options`, stops `row:<id>:option:<key>`).
 *
 * @element mc-settings-layouts
 * @prop input - The `layouts` row of `SettingsRowInput`.
 * @fires mc-pressed - From the tile pressed, with `{ type: "press", key: "<id>:<layoutId>" }` as its action:
 *   `mc-settings-sections` raises it as `mc-settings`.
 */
export class McSettingsLayouts extends LitElement {
  static override styles = McSettingsLayoutsStyles;

  static override properties: PropertyDeclarations = {
    input: { attribute: false },
  };

  declare input: Extract<SettingsRowInput, { kind: "layouts" }> | null;

  constructor() {
    super();
    this.input = null;
  }

  override render() {
    const row = this.input;
    if (!row) return nothing;
    return html`<span class="title">${row.title}</span>
      <span class="detail" role="status">${row.detail}</span>
      <mc-layout-picker
        stop-prefix=${`row:${row.id}:`}
        .label=${row.title}
        .choices=${row.choices}
        .actionOf=${(layoutId: string): SettingsEventDetail => ({ type: "press", key: `${row.id}:${layoutId}` })}
      ></mc-layout-picker>
      <mc-layout-options
        stop-prefix=${`row:${row.id}:option:`}
        layout-id=${row.choices.find((choice) => choice.selected)?.id ?? ""}
        language=${row.language}
      ></mc-layout-options>`;
  }
}
