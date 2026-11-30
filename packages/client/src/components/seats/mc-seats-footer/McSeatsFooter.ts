import { html, nothing, type PropertyDeclarations } from "lit";
import { hintGlyphOf } from "../../../dom/hint-glyph.js";
import { SeatsElement } from "../SeatsElement.js";
import type { SeatsFooterModel } from "../seats.types.js";
import { McSeatsFooterStyles } from "./mc-seats-footer.styles.js";

/**
 * # Seats footer
 * The two ways on: a quiet Deck check for the active seat's deck and the red Play N heroes. Wide, they are stacked at the
 * foot of the ink detail panel; narrow, one row in the sticky ink bar at the screen's foot. With no hero Deck check is
 * disabled and neither is a stop. Play carries `playBlocked` as its tooltip while it is off (no hero, a locked hero) and
 * still raises its press, for the scene to say why: it is not a dead control.
 *
 * @element mc-seats-footer
 * @prop model - The two buttons (`SeatsFooterModel`).
 * @attr wide - Stacked, for the ink panel (default: one row).
 * @fires mc-seats - `{ type: "action", action: "play" | "deck-check" }`.
 */
export class McSeatsFooter extends SeatsElement {
  static override styles = [McSeatsFooterStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    wide: { type: Boolean, reflect: true },
  };

  declare model: SeatsFooterModel | null;
  declare wide: boolean;

  constructor() {
    super();
    this.model = null;
    this.wide = false;
  }

  override render() {
    const foot = this.model;
    if (!foot) return nothing;
    const noHeroes = foot.deckCheckBlocked !== null;
    const glyph = foot.playGlyph;
    // The same buttons as Scenario select's foot (`mc-hint-button`, `primary` call to action), so the two screens' calls
    // to action cannot drift apart.
    return html`<div class="foot">
      <mc-hint-button
        class="deck-check"
        data-stop=${noHeroes ? "" : "deck-check"}
        kind="onInk"
        display
        ?disabled=${noHeroes}
        .reason=${foot.deckCheckBlocked ?? ""}
        .label=${foot.deckCheckLabel}
        @mc-press=${(event: Event) => {
          event.stopPropagation();
          this.emit({ type: "action", action: "deck-check" });
        }}
      ></mc-hint-button>
      <mc-hint-button
        class="play"
        data-stop=${noHeroes ? "" : "play"}
        kind="primary"
        display
        pressable
        ?disabled=${foot.playBlocked !== null}
        .reason=${foot.playBlocked ?? ""}
        .label=${foot.playLabel}
        .glyph=${hintGlyphOf(glyph)}
        @mc-press=${(event: Event) => {
          event.stopPropagation();
          this.emit({ type: "action", action: "play" });
        }}
      ></mc-hint-button>
    </div>`;
  }
}
