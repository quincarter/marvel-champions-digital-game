import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles } from "@mc/ui";
import type { FrozenOpenModel } from "../frozen-deck.types.js";
import { McFrozenOpenStyles } from "./mc-frozen-open.styles.js";

/**
 * # Frozen deck: still yours to change
 * The heading and the boxed list of what can still change under the freeze: each campaign card (its name, its note and the
 * rulebook page that names the freeze), then THE MARKET as one more row of the same shape (open, or why it is not), and a
 * caption under the box. A row marker is a square that is solid while the Market is open; the words say it too.
 *
 * @element mc-frozen-open
 * @prop model - `FrozenOpenModel`.
 */
export class McFrozenOpen extends LitElement {
  static override styles = [ThemeStyles, McFrozenOpenStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
  };

  declare model: FrozenOpenModel | null;

  constructor() {
    super();
    this.model = null;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    const market = m.market;
    return html`<mc-section-header label=${m.heading} size="20"></mc-section-header>
      ${
        m.cards.length > 0 || market
          ? html`<ul>
              ${repeat(
                m.cards,
                (card) => card.key,
                (card) =>
                  html`<li>
                    <span class="mark cost"></span>
                    <span class="text">
                      <span class="name">${card.name}</span>
                      <span class="note">${card.note}</span>
                    </span>
                    <span class="cite">${card.citation}</span>
                  </li>`,
              )}
              ${
                market
                  ? html`<li class="market">
                      <span class="mark ${market.open ? "open" : "closed"}"></span>
                      <span class="text">
                        <span class="name">${market.title}</span>
                        ${market.hint ? html`<span class="note">${market.hint}</span>` : nothing}
                      </span>
                    </li>`
                  : nothing
              }
            </ul>`
          : nothing
      }
      <p class="caption">${m.caption}</p>`;
  }
}
