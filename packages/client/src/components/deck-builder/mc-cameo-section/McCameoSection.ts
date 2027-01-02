import { html, nothing, type PropertyDeclarations } from "lit";
import { tapped, ThemeStyles } from "@mc/ui";
import { BuilderElement } from "../shared/BuilderElement.js";
import { McCameoSectionStyles } from "./mc-cameo-section.styles.js";
import type { CameoSectionModel } from "./mc-cameo-section.types.js";

/**
 * # Cameo's ally
 * The deck's plan for Cameo (issue #1655), shown while the deck holds it: the ally the player means to bring (picture,
 * name and hero; a mouse over the picture opens the card popover, a press or hold Inspects) or "None chosen yet",
 * a button to choose or change it and one to clear it, and a line saying it is only a plan.
 *
 * Focus stops: `cameo-ally` (the picture), `cameo-choose`, `cameo-clear` (the first and last only with an ally).
 *
 * @element mc-cameo-section
 * @prop model - The section (`CameoSectionModel`).
 * @attr on-dark - On the ink panel: paper words and on-ink buttons.
 * @fires mc-deck-builder - `open` (the ally's card), `cameo-choose`, `cameo-clear`.
 */
export class McCameoSection extends BuilderElement {
  static override styles = [ThemeStyles, McCameoSectionStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    onDark: { type: Boolean, attribute: "on-dark", reflect: true },
  };

  declare model: CameoSectionModel | null;
  declare onDark: boolean;

  constructor() {
    super();
    this.model = null;
    this.onDark = false;
  }

  override render() {
    const model = this.model;
    if (!model) return nothing;
    const ally = model.ally;
    return html`<div class="label">${model.label}</div>
      <div class="row">
        ${
          ally
            ? html`<div
                class="art"
                role="button"
                aria-label=${ally.name}
                data-stop="cameo-ally"
                ${tapped(this.send({ type: "open", cardId: ally.cardId }), undefined, { click: true })}
              >
                <mc-card-art .picture=${ally.picture} card-id=${ally.cardId} .frame=${2}></mc-card-art>
              </div>`
            : nothing
        }
        <div class="words">
          ${
            ally
              ? html`<span class="name">${ally.name}</span
                  ><span class="hero">${ally.hero}</span>
                  ${ally.need ? html`<span class="need">${ally.need}</span>` : nothing}`
              : html`<span class="none">${model.noneText}</span>`
          }
          <div class="buttons">
            <mc-button
              class="choose"
              kind=${this.onDark ? "onInk" : "secondary"}
              data-stop="cameo-choose"
              .label=${model.chooseLabel}
              @mc-press=${this.send({ type: "cameo-choose" })}
            ></mc-button>
            ${
              ally
                ? html`<mc-button
                    class="clear"
                    kind=${this.onDark ? "onInk" : "secondary"}
                    data-stop="cameo-clear"
                    .label=${model.clearLabel}
                    @mc-press=${this.send({ type: "cameo-clear" })}
                  ></mc-button>`
                : nothing
            }
          </div>
        </div>
      </div>
      <p class="note">${model.note}</p>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-cameo-section": McCameoSection;
  }
}
