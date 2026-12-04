import { html, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { McPress, type PressSemantics } from "@mc/ui";
import type { DeckBuilderEventDetail } from "../shared/deck-builder-events.types.js";
import { McPrintingOptionStyles } from "./mc-printing-option.styles.js";
import type { PrintingOptionModel } from "./mc-printing-option.types.js";

/**
 * # Printing option
 * One printing of the deck's identity (issue #1186): the printing's hero face picture (a mouse over it opens the card
 * popover), its name, its key stats and its traits. A tap, never the lift that ends a swipe, and the route's Enter choose it.
 * The chosen one wears a tick and a heavier frame.
 *
 * Focus stop: `printing:<id>` (`printing:main` for the main printing).
 *
 * @element mc-printing-option
 * @prop model - The option (`PrintingOptionModel`).
 * @fires mc-pressed - `action` `printing` (`DeckBuilderEventDetail`).
 */
export class McPrintingOption extends McPress {
  static override styles = [McPrintingOptionStyles];

  static override properties: PropertyDeclarations = { ...McPress.properties, model: { attribute: false } };

  declare model: PrintingOptionModel | null;

  constructor() {
    super();
    this.model = null;
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (!changed.has("model")) return;
    const model = this.model;
    this.stop = model ? `printing:${model.id ?? "main"}` : "";
    this.action = model ? ({ type: "printing", id: model.id } satisfies DeckBuilderEventDetail) : null;
  }

  protected override semantics(): PressSemantics {
    return { role: "radio", checked: this.model?.selected ?? false };
  }

  override render() {
    const model = this.model;
    if (!model) return nothing;
    this.toggleAttribute("selected", model.selected);
    return html`<mc-card-art
        hover-only
        .picture=${model.picture}
        card-id=${model.cardId}
        .face=${model.id ? { kind: "hero", printing: model.id } : { kind: "hero" }}
        .frame=${0}
      ></mc-card-art>
      <div class="words">
        <span class="name">${model.name}</span>
        <span class="stats">${model.stats}</span>
        ${model.traits ? html`<span class="traits">${model.traits}</span>` : nothing}
      </div>
      ${model.selected ? html`<span class="tick" role="img" aria-label=${model.selectedLabel}>✓</span>` : nothing}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-printing-option": McPrintingOption;
  }
}
