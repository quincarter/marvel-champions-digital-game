import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { BaseStyles, BlockStyles, ScrollerStyles } from "../../../shared/styles/index.js";
import "../mc-segments/mc-segments.js";
import "../mc-switch-row/mc-switch-row.js";
import { McSettingsListStyles } from "./mc-settings-list.styles.js";
import type { McSettingsListProps, McSettingsRow } from "./mc-settings-list.types.js";

/**
 * # Settings list
 * A column of settings rows on an ink ground (paper words): group headings, choices (`mc-segments`), switches
 * (`mc-switch-row`) and rows the owner draws itself, named slots (a slider, a button). It raises nothing of its own: a
 * cell or a switch raises `mc-pressed` `{ action }` with the `action` its row gave, which the screen relays. Pause's Table
 * and Guide groups and the Controls tab's settings are this one list.
 *
 * Focus stops: each cell's and switch's own `stop`.
 *
 * @element mc-settings-list
 * @prop rows - The rows, in order (`McSettingsRow`).
 * @slot <name> - The row of kind `slot` with this name.
 * @cssprop --settings-gap - The space between rows (0).
 * @cssprop --settings-choice-margin - The margin round a choice (0).
 * @cssprop --segments-width - The widest a choice strip grows (set on the list; the strips read it).
 */
export class McSettingsList extends LitElement implements McSettingsListProps {
  static override styles = [BaseStyles, BlockStyles, ScrollerStyles, McSettingsListStyles];

  static override properties: PropertyDeclarations = { rows: { attribute: false } };

  declare rows: readonly McSettingsRow[];

  constructor() {
    super();
    this.rows = [];
  }

  #row(row: McSettingsRow) {
    switch (row.kind) {
      case "heading":
        return html`<h3 class="heading">${row.text}</h3>`;
      case "choice":
        return html`<div class="choice">
          ${row.caption ? html`<div class="caption">${row.caption}</div>` : nothing}
          <mc-segments
            .options=${row.options}
            look=${row.look ?? "cell"}
            .heading=${row.heading ?? ""}
            .detail=${row.detail ?? ""}
            ?dimmed=${row.dimmed ?? false}
          ></mc-segments>
        </div>`;
      case "switch":
        return html`<mc-switch-row
          .stop=${row.stop}
          .titleText=${row.title}
          .detail=${row.detail}
          .state=${row.state}
          ?on=${row.on}
          ?unavailable=${row.unavailable}
          .action=${row.action}
        ></mc-switch-row>`;
      case "slot":
        return html`<slot name=${row.name}></slot>`;
    }
  }

  /**
   * The rows to draw: each has its owner's stable `id` (never guessed from a stop, heading or position). A row whose id an
   * earlier row already took is reported and left out, since two rows cannot share one identity.
   */
  #unique(): readonly McSettingsRow[] {
    const seen = new Set<string>();
    return this.rows.filter((row) => {
      if (!seen.has(row.id)) {
        seen.add(row.id);
        return true;
      }
      console.error(`mc-settings-list: duplicate row id "${row.id}" left out`);
      return false;
    });
  }

  override render() {
    return html`${repeat(
      this.#unique(),
      (row) => row.id,
      (row) => this.#row(row),
    )}`;
  }
}
