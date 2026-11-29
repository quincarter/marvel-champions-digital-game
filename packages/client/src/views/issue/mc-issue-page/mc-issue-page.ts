import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import "../../../components/campaign/mc-campaign-page/mc-campaign-page.js";
import "../../../components/campaign/mc-campaign-status/mc-campaign-status.js";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import "../../../components/issue/mc-issue-detail/mc-issue-detail.js";
import "../../../components/issue/mc-issue-villain/mc-issue-villain.js";
import type { McIssueDetail } from "../../../components/issue/mc-issue-detail/McIssueDetail.js";
import { ISSUE_FEATURE } from "../../../components/issue/issue.feature.js";
import type { IssueEvent, IssuePageModel, IssueSwitcherSide } from "../../../components/issue/issue.types.js";
import { McIssuePageStyles } from "./mc-issue-page.styles.js";

/**
 * # Campaign Issue (page)
 * One finished issue as one element that only composes: the box art faded across the page, the ink bar (Back to the run, the issue's
 * title, FINISHED), the villain with its WON or LOST stamp and recap, the detail panel (attempts, and what the winning attempt wrote to the
 * log) and the ink action bar with the previous / next switcher and REREAD. Wide it is two columns; a phone stacks them. While the issue
 * loads, or when it cannot be shown, one message with Back (and Try again) takes its place. The scene mounts it in a `DomRegion`, sets
 * `model`, and listens for `mc-issue` (an `IssueEvent`); every control is a `data-stop`.
 *
 * @element mc-issue-page
 * @prop model - `IssuePageModel`.
 * @attr phone - Set from the model: stacked columns, tighter gutters.
 * @fires mc-issue - `IssueEvent`.
 */
export class McIssuePage extends LitElement {
  static override styles = [ThemeStyles, McIssuePageStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    phone: { type: Boolean, reflect: true },
  };

  declare model: IssuePageModel | null;
  declare phone: boolean;
  readonly #relay = new FeatureRelay<IssueEvent>(this, ISSUE_FEATURE);

  constructor() {
    super();
    this.model = null;
    this.phone = false;
  }

  /** The scroller the stick and the page keys move: the writes list on a wide page, the body where it stacks. */
  get scroller(): HTMLElement | null {
    const writes = this.renderRoot.querySelector<McIssueDetail>("mc-issue-detail")?.scroller ?? null;
    const body = this.renderRoot.querySelector<HTMLElement>(".body");
    return this.phone ? body : (writes ?? body);
  }

  protected override willUpdate(): void {
    this.phone = this.model?.phone ?? false;
  }

  #say(type: IssueEvent["type"]) {
    return (event: Event): void => {
      event.stopPropagation();
      this.#relay.say({ type });
    };
  }

  #side(type: "prev" | "next", side: IssueSwitcherSide) {
    return side.enabled
      ? html`<mc-button
          kind="onInk"
          display
          data-stop=${type}
          accessible-label=${side.name}
          .label=${side.label}
          @mc-press=${this.#say(type)}
        ></mc-button>`
      : html`<span class="off" aria-hidden="true">${side.label}</span>`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    const bar = m.bar;
    return html`<mc-campaign-page
      .art=${m.art ? { ...m.art, cover: { x: 0.5, y: 0.2 } } : null}
      .heading=${bar.title}
      .right=${bar.right}
      .backLabel=${bar.backLabel}
      .backGlyph=${bar.backGlyph}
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
          : html`<div class="body">
              <mc-issue-villain class="villain" .model=${m.villain}></mc-issue-villain>
              <mc-issue-detail class="detail" .model=${m.detail}></mc-issue-detail>
            </div>`
      }
      ${
        m.reread
          ? html`<div class="bar" slot="actions">
              ${
                m.switcher
                  ? html`<div class="switcher">
                      ${this.#side("prev", m.switcher.prev)}${this.#side("next", m.switcher.next)}
                    </div>`
                  : nothing
              }
              <mc-hint-button
                class="reread"
                kind="primary"
                display
                data-stop="reread"
                .label=${m.reread.label.toLocaleUpperCase()}
                .glyph=${m.reread.glyph}
                @mc-press=${this.#say("reread")}
              ></mc-hint-button>
            </div>`
          : nothing
      }
    </mc-campaign-page>`;
  }
}

if (!customElements.get("mc-issue-page")) {
  customElements.define("mc-issue-page", McIssuePage);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-issue-page": McIssuePage;
  }
}
