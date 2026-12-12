import { html, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import { ModStoreElement } from "../shared/ModStoreElement.js";
import { ScrollMemory } from "../../../dom/scroll-memory.js";
import { ScrollRegionController } from "../../../dom/scroll-region.controller.js";
import "../mc-pack-faces/mc-pack-faces.js";
import "../mc-pack-title/mc-pack-title.js";
import "../mc-pack-text/mc-pack-text.js";
import "../mc-pack-links/mc-pack-links.js";
import "../mc-pack-web-links/mc-pack-web-links.js";
import "../mc-pack-gallery/mc-pack-gallery.js";
import "../mc-pack-status/mc-pack-status.js";
import "../mc-pack-actions/mc-pack-actions.js";
import { McPackDetailStyles } from "./mc-pack-detail.styles.js";
import type { McPackDetailProps, PackDetailModel } from "./mc-pack-detail.types.js";
import type { ModStoreSize } from "../shared/mod-store-size.types.js";

/**
 * # Pack detail
 * One pack's page, composed of its parts: the pictures that lead it, the title block, the text, a gallery of the pack's
 * cards, the status line and the buttons its state offers. The parts sit in a flex column; on a wide screen the text sits
 * beside the pictures under the title, on a phone (or for a pack with no pictures) under the header. Everything above the
 * status line sits in one native scroller (`.scroll`) and every part in it takes its natural height, so the page is the
 * only thing that scrolls (a swipe never lands in a nested list) and the status line and the buttons stay in view. A pack
 * that requires or includes other packs lists them (small tiles) under the text. The buttons row ends with the settings
 * gear when the pack has settings.
 *
 * @element mc-pack-detail
 */
export class McPackDetail extends ModStoreElement implements McPackDetailProps {
  static override styles = [ThemeStyles, McPackDetailStyles];

  static override properties: PropertyDeclarations = {
    size: { type: String, reflect: true },
    pack: { attribute: false },
    square: { type: Boolean, reflect: true },
    gallery: { type: Boolean, reflect: true },
    scrollMemory: { attribute: false },
  };

  declare size: ModStoreSize;
  declare pack: PackDetailModel | null;
  /** The pack has neither a cover nor a featured card: one square slot leads the page (reflected, for the layout). */
  declare square: boolean;
  /** The pack has cards to show (reflected, for the layout). */
  declare gallery: boolean;
  /** Where lists were left, handed on to the text and the gallery. */
  declare scrollMemory: ScrollMemory;

  constructor() {
    super();
    this.size = "wide";
    this.pack = null;
    this.square = false;
    this.gallery = false;
    this.scrollMemory = new ScrollMemory();
    // Each pack's page keeps its own place (a linked pack opens at its top; Back finds the earlier page where it was left).
    new ScrollRegionController(this, {
      scroller: () => this.renderRoot.querySelector<HTMLElement>(".scroll"),
      key: () => (this.pack ? `page:${this.pack.id}` : ""),
      memory: () => this.scrollMemory,
      version: () => this.pack?.id,
    });
  }

  /** The page's own scroller: everything above the status line. */
  get pageScroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".scroll");
  }

  /** The native scrollers the pad's stick moves: the page, the only one (the text and the gallery run at their full height). */
  get scrollers(): readonly HTMLElement[] {
    const page = this.pageScroller;
    return page ? [page] : [];
  }

  /** The pack whose place `#wanted` was read for (a change of pack, or a first draw, reads it again). */
  #placedFor: string | null = null;
  /**
   * Where the page was left, as the memory had it before any restore: the text and the gallery draw after this page does, so
   * the page is still short when the scroller restores its place and the browser cuts it. It is put back once they have drawn.
   */
  #wanted: number | null = null;

  protected override willUpdate(): void {
    const id = this.pack?.id ?? null;
    if (id !== this.#placedFor) {
      this.#placedFor = id;
      const place = id === null ? 0 : this.scrollMemory.get(`page:${id}`);
      this.#wanted = place > 0 ? place : null;
    }
    this.square = this.pack?.pictures.square != null;
    this.gallery = this.pack?.gallery != null;
  }

  protected override updated(): void {
    this.emitRendered();
    const place = this.#wanted;
    const id = this.pack?.id ?? null;
    if (place === null || id === null) return;
    this.#wanted = null;
    void this.#partsDrawn().then(() => {
      const scroller = this.pageScroller;
      if (!this.isConnected || !scroller || this.pack?.id !== id) return;
      if (scroller.scrollTop !== place) scroller.scrollTop = place;
      this.scrollMemory.keep(`page:${id}`, place);
    });
  }

  /** The text and the gallery as they stand, drawn. */
  #partsDrawn(): Promise<unknown> {
    const parts = this.renderRoot.querySelectorAll<HTMLElement & { updateComplete?: Promise<unknown> }>(
      "mc-pack-text, mc-pack-gallery",
    );
    return Promise.all([...parts].map((part) => part.updateComplete));
  }

  override render() {
    const pack = this.pack;
    if (!pack) return nothing;
    const text = html`<mc-pack-text
      .body=${pack.body}
      .listId=${pack.textId}
      .scrollMemory=${this.scrollMemory}
    ></mc-pack-text>`;
    const beside = this.size === "wide" && !this.square;
    return html`<div class="page">
      <div class="scroll" data-key="list:page">
        <div class="head">
          <mc-pack-faces .pictures=${pack.pictures}></mc-pack-faces>
          <div class="side">
            <mc-pack-title .size=${this.size} .pack=${pack.title}></mc-pack-title>
            ${beside ? text : nothing}
          </div>
        </div>
        ${beside ? nothing : text} ${pack.links ? html`<mc-pack-links .links=${pack.links}></mc-pack-links>` : nothing}
        ${pack.webLinks ? html`<mc-pack-web-links .links=${pack.webLinks}></mc-pack-web-links>` : nothing}
        ${
          pack.gallery
            ? html`<mc-pack-gallery
                .size=${this.size}
                .heading=${pack.gallery.heading}
                .listId=${pack.gallery.listId}
                .scrollMemory=${this.scrollMemory}
                .sections=${pack.gallery.sections}
              ></mc-pack-gallery>`
            : nothing
        }
      </div>
      <mc-pack-status .status=${pack.status}></mc-pack-status>
      <mc-pack-actions .size=${this.size} .actions=${pack.actions} .gear=${pack.gear}></mc-pack-actions>
    </div>`;
  }
}
