import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { CAMPAIGN_STATUS_FEATURE } from "../../../components/campaign-status/campaign-status.feature.js";
import type {
  CampaignStatusEvent,
  CampaignStatusPageModel,
} from "../../../components/campaign-status/campaign-status.types.js";
import { McCampaignStatusPageStyles } from "./mc-campaign-status-page.styles.js";

/**
 * # Campaign status (page)
 * A campaign screen with nothing to draw yet or nothing to do but leave: the ink bar (Back and the title) and one message, which is a wait
 * ("Loading…") or a failure (a run that is gone, a save that would not open) with a Try again button where trying again can help. Back is
 * always there, so the screen never sticks. The scene mounts it in a `DomRegion`, sets `model`, and listens for `mc-campaign-status`
 * (a `CampaignStatusEvent`); both buttons are `data-stop`s.
 *
 * @element mc-campaign-status-page
 * @prop model - `CampaignStatusPageModel`.
 * @attr phone - Set from the model: tighter gutters.
 * @fires mc-campaign-status - `CampaignStatusEvent`.
 */
export class McCampaignStatusPage extends LitElement {
  static override styles = [ThemeStyles, McCampaignStatusPageStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    phone: { type: Boolean, reflect: true },
  };

  declare model: CampaignStatusPageModel | null;
  declare phone: boolean;
  readonly #relay = new FeatureRelay<CampaignStatusEvent>(this, CAMPAIGN_STATUS_FEATURE);

  constructor() {
    super();
    this.model = null;
    this.phone = false;
  }

  /** The scroller the stick and the page keys move. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".body");
  }

  protected override willUpdate(): void {
    this.phone = this.model?.phone ?? false;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<mc-top-bar
        .heading=${m.bar.title}
        .backLabel=${m.bar.backLabel}
        .backName=${m.bar.backName}
        .backGlyph=${m.bar.backGlyph}
        ?compact=${m.phone}
        @mc-press=${(event: Event) => {
          event.stopPropagation();
          this.#relay.say({ type: "back" });
        }}
      ></mc-top-bar>
      <div class="body">
        <p class="message" role=${m.busy ? "status" : "alert"}>${m.message}</p>
        ${
          m.retryLabel
            ? html`<mc-button
                kind="primary"
                display
                data-stop="retry"
                .label=${m.retryLabel.toLocaleUpperCase()}
                @mc-press=${(event: Event) => {
                  event.stopPropagation();
                  this.#relay.say({ type: "retry" });
                }}
              ></mc-button>`
            : nothing
        }
      </div>`;
  }
}

if (!customElements.get("mc-campaign-status-page")) {
  customElements.define("mc-campaign-status-page", McCampaignStatusPage);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-campaign-status-page": McCampaignStatusPage;
  }
}
