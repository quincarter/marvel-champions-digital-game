import { html, nothing, type PropertyDeclarations } from "lit";
import { tapped, ThemeStyles } from "@mc/ui";
import { BuilderElement } from "../shared/BuilderElement.js";
import { McGamesRowStyles } from "./mc-games-row.styles.js";
import type { GamesRowModel } from "./mc-games-row.types.js";

/**
 * # Games row
 * One card "From your games" suggests (issue #529, C2): its picture (a tap opens Inspect, a mouse over it opens the card
 * popover), its name, a line of why, and a Cut or Add button. A suggestion only: pressing the button is the same as the deck
 * list's "-" or the pool's "+".
 *
 * Focus stop: `games:<section>:<add|remove>:<card id>` (the button): the kind and the card, never the label, which is
 * display text and changes with the language.
 *
 * @element mc-games-row
 * @prop model - The card (`GamesRowModel`).
 * @attr section - The section's id, for the picture's key.
 * @fires mc-deck-builder - `add` / `remove` `{ cardId }`, `open`.
 */
export class McGamesRow extends BuilderElement {
  static override styles = [ThemeStyles, McGamesRowStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    section: { type: String },
  };

  declare model: GamesRowModel | null;
  declare section: string;

  constructor() {
    super();
    this.model = null;
    this.section = "";
  }

  override render() {
    const model = this.model;
    if (!model) return nothing;
    const { action } = model;
    // The picture's tap is the declarative `tapped` binding of this render: it goes with the part when the model goes null.
    return html`<div
        class="art"
        data-key=${`games-open:${this.section}:${model.cardId}`}
        ${tapped(() => this.emit({ type: "open", cardId: model.cardId }), undefined, { click: true })}
      >
        <mc-card-art .picture=${model.picture} card-id=${model.cardId}></mc-card-art>
      </div>
      <div class="words">
        <div class="name">${model.name}</div>
        <div class="detail">${model.detail}</div>
      </div>
      ${
        action
          ? html`<mc-button
              kind="secondary"
              data-stop=${`games:${this.section}:${action.kind}:${model.cardId}`}
              .label=${action.label}
              @mc-press=${this.send({ type: action.kind, cardId: model.cardId })}
            ></mc-button>`
          : nothing
      }`;
  }
}
