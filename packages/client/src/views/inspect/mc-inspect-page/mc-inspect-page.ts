import { tapped, ThemeStyles } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import "../../../components/inspect/mc-inspect-card/mc-inspect-card.js";
import "../../../components/inspect/mc-inspect-rules/mc-inspect-rules.js";
import "../../../components/inspect/mc-inspect-sheet/mc-inspect-sheet.js";
import { sayInspect } from "../../../components/inspect/shared/inspect-events.types.js";
import type { InspectPageInput } from "../../../components/inspect/shared/inspect.types.js";
import { SwipeStepController } from "../../../dom/swipe-step.controller.js";
import { McInspectPageStyles } from "./mc-inspect-page.styles.js";

/**
 * # Inspect (page) The whole Inspect overlay as one element that only composes: the scrim, then either the card panel
 * beside the ink Rules & state panel with Previous card and Next card under them (every form factor but a phone), or the bottom sheet
 * (a phone). The card's picture is an image in the card or sheet (`artArea`), so it shows over a routed page whose
 * canvas is hidden; the guide's strip, when one is up, is the canvas's, at `stripArea`. A tap on the scrim dismisses.
 * When the sheet was opened on a list (the hand, a pile), a sideways swipe of a finger anywhere on the page steps it
 * (#1498), and the card that comes in slides in from that side.
 * The scene mounts it in an overlay `DomRegion` (`dom/element-popup.ts`), sets `input` and listens for
 * `mc-inspect-page`.
 *
 * @element mc-inspect-page
 * @prop input - `InspectPageInput`.
 * @attr mode - panels | sheet (reflected from the input).
 * @fires mc-inspect-page - `InspectEventDetail`, from any part.
 */
export class McInspectPage extends LitElement {
  static override styles = [ThemeStyles, McInspectPageStyles];

  static override properties: PropertyDeclarations = {
    input: { attribute: false },
    mode: { type: String, reflect: true },
  };

  declare input: InspectPageInput | null;
  declare mode: "panels" | "sheet";
  /** The step whose card last slid in, so a redraw for anything else (a store update) never slides it again. */
  #slid = 0;
  /** The card last scrolled to its top. */
  #topped = 0;

  constructor() {
    super();
    this.input = null;
    this.mode = "panels";
    new SwipeStepController(this, {
      enabled: () => this.input?.stepper != null,
      onStep: (direction) => sayInspect(this, { type: "step", direction }),
    });
  }

  /** The picture's box, in whichever shape is up. */
  get artArea(): HTMLElement | null {
    const root = this.renderRoot;
    return root.querySelector("mc-inspect-card")?.artArea ?? root.querySelector("mc-inspect-sheet")?.artArea ?? null;
  }

  /** The text that scrolls: the sheet's body, or Rules & state's sections. */
  get scroller(): HTMLElement | null {
    const root = this.renderRoot;
    return root.querySelector("mc-inspect-sheet")?.scroller ?? root.querySelector("mc-inspect-rules")?.scroller ?? null;
  }

  /** Where the canvas draws the guide's strip, or null when none is up. */
  get stripArea(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".strip");
  }

  protected override willUpdate(): void {
    if (!this.input) return;
    this.mode = this.input.mode;
    this.style.setProperty("--strip", `${this.input.stripHeight}px`);
  }

  protected override updated(): void {
    if (!this.input) return;
    const { shown, stepper } = this.input;
    const root = this.renderRoot;
    if (shown !== this.#topped) {
      this.#topped = shown;
      // Each card is read from its top: the last one's scroll stays on the same scrollers, and would hide the new picture.
      for (const scroller of [this.scroller, root.querySelector("mc-inspect-card")?.scroller]) scroller?.scrollTo(0, 0);
    }
    if (!stepper || stepper.turn === this.#slid) return;
    this.#slid = stepper.turn;
    if (stepper.entered === 0 || !stepper.motion) return;
    // The new card comes in from the side the finger pulled it from: the next one from the right.
    const part = root.querySelector("mc-inspect-sheet")?.scroller ?? root.querySelector("mc-inspect-card");
    part?.animate(
      [
        { transform: `translateX(${stepper.entered * 28}px)`, opacity: 0.35 },
        { transform: "translateX(0)", opacity: 1 },
      ],
      { duration: 180, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
    );
  }

  /** Under the pair: Previous card and Next card (with a list to step), around how to close. */
  #nav(input: InspectPageInput) {
    const { lead, close, glyph } = input.hint;
    const stepper = input.stepper;
    const step = (direction: -1 | 1, label: string) =>
      html`<mc-button
        class=${direction < 0 ? "previous" : "next"}
        kind="onInk"
        data-stop=${direction < 0 ? "step:previous" : "step:next"}
        .label=${label}
        @mc-press=${() => sayInspect(this, { type: "step", direction })}
      ></mc-button>`;
    return html`<div class="nav">
      ${stepper ? step(-1, stepper.previousLabel) : nothing}
      <p class="hint">
        ${stepper ? html`<span class="count">${stepper.position}</span>` : nothing}
        <span>${lead}</span>${
          glyph
            ? html`<span class="glyph"><mc-glyph-hint .glyph=${glyph}></mc-glyph-hint></span><span>${close}</span>`
            : nothing
        }
      </p>
      ${stepper ? step(1, stepper.nextLabel) : nothing}
    </div>`;
  }

  override render() {
    const input = this.input;
    if (!input) return nothing;
    return html`<div class="scrim" ${tapped(() => sayInspect(this, { type: "dismiss" }))}></div>
      ${
        input.mode === "sheet" && input.sheet
          ? html`<div class="sheet-wrap">
              <mc-inspect-sheet .input=${input.sheet}></mc-inspect-sheet>
            </div>`
          : html`<div class="stage">
              <div class="pair">
                <mc-inspect-card .card=${input.card}></mc-inspect-card>
                ${input.rules ? html`<mc-inspect-rules .input=${input.rules}></mc-inspect-rules>` : nothing}
              </div>
              ${this.#nav(input)}
            </div>`
      }
      ${input.stripHeight > 0 ? html`<div class="strip"></div>` : nothing}`;
  }
}

if (!customElements.get("mc-inspect-page")) {
  customElements.define("mc-inspect-page", McInspectPage);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-inspect-page": McInspectPage;
  }
}
