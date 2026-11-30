import { html, nothing, type PropertyDeclarations } from "lit";
import { AftermathElement } from "../shared/AftermathElement.js";
import { AftermathTextStyles } from "../shared/aftermath.styles.js";
import type { AftermathBarModel } from "../aftermath.types.js";
import { McAftermathBarStyles } from "./mc-aftermath-bar.styles.js";

/**
 * # Aftermath bar
 * The ink action bar: a note on the left (wide only) and the one forward button on the right: "Each hero takes one" / "Confirm picks"
 * / "Confirm" while a question is open, "On to issue #3" or "To the finale" once everything is logged. A button that cannot be
 * pressed yet is dimmed and says why (its tooltip), and takes no press.
 *
 * @element mc-aftermath-bar
 * @prop model - `AftermathBarModel`.
 * @attr phone - Full-width button, no note.
 * @fires mc-aftermath - `{ type: "commit" | "next" }`.
 */
export class McAftermathBar extends AftermathElement {
  static override styles = [AftermathTextStyles, McAftermathBarStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    phone: { type: Boolean, reflect: true },
  };

  declare model: AftermathBarModel | null;
  declare phone: boolean;

  constructor() {
    super();
    this.model = null;
    this.phone = false;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`${m.note ? html`<p class="body note">${m.note}</p>` : nothing}
      <mc-hint-button
        class="cta"
        kind="primary"
        display
        .stop=${m.stop}
        data-stop=${m.stop}
        .label=${m.label.toLocaleUpperCase()}
        ?disabled=${!m.enabled}
        .reason=${m.reason ?? ""}
        .glyph=${m.enabled ? m.glyph : null}
        @mc-press=${(event: Event) => {
          event.stopPropagation();
          if (m.enabled) this.emit({ type: m.action });
        }}
      ></mc-hint-button>`;
  }
}
