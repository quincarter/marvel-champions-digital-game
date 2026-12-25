import { html, nothing, type PropertyDeclarations } from "lit";
import { AftermathElement } from "../shared/AftermathElement.js";
import { AftermathTextStyles } from "../shared/aftermath.styles.js";
import type { AftermathComicModel } from "../aftermath.types.js";
import { McAftermathComicStyles } from "./mc-aftermath-comic.styles.js";

/**
 * # Aftermath comic summary
 * The summary of a page-based box: the issue's guided read after the fight. The page and its camera are the Phaser reader's, drawn
 * behind this element into its transparent stage (the scene reads `stage`); this draws the header, the fold's own log tags stacked
 * over the art ("ISSUE #2 · WON" and what was logged, never words the tile hard-coded), a dot per beat and the bar with Back and
 * Next. A tap on the stage is Next. The last beat's Next leaves for the next issue (or the Market, when the next issue's setup raises
 * one).
 *
 * @element mc-aftermath-comic
 * @prop model - `AftermathComicModel`.
 * @attr phone - A phone's smaller header and bar.
 * @fires mc-aftermath - `{ type: "comic", step }` for a step, `{ type: "next" }` from the last beat.
 */
export class McAftermathComic extends AftermathElement {
  static override styles = [AftermathTextStyles, McAftermathComicStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    phone: { type: Boolean, reflect: true },
  };

  declare model: AftermathComicModel | null;
  declare phone: boolean;

  constructor() {
    super();
    this.model = null;
    this.phone = false;
  }

  protected override act(action: string): void {
    if (action === "stage") this.#advance();
  }

  #advance(): void {
    const dots = this.model?.dots;
    const last = dots ? dots.current >= dots.total - 1 : true;
    this.emit(last ? { type: "next" } : { type: "comic", step: "next" });
  }

  /** The transparent stage the Phaser reader draws the page into: the scene reads its rect. */
  get stage(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".stage");
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<header class="head">
        <div class="titles">
          <span class="label kicker">${m.kicker}</span>
          <span class="display title">${m.title.toLocaleUpperCase()}</span>
          ${m.credit ? html`<span class="label credit">${m.credit}</span>` : nothing}
        </div>
        <span class="label counter">${m.counter}</span>
      </header>
      <div class="stage" data-action="stage" role="img" aria-label=${m.stageLabel} ?data-caption=${m.hasCaption}>
        <div class="tags mc-enter-rows">
          <mc-stamp tone="caution" .label=${m.won}></mc-stamp>
          ${m.tags.map((tag) => html`<mc-stamp tone="outline" ?data-each=${tag.each} .label=${tag.text}></mc-stamp>`)}
        </div>
      </div>
      ${
        m.dots.total > 1
          ? html`<div class="dots" aria-hidden="true">
              ${Array.from({ length: m.dots.total }, (_, index) => html`<span class="dot" ?data-on=${index === m.dots.current}></span>`)}
            </div>`
          : nothing
      }
      <div class="bar">
        ${
          m.back
            ? html`<mc-button
                class="back"
                kind="onInk"
                data-stop="back"
                .label=${m.back.label}
                @mc-press=${(event: Event) => {
                  event.stopPropagation();
                  this.emit({ type: "comic", step: "back" });
                }}
              ></mc-button>`
            : nothing
        }
        <mc-hint-button
          class="next"
          kind="primary"
          display
          data-stop="next"
          .label=${m.next.label.toLocaleUpperCase()}
          .glyph=${m.next.glyph}
          @mc-press=${(event: Event) => {
            event.stopPropagation();
            this.#advance();
          }}
        ></mc-hint-button>
      </div>`;
  }
}
