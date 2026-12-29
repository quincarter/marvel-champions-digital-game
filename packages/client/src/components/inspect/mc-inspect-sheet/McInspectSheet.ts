import { glyphLabelShift, tapped } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ifDefined } from "lit/directives/if-defined.js";
import "../mc-inspect-sections/mc-inspect-sections.js";
import "../mc-inspect-actions/mc-inspect-actions.js";
import { sayInspect } from "../shared/inspect-events.types.js";
import type { InspectSheetInput } from "../shared/inspect.types.js";
import { McInspectSheetStyles } from "./mc-inspect-sheet.styles.js";

/**
 * # Inspect sheet
 * The phone's sheet over the dimmed board, as the design draws it: a paper bar with the cost, name, type, where the
 * card stands ("Card 2 of 5") and Close; one natively scrolling ink body; and a footer with Previous card, the actions
 * and Next card. The body opens with a small card beside its words ("Large card" in Settings, or a press on the
 * picture, spans the picture across), then the live stats and everything the engine and the glossary say about the card
 * (`mc-inspect-sections`). Opened on a card with no list the arrows are absent; after a chip led to another card, "Back
 * to <card>" stands over the bar (#1679). The scan is drawn whole in the picture box (`artArea`) as an image
 * (`mc-picture-tile`), and the pad's stick scrolls the body through `scroller`.
 *
 * @element mc-inspect-sheet
 * @prop input - `InspectSheetInput`.
 * @attr stacked - Reflected from the input: the scan spans the sheet.
 * @fires mc-inspect-page - `{ type: "back" | "close" | "side" | "expand" | "step" }`; the sections and actions raise
 * the rest.
 */
export class McInspectSheet extends LitElement {
  static override styles = McInspectSheetStyles;

  static override properties: PropertyDeclarations = {
    input: { attribute: false },
    stacked: { type: Boolean, reflect: true },
  };

  declare input: InspectSheetInput | null;
  declare stacked: boolean;

  constructor() {
    super();
    this.input = null;
    this.stacked = false;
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
    this.stacked = input.stacked;
    this.style.setProperty("--art-aspect", String(input.card.artAspect));
    this.style.setProperty("--sheet-body", input.card.largeText ? "17px" : "14px");
  }

  /** "Back to <card>": above the scrolling body, so no swipe lifts over it. */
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

  #head(input: InspectSheetInput) {
    const card = input.card;
    const stepper = input.stepper;
    return html`<header class="head">
      ${
        card.cost
          ? html`<div class="cost" data-per-player=${card.cost.caption !== null}>
              <span class="value">${card.cost.value}</span>
              ${card.cost.caption ? html`<span class="caption">${card.cost.caption}</span>` : nothing}
            </div>`
          : nothing
      }
      <div class="who">
        <h2 class="name"><span>${card.name}</span></h2>
        <p class="type">${card.typeLine}</p>
        ${card.houseRule ? html`<p class="house-rule">${card.houseRule}</p>` : nothing}
        ${
          stepper
            ? html`<p class="position">
                <span class="count">${stepper.position}</span>
                ${stepper.swipeHint ? html`<span class="swipe">${stepper.swipeHint}</span>` : nothing}
              </p>`
            : nothing
        }
      </div>
      <div class="close-wrap">
        <mc-button
          kind="quiet"
          data-stop="close"
          accessible-label=${input.closeLabel}
          style=${`--mc-label-shift:${glyphLabelShift(input.closeGlyph ?? undefined)}px`}
          label="✕"
          @mc-press=${() => sayInspect(this, { type: "close" })}
        ></mc-button>
        <mc-glyph-hint .glyph=${input.closeGlyph}></mc-glyph-hint>
      </div>
    </header>`;
  }

  /** The picture: pressing it shows it larger, and again small. */
  #art(input: InspectSheetInput) {
    const card = input.card;
    const picture = html`${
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
    ${card.artMissing ? html`<span class="missing">${card.artMissing}</span>` : nothing}`;
    if (!card.picture) return html`<div class="art" role="img" aria-label=${card.name}>${picture}</div>`;
    return html`<div
      class="art"
      role="button"
      data-stop="expand"
      aria-label=${input.expandLabel}
      aria-pressed=${input.stacked ? "true" : "false"}
      ${tapped(() => sayInspect(this, { type: "expand" }), undefined, { click: true })}
    >
      ${picture}
    </div>`;
  }

  #arrow(input: InspectSheetInput, direction: -1 | 1) {
    const stepper = input.stepper;
    if (!stepper) return nothing;
    return html`<mc-button
      class="arrow"
      kind="onInk"
      data-stop=${direction < 0 ? "step:previous" : "step:next"}
      accessible-label=${direction < 0 ? stepper.previousLabel : stepper.nextLabel}
      label=${direction < 0 ? "‹" : "›"}
      @mc-press=${() => sayInspect(this, { type: "step", direction })}
    ></mc-button>`;
  }

  /** The foot of the sheet, and its rule line, only when it holds something. */
  #foot(input: InspectSheetInput) {
    if (!input.side && !input.stepper && input.actions.buttons.length === 0 && !input.actions.note) return nothing;
    return html`<footer class="foot">
      ${
        input.side
          ? html`<div class="side">
              <mc-button
                kind="onInk"
                wrap
                data-stop="side"
                style=${`--mc-label-shift:${glyphLabelShift(input.side.glyph ?? undefined)}px`}
                .label=${input.side.label}
                @mc-press=${() => sayInspect(this, { type: "side" })}
              ></mc-button>
              <mc-glyph-hint .glyph=${input.side.glyph}></mc-glyph-hint>
            </div>`
          : nothing
      }
      <div class="row">
        ${this.#arrow(input, -1)}
        <mc-inspect-actions compact .input=${input.actions}></mc-inspect-actions>
        ${this.#arrow(input, 1)}
      </div>
    </footer>`;
  }

  override render() {
    const input = this.input;
    if (!input) return nothing;
    const card = input.card;
    return html`<section class="sheet">
      ${input.back ? this.#back(input.back) : nothing} ${this.#head(input)}
      <div class="body scroller">
        <div class="top">
          ${this.#art(input)}
          <div class="col">
            ${card.stats ? html`<p class="stats">${card.stats}</p>` : nothing}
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
            ${card.footer ? html`<p class="set">${card.footer}</p>` : nothing}
          </div>
        </div>
        <mc-inspect-sections .input=${input.sections}></mc-inspect-sections>
      </div>
      ${this.#foot(input)}
    </section>`;
  }
}
