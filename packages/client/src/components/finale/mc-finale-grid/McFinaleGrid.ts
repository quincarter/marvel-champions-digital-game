import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles } from "@mc/ui";
import "../../briefing/mc-briefing-speech-bubble/mc-briefing-speech-bubble.js";
import type { FinaleGridModel, FinalePanelModel } from "../finale.types.js";
import { McFinaleGridStyles } from "./mc-finale-grid.styles.js";

/**
 * # Finale comic grid
 * The finale's comic grid, ruled in ink on the yellow page: a tall villain panel on the left (their line in a bubble at the top and the
 * lettered sound effect, big, tilted and outlined, across its foot) and one hero panel per seat stacked on the right, each with its own
 * line. However many seats the run had, the hero column simply stacks them.
 *
 * @element mc-finale-grid
 * @prop model - `FinaleGridModel`.
 */
export class McFinaleGrid extends LitElement {
  static override styles = [ThemeStyles, McFinaleGridStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
  };

  declare model: FinaleGridModel | null;

  constructor() {
    super();
    this.model = null;
  }

  #panel(panel: FinalePanelModel, bubbleAtTop: boolean) {
    return html`${
      panel.picture
        ? html`<mc-picture-tile
            .picture=${{ ...panel.picture, cover: { x: 0.5, y: panel.focusY, centered: true } }}
            .frame=${0}
            ground="ink"
          ></mc-picture-tile>`
        : nothing
    }
    ${
      panel.line
        ? html`<mc-briefing-speech-bubble
            class=${bubbleAtTop ? "bubble top" : "bubble low"}
            text=${panel.line}
            speaker=${panel.speaker}
          ></mc-briefing-speech-bubble>`
        : nothing
    }`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<div class="villain panel">
        ${this.#panel(m.villain, true)}
        ${m.villain.sfx ? html`<span class="sfx">${m.villain.sfx.toLocaleUpperCase()}</span>` : nothing}
      </div>
      <div class="heroes">
        ${repeat(
          m.heroes,
          (hero) => hero.key,
          (hero) => html`<div class="hero panel">${this.#panel(hero, false)}</div>`,
        )}
      </div>`;
  }
}
