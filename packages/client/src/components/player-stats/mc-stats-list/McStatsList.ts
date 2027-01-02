import { html, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ScrollMemory } from "../../../dom/scroll-memory.js";
import { ScrollRegionController } from "../../../dom/scroll-region.controller.js";
import { StatsElement } from "../shared/StatsElement.js";
import "../mc-stats-overview/mc-stats-overview.js";
import "../mc-stats-note/mc-stats-note.js";
import "../mc-stats-row/mc-stats-row.js";
import "../mc-stats-aspects-donut/mc-stats-aspects-donut.js";
import "../mc-stats-aspect-stamps/mc-stats-aspect-stamps.js";
import "../mc-stats-card/mc-stats-card.js";
import "../mc-stats-matchup-shelf/mc-stats-matchup-shelf.js";
import "../mc-stats-matchup-tile/mc-stats-matchup-tile.js";
import "../mc-stats-histogram/mc-stats-histogram.js";
import { McStatsListStyles } from "./mc-stats-list.styles.js";
import { statsEvent } from "../shared/stats-events.types.js";
import type { McStatsListProps, StatsBlock, StatsRowAction } from "./mc-stats-list.types.js";

/** Raised (bubbles, composed) when a strip's "Show more" is pressed: `detail.id` is the strip block's id. */
export const STATS_MORE_OPEN = "mc-stats-more-open";

/**
 * # Stats list
 * One tab's content as a natively scrolling column of blocks: the Overview's tiles, headings, notes, stat rows, the
 * Aspects donut, strips of card pictures, and the Matchups key, shelves and tiles. Each block kind is its own element; this
 * only stacks them. Each tab (each hero on Cards by hero, each Matchups view) keeps its own place: the scroll is kept under
 * the `scrollKey` (the shared `ScrollRegionController`) and put back when the key comes round again.
 *
 * @element mc-stats-list
 * @prop blocks - The blocks in order (`StatsBlock`).
 * @attr scroll-key - The tab's scroll name.
 * @fires mc-player-stats - A row's, card's or shelf's press, passed up from the element that raised it; a deck's
 * buttons.
 */
export class McStatsList extends StatsElement implements McStatsListProps {
  static override styles = McStatsListStyles;

  static override properties: PropertyDeclarations = {
    blocks: { attribute: false },
    scrollKey: { type: String, attribute: "scroll-key" },
  };

  declare blocks: readonly StatsBlock[];
  declare scrollKey: string;
  /** Each tab's (each hero's) place, under its scroll key: this list's own memory, kept as long as the list is. */
  readonly #memory = new ScrollMemory();

  constructor() {
    super();
    this.blocks = [];
    this.scrollKey = "";
    // The shared lifecycle: it remembers the place under the tab's key as the column scrolls, puts it back when the key (or the
    // column element) changes or the list is re-attached, ignores updates that finish after a detach, and says "rendered".
    new ScrollRegionController(this, {
      scroller: () => this.scroller,
      key: () => this.scrollKey,
      memory: () => this.#memory,
      rendered: () => this.emitRendered(),
    });
  }

  /** The scrolling column: the pad's stick and paging move it. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".scroller");
  }

  #row(block: Extract<StatsBlock, { kind: "stat" }>) {
    return html`<mc-stats-row .stop=${`row:${block.id}`} .row=${block.row}></mc-stats-row>`;
  }

  #action(action: StatsRowAction) {
    return html`<mc-button
      class="action"
      kind="secondary"
      wrap
      grow
      data-stop=${action.stop}
      .label=${action.label}
      accessible-label=${action.accessibleLabel}
      @mc-press=${(event: Event) => {
        event.stopPropagation();
        this.dispatchEvent(statsEvent(action.detail));
      }}
    ></mc-button>`;
  }

  #block(block: StatsBlock) {
    switch (block.kind) {
      case "tiles":
        return html`<mc-stats-overview .tiles=${block.tiles}></mc-stats-overview>`;
      case "heading":
        return html`<mc-section-heading label=${block.title}></mc-section-heading>`;
      case "note":
        return html`<mc-stats-note .text=${block.text}></mc-stats-note>`;
      case "stat":
        return block.actions?.length
          ? html`<div class="deck">
              ${this.#row(block)}
              <div class="actions">${block.actions.map((action) => this.#action(action))}</div>
            </div>`
          : this.#row(block);
      case "donut":
        return html`<mc-stats-aspects-donut
          chart-key=${block.chartKey}
          caption=${block.caption}
          .shares=${block.shares}
        ></mc-stats-aspects-donut>`;
      case "aspects":
        return html`<mc-stats-aspect-stamps
          caption=${block.caption}
          .aspects=${block.aspects}
        ></mc-stats-aspect-stamps>`;
      case "cards":
        return html`<div class="strip">
            ${repeat(
              block.cards,
              (card) => card.key,
              (card) => html`<mc-stats-card .card=${card}></mc-stats-card>`,
            )}
          </div>
          ${
            block.more
              ? html`<mc-button
                  class="more"
                  kind="secondary"
                  hug
                  data-stop=${`more:${block.id}`}
                  .label=${block.more.button}
                  @mc-press=${(event: Event) => {
                    event.stopPropagation();
                    this.dispatchEvent(
                      new CustomEvent(STATS_MORE_OPEN, { detail: { id: block.id }, bubbles: true, composed: true }),
                    );
                  }}
                ></mc-button>`
              : nothing
          }`;
      case "legend":
        return html`<mc-stats-matchup-legend .entries=${block.entries}></mc-stats-matchup-legend>`;
      case "shelf":
        return html`<mc-stats-matchup-shelf .shelf=${block.shelf}></mc-stats-matchup-shelf>`;
      case "matchup-tiles":
        return html`<div class="strip tiles">
          ${repeat(
            block.tiles,
            (tile) => tile.column,
            (tile) => html`<mc-stats-matchup-tile .tile=${tile}></mc-stats-matchup-tile>`,
          )}
        </div>`;
    }
  }

  override render() {
    return html`<div class="scroller" data-key="list">
      <div class="blocks">
        ${repeat(
          this.blocks,
          (block) => block.id,
          (block) => this.#block(block),
        )}
      </div>
    </div>`;
  }
}
