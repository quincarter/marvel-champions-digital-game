import { html, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { McPress } from "@mc/ui";
import { DossierTextStyles } from "../shared/dossier.styles.js";
import type { DossierEvent, DossierSeatSwitchModel } from "../dossier.types.js";
import { McDossierSeatStyles } from "./mc-dossier-seat.styles.js";

/**
 * # Dossier seat
 * One seat of the Heroes tab: a row with the hero's thumbnail, name and "Seat #2" (a wide screen), or the bare "Seat #2" button
 * (`compact`, a phone or an upright tablet). The chosen seat has a heavier frame, an ink fill when compact, and says it is chosen to
 * assistive technology (a pressed toggle), so the state is never colour alone.
 *
 * @element mc-dossier-seat
 * @prop model - `DossierSeatSwitchModel`.
 * @attr compact - The bare button.
 * @fires mc-pressed - `PressDetail` whose `action` is `{ type: "seat", seat }`.
 */
export class McDossierSeat extends McPress {
  static override styles = [DossierTextStyles, McDossierSeatStyles];

  static override properties: PropertyDeclarations = {
    ...McPress.properties,
    model: { attribute: false },
    compact: { type: Boolean, reflect: true },
    selected: { type: Boolean, reflect: true },
  };

  declare model: DossierSeatSwitchModel | null;
  declare compact: boolean;
  declare selected: boolean;

  constructor() {
    super();
    this.model = null;
    this.compact = false;
    this.selected = false;
  }

  protected override semantics() {
    return { role: "button", pressed: this.selected };
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (!changed.has("model")) return;
    const m = this.model;
    this.stop = m?.stop ?? "";
    this.selected = m?.selected ?? false;
    this.action = m ? ({ type: "seat", seat: m.number } satisfies DossierEvent) : null;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    if (this.compact) return html`<span class="display label-only">${m.label.toLocaleUpperCase()}</span>`;
    return html`<mc-card-art
        hover-only
        card-id=${m.cardId}
        .face=${m.identityPrinting ? { kind: "hero", printing: m.identityPrinting } : undefined}
        .picture=${m.picture}
        ground="ink"
        .frame=${1}
      ></mc-card-art>
      <div class="text">
        <span class="display name">${m.name.toLocaleUpperCase()}</span>
        <span class="label seat">${m.label}</span>
      </div>`;
  }
}
