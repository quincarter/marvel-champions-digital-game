import { html, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import { ModStoreElement } from "../shared/ModStoreElement.js";
import { ScrollMemory } from "../../../dom/scroll-memory.js";
import { ScrollRegionController } from "../../../dom/scroll-region.controller.js";
import { McPackTextStyles } from "./mc-pack-text.styles.js";
import type { McPackTextProps } from "./mc-pack-text.types.js";

/**
 * # Pack text
 * The scrolling text of a pack's page in a parchment box: the load status when the pack is installed (whether it is
 * working, or why it is not), the description, credits, permission and requirement, as paragraphs. Native scrolling; where
 * it was scrolled to is kept by `listId`.
 *
 * @element mc-pack-text
 */
export class McPackText extends ModStoreElement implements McPackTextProps {
  static override styles = [ThemeStyles, McPackTextStyles];

  static override properties: PropertyDeclarations = {
    body: { type: String },
    listId: { type: String, attribute: "list-id" },
    flow: { type: Boolean, reflect: true },
    scrollMemory: { attribute: false },
  };

  declare body: string;
  declare listId: string;
  /** Runs at its natural height, not scrolling on its own (the page around it scrolls). */
  declare flow: boolean;
  declare scrollMemory: ScrollMemory;

  constructor() {
    super();
    this.body = "";
    this.listId = "";
    this.flow = false;
    this.scrollMemory = new ScrollMemory();
    new ScrollRegionController(this, {
      scroller: () => this.scroller,
      key: () => this.listId,
      memory: () => this.scrollMemory,
      version: () => this.body,
      rendered: () => this.emitRendered(),
    });
  }

  /** The native scroller: what the pad's stick and paging move. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".scroller");
  }

  override render() {
    return html`<div class="scroller text" data-key="list:text">
      <span class="body">${this.body}</span>
    </div>`;
  }
}
