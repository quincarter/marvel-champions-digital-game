import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import "../mc-dossier-hero/mc-dossier-hero.js";
import "../mc-dossier-hero-side/mc-dossier-hero-side.js";
import "../mc-dossier-seat/mc-dossier-seat.js";
import { DossierTextStyles } from "../shared/dossier.styles.js";
import type { DossierHeroesModel } from "../dossier.types.js";
import { McDossierHeroesStyles } from "./mc-dossier-heroes.styles.js";

/**
 * # Dossier heroes
 * The Heroes tab. Wide: the seat list, the hero's picture with its issue boxes, and the campaign cards and stats side by side,
 * each column scrolling on its own. Stacked (a phone or an upright tablet): the seat switcher stays put and the hero's panel scrolls
 * beneath it, so nothing runs under the action bar.
 *
 * @element mc-dossier-heroes
 * @prop model - `DossierHeroesModel`.
 * @attr stacked - One column.
 */
export class McDossierHeroes extends LitElement {
  static override styles = [DossierTextStyles, McDossierHeroesStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    stacked: { type: Boolean, reflect: true },
  };

  declare model: DossierHeroesModel | null;
  declare stacked: boolean;

  constructor() {
    super();
    this.model = null;
    this.stacked = false;
  }

  /** The scroller the stick and the page keys move: the stacked panel, else the first column. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(this.stacked ? ".panel" : ".side");
  }

  /** The columns that scroll on their own, outermost first: a page key acts on the one the focus is in (`dom/scroll-target.ts`). */
  get scrollers(): HTMLElement[] {
    return [...this.renderRoot.querySelectorAll<HTMLElement>(".panel, .art, .side")].filter(
      (scroller) => getComputedStyle(scroller).display !== "contents",
    );
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<div class="switch">
        ${repeat(
          m.seats,
          (seat) => seat.number,
          (seat) => html`<mc-dossier-seat ?compact=${this.stacked} .model=${seat}></mc-dossier-seat>`,
        )}
      </div>
      ${
        m.hero
          ? html`<div class="panel">
              <div class="art"><mc-dossier-hero .model=${m.hero}></mc-dossier-hero></div>
              <div class="side"><mc-dossier-hero-side .model=${m.hero}></mc-dossier-hero-side></div>
            </div>`
          : nothing
      }`;
  }
}
