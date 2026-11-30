import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles } from "@mc/ui";
import type { FrozenBreakdownModel } from "../frozen-deck.types.js";
import { McFrozenBreakdownStyles } from "./mc-frozen-breakdown.styles.js";

/**
 * # Frozen deck breakdown
 * The box that says what the frozen deck is made of: a parchment header with the card count ("40 CARDS · 38 + 2 CAMPAIGN") and one
 * row for each part (the hero set, the aspect, the basic cards, the campaign cards) with its count, its label, what it means and a
 * LOCKED or OPEN badge. The badge's word is the meaning; its fill is only the look.
 *
 * @element mc-frozen-breakdown
 * @prop model - `FrozenBreakdownModel`.
 */
export class McFrozenBreakdown extends LitElement {
  static override styles = [ThemeStyles, McFrozenBreakdownStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
  };

  declare model: FrozenBreakdownModel | null;

  constructor() {
    super();
    this.model = null;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<p class="head">${m.header}</p>
      <ul>
        ${repeat(
          m.rows,
          (row) => row.key,
          (row) =>
            html`<li>
              <span class="count">${row.count}</span>
              <span class="text">
                <span class="label">${row.label}</span>
                <span class="sub">${row.sublabel}</span>
              </span>
              <span class="badge" ?data-locked=${row.locked}>${row.badge}</span>
            </li>`,
        )}
      </ul>`;
  }
}
