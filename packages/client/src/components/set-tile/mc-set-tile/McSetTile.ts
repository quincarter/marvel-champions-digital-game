import { CardWatchController } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { t } from "../../../i18n/translate.js";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { SET_TILE_FEATURE } from "./mc-set-tile.feature.js";
import type { SetTileEventDetail, SetTileInput, SetTileMode } from "./mc-set-tile.types.js";
import { McSetTileStyles } from "./mc-set-tile.styles.js";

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
export class McSetTile extends LitElement {
  static override styles = McSetTileStyles;

  static override properties: PropertyDeclarations = {
    tile: { attribute: false },
    mode: { type: String, reflect: true },
    stopPrefix: { type: String, attribute: "stop-prefix" },
  };

  declare tile: SetTileInput | null;
  declare mode: SetTileMode;
  declare stopPrefix: string;

  constructor() {
    super();
    this.tile = null;
    this.mode = "wide";
    this.stopPrefix = "modular:";
    new FeatureRelay<SetTileEventDetail>(this, SET_TILE_FEATURE);
    // The picture's hit area is the card picture the popover follows.
    new CardWatchController(this, ".over", () => {
      const picture = this.tile?.picture;
      return picture ? { cardId: picture.cardId, ...(picture.face ? { face: picture.face } : {}) } : null;
    });
  }

  override render() {
    const tile = this.tile;
    if (!tile) return nothing;
    const phone = this.mode === "phone";
    const id = tile.id;
    const cards = tile.picture ? ({ type: "cards", id } as const) : null;
    const toggle = tile.barred ? null : ({ type: "toggle", id } as const);
    const fan = tile.fan && tile.fan.length > 1 ? tile.fan : null;
    const picture = fan
      ? html`<div class="pic fan" style=${`--fan: ${fan.length}`}>
          ${fan.map(
            (card, index) =>
              html`<div
                class=${card.landscape ? "card landscape" : "card"}
                style=${`--at: ${index}; z-index: ${fan.length - index}`}
              >
                <mc-picture-tile .picture=${card.source} frame="1.5" ground="parchment"></mc-picture-tile>
              </div>`,
          )}
        </div>`
      : tile.picture
        ? html`<div class="pic">
            <mc-picture-tile .picture=${tile.picture.source} frame="1.5" ground="parchment"></mc-picture-tile>
          </div>`
        : nothing;
    const hits = tile.picture
      ? html`<mc-hit-area class="over" .action=${cards}></mc-hit-area>
          <mc-chip link class="tab" label=${t("tableSetup.cardsTab")} .action=${cards}></mc-chip>`
      : nothing;
    // Wide: a tag at the top right (the name keeps clear of it). Phone: the tag leads the meta line, clear of the picture.
    const stripe = tile.extra ? html`<span class="extra-stripe"></span>` : nothing;
    const tag = tile.extra && !phone ? html`<span class="extra-tag">${t("tableSetup.extraTag")}</span>` : nothing;
    if (phone) {
      return html`<mc-check-row
          class=${[fan ? "fanned" : tile.picture ? "pictured" : "", tile.extra ? "extra" : ""].join(" ").trim()}
          style=${fan ? `--fan: ${fan.length}` : ""}
          .stop=${`${this.stopPrefix}${id}`}
          name=${tile.name}
          meta=${tile.extra ? `${t("tableSetup.extraTag")} · ${tile.label}` : tile.label}
          ?checked=${tile.selected}
          .action=${toggle}
          .holdAction=${cards}
        ></mc-check-row
        >${stripe}${picture}${hits}`;
    }
    return html`<mc-press-card
        class=${tile.extra ? "extra" : ""}
        .stop=${`${this.stopPrefix}${id}`}
        ?selected=${tile.selected}
        ?dim=${tile.dim}
        .action=${toggle}
        .holdAction=${cards}
      >
        <div
          class=${[fan ? "copy fanned" : "copy", tile.extra ? "extra" : ""].join(" ").trim()}
          style=${`${tile.picture ? "" : "--pic-room:0px"}${fan ? `--fan: ${fan.length}` : ""}`}
        >
          <div class="name">${tile.name}</div>
          <div class="label">${tile.label}</div>
        </div>
      </mc-press-card>
      <div class=${tile.dim ? "dimmed" : ""}>${picture}</div>
      ${stripe}${tag}${hits}`;
  }
}
