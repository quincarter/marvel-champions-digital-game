import { C as c, G as i$1, J as b, K as A, V as ThemeStyles, X as i } from "./dom-ring-DIjOu6gq.js";
import { i as ownedDialogKey, n as dialogKeys, t as dialogButton } from "./dialog-actions-DQ7EsVWV.js";
import { t as roomDialogEvent } from "./room-dialogs.types-BnYYY8uh.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { N as roomState, i as assignSeat } from "./room-Dz31bzXh.js";
import { n as assignCandidates } from "./room-lobby-model-DSnFThL2.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { t as OverlayScene } from "./overlay-scene-B39esnhS.js";
// src/components/room-dialogs/mc-room-give-dialog/mc-room-give-dialog.styles.ts
var McRoomGiveDialogStyles = i`
  :host {
    display: contents;
  }
  .empty {
    margin: 0;
    font-size: 15px;
    line-height: 1.35;
    opacity: 0.85;
  }
  .people {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  mc-popup-button {
    position: relative;
    display: block;
    height: var(--mc-target-height, 44px);
    flex: none;
    --mc-button-size: 13px;
  }
`;
// src/components/room-dialogs/mc-room-give-dialog/McRoomGiveDialog.ts
/**
* # Give <hero> to... (dialog)
* The host's picker for an away or vacated seat: one full-width button per person who could take it, in a body that scrolls
* natively, and Cancel in the footer, always on screen. Nothing is decided here: a press raises `mc-room-dialog`
* `{ type: "press", key }` with `give:<participant id>` or `cancel`, and the room refuses what it will not allow.
*
* Focus stops: `give:<id>` for each person, `cancel`.
*
* @element mc-room-give-dialog
* @prop model - The dialog (`RoomGiveModel`).
* @fires mc-room-dialog - `RoomDialogEvent`.
*/
var McRoomGiveDialog = class extends i$1 {
	static styles = [ThemeStyles, McRoomGiveDialogStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	/** The dialog's scrolling body, for the pad's stick and paging. */
	get scroller() {
		return this.renderRoot.querySelector("mc-dialog")?.scroller ?? null;
	}
	#press = (event) => {
		const m = this.model;
		const key = m ? ownedDialogKey(event, dialogKeys([m.cancel, ...m.people.map((person) => person.button)])) : null;
		if (key) this.dispatchEvent(roomDialogEvent({
			type: "press",
			key
		}));
	};
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<mc-dialog .heading=${m.heading} .width=${420} @mc-activate=${this.#press}>
      ${m.empty === null ? A : b`<p class="empty">${m.empty}</p>`}
      <div class="people">
        ${c(m.people, (person) => person.id, (person) => dialogButton(person.button, m.glyphs))}
      </div>
      ${dialogButton(m.cancel, m.glyphs, { slot: "footer" })}
    </mc-dialog>`;
	}
};
// src/components/room-dialogs/mc-room-give-dialog/mc-room-give-dialog.ts
if (!customElements.get("mc-room-give-dialog")) customElements.define("mc-room-give-dialog", McRoomGiveDialog);
// src/scenes/room-give.ts
var RoomGiveOverlay = class extends OverlayScene {
	#data = {
		seat: "",
		hero: ""
	};
	constructor() {
		super(SCENES.roomGive);
	}
	init(data) {
		this.#data = data;
	}
	create() {
		this.openOverlay({
			tag: "mc-room-give-dialog",
			glyphs: true,
			pressEvent: "mc-room-dialog",
			onPress: (key) => {
				if (key === "cancel") this.close();
				else if (key.startsWith("give:")) {
					assignSeat(this.#data.seat, key.slice(5));
					this.close();
				}
			},
			route: { primary: () => "cancel" },
			redraw: () => this.#draw()
		});
		this.#draw();
	}
	#draw() {
		const glyphs = this.glyphs;
		if (!glyphs) return;
		glyphs.reset();
		const people = assignCandidates(roomState());
		const cancel = glyphs.glyph("cancel", ["cancel"], "paper", 44);
		const model = {
			heading: t("give.title", { hero: this.#data.hero }),
			empty: people.length === 0 ? t("room.seat.giveNobody") : null,
			people: people.map((person) => ({
				id: person.id,
				button: {
					key: `give:${person.id}`,
					label: person.name,
					kind: "primary"
				}
			})),
			cancel: {
				key: "cancel",
				label: t("give.cancel"),
				kind: "secondary"
			},
			glyphs: cancel ? { cancel } : {}
		};
		this.present((element) => {
			element.model = model;
		});
		glyphs.settled();
	}
};
export { RoomGiveOverlay };
