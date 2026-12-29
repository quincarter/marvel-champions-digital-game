import { html, LitElement, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { repeat } from "lit/directives/repeat.js";
import "../mc-button/mc-button.js";
import "../controls/mc-glyph-hint/mc-glyph-hint.js";
import { glyphLabelShift } from "../controls/mc-glyph-hint/mc-glyph-hint.types.js";
import type { ControlGlyph } from "../../shared/popup.types.js";
import type { CardRef } from "../../shared/card-events.js";
import { tapped } from "../../shared/tapped.js";
import { watchedCard } from "../../shared/watched-card.js";
import { ThemeStyles } from "../../shared/theme.styles.js";
import { layoutScale } from "../../shared/layout-scale.js";
import type { GameLogCard, GameLogLine } from "./mc-game-log.types.js";
import { McGameLogStyles } from "./mc-game-log.styles.js";

/** How far past the list's edge a card name may sit and still count as in view (`#markCue`). */
const CUE_SLACK_PX = 1;
/** How near the bottom counts as at the bottom: sub-pixel scroll positions and the scrollbar's rounding. */
const BOTTOM_SLACK_PX = 6;

/**
 * # Game log
 * The game log's large view (a docked panel beside the table, or the villain phase's own panel): a header with the
 * title and a quiet close button, then every line of the log in a natively scrolling list. It follows the newest line
 * while the reader is at the bottom; scrolled up, an ink "N newer" chip at the foot says how much is below and a tap
 * on it goes back down. Lines far from the screen are skipped by the browser (`content-visibility`), so a log of a few
 * hundred lines stays cheap. The close button, the chip and the card names in the lines are the only controls, and all
 * take a tap only (press and release on them, nothing scrolled between), so a swipe that lifts over them fires nothing.
 *
 * A card name a line prints (`GameLogLine.cards`, issue #1340) is drawn as a link: the mouse over it raises the card
 * hover events, and a tap, a click, a right-click or a hold raises Inspect for it (`shared/card-events.ts`).
 *
 * Every word comes in as a property, already translated.
 *
 * @element mc-game-log
 * @fires mc-activate - `detail.key` is "close" or "action": the close button or the action under the title was tapped.
 * @fires mc-card-hover - The mouse moved onto a card name in a line.
 * @fires mc-card-hover-end - The mouse left it.
 * @fires mc-card-inspect - A card name was tapped, clicked, right-clicked or held.
 */
export class McGameLog extends LitElement {
  static override styles = [ThemeStyles, McGameLogStyles];

  static override properties: PropertyDeclarations = {
    lines: { attribute: false },
    heading: { type: String },
    closeLabel: { type: String },
    actionLabel: { type: String },
    emptyText: { type: String },
    newerLabel: { type: String },
    latestLabel: { type: String },
    statusNames: { attribute: false },
    refSize: { type: Number },
    bodySize: { type: Number },
    closeGlyph: { attribute: false },
    cue: { type: Boolean },
    _behind: { state: true },
    _newer: { state: true },
  };

  declare lines: readonly GameLogLine[];
  /** The header's title (not `title`: that is the element's own tooltip). */
  declare heading: string;
  declare closeLabel: string;
  /** A button across the panel under the title (the last villain phase, on a phone); empty for none. */
  declare actionLabel: string;
  declare emptyText: string;
  /** The chip while reading back: "▼ {count} newer · latest". */
  declare newerLabel: string;
  /** The chip when nothing is below the view: "▼ latest". */
  declare latestLabel: string;
  /** The status chips' words, by status name. */
  declare statusNames: Readonly<Record<string, string>>;
  /** The ref's and the lines' px sizes (the client's `logTypeFor`). */
  declare refSize: number;
  declare bodySize: number;
  /** The key or pad glyph hung on the close button while a keyboard or pad is in use (`dom/control-glyphs.ts`). */
  declare closeGlyph: ControlGlyph | null;
  /**
   * The log has the controller's focus: the newest card name in view is marked (`data-cued`), `moveCue` steps the mark
   * through the names (left and right) and `inspectCued` opens it, so a pad reaches every name.
   */
  declare cue: boolean;
  declare _behind: boolean;
  declare _newer: number;
  #following = true;
  /** The first line in view and how far below the list's top it was, before lines changed under a reader. */
  #place: { readonly id: string; readonly offset: number } | null = null;
  #resize: ResizeObserver | null = null;

  constructor() {
    super();
    this.lines = [];
    this.heading = "";
    this.closeLabel = "";
    this.actionLabel = "";
    this.emptyText = "";
    this.newerLabel = "";
    this.latestLabel = "";
    this.statusNames = {};
    this.refSize = 13;
    this.bodySize = 18;
    this.closeGlyph = null;
    this.cue = false;
    this._behind = false;
    this._newer = 0;
  }

  /** The scrolling list, for the right stick (`scrollBy`) and paging. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector(".scroller");
  }

  /** The close button, for the focus route's rect. */
  get closeButton(): HTMLElement | null {
    return this.renderRoot.querySelector("mc-button.close");
  }

  /** Whether the list follows the newest line (the reader is at the bottom). */
  get following(): boolean {
    return this.#following;
  }

  /**
   * The controller's activate press: back down to the newest line when the "newer" chip is showing (true), else nothing
   * (false), so the press falls through to whatever it does with the log focused.
   */
  jumpToLatest(): boolean {
    if (this.#following) return false;
    this.scrollToLatest();
    return true;
  }

  /** Back down to the newest line, and following it again. */
  scrollToLatest(): void {
    const scroller = this.scroller;
    if (scroller) scroller.scrollTop = scroller.scrollHeight;
    this.#following = true;
    this._behind = false;
    this._newer = 0;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    // A line measured after it first showed (the browser skips far lines until then) must not leave a following list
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
  }

  override firstUpdated(): void {
    this.#observe();
    this.scrollToLatest();
  }

  /**
   * Watches the list (a line measured late) and the scroller itself: its height changes with the panel, the viewport
   * and the "newer" chip appearing, none of which need change the list's size. Observing twice is harmless.
   */
  #observe(): void {
    const list = this.renderRoot.querySelector(".list");
    const scroller = this.renderRoot.querySelector(".scroller");
    if (list) this.#resize?.observe(list);
    if (scroller) this.#resize?.observe(scroller);
  }

  /** Following keeps the newest line in view; reading back only remeasures. Neither changes a size it watches. */
  #onResize(): void {
    if (this.#following) this.scrollToLatest();
    else this.#measure();
  }

  /**
   * Reading back, the place is kept by hand (no scroll anchoring in WebKit): the first line in view and its distance
   * from the top are noted before lines change (new ones at the foot, old ones trimmed from the top) and put back after.
   */
  override willUpdate(changed: PropertyValues): void {
    this.#place = null;
    const scroller = this.scroller;
    if (!changed.has("lines") || !this.hasUpdated || this.#following || !scroller) return;
    for (const line of scroller.querySelectorAll<HTMLElement>(".line")) {
      if (line.offsetTop + line.offsetHeight >= scroller.scrollTop) {
        this.#place = { id: line.dataset.id ?? "", offset: line.offsetTop - scroller.scrollTop };
        return;
      }
    }
  }

  override updated(changed: PropertyValues): void {
    this.#fitTitle();
    this.#markCue();
    if (!changed.has("lines")) return;
    if (this.#following) {
      this.scrollToLatest();
      return;
    }
    const scroller = this.scroller;
    const place = this.#place;
    if (scroller && place) {
      const rows = new Map<string, HTMLElement>();
      for (const line of scroller.querySelectorAll<HTMLElement>(".line")) rows.set(line.dataset.id ?? "", line);
      const kept = rows.get(place.id);
      if (kept) {
        scroller.scrollTop = kept.offsetTop - place.offset;
      } else {
        // The retention limit trimmed the anchor: the nearest line after it that survives (else the first line), at
        // offset 0, so the reader is never thrown into unrelated later history.
        const before = (changed.get("lines") as readonly GameLogLine[] | undefined) ?? [];
        const at = before.findIndex((row) => row.id === place.id);
        const successor = at < 0 ? undefined : before.slice(at + 1).find((row) => rows.has(row.id));
        const target = (successor && rows.get(successor.id)) ?? scroller.querySelector<HTMLElement>(".line");
        if (target) scroller.scrollTop = target.offsetTop;
      }
    }
    this.#measure();
  }

  /** The title shrinks (to a floor) so it never runs under the close button, as Phaser's fitText did. */
  #fitTitle(): void {
    const box = this.renderRoot.querySelector<HTMLElement>("header h2");
    const word = box?.firstElementChild as HTMLElement | null;
    if (!box || !word || box.clientWidth === 0) return;
    word.style.fontSize = "";
    let size = 26;
    while (word.scrollWidth > box.clientWidth && size > 14) {
      size -= 1;
      word.style.fontSize = `${size}px`;
    }
  }

  readonly #onScroll = (): void => {
    this.#measure();
    this.#markCue();
  };

  /** The card name `inspectCued` opens: the one stepped to while in view, else the last wholly in view, or null. */
  get cuedCard(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".card[data-cued]");
  }

  /** The controller's Inspect with the log focused: opens the marked card name (true), or nothing is marked (false). */
  inspectCued(): boolean {
    const link = this.cuedCard;
    if (!link) return false;
    link.click();
    return true;
  }

  /**
   * Steps the mark to the card name before (-1) or after (1) the marked one, scrolling it into view: a controller
   * reaches every name, not only the last in view. False when there is no name that way (or the mark is off).
   */
  moveCue(step: 1 | -1): boolean {
    const scroller = this.scroller;
    if (!scroller || !this.cue) return false;
    const links = [...scroller.querySelectorAll<HTMLElement>(".card")];
    const view = scroller.getBoundingClientRect();
    const cued = this.cuedCard;
    // Nothing marked (no name in view): the nearest name that way, not one at the far end of the log.
    const next = cued
      ? links[links.indexOf(cued) + step]
      : step < 0
        ? links.filter((link) => link.getBoundingClientRect().top < view.top).at(-1)
        : links.find((link) => link.getBoundingClientRect().bottom > view.bottom);
    if (!next) return false;
    this.#chosen = next;
    // Scrolled by the list's own offset rather than `scrollIntoView`, which could shift the layer over the canvas.
    const box = next.getBoundingClientRect();
    const scale = layoutScale(scroller).y;
    if (box.top < view.top) scroller.scrollTop -= (view.top - box.top) / scale;
    else if (box.bottom > view.bottom) scroller.scrollTop += (box.bottom - view.bottom) / scale;
    this.#markCue();
    return true;
  }

  /** The name a step chose: kept marked while it stays in view, dropped once a scroll takes it out. */
  #chosen: HTMLElement | null = null;

  #markCue(): void {
    const scroller = this.scroller;
    if (!scroller) return;
    const links = [...scroller.querySelectorAll<HTMLElement>(".card")];
    for (const link of links) link.removeAttribute("data-cued");
    if (!this.cue) {
      this.#chosen = null;
      return;
    }
    const view = scroller.getBoundingClientRect();
    // A pixel of slack: a name scrolled to the edge can land a fraction past it at a fractional zoom.
    const slack = CUE_SLACK_PX * layoutScale(scroller).y;
    const inView = links.filter((link) => {
      const box = link.getBoundingClientRect();
      return box.top >= view.top - slack && box.bottom <= view.bottom + slack;
    });
    if (this.#chosen && !inView.includes(this.#chosen)) this.#chosen = null;
    (this.#chosen ?? inView.at(-1))?.setAttribute("data-cued", "");
  }

  /** Reads where the reader is: at the bottom follows the newest line; above it shows the chip and how much is below. */
  #measure(): void {
    const scroller = this.scroller;
    if (!scroller) return;
    const below = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
    this.#following = below <= BOTTOM_SLACK_PX;
    this._behind = !this.#following;
    this._newer = this.#following ? 0 : this.#linesBelow(scroller);
  }

  /** How many lines start below the visible part. */
  #linesBelow(scroller: HTMLElement): number {
    const edge = scroller.scrollTop + scroller.clientHeight;
    const lines = scroller.querySelectorAll<HTMLElement>(".line");
    let count = 0;
    for (let index = lines.length - 1; index >= 0; index -= 1) {
      if (lines[index]!.offsetTop < edge) break;
      count += 1;
    }
    return count;
  }

  /** The chip by keyboard (Enter or Space) or a synthesized click (no pointer: `detail` 0); a tap is `tapped`'s. */
  readonly #onChipKey = (event: KeyboardEvent): void => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    this.scrollToLatest();
  };
  readonly #onChipClick = (event: MouseEvent): void => {
    if (event.detail === 0) this.scrollToLatest();
  };

  readonly #press = (): void => this.#activate("close");
  readonly #act = (): void => this.#activate("action");

  #activate(key: "close" | "action"): void {
    this.dispatchEvent(new CustomEvent("mc-activate", { detail: { key }, bubbles: true, composed: true }));
  }

  override render() {
    const glyph = this.closeGlyph;
    return html`<div class="frame" style=${`--ref:${this.refSize}px;--body:${this.bodySize}px`}>
      <header>
        <h2 class="display"><span>${this.heading}</span></h2>
        <div class="close-wrap">
          <mc-button
            class="close"
            kind="quiet"
            style=${`--mc-button-size:var(--mc-small-11, 11px);--mc-label-shift:${glyphLabelShift(glyph ?? undefined)}px`}
            data-stop="close"
            .label=${this.closeLabel}
            ?still=${glyph?.still ?? false}
            @mc-press=${this.#press}
          ></mc-button>
          <div class="close-hit" ${tapped(this.#press)}></div>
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
              @mc-press=${this.#act}
            ></mc-button>`
          : nothing
      }
      <div class="scroller" @scroll=${this.#onScroll}>
        <div class="list">
          ${
            this.lines.length === 0
              ? html`<p class="empty">${this.emptyText}</p>`
              : repeat(
                  this.lines,
                  (line) => line.id,
                  (line) => this.#line(line),
                )
          }
        </div>
      </div>
      ${
        this._behind
          ? html`<button
              class="newer"
              type="button"
              ${tapped(() => this.scrollToLatest())}
              @keydown=${this.#onChipKey}
              @click=${this.#onChipClick}
            >
              ${this._newer > 0 ? this.newerLabel.replace("{count}", String(this._newer)) : this.latestLabel}
            </button>`
          : nothing
      }
    </div>`;
  }

  /** A line's words, with each card name it prints as a link (out-of-range or overlapping spans are left as text). */
  #text(line: GameLogLine) {
    const cards = line.cards;
    if (!cards || cards.length === 0) return line.text;
    const parts: unknown[] = [];
    let at = 0;
    for (const card of cards) {
      if (card.start < at || card.end <= card.start || card.end > line.text.length) continue;
      if (card.start > at) parts.push(line.text.slice(at, card.start));
      parts.push(this.#cardLink(card, line.text.slice(card.start, card.end)));
      at = card.end;
    }
    if (at < line.text.length) parts.push(line.text.slice(at));
    return parts;
  }

  #cardLink(card: GameLogCard, name: string) {
    const ref: CardRef = card.face === undefined ? { cardId: card.cardId } : { cardId: card.cardId, face: card.face };
    const inspect = (): void => {
      this.dispatchEvent(new CustomEvent("mc-card-inspect", { detail: ref, bubbles: true, composed: true }));
    };
    // A button in running text: a span (a <button> is laid out as a box, and a long name would jump whole to the next
    // line) that Tab reaches, Enter and Space press and a screen reader names as a control. No white space round the
    // name: it would show before a full stop.
    // prettier-ignore
    return html`<span
      class="card"
      role="button"
      tabindex="0"
      aria-haspopup="dialog"
      data-card=${card.cardId}
      ${watchedCard(() => ref, { inspect: false })}
      ${tapped(inspect, inspect, { click: true, keyboard: true })}
    >${name}</span>`;
  }

  #line(line: GameLogLine) {
    return html`<article class="line" data-id=${line.id} data-voice=${line.voice}>
      <div class="ref">${line.ref}</div>
      <p class="text">${this.#text(line)}</p>
      ${
        line.tags.length > 0
          ? html`<div class="tags">
              ${line.tags.map(
                (tag) =>
                  html`<span class="tag" data-status=${tag.status} ?data-spent=${tag.spent}
                    >${this.statusNames[tag.status] ?? tag.status}</span
                  >`,
              )}
            </div>`
          : nothing
      }
    </article>`;
  }
}
