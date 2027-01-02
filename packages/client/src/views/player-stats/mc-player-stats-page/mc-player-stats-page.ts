/**
 * Your stats, the page: only composes. The header (Back, the title, the You / Everyone switch), the tab row, the controls
 * under it (filters, Matchups chips, steppers, Share), then the body: a tab's list (with the Focus view's side list beside
 * it), the Matchups heat or stamp grid, or a word while the saves are read. Each part is its own element in
 * `components/player-stats/`; this file registers them once (shared `@mc/ui` elements are defined by the ui entry) and
 * holds nothing of its own.
 *
 * In: `model` (`StatsPageModel`) and `mode`. Out: `mc-player-stats` (`StatsEventDetail`) from the parts, `mc-image-error`
 * and the card hover and Inspect events from the card pictures, and `mc-player-stats-rendered` when a part drew.
 */
import { html, LitElement, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { ThemeStyles } from "@mc/ui";
import { isBarOwnPress } from "../../../dom/top-bar-press.js";
import type { StatsMode } from "../../../components/player-stats/shared/stats-events.types.js";
import "../../../components/player-stats/mc-stats-assign/mc-stats-assign.js";
import "../../../components/player-stats/mc-stats-history/mc-stats-history.js";
import "../../../components/player-stats/mc-stats-credited/mc-stats-credited.js";
import "../../../components/player-stats/mc-stats-matchup-legend/mc-stats-matchup-legend.js";
import "../../../components/player-stats/mc-stats-source-switch/mc-stats-source-switch.js";
import { hintGlyphOf } from "../../../dom/hint-glyph.js";
import {
  STATS_MORE_CHANGED,
  STATS_RENDERED,
  statsEvent,
} from "../../../components/player-stats/shared/stats-events.types.js";
import "../../../components/player-stats/mc-stats-histogram/mc-stats-histogram.js";
import type { StatsMoreModel } from "../../../components/player-stats/mc-stats-histogram/mc-stats-histogram.types.js";
import "../../../components/player-stats/mc-stats-tabs/mc-stats-tabs.js";
import "../../../components/sync/mc-sync-chip/mc-sync-chip.js";
import "../../../components/player-stats/mc-stats-controls/mc-stats-controls.js";
import "../../../components/player-stats/mc-stats-list/mc-stats-list.js";
import "../../../components/player-stats/mc-stats-matchup-side/mc-stats-matchup-side.js";
import "../../../components/player-stats/mc-stats-matchup-grid/mc-stats-matchup-grid.js";
import { McPlayerStatsPageStyles } from "./mc-player-stats-page.styles.js";
import { StatsResponsiveStyles } from "./responsive.styles.js";
import type { McPlayerStatsPageProps, StatsBody, StatsPageModel } from "./mc-player-stats-page.types.js";
import type { McStatsList } from "../../../components/player-stats/mc-stats-list/McStatsList.js";
import type { McStatsMatchupGrid } from "../../../components/player-stats/mc-stats-matchup-grid/McStatsMatchupGrid.js";

export class McPlayerStatsPage extends LitElement implements McPlayerStatsPageProps {
  static override styles = [ThemeStyles, McPlayerStatsPageStyles, StatsResponsiveStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    mode: { type: String, reflect: true },
    moreId: { state: true },
  };

  declare model: StatsPageModel | null;
  declare mode: StatsMode;
  /** The strip whose "Show more" popup is open (its block id), or null (#1135). */
  declare moreId: string | null;

  constructor() {
    super();
    this.model = null;
    this.mode = "wide";
    this.moreId = null;
  }

  /** The open popup's list: null when none is open, or its strip is no longer on the page (another tab, another hero). */
  get more(): StatsMoreModel | null {
    const body = this.model?.body;
    if (!this.moreId || body?.kind !== "list") return null;
    const block = body.blocks.find((b) => b.kind === "cards" && b.id === this.moreId);
    return block?.kind === "cards" ? (block.more ?? null) : null;
  }

  /** Closes the "Show more" popup; false when none was open (the screen's Back then leaves as it always did). */
  closeMore(): boolean {
    if (!this.more) return false;
    this.moreId = null;
    return true;
  }

  /** The popup's scrolling body while it is open: the pad's stick and paging move it, not the list under it. */
  get moreScroller(): HTMLElement | null {
    if (this.model?.assign) return this.renderRoot.querySelector("mc-stats-assign")?.scroller ?? null;
    if (this.model?.history) return this.renderRoot.querySelector("mc-stats-history")?.scroller ?? null;
    return this.more ? (this.renderRoot.querySelector("mc-stats-histogram")?.scroller ?? null) : null;
  }

  protected override willUpdate(): void {
    // A popup whose strip left the page (another tab or hero) is gone for good: it must not come back with the strip.
    if (this.moreId !== null && !this.more) this.moreId = null;
  }

  protected override updated(changed: PropertyValues): void {
    // The assign question and a deck's History bring their own stops in and take the page's out, and back.
    const was = changed.get("model") as StatsPageModel | null | undefined;
    if (changed.has("model") && (was?.assign !== this.model?.assign || was?.history !== this.model?.history))
      this.dispatchEvent(new CustomEvent(STATS_RENDERED, { bubbles: true, composed: true }));
    if (!changed.has("moreId")) return;
    // The popup brought its own focus stops in, and took the page's out: the route reads them again.
    this.dispatchEvent(new CustomEvent(STATS_RENDERED, { bubbles: true, composed: true }));
    const previous = (changed.get("moreId") as string | null | undefined) ?? null;
    this.dispatchEvent(
      new CustomEvent(STATS_MORE_CHANGED, { detail: { id: this.moreId, previous }, bubbles: true, composed: true }),
    );
  }

  /** The tab's list, when the body is one: the pad's stick and paging move its scroller. */
  get list(): McStatsList | null {
    return this.renderRoot.querySelector<McStatsList>("mc-stats-list");
  }

  /** The Matchups grid, when the body is one. */
  get grid(): McStatsMatchupGrid | null {
    return this.renderRoot.querySelector<McStatsMatchupGrid>("mc-stats-matchup-grid");
  }

  #body(body: StatsBody) {
    switch (body.kind) {
      case "message":
        return html`<mc-empty-state message=${body.text} dim></mc-empty-state>`;
      case "grid":
        return html`<mc-stats-matchup-grid
          .grid=${body.grid}
          .cursor=${body.cursor}
          .mode=${this.mode}
        ></mc-stats-matchup-grid>`;
      case "list":
        return html`<div class="content">
          ${body.side ? html`<mc-stats-matchup-side .rows=${body.side}></mc-stats-matchup-side>` : nothing}
          <mc-stats-list
            .blocks=${body.blocks}
            scroll-key=${body.scrollKey}
            @mc-stats-more-open=${(event: CustomEvent<{ id: string }>) => {
              event.stopPropagation();
              this.moreId = event.detail.id;
            }}
          ></mc-stats-list>
        </div>`;
    }
  }

  override render() {
    const model = this.model;
    if (!model) return nothing;
    const head = model.header;
    const more = this.more;
    const assign = model.assign ?? null;
    const history = model.history ?? null;
    const held = more !== null || assign !== null || history !== null;
    return html`<mc-top-bar
        ?inert=${held}
        ?compact=${this.mode === "phone"}
        .heading=${head.title}
        .backLabel=${head.backLabel}
        .backGlyph=${hintGlyphOf(head.backGlyph)}
        @mc-press=${(event: Event) => {
          // Only the bar's own Back: the source switch slotted into the bar is its own, never Back.
          if (!isBarOwnPress(event)) return;
          event.stopPropagation();
          if (this.closeMore()) return;
          this.dispatchEvent(statsEvent({ type: "back" }));
        }}
      >
        ${head.played ? html`<span slot="end" class="played">${head.played}</span>` : nothing}
        ${
          head.showSource
            ? html`<mc-stats-source-switch
                slot="end"
                .source=${head.source}
                .youLabel=${head.youLabel}
                .everyoneLabel=${head.everyoneLabel}
                .glyph=${head.sourceGlyph}
                ?compact=${this.mode === "phone"}
              ></mc-stats-source-switch>`
            : nothing
        }
      </mc-top-bar>
      <div class="body" ?inert=${held}>
        ${
          head.sync
            ? html`<mc-sync-chip
                class="sync"
                .input=${head.sync}
                @mc-pressed=${(event: Event) => {
                  // The chip's own press, said as the screen's event (the page is not a feature relay of its own).
                  event.stopPropagation();
                  this.dispatchEvent(statsEvent({ type: "sync" }));
                }}
              ></mc-sync-chip>`
            : nothing
        }
        ${
          model.tabs
            ? html`<mc-stats-tabs
                .tabs=${model.tabs.tabs}
                .selected=${model.tabs.selected}
                .glyph=${model.tabs.glyph}
                .toggle=${model.tabs.toggle}
                .mode=${this.mode}
              ></mc-stats-tabs>`
            : nothing
        }
        ${
          model.controls.length > 0
            ? html`<mc-stats-controls .rows=${model.controls} .mode=${this.mode}></mc-stats-controls>`
            : nothing
        }
        ${this.#body(model.body)}
      </div>
      ${
        more
          ? html`<mc-stats-histogram
              .more=${more}
              @mc-stats-more-close=${() => {
                this.moreId = null;
              }}
            ></mc-stats-histogram>`
          : nothing
      }
      ${assign ? html`<mc-stats-assign .model=${assign}></mc-stats-assign>` : nothing}
      ${history ? html`<mc-stats-history .model=${history}></mc-stats-history>` : nothing}`;
  }
}

if (!customElements.get("mc-player-stats-page")) {
  customElements.define("mc-player-stats-page", McPlayerStatsPage);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-player-stats-page": McPlayerStatsPage;
  }
}
