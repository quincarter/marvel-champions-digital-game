import { i as t } from "./translate-7QrPtBxA.js";
import { a as campaignFrame } from "./campaign-chrome-CWcGWpa0.js";
import { G as i$1, J as b, K as A, V as ThemeStyles, X as i } from "./dom-ring-DIjOu6gq.js";
import "./mc-campaign-page-DcZbl1R4.js";
import "./mc-campaign-status-8eNFsZki.js";
import { n as defineFeature, t as FeatureRelay } from "./feature-relay-DTyu1jQK.js";
import { n as BriefingHints, t as CampaignHost } from "./campaign-host-mB1wiS-j.js";
// src/components/campaign-status/campaign-status.types.ts
/**
* What the campaign status page says to the scene: one `mc-campaign-status` event whose `detail` is a `CampaignStatusEvent`
* (the feature's own events share one name, `packages/ui/ARCHITECTURE.md`; it is in `GUARDED_EVENTS`, `dom/dom-region.ts`).
* `back` is the Back button, `retry` the one button of a failure.
*/
var CAMPAIGN_STATUS_EVENT = "mc-campaign-status";
// src/components/campaign-status/campaign-status.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against CampaignStatusEvent). */
var CAMPAIGN_STATUS_FEATURE = defineFeature(CAMPAIGN_STATUS_EVENT, {
	back: {},
	retry: {}
});
// src/views/campaign-status/mc-campaign-status-page/mc-campaign-status-page.styles.ts
/** The shared campaign frame, filling the panel; the frame and the status draw everything. */
var McCampaignStatusPageStyles = i`
  :host {
    display: block;
    width: 100%;
    height: 100%;
  }
  mc-campaign-page {
    height: 100%;
  }
`;
// src/views/campaign-status/mc-campaign-status-page/mc-campaign-status-page.ts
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
var McCampaignStatusPage = class extends i$1 {
	static styles = [ThemeStyles, McCampaignStatusPageStyles];
	static properties = {
		model: { attribute: false },
		phone: {
			type: Boolean,
			reflect: true
		}
	};
	#relay = new FeatureRelay(this, CAMPAIGN_STATUS_FEATURE);
	constructor() {
		super();
		this.model = null;
		this.phone = false;
	}
	/** The scroller the stick and the page keys move. */
	get scroller() {
		return this;
	}
	willUpdate() {
		this.phone = this.model?.phone ?? false;
	}
	#say = (type) => (event) => {
		event.stopPropagation();
		this.#relay.say({ type });
	};
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<mc-campaign-page
      .heading=${m.bar.title}
      .backLabel=${m.bar.backLabel}
      .backGlyph=${m.bar.backGlyph}
      ?compact=${m.phone}
      @mc-campaign-back=${this.#say("back")}
    >
      <mc-campaign-status
        kind=${m.busy ? "loading" : "error"}
        .message=${m.message}
        .retryLabel=${m.retryLabel ?? ""}
        @mc-campaign-retry=${this.#say("retry")}
      ></mc-campaign-status>
    </mc-campaign-page>`;
	}
};
if (!customElements.get("mc-campaign-status-page")) customElements.define("mc-campaign-status-page", McCampaignStatusPage);
// src/scenes/campaign/status/status.ts
var LOADING = { kind: "loading" };
function statusPageModelOf(scene, title, state, hints) {
	const { phone } = campaignFrame(scene);
	const label = t("campaignStatus.back");
	return {
		phone,
		bar: {
			backLabel: phone ? "◂" : label,
			backName: label.replace(/^◂\s*/, ""),
			title,
			backGlyph: hints?.glyph("back") ?? null
		},
		message: state.kind === "loading" ? t("campaignStatus.loading") : state.message,
		busy: state.kind === "loading",
		retryLabel: state.kind === "error" && state.retry ? t("campaignStatus.retry") : null
	};
}
/**
* Builds the status screen a scene owns: call `open()` from `create`. The scene calls `show` for each state; Back and Retry call the
* options; B and A with nothing focused leave through Back.
*/
function statusScreenOf(scene, options) {
	let state = LOADING;
	let hints = null;
	const host = new CampaignHost(scene, {
		tag: "mc-campaign-status-page",
		paint: (page) => {
			page.model = statusPageModelOf(scene, options.title(), state, hints);
		},
		route: () => ({
			onCancel: options.back,
			primary: () => state.kind === "error" && state.retry ? "retry" : "back"
		})
	});
	return {
		host,
		open: () => {
			host.open();
			hints = new BriefingHints(scene, () => host.draw());
			host.own(() => {
				hints?.dispose();
				hints = null;
			});
			host.element.addEventListener(CAMPAIGN_STATUS_EVENT, (event) => {
				const { detail } = event;
				if (detail.type === "back") options.back();
				else options.retry();
			});
		},
		show: (next) => {
			state = next;
			host.draw();
		}
	};
}
export { statusScreenOf as n, LOADING as t };
