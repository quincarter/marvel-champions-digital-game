import { html, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import "../mc-stats-card/mc-stats-card.js";
import type { StatsCardModel } from "../mc-stats-card/mc-stats-card.types.js";
import { StatsElement } from "../shared/StatsElement.js";
import { McStatsHistoryStyles } from "./mc-stats-history.styles.js";
import type { McStatsHistoryProps, StatsHistoryModel, StatsHistoryVersion } from "./mc-stats-history.types.js";

/**
 * # Stats history
 * A deck's History (#1827): an `mc-dialog` over Your stats with the results of every version together, whether a copy
 * keeps the record of the deck it came from, then each version with the cards that went in and out as pictures.
 * Focus stops: `history-keep`, `history-card:<…>`, `history-showcase:<n>`, `history-close`.
 *
 * @element mc-stats-history
 * @prop model - What to show (`StatsHistoryModel`).
 * @fires mc-player-stats - `history-keep`, `history-showcase`, `card` (a hold on a picture) or `history-close`.
 */
export class McStatsHistory extends StatsElement implements McStatsHistoryProps {
  static override styles = McStatsHistoryStyles;

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: StatsHistoryModel | null;

  constructor() {
    super();
    this.model = null;
  }

  /** The dialog's scrolling body: the pad's stick and paging move it. */
  get scroller(): HTMLElement | null {
    return (
      this.renderRoot.querySelector<HTMLElement & { scroller?: HTMLElement | null }>("mc-dialog")?.scroller ?? null
    );
  }

  #cards(label: string, cards: readonly StatsCardModel[]) {
    if (cards.length === 0) return nothing;
    return html`<div>
      <h4>${label}</h4>
      <div class="strip">
        ${repeat(
          cards,
          (card) => card.key,
          (card) => html`<mc-stats-card .card=${card}></mc-stats-card>`,
        )}
      </div>
    </div>`;
  }

  #version(version: StatsHistoryVersion) {
    const { showcase } = version;
    return html`<section>
      <div class="head">
        <div>
          <h3>${version.title}</h3>
          <p class="result">${version.result}</p>
        </div>
        ${
          showcase
            ? html`<mc-button
                kind="secondary"
                hug
                data-stop=${showcase.stop}
                .label=${showcase.label}
                accessible-label=${showcase.accessibleLabel}
                @mc-press=${(event: Event) => {
                  event.stopPropagation();
                  this.emit(showcase.detail);
                }}
              ></mc-button>`
            : nothing
        }
      </div>
      ${version.notes.map((note) => html`<p>${note}</p>`)}
      <div class="changes">
        ${this.#cards(version.addedLabel, version.added)} ${this.#cards(version.removedLabel, version.removed)}
      </div>
    </section>`;
  }

  override render() {
    const model = this.model;
    if (!model) return nothing;
    const close = (event: Event): void => {
      event.stopPropagation();
      this.emit({ type: "history-close" });
    };
    return html`<mc-dialog .heading=${model.heading} .width=${640} @mc-dialog-dismiss=${close}>
      <div class="content">
        ${model.message === null ? nothing : html`<p role=${model.failed ? "alert" : "status"}>${model.message}</p>`}
        ${model.total === null ? nothing : html`<p class="result">${model.total}</p>`}
        ${
          model.keep
            ? html`<mc-check-row
                wrap
                data-stop="history-keep"
                .name=${model.keep.label}
                .meta=${model.keep.detail}
                ?checked=${model.keep.checked}
                .action=${{ type: "history-keep", keep: !model.keep.checked }}
              ></mc-check-row>`
            : nothing
        }
        ${model.notes.map(
          (note, at) => html`<p role=${model.failed && at === model.notes.length - 1 ? "alert" : nothing}>${note}</p>`,
        )}
        ${repeat(
          model.versions,
          (version) => version.key,
          (version) => this.#version(version),
        )}
      </div>
      <div slot="footer" class="footer">
        <mc-button kind="secondary" data-stop="history-close" .label=${model.close} @mc-press=${close}></mc-button>
      </div>
    </mc-dialog>`;
  }
}
