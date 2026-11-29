import { html, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import type { McSearchDetail } from "@mc/ui";
import "../mc-aftermath-picker-cell/mc-aftermath-picker-cell.js";
import { FeatureElement } from "../../../dom/feature-element.js";
import { AFTERMATH_FEATURE } from "../aftermath.feature.js";
import { AftermathTextStyles } from "../shared/aftermath.styles.js";
import type { AftermathEvent, AftermathPickerModel } from "../aftermath.types.js";
import { McAftermathPickerStyles } from "./mc-aftermath-picker.styles.js";

/**
 * # Aftermath collection picker
 * MC27 p. 22's node 9 ("add the maximum number of copies of any aspect card from your whole collection"): one status line per seat
 * (whose turn it is and what a confirmed seat took), a search field, a rail of aspect chips (each says its name; the chosen one is
 * filled and pressed) and a grid of cards from the whole collection. The list is native, so it scrolls with the page; a card's
 * picture loads as it scrolls near. Only the seat whose real turn it is gets the field and the grid.
 *
 * @element mc-aftermath-picker
 * @prop model - `AftermathPickerModel`.
 * @prop seat - The seat whose turn it is (a cell's pick names it).
 * @fires mc-aftermath - `{ type: "aspect" | "search" | "pick" | "inspect" }`.
 */
export class McAftermathPicker extends FeatureElement<AftermathEvent> {
  static override styles = [AftermathTextStyles, McAftermathPickerStyles];

  protected override readonly feature = AFTERMATH_FEATURE;
  protected override readonly pressRelay = {
    keepUnknown: true,
    also: {
      "mc-search": (event: Event): AftermathEvent => ({
        type: "search",
        value: (event as CustomEvent<McSearchDetail>).detail.value,
      }),
    },
  };

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    seat: { type: Number },
  };

  declare model: AftermathPickerModel | null;
  declare seat: number;

  constructor() {
    super();
    this.model = null;
    this.seat = 0;
  }

  /** The search field, for the scene's text-field escape and its caret. */
  get field(): (HTMLElement & { readonly focused?: boolean; blurInput?: () => void }) | null {
    return this.renderRoot.querySelector("mc-search-field");
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<ul class="seats" aria-label=${m.label}>
        ${m.seats.map((seat) => html`<li class="label status" data-tone=${seat.tone}>${seat.text.toLocaleUpperCase()}</li>`)}
      </ul>
      ${
        m.search
          ? html`<mc-search-field
                class="search"
                data-stop="picker-search"
                .value=${m.search.value}
                .placeholder=${m.search.placeholder}
                .clearLabel=${m.search.clearLabel}
                .maxLength=${80}
                .debounce=${140}
                escape-clears
              ></mc-search-field>
              <div class="chips" role="group">
                ${repeat(
                  m.chips,
                  (chip) => chip.aspect,
                  (chip) =>
                    html`<mc-chip
                      .stop=${chip.stop}
                      .label=${chip.label}
                      ?selected=${chip.selected}
                      .action=${{ type: "aspect", aspect: chip.aspect } satisfies AftermathEvent}
                    ></mc-chip>`,
                )}
              </div>
              ${
                m.none
                  ? html`<p class="body none">${m.none}</p>`
                  : html`<div class="grid">
                      ${repeat(
                        m.cells,
                        (cell) => cell.cardId,
                        (cell) =>
                          html`<mc-aftermath-picker-cell .seat=${this.seat} .model=${cell}></mc-aftermath-picker-cell>`,
                      )}
                    </div>`
              }`
          : nothing
      }`;
  }
}
