import { ThemeStyles } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { roomModeEvent, type RoomModeEventDetail } from "../shared/room-mode-events.types.js";
import { ROOM_MODE_FEATURE } from "../shared/room-mode-events.feature.js";
import { McRoomModeTileStyles } from "./mc-room-mode-tile.styles.js";
import type { RoomModeTileModel } from "./mc-room-mode-tile.types.js";

/**
 * # Game mode box
 * One box of the room host's game mode picker: the mode's villain art (two split by "VS"), an ink halftone fading into
 * its title band with the tagline, and, when picked, a red frame and a check flag. The box is an `mc-press-card` (the
 * focus stop `mode:<id>`): a tap says `{ type: "pick", mode }`, and a mouse resting on it (never a finger) says
 * `{ type: "over", mode }` so the info shows its mode first.
 *
 * Needs `@mc/ui` defined (`mc-press-card`).
 *
 * @element mc-room-mode-tile
 * @prop model - `RoomModeTileModel`.
 * @fires mc-room-mode - `pick` or `over`.
 */
export class McRoomModeTile extends LitElement {
  static override styles = [ThemeStyles, McRoomModeTileStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: RoomModeTileModel | null;

  constructor() {
    super();
    this.model = null;
    new FeatureRelay<RoomModeEventDetail>(this, ROOM_MODE_FEATURE);
  }

  #over(over: boolean): (event: PointerEvent) => void {
    return (event) => {
      if (event.pointerType !== "mouse" || !this.model) return;
      this.dispatchEvent(roomModeEvent({ type: "over", mode: over ? this.model.mode : null }));
    };
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<mc-press-card
      .stop=${`mode:${m.mode}`}
      ?selected=${m.picked}
      .action=${{ type: "pick", mode: m.mode } satisfies RoomModeEventDetail}
      @pointerenter=${this.#over(true)}
      @pointerleave=${this.#over(false)}
    >
      <div class="tile">
        <div class="art">
          ${m.art.map((src) => (src ? html`<img src=${src} alt="" draggable="false" />` : html`<span class="slot"></span>`))}
          ${m.art.length > 1 ? html`<span class="vs">VS</span>` : nothing}
        </div>
        <div class="band">
          <span class="name">${m.title}</span>
          <span class="tagline">${m.tagline}</span>
        </div>
        ${m.picked ? html`<span class="flag">${m.flag}</span>` : nothing}
      </div>
    </mc-press-card>`;
  }
}
