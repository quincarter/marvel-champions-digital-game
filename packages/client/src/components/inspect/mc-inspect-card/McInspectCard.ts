import { tapped } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ifDefined } from "lit/directives/if-defined.js";
import { sayInspect } from "../shared/inspect-events.types.js";
import type { InspectCardInput } from "../shared/inspect.types.js";
import { McInspectCardStyles } from "./mc-inspect-card.styles.js";

/**
 * # Inspect card
 *
 * The paper card panel of Inspect: a Hero Red cost block (with "2 per player" under a scaled price), the name in
 * Bangers and the type line, a "Balanced" tag where a house rule's text applies, the picture, the live stats, the
 * rules text, the printed text an erratum superseded, the flavor, the resource pips ("Pays 2 energy when you spend it.")
 * and the set line. The picture is the scene's scan, drawn whole in its box (`artArea`) as an image
 * (`mc-picture-tile`), and the box says "no scan" or "facedown" when there is none. The text scrolls natively when it
 * outgrows the panel. The panel carries no controls, so a tap on it dismisses like the scrim does.
 *
 * @element mc-inspect-card
 * @prop card - `InspectCardInput`.
 * @fires mc-inspect-page - `{ type: "dismiss" }`.
 */
export class McInspectCard extends LitElement {
  static override styles = McInspectCardStyles;

  static override properties: PropertyDeclarations = { card: { attribute: false } };

  declare card: InspectCardInput | null;

  constructor() {
    super();
    this.card = null;
  }

  /** The picture's box. */
  get artArea(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".art");
  }

  /** The card's words, which scroll on their own when long. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".text");
  }

  override willUpdate(): void {
    if (this.card) {
      this.style.setProperty("--art-aspect", String(this.card.artAspect));
      this.toggleAttribute("landscape", this.card.artAspect < 1);
      this.style.setProperty("--card-body", this.card.largeText ? "17px" : "14px");
    }
  }

  override render() {
    const card = this.card;
    if (!card) return nothing;
    return html`<article class="card" ${tapped(() => sayInspect(this, { type: "dismiss" }))}>
      <header class="head">
        ${
          card.cost
            ? html`<div class="cost" data-per-player=${card.cost.caption !== null}>
                <span class="value">${card.cost.value}</span>
                ${card.cost.caption ? html`<span class="caption">${card.cost.caption}</span>` : nothing}
              </div>`
            : nothing
        }
        <div class="who">
          <h2 class="name"><span>${card.name}</span></h2>
          <p class="type">${card.typeLine}</p>
          ${card.houseRule ? html`<p class="house-rule">${card.houseRule}</p>` : nothing}
        </div>
      </header>
      <div class="art" role="img" aria-label=${card.name}>
        ${
          card.picture
            ? html`<mc-picture-tile
                fit="contain"
                corners
                ground="parchment"
                .frame=${0}
                .picture=${card.picture}
              ></mc-picture-tile>`
            : nothing
        }
        ${card.artMissing ? html`<span class="missing">${card.artMissing}</span>` : nothing}
      </div>
      ${card.stats ? html`<p class="stats">${card.stats}</p>` : nothing}
      <div class="text scroller">
        <p class="rules">${card.rulesText}</p>
        ${
          card.printed
            ? html`<div class="printed">
                <h4>${card.printed.label}</h4>
                <p>${card.printed.text}</p>
              </div>`
            : nothing
        }
        ${card.flavor ? html`<p class="flavor">${card.flavor}</p>` : nothing}
        ${
          card.pips
            ? html`<div class="pips">
                ${card.pips.icons.map(
                  (icon, index) =>
                    html`<span class="pip" data-resource=${ifDefined(card.pips?.types?.[index])} aria-hidden="true"
                      >${icon}</span
                    >`,
                )}
                <span class="pips-label">${card.pips.label}</span>
              </div>`
            : nothing
        }
      </div>
      <footer class="foot">${card.footer}</footer>
    </article>`;
  }
}
