import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import "../../briefing/mc-briefing-speech-bubble/mc-briefing-speech-bubble.js";
import { DossierTextStyles } from "../shared/dossier.styles.js";
import type { DossierHeroModel } from "../dossier.types.js";
import { McDossierHeroStyles } from "./mc-dossier-hero.styles.js";

/**
 * # Dossier hero
 * The Heroes tab's big picture: the hero's art with the hero's own line in a speech bubble, an ink band with the name and "alter ego
 * · SEAT #1 · LOCKED FOR THE CAMPAIGN", and under it one box per issue (WON, LOST, NEXT or SEALED, as words as well as a frame).
 *
 * @element mc-dossier-hero
 * @prop model - `DossierHeroModel`.
 */
export class McDossierHero extends LitElement {
  static override styles = [DossierTextStyles, McDossierHeroStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
  };

  declare model: DossierHeroModel | null;

  constructor() {
    super();
    this.model = null;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<div class="art">
        <mc-card-art
          hover-only
          card-id=${m.cardId}
          .face=${m.identityPrinting ? { kind: "hero", printing: m.identityPrinting } : undefined}
          .picture=${m.picture}
          ground="ink"
          .frame=${0}
        ></mc-card-art>
        ${m.quote ? html`<mc-briefing-speech-bubble tail="down" text=${m.quote}></mc-briefing-speech-bubble>` : nothing}
        <div class="band">
          <span class="display name">${m.name.toLocaleUpperCase()}</span>
          <span class="label subtitle">${m.subtitle}</span>
        </div>
      </div>
      <div class="boxes mc-enter-rows">
        ${m.boxes.map(
          (box) =>
            html`<div class="issue" data-state=${box.state}>
              <span class="display number">${box.number}</span>
              <span class="label word">${box.label}</span>
            </div>`,
        )}
      </div>`;
  }
}
