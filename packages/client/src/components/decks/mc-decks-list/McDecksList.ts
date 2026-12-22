import { html, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { KeyedScroll } from "../../../dom/keyed-scroll.js";
import { layoutScale } from "../../../dom/scroll-geometry.js";
import { DecksElement } from "../shared/DecksElement.js";
import { DecksSharedStyles } from "../shared/decks-shared.styles.js";
import type { DecksListModel } from "../decks.types.js";
import type { McDecksImportBox } from "../mc-decks-import-box/McDecksImportBox.js";
import "../mc-decks-import-box/mc-decks-import-box.js";
import "../mc-decks-list-filters/mc-decks-list-filters.js";
import { McDecksListStyles } from "./mc-decks-list.styles.js";

/** A pick or an inspect of a listed row, as `mc-deck-row` raises it. */
type RowEvent = CustomEvent<{ readonly deckId: string }>;

/**
 * # Decks list
 * The "Your decks" section: the heading with "+ New deck" on its rule, the status banner, the search and filters, the deck
 * rows (`mc-deck-row`, the listing look: one native scroller that takes every pixel the rest leaves) and the Import / Export
 * box pinned under it. A tap on a row selects its deck, a hold or Inspect inspects it. A `reveal` scrolls a deck into view
 * once, and a changed `topKey` scrolls the list to its top (both through `KeyedScroll`: a reveal still waiting for its frame is dropped by a later reset, and only this list's scroller moves).
 *
 * Focus stops: `new-deck` and every stop of its children (`deck-search`, `filters-toggle`, `deck-chip:<id>`, `deck:<deck id>`,
 * the import box's).
 *
 * @element mc-decks-list
 * @prop model - The section (`DecksListModel`).
 * @fires mc-decks - `deck` (`press` / `inspect`), `action` `new-deck`, and its children's events as they bubble.
 */
export class McDecksList extends DecksElement {
  static override styles = [DecksSharedStyles, McDecksListStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: DecksListModel | null;
  readonly #scroll = new KeyedScroll(this);
  /** Which Import / Export field was open at the last draw, so one that just opened is brought into view once. */
  #ioOpen: string | null = null;

  constructor() {
    super();
    this.model = null;
  }

  /** The element that scrolls the rows (the pad's stick and paging scroll it). */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".scroll");
  }

  protected override updated(changed: PropertyValues): void {
    const model = this.model;
    const scroller = this.scroller;
    if (!model || !scroller) {
      // Nothing to scroll: a reveal still waiting for its frame has nothing to act on.
      this.#scroll.cancel();
      return;
    }
    if (!changed.has("model")) return;
    this.#revealOpenedField(model.io.open);
    const reveal = model.reveal;
    this.#scroll.apply({
      scroller,
      resetKey: model.topKey,
      // The row is one child render behind this element: it is asked for once the frame has come.
      reveal: reveal
        ? {
            key: reveal.key,
            find: () =>
              [...this.renderRoot.querySelectorAll<HTMLElement>("mc-deck-row")].find(
                (candidate) => candidate.dataset.deckId === reveal.deckId,
              ) ?? null,
          }
        : null,
    });
  }

  /**
   * On a short screen (a phone on its side) the list cannot fit its rows' floor and an open Import / Export field, so the
   * section itself scrolls (#1120). A field that just opened is scrolled into view within the section, never past it.
   */
  #revealOpenedField(open: string | null): void {
    const opened = open !== null && open !== this.#ioOpen;
    this.#ioOpen = open;
    if (!opened) return;
    const box = this.renderRoot.querySelector<McDecksImportBox>(".io");
    if (!box) return;
    // The box draws its new field after this section's own update: measure once it has.
    void box.updateComplete.then(() => {
      const below = box.getBoundingClientRect().bottom - this.getBoundingClientRect().bottom;
      if (below > 0) this.scrollTop += below / layoutScale(this).y;
    });
  }

  #row(event: RowEvent, via: "press" | "inspect"): void {
    event.stopPropagation();
    this.emit({ type: "deck", deckId: event.detail.deckId, via });
  }

  override render() {
    const list = this.model;
    if (!list) return nothing;
    return html`<div class="head heading">
        <h2>${list.heading}</h2>
        <span class="rule"></span>
        <div class="new">
          ${this.button({ action: "new-deck", label: list.newDeckLabel }, { kind: "secondary", hug: true, size: 11 })}
        </div>
      </div>
      ${
        list.status
          ? html`<p class="status" data-tone=${list.status.tone} role="status">
              <span aria-hidden="true">${list.status.tone === "error" ? "✕" : "✓"}</span>
              <span>${list.status.text}</span>
            </p>`
          : nothing
      }
      <mc-decks-list-filters
        class="filters"
        .model=${{
          search: list.search,
          filtersLabel: list.filtersLabel,
          filtersOpen: list.filtersOpen,
          chips: list.chips,
        }}
      ></mc-decks-list-filters>
      <div class="scroll" data-key="deck-list" style=${`--mc-deck-row-height:${list.rowHeight}px`}>
        ${repeat(
          list.rows,
          (row) => row.deckId,
          (row) =>
            html`<mc-deck-row
              class="row"
              data-deck-id=${row.deckId}
              data-key=${`row:${row.deckId}`}
              .model=${row}
              @mc-deck-pick=${(event: RowEvent) => this.#row(event, "press")}
              @mc-deck-inspect=${(event: RowEvent) => this.#row(event, "inspect")}
            ></mc-deck-row>`,
        )}
        ${list.empty ? html`<p class="empty">${list.empty}</p>` : nothing}
      </div>
      <mc-decks-import-box class="io" .model=${list.io}></mc-decks-import-box>`;
  }
}
