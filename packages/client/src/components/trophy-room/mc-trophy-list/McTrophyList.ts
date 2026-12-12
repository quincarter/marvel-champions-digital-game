import { ThemeStyles } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ScrollMemory } from "../../../dom/scroll-memory.js";
import { ScrollRegionController } from "../../../dom/scroll-region.controller.js";
import { settleElements } from "../../../dom/element-settle.js";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { type TrophyRoomEventDetail } from "../shared/trophy-room-events.types.js";
import { TROPHY_ROOM_FEATURE } from "../shared/trophy-room-events.feature.js";
import { McTrophyListStyles } from "./mc-trophy-list.styles.js";
import { trophyKeyOf, type McTrophyListProps, type TrophyListModel } from "./mc-trophy-list.types.js";
import "../mc-trophy-family/mc-trophy-family.js";
import "../mc-trophy-group/mc-trophy-group.js";
import "../mc-trophy-tile/mc-trophy-tile.js";

/**
 * # Trophy list
 * Every family's heading and, under an open family, its achievement cards, in one natively scrolling column: a
 * `mc-trophy-family` per family, a `mc-trophy-group` label per pack inside Mods and a `mc-trophy-tile` per achievement
 * (a long list only draws the cards near the view). A tap on a heading says `{ type: "family", id }`, on a card
 * `{ type: "achievement", id }`. Headings and cards are focus stops (`sec:<id>`, `row:<id>`); the focus route scrolls the
 * one it lands on into view. Its place is kept by the shared `ScrollRegionController` in the `memory` it is given.
 *
 * Needs `@mc/ui` defined (`mc-section-heading`, `mc-progress-bar`, `mc-empty-state`).
 *
 * @element mc-trophy-list
 * @prop model - The rows (`TrophyListModel`).
 * @attr phone - A slimmer heading and a taller card.
 * @attr flow - The list is drawn at its full height and does not scroll itself: its page scrolls it along with everything
 *   above it (a short screen with the filters open). Touch then moves the page, and the list's place is held, not recorded.
 * @fires mc-trophy-room - `{ type: "family" | "achievement", id }`.
 */
export class McTrophyList extends LitElement implements McTrophyListProps {
  static override styles = [ThemeStyles, McTrophyListStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    phone: { type: Boolean, reflect: true },
    flow: { type: Boolean, reflect: true },
    memory: { attribute: false },
  };

  declare model: TrophyListModel;
  declare phone: boolean;
  declare flow: boolean;
  /** Where the list was left, owned by the scene (it outlives this element: a visit to Stats and back). */
  declare memory: ScrollMemory;

  constructor() {
    super();
    this.model = { rows: [], groupLabels: {} };
    this.phone = false;
    this.flow = false;
    this.memory = new ScrollMemory();
    // The shared lifecycle: the place is remembered under one key as the list scrolls (or is moved through `scrollRegionBy`)
    // and put back when the list is drawn again.
    new ScrollRegionController(this, {
      scroller: () => this.scroller,
      // A flowing list is not scrolled by itself: nothing is recorded or restored for it.
      key: () => (this.flow ? "" : this.#placeKey),
      memory: () => this.memory,
      // The families and the cards draw after the list does: until then it is too short to be put back where it was.
      ready: () => settleElements(this, () => this.isConnected),
    });
    new FeatureRelay<TrophyRoomEventDetail>(this, TROPHY_ROOM_FEATURE);
  }

  /** Which list this is: a search's results and the families each keep their own place. */
  get #placeKey(): string {
    return this.model.searching ? "search" : "list";
  }

  /** The list's own scrolling box (the stick and the Page keys move it; the scene keeps and puts back its place). */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".scroller");
  }

  #placeBeforeFlow: number | null = null;

  protected override willUpdate(changed: Map<PropertyKey, unknown>): void {
    // The place as the scroll events last recorded it, before drawing the list full height clamps the scroller to 0.
    if (changed.has("flow")) this.#placeBeforeFlow = this.memory.get(this.#placeKey);
  }

  protected override updated(changed: Map<PropertyKey, unknown>): void {
    if (!changed.has("flow") || this.#placeBeforeFlow === null) return;
    const place = this.#placeBeforeFlow;
    this.#placeBeforeFlow = null;
    this.memory.keep(this.#placeKey, place);
    // Back to scrolling itself: the scroller is put where it was left.
    const scroller = this.scroller;
    if (!this.flow && scroller && scroller.scrollTop !== place) scroller.scrollTop = place;
  }

  override render() {
    const { rows, groupLabels, emptyNote } = this.model;
    return html`<div class="scroller" tabindex="-1" data-key="list">
      ${rows.length === 0 && emptyNote ? html`<mc-empty-state align="center" size="14" .message=${emptyNote}></mc-empty-state>` : nothing}
      ${repeat(
        rows,
        (row) => trophyKeyOf(row),
        (row) => {
          if (row.kind === "section")
            return html`<mc-trophy-family
              ?phone=${this.phone}
              .stop=${trophyKeyOf(row)}
              .action=${{ type: "family", id: row.id } satisfies TrophyRoomEventDetail}
              .model=${row}
            ></mc-trophy-family>`;
          if (row.kind === "group")
            return html`<mc-trophy-group .model=${row} .label=${groupLabels[row.id] ?? row.title}></mc-trophy-group>`;
          return html`<mc-trophy-tile
            .stop=${trophyKeyOf(row)}
            .action=${{ type: "achievement", id: row.id } satisfies TrophyRoomEventDetail}
            .model=${row}
          ></mc-trophy-tile>`;
        },
      )}
    </div>`;
  }
}
