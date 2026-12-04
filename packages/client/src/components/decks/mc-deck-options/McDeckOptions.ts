import { html, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles, type McDialog } from "@mc/ui";
import { FeatureElement } from "../../../dom/feature-element.js";
import { McDeckOptionsStyles } from "./mc-deck-options.styles.js";
import { type DeckOptionButton, type DeckOptionsEventDetail } from "./mc-deck-options.types.js";
import { DECK_OPTIONS_FEATURE } from "./mc-deck-options.feature.js";
import type { DeckOptionsModel } from "./mc-deck-options.types.js";

/**
 * # Deck options
 * What a tap on a deck in Decks & Collection opens on a phone or tablet (GitHub #958) as a dialog over the Decks page, which
 * stays drawn and dimmed under it: the deck's picture, name and status, then Play (or Add) and a grid of the other actions,
 * with Back in the footer. An action that is off stays in place, dimmed, and a press says why instead of acting.
 *
 * Focus stops: `action:<id>`, `back`.
 *
 * @element mc-deck-options
 * @prop model - The options (`DeckOptionsModel`).
 * @fires mc-deck-options - `action`, `unavailable`, `close`.
 * @fires mc-dialog-dismiss - A tap on the scrim (bubbles from the dialog).
 */
export class McDeckOptions extends FeatureElement<DeckOptionsEventDetail> {
  protected override readonly feature = DECK_OPTIONS_FEATURE;
  static override styles = [ThemeStyles, McDeckOptionsStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: DeckOptionsModel | null;

  constructor() {
    super();
    this.model = null;
  }

  /** The dialog's scroller, for the pad's stick and paging. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<McDialog>("mc-dialog")?.scroller ?? null;
  }

  #button(button: DeckOptionButton) {
    return html`<mc-button
      class=${button.primary ? "primary" : "secondary"}
      kind=${button.primary ? "primary" : "secondary"}
      data-stop=${`action:${button.id}`}
      ?display=${button.primary}
      ?selected=${button.selected ?? false}
      ?disabled=${!button.enabled}
      ?pressable=${!button.enabled}
      .reason=${button.reason ?? ""}
      .label=${button.label}
      @mc-press=${() =>
        this.emit(button.enabled ? { type: "action", id: button.id } : { type: "unavailable", id: button.id })}
    ></mc-button>`;
  }

  override render() {
    const model = this.model;
    if (!model) return nothing;
    const primary = model.buttons.filter((button) => button.primary);
    const rest = model.buttons.filter((button) => !button.primary);
    return html`<mc-dialog .heading=${model.title} .width=${420}>
      <div class="head" slot="intro">
        <div class="thumb">
          <mc-card-art
            .picture=${model.picture}
            card-id=${model.identityCardId}
            .face=${model.identityPrinting ? { kind: "hero", printing: model.identityPrinting } : { kind: "hero" }}
            .frame=${2}
          ></mc-card-art>
        </div>
        <div class="words">
          <div class="meta">${model.meta}</div>
          <div class="status" ?data-problem=${model.status.problem}>
            ${model.status.problem ? "✕" : "✓"} ${model.status.text}
          </div>
        </div>
      </div>
      ${repeat(
        primary,
        (button) => button.id,
        (button) => this.#button(button),
      )}
      <div class="grid">
        ${repeat(
          rest,
          (button) => button.id,
          (button) => this.#button(button),
        )}
      </div>
      ${model.notes.map((note) => html`<p class="note" role="status">${note}</p>`)}
      <mc-button
        slot="footer"
        class="back"
        kind="secondary"
        data-stop="back"
        .label=${model.backLabel}
        @mc-press=${() => this.emit({ type: "close" })}
      ></mc-button>
    </mc-dialog>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-deck-options": McDeckOptions;
  }
}
