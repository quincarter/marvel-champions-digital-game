import { html, LitElement, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles } from "@mc/ui";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { ModalController } from "../../../dom/modal-controller.js";
import { scrollerHolding } from "../../../dom/scroll-target.js";
import "../../../components/campaign/mc-campaign-caption/mc-campaign-caption.js";
import "../../../components/campaign/mc-campaign-page/mc-campaign-page.js";
import type { McCampaignPage } from "../../../components/campaign/mc-campaign-page/McCampaignPage.js";
import "../../../components/roster/mc-roster-house-rules/mc-roster-house-rules.js";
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
 * The whole screen as one element that only composes, in the shared campaign frame (`mc-campaign-page`: the faded box art, the ink top
 * bar, the content, the action bar and an overlay slot): the box's banner in the yellow caption box, the Team-Up strip, the four seat
 * cards and the LOCKED / FREE note in the content, the one "Sign & open issue #1" button in the action bar, and the seat's deck
 * picker in the overlay slot while one is open. The picker is a modal (`ModalController`): the page behind it is inert, the focus
 * goes into the dialog and returns to the seat that opened it, and Escape asks to close it. The scene mounts the page in a
 * `DomRegion`, sets `model`, and listens for `mc-roster` (a `RosterEvent`); every control is a `data-stop` the focus route walks.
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
  /** The picker instance that has rendered its dialog: the modal opens only then (it needs the dialog to give focus to). */
  #ready: McRosterPicker | null = null;
  readonly #modal = new ModalController(this, {
    open: () => !!this.model?.picker && this.#ready !== null && this.#ready === this.picker,
    dialog: () => this.picker?.panel ?? null,
    label: () => this.model?.picker?.title ?? "",
    background: () => this.#frame?.background ?? [],
    dismiss: () => this.#relay.say({ type: "close-picker" }),
    // Back on the seat that opened it.
    returnFocus: () => this.renderRoot.querySelector<HTMLElement>(`[data-stop='seat-${this.#lastSeat}']`),
  });
  #lastSeat = 0;

  constructor() {
    super();
    this.model = null;
    this.phone = false;
  }

  get #frame(): McCampaignPage | null {
    return this.renderRoot.querySelector<McCampaignPage>("mc-campaign-page");
  }

  /** The open picker, or null. */
  get picker(): McRosterPicker | null {
    return this.renderRoot.querySelector<McRosterPicker>("mc-roster-picker");
  }

  /** The scrolling parts: the picker's list while it is open, then the page's body. */
  get scrollers(): HTMLElement[] {
    const body = this.renderRoot.querySelector<HTMLElement>(".body");
    return [this.picker?.scroller ?? null, body].filter((part): part is HTMLElement => part !== null);
  }

  /** The scroller that holds `target` (the control the focus route is on): the picker's list, else the body. */
  scrollerFor(target: Element | null): HTMLElement | null {
    return scrollerHolding(target, this.scrollers);
  }

  /** The first scroller (what the stick moves with nothing focused). */
  get scroller(): HTMLElement | null {
    return this.scrollers[0] ?? null;
  }

  protected override willUpdate(): void {
    this.phone = this.model?.phone ?? false;
  }

  protected override updated(changed: PropertyValues): void {
    if (!changed.has("model")) return;
    const open = this.model?.picker ?? null;
    if (!open) {
      this.#ready = null;
      return;
    }
    this.#lastSeat = open.seat;
    const picker = this.picker;
    if (!picker || this.#ready === picker) return;
    // This dialog instance: the modal opens once it has drawn its dialog, and only while it is still the open one (a quick close and
    // reopen makes another, whose own wait takes over).
    void picker.updateComplete.then(() => {
      if (picker.isConnected && this.picker === picker && this.model?.picker) {
        this.#ready = picker;
        this.requestUpdate();
      }
    });
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    const bar = m.topBar;
    const sign = m.sign;
    return html`<mc-campaign-page
      .art=${m.art ? { ...m.art, cover: { x: 0.5, y: 0.2 } } : null}
      .heading=${bar.title}
      .right=${bar.right}
      .backLabel=${bar.backLabel}
      .backName=${bar.backName}
      .backGlyph=${bar.backGlyph}
      ?compact=${m.phone}
      @mc-campaign-back=${(event: Event) => {
        event.stopPropagation();
        this.#relay.say({ type: "back" });
      }}
    >
      <div class="body">
        ${m.banner ? html`<mc-campaign-caption .text=${m.banner}></mc-campaign-caption>` : nothing}
        <mc-roster-pairs ?phone=${m.phone} .columns=${m.phone ? 2 : 4} .pairs=${m.pairs}></mc-roster-pairs>
        <div class="seats">
          ${repeat(
            m.seats,
            (seat) => seat.number,
            (seat) => html`<mc-roster-seat .model=${seat}></mc-roster-seat>`,
          )}
        </div>
        ${m.houseRules ? html`<mc-roster-house-rules .model=${m.houseRules}></mc-roster-house-rules>` : nothing}
        <mc-roster-note ?phone=${m.phone} .model=${m.note}></mc-roster-note>
      </div>
      ${m.error ? html`<p class="error" role="alert">${m.error}</p>` : nothing}
      <div slot="actions" class="bar">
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
      ${m.picker ? html`<mc-roster-picker slot="overlay" .model=${m.picker}></mc-roster-picker>` : nothing}
    </mc-campaign-page>`;
  }

  /** The modal's state, for the specs. */
  get modalOpen(): boolean {
    return this.#modal.isOpen;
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
