import { html, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { McPress, type PressSemantics } from "@mc/ui";
import type { DeckBuilderEventDetail } from "../shared/deck-builder-events.types.js";
import { McCameoOptionStyles } from "./mc-cameo-option.styles.js";
import type { CameoOptionModel } from "./mc-cameo-option.types.js";

/**
 * # Cameo ally option
 * One ally in Cameo's picker (issue #1655): the card's picture (a mouse over it opens the card popover), its name and
 * its hero. A tap, never the lift that ends a swipe, and the route's Enter choose it. A hold, a
 * right-click or the route's Inspect opens the ally's card (the picture is hover-only, so it is raised once). The chosen
 * one wears a tick.
 *
 * Focus stop: `cameo:<id>`.
 *
 * @element mc-cameo-option
 * @prop model - The option (`CameoOptionModel`).
 * @fires mc-pressed - `action` `cameo-pick`; `holdAction` `cameo-inspect` (`DeckBuilderEventDetail`).
 */
export class McCameoOption extends McPress {
  static override styles = [McCameoOptionStyles];

  static override properties: PropertyDeclarations = { ...McPress.properties, model: { attribute: false } };

  declare model: CameoOptionModel | null;

  constructor() {
    super();
    this.model = null;
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (!changed.has("model")) return;
    const model = this.model;
    this.stop = model ? `cameo:${model.id}` : "";
    this.action = model ? ({ type: "cameo-pick", cardId: model.id } satisfies DeckBuilderEventDetail) : null;
    this.holdAction = model ? ({ type: "cameo-inspect", cardId: model.id } satisfies DeckBuilderEventDetail) : null;
  }

  protected override semantics(): PressSemantics {
    return { role: "radio", checked: this.model?.selected ?? false };
  }

  override render() {
    const model = this.model;
    if (!model) return nothing;
    this.toggleAttribute("selected", model.selected);
    return html`<mc-card-art hover-only .picture=${model.picture} card-id=${model.id} .frame=${0}></mc-card-art>
      <span class="name">${model.name}</span>
      <span class="hero">${model.hero}</span>
      ${model.need ? html`<span class="need">${model.need}</span>` : nothing}
      ${model.selected ? html`<span class="tick" role="img" aria-label=${model.selectedLabel}>✓</span>` : nothing}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-cameo-option": McCameoOption;
  }
}
