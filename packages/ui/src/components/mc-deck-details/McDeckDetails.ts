import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { watchCard } from "../../shared/card-events.js";
import { fitTextWithin } from "../../shared/fit-text.js";
import { ThemeStyles } from "../../shared/theme.styles.js";
import "../mc-action-bar/mc-action-bar.js";
import "../mc-bar-chart/mc-bar-chart.js";
import "../mc-button/mc-button.js";
import "../mc-line-list/mc-line-list.js";
import "../mc-picture-tile/mc-picture-tile.js";
import "../mc-section-header/mc-section-header.js";
import "../mc-stat-tiles/mc-stat-tiles.js";
import { McDeckDetailsStyles } from "./mc-deck-details.styles.js";
import type { DeckDetailsAction, DeckDetailsModel } from "./mc-deck-details.types.js";

/**
 * # Deck details
 * One deck's panel: a framed body that scrolls (the hero's picture, its names and standing in words, a cost chart,
 * boxed counts and the cards by group) over a footer of "Use this deck", "Edit deck" and "Close". Built from
 * `mc-picture-tile`, `mc-section-header`, `mc-bar-chart`, `mc-stat-tiles`, `mc-line-list`, `mc-action-bar` and `mc-button`.
 * Layout is CSS: the panel fills its parent, the body takes the height the footer leaves, the picture keeps a ratio and
 * the counts wrap. The three buttons are focus stops (`panel:use`, `panel:edit`, `panel:close`) and raise `mc-activate`
 * with the same key (a dimmed one still does, so the screen can say why). The hero picture and every card line raise the
 * card hover and Inspect events (`watchCard`).
 *
 * @element mc-deck-details
 * @fires mc-activate - `detail.key`.
 */
export class McDeckDetails extends LitElement {
  static override styles = [ThemeStyles, McDeckDetailsStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: DeckDetailsModel | null;
  #unwatch: (() => void) | null = null;

  constructor() {
    super();
    this.model = null;
  }

  /** The element that scrolls. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector(".body");
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#unwatch?.();
    this.#unwatch = null;
  }

  override updated(): void {
    fitTextWithin(this.renderRoot);
    const art = this.renderRoot.querySelector<HTMLElement>(".art");
    // Bound once: `render` keeps the same picture box for the life of the panel.
    if (art && !this.#unwatch) {
      this.#unwatch = watchCard(art, () => {
        const cardId = this.model?.cardId;
        const printing = this.model?.identityPrinting;
        return cardId ? { cardId, face: printing ? { kind: "hero", printing } : { kind: "hero" } } : null;
      });
    }
  }

  #button(key: string, action: DeckDetailsAction, wide = false) {
    return html`<mc-button
      data-stop=${key}
      ?data-wide=${wide}
      kind=${action.look}
      .label=${action.label}
      ?disabled=${action.disabled !== undefined}
      ?pressable=${action.disabled !== undefined}
      .reason=${typeof action.disabled === "string" ? action.disabled : ""}
      @mc-press=${(event: Event) => {
        event.stopPropagation();
        this.dispatchEvent(new CustomEvent("mc-activate", { detail: { key }, bubbles: true, composed: true }));
      }}
    ></mc-button>`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<div class="body scroller">
        <div class="art"><mc-picture-tile .picture=${m.picture}></mc-picture-tile></div>
        <div class="title">${m.title}</div>
        <div class="who" data-fit>${m.who}</div>
        <div class="counts" data-fit>${m.counts}</div>
        ${m.status ? html`<div class="status">${m.status}</div>` : nothing}
        ${m.missing ? html`<div class="missing">${m.missing}</div>` : nothing}
        <div class="gap"></div>
        <mc-section-header level="caption" .rule=${false} .label=${m.statsHeading}></mc-section-header>
        <mc-bar-chart .bars=${m.bars}></mc-bar-chart>
        <mc-stat-tiles .tiles=${m.tiles}></mc-stat-tiles>
        <div class="end"></div>
        <mc-section-header level="caption" .rule=${false} .label=${m.cardsHeading}></mc-section-header>
        <mc-line-list .groups=${m.groups}></mc-line-list>
        <div class="end"></div>
      </div>
      <mc-action-bar>
        ${this.#button("panel:use", m.use, true)} ${m.edit ? this.#button("panel:edit", m.edit) : nothing}
        ${this.#button("panel:close", m.close, m.edit === null)}
      </mc-action-bar>`;
  }
}
