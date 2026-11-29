import { html, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { BriefingElement } from "../shared/BriefingElement.js";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles } from "@mc/ui";
import { McBriefingSeatPickerStyles } from "./mc-briefing-seat-picker.styles.js";
import type { SeatPickerModel } from "./mc-briefing-seat-picker.types.js";

/**
 * # Briefing seat picker
 * "Edit which deck?": one button per seat, over a scrim that takes every press so nothing behind it moves. Opened by EDIT DECKS
 * when several seats could be meant and none is the problem. A tap on the scrim, or Cancel, closes it. Its buttons are the whole
 * focus route while it is up (the scene replaces the stops with them).
 *
 * @element mc-briefing-seat-picker
 * @prop model - `SeatPickerModel`.
 * @fires mc-briefing - `{ type: "edit-decks", seat }` or `{ type: "close-seat-picker" }`.
 */
export class McBriefingSeatPicker extends BriefingElement {
  static override styles = [ThemeStyles, McBriefingSeatPickerStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
  };

  declare model: SeatPickerModel | null;

  constructor() {
    super();
    this.model = null;
  }

  /** A modal dialog named by its title: the page behind it is inert while it is open (`mc-briefing-page`), and focus enters it. */
  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    const m = this.model;
    this.setAttribute("role", "dialog");
    this.setAttribute("aria-modal", "true");
    if (m) this.setAttribute("aria-label", m.title);
    if (changed.has("model") && changed.get("model") == null && m) {
      this.renderRoot.querySelector<HTMLElement>("mc-button")?.focus();
    }
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<mc-hit-area class="scrim" .action=${{ type: "close-seat-picker" }}></mc-hit-area>
      <div class="panel">
        <h2 class="title">${m.title.toLocaleUpperCase()}</h2>
        ${repeat(
          m.seats,
          (seat) => seat.seat,
          (seat) =>
            html`<mc-button
              kind="primary"
              data-stop=${`pick-seat-${seat.seat}`}
              .label=${seat.label}
              @mc-press=${(event: Event) => {
                event.stopPropagation();
                this.emit({ type: "edit-decks", seat: seat.seat });
              }}
            ></mc-button>`,
        )}
        <mc-button
          kind="secondary"
          data-stop="pick-cancel"
          .label=${m.cancel}
          @mc-press=${(event: Event) => {
            event.stopPropagation();
            this.emit({ type: "close-seat-picker" });
          }}
        ></mc-button>
      </div>`;
  }
}
