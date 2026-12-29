import { html, LitElement, nothing, svg, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { styleMap } from "lit/directives/style-map.js";
import type { MatPickAction, MatThumb, MatTileView } from "./mc-mat-shelf.types.js";
import { McMatShelfStyles } from "./mc-mat-shelf.styles.js";

/** A printed card's width over its height: what turns a crop's share of the height into the tile's own width. */
const SCAN_ASPECT = 0.716;
const percent = (share: number): string => `${share * 100}%`;

const LOCK = svg`<svg class="lock" viewBox="0 0 24 28" aria-hidden="true">
  <path class="shackle" d="M7 13V8a5 5 0 0 1 10 0v5"></path>
  <rect class="case" x="3" y="12" width="18" height="14" rx="2"></rect>
  <path class="keyway" d="M12 17v4"></path>
</svg>`;

function thumbOf(thumb: MatThumb) {
  if (thumb.kind === "add") {
    return html`<svg class="plus" viewBox="0 0 30 30" aria-hidden="true"><path d="M15 4V26M4 15H26"></path></svg>`;
  }
  if (thumb.kind === "swatch") {
    return thumb.hue === null
      ? html`<span class="swatch"></span>`
      : html`<span class="swatch tinted" style=${styleMap({ "--mat-hue": String(thumb.hue) })}></span>`;
  }
  const { crop, focus } = thumb;
  const style = crop
    ? {
        width: percent(1 / crop.width),
        marginLeft: percent(-crop.x / crop.width),
        marginTop: percent(-crop.y / crop.width / SCAN_ASPECT),
      }
    : { objectPosition: `${percent(focus?.x ?? 0.5)} ${percent(focus?.y ?? 0.25)}` };
  return html`<img
    class=${crop ? "scan" : "full"}
    src=${thumb.url}
    alt=""
    loading="lazy"
    decoding="async"
    draggable="false"
    style=${styleMap(style)}
  />`;
}

/**
 * # Mat shelf
 * One side's mats as picture tiles (`mc-press-card`): the picture, the name and a line about it. The chosen one wears
 * the red ring; a locked one is dark under a lock and still takes a press, so its owner can say what opens it.
 *
 * @element mc-mat-shelf
 * @prop tiles - `MatTileView[]`.
 * @prop side - "hero" or "villain": what the press says.
 * @prop heading - The shelf's title, already translated.
 * @prop lockedWord - Read by a screen reader on a locked tile.
 * @attr stop-prefix - A tile's stop is this, the side, "-" and the mat's id.
 * @slot editor - What the first tile opens: drawn across the shelf under the first row, read after that tile.
 * @fires mc-pressed - `PressDetail` with a `MatPickAction`, from the tile pressed.
 */
export class McMatShelf extends LitElement {
  static override styles = McMatShelfStyles;

  static override properties: PropertyDeclarations = {
    tiles: { attribute: false },
    side: { type: String },
    heading: { type: String },
    lockedWord: { type: String, attribute: "locked-word" },
    stopPrefix: { type: String, attribute: "stop-prefix" },
  };

  declare tiles: readonly MatTileView[];
  declare side: "hero" | "villain";
  declare heading: string;
  declare lockedWord: string;
  declare stopPrefix: string;

  constructor() {
    super();
    this.tiles = [];
    this.side = "hero";
    this.heading = "";
    this.lockedWord = "";
    this.stopPrefix = "";
  }

  override render() {
    return html`<h4>${this.heading}</h4>
      <div class="tiles" role="group" aria-label=${this.heading}>
        ${repeat(
          this.tiles,
          (tile) => tile.id,
          (tile, index) =>
            html`<mc-press-card
                aria-expanded=${tile.open === undefined ? nothing : String(tile.open)}
                ?data-open=${tile.open === true}
                .stop=${`${this.stopPrefix}${this.side}-${tile.id}`}
                ?selected=${tile.selected}
                .action=${{ type: "mat", side: this.side, id: tile.id } satisfies MatPickAction}
              >
                <span class="picture" data-kind=${tile.thumb.kind} ?data-locked=${tile.locked}>
                  ${thumbOf(tile.thumb)} ${tile.locked ? LOCK : nothing}
                </span>
                <span class="name">${tile.name}</span>
                <span class="about">${tile.about}</span>
                ${tile.locked ? html`<span class="hidden-word">${this.lockedWord}</span>` : nothing} </mc-press-card
              >${index === 0 ? html`<slot name="editor"></slot>` : nothing}`,
        )}
      </div>`;
  }
}
