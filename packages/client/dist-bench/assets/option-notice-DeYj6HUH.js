import { C as c, G as i$1, J as b, K as A, V as ThemeStyles, X as i } from "./dom-ring-DIjOu6gq.js";
import { t as i$2 } from "./keyed-BvRCi1jO.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { d as hit } from "./tokens-73oS1jOt.js";
import { c as glyphsFitFormFactor } from "./glyph-placement-Coi3m9df.js";
import { r as glyphsForShortcut } from "./input-glyph-model-Bok7nXPn.js";
import { d as formFactorFor } from "./layout-DGbpO-ga.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { t as OverlayScene } from "./overlay-scene-B39esnhS.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
// src/components/option-notice/mc-option-notice/mc-option-notice.styles.ts
var McOptionNoticeStyles = i`
  :host {
    display: block;
    position: absolute;
    inset: 0;
  }
  .lead {
    margin: 0 0 12px;
    font-size: 16px;
    line-height: 1.45;
    opacity: 0.9;
  }
  .row {
    margin-bottom: 10px;
    padding: 8px 12px;
    font-size: 16px;
    line-height: 1.4;
    white-space: pre-line;
    border: 3px solid var(--mc-line-ink);
  }
  .row[data-kind="unavailable"] {
    border-width: 2px;
    border-color: color-mix(in srgb, var(--mc-line-ink) 35%, transparent);
    opacity: 0.55;
  }
  .buttons {
    --button-row-gap: 12px;
  }
  .buttons[stacked] {
    --button-row-gap: 10px;
  }
  .button {
    height: 48px;
  }
`;
// src/components/option-notice/mc-option-notice/McOptionNotice.ts
/**
* # Option notice
* The "only one option" notice (#412): a dialog with the title, a line under it and every option on the card, the one
* taken drawn solid and marked, each other one faded with why it was not offered. The words scroll natively and the
* buttons are a fixed footer, so a long reason or a short landscape phone never pushes OK off the screen. Focus stops:
* `ok`, and `never` ("Don't show again", or the notice's own action).
*
* @element mc-option-notice
* @prop model - `OptionNoticeModel`.
* @fires mc-activate - `{ key }`: `ok` or `never` (from `mc-popup-button`).
* @fires mc-dialog-dismiss - A tap on the scrim.
*/
var McOptionNotice = class extends i$1 {
	static styles = [ThemeStyles, McOptionNoticeStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	/** The words' scroller, for the pad's right stick. */
	get scroller() {
		return this.renderRoot.querySelector("mc-dialog")?.scroller ?? null;
	}
	render() {
		const model = this.model;
		if (!model) return A;
		return i$2(model.id, b`<mc-dialog .heading=${model.heading} .width=${560}>
        <p class="lead">${model.lead}</p>
        ${model.rows.map((row) => b`<div class="row" data-kind=${row.kind}>${row.text}</div>`)}
        <mc-button-row slot="footer" class="buttons" ?stacked=${model.stacked}>
          ${c(model.buttons, (button) => button.key, (button) => b`<div class="button">
                <mc-popup-button .button=${button} .glyph=${model.glyphs[button.key] ?? null}></mc-popup-button>
              </div>`)}
        </mc-button-row>
      </mc-dialog>`);
	}
};
// src/components/option-notice/mc-option-notice/mc-option-notice.ts
if (!customElements.get("mc-option-notice")) customElements.define("mc-option-notice", McOptionNotice);
// src/scenes/option-notice.ts
/**
* The scenes under the notice whose pointer input it turns off while it is up. They get it back only once no pad button
* is held (`holdForPad`): a button pressed to close the notice (Start, A, B) would otherwise read as a fresh press to
* them, and Start would open Pause.
*/
var BENEATH = [
	SCENES.board,
	SCENES.choice,
	SCENES.online
];
/** The specs of several shortcuts side by side, for a glyph that differs by input set. */
var specsOfIds = (padIds, keyIds) => (set, snapshot) => {
	const out = (set === "pad" ? padIds : keyIds).flatMap((id) => glyphsForShortcut(id, snapshot.state, snapshot.settings) ?? []);
	return out.length > 0 ? out : null;
};
var OptionNoticeOverlay = class extends OverlayScene {
	#notices = [];
	/** A stable identity per notice, so the box says which notice it belongs to. */
	#ids = /* @__PURE__ */ new WeakMap();
	#nextId = 1;
	/** The notice the ring was last put on OK for: a redraw of the same one (a glyph changing) keeps the ring where it is. */
	#ringedFor = null;
	constructor() {
		super(SCENES.optionNotice);
	}
	create(data) {
		this.#notices = data.notices;
		this.openOverlay({
			tag: "mc-option-notice",
			silence: BENEATH,
			holdForPad: true,
			motion: true,
			glyphs: true,
			redraw: () => this.#draw(),
			onPress: (key) => {
				const current = this.#notices[0];
				if (key === "ok") this.#dismiss();
				else if (key === "never") {
					if (current?.action) this.#runAction();
					else this.#optOut();
				}
			},
			onDismiss: () => this.#dismiss(),
			route: {
				onFocusChange: () => this.#draw(),
				onCancel: () => this.#dismiss(),
				primary: () => "ok",
				onScroll: (_dx, dy) => {
					const scroller = this.scroller;
					if (scroller) scroller.scrollTop += dy;
				},
				onToggle: () => {
					if (this.#notices[0]?.optOut && !this.#notices[0].action) this.#optOut();
				}
			}
		});
		this.#draw();
	}
	#idOf(notice) {
		let id = this.#ids.get(notice);
		if (id === void 0) {
			id = this.#nextId++;
			this.#ids.set(notice, id);
		}
		return id;
	}
	/** More notices, from a later command while this one is still up: shown after the ones waiting. */
	queueNotices(notices) {
		const pending = this.cancelExit();
		this.#notices = [...this.#notices, ...notices];
		this.#draw();
		pending?.();
	}
	/**
	* "Don't show again" (#431): turns the not-offered notices off in Settings (`notOfferedNotices`, where they can be
	* turned back on), and drops the ones waiting; the rest are shown as before.
	*/
	#optOut() {
		const session = appSession();
		session.settings = {
			...session.settings,
			notOfferedNotices: false
		};
		this.#notices = [this.#notices[0], ...this.#notices.slice(1).filter((notice) => !notice.optOut)];
		this.#dismiss();
	}
	/** The notice's own action (it is dismissed first, so the screen under it is the one the action leaves). */
	#runAction() {
		const action = this.#notices[0]?.action;
		this.#dismiss(() => action?.run());
	}
	/** The next notice, or close when this was the last. */
	#dismiss(after) {
		this.#notices = this.#notices.slice(1);
		if (this.#notices.length === 0) {
			this.close(() => after?.());
			return;
		}
		this.#draw();
		after?.();
	}
	#glyphsFor(notice, sideLabel) {
		const { width, height } = this.scale.gameSize;
		const drawer = this.glyphs;
		const glyphs = {};
		if (!drawer) return glyphs;
		drawer.reset();
		if (glyphsFitFormFactor(formFactorFor(width, height))) {
			const focused = this.route?.focused;
			const ok = drawer.glyph("ok", [], "ink", hit.primary, "inside", focused === "ok" ? specsOfIds(["activate", "pause"], ["activate"]) : specsOfIds(["pause"], []));
			if (ok) glyphs.ok = ok;
			if (sideLabel) {
				const never = drawer.glyph("never", [], "paper", hit.primary, "inside", focused === "never" ? specsOfIds(["activate"], ["activate"]) : notice.action ? () => null : specsOfIds(["guide"], ["guide"]));
				if (never) glyphs.never = never;
			}
		}
		drawer.settled();
		return glyphs;
	}
	#draw() {
		const notice = this.#notices[0];
		if (!this.overlay || !notice) return;
		const sideLabel = notice.action ? notice.action.label : notice.optOut ? t("notice.dontShowAgain") : null;
		const buttons = [...sideLabel ? [{
			key: "never",
			label: sideLabel,
			kind: "secondary"
		}] : [], {
			key: "ok",
			label: this.#notices.length > 1 ? t("notice.next") : notice.okLabel ?? t("notice.ok"),
			kind: "primary"
		}];
		this.present((element) => {
			element.model = {
				id: this.#idOf(notice),
				heading: notice.title,
				lead: notice.lead ?? t("notice.onlyOne.lead"),
				rows: notice.rows.map((row) => ({
					kind: row.kind,
					text: row.kind === "taken" ? t("notice.row.taken", { label: row.label }) : t("notice.row.unavailable", {
						label: row.label,
						why: row.why
					})
				})),
				buttons,
				stacked: notice.action !== void 0,
				glyphs: this.#glyphsFor(notice, sideLabel)
			};
		}, {
			order: sideLabel ? ["never", "ok"] : ["ok"],
			then: () => {
				if (this.#ringedFor !== notice) {
					this.#ringedFor = notice;
					this.route?.focusKey("ok");
				}
			}
		});
	}
};
export { OptionNoticeOverlay };
