import { html, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import { ModStoreElement } from "../shared/ModStoreElement.js";
import { McPackTextStyles } from "./mc-pack-text.styles.js";
import type { McPackTextProps } from "./mc-pack-text.types.js";

/**
 * # Pack text
 * The text of a pack's page in a parchment box as tall as its words (the page around it scrolls): the load status when the
 * pack is installed (whether it is working, or why it is not), the description, credits, permission and requirement, as
 * paragraphs.
 *
 * @element mc-pack-text
 */
export class McPackText extends ModStoreElement implements McPackTextProps {
  static override styles = [ThemeStyles, McPackTextStyles];

  static override properties: PropertyDeclarations = {
    body: { type: String },
  };

  declare body: string;

  constructor() {
    super();
    this.body = "";
  }

  protected override updated(): void {
    this.emitRendered();
  }

  override render() {
    return html`<div class="text" data-key="list:text">
      <span class="body">${this.body}</span>
    </div>`;
  }
}
