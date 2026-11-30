import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles } from "@mc/ui";
import "../mc-balanced-option/mc-balanced-option.js";
import type { BalancedEvent, BalancedPaneModel } from "../balanced.types.js";
import { McBalancedPaneStyles } from "./mc-balanced-pane.styles.js";

/**
 * # Balanced pane
 * The text of the coloured side pane, in pale type: the heading of the option picked, its intro, "what changes" (or "the three that
 * bite") as groups of square-bulleted lines, a footnote and, for Rebalance, the optional extra-challenge toggles as option rows. The pane's
 * ground (the chosen colour, the box art over it, the veil) is the page's.
 *
 * @element mc-balanced-pane
 * @prop model - `BalancedPaneModel`.
 */
export class McBalancedPane extends LitElement {
  static override styles = [ThemeStyles, McBalancedPaneStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
  };

  declare model: BalancedPaneModel | null;

  constructor() {
    super();
    this.model = null;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<h2>${m.heading.toLocaleUpperCase()}</h2>
      <p class="intro">${m.intro}</p>
      <mc-section-header label=${m.groupsHeading} size="17"></mc-section-header>
      ${repeat(
        m.groups,
        (group) => group.heading,
        (group) =>
          html`<section>
            <h3>${group.heading.toLocaleUpperCase()}</h3>
            <ul>
              ${group.lines.map((line) => html`<li>${line}</li>`)}
            </ul>
          </section>`,
      )}
      <p class="foot">${m.footnote}</p>
      ${
        m.toggles
          ? html`<mc-section-header label=${m.toggles.heading} size="17"></mc-section-header>
              <p class="note">${m.toggles.note}</p>
              <div class="toggles">
                ${repeat(
                  m.toggles.rows,
                  (row) => row.stop,
                  (row) =>
                    html`<mc-balanced-option
                      .model=${row}
                      .event=${{ type: "toggle", id: row.stop.replace(/^toggle-/, "") } satisfies BalancedEvent}
                    ></mc-balanced-option>`,
                )}
              </div>`
          : nothing
      }`;
  }
}
