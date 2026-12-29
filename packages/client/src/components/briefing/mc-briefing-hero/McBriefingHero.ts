import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import { McBriefingHeroStyles } from "./mc-briefing-hero.styles.js";
import type { HeroModel } from "./mc-briefing-hero.types.js";

/**
 * # Briefing hero
 * The issue's own picture filling its box (the art column of a wide Briefing, the banner of a phone's), with "Issue #2"
 * and the title over an ink fade at its foot. Its owner sizes it. A box with no picture at all gets the `plain`
 * attribute, and is only as tall as its words.
 *
 * @element mc-briefing-hero
 * @prop model - `HeroModel`.
 */
export class McBriefingHero extends LitElement {
  static override styles = [ThemeStyles, McBriefingHeroStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
  };

  declare model: HeroModel | null;

  constructor() {
    super();
    this.model = null;
  }

  override willUpdate(): void {
    this.toggleAttribute("plain", !!this.model && !this.model.picture);
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`${m.picture ? html`<mc-picture-tile .picture=${m.picture} ground="ink" .frame=${0}></mc-picture-tile>` : nothing}
      <div class="words">
        <span class="kicker">${m.kicker}</span>
        ${m.title ? html`<h2 class="display">${m.title}</h2>` : nothing}
      </div>`;
  }
}
