import { html, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles } from "@mc/ui";
import { ModStoreElement } from "../shared/ModStoreElement.js";
import { McModUpdateBarStyles } from "./mc-mod-update-bar.styles.js";
import type { McModUpdateBarProps } from "./mc-mod-update-bar.types.js";
import type { ModStoreSize } from "../shared/mod-store-size.types.js";
import type { BulkAction, UpdateAllAction, UpdateAllBar } from "../../../view/mod-store-update-all.js";

/**
 * # Update all bar
 * The bar over the grid (issue #957) when an installed pack has an update, a pack shown can be installed (issue #1274) or a
 * run has news: its words (and the run's progress bar) on the left; "Update all" or "Stop" on the right, "Show them" for
 * failed packs the tab or search hid, and the install side's buttons (Install all, Select; in Select mode Install
 * selected, Select all or none, Cancel). A phone puts the buttons in rows under the words.
 *
 * @element mc-mod-update-bar
 * @fires mc-mod-store - `{ type: "update-all", action }` with `update-all`, `stop` or `show-failed`; `{ type: "bulk", action }`
 *   for the install side's buttons.
 */
export class McModUpdateBar extends ModStoreElement implements McModUpdateBarProps {
  static override styles = [ThemeStyles, McModUpdateBarStyles];

  static override properties: PropertyDeclarations = {
    size: { type: String, reflect: true },
    bar: { attribute: false },
  };

  declare size: ModStoreSize;
  declare bar: UpdateAllBar | null;

  constructor() {
    super();
    this.size = "wide";
    this.bar = null;
  }

  #button(action: UpdateAllAction) {
    const show = action.id === "show-failed";
    const key = show ? "update-all-show" : "update-all";
    return html`<mc-button
      class=${show ? "show" : "main"}
      kind=${action.id === "update-all" ? "primary" : "secondary"}
      data-stop=${key}
      data-key=${key}
      .label=${action.id === "update-all" ? `↑ ${action.label}` : action.label}
      ?disabled=${!action.enabled}
      @mc-press=${() => {
        if (action.enabled) this.emit({ type: "update-all", action: action.id });
      }}
    ></mc-button>`;
  }

  #bulkButton(action: BulkAction) {
    // Select all and Select none are one stop, so the pad's focus stays on it as the words swap.
    const key = action.id === "select-all" || action.id === "select-none" ? "bulk-select-toggle" : `bulk-${action.id}`;
    const primary = action.id === "install-all" || action.id === "install-selected";
    return html`<mc-button
      class="bulk"
      kind=${primary ? "primary" : "secondary"}
      data-stop=${key}
      data-key=${key}
      .label=${action.id === "install-all" ? `+ ${action.label}` : action.label}
      ?disabled=${!action.enabled}
      @mc-press=${() => {
        if (action.enabled) this.emit({ type: "bulk", action: action.id });
      }}
    ></mc-button>`;
  }

  override render() {
    const bar = this.bar;
    if (!bar) return nothing;
    const actions = [bar.show, bar.action].filter((one): one is UpdateAllAction => one !== null);
    const bulk = bar.bulk ?? [];
    return html`<div class="words">
        <div class=${bar.fraction !== null ? "text running" : "text"}>${bar.text}</div>
        ${
          bar.fraction !== null
            ? html`<mc-progress-bar .fraction=${bar.fraction} .label=${bar.text}></mc-progress-bar>`
            : nothing
        }
      </div>
      <div class="buttons">
        ${repeat(
          actions,
          (action) => action.id,
          (action) => this.#button(action),
        )}
        ${repeat(
          bulk,
          (action) => action.id,
          (action) => this.#bulkButton(action),
        )}
      </div>`;
  }
}
