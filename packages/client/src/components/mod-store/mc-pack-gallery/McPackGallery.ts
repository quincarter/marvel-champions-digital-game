import { html, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles } from "@mc/ui";
import { ModStoreElement } from "../shared/ModStoreElement.js";
import "../mc-pack-card/mc-pack-card.js";
import { McPackGalleryStyles } from "./mc-pack-gallery.styles.js";
import type { GallerySectionModel, McPackGalleryProps } from "./mc-pack-gallery.types.js";
import type { ModStoreSize } from "../shared/mod-store-size.types.js";

/**
 * # Pack gallery
 * The pack's cards in groups (hero, villain, nemesis and obligation, deck), each group a heading and a grid of
 * `mc-pack-card`s, with a count line over the lot, at their natural height (the pack's page around it scrolls). Pictures
 * load lazily as the tiles scroll into view. The cards raise the hover popover and Inspect themselves.
 *
 * @element mc-pack-gallery
 */
export class McPackGallery extends ModStoreElement implements McPackGalleryProps {
  static override styles = [ThemeStyles, McPackGalleryStyles];

  static override properties: PropertyDeclarations = {
    size: { type: String, reflect: true },
    heading: { type: String },
    sections: { attribute: false },
  };

  declare size: ModStoreSize;
  declare heading: string;
  declare sections: readonly GallerySectionModel[];

  constructor() {
    super();
    this.size = "wide";
    this.heading = "";
    this.sections = [];
  }

  protected override updated(): void {
    this.emitRendered();
  }

  override render() {
    return html`<div class="count">${this.heading}</div>
      <div class="list" data-key="list:gallery">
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
