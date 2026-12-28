import { html, LitElement, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { repeat } from "lit/directives/repeat.js";
import type { CardRef } from "../../shared/card-events.js";
import type { ControlGlyph } from "../../shared/popup.types.js";
import { tapped } from "../../shared/tapped.js";
import { ThemeStyles } from "../../shared/theme.styles.js";
import { McTableLogStyles } from "./mc-table-log.styles.js";
import type { TableLogAct, TableLogFilter, TableLogGroup, TableLogRow, TableLogWords } from "./mc-table-log.types.js";
import { ENTER_MS, POP_MS, STAGGER_MS, STAGGERED, tableLogNews, type TableLogNews } from "./table-log-motion.js";
import { TableLogCue } from "./table-log-cue.js";
import { PRESS, tableLogRow, type TableLogRowActions } from "./table-log-row.js";

const FILTERS: readonly TableLogFilter[] = ["all", "damage", "threat", "cards"];
/** How near the bottom counts as at the bottom: sub-pixel scroll positions and the scrollbar's rounding. */
const BOTTOM_SLACK_PX = 6;

const NO_WORDS: TableLogWords = {
  heading: "",
  close: "",
  empty: "",
  emptyFilter: "",
  newer: "",
  latest: "",
  undo: "",
  filters: { all: "", damage: "", threat: "", cards: "" },
  filtersLabel: "",
  statusNames: {},
};

/** The reader's place: the first heading or row in view, how far below the top it was, and what came after it. */
interface Place {
  readonly offset: number;
  readonly keys: readonly string[];
}

/**
 * # Table log
 * The game log of the table layouts (issue #659): a title and a close button, four filters, then every beat of the game
 * under its round's heading, each with a picture, its words, the number it moved and, where it can be taken back, an undo
 * button. It follows the newest row while the reader is at the bottom; scrolled up, an ink chip at the foot says how
 * much is below. Rows that arrive while it follows slide in. Every word comes in as a property, already translated.
 *
 * With `cue` on (a controller has the log) one control is marked `data-cued`: by default the last one wholly in view.
 * `moveCueRow` steps it up and down the rows, `moveCue` left and right, and `inspectCued` presses it.
 *
 * @element mc-table-log
 * @fires mc-table-log - `TableLogAct`: close, the action under the title, or a row's undo.
 * @fires mc-card-hover - The mouse moved onto a picture or a card name.
 * @fires mc-card-hover-end - The mouse left it.
 * @fires mc-card-inspect - A picture or a card name was tapped, clicked, right-clicked or held.
 */
export class McTableLog extends LitElement {
  static override styles = [...ThemeStyles, McTableLogStyles];

  static override properties: PropertyDeclarations = {
    groups: { attribute: false },
    words: { attribute: false },
    actionLabel: { type: String },
    closeGlyph: { attribute: false },
    mode: { type: String, reflect: true },
    cue: { type: Boolean },
    filter: { type: String },
    still: { type: Boolean, reflect: true },
    _behind: { state: true },
    _newer: { state: true },
  };

  declare groups: readonly TableLogGroup[];
  declare words: TableLogWords;
  /** A button across the panel under the title; empty for none. */
  declare actionLabel: string;
  declare closeGlyph: ControlGlyph | null;
  declare mode: "dock" | "phone";
  declare cue: boolean;
  declare filter: TableLogFilter;
  /** The game's Reduced motion setting: nothing moves (the system's own setting is read in CSS). */
  declare still: boolean;
  declare _behind: boolean;
  declare _newer: number;

  #following = true;
  #place: Place | null = null;
  #news: TableLogNews | null = null;
  #resize: ResizeObserver | null = null;
  /** The list's box and how far down it was when last looked at, to tell the player's scrolling from the browser's. */
  #box = "";
  #at = 0;
  readonly #cue: TableLogCue;
  /** Elements mid-animation and the timer that takes each one's class off again. */
  readonly #moving = new Map<HTMLElement, { name: string; timer: ReturnType<typeof setTimeout> }>();

  readonly #actions: TableLogRowActions = {
    inspect: (card: CardRef) =>
      this.dispatchEvent(new CustomEvent("mc-card-inspect", { detail: card, bubbles: true, composed: true })),
    undo: (key: string) => this.#send({ type: "undo", key }),
  };

  constructor() {
    super();
    this.groups = [];
    this.words = NO_WORDS;
    this.actionLabel = "";
    this.closeGlyph = null;
    this.mode = "dock";
    this.cue = false;
    this.filter = "all";
    this.still = false;
    this._behind = false;
    this._newer = 0;
    // Getters read the element as it is at each step.
    const root = (): ParentNode => this.renderRoot;
    const on = (): boolean => this.cue;
    const scroller = (): HTMLElement | null => this.scroller;
    this.#cue = new TableLogCue({
      get root() {
        return root();
      },
      get on() {
        return on();
      },
      get scroller() {
        return scroller();
      },
      get pressed() {
        return root().querySelector<HTMLElement>('.filter[aria-pressed="true"]');
      },
    });
  }

  /** The scrolling list, for the right stick (`scrollBy`) and paging. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector(".scroller");
  }

  /** The close button, for the focus route's rect. */
  get closeButton(): HTMLElement | null {
    return this.renderRoot.querySelector("button.close");
  }

  /** Whether the list follows the newest row (the reader is at the bottom). */
  get following(): boolean {
    return this.#following;
  }

  /** The marked control, or null. */
  get cuedCard(): HTMLElement | null {
    return this.#cue.marked;
  }

  /** Back down to the newest row when the chip is showing (true), else nothing (false). */
  jumpToLatest(): boolean {
    if (this.#following) return false;
    this.scrollToLatest();
    return true;
  }

  /** Back down to the newest row, and following it again. */
  scrollToLatest(): void {
    const scroller = this.scroller;
    if (scroller) scroller.scrollTop = scroller.scrollHeight;
    this.#look();
    this.#following = true;
    this._behind = false;
    this._newer = 0;
  }

  /** Presses the marked control (true): a filter selects, undo goes back, a card opens. False when nothing is marked. */
  inspectCued(): boolean {
    const cued = this.cuedCard;
    if (!cued) return false;
    cued.click();
    return true;
  }

  /**
   * Steps the mark sideways: along a row's picture, card names and undo; left past the first goes up to the filters, and
   * right past the last filter comes back. False when there is nothing that way.
   */
  moveCue(step: 1 | -1): boolean {
    return this.#cue.sideways(step);
  }

  /**
   * Steps the mark up or down: to the nearest control in the row above or below, scrolled into view, and from the first
   * row up to the filters. False when there is nothing that way, so the scene can leave the log.
   */
  moveCueRow(step: 1 | -1): boolean {
    return this.#cue.vertical(step);
  }

  override connectedCallback(): void {
    super.connectedCallback();
    // A row measured after it first showed (the browser skips far rows until then) must not leave a following list
    // above the bottom.
    if (typeof ResizeObserver !== "undefined") {
      this.#resize = new ResizeObserver(() => this.#onResize());
      this.#observe();
    }
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#resize?.disconnect();
    this.#resize = null;
    // An animation class left on would play again when the panel comes back.
    for (const element of [...this.#moving.keys()]) this.#settle(element);
  }

  override firstUpdated(): void {
    this.#observe();
    this.scrollToLatest();
  }

  override willUpdate(changed: PropertyValues): void {
    this.#place = null;
    this.#news = null;
    if (!this.hasUpdated || changed.has("filter")) return;
    const before = changed.get("groups") as readonly TableLogGroup[] | undefined;
    const spoken = changed.get("words") as TableLogWords | undefined;
    // The client may hand a fresh words object with every log: only other words are a change of language.
    const retold = spoken !== undefined && JSON.stringify(spoken) !== JSON.stringify(this.words);
    if (before && !retold && !this.still) this.#news = tableLogNews(before, this.groups);
    const scroller = this.scroller;
    if (!(before || retold) || this.#following || !scroller) return;
    const items = this.#items(scroller);
    const first = items.findIndex((item) => item.offsetTop + item.offsetHeight > scroller.scrollTop);
    if (first < 0) return;
    this.#place = {
      offset: items[first]!.offsetTop - scroller.scrollTop,
      keys: items.slice(first).map((item) => item.dataset.id ?? ""),
    };
  }

  override updated(changed: PropertyValues): void {
    if (changed.has("filter") && changed.get("filter") !== undefined) {
      this.scrollToLatest();
      const list = this.renderRoot.querySelector<HTMLElement>(".list");
      if (list && !this.still) this.#play(list, "swap", ENTER_MS);
    } else if (changed.has("groups") || changed.has("words")) {
      if (this.#following) {
        this.#enter();
        this.scrollToLatest();
      } else {
        this.#restorePlace();
        this.#measure();
      }
    }
    this.#cue.mark();
  }

  /** Starts the entrances of the rows that just arrived and the pops of the numbers that changed. */
  #enter(): void {
    const news = this.#news;
    const scroller = this.scroller;
    if (!news || !scroller) return;
    const rows = new Map<string, HTMLElement>();
    for (const row of scroller.querySelectorAll<HTMLElement>(".row")) rows.set(row.dataset.id ?? "", row);
    const arrived = news.arrived.flatMap((id) => rows.get(id) ?? []);
    arrived.forEach((row, index) => {
      const delay = Math.min(index, STAGGERED - 1) * STAGGER_MS;
      this.#play(row, "enter", delay + ENTER_MS + POP_MS, delay);
    });
    for (const id of news.renumbered) {
      const amount = rows.get(id)?.querySelector<HTMLElement>(".amount");
      if (amount) this.#play(amount, "pop", POP_MS);
    }
  }

  /** Puts an animation class on `element` for `ms` after `delay`. */
  #play(element: HTMLElement, name: string, ms: number, delay = 0): void {
    this.#settle(element);
    element.style.setProperty("--table-log-delay", `${delay}ms`);
    element.classList.add(name);
    this.#moving.set(element, { name, timer: setTimeout(() => this.#settle(element), delay + ms) });
  }

  #settle(element: HTMLElement): void {
    const moving = this.#moving.get(element);
    if (!moving) return;
    clearTimeout(moving.timer);
    element.classList.remove(moving.name);
    element.style.removeProperty("--table-log-delay");
    this.#moving.delete(element);
  }

  #observe(): void {
    const list = this.renderRoot.querySelector(".list");
    const scroller = this.scroller;
    if (list) this.#resize?.observe(list);
    if (scroller) this.#resize?.observe(scroller);
  }

  #onResize(): void {
    if (this.#following) this.scrollToLatest();
    else this.#measure();
  }

  /** The headings and rows, in the order they are drawn. */
  #items(scroller: HTMLElement): HTMLElement[] {
    return [...scroller.querySelectorAll<HTMLElement>(".heading, .row")];
  }

  /**
   * No scroll anchoring in WebKit, so the place is put back by hand. If the anchor was trimmed away, the first thing that
   * came after it and survives goes to the top. If nothing after it does, that move and all after it were taken back: the
   * newest row left is where the game is now.
   */
  #restorePlace(): void {
    const scroller = this.scroller;
    const place = this.#place;
    if (!scroller || !place) return;
    const items = this.#items(scroller);
    const byKey = new Map(items.map((item) => [item.dataset.id ?? "", item]));
    const [anchor = "", ...later] = place.keys;
    const kept = byKey.get(anchor);
    if (kept) {
      scroller.scrollTop = kept.offsetTop - place.offset;
      return;
    }
    const survivor = later.find((key) => byKey.has(key));
    const target = survivor === undefined ? undefined : byKey.get(survivor);
    if (target) scroller.scrollTop = target.offsetTop;
    else this.scrollToLatest();
  }

  readonly #onScroll = (): void => {
    // A phone turned, or a row getting its true height as it is first shown, scrolls the list or leaves it short of the
    // bottom before any new size is reported. Only a scroll up is the player leaving the newest row.
    const moved = this.#box !== this.#boxNow() || (this.scroller?.scrollTop ?? 0) >= this.#at;
    if (this.#following && moved) this.scrollToLatest();
    else this.#measure();
    this.#cue.mark();
  };

  #look(): void {
    this.#box = this.#boxNow();
    this.#at = this.scroller?.scrollTop ?? 0;
  }

  #boxNow(): string {
    return `${this.scroller?.clientWidth}x${this.scroller?.clientHeight}`;
  }

  /** At the bottom follows the newest row; above it shows the chip and how much is below. */
  #measure(): void {
    const scroller = this.scroller;
    if (!scroller) return;
    this.#look();
    const below = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
    this.#following = below <= BOTTOM_SLACK_PX;
    this._behind = !this.#following;
    const edge = scroller.scrollTop + scroller.clientHeight;
    this._newer = this.#following
      ? 0
      : [...scroller.querySelectorAll<HTMLElement>(".row")].filter((row) => row.offsetTop >= edge).length;
  }

  #send(act: TableLogAct): void {
    this.dispatchEvent(new CustomEvent("mc-table-log", { detail: act, bubbles: true, composed: true }));
  }

  readonly #close = (): void => this.#send({ type: "close" });
  readonly #act = (): void => this.#send({ type: "action" });

  override render() {
    const words = this.words;
    const glyph = this.closeGlyph;
    // A glyph hung to the close button's left keeps the title out from under it.
    const room = glyph?.place === "left" && glyph.width !== undefined ? glyph.width + 6 : 0;
    return html`<div class="frame">
      <header>
        <h2>${words.heading}</h2>
        <div class="close-wrap" style=${`margin-left:${room}px`}>
          <button
            class="close"
            type="button"
            data-stop="close"
            aria-label=${words.close}
            ${tapped(this.#close, undefined, PRESS)}
          >
            <span aria-hidden="true">✕</span>
          </button>
          <mc-glyph-hint .glyph=${glyph}></mc-glyph-hint>
        </div>
      </header>
      ${
        this.actionLabel
          ? html`<mc-button
              class="action"
              kind="secondary"
              data-stop="action"
              .label=${this.actionLabel}
              ?still=${this.still}
              @mc-press=${this.#act}
            ></mc-button>`
          : nothing
      }
      <div class="filters" role="group" aria-label=${words.filtersLabel}>
        ${FILTERS.map(
          (name) =>
            html`<button
              class="filter"
              type="button"
              data-stop=${`filter:${name}`}
              aria-pressed=${this.filter === name ? "true" : "false"}
              ${tapped(() => (this.filter = name), undefined, PRESS)}
            >
              <span>${words.filters[name]}</span>
            </button>`,
        )}
      </div>
      <div class="scroller" @scroll=${this.#onScroll}>
        <div class="list">${this.#list()}</div>
      </div>
      ${
        this._behind
          ? html`<button class="newer" type="button" ${tapped(() => this.scrollToLatest(), undefined, PRESS)}>
              ${this._newer > 0 ? words.newer.replace("{count}", String(this._newer)) : words.latest}
            </button>`
          : nothing
      }
    </div>`;
  }

  /** The groups the filter keeps anything of, or the word for an empty log or an empty filter. */
  #list() {
    const filter = this.filter;
    const keeps = (row: TableLogRow): boolean => filter === "all" || row.kinds.includes(filter);
    const shown = this.groups
      .map((group) => ({ ...group, rows: group.rows.filter(keeps) }))
      .filter((group) => group.rows.length > 0);
    if (shown.length === 0) {
      const empty = this.groups.every((group) => group.rows.length === 0);
      return html`<p class="empty">${empty ? this.words.empty : this.words.emptyFilter}</p>`;
    }
    return repeat(
      shown,
      (group) => group.id,
      (group) =>
        html`<section>
          <h3 class="heading" data-id=${`heading:${group.id}`}>${group.heading}</h3>
          ${repeat(
            group.rows,
            (row) => row.id,
            (row) => tableLogRow(row, this.words, this.#actions),
          )}
        </section>`,
    );
  }
}
