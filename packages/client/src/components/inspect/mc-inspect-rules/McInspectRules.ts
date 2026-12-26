import { glyphLabelShift } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import "../mc-inspect-sections/mc-inspect-sections.js";
import "../mc-inspect-actions/mc-inspect-actions.js";
import { sayInspect } from "../shared/inspect-events.types.js";
import type { InspectRulesInput } from "../shared/inspect.types.js";
import { McInspectRulesStyles } from "./mc-inspect-rules.styles.js";

/**
 * # Inspect rules
 * The ink "Rules & state" panel beside the card: its title and Esc / Close button (with the B glyph on a pad), the side
 * toggle, then the sections the engine, the glossary and the card's history fill in (`mc-inspect-sections`), scrolling
 * natively, and the action buttons fixed at the foot (`mc-inspect-actions`). With nothing to say beside an open choice it
 * is `compact`: only the action strip.
 *
 * @element mc-inspect-rules
 * @prop input - `InspectRulesInput`.
 * @attr compact - Reflected from the input.
 * @fires mc-inspect-page - `{ type: "back" | "close" | "side" }` from its own buttons; the sections and actions raise
 * the rest.
 */
export class McInspectRules extends LitElement {
  static override styles = McInspectRulesStyles;

  static override properties: PropertyDeclarations = {
    input: { attribute: false },
    compact: { type: Boolean, reflect: true },
  };

  declare input: InspectRulesInput | null;
  declare compact: boolean;

  constructor() {
    super();
    this.input = null;
    this.compact = false;
  }

  /** The sections' scroller, for the pad's right stick. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".body");
  }

  protected override willUpdate(): void {
    if (this.input) this.compact = this.input.compact;
  }

  /** "Back to <card>", a focus stop `back`; it wraps rather than push Close off the row. */
  #back(back: NonNullable<InspectRulesInput["back"]>) {
    return html`<div class="back">
      <mc-button
        kind="onInk"
        wrap
        data-stop="back"
        style=${`--mc-label-shift:${glyphLabelShift(back.glyph ?? undefined)}px`}
        .label=${back.label}
        @mc-press=${() => sayInspect(this, { type: "back" })}
      ></mc-button>
      <mc-glyph-hint .glyph=${back.glyph}></mc-glyph-hint>
    </div>`;
  }

  override render() {
    const input = this.input;
    if (!input) return nothing;
    const closeShift = glyphLabelShift(input.closeGlyph ?? undefined);
    return html`<section class="panel">
      ${
        input.compact
          ? input.back
            ? html`<header class="head">${this.#back(input.back)}</header>`
            : nothing
          : html`<header class="head">
                ${input.back ? this.#back(input.back) : html`<h2 class="title">${input.title}</h2>`}
                <div class="close-wrap">
                  <mc-button
                    class="close"
                    kind="onInk"
                    data-stop="close"
                    style=${`--mc-label-shift:${closeShift}px`}
                    .label=${input.closeLabel}
                    @mc-press=${() => sayInspect(this, { type: "close" })}
                  ></mc-button>
                  <mc-glyph-hint .glyph=${input.closeGlyph}></mc-glyph-hint>
                </div>
              </header>
              <div class="body scroller">
                ${
                  input.side
                    ? html`<div class="side">
                        <mc-button
                          kind="onInk"
                          data-stop="side"
                          style=${`--mc-label-shift:${glyphLabelShift(input.side.glyph ?? undefined)}px`}
                          .label=${input.side.label}
                          @mc-press=${() => sayInspect(this, { type: "side" })}
                        ></mc-button>
                        <mc-glyph-hint .glyph=${input.side.glyph}></mc-glyph-hint>
                      </div>`
                    : nothing
                }
                <mc-inspect-sections .input=${input.sections}></mc-inspect-sections>
              </div>`
      }
      <footer class="foot"><mc-inspect-actions .input=${input.actions}></mc-inspect-actions></footer>
    </section>`;
  }
}
