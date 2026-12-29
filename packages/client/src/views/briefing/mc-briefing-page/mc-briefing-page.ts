import { html, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { BriefingElement } from "../../../components/briefing/shared/BriefingElement.js";
import { ThemeStyles } from "@mc/ui";
import "../../../components/briefing/mc-briefing-action-bar/mc-briefing-action-bar.js";
import "../../../components/briefing/mc-briefing-call/mc-briefing-call.js";
import "../../../components/briefing/mc-briefing-decks/mc-briefing-decks.js";
import "../../../components/briefing/mc-briefing-differences/mc-briefing-differences.js";
import "../../../components/briefing/mc-briefing-easier-start/mc-briefing-easier-start.js";
import "../../../components/briefing/mc-briefing-setup-variants/mc-briefing-setup-variants.js";
import "../../../components/briefing/mc-briefing-handled/mc-briefing-handled.js";
import "../../../components/briefing/mc-briefing-hero/mc-briefing-hero.js";
import "../../../components/briefing/mc-briefing-in-play/mc-briefing-in-play.js";
import "../../../components/briefing/mc-briefing-mission/mc-briefing-mission.js";
import "../../../components/briefing/mc-briefing-modes/mc-briefing-modes.js";
import "../../../components/briefing/mc-briefing-pool/mc-briefing-pool.js";
import "../../../components/briefing/mc-briefing-scheme/mc-briefing-scheme.js";
import "../../../components/briefing/mc-briefing-seat-picker/mc-briefing-seat-picker.js";
import "../../../components/briefing/mc-briefing-shield/mc-briefing-shield.js";
import "../../../components/briefing/mc-briefing-speaker/mc-briefing-speaker.js";
import "../../../components/briefing/mc-briefing-watch-strip/mc-briefing-watch-strip.js";
import "../../../components/campaign/mc-campaign-page/mc-campaign-page.js";
import "../../../components/campaign/mc-campaign-status/mc-campaign-status.js";
import { briefingMomentTemplate } from "../../../components/campaign/moments/briefing-moment-template.js";
import { EntranceController } from "../../../components/campaign/shared/entrance.controller.js";
import { EntranceStyles } from "../../../components/campaign/shared/entrance.styles.js";
import { ModalController } from "../../../dom/modal-controller.js";
import { scrollerHolding } from "../../../dom/scroll-target.js";
import type { McBriefingActionBar } from "../../../components/briefing/mc-briefing-action-bar/McBriefingActionBar.js";
import type { McBriefingCall } from "../../../components/briefing/mc-briefing-call/McBriefingCall.js";
import { BriefingResponsive } from "../responsive.styles.js";
import { McBriefingPageStyles } from "./mc-briefing-page.styles.js";
import type { BriefingPageModel } from "./mc-briefing-page.types.js";

/**
 * # Campaign Briefing (page)
 * The whole screen as one element that only composes sections: the box art faded across the page, the ink top bar, the issue's own
 * picture, the speaker, "From the pool" or "Handled for you", the issue sections (side scheme, mission, case file, easier start),
 * "Your call", the decks, the modes, "In play when you start", the phone strip, the ink action bar and the "which deck?" chooser. The
 * scene mounts it in a `DomRegion`, sets `model`, and listens for `mc-briefing` (a `BriefingDetail`); every control is a `data-stop`
 * the focus route walks. Layout is CSS only, native scrolling.
 *
 * Wide: the picture is a column at the left, the rest a paper sheet that scrolls, with the action bar under it. A narrow or
 * upright page stands the picture as a banner over the sheet; a phone does the same, one scrolling page under it (held sideways,
 * the picture stands at the side). While the call scrolls itself (role-building) the sheet does not, and the call does.
 *
 * @element mc-briefing-page
 * @prop model - `BriefingPageModel`.
 * @attr phone - Set from the model: the phone arrangement.
 * @attr entering - While the entrance plays, once a session for each run and issue (#1680).
 * @fires mc-briefing - `BriefingDetail`, from any section.
 * @fires mc-briefing-rendered - Also when the entrance ends: the parts are in place, so the stops' rects are read again.
 */
export class McBriefingPage extends BriefingElement {
  static override styles = [ThemeStyles, BriefingResponsive, EntranceStyles, McBriefingPageStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    phone: { type: Boolean, reflect: true },
  };

  declare model: BriefingPageModel | null;
  declare phone: boolean;
  #callKey: string | null = null;
  #callEl: McBriefingCall | null = null;
  /** The "which deck?" chooser: a modal over the page (dialog semantics, the page behind inert, focus in and back, Escape). */
  readonly #modal = new ModalController(this, {
    open: () => this.model?.seatPicker != null,
    dialog: () => this.renderRoot.querySelector<HTMLElement>("mc-briefing-seat-picker"),
    label: () => this.model?.seatPicker?.title ?? "",
    background: () => this.renderRoot.querySelector("mc-campaign-page")?.background ?? [],
    dismiss: () => this.emit({ type: "close-seat-picker" }),
    returnFocus: () => this.renderRoot.querySelector<McBriefingActionBar>("mc-briefing-action-bar")?.editButton ?? null,
  });

  /** The entrance's length: the Open button's pulse (1100ms + 400ms) is its last beat. */
  readonly #entrance = new EntranceController(this, {
    durationMs: 1550,
    onDone: () => this.dispatchEvent(new CustomEvent("mc-briefing-rendered")),
  });

  constructor() {
    super();
    this.model = null;
    this.phone = false;
  }

  protected override willUpdate(): void {
    this.phone = this.model?.phone ?? false;
    this.style.setProperty("--mc-heading-rule", this.model?.accent ?? "");
    // Before the render, so the first frame already starts from the beginning.
    if (this.model && !this.model.fault) {
      const { openingKey, reducedMotion } = this.model;
      this.#entrance.play(reducedMotion ?? false, openingKey && `briefing:${openingKey}`);
    }
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    // The frame draws its own parts after this page does: the modal makes them inert once they exist.
    if (this.model?.seatPicker)
      void this.renderRoot.querySelector("mc-campaign-page")?.updateComplete.then(() => this.#modal.sync());
    // A new question reads from the top.
    const key = this.model?.call?.key ?? null;
    if (changed.has("model") && key !== this.#callKey) {
      this.#callKey = key;
      for (const scroller of this.scrollers) scroller.scrollTop = 0;
    }
  }

  /**
   * The scroller that holds `target` (a focused control, anywhere in this page's composed tree), the innermost when they nest
   * (`dom/scroll-target.ts`): the column the stick and the page keys should move. With no target, or one no scroller holds, the first.
   */
  scrollerFor(target: Element | null): HTMLElement | null {
    return scrollerHolding(target, this.scrollers);
  }

  /** The scrolling parts the stick and the page keys move, the one a call keeps for itself last. */
  get scrollers(): HTMLElement[] {
    const root = this.renderRoot;
    return [
      root.querySelector<HTMLElement>(".page:not([data-own])"),
      root.querySelector<HTMLElement>(".sheet:not([data-own])"),
      this.#call?.scroller ?? null,
      root.querySelector<HTMLElement>(".sheet[data-own] .aside"),
    ].filter((one): one is HTMLElement => one !== null);
  }

  /** The scroller the stick and the page keys move now: the page or the sheet, else the call list, else the decks. */
  get scroller(): HTMLElement | null {
    return this.scrollers[0] ?? null;
  }

  get #call(): McBriefingCall | null {
    return this.#callEl;
  }

  /**
   * The one call element, kept for the whole question: the phone and the wide arrangements put it in different places, and a
   * template that made its own would lose the call's progress (the options picked, the role confirm step, the role-building
   * filter and card) when the window crosses the phone breakpoint. Moving this node keeps all of it; a new question (`key`) starts
   * afresh inside the call, and no call drops the node.
   */
  #callNode(call: BriefingPageModel["call"]): McBriefingCall | null {
    if (!call) {
      this.#callEl = null;
      return null;
    }
    this.#callEl ??= document.createElement("mc-briefing-call");
    this.#callEl.call = call;
    return this.#callEl;
  }

  /** A card chosen in the Inspect sheet ("Take this card"): role-building opens its confirm step. */
  takeFromInspect(optionId: string): void {
    this.#call?.takeFromInspect(optionId);
  }

  #issueSections(m: BriefingPageModel) {
    const { scheme, mission, shield, easier, variants } = m.sections;
    return html`${scheme ? html`<mc-briefing-scheme .model=${scheme}></mc-briefing-scheme>` : nothing}
    ${mission ? html`<mc-briefing-mission .mission=${mission}></mc-briefing-mission>` : nothing}
    ${shield ? html`<mc-briefing-shield .model=${shield}></mc-briefing-shield>` : nothing}
    ${easier ? html`<mc-briefing-easier-start ?on=${easier.on}></mc-briefing-easier-start>` : nothing}
    ${
      variants && variants.length > 0
        ? html`<mc-briefing-setup-variants
            .variants=${variants}
            ?no-heading=${Boolean(easier)}
          ></mc-briefing-setup-variants>`
        : nothing
    }`;
  }

  #modes(m: BriefingPageModel) {
    return m.sections.modes.length > 0
      ? html`<mc-briefing-modes .rows=${m.sections.modes}></mc-briefing-modes>`
      : nothing;
  }

  /** Who speaks the story's line, and the moment before it: what heads the sheet. */
  #lead(m: BriefingPageModel) {
    if (m.plan.seatCall) return nothing;
    return html`${briefingMomentTemplate(m.moment)}
    ${m.speaker ? html`<mc-briefing-speaker ?phone=${m.phone} .model=${m.speaker}></mc-briefing-speaker>` : nothing}`;
  }

  /** The pool or the handled rows, what's different, the issue sections and the call. */
  #story(m: BriefingPageModel, withMain: boolean) {
    const { plan } = m;
    return html`<div class="story">
      ${
        plan.seatCall
          ? nothing
          : html`${
              plan.hasPool && m.pool
                ? html`<mc-briefing-pool ?phone=${m.phone} .model=${m.pool}></mc-briefing-pool>`
                : html`<mc-briefing-handled .model=${m.handled}></mc-briefing-handled>`
            }
            ${m.differences ? html`<mc-briefing-differences .model=${m.differences}></mc-briefing-differences>` : nothing}
            ${withMain ? this.#issueSections(m) : nothing}`
      }
      ${this.#callNode(m.call) ?? (m.composing ? html`<p class="composing">${m.composing}</p>` : nothing)}
    </div>`;
  }

  /** The decks (or "Handled for you" with a pool). */
  #panelBody(m: BriefingPageModel) {
    return m.plan.hasPool && !m.plan.seatCall
      ? html`<mc-briefing-handled .model=${m.handled}></mc-briefing-handled>`
      : html`<mc-briefing-decks .model=${m.decks}></mc-briefing-decks>`;
  }

  /** Once nothing is being asked: what setup puts on the table. */
  #inPlay(m: BriefingPageModel) {
    return !m.plan.seatCall && !m.call && m.inPlay?.length
      ? html`<mc-briefing-in-play ?phone=${m.phone} .cards=${m.inPlay}></mc-briefing-in-play>`
      : nothing;
  }

  /** No picture for this box: the title heads the sheet instead of standing in a column of its own. */
  #plain(m: BriefingPageModel): boolean {
    return !!m.hero && !m.hero.picture;
  }

  #hero(m: BriefingPageModel) {
    return m.hero ? html`<mc-briefing-hero .model=${m.hero}></mc-briefing-hero>` : nothing;
  }

  /** The watch strip (a phone), the error line and the action bar: the foot of the sheet's column. */
  #foot(m: BriefingPageModel) {
    return html`${m.phone && m.strip ? html`<mc-briefing-watch-strip .reason=${m.strip.reason} .watch=${m.strip.watch}></mc-briefing-watch-strip>` : nothing}
      ${
        m.error
          ? html`<mc-campaign-status
              class="status"
              kind="error"
              .message=${m.error}
              .retryLabel=${m.retry ?? ""}
              @mc-campaign-retry=${this.#retry}
            ></mc-campaign-status>`
          : nothing
      } <mc-briefing-action-bar ?phone=${m.phone} .model=${m.actionBar}></mc-briefing-action-bar>`;
  }

  #phone(m: BriefingPageModel) {
    const own = m.plan.callOwnsScroll;
    return html`<div class="columns" ?data-plain=${!own && this.#plain(m)}>
      ${own ? nothing : this.#hero(m)}
      <div class="paper">
        <div class="page" ?data-own=${own}>
          ${this.#lead(m)} ${this.#story(m, true)}
          ${own ? nothing : html`<div class="aside">${this.#panelBody(m)}${m.plan.seatCall ? nothing : this.#modes(m)}</div>`}
          ${this.#inPlay(m)}
        </div>
        ${this.#foot(m)}
      </div>
    </div>`;
  }

  #wide(m: BriefingPageModel) {
    const { plan } = m;
    // Without a pool the issue's own choices stand with the decks, where they are in sight as the page opens.
    const aside = plan.seatCall ? nothing : html`${plan.hasPool ? nothing : this.#issueSections(m)}${this.#modes(m)}`;
    return html`<div class="columns" ?data-plain=${this.#plain(m)}>
      ${this.#hero(m)}
      <div class="paper">
        <div class="sheet" ?data-own=${plan.callOwnsScroll}>
          ${this.#lead(m)}
          <div class="cols">
            <div class="left">${this.#story(m, plan.hasPool)}</div>
            <div class="aside">${this.#panelBody(m)}${aside}</div>
          </div>
          ${this.#inPlay(m)}
        </div>
        ${this.#foot(m)}
      </div>
    </div>`;
  }

  /** A run that would not load: the frame with Back, and the message with Try again, so the page is never blank. */
  #fault(m: BriefingPageModel) {
    const fault = m.fault!;
    return html`<mc-campaign-page
      .heading=${m.topBar.title}
      .backLabel=${m.topBar.backLabel}
      .backGlyph=${m.topBar.backGlyph}
      ?compact=${m.phone}
      @mc-campaign-back=${this.#back}
    >
      <mc-campaign-status
        kind="error"
        .message=${fault.message}
        .retryLabel=${fault.retry}
        @mc-campaign-retry=${this.#retry}
      ></mc-campaign-status>
    </mc-campaign-page>`;
  }

  readonly #back = (event: Event): void => {
    event.stopPropagation();
    this.emit({ type: "back" });
  };

  readonly #guide = (event: Event): void => {
    event.stopPropagation();
    this.emit({ type: "mission-guide" });
  };

  readonly #retry = (event: Event): void => {
    event.stopPropagation();
    this.emit({ type: "retry" });
  };

  override render() {
    const m = this.model;
    if (!m) return nothing;
    if (m.fault) return this.#fault(m);
    // A phone's bar has no room for Back, the caption and the Mission guide in one row: the caption goes under the bar.
    const marker = m.phone && m.topBar.guideLabel ? m.topBar.right : "";
    return html`<mc-campaign-page
      .art=${m.art.picture}
      .heading=${m.topBar.title}
      .right=${marker ? "" : m.topBar.right}
      .backLabel=${m.topBar.backLabel}
      .backGlyph=${m.topBar.backGlyph}
      ?compact=${m.phone}
      @mc-campaign-back=${this.#back}
    >
      ${
        m.topBar.guideLabel
          ? html`<mc-button
              slot="end"
              class="guide"
              kind="onInk"
              display
              data-stop="mission-guide"
              .label=${m.topBar.guideLabel}
              @mc-press=${this.#guide}
            ></mc-button>`
          : nothing
      }
      ${marker ? html`<p class="marker">${marker}</p>` : nothing}
      <div class="body" style=${`--hero-ground:${m.art.paneGround}`}>${m.phone ? this.#phone(m) : this.#wide(m)}</div>
      ${m.seatPicker ? html`<mc-briefing-seat-picker slot="overlay" .model=${m.seatPicker}></mc-briefing-seat-picker>` : nothing}
    </mc-campaign-page>`;
  }
}

if (!customElements.get("mc-briefing-page")) {
  customElements.define("mc-briefing-page", McBriefingPage);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-briefing-page": McBriefingPage;
  }
}
