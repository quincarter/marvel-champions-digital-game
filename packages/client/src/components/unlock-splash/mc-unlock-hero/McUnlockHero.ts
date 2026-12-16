import { html, LitElement, nothing, svg, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import type { UnlockHeroModel } from "../unlock-splash.types.js";
import { McUnlockHeroStyles } from "./mc-unlock-hero.styles.js";

/**
 * # Unlock hero
 * One hero of the cast the win opened: the hero's picture in an ink frame with the name under it. An open hero shows in full colour
 * (and opens the card hover popover under a mouse); a locked one is a dark silhouette with a padlock, and the hint that opens it
 * ("Beat Rhino") under the name. The reveal (fading and sliding in) belongs to the `mc-unlock-shelf` that holds it.
 *
 * @element mc-unlock-hero
 * @prop hero - `UnlockHeroModel`.
 * @attr locked - Reflected from the model: the silhouette.
 * @fires mc-card-hover - From the picture of an open hero (the mouse moved onto it).
 */
export class McUnlockHero extends LitElement {
  static override styles = [ThemeStyles, McUnlockHeroStyles];

  static override properties: PropertyDeclarations = {
    hero: { attribute: false },
    locked: { type: Boolean, reflect: true },
  };

  declare hero: UnlockHeroModel | null;
  declare locked: boolean;

  constructor() {
    super();
    this.hero = null;
    this.locked = false;
  }

  protected override willUpdate(): void {
    this.locked = this.hero ? !this.hero.open : false;
  }

  override render() {
    const hero = this.hero;
    if (!hero) return nothing;
    return html`<div class="face">
        <mc-picture-tile
          .picture=${hero.picture}
          .frame=${0}
          ground="ink"
          card-id=${hero.open ? hero.cardId : ""}
        ></mc-picture-tile>
        ${
          hero.open
            ? nothing
            : html`<span class="lock" aria-hidden="true">
                ${svg`<svg viewBox="0 0 24 24" width="100%" height="100%"><path d="M7 10V7a5 5 0 0 1 10 0v3" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><rect x="4.5" y="10" width="15" height="11" rx="1.5" fill="currentColor"/></svg>`}
              </span>`
        }
      </div>
      <p class="name">${hero.name}</p>
      ${hero.hint ? html`<p class="hint">${hero.hint}</p>` : nothing}`;
  }
}
