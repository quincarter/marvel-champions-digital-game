import { html, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { McPress } from "@mc/ui";
import { AftermathTextStyles } from "../shared/aftermath.styles.js";
import type { AftermathEvent, AftermathPickerCellModel } from "../aftermath.types.js";
import { McAftermathPickerCellStyles } from "./mc-aftermath-picker-cell.styles.js";

/**
 * # Aftermath picker card
 * One card of the collection picker: its picture over its name. The card this hero chose is framed in yellow and says it is pressed
 * (`aria-pressed`). A press chooses it; a hold (or the route's Inspect) reads it. The mouse over the picture opens the hover popover.
 *
 * @element mc-aftermath-picker-cell
 * @prop model - `AftermathPickerCellModel`.
 * @fires mc-pressed - `PressDetail` whose `action` is `{ type: "pick", seat, cardId }` (the page sets `seat`), and for a hold `{ type: "inspect", cardId }`.
 */
export class McAftermathPickerCell extends McPress {
  static override styles = [AftermathTextStyles, McAftermathPickerCellStyles];

  static override properties: PropertyDeclarations = {
    ...McPress.properties,
    model: { attribute: false },
    seat: { type: Number },
    selected: { type: Boolean, reflect: true },
  };

  declare model: AftermathPickerCellModel | null;
  declare seat: number;
  declare selected: boolean;

  constructor() {
    super();
    this.model = null;
    this.seat = 0;
    this.selected = false;
  }

  protected override semantics() {
    return { role: "button", pressed: this.selected };
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (!changed.has("model") && !changed.has("seat")) return;
    const m = this.model;
    this.stop = m?.stop ?? "";
    this.selected = m?.selected ?? false;
    this.action = m ? ({ type: "pick", seat: this.seat, cardId: m.cardId } satisfies AftermathEvent) : null;
    this.holdAction = m ? ({ type: "inspect", cardId: m.cardId } satisfies AftermathEvent) : null;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<mc-card-art
        hover-only
        card-id=${m.cardId}
        .picture=${m.picture}
        ground="ink"
        .frame=${0}
      ></mc-card-art>
      <span class="label name">${m.name}</span>`;
  }
}
