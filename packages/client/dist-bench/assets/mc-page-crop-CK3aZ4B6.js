import { G as i$1, J as b, K as A, X as i } from "./dom-ring-DIjOu6gq.js";
import { t as coverCropFavoringBeats } from "./comic-crop-DzzCMzeo.js";
// src/components/campaign/mc-page-crop/mc-page-crop.styles.ts
var McPageCropStyles = i`
  :host {
    position: relative;
    display: block;
    overflow: hidden;
    min-width: 0;
    min-height: 0;
  }
  img {
    position: absolute;
    max-width: none;
    height: auto;
    user-select: none;
    pointer-events: none;
  }
  :host([grayscale]) img {
    filter: grayscale(1);
  }
`;
// src/components/campaign/mc-page-crop/McPageCrop.ts
/**
* # Page crop
* A window onto a comic page: the part of the page picture a crop names (an issue's own panels, or a whole page) cover-fitted into the
* element's box and cut off at its edge, never stretched. The crop's page size is known, so the picture is placed without waiting for it to
* load; the box is measured and measured again when it resizes. The crop window leans toward the crop's own panels
* (`coverCropFavoringBeats`) so a blank gutter between two panels is not what shows. Decorative (`aria-hidden`): the part that holds it
* names the page.
*
* @element mc-page-crop
* @prop src - The page picture's URL.
* @prop crop - `RunPageCrop`: the page's file, its size, the crop rect and the panels in it.
* @attr grayscale - The picture in grey.
*/
var McPageCrop = class extends i$1 {
	static styles = [McPageCropStyles];
	static properties = {
		src: { type: String },
		crop: { attribute: false },
		grayscale: {
			type: Boolean,
			reflect: true
		},
		box: { state: true }
	};
	#observer = null;
	constructor() {
		super();
		this.src = "";
		this.crop = null;
		this.grayscale = false;
		this.box = null;
	}
	connectedCallback() {
		super.connectedCallback();
		if (typeof ResizeObserver === "undefined") return;
		this.#observer = new ResizeObserver(() => this.#measure());
		this.#observer.observe(this);
	}
	disconnectedCallback() {
		this.#observer?.disconnect();
		this.#observer = null;
		super.disconnectedCallback();
	}
	firstUpdated() {
		this.#measure();
	}
	#measure() {
		const width = this.clientWidth;
		const height = this.clientHeight;
		if (width <= 0 || height <= 0) return;
		if (this.box?.width !== width || this.box?.height !== height) this.box = {
			width,
			height
		};
	}
	render() {
		const { crop, box } = this;
		if (!crop || !box || !this.src) return A;
		const fit = coverCropFavoringBeats(crop, box);
		return b`<img
      alt=""
      aria-hidden="true"
      src=${this.src}
      style=${`width:${crop.width * fit.scale}px;left:${-fit.cropX * fit.scale}px;top:${-fit.cropY * fit.scale}px`}
    />`;
	}
};
// src/components/campaign/mc-page-crop/mc-page-crop.ts
if (!customElements.get("mc-page-crop")) customElements.define("mc-page-crop", McPageCrop);
