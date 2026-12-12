import { html, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles } from "@mc/ui";
import { ModStoreElement } from "../shared/ModStoreElement.js";
import { ScrollMemory } from "../../../dom/scroll-memory.js";
import { ScrollRegionController } from "../../../dom/scroll-region.controller.js";
import "../mc-pack-card/mc-pack-card.js";
import { McPackGalleryStyles } from "./mc-pack-gallery.styles.js";
import type { GallerySectionModel, McPackGalleryProps } from "./mc-pack-gallery.types.js";
import type { ModStoreSize } from "../shared/mod-store-size.types.js";

/**
 * # Pack gallery
 * A scrolling gallery of the pack's cards in groups (hero, villain, nemesis and obligation, deck), each group a heading
 * and a grid of `mc-pack-card`s, with a count line over the lot. Pictures load lazily as the tiles scroll into view;
 * where it was scrolled to is kept by `listId`. The cards raise the hover popover and Inspect themselves.
 *
 * @element mc-pack-gallery
 */
export class McPackGallery extends ModStoreElement implements McPackGalleryProps {
  static override styles = [ThemeStyles, McPackGalleryStyles];

  static override properties: PropertyDeclarations = {
    size: { type: String, reflect: true },
    flow: { type: Boolean, reflect: true },
    heading: { type: String },
    listId: { type: String, attribute: "list-id" },
    sections: { attribute: false },
    scrollMemory: { attribute: false },
  };

  declare size: ModStoreSize;
  /** Runs at its natural height, not scrolling on its own (the page around it scrolls). */
  declare flow: boolean;
  declare heading: string;
  declare listId: string;
  declare sections: readonly GallerySectionModel[];
  declare scrollMemory: ScrollMemory;

  constructor() {
    super();
    this.size = "wide";
    this.flow = false;
    this.heading = "";
    this.listId = "";
    this.sections = [];
    this.scrollMemory = new ScrollMemory();
    new ScrollRegionController(this, {
      scroller: () => this.scroller,
      key: () => this.listId,
      memory: () => this.scrollMemory,
      version: () => this.sections,
      rendered: () => this.emitRendered(),
    });
  }

  /** The native scroller: what the pad's stick and paging move. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".scroller");
  }

  override render() {
    return html`<div class="count">${this.heading}</div>
      <div class="scroller list" data-key="list:gallery">
        ${repeat(
          this.sections,
          (section) => section.title,
          (section) =>
            html`<div class="head">${section.title} · ${section.cards.length}</div>
              <div class="tiles">
                ${repeat(
                  section.cards,
                  (card) => card.key,
                  (card) => html`<mc-pack-card .card=${card}></mc-pack-card>`,
                )}
              </div>`,
        )}
      </div>`;
  }
}
