/**
 * The Mod Store, the page: only composes. The header (Back, the title with its BETA tag, About mods) over either the
 * browse view (the beta caption, the six tabs, the offline strip, the Update all bar, the search and filters, then a grid of
 * pack tiles or the Credits list) or one pack's page (pictures, title, text, gallery, status, buttons), with the first-run
 * heads-up about mods over the lot while it is open. Each part is its own element in `components/mod-store/`; this file
 * registers them once (shared `@mc/ui` elements are defined by the ui entry) and holds only what crosses them: the layout
 * size and the model the scene builds.
 *
 * In: `size` and the `model`. Out: `mc-mod-store` (`ModStoreEventDetail`) from the parts, the search box's `mc-search` and
 * `mc-search-focus`, `mc-image-error` and the card hover and Inspect events from the card pictures.
 */
import { html, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles, type McSearchField } from "@mc/ui";
import { scrollRegionBy } from "../../../dom/scroll-region.controller.js";
import { scrollerHolding } from "../../../dom/scroll-target.js";
import { hintGlyphOf } from "../../../dom/hint-glyph.js";
import { isBarOwnPress } from "../../../dom/top-bar-press.js";
import { ModStoreElement } from "../../../components/mod-store/shared/ModStoreElement.js";
import { ScrollMemory } from "../../../dom/scroll-memory.js";
import "../../../components/mod-store/mc-mod-beta-caption/mc-mod-beta-caption.js";
import "../../../components/mod-store/mc-mod-tabs/mc-mod-tabs.js";
import "../../../components/mod-store/mc-mod-message/mc-mod-message.js";
import "../../../components/mod-store/mc-mod-update-bar/mc-mod-update-bar.js";
import "../../../components/mod-store/mc-mod-finders/mc-mod-finders.js";
import "../../../components/mod-store/mc-mod-more-links/mc-mod-more-links.js";
import "../../../components/mod-store/mc-pack-grid/mc-pack-grid.js";
import "../../../components/mod-store/mc-creator-list/mc-creator-list.js";
import "../../../components/mod-store/mc-pack-detail/mc-pack-detail.js";
import "../../../components/mod-store/mc-mod-settings-sheet/mc-mod-settings-sheet.js";
import "../../../components/mod-store/mc-mod-notice/mc-mod-notice.js";
import { McModStorePageStyles } from "./mc-mod-store-page.styles.js";
import { ModStoreResponsiveStyles } from "./responsive.styles.js";
import type { BrowseModel, ModStorePageModel, ModStoreSize } from "./mc-mod-store-page.types.js";
import type { McModFinders } from "../../../components/mod-store/mc-mod-finders/McModFinders.js";
import type { McPackDetail } from "../../../components/mod-store/mc-pack-detail/McPackDetail.js";
import type { McModSettingsSheet } from "../../../components/mod-store/mc-mod-settings-sheet/McModSettingsSheet.js";
import type { McPackGrid } from "../../../components/mod-store/mc-pack-grid/McPackGrid.js";
import type { McCreatorList } from "../../../components/mod-store/mc-creator-list/McCreatorList.js";

/** The element with `data-key` = `key` anywhere under `root`, through shadow roots. */
function deepFind(root: ParentNode, key: string): Element | null {
  const own = [...root.querySelectorAll("[data-key]")].find((one) => one.getAttribute("data-key") === key);
  if (own) return own;
  for (const host of root.querySelectorAll("*")) {
    if (host.shadowRoot) {
      const found = deepFind(host.shadowRoot, key);
      if (found) return found;
    }
  }
  return null;
}

export class McModStorePage extends ModStoreElement {
  static override styles = [ThemeStyles, McModStorePageStyles, ModStoreResponsiveStyles];

  static override properties: PropertyDeclarations = {
    size: { type: String, reflect: true },
    model: { attribute: false },
    scrollMemory: { attribute: false },
  };

  declare size: ModStoreSize;
  declare model: ModStorePageModel | null;
  /** Where the store's lists were left: the scene's own, so a visit finds them again; a page alone keeps its own. */
  declare scrollMemory: ScrollMemory;

  constructor() {
    super();
    this.size = "wide";
    this.model = null;
    this.scrollMemory = new ScrollMemory();
  }

  /** The search box, while the finders are drawn (the scene's Escape and focus rules). */
  get searchField(): McSearchField | null {
    return this.renderRoot.querySelector<McModFinders>("mc-mod-finders")?.searchField ?? null;
  }

  /**
   * The native scrollers on screen, the one the pad's stick moves first: the gallery, the grid, the credits, the text. While
   * the settings sheet is open only its own, and under a notice none, as nothing under a modal may move.
   */
  get scrollers(): readonly HTMLElement[] {
    if (this.model?.notice) return [];
    const root = this.renderRoot;
    const sheet = root.querySelector<McModSettingsSheet>("mc-mod-settings-sheet");
    if (sheet) return sheet.scroller ? [sheet.scroller] : [];
    const detail = root.querySelector<McPackDetail>("mc-pack-detail")?.scrollers ?? [];
    const grid = root.querySelector<McPackGrid>("mc-pack-grid")?.scroller ?? null;
    const credits = root.querySelector<McCreatorList>("mc-creator-list")?.scroller ?? null;
    return [...detail, ...[grid, credits].filter((one): one is HTMLElement => one !== null)];
  }

  /**
   * The scroller the stick and the page keys move: the one that holds the control at focus key `key` (the innermost, as
   * `dom/scroll-target.ts` says), else the first of `scrollers` (a pack's page comes first while it overflows).
   */
  scrollerFor(key: string | null): HTMLElement | null {
    const scrollers = this.scrollers;
    return scrollerHolding(key === null ? null : deepFind(this.renderRoot, key), scrollers);
  }

