import { html, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import { ModStoreElement } from "../shared/ModStoreElement.js";
import { ScrollMemory } from "../../../dom/scroll-memory.js";
import { ScrollRegionController } from "../../../dom/scroll-region.controller.js";
import { wantsFlow } from "../../../view/mod-store-page-flow.js";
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
import type { McPackText } from "../mc-pack-text/McPackText.js";
import type { McPackGallery } from "../mc-pack-gallery/McPackGallery.js";

/** How long a page owes its remembered place to a flow that arrives late (ms). */
const WANTED_MS = 2500;

/**
 * # Pack detail
 * One pack's page, composed of its parts: the pictures that lead it, the title block, the scrolling text, a gallery of the
 * pack's cards, the status line and the buttons its state offers. The parts sit in a flex column; on a wide screen the text
 * sits beside the pictures under the title, on a phone (or for a pack with no pictures) under the header, sharing the
 * height with the gallery by 34:66. Everything above the status line sits in one native scroller (`.scroll`), so where the
 * parts do not fit (a phone, a box set that lists a dozen packs) the page scrolls and the status line and the buttons stay
 * in view. A pack that requires or includes other packs lists them (small tiles) under the
 * text. The gallery takes the rest, never over the buttons. The buttons row ends with the settings gear when the pack has
 * settings.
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
    flow: { type: Boolean, reflect: true },
    scrollMemory: { attribute: false },
  };

  declare size: ModStoreSize;
  declare pack: PackDetailModel | null;
  /** The pack has neither a cover nor a featured card: one square slot leads the page (reflected, for the layout). */
  declare square: boolean;
  /** The pack has cards to show: the gallery takes a share of the height (reflected, for the layout). */
  declare gallery: boolean;
  /**
   * The page overflows, so the description and the gallery run at their natural height and the page is the one scroller
   * (reflected, for the layout): a swipe never lands in a nested list that traps it.
   */
  declare flow: boolean;
  /** Where lists were left, handed on to the text and the gallery. */
  declare scrollMemory: ScrollMemory;

  constructor() {
    super();
    this.size = "wide";
    this.pack = null;
    this.square = false;
    this.gallery = false;
    this.flow = false;
    this.scrollMemory = new ScrollMemory();
    // Each pack's page keeps its own place (a linked pack opens at its top; Back finds the earlier page where it was left).
    new ScrollRegionController(this, {
      scroller: () => this.renderRoot.querySelector<HTMLElement>(".scroll"),
      key: () => (this.pack ? `page:${this.pack.id}` : ""),
      memory: () => this.scrollMemory,
      version: () => this.pack?.id,
    });
  }

  #watch: ResizeObserver | null = null;

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#watch?.disconnect();
    this.#watch = null;
  }

  /** The page scroller's size at which the shared layout last cut the description or the gallery; null for none. */
  #cutAt: string | null = null;

  /**
   * The page scroller's height measures, and whether the parts should flow (`wantsFlow`). Run after a draw and a resize;
   * `drawn` is false where the text and the gallery still show what they had before, so what they hold tells nothing yet.
   */
  fit(drawn = true): void {
    const scroll = this.renderRoot.querySelector<HTMLElement>(".scroll");
    if (!scroll) return;
    const parts = [...scroll.children] as HTMLElement[];
    const natural = (part: HTMLElement | null): number => (part ? part.offsetHeight : 0);
    let content = scroll.scrollHeight;
    let slack = 0;
    if (this.flow) {
      const first = parts[0];
      const last = parts[parts.length - 1];
      content = first && last ? last.offsetTop + last.offsetHeight - first.offsetTop : 0;
      const text = scroll.querySelector<HTMLElement>(":scope > mc-pack-text");
      const gallery = scroll.querySelector<HTMLElement>(":scope > mc-pack-gallery");
      slack = (text ? Math.max(0, 84 - natural(text)) : 0) + (gallery ? Math.max(0, 142 - natural(gallery)) : 0);
    }
    const at = `${scroll.clientWidth}x${scroll.clientHeight}`;
    const inner =
      drawn &&
      !this.flow &&
      [...this.renderRoot.querySelectorAll<McPackText | McPackGallery>("mc-pack-text, mc-pack-gallery")].some(
        ({ scroller }) => scroller != null && scroller.scrollHeight > scroller.clientHeight + 1,
      );
    if (drawn && !this.flow) this.#cutAt = inner ? at : null;
    const next = wantsFlow({
      flow: this.flow,
      client: scroll.clientHeight,
      content,
      slack,
      inner,
      innerHere: this.#cutAt === at,
    });
    if (next !== this.flow) this.flow = next;
  }

  /** The page's own scroller: everything above the status line. */
  get pageScroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".scroll");
  }

  /**
   * The native scrollers the pad's stick moves. While the page flows it is the only one; otherwise the gallery, then the
   * text, then the page, which comes first once it overflows (the gallery can be off screen).
   */
  get scrollers(): readonly HTMLElement[] {
    const gallery = this.renderRoot.querySelector<McPackGallery>("mc-pack-gallery")?.scroller ?? null;
    const text = this.renderRoot.querySelector<McPackText>("mc-pack-text")?.scroller ?? null;
    const page = this.renderRoot.querySelector<HTMLElement>(".scroll");
    if (this.flow) return page ? [page] : [];
    const inner = [gallery, text].filter((one): one is HTMLElement => one !== null);
    if (!page) return inner;
    return page.scrollHeight > page.clientHeight + 1 ? [page, ...inner] : [...inner, page];
  }

  /** The pack whose place `#wanted` was read for (a change of pack, or a first draw, reads it again). */
  #placedFor: string | null = null;
  /**
   * Where the page was left, as the memory had it before any restore clamped it: the page is drawn shared first (short, so a
   * restore is cut to what that layout can reach) and only then found to overflow and flow, so it is put back once more
   * after the flow, and saved again over the clamped value the scroll events recorded.
   */
  #wanted: number | null = null;
  #wantedAt = 0;

  protected override willUpdate(changed: Map<PropertyKey, unknown>): void {
    const id = this.pack?.id ?? null;
    // What was cut may have been shortened since: the next fit tries the shared layout again, if the page would fit.
    const was = changed.get("pack") as PackDetailModel | null | undefined;
    if (was && was.body !== this.pack?.body) this.#cutAt = null;
    if (id !== this.#placedFor) {
      this.#placedFor = id;
      // Every pack starts shared: whether it flows is decided by its own measure, not the previous pack's.
      this.flow = false;
      this.#cutAt = null;
      const place = id === null ? 0 : this.scrollMemory.get(`page:${id}`);
      this.#wanted = place > 0 ? place : null;
      this.#wantedAt = performance.now();
    }
    this.square = this.pack?.pictures.square != null;
    this.gallery = this.pack?.gallery != null;
  }

  protected override updated(changed: Map<PropertyKey, unknown>): void {
    this.emitRendered();
    this.#observe();
    this.fit(false);
    // The text and the gallery draw after this page does, and one that overflows its share does not resize.
    void this.#partsDrawn().then(() => this.isConnected && this.fit());
    if (this.#wanted === null) return;
    // The place is owed for a moment after the pack opens: the flow it needs may be asked for by the fit above or, a draw
    // later, by the resize watch. Past that the reader has taken over and a stale place is never forced back.
    if (performance.now() - this.#wantedAt > WANTED_MS) {
      this.#wanted = null;
      return;
    }
    // Only once the page flows (the sharing layout cannot reach the place), and only on the draw that made it flow.
    if (!this.flow || !changed.has("flow")) return;
    const place = this.#wanted;
    const id = this.pack?.id ?? null;
    this.#wanted = null;
    // The text and the gallery draw their own flow a moment after this page does: the page only has its full height then.
    void this.#partsDrawn().then(() => {
      const scroller = this.pageScroller;
      if (!scroller || id === null || this.pack?.id !== id) return;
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

  /** Watches the scroller and its parts, so a picture arriving or a resize re-fits the page. */
  #observe(): void {
    if (typeof ResizeObserver === "undefined") return;
    const scroll = this.renderRoot.querySelector<HTMLElement>(".scroll");
    if (!scroll) return;
    this.#watch ??= new ResizeObserver(() => this.fit());
    this.#watch.disconnect();
    this.#watch.observe(scroll);
    for (const part of scroll.children) this.#watch.observe(part);
  }

  override render() {
    const pack = this.pack;
    if (!pack) return nothing;
    const text = html`<mc-pack-text
      .body=${pack.body}
      .listId=${pack.textId}
      ?flow=${this.flow}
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
                ?flow=${this.flow}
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
