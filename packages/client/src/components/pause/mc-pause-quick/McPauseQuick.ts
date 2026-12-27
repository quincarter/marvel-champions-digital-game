import { html, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { searchLinkRow } from "../../search-results/search-link-row.js";
import type { PauseQuickInput } from "../pause.types.js";
import { PauseElement } from "../shared/PauseElement.js";
import { McPauseQuickStyles } from "./mc-pause-quick.styles.js";

/**
 * # Pause quick reference
 * The phone's Reference group: one toggle and the compact cells beside it (dark mode, the language, Music, Report,
 * Controls, a watch link), wrapping to as many lines as they need, and under them, while open, the Reference rows in
 * as many columns as fit.
 *
 * Focus stops: `quick-toggle`, then each row's own.
 *
 * @element mc-pause-quick
 * @prop input - The toggle and the rows (`PauseQuickInput`).
 * @fires mc-pause - `{ type: "quick-toggle" }`, or a row's own event.
 */
export class McPauseQuick extends PauseElement {
  static override styles = McPauseQuickStyles;

  static override properties: PropertyDeclarations = {
    input: { attribute: false },
  };

  declare input: PauseQuickInput | null;

  constructor() {
    super();
    this.input = null;
  }

  override render() {
    const input = this.input;
    if (!input) return nothing;
    const compact = input.rows.filter((row) => row.variant === "compact");
    const full = input.rows.filter((row) => row.variant !== "compact");
    // The toggle, Music, Report, Controls and a watch link share one line; more cells than that take as many as they
    // need.
    return html`<div class=${compact.length > 4 ? "line wraps" : "line"}>
        <mc-button
          class="toggle"
          kind="onInk"
          plain
          data-stop="quick-toggle"
          .label=${`${input.toggle.label} ${input.toggle.open ? "▾" : "▸"}`}
          ?selected=${false}
          @mc-press=${() => this.emit({ type: "quick-toggle" })}
        ></mc-button>
        ${repeat(
          compact,
          (row) => row.stop,
          (row) => searchLinkRow(row),
        )}
      </div>
      ${
        full.length > 0
          ? html`<div class="rows">
              ${repeat(
                full,
                (row) => row.stop,
                (row) => searchLinkRow(row),
              )}
            </div>`
          : nothing
      }`;
  }
}
