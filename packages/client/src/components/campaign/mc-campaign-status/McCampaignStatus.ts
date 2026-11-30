import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import { CAMPAIGN_BACK_EVENT } from "../mc-campaign-page/McCampaignPage.js";
import { CampaignTextStyles } from "../shared/campaign-text.styles.js";
import { McCampaignStatusStyles } from "./mc-campaign-status.styles.js";

/** The event Try again raises. */
export const CAMPAIGN_RETRY_EVENT = "mc-campaign-retry";

/**
 * # Campaign status
 * What a campaign screen shows while it has no content to show: loading, or an error with Try again and Back. A screen composes it
 * into the page's content slot; it knows nothing of what is loading or why it failed (the words arrive translated) and never
 * decides what retrying does.
 *
 * An error is a `role="alert"` line and a loading note a `role="status"` one, so the state is spoken, not only drawn. Its buttons
 * are focus stops `retry` and `status-back`, drawn only when their label is given.
 *
 * @element mc-campaign-status
 * @attr kind - `loading` (default) or `error`.
 * @attr message - The line, already translated.
 * @attr retry-label - Try again's word; no button when empty.
 * @attr back-label - Back's word; no button when empty.
 * @fires mc-campaign-retry - A tap on Try again.
 * @fires mc-campaign-back - A tap on Back.
 */
export class McCampaignStatus extends LitElement {
  static override styles = [ThemeStyles, CampaignTextStyles, McCampaignStatusStyles];

  static override properties: PropertyDeclarations = {
    kind: { type: String, reflect: true },
    message: { type: String },
    retryLabel: { type: String, attribute: "retry-label" },
    backLabel: { type: String, attribute: "back-label" },
  };

  declare kind: "loading" | "error";
  declare message: string;
  declare retryLabel: string;
  declare backLabel: string;

  constructor() {
    super();
    this.kind = "loading";
    this.message = "";
    this.retryLabel = "";
    this.backLabel = "";
  }

  #say(name: string) {
    return (event: Event): void => {
      event.stopPropagation();
      this.dispatchEvent(new CustomEvent(name, { bubbles: true, composed: true }));
    };
  }

  override render() {
    const error = this.kind === "error";
    return html`<p class="message ${error ? "row-title red" : "label"}" role=${error ? "alert" : "status"}>
        ${this.message}
      </p>
      ${
        this.retryLabel || this.backLabel
          ? html`<div class="buttons">
              ${
                this.retryLabel
                  ? html`<mc-button
                      kind="secondary"
                      data-stop="retry"
                      .label=${this.retryLabel}
                      @mc-press=${this.#say(CAMPAIGN_RETRY_EVENT)}
                    ></mc-button>`
                  : nothing
              }
              ${
                this.backLabel
                  ? html`<mc-button
                      kind="quiet"
                      data-stop="status-back"
                      .label=${this.backLabel}
                      @mc-press=${this.#say(CAMPAIGN_BACK_EVENT)}
                    ></mc-button>`
                  : nothing
              }
            </div>`
          : nothing
      }`;
  }
}
