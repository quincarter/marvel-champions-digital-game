import { html, LitElement, nothing, svg, type PropertyDeclarations } from "lit";
import { keyed } from "lit/directives/keyed.js";
import { ThemeStyles } from "@mc/ui";
import "../../briefing/mc-briefing-speech-bubble/mc-briefing-speech-bubble.js";
import "../../campaign/mc-page-crop/mc-page-crop.js";
import { BriefingTextStyles } from "../../briefing/shared/briefing.styles.js";
import { EntranceStyles } from "../../campaign/shared/entrance.styles.js";
import { McMarketKeeperStyles } from "./mc-market-keeper.styles.js";
import type { MarketKeeperModel } from "./mc-market-keeper.types.js";

/** Stands in when the stall has no picture: a hooded trader in round goggles. */
const FACE = svg`<svg viewBox="0 0 48 48" aria-hidden="true">
  <path class="hood" d="M24 3C12 3 7 15 8 27L5 48H43L40 27C41 15 36 3 24 3Z" />
  <path class="shade" d="M24 10C16 10 13 18 13 26C13 34 18 39 24 39C30 39 35 34 35 26C35 18 32 10 24 10Z" />
  <path class="scarf" d="M12 33C17 38 31 38 36 33L38 44C30 48 18 48 10 44Z" />
  <circle class="lens" cx="19" cy="23" r="4.5" />
  <circle class="lens" cx="30" cy="23" r="4.5" />
</svg>`;

/**
 * # Market stall keeper
 * Who runs the stall (#1682): their face, cut from the stall's picture (a drawn portrait without it), and the story's speech
 * bubble. Where that picture stands right under the keeper (`at-picture`), the bubble alone points down at the man in it.
 * The line is announced politely when it changes. A change marked `pop` pops the bubble again; nothing here takes a press.
 *
 * @element mc-market-keeper
 * @prop model - `MarketKeeperModel`.
 * @attr compact - One small row for a phone: a smaller portrait and bubble, the speaker's name left to the portrait.
 * @attr at-picture - No portrait: the bubble's tail points down, into the picture below.
 * @attr pop - Set from the model: this line pops.
 */
export class McMarketKeeper extends LitElement {
  static override styles = [ThemeStyles, BriefingTextStyles, EntranceStyles, McMarketKeeperStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    compact: { type: Boolean, reflect: true },
    atPicture: { type: Boolean, reflect: true, attribute: "at-picture" },
    pop: { type: Boolean, reflect: true },
  };

  declare model: MarketKeeperModel | null;
  declare compact: boolean;
  declare atPicture: boolean;
  declare pop: boolean;

  constructor() {
    super();
    this.model = null;
    this.compact = false;
    this.atPicture = false;
    this.pop = false;
  }

  protected override willUpdate(): void {
    this.pop = this.model?.pop ?? false;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    const face = m.face ? html`<mc-page-crop .src=${m.face.src} .crop=${m.face.crop}></mc-page-crop>` : FACE;
    // The portrait names the speaker only where the bubble does not.
    const portrait = this.compact
      ? html`<div class="face" role="img" aria-label=${m.name}>${face}</div>`
      : html`<div class="face" aria-hidden="true">${face}</div>`;
    const sizer = this.compact && m.greeting && m.greeting !== m.text ? m.greeting : null;
    return html`${this.atPicture ? nothing : portrait}
      <div class="says" aria-live="polite">
        ${sizer ? html`<mc-briefing-speech-bubble class="sizer" .text=${sizer}></mc-briefing-speech-bubble>` : nothing}
        ${keyed(
          m.seq,
          html`<mc-briefing-speech-bubble
            .text=${m.text}
            .speaker=${this.compact ? "" : m.name}
            tail=${this.atPicture ? "down" : "left"}
          ></mc-briefing-speech-bubble>`,
        )}
      </div>`;
  }
}
