import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { t, tPlural } from "../../../i18n/translate.js";
import "../../set-tile/mc-set-tile/mc-set-tile.js";
import type { SetTileEventDetail, SetTileInput } from "../../set-tile/mc-set-tile/mc-set-tile.types.js";
import type { ModularStepView, SetTileView } from "../../../view/civil-war-builder-model.js";
import { CIVIL_WAR_EVENT, type CivilMode, type CivilPictures, type CivilWarEventDetail } from "../civil-war.types.js";
import { CIVIL_WAR_FEATURE } from "../civil-war.feature.js";
import { McCivilSetsStyles } from "./mc-civil-sets.styles.js";

/**
 * # Civil War modular sets
 * Step 4: the counter line, then the candidate sets in sections (this side's, the others, and the other side's behind a
 * fold). Each set is the shared `mc-set-tile` (the tile Set up the table draws too; this screen maps its neutral `mc-set-tile` event to its own; its stops are `civil:set:<id>`): a white tile with the set's
 * most recognizable card, its name and a line of "Recommended", why it cannot be picked now or its card count, red-bordered
 * when chosen, faded when it cannot be picked; a tap picks it and its picture or "Cards" tab opens the cards in the set. A
 * blind scenario shows only how many are chosen.
 *
 * @element mc-civil-sets
 * @prop modular - `ModularStepView`.
 * @prop pictures - `CivilPictures`.
 * @attr mode - wide | tablet | phone.
 * @fires mc-civil-war - `act` for a tile or the fold, `sheet` to open its cards.
 */
export class McCivilSets extends LitElement {
  static override styles = [McCivilSetsStyles];

  static override properties: PropertyDeclarations = {
    modular: { attribute: false },
    pictures: { attribute: false },
    mode: { type: String, reflect: true },
  };

  declare modular: ModularStepView | null;
  declare pictures: CivilPictures | null;
  declare mode: CivilMode;
  constructor() {
    super();
    this.modular = null;
    this.pictures = null;
    this.mode = "wide";
    new FeatureRelay<CivilWarEventDetail>(this, CIVIL_WAR_FEATURE);
  }

  /** The neutral tile's event, as the builder's: a toggle is the tile's builder action, the cards open the sheet. */
  #tileSaid(tile: SetTileView, event: CustomEvent<SetTileEventDetail>): void {
    event.stopPropagation();
    if (event.detail.type === "toggle") this.#say({ type: "act", action: tile.action });
    else this.#say({ type: "sheet", id: event.detail.id });
  }

  #say(detail: CivilWarEventDetail): void {
    this.dispatchEvent(
      new CustomEvent<CivilWarEventDetail>(CIVIL_WAR_EVENT, { detail, bubbles: true, composed: true }),
    );
  }

  #tileOf(tile: SetTileView): SetTileInput {
    const face = tile.faces[0];
    const count = [tPlural("tableSetup.cardsN", tile.cardCount), tile.descriptor]
      .filter((x): x is string => Boolean(x))
      .join(" · ");
    const recommended = tile.recommended ? t("civilWar.recommended") : null;
    const label = [recommended, tile.capNote ?? null, tile.disabledReason ?? count].filter(Boolean).join(" · ");
    return {
      id: tile.id,
      name: tile.name,
      label:
        tile.enabled || tile.capNote ? [recommended, tile.capNote ?? null, count].filter(Boolean).join(" · ") : label,
      selected: tile.selected,
      // A tap on a set that cannot be picked still says why: the builder's refusal is its status line.
      barred: false,
      dim: !tile.enabled,
      picture:
        face && this.pictures ? { source: this.pictures.face(face), cardId: face.cardId, face: face.face } : null,
      // The old tile's fan: up to three of the set's cards, overlapped.
      fan: this.pictures
        ? tile.faces.slice(0, 3).map((f) => ({
            source: this.pictures!.face(f),
            cardId: f.cardId,
            face: f.face,
            landscape: f.landscape,
          }))
        : [],
    };
  }

  override render() {
    const modular = this.modular;
    if (!modular) return nothing;
    const counter = modular.hidden
      ? t("civilWar.setsHidden", { chosen: modular.chosen })
      : `${modular.counterLine}${modular.hint ? ` ${modular.hint}.` : ""}`;
    const tileMode = this.mode === "phone" ? "phone" : "wide";
    return html`<p class="counter">${counter}</p>
      ${repeat(
        modular.sections,
        (section) => section.key,
        (section) =>
          html`<section>
            ${
              section.key === "otherSide"
                ? html`<mc-press-card
                    class="fold"
                    .stop=${"civil:other-side"}
                    .action=${{ type: "act", action: "civil:other-side" } satisfies CivilWarEventDetail}
                    >${
                      section.expanded
                        ? `▾ ${t("civilWar.otherSideOpen", { label: section.label })}`
                        : `▸ ${section.collapsedLine ?? section.label}`
                    }</mc-press-card
                  >`
                : html`<h3 class="label">${section.label}</h3>`
            }
            <div class="tiles">
              ${repeat(
                section.tiles,
                (tile) => tile.id,
                (tile) =>
                  html`<mc-set-tile
                    stop-prefix="civil:set:"
                    mode=${tileMode}
                    .tile=${this.#tileOf(tile)}
                    @mc-set-tile=${(event: CustomEvent<SetTileEventDetail>) => this.#tileSaid(tile, event)}
                  ></mc-set-tile>`,
              )}
            </div>
          </section>`,
      )}`;
  }
}
