import { html, LitElement, type PropertyDeclarations } from "lit";
import { McCampaignCaptionStyles } from "./mc-campaign-caption.styles.js";

/**
 * # Campaign caption
 * The yellow caption box: an ink border and capitals in italic 800 type. It is as wide as its words, up to the room it has,
 * and wraps after that. The words are capitalised here, so a spec reading the page sees the capitals the player does.
 *
 * @element mc-campaign-caption
 * @attr text - The words, already translated.
 */
export class McCampaignCaption extends LitElement {
  static override styles = [McCampaignCaptionStyles];

  static override properties: PropertyDeclarations = {
    text: { type: String },
  };

  declare text: string;

  constructor() {
    super();
    this.text = "";
  }

  override render() {
    return html`<p>${this.text.toLocaleUpperCase()}</p>`;
  }
}
