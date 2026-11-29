import { html, nothing, type PropertyDeclarations } from "lit";
import { AftermathElement } from "../shared/AftermathElement.js";
import { AftermathTextStyles } from "../shared/aftermath.styles.js";
import type { AftermathComicModel } from "../aftermath.types.js";
import { McAftermathComicStyles } from "./mc-aftermath-comic.styles.js";

/**
 * # Aftermath comic summary
 * The summary of a page-based box: the issue's guided read after the fight. The page's panel for the current beat (the region the beat
 * shows, fitted whole on the ink ground and never cropped), its caption and lines, the fold's own log tags stacked over the art
 * ("ISSUE #2 · WON" and what was logged, never words the tile hard-coded), a dot per beat and the bar with Back and Next. A tap on the
 * page is Next. The last beat's Next leaves for the next issue (or the Market, when the next issue's setup raises one).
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

  override render() {
    const m = this.model;
    if (!m) return nothing;
    const { page } = m;
    const region = page.region;
    const room = { x: Math.max(1, page.width - region.w), y: Math.max(1, page.height - region.h) };
    this.style.setProperty("--region-ratio", `${region.w} / ${region.h}`);
    this.style.setProperty("--bg-width", `${(page.width / region.w) * 100}%`);
    this.style.setProperty("--bg-height", `${(page.height / region.h) * 100}%`);
    this.style.setProperty("--bg-x", `${(region.x / room.x) * 100}%`);
    this.style.setProperty("--bg-y", `${(region.y / room.y) * 100}%`);
    this.style.setProperty(
      "--bg-image",
      page.picture?.src ? `url("${page.picture.src.replace(/"/g, "%22")}")` : "none",
    );
    return html`<header class="head">
        <div class="titles">
          <span class="label kicker">${m.kicker}</span>
          <span class="display title">${m.title.toLocaleUpperCase()}</span>
          ${m.credit ? html`<span class="label credit">${m.credit}</span>` : nothing}
        </div>
        <span class="label counter">${m.counter}</span>
      </header>
      <div class="stage" data-action="stage">
        <div class="frame" role="img" aria-label=${m.caption ?? m.title}></div>
        <div class="tags">
          <mc-stamp tone="caution" .label=${m.won}></mc-stamp>
          ${m.tags.map((tag) => html`<mc-stamp tone="outline" ?data-each=${tag.each} .label=${tag.text}></mc-stamp>`)}
        </div>
        ${
          m.caption || m.lines.length > 0
            ? html`<div class="words">
                ${m.caption ? html`<p class="caption">${m.caption}</p>` : nothing}
                ${m.lines.map(
                  (line) =>
                    html`<p class="line">
                      ${line.speaker ? html`<span class="label speaker">${line.speaker}</span>` : nothing}${line.text}
                    </p>`,
                )}
              </div>`
            : nothing
        }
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
