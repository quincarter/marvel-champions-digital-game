import { html, LitElement, type PropertyDeclarations } from "lit";
import { BaseStyles } from "../../shared/styles/index.js";
import { McFactStyles } from "./mc-fact.styles.js";

/**
 * # Fact
 * A small tracked caption over its words, taking the colour of the panel it sits on: the hero detail's "OBLIGATION" over
 * the obligation card name (regular), or the scenario panel's "ENCOUNTER SETS" over their names (`size="compact"`). Both
 * arrive translated; the words wrap.
 *
 * @element mc-fact
 * @attr label - The caption.
 * @attr text - The words under it.
 * @attr size - regular (default) | compact: a smaller caption and words, for a dense side panel.
 */
export class McFact extends LitElement {
  static override styles = [BaseStyles, McFactStyles];

  static override properties: PropertyDeclarations = {
    label: { type: String },
    text: { type: String },
    size: { type: String, reflect: true },
  };

  declare label: string;
  declare text: string;
  declare size: "regular" | "compact";

  constructor() {
    super();
    this.label = "";
    this.text = "";
    this.size = "regular";
  }

  override render() {
    return html`<span class="label">${this.label}</span><span class="text">${this.text}</span>`;
  }
}
