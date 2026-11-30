import { C as c, G as i$1, J as b, K as A, V as ThemeStyles, X as i } from "./dom-ring-DIjOu6gq.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { t as concedeChoicesOf } from "./competitive-concede-BpQe63Q1.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { t as OverlayScene } from "./overlay-scene-B39esnhS.js";
// src/components/competitive-concede/mc-competitive-concede/mc-competitive-concede.styles.ts
var McCompetitiveConcedeStyles = i`
  :host {
    display: block;
    position: absolute;
    inset: 0;
  }
  .choice {
    margin-bottom: 12px;
  }
  .detail {
    margin: 0 0 6px;
    font-size: 14px;
    line-height: 1.4;
  }
  .button {
    height: 44px;
  }
`;
// src/components/competitive-concede/mc-competitive-concede/McCompetitiveConcede.ts
/**
* # Competitive concede
* Concede in a Civil War Competitive game: each choice ("Concede for the team", and in a 2v2 "Leave alone") is a sentence
* saying what it does and a button, then Cancel. A dialog with no heading, so the first sentence leads. Each button is a
* focus stop by its choice id (`team`, `alone`); Cancel is `cancel`.
*
* @element mc-competitive-concede
* @prop model - `CompetitiveConcedeModel`.
* @fires mc-activate - `{ key }`: a choice id or `cancel` (from `mc-popup-button`).
* @fires mc-dialog-dismiss - A tap on the scrim.
*/
var McCompetitiveConcede = class extends i$1 {
	static styles = [ThemeStyles, McCompetitiveConcedeStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	render() {
		const model = this.model;
		if (!model) return A;
		return b`<mc-dialog .width=${520} .label=${model.label}>
      ${c(model.choices, (choice) => choice.id, (choice) => b`<section class="choice">
            <p class="detail">${choice.detail}</p>
            <div class="button">
              <mc-popup-button .button=${{
			key: choice.id,
			label: choice.label,
			kind: "secondary"
		}}></mc-popup-button>
            </div>
          </section>`)}
      <div slot="footer" class="button">
        <mc-popup-button .button=${{
			key: "cancel",
			label: model.cancelLabel,
			kind: "primary"
		}}></mc-popup-button>
      </div>
    </mc-dialog>`;
	}
};
// src/components/competitive-concede/mc-competitive-concede/mc-competitive-concede.ts
if (!customElements.get("mc-competitive-concede")) customElements.define("mc-competitive-concede", McCompetitiveConcede);
// src/scenes/competitive-concede.ts
var CompetitiveConcedeOverlay = class extends OverlayScene {
	constructor() {
		super(SCENES.competitiveConcede);
	}
	create() {
		this.openOverlay({
			tag: "mc-competitive-concede",
			motion: true,
			redraw: () => this.#draw(),
			onPress: (key) => {
				if (key === "cancel") this.close();
				else {
					const choice = this.#choices().find((candidate) => candidate.id === key);
					if (choice) this.#send(choice);
				}
			},
			route: { primary: () => "cancel" }
		});
		this.#draw();
	}
	#choices() {
		const { game, perspectiveId } = appSession().store.state;
		return game && perspectiveId ? concedeChoicesOf(game, perspectiveId) : [];
	}
	async #send(choice) {
		if (await appSession().store.dispatch(choice.command)) {
			if (this.scene.isActive(SCENES.pause)) this.scene.stop(SCENES.pause);
			this.close();
		}
	}
	#draw() {
		const choices = this.#choices();
		this.present((element) => {
			element.model = {
				choices: choices.map((choice) => ({
					id: choice.id,
					label: t(choice.labelKey),
					detail: t(choice.detailKey)
				})),
				cancelLabel: t("comp.over.cancel"),
				label: t("comp.concede.title")
			};
		}, { order: [...choices.map((choice) => choice.id), "cancel"] });
	}
};
export { CompetitiveConcedeOverlay };
