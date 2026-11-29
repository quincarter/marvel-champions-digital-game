import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import "../mc-dossier-hero/mc-dossier-hero.js";
import "../mc-dossier-hero-side/mc-dossier-hero-side.js";
import "../mc-dossier-seat/mc-dossier-seat.js";
import { DossierTextStyles } from "../shared/dossier.styles.js";
import type { DossierHeroesModel } from "../dossier.types.js";
import { McDossierHeroesStyles } from "./mc-dossier-heroes.styles.js";

/** Whether `inner` is `outer` or sits inside it, climbing out of shadow roots (an element inside a child's own tree). */
function composedContains(outer: Node, inner: Node): boolean {
  for (let node: Node | null = inner; node; node = node.parentNode ?? (node as ShadowRoot).host ?? null) {
    if (node === outer) return true;
  }
  return false;
}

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

  /**
   * The scroller that holds `control` (a control inside this element's own or a child's shadow tree), the innermost that can scroll;
   * else the stacked panel or the first column. The Heroes tab's columns scroll on their own, so a page key acts on the column the
   * focus is in.
   */
  scrollerFor(control: Element | null): HTMLElement | null {
    if (control) {
      const own = this.renderRoot.querySelectorAll<HTMLElement>(".art, .side, .switch, .panel");
      for (const scroller of own) {
        if (composedContains(scroller, control) && scroller.scrollHeight > scroller.clientHeight) return scroller;
      }
    }
    return this.scroller;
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
