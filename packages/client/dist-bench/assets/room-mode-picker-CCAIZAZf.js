import { G as i$1, J as b, K as A, V as ThemeStyles, X as i } from "./dom-ring-DIjOu6gq.js";
import { i as oneOfAt, n as defineFeature, t as FeatureRelay } from "./feature-relay-DTyu1jQK.js";
import { i as ownedDialogKey, r as ownedDialogDismiss, t as dialogButton } from "./dialog-actions-DQ7EsVWV.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { y as onRoomState } from "./room-Dz31bzXh.js";
import { f as villainPicture } from "./campaign-chrome-CWcGWpa0.js";
import { n as ROOM_MODE_COPY, r as modeInFocus, t as ROOM_MODES } from "./room-mode-picker-DRXG8asS.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { t as OverlayScene } from "./overlay-scene-B39esnhS.js";
// src/components/room-mode/shared/room-mode-events.types.ts
/**
* Everything the game mode picker's elements say to the scene: one `mc-room-mode` event (bubbles and composed) whose
* `detail` is one of these, so the region guard (`GUARDED_EVENTS`) holds the lot back while the scene is not taking input.
*/
var ROOM_MODE_EVENT = "mc-room-mode";
function roomModeEvent(detail) {
	return new CustomEvent(ROOM_MODE_EVENT, {
		detail,
		bubbles: true,
		composed: true
	});
}
// src/components/room-mode/shared/room-mode-events.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against RoomModeEventDetail). */
var ROOM_MODE_FEATURE = defineFeature(ROOM_MODE_EVENT, {
	pick: { mode: oneOfAt()([
		"epic",
		"competitive",
		"standard"
	]) },
	over: { mode: ["string", "null"] },
	play: {},
	cancel: {}
});
// src/components/room-mode/mc-room-mode-tile/mc-room-mode-tile.styles.ts
var McRoomModeTileStyles = i`
  :host {
    display: block;
    min-width: 0;
    container-type: inline-size;
  }
  mc-press-card {
    height: 100%;
    --press-card-pad: 0;
    --press-card-inner-height: 100%;
  }
  .tile {
    position: relative;
    display: flex;
    flex-direction: column;
    height: 100%;
    background: var(--mc-fill-ink);
    overflow: hidden;
  }
  .art {
    position: relative;
    flex: 1 1 0;
    min-height: 0;
    display: flex;
  }
  .art img,
  .art .slot {
    flex: 1 1 0;
    min-width: 0;
    height: 100%;
    object-fit: cover;
    object-position: 50% 30%;
    background: var(--mc-fill-ink);
  }
  .art img + img,
  .art .slot + img,
  .art img + .slot {
    border-left: 3px solid var(--mc-fill-ink);
  }
  /* Ink dots thickening toward the band, the way the comic pages shade a panel's foot. */
  .art::after {
    content: "";
    position: absolute;
    inset: 0;
    background: radial-gradient(circle, var(--mc-fill-ink) 1.6px, transparent 2.2px) 0 0 / 7px 7px;
    -webkit-mask-image: linear-gradient(to bottom, transparent 55%, #000 100%);
    mask-image: linear-gradient(to bottom, transparent 55%, #000 100%);
    pointer-events: none;
  }
  .vs {
    position: absolute;
    left: 50%;
    top: 40%;
    transform: translate(-50%, -50%) rotate(-8deg);
    z-index: 1;
    font-family: var(--mc-font-display);
    font-size: clamp(16px, 9cqi, 28px);
    color: var(--mc-text-paper);
    -webkit-text-stroke: 4px var(--mc-fill-ink);
    paint-order: stroke fill;
  }
  .band {
    flex: none;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    padding: 8px 6px 9px;
    background: var(--mc-fill-ink);
    border-top: 4px solid var(--mc-fill-caution);
    color: var(--mc-text-paper);
    text-align: center;
  }
  :host([picked]) .band,
  mc-press-card[selected] .band {
    border-top-color: var(--mc-fill-red);
  }
  .name {
    max-width: 100%;
    font-family: var(--mc-font-display);
    font-size: clamp(16px, 9cqi, 30px);
    letter-spacing: 1.5px;
    text-transform: uppercase;
    line-height: 1.1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .tagline {
    font-size: 12px;
    font-style: italic;
    line-height: 1.2;
    color: var(--mc-fill-caution);
  }
  @container (max-width: 149px) {
    .tagline {
      display: none;
    }
  }
  .flag {
    position: absolute;
    top: 2px;
    right: 2px;
    padding: 0 7px;
    background: var(--mc-fill-caution);
    border: 2px solid var(--mc-line-ink);
    color: var(--mc-text-ink-on-hue, #000);
    font-family: var(--mc-font-display);
    font-size: 20px;
    line-height: 1.3;
  }
`;
// src/components/room-mode/mc-room-mode-tile/McRoomModeTile.ts
/**
* # Game mode box
* One box of the room host's game mode picker: the mode's villain art (two split by "VS"), an ink halftone fading into
* its title band with the tagline, and, when picked, a red frame and a check flag. The box is an `mc-press-card` (the
* focus stop `mode:<id>`): a tap says `{ type: "pick", mode }`, and a mouse resting on it (never a finger) says
* `{ type: "over", mode }` so the info shows its mode first.
*
* Needs `@mc/ui` defined (`mc-press-card`).
*
* @element mc-room-mode-tile
* @prop model - `RoomModeTileModel`.
* @fires mc-room-mode - `pick` or `over`.
*/
var McRoomModeTile = class extends i$1 {
	static styles = [ThemeStyles, McRoomModeTileStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
		new FeatureRelay(this, ROOM_MODE_FEATURE);
	}
	#over(over) {
		return (event) => {
			if (event.pointerType !== "mouse" || !this.model) return;
			this.dispatchEvent(roomModeEvent({
				type: "over",
				mode: over ? this.model.mode : null
			}));
		};
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<mc-press-card
      .stop=${`mode:${m.mode}`}
      ?selected=${m.picked}
      .action=${{
			type: "pick",
			mode: m.mode
		}}
      @pointerenter=${this.#over(true)}
      @pointerleave=${this.#over(false)}
    >
      <div class="tile">
        <div class="art">
          ${m.art.map((src) => src ? b`<img src=${src} alt="" draggable="false" />` : b`<span class="slot"></span>`)}
          ${m.art.length > 1 ? b`<span class="vs">VS</span>` : A}
        </div>
        <div class="band">
          <span class="name">${m.title}</span>
          <span class="tagline">${m.tagline}</span>
        </div>
        ${m.picked ? b`<span class="flag">${m.flag}</span>` : A}
      </div>
    </mc-press-card>`;
	}
};
// src/components/room-mode/mc-room-mode-tile/mc-room-mode-tile.ts
if (!customElements.get("mc-room-mode-tile")) customElements.define("mc-room-mode-tile", McRoomModeTile);
// src/components/room-mode/mc-room-mode-info/mc-room-mode-info.styles.ts
var McRoomModeInfoStyles = i`
  :host {
    display: block;
    background: var(--mc-fill-paper);
    border: 3px solid var(--mc-line-ink);
    box-shadow: 5px 5px 0 var(--mc-fill-ink);
  }
  header {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 2px 12px;
    padding: 8px 14px;
    background: var(--mc-fill-caution);
    border-bottom: 3px solid var(--mc-line-ink);
    color: var(--mc-text-ink-on-hue, #000);
  }
  .name {
    font-family: var(--mc-font-display);
    font-size: 28px;
    letter-spacing: 1.5px;
    text-transform: uppercase;
    line-height: 1.1;
  }
  .tagline {
    font-size: 13px;
    font-style: italic;
  }
  dl {
    margin: 0;
    padding: 12px 14px 14px;
    display: flex;
    flex-direction: column;
  }
  dt {
    margin-top: 10px;
    font-size: 14px;
    font-weight: 800;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--mc-text-red);
  }
  dt:first-child {
    margin-top: 0;
  }
  dd {
    margin: 0;
    font-size: 16px;
    line-height: 1.35;
  }
`;
// src/components/room-mode/mc-room-mode-info/McRoomModeInfo.ts
/**
* # Game mode info
* The panel for the game mode in focus (the pick, or the box a mouse or the focus ring is on): a caution-yellow header
* with the mode's name and tagline, then four labelled facts (who plays, how it plays, what is different, how long). It
* takes no press.
*
* @element mc-room-mode-info
* @prop model - `RoomModeInfoModel`.
*/
var McRoomModeInfo = class extends i$1 {
	static styles = [ThemeStyles, McRoomModeInfoStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<header>
        <span class="name">${m.title}</span>
        <span class="tagline">${m.tagline}</span>
      </header>
      <dl>
        ${m.facts.map((fact) => b`<dt>${fact.label}</dt>
              <dd>${fact.text}</dd>`)}
      </dl>`;
	}
};
// src/components/room-mode/mc-room-mode-info/mc-room-mode-info.ts
if (!customElements.get("mc-room-mode-info")) customElements.define("mc-room-mode-info", McRoomModeInfo);
// src/views/room-mode/mc-room-mode-picker/mc-room-mode-picker.styles.ts
/** Boxes in a row with the info under them; from 900px the info sits beside the boxes. */
var McRoomModePickerStyles = i`
  :host {
    display: block;
    position: absolute;
    inset: 0;
    container-type: inline-size;
  }
  .layout {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .tiles {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
  }
  /* A short screen (a phone held sideways) caps the boxes so the info and the buttons stay in reach. */
  mc-room-mode-tile {
    aspect-ratio: 1 / 1.5;
    width: 100%;
    max-height: max(180px, 48vh);
  }
  .buttons {
    display: grid;
    grid-template-columns: 2fr 3fr;
    gap: 12px;
    height: 48px;
  }
  @container (min-width: 900px) {
    .layout {
      display: grid;
      grid-template-columns: 62% minmax(0, 1fr);
      gap: 18px;
      align-items: center;
    }
    mc-room-mode-tile {
      aspect-ratio: 1 / 1.7;
    }
  }
`;
// src/views/room-mode/mc-room-mode-picker/McRoomModePicker.ts
/**
* # Game mode picker (dialog)
* The room host's "Choose a game mode", over the lobby: three boxes (Standard, Epic, Competitive) with their villain art,
* the info panel of the mode in focus, and Close / Play. A wide dialog sets the boxes at the left and the info beside
* them; a narrow one stacks the info under the boxes. A tap on a box picks it (a mouse resting on one shows its info
* first); Play hands the pick back. The body scrolls natively when the screen is short.
*
* Focus stops: `mode:<id>` (three), `play`, `cancel`.
*
* Needs `@mc/ui` defined (`mc-dialog`, `mc-press-card`, `mc-popup-button`).
*
* @element mc-room-mode-picker
* @prop model - `RoomModePickerModel`.
* @fires mc-room-mode - `pick`, `over`, `play` or `cancel`.
*/
var McRoomModePicker = class extends i$1 {
	static styles = [ThemeStyles, McRoomModePickerStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
		new FeatureRelay(this, ROOM_MODE_FEATURE);
	}
	/** The dialog's native scroller, for the pad's stick. */
	get scroller() {
		return this.renderRoot.querySelector("mc-dialog")?.scroller ?? null;
	}
	#activate = (event) => {
		const key = ownedDialogKey(event, ["play", "cancel"]);
		if (key) this.dispatchEvent(roomModeEvent({ type: key === "play" ? "play" : "cancel" }));
	};
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<mc-dialog
      .heading=${m.title}
      .width=${1160}
      @mc-dialog-dismiss=${(event) => {
			if (ownedDialogDismiss(event)) this.dispatchEvent(roomModeEvent({ type: "cancel" }));
		}}
      @mc-activate=${this.#activate}
    >
      <div class="layout">
        <div class="tiles">${m.tiles.map((tile) => b`<mc-room-mode-tile .model=${tile}></mc-room-mode-tile>`)}</div>
        <mc-room-mode-info class="info" .model=${m.info}></mc-room-mode-info>
      </div>
      <div slot="footer" class="buttons">
        ${dialogButton({
			key: "cancel",
			label: m.cancelLabel,
			kind: "secondary"
		}, {})}
        ${dialogButton({
			key: "play",
			label: m.playLabel,
			kind: "primary",
			...m.playDisabled !== void 0 ? { disabled: m.playDisabled } : {}
		}, {})}
      </div>
    </mc-dialog>`;
	}
};
// src/views/room-mode/mc-room-mode-picker/mc-room-mode-picker.ts
if (!customElements.get("mc-room-mode-picker")) customElements.define("mc-room-mode-picker", McRoomModePicker);
// src/scenes/room-mode-picker.ts
var FOCUS_ORDER = [
	...ROOM_MODES.map((mode) => `mode:${mode}`),
	"play",
	"cancel"
];
/** The mode a focus stop key names (`mode:epic`), or null. */
var modeOfKey = (key) => ROOM_MODES.find((mode) => key === `mode:${mode}`) ?? null;
var RoomModePickerOverlay = class extends OverlayScene {
	#data = {
		current: "standard",
		onChoose: () => void 0
	};
	#picked = "standard";
	#over = null;
	constructor() {
		super(SCENES.roomModePicker);
	}
	init(data) {
		this.#data = data;
		this.#picked = data.current;
		this.#over = null;
	}
	create() {
		this.openOverlay({
			tag: "mc-room-mode-picker",
			redraw: () => this.#draw(),
			route: {
				onCancel: () => this.#stop(),
				primary: () => "play",
				onFocusChange: (key) => this.#setOver(modeOfKey(key))
			}
		}).element.addEventListener("mc-room-mode", (event) => {
			if (event.detail.type !== "over" && !this.takePress()) return;
			this.#heard(event.detail);
		});
		const off = this.#data.watch ? onRoomState((state) => {
			if (state.role !== "host" || state.connection === "ended" || state.started) this.#stop();
		}) : null;
		this.events.once("shutdown", () => off?.());
		this.#draw();
	}
	#heard(detail) {
		switch (detail.type) {
			case "pick":
				this.#picked = detail.mode;
				this.#over = null;
				return this.#draw();
			case "over": return this.#setOver(detail.mode);
			case "play": return this.#play();
			case "cancel": return this.#stop();
		}
	}
	/** Shows the info of the mode under the pointer or the ring (null: the pick's). */
	#setOver(mode) {
		const mounted = this.overlay;
		if (mode === this.#over || !this.sys.isActive() || !mounted) return;
		this.#over = mode;
		mounted.element.model = this.#model();
	}
	#play() {
		if (this.#picked === this.#data.current) return;
		this.#data.onChoose(this.#picked);
		this.#stop();
	}
	#stop() {
		if (this.sys.isActive()) this.scene.stop();
	}
	#model() {
		const label = t(ROOM_MODE_COPY[this.#picked].title);
		const same = this.#picked === this.#data.current;
		const focus = ROOM_MODE_COPY[modeInFocus(this.#picked, this.#over)];
		return {
			title: t("room.modes.pick"),
			tiles: ROOM_MODES.map((mode) => ({
				mode,
				title: t(ROOM_MODE_COPY[mode].title),
				tagline: t(ROOM_MODE_COPY[mode].tagline),
				art: ROOM_MODE_COPY[mode].art.map((id) => villainPicture(id)?.url ?? null),
				picked: mode === this.#picked,
				flag: "✔"
			})),
			info: {
				title: t(focus.title),
				tagline: t(focus.tagline),
				facts: focus.facts.map((fact) => ({
					label: t(fact.label),
					text: t(fact.text)
				}))
			},
			cancelLabel: t("epic.sheet.close"),
			playLabel: same ? t("room.modes.current", { mode: label }) : t("room.modes.use", { mode: label }),
			playDisabled: same ? label : void 0
		};
	}
	/** Sets the dialog's model and gives the route its stops once it has drawn. */
	#draw() {
		this.present((element) => {
			element.model = this.#model();
		}, { order: FOCUS_ORDER });
	}
};
export { RoomModePickerOverlay };
