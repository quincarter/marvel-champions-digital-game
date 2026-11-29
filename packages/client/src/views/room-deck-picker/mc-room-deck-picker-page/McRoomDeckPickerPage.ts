import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles, type McDeckDetails, type McDeckGrid } from "@mc/ui";
import "../../../components/room-deck-picker/mc-picker-controls/mc-picker-controls.js";
import {
  ROOM_PICKER_EVENT,
  type RoomDeckPickerPageModel,
  type RoomPickerEvent,
} from "../../../components/room-deck-picker/room-deck-picker.types.js";
import { McRoomDeckPickerPageStyles } from "./mc-room-deck-picker-page.styles.js";

/**
 * # Room deck picker (page)
 * The whole screen as one element that only composes sections and holds no state: the ink top bar, the controls (search,
 * Grid / List, Build, Import), the decks (`mc-deck-grid`) and, for the open deck, its details (`mc-deck-details`), which
 * slide in beside the decks on a wide screen and are a sheet over the whole screen under the bar on a phone or a portrait
 * tablet. A note (`mc-toast`) says why a press did nothing; while a deck is on its way a dialog stands over everything
 * and the screen under it is inert (a second press does nothing). Layout is CSS.
 *
 * Needs `@mc/ui` defined. The scene mounts it in a `DomRegion`, sets `model` and listens for `mc-room-picker` (typed), the
 * fields' own `mc-search` / `mc-submit` / `mc-search-focus`, and the card events its pictures raise.
 *
 * @element mc-room-deck-picker-page
 * @prop model - `RoomDeckPickerPageModel`.
 * @fires mc-room-picker - `RoomPickerEvent`: from the bar, the decks, the details and the controls.
 */
export class McRoomDeckPickerPage extends LitElement {
  static override styles = [ThemeStyles, McRoomDeckPickerPageStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    compact: { type: Boolean, reflect: true },
    presentation: { type: String, reflect: true },
    still: { type: Boolean, reflect: true },
  };

  declare model: RoomDeckPickerPageModel | null;
  declare compact: boolean;
  declare presentation: string;
  declare still: boolean;

  constructor() {
    super();
    this.model = null;
    this.compact = false;
    this.presentation = "slide";
    this.still = false;
  }

  protected override willUpdate(): void {
    this.compact = this.model?.compact ?? false;
    this.presentation = this.model?.presentation ?? "slide";
    this.still = this.model?.still ?? false;
  }

  /** The decks' scrolling box, for the pad's stick and paging. */
  get decksScroller(): HTMLElement | null {
    return this.renderRoot.querySelector<McDeckGrid>("mc-deck-grid")?.scroller ?? null;
  }

  /** The open details' scrolling body. */
  get detailsScroller(): HTMLElement | null {
    return this.renderRoot.querySelector<McDeckDetails>("mc-deck-details")?.scroller ?? null;
  }

  #say(detail: RoomPickerEvent): void {
    this.dispatchEvent(new CustomEvent<RoomPickerEvent>(ROOM_PICKER_EVENT, { detail, bubbles: true, composed: true }));
  }

  #fromDecks = (event: CustomEvent<{ key: string; disabled?: boolean }>): void => {
    event.stopPropagation();
    const { key, disabled } = event.detail;
    const [kind, ...rest] = key.split(":");
    const id = rest.join(":");
    if (kind === "open") this.#say({ type: "open", id });
    else if (kind === "pick") this.#say({ type: "pick", id, disabled: disabled === true });
  };

  #fromDetails = (event: CustomEvent<{ key: string }>): void => {
    event.stopPropagation();
    const action = event.detail.key.replace("panel:", "");
    if (action === "use" || action === "edit" || action === "close") this.#say({ type: "panel", action });
  };

  override render() {
    const m = this.model;
    if (!m) return nothing;
    const sheet = m.details !== null && m.presentation === "sheet";
    return html`<div class="content" ?inert=${m.busy !== null}>
        <mc-top-bar
          class="bar"
          .heading=${m.bar.title}
          .backLabel=${m.bar.backLabel}
          .backGlyph=${m.bar.backGlyph}
          .right=${m.bar.right}
          ?compact=${m.compact}
          @mc-press=${() => this.#say({ type: "back" })}
        ></mc-top-bar>
        <div class="body">
          <section class="main" ?data-covered=${sheet} ?inert=${sheet}>
            <mc-picker-controls .model=${m.controls}></mc-picker-controls>
            <mc-deck-grid class="decks" .model=${m.decks} @mc-activate=${this.#fromDecks}></mc-deck-grid>
          </section>
          ${
            m.details
              ? html`<mc-deck-details
                  class="details"
                  .model=${m.details}
                  @mc-activate=${this.#fromDetails}
                ></mc-deck-details>`
              : nothing
          }
        </div>
      </div>
      <mc-toast .text=${m.note}></mc-toast>
      ${
        m.busy === null
          ? nothing
          : html`<mc-dialog
              class="veil"
              .heading=${m.busy}
              .width=${340}
              @mc-dialog-grab=${(e: Event) => e.preventDefault()}
            ></mc-dialog>`
      }`;
  }
}
