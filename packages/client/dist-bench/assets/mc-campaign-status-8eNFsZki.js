import { G as i$1, J as b, K as A, V as ThemeStyles, X as i } from "./dom-ring-DIjOu6gq.js";
import { r as CAMPAIGN_BACK_EVENT } from "./campaign-host-mB1wiS-j.js";
// src/components/campaign/shared/campaign-text.styles.ts
/**
* The type roles every campaign screen shares (Briefing, Dossier, Market, Saga, Cover, Roster), from the panel layer's design
* tokens: `.label` (the small tracked capitals line), `.body` and `.note` (running text), `.row-title` (a row's name), `.display`
* (Bangers, capitals) and the semantic colours `.red`, `.cost` and `.heal`. A screen sets only what is its own, as custom
* properties on a part or an ancestor, never by copying a role:
*
*   --campaign-label-size   (default --mc-small-9)    --campaign-body-size   (default --mc-small-11)
*   --campaign-body-opacity (default 0.75)            --campaign-row-size    (default --mc-small-11)
*   --campaign-display-spacing (default 1px)
*/
var CampaignTextStyles = i`
  .label {
    font-family: var(--mc-font-body);
    font-weight: 800;
    font-size: var(--campaign-label-size, var(--mc-small-9));
    letter-spacing: 1.2px;
    line-height: 1.2;
    text-transform: uppercase;
  }
  .body {
    font-size: var(--campaign-body-size, var(--mc-small-11));
    line-height: 1.45;
    opacity: var(--campaign-body-opacity, 0.75);
  }
  .note {
    font-size: var(--campaign-body-size, var(--mc-small-11));
    line-height: 1.45;
    opacity: var(--campaign-body-opacity, 0.75);
  }
  .row-title {
    font-weight: 800;
    font-size: var(--campaign-row-size, var(--mc-small-11));
    line-height: 1.25;
  }
  .display {
    font-family: var(--mc-font-display);
    font-weight: 400;
    letter-spacing: var(--campaign-display-spacing, 1px);
    line-height: 0.95;
    text-transform: uppercase;
  }
  .red {
    color: var(--mc-text-red);
  }
  .cost {
    color: var(--mc-text-cost);
  }
  .heal {
    color: var(--mc-text-heal);
  }
`;
// src/components/campaign/mc-campaign-status/mc-campaign-status.styles.ts
var McCampaignStatusStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
    padding: var(--campaign-status-padding, 24px 22px);
  }
  .message {
    margin: 0;
  }
  .message.label {
    opacity: 0.6;
  }
  .buttons {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }
`;
// src/components/campaign/mc-campaign-status/McCampaignStatus.ts
/** The event Try again raises. */
var CAMPAIGN_RETRY_EVENT = "mc-campaign-retry";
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
var McCampaignStatus = class extends i$1 {
	static styles = [
		ThemeStyles,
		CampaignTextStyles,
		McCampaignStatusStyles
	];
	static properties = {
		kind: {
			type: String,
			reflect: true
		},
		message: { type: String },
		retryLabel: {
			type: String,
			attribute: "retry-label"
		},
		backLabel: {
			type: String,
			attribute: "back-label"
		}
	};
	constructor() {
		super();
		this.kind = "loading";
		this.message = "";
		this.retryLabel = "";
		this.backLabel = "";
	}
	#say(name) {
		return (event) => {
			event.stopPropagation();
			this.dispatchEvent(new CustomEvent(name, {
				bubbles: true,
				composed: true
			}));
		};
	}
	render() {
		const error = this.kind === "error";
		return b`<p class="message ${error ? "row-title red" : "label"}" role=${error ? "alert" : "status"}>
        ${this.message}
      </p>
      ${this.retryLabel || this.backLabel ? b`<div class="buttons">
              ${this.retryLabel ? b`<mc-button
                      kind="secondary"
                      data-stop="retry"
                      .label=${this.retryLabel}
                      @mc-press=${this.#say(CAMPAIGN_RETRY_EVENT)}
                    ></mc-button>` : A}
              ${this.backLabel ? b`<mc-button
                      kind="quiet"
                      data-stop="status-back"
                      .label=${this.backLabel}
                      @mc-press=${this.#say(CAMPAIGN_BACK_EVENT)}
                    ></mc-button>` : A}
            </div>` : A}`;
	}
};
// src/components/campaign/mc-campaign-status/mc-campaign-status.ts
if (!customElements.get("mc-campaign-status")) customElements.define("mc-campaign-status", McCampaignStatus);
export { CampaignTextStyles as t };
