import { glyphLabelShift } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ifDefined } from "lit/directives/if-defined.js";
import "../mc-inspect-sections/mc-inspect-sections.js";
import "../mc-inspect-actions/mc-inspect-actions.js";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { INSPECT_FEATURE } from "../shared/inspect-events.feature.js";
import { sayInspect, type InspectEventDetail } from "../shared/inspect-events.types.js";
import type { InspectSheetInput } from "../shared/inspect.types.js";
import { McInspectSheetStyles } from "./mc-inspect-sheet.styles.js";

/**
 * # Inspect sheet
 * The phone's bottom sheet over the dimmed board: a grab handle, one natively scrolling body, and an ink footer. The
 * body is the scan (a full-width picture over the text on a portrait phone, a small thumbnail beside it on a sideways
 * one), the name, type line and live stats, the notes and chips, the card's words, then Team-Up, campaign and Right now
 * callouts, the keyword definitions, Your play and the history. The footer has the primary row (Play and Pay with, a
 * choice, or the abilities) over a quiet row (Full rules text or Collapse, Close, the side toggle). Full rules text
 * grows the sheet to the whole screen. Opened on a list of cards (the hand, a pile), a stepper takes the grab handle's
 * place: the arrows either side of "Card 2 of 5" step the list, and on a touch screen a line under it says a swipe does
 * too (#1498). After a chip led to another card, "Back to <card>" takes the handle's place, over the stepper when there
 * is one (#1679). The scan is drawn whole in the picture box (`artArea`) as an image (`mc-picture-tile`), and scrolls
 * with the body; the pad's stick scrolls the body through `scroller`.
 *
 * @element mc-inspect-sheet
 * @prop input - `InspectSheetInput`.
 * @attr expanded - Reflected from the input: the sheet fills the screen.
 * @attr stacked - Reflected from the input: the scan spans the sheet.
 * @fires mc-inspect-page - `{ type: "back" | "close" | "side" | "expand" | "step" }`; the sections and actions raise
 * the rest.
 */
export class McInspectSheet extends LitElement {
  static override styles = McInspectSheetStyles;

  static override properties: PropertyDeclarations = {
    input: { attribute: false },
    expanded: { type: Boolean, reflect: true },
    stacked: { type: Boolean, reflect: true },
  };

  declare input: InspectSheetInput | null;
  declare expanded: boolean;
  declare stacked: boolean;
  /** The stepper's arrows raise their step as the one `mc-inspect-page` event. */
  readonly #relay = new FeatureRelay<InspectEventDetail>(this, INSPECT_FEATURE);

  constructor() {
    super();
    this.input = null;
    this.expanded = false;
    this.stacked = false;
    void this.#relay;
  }

