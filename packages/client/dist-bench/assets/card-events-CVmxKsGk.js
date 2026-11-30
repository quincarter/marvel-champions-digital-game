import { U as hoverSlotOf } from "./widgets-BW_6LTr4.js";
// src/dom/card-events.ts
var CardEvents = class {
	#region;
	#current = null;
	/** Called with the card to inspect (a press-and-hold on a picture); the scene opens Inspect. */
	onInspect = () => void 0;
	/**
	* Adds what the popover needs for a picture whose card no pool has (the Mod Store before an install: the card record, the
	* picture to show); called as the hovered picture is read, so it sees the scene's current state.
	*/
	enrich = (rect) => rect;
	/**
	* The card record of a picture whose card is in no installed pool (a finished game's custom hero, its pack since removed):
	* the hover popover draws from it. Absent: the card is looked up by id.
	*/
	recordOf = () => void 0;
	constructor(region) {
		this.#region = region;
		const el = region.element;
		el.addEventListener("mc-card-hover", this.#enter);
		el.addEventListener("mc-card-hover-end", this.#leave);
		el.addEventListener("mc-card-inspect", this.#inspect);
	}
	#enter = (event) => {
		const target = event.composedPath()[0];
		if (!(target instanceof Element)) return;
		const box = this.#region.rectOf(target);
		const { cardId, face } = event.detail;
		const card = this.recordOf(cardId);
		this.#current = {
			target,
			cardId,
			face,
			rect: {
				...box,
				cardId,
				through: true,
				...face ? { face } : {},
				...card ? { card } : {}
			}
		};
	};
	#leave = (event) => {
		const origin = event.composedPath()[0];
		if (this.#current?.cardId === event.detail.cardId && (!origin || origin === this.#current.target)) this.#current = null;
	};
	#inspect = (event) => this.onInspect(event.detail.cardId, event.detail.face);
	/** The hovered picture, for `HoverPreviewDeps.cardIds` (empty while the mouse is on no card picture). */
	hovered() {
		if (this.#current && !this.#current.target.isConnected) this.#current = null;
		return this.#current ? /* @__PURE__ */ new Map([[hoverSlotOf(this.#current.cardId, "panel"), this.enrich(this.#current.rect)]]) : /* @__PURE__ */ new Map();
	}
	destroy() {
		const el = this.#region.element;
		el.removeEventListener("mc-card-hover", this.#enter);
		el.removeEventListener("mc-card-hover-end", this.#leave);
		el.removeEventListener("mc-card-inspect", this.#inspect);
	}
};
export { CardEvents as t };
