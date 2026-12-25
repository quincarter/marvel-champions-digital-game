import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles } from "@mc/ui";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import "../../../components/campaign/mc-campaign-page/mc-campaign-page.js";
import "../../../components/campaign/mc-campaign-status/mc-campaign-status.js";
import "../../../components/run/mc-run-issue/mc-run-issue.js";
import "../../../components/run/mc-run-map/mc-run-map.js";
import "../../../components/run/mc-run-plate/mc-run-plate.js";
import { RUN_FEATURE } from "../../../components/run/run.feature.js";
import type { RunEvent, RunIssueCardModel, RunPageModel } from "../../../components/run/run.types.js";
import { McRunPageStyles } from "./mc-run-page.styles.js";

/**
 * # Campaign Run (page)
 * Every issue of the campaign in printed order, composed in the shared campaign frame (`mc-campaign-page`: the faded box art, the ink bar with
 * Back, the campaign's name and "Issue 3 of 5"): wide, a row of five columns with the current issue widest; on a phone, a scrolling list of
 * rows (a page-based box's issues as wide strips). The action slot holds the ink bar: the note and the one big button (Briefing, Read issue,
 * Finale), or a finished run's own message. A campaign with a map (#1688) shows that instead: `mc-run-map`, with `mc-run-plate` in the action
 * slot. While the run loads, or when it cannot be read, the shared status takes the list's place. The scene
 * mounts it in a `DomRegion`, sets `model`, and listens for `mc-run` (a `RunEvent`); every control is a `data-stop`.
 *
 * @element mc-run-page
 * @prop model - `RunPageModel`.
 * @attr phone - Set from the model: a scrolling list, a full-width button.
 * @fires mc-run - `RunEvent`.
 */
export class McRunPage extends LitElement {
  static override styles = [ThemeStyles, McRunPageStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    phone: { type: Boolean, reflect: true },
  };

  declare model: RunPageModel | null;
  declare phone: boolean;
  readonly #relay = new FeatureRelay<RunEvent>(this, RUN_FEATURE);

  constructor() {
    super();
    this.model = null;
    this.phone = false;
  }

  /** What the stick and the page keys move: the plate's words while the focus is on the plate, else the map, or the phone's list. */
  scrollerFor(focused: Element | null): HTMLElement | null {
    const plate = this.renderRoot.querySelector("mc-run-plate");
    if (focused && plate?.renderRoot.contains(focused) && plate.scroller) return plate.scroller;
    return this.renderRoot.querySelector("mc-run-map")?.scroller ?? this.renderRoot.querySelector<HTMLElement>(".list");
  }

  protected override willUpdate(): void {
    this.phone = this.model?.phone ?? false;
  }

  readonly #say = (type: "briefing" | "finale" | "back" | "retry") => (event: Event) => {
    event.stopPropagation();
    this.#relay.say({ type });
  };

  /** A card's layout: a column wide; on a phone a strip for a page, a stacked card for the current issue, else a small row. */
  #layoutOf(card: RunIssueCardModel, phone: boolean): "column" | "stack" | "row" {
    if (!phone) return "column";
    return card.art.kind === "page" ? "stack" : "row";
  }

  #action(m: RunPageModel) {
    const action = m.action;
    if (!action) return nothing;
    const note = m.note && !m.phone && action.kind === "briefing" ? html`<p class="note">${m.note}</p>` : nothing;
    if (action.kind === "over")
      return html`<div class="bar" slot="actions"><p class="note">${action.message}</p></div>`;
    return html`<div class="bar" slot="actions">
      ${action.kind === "finale" ? html`<p class="note">${action.message}</p>` : note}
      <mc-hint-button
        class="cta"
        kind="primary"
        display
        data-stop=${action.kind}
        .label=${action.label.toLocaleUpperCase()}
        .glyph=${action.glyph}
        @mc-press=${this.#say(action.kind)}
      ></mc-hint-button>
    </div>`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<mc-campaign-page
      .art=${m.art ? { ...m.art, cover: { x: 0.5, y: 0.2 } } : null}
      .heading=${m.bar.title}
      .right=${m.bar.right}
      .backLabel=${m.bar.backLabel}
      .backGlyph=${m.bar.backGlyph}
      ?compact=${m.phone}
      @mc-campaign-back=${this.#say("back")}
    >
      ${
        m.status
          ? html`<mc-campaign-status
              kind=${m.status.busy ? "loading" : "error"}
              .message=${m.status.message}
              .retryLabel=${m.status.retryLabel ?? ""}
              @mc-campaign-retry=${this.#say("retry")}
            ></mc-campaign-status>`
          : m.map
            ? html`<mc-run-map .model=${m.map.stage}></mc-run-map>`
            : html`<div class="list">
                ${repeat(
                  m.issues,
                  (card) => card.nodeId,
                  (card) =>
                    html`<mc-run-issue
                      class=${card.status}
                      layout=${this.#layoutOf(card, m.phone)}
                      .model=${card}
                    ></mc-run-issue>`,
                )}
                ${m.phone && m.note ? html`<p class="foot-note">${m.note}</p>` : nothing}
              </div>`
      }
      ${
        m.map
          ? html`<mc-run-plate slot="actions" ?phone=${m.phone} .model=${m.map.plate}></mc-run-plate>`
          : m.status
            ? nothing
            : this.#action(m)
      }
    </mc-campaign-page>`;
  }
}

if (!customElements.get("mc-run-page")) {
  customElements.define("mc-run-page", McRunPage);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-run-page": McRunPage;
  }
}