  /** The body's scroller: the pad's stick scrolls it. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".body");
  }

  /** The picture's box. */
  get artArea(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".art");
  }

  protected override willUpdate(): void {
    const input = this.input;
    if (!input) return;
    this.expanded = input.expanded;
    this.stacked = input.stacked;
    this.style.setProperty("--art-aspect", String(input.card.artAspect));
    this.style.setProperty("--sheet-body", input.card.largeText ? "16px" : "13px");
  }

  /** The grab handle, or the stepper in its place when the sheet steps through a list. */
  #top(input: InspectSheetInput) {
    const stepper = input.stepper;
    const back = input.back;
    if (!stepper) return back ? this.#back(back) : html`<div class="handle"><span class="pill"></span></div>`;
    // With a way back over the stepper, the swipe's words give up their line: a sideways phone has little height.
    return html`${back ? this.#back(back) : nothing}
      <div class="steps">
        <mc-stepper
          plain
          label=${stepper.position}
          prev-stop="step:previous"
          next-stop="step:next"
          .prevAction=${{ type: "step", direction: -1 }}
          .nextAction=${{ type: "step", direction: 1 }}
          prev-aria-label=${stepper.previousLabel}
          next-aria-label=${stepper.nextLabel}
        ></mc-stepper>
        ${stepper.swipeHint && !back ? html`<p class="swipe">${stepper.swipeHint}</p>` : nothing}
      </div>`;
  }

  /** "Back to <card>", in the grab handle's place: above the scrolling body, so no swipe lifts over it. */
  #back(back: NonNullable<InspectSheetInput["back"]>) {
    return html`<div class="back">
      <mc-button
        kind="secondary"
        wrap
        data-stop="back"
        style=${`--mc-label-shift:${glyphLabelShift(back.glyph ?? undefined)}px`}
        .label=${back.label}
        @mc-press=${() => sayInspect(this, { type: "back" })}
      ></mc-button>
      <mc-glyph-hint .glyph=${back.glyph}></mc-glyph-hint>
    </div>`;
  }

  #quiet(input: InspectSheetInput) {
    const shift = (glyph: InspectSheetInput["closeGlyph"]): string =>
      `--mc-label-shift:${glyphLabelShift(glyph ?? undefined)}px`;
    if (input.hidden)
      return html`<mc-button
        kind="onInk"
        wrap
        data-stop="close"
        .label=${input.closeLabel}
        @mc-press=${() => sayInspect(this, { type: "close" })}
      ></mc-button>`;
    return html`<mc-button
        kind="onInk"
        wrap
        data-stop="expand"
        .label=${input.expandLabel}
        @mc-press=${() => sayInspect(this, { type: "expand" })}
      ></mc-button>
      <div class="glyphed">
        <mc-button
          kind="onInk"
          wrap
          data-stop="close"
          style=${shift(input.closeGlyph)}
          .label=${input.closeLabel}
          @mc-press=${() => sayInspect(this, { type: "close" })}
        ></mc-button>
        <mc-glyph-hint .glyph=${input.closeGlyph}></mc-glyph-hint>
      </div>
      ${
        input.side
          ? html`<div class="glyphed">
              <mc-button
                kind="onInk"
                wrap
                data-stop="side"
                style=${shift(input.side.glyph)}
                .label=${input.side.label}
                @mc-press=${() => sayInspect(this, { type: "side" })}
              ></mc-button>
              <mc-glyph-hint .glyph=${input.side.glyph}></mc-glyph-hint>
            </div>`
          : nothing
      }`;
  }

  override render() {
    const input = this.input;
    if (!input) return nothing;
    const card = input.card;
    return html`<section class="sheet">
      ${this.#top(input)}
      <div class="body scroller">
        <div class="top">
          <div class="art" role="img" aria-label=${card.name}>
            ${
              card.picture
                ? html`<mc-picture-tile
                    fit="contain"
                    corners
                    ground="parchment"
                    .frame=${0}
                    .picture=${card.picture}
                  ></mc-picture-tile>`
                : nothing
            }
            ${card.artMissing ? html`<span class="missing">${card.artMissing}</span>` : nothing}
          </div>
          <div class="col">
            <h2 class="name"><span>${card.name}</span></h2>
            <p class="type">${card.typeLine}</p>
            ${card.houseRule ? html`<p class="house-rule">${card.houseRule}</p>` : nothing}
            ${card.stats ? html`<p class="stats">${card.stats}</p>` : nothing}
            <mc-inspect-sections .input=${input.header} style="--inspect-gap: 7px"></mc-inspect-sections>
            <p class="rules">${card.rulesText}</p>
            ${
              card.printed
                ? html`<h4 class="errata">${card.printed.label}</h4>
                    <p class="printed">${card.printed.text}</p>`
                : nothing
            }
            ${card.flavor ? html`<p class="flavor">${card.flavor}</p>` : nothing}
            ${
              card.pips
                ? html`<div class="pips">
                    ${card.pips.icons.map(
                      (icon, index) =>
                        html`<span class="pip" data-resource=${ifDefined(card.pips?.types?.[index])} aria-hidden="true"
                          >${icon}</span
                        >`,
                    )}
                    <span class="pips-label">${card.pips.label}</span>
                  </div>`
                : nothing
            }
          </div>
        </div>
        <mc-inspect-sections .input=${input.sections} style="--inspect-gap: 11px"></mc-inspect-sections>
      </div>
      <footer class="foot">
        <mc-inspect-actions compact .input=${input.actions}></mc-inspect-actions>
        <div class="quiet" data-count=${input.hidden ? 1 : input.side ? 3 : 2}>${this.#quiet(input)}</div>
      </footer>
    </section>`;
  }
}
