import { html, LitElement, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles } from "@mc/ui";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import "../../../components/campaign/mc-campaign-caption/mc-campaign-caption.js";
import "../../../components/roster/mc-roster-note/mc-roster-note.js";
import "../../../components/roster/mc-roster-pairs/mc-roster-pairs.js";
import "../../../components/roster/mc-roster-picker/mc-roster-picker.js";
import "../../../components/roster/mc-roster-seat/mc-roster-seat.js";
import { ROSTER_FEATURE } from "../../../components/roster/roster.feature.js";
import type { McRosterPicker } from "../../../components/roster/mc-roster-picker/McRosterPicker.js";
import type { RosterEvent } from "../../../components/roster/roster.types.js";
import { RosterResponsive } from "../responsive.styles.js";
import { McRosterPageStyles } from "./mc-roster-page.styles.js";
import type { RosterPageModel } from "./mc-roster-page.types.js";

/**
 * # Campaign Roster (page)
 * The whole screen as one element that only composes: the box art faded across the page, the ink top bar, the box's banner in the
 * yellow caption box, the Team-Up strip, the four seat cards, the LOCKED / FREE note, the ink action bar with the one "Sign & open
 * issue #1" button, and the seat's deck picker over all of it while one is open. The scene mounts it in a `DomRegion`, sets `model`,
 * and listens for `mc-roster` (a `RosterEvent`); every control is a `data-stop` the focus route walks.
 *
 * @element mc-roster-page
 * @prop model - `RosterPageModel`.
 * @attr phone - Set from the model: tighter gutters and a 2 by 2 seat grid.
 * @fires mc-roster - `RosterEvent`, from any part.
 */
export class McRosterPage extends LitElement {
  static override styles = [ThemeStyles, RosterResponsive, McRosterPageStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    phone: { type: Boolean, reflect: true },
  };

  declare model: RosterPageModel | null;
  declare phone: boolean;
  readonly #relay = new FeatureRelay<RosterEvent>(this, ROSTER_FEATURE);
  /** The seat whose picker is open: where the focus returns when it closes. */
  #openSeat: number | null = null;

  constructor() {
    super();
    this.model = null;
    this.phone = false;
  }

  /** The open picker, or null. */
  get picker(): McRosterPicker | null {
    return this.renderRoot.querySelector<McRosterPicker>("mc-roster-picker");
  }

  /** The scroller the stick and the page keys move: the picker's list while it is open, else the body. */
  get scroller(): HTMLElement | null {
    return this.picker?.scroller ?? this.renderRoot.querySelector<HTMLElement>(".body");
  }

  protected override willUpdate(): void {
    this.phone = this.model?.phone ?? false;
  }

  protected override updated(changed: PropertyValues): void {
    if (!changed.has("model")) return;
    const open = this.model?.picker ?? null;
    if (open && this.#openSeat === null) {
      // The picker is a modal: the real focus goes into it, and the page behind is inert (see render).
      this.#openSeat = open.seat;
      // This dialog instance, and only while it is still the open one for this seat (a quick close and reopen makes another).
      const picker = this.picker;
      const seat = open.seat;
      void picker?.updateComplete.then(() => {
        if (picker.isConnected && this.picker === picker && this.#openSeat === seat) picker.focusFirst();
      });
    } else if (!open && this.#openSeat !== null) {
      // It closed: the focus goes back to the seat that opened it.
      const seat = this.#openSeat;
      this.#openSeat = null;
      this.renderRoot.querySelector<HTMLElement>(`[data-stop='seat-${seat}']`)?.focus();
    }
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    const bar = m.topBar;
    const sign = m.sign;
    return html`${m.art ? html`<mc-picture-tile class="page-art" .picture=${{ ...m.art, cover: { x: 0.5, y: 0.2 } }} .frame=${0}></mc-picture-tile>` : nothing}
      <mc-top-bar
        ?inert=${!!m.picker}
        .heading=${bar.title}
        .right=${bar.right}
        .backLabel=${bar.backLabel}
        .backName=${bar.backName}
        .backGlyph=${bar.backGlyph}
        ?compact=${m.phone}
        @mc-press=${(event: Event) => {
          event.stopPropagation();
          this.#relay.say({ type: "back" });
        }}
      ></mc-top-bar>
      <div class="body" ?inert=${!!m.picker}>
        ${m.banner ? html`<mc-campaign-caption .text=${m.banner}></mc-campaign-caption>` : nothing}
        <mc-roster-pairs ?phone=${m.phone} .columns=${m.phone ? 2 : 4} .pairs=${m.pairs}></mc-roster-pairs>
        <div class="seats">
          ${repeat(
            m.seats,
            (seat) => seat.number,
            (seat) => html`<mc-roster-seat .model=${seat}></mc-roster-seat>`,
          )}
        </div>
        <mc-roster-note ?phone=${m.phone} .model=${m.note}></mc-roster-note>
      </div>
      ${m.error ? html`<p class="error" role="alert" ?inert=${!!m.picker}>${m.error}</p>` : nothing}
      <div class="bar" ?inert=${!!m.picker}>
        <mc-hint-button
          class="sign"
          kind="primary"
          display
          row
          data-stop="cta"
          .label=${sign.label.toLocaleUpperCase()}
          ?chevron=${sign.enabled}
          ?disabled=${!sign.enabled}
          .reason=${sign.reason ?? ""}
          .glyph=${sign.enabled && !m.picker ? sign.glyph : null}
          @mc-press=${(event: Event) => {
            event.stopPropagation();
            if (sign.enabled) this.#relay.say({ type: "cta" });
          }}
        ></mc-hint-button>
      </div>
      ${m.picker ? html`<mc-roster-picker .model=${m.picker}></mc-roster-picker>` : nothing}`;
  }
}

if (!customElements.get("mc-roster-page")) {
  customElements.define("mc-roster-page", McRosterPage);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-roster-page": McRosterPage;
  }
}
