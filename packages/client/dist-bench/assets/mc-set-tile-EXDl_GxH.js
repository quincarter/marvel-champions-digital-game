import { B as BlockStyles, G as i$1, H as ScrollerStyles, J as b, K as A, U as InkTextStyles, W as BaseStyles, X as i, w as CardWatchController, z as PressSurfaceStyles } from "./dom-ring-DIjOu6gq.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { n as defineFeature, t as FeatureRelay } from "./feature-relay-DTyu1jQK.js";
// src/components/set-tile/mc-set-tile/mc-set-tile.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against SetTileEventDetail). */
var SET_TILE_FEATURE = defineFeature("mc-set-tile", {
	toggle: { id: ["string"] },
	cards: { id: ["string"] }
});
// src/components/set-tile/shared/set-type.styles.ts
/** The set tiles and Set up the table share this type scale, over the shared layers: a name in Bangers shrunk by its width, a label, a meta line. */
var SetTypeStyles = i`
  .name {
    font-family: var(--mc-font-display);
    letter-spacing: 2px;
    text-transform: uppercase;
    font-size: var(--name-size, 15px);
    line-height: 1.15;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .label {
    font-size: var(--mc-small-10, 10px);
    font-weight: 700;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    opacity: 0.7;
    line-height: 1.2;
  }
  .meta {
    font-size: 13px;
    line-height: 1.2;
    opacity: 0.8;
  }
`;
// src/components/set-tile/mc-set-tile/mc-set-tile.styles.ts
var McSetTileStyles = [
	BaseStyles,
	BlockStyles,
	InkTextStyles,
	PressSurfaceStyles,
	ScrollerStyles,
	SetTypeStyles,
	i`
    :host {
      display: block;
      position: relative;
      min-height: var(--tile-height, 66px);
    }
    mc-press-card,
    mc-check-row {
      height: 100%;
    }
    .copy {
      padding-left: var(--pic-room, 40px);
      min-height: 40px;
      padding-bottom: 14px;
    }
    .copy .name {
      --name-size: 15px;
    }
    .copy .label {
      margin-top: 4px;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .pic {
      position: absolute;
      left: 6px;
      top: 5px;
      bottom: 5px;
      aspect-ratio: 5 / 7;
      pointer-events: none;
      z-index: 1;
    }
    .pic mc-picture-tile {
      display: block;
      width: 100%;
      height: 100%;
    }
    .over {
      left: 0;
      top: 0;
      bottom: 0;
      width: calc(var(--pic-room, 40px) + 4px);
    }
    .tab {
      position: absolute;
      z-index: 1;
      right: 4px;
      bottom: 4px;
      padding: 2px 4px;
    }
    :host([mode="phone"]) .pic {
      left: auto;
      right: 22px;
      top: 4px;
      bottom: 20px;
    }
    :host([mode="phone"]) .over {
      left: auto;
      right: 0;
      width: 76px;
      top: 0;
      bottom: 0;
    }
    :host([mode="phone"]) .tab {
      right: 8px;
      bottom: 3px;
      padding: 0;
    }
    /* A fan of two or three cards: each fitted in a square of the picture's height, overlapped by 46% from the left. */
    .pic.fan {
      --pic-h: calc(var(--tile-height, 66px) - 10px);
      aspect-ratio: auto;
      width: calc(var(--pic-h) * (1 + 0.46 * (var(--fan, 1) - 1)));
    }
    :host([mode="phone"]) .pic.fan {
      --pic-h: calc(var(--tile-height, 66px) - 24px);
    }
    .fan .card {
      position: absolute;
      top: 0;
      bottom: 0;
      left: calc(var(--pic-h) * 0.46 * var(--at, 0));
      width: var(--pic-h);
      display: grid;
      place-items: center;
    }
    .fan .card mc-picture-tile {
      height: 100%;
      width: auto;
      aspect-ratio: 5 / 7;
    }
    .fan .card.landscape mc-picture-tile {
      width: 100%;
      height: auto;
      aspect-ratio: 7 / 5;
    }
    .copy.fanned {
      padding-left: calc((var(--tile-height, 66px) - 10px) * (1 + 0.46 * (var(--fan, 1) - 1)) + 14px);
    }
    /* On a phone the picture sits at the row's end: the name and count stop short of it instead of running under it. */
    mc-check-row.pictured {
      --mc-check-row-end: 84px;
    }
    mc-check-row.fanned {
      --mc-check-row-end: calc((var(--tile-height, 66px) - 24px) * (1 + 0.46 * (var(--fan, 1) - 1)) + 34px);
    }
    .dimmed .pic {
      opacity: 0.6;
    }
  `
];
// src/components/set-tile/mc-set-tile/McSetTile.ts
/**
* # Set tile
* One candidate modular set, for any screen that picks sets (Set up the table, the Civil War builder). Wide: a white tile with the set's picture at the left, its name, its count line and a
* "Cards" tab at the foot; chosen = a red border, a set the scenario may not use is faded with its reason where the count
* goes. Phone: a checkbox row with the picture at its end. The tile toggles the set; its picture and its tab open the
* set's cards (areas laid over it, not children of it), and a hold or Inspect does too. A mouse over the picture raises
* the card hover (`watchCard`), and a hold on it Inspects the card.
*
* @element mc-set-tile
* With `tile.fan` of two or three cards the picture is a small overlapped fan of them (the Civil War builder's tile),
* first card in front, each fitted in a square; the name and count keep clear of it.
* @prop tile - What it shows (`SetTileInput`).
* @attr mode - wide | phone.
* @attr stop-prefix - What the tile's focus stop key starts with (`modular:`; the Civil War builder says `civil:set:`).
* @fires mc-set-tile - `toggle` on a tap, `cards` on the picture, the tab or a hold (`SetTileEventDetail`); the screen's own section maps them to its event.
*/
var McSetTile = class extends i$1 {
	static styles = McSetTileStyles;
	static properties = {
		tile: { attribute: false },
		mode: {
			type: String,
			reflect: true
		},
		stopPrefix: {
			type: String,
			attribute: "stop-prefix"
		}
	};
	constructor() {
		super();
		this.tile = null;
		this.mode = "wide";
		this.stopPrefix = "modular:";
		new FeatureRelay(this, SET_TILE_FEATURE);
		new CardWatchController(this, ".over", () => {
			const picture = this.tile?.picture;
			return picture ? {
				cardId: picture.cardId,
				...picture.face ? { face: picture.face } : {}
			} : null;
		});
	}
	render() {
		const tile = this.tile;
		if (!tile) return A;
		const phone = this.mode === "phone";
		const id = tile.id;
		const cards = tile.picture ? {
			type: "cards",
			id
		} : null;
		const toggle = tile.barred ? null : {
			type: "toggle",
			id
		};
		const fan = tile.fan && tile.fan.length > 1 ? tile.fan : null;
		const picture = fan ? b`<div class="pic fan" style=${`--fan: ${fan.length}`}>
          ${fan.map((card, index) => b`<div
                class=${card.landscape ? "card landscape" : "card"}
                style=${`--at: ${index}; z-index: ${fan.length - index}`}
              >
                <mc-picture-tile .picture=${card.source} frame="1.5" ground="parchment"></mc-picture-tile>
              </div>`)}
        </div>` : tile.picture ? b`<div class="pic">
            <mc-picture-tile .picture=${tile.picture.source} frame="1.5" ground="parchment"></mc-picture-tile>
          </div>` : A;
		const hits = tile.picture ? b`<mc-hit-area class="over" .action=${cards}></mc-hit-area>
          <mc-chip link class="tab" label=${t("tableSetup.cardsTab")} .action=${cards}></mc-chip>` : A;
		if (phone) return b`<mc-check-row
          class=${fan ? "fanned" : tile.picture ? "pictured" : ""}
          style=${fan ? `--fan: ${fan.length}` : ""}
          .stop=${`${this.stopPrefix}${id}`}
          name=${tile.name}
          meta=${tile.label}
          ?checked=${tile.selected}
          .action=${toggle}
          .holdAction=${cards}
        ></mc-check-row
        >${picture}${hits}`;
		return b`<mc-press-card
        .stop=${`${this.stopPrefix}${id}`}
        ?selected=${tile.selected}
        ?dim=${tile.dim}
        .action=${toggle}
        .holdAction=${cards}
      >
        <div
          class=${fan ? "copy fanned" : "copy"}
          style=${`${tile.picture ? "" : "--pic-room:0px"}${fan ? `--fan: ${fan.length}` : ""}`}
        >
          <div class="name">${tile.name}</div>
          <div class="label">${tile.label}</div>
        </div>
      </mc-press-card>
      <div class=${tile.dim ? "dimmed" : ""}>${picture}</div>
      ${hits}`;
	}
};
// src/components/set-tile/mc-set-tile/mc-set-tile.ts
if (!customElements.get("mc-set-tile")) customElements.define("mc-set-tile", McSetTile);
export { SetTypeStyles as t };
