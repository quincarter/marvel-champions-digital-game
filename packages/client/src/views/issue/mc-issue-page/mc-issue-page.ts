import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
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
    return html`${
        m.art
          ? html`<mc-picture-tile
              class="page-art"
              .picture=${{ ...m.art, cover: { x: 0.5, y: 0.2 } }}
              .frame=${0}
            ></mc-picture-tile>`
          : nothing
      }
      <mc-top-bar
        .heading=${bar.title}
        .right=${bar.right}
        .backLabel=${bar.backLabel}
        .backName=${bar.backName}
        .backGlyph=${bar.backGlyph}
        ?compact=${m.phone}
        @mc-press=${this.#say("back")}
      ></mc-top-bar>
      <div class="body">
        ${
          m.status
            ? html`<p class="message" role=${m.status.busy ? "status" : "alert"}>${m.status.message}</p>
                ${
                  m.status.retryLabel
                    ? html`<mc-button
                        class="retry"
                        kind="primary"
                        display
                        data-stop="retry"
                        .label=${m.status.retryLabel.toLocaleUpperCase()}
                        @mc-press=${this.#say("retry")}
                      ></mc-button>`
                    : nothing
                }`
            : html`<mc-issue-villain class="villain" .model=${m.villain}></mc-issue-villain>
                <mc-issue-detail class="detail" .model=${m.detail}></mc-issue-detail>`
        }
      </div>
      ${
        m.reread
          ? html`<div class="bar">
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
      }`;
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
