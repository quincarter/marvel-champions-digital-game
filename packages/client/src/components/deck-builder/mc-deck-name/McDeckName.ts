import { html, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles, type McSearchDetail, type McSearchField } from "@mc/ui";
import { BuilderElement } from "../shared/BuilderElement.js";
import { McDeckNameStyles } from "./mc-deck-name.styles.js";
import type { DeckNameModel } from "./mc-deck-name.types.js";

/**
 * # Deck name
 * The deck's name over a real input. The name is an entity name, not a search query: it is raised on every keystroke (no debounce), so a Save pressed right after typing never holds an older one; the
 * field holds the text the screen accepted, and a typed edit the screen refuses (a modal opened over it) is put back.
 *
 * Focus stop: `name`.
 *
 * @element mc-deck-name
 * @prop model - The field (`DeckNameModel`).
 * @attr on-dark - On the wide rail's ink ground: the field alone, which says what it is itself.
 * @fires mc-deck-builder - `name` `{ text }`.
 */
export class McDeckName extends BuilderElement {
  static override styles = [ThemeStyles, McDeckNameStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    onDark: { type: Boolean, attribute: "on-dark", reflect: true },
  };

  declare model: DeckNameModel | null;
  declare onDark: boolean;

  constructor() {
    super();
    this.model = null;
    this.onDark = false;
  }

  get field(): McSearchField | null {
    return this.renderRoot.querySelector<McSearchField>("mc-search-field");
  }

  override render() {
    const model = this.model;
    if (!model) return nothing;
    return html`${this.onDark ? nothing : html`<div class="label">${model.label}</div>`}
      <mc-search-field
        data-stop="name"
        .debounce=${0}
        .value=${model.text}
        .placeholder=${model.placeholder}
        .clearLabel=${model.clearLabel}
        @mc-search=${(event: CustomEvent<McSearchDetail>) => {
          event.stopPropagation();
          this.emit({ type: "name", text: event.detail.value });
        }}
      ></mc-search-field>`;
  }
}
