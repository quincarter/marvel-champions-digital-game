import { ThemeStyles } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { McRoomModeInfoStyles } from "./mc-room-mode-info.styles.js";
import type { RoomModeInfoModel } from "./mc-room-mode-info.types.js";

/**
 * # Game mode info
 * The panel for the game mode in focus (the pick, or the box a mouse or the focus ring is on): a caution-yellow header
 * with the mode's name and tagline, then four labelled facts (who plays, how it plays, what is different, how long). It
 * takes no press.
 *
 * @element mc-room-mode-info
 * @prop model - `RoomModeInfoModel`.
 */
export class McRoomModeInfo extends LitElement {
  static override styles = [ThemeStyles, McRoomModeInfoStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: RoomModeInfoModel | null;

  constructor() {
    super();
    this.model = null;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<header>
        <span class="name">${m.title}</span>
        <span class="tagline">${m.tagline}</span>
      </header>
      <dl>
        ${m.facts.map(
          (fact) =>
            html`<dt>${fact.label}</dt>
              <dd>${fact.text}</dd>`,
        )}
      </dl>`;
  }
}