  /**
   * Scrolls by `pixels` (positive down) what the focus route says: the region holding the focused control (`scrollerFor`);
   * where that region cannot move further that way, the pack's page around it, then any other region that can. Does nothing
   * when none can; with the settings sheet open, nothing outside it moves.
   */
  scrollList(key: string | null, pixels: number): void {
    if (pixels === 0) return;
    const scrollers = this.scrollers;
    const chosen = this.scrollerFor(key);
    const page = this.renderRoot.querySelector<McPackDetail>("mc-pack-detail")?.pageScroller ?? null;
    const outer = page && scrollers.includes(page) ? page : null;
    const canMove = (one: HTMLElement): boolean =>
      pixels > 0 ? one.scrollTop + one.clientHeight < one.scrollHeight - 1 : one.scrollTop > 0;
    const next = [chosen, outer, ...scrollers].find((one): one is HTMLElement => one !== null && canMove(one));
    if (next) scrollRegionBy(next, { top: pixels });
  }

  protected override updated(): void {
    this.emitRendered();
  }

  /** What lies behind the settings sheet or a notice can be neither pressed nor read by assistive technology. */
  get #covered(): boolean {
    return Boolean(this.model?.settings || this.model?.notice);
  }

  #browse(browse: BrowseModel) {
    const { body, finders } = browse;
    return html`<div class="browse" ?inert=${this.#covered}>
      <mc-mod-beta-caption
        .size=${this.size}
        .heading=${browse.caption.heading}
        .body=${browse.caption.body}
      ></mc-mod-beta-caption>
      <mc-mod-tabs
        .tabs=${browse.tabs}
        .selected=${browse.selected}
        .toggleLabel=${browse.toggle.label}
        .toggleShown=${browse.toggle.shown}
        .toggleOpen=${browse.toggle.open}
      ></mc-mod-tabs>
      ${browse.offline ? html`<mc-mod-message kind="offline" .text=${browse.offline}></mc-mod-message>` : nothing}
      ${browse.updateBar ? html`<mc-mod-update-bar .size=${this.size} .bar=${browse.updateBar}></mc-mod-update-bar>` : nothing}
      ${
        finders
          ? html`<mc-mod-finders
              .size=${this.size}
              .search=${finders.search}
              .sortLabel=${finders.sortLabel}
              .chips=${finders.chips}
              .clearLabel=${finders.clearLabel}
              .countText=${finders.countText}
            ></mc-mod-finders>`
          : nothing
      }
      ${
        body.kind === "grid"
          ? html`<mc-pack-grid
              .size=${this.size}
              .tiles=${body.tiles}
              .featured=${body.featured ?? null}
              .listId=${body.listId}
              .scrollFrom=${body.scrollFrom}
              .scrollMemory=${this.scrollMemory}
            ></mc-pack-grid>`
          : body.kind === "credits"
            ? html`<mc-creator-list
                .size=${this.size}
                .intro=${body.intro}
                .empty=${body.empty}
                .credits=${body.credits}
                .scrollMemory=${this.scrollMemory}
              ></mc-creator-list>`
            : html`<mc-mod-message .text=${body.text} .retryLabel=${body.retryLabel}></mc-mod-message>`
      }
      ${browse.more ? html`<mc-mod-more-links .more=${browse.more}></mc-mod-more-links>` : nothing}
    </div>`;
  }

  override render() {
    const model = this.model;
    if (!model) return nothing;
    const head = model.header;
    const phone = this.size === "phone";
    return html`<mc-top-bar
        class="header"
        ?inert=${this.#covered}
        ?compact=${phone}
        .heading=${head.heading}
        .backLabel=${head.backLabel}
        .backGlyph=${hintGlyphOf(head.backGlyph)}
        @mc-press=${(event: Event) => {
          // Only the bar's own Back: a control slotted into the bar (About mods) is its own, never Back.
          if (!isBarOwnPress(event)) return;
          event.stopPropagation();
          this.emit({ type: "back" });
        }}
      >
        ${!phone && head.badge ? html`<span slot="title-after" class="badge">${head.badge}</span>` : nothing}
        ${head.installedText ? html`<span slot="end" class="installed">${head.installedText}</span>` : nothing}
        <mc-hint-button
          slot="end"
          class="about"
          data-stop="about"
          data-key="about"
          kind="onInk"
          display
          .label=${head.aboutLabel}
          .glyph=${hintGlyphOf(head.aboutGlyph)}
          @mc-press=${(event: Event) => {
            event.stopPropagation();
            this.emit({ type: "about" });
          }}
        ></mc-hint-button>
      </mc-top-bar>
      ${
        model.detail
          ? html`<mc-pack-detail
              ?inert=${this.#covered}
              .size=${this.size}
              .pack=${model.detail}
              .scrollMemory=${this.scrollMemory}
            ></mc-pack-detail>`
          : model.browse
            ? this.#browse(model.browse)
            : nothing
      }
      ${
        model.settings
          ? html`<mc-mod-settings-sheet
              ?inert=${Boolean(model.notice)}
              .size=${this.size}
              .sheet=${model.settings}
            ></mc-mod-settings-sheet>`
          : nothing
      }
      ${
        model.notice
          ? html`<mc-mod-notice
              .size=${this.size}
              .lines=${model.notice.lines}
              .buttons=${model.notice.buttons}
              .closeGlyph=${model.notice.closeGlyph}
            ></mc-mod-notice>`
          : nothing
      }`;
  }
}

if (!customElements.get("mc-mod-store-page")) {
  customElements.define("mc-mod-store-page", McModStorePage);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-mod-store-page": McModStorePage;
  }
}
