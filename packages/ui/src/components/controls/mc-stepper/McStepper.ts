import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ifDefined } from "lit/directives/if-defined.js";
import { styleMap } from "lit/directives/style-map.js";
import type { ControlGlyph } from "../../../shared/popup.types.js";
import { PRESS_EVENT } from "../../../shared/press/press.types.js";
import { ThemeStyles } from "../../../shared/theme.styles.js";
import "../../mc-button/mc-button.js";
import { glyphLabelShift } from "../mc-glyph-hint/mc-glyph-hint.types.js";
import "../mc-chip/mc-chip.js";
import "../mc-glyph-hint/mc-glyph-hint.js";
import { McStepperStyles } from "./mc-stepper.styles.js";
import type { McStepperProps, McStepperVariant, StepperPart } from "./mc-stepper.types.js";

/**
 * # Stepper
 * Previous, what is chosen, next, in two variants of the one control.
 * - `chip` (default): two arrow chips either side of a chip that says the choice (a hero of several, a villain of a
 *   list). The arrows are fixed width and the middle takes the rest, so the three never wrap.
 * - `button`: three equal-height `mc-button`s, a value that steps through choices (a pack, a trait, a draw count). The
 *   middle is chosen (`selected`) while a value is picked; each part is dimmed on its own (`prev-disabled`,
 *   `name-disabled`, `next-disabled`) and has its own words (`prev-label`, `next-label`).
 *
 * Either way every part is a press control raising `mc-pressed`, with the part's `prevAction` / `nameAction` /
 * `nextAction` or, when the owner set none, the part's name ("prev" | "name" | "next"). The middle is a stop only when
 * it has one. An owner whose arrows are not plain chips (a "-" and a "+" that say why they are off) fills the `prev` and
 * `next` slots instead; the slotted control takes the arrow's box (chip variant).
 *
 * `prev-aria-label` and `next-aria-label` are what a screen reader says for the arrows (both variants), translated by the
 * owner: the visible words are symbols, and this component carries no language of its own. `plain` (chip variant) shows
 * the choice as words, not a chip (a value between a minus and a plus).
 *
 * @slot prev - Replaces the previous arrow (chip variant).
 * @slot next - Replaces the next arrow (chip variant).
 *
 * @element mc-stepper
 * @attr variant - chip | button.
 * @attr label - The middle's words, already translated.
 * @attr selected - The middle is chosen: on by default in the chip variant, off by default in the button variant.
 * @cssprop --arrow-width - Chip variant: the arrows' width (78px).
 * @cssprop --stepper-arrow - Button variant: the arrows' width (44px); `--stepper-gap` the gap (6px); `--stepper-height` (44px).
 * @fires mc-pressed - From a part: `{ action, hold: false }`.
 */
export class McStepper extends LitElement implements McStepperProps {
  static override styles = [ThemeStyles, McStepperStyles];

  static override properties: PropertyDeclarations = {
    label: { type: String },
    variant: { type: String, reflect: true },
    selected: { type: Boolean },
    prevLabel: { type: String, attribute: "prev-label" },
    nextLabel: { type: String, attribute: "next-label" },
    prevDisabled: { type: Boolean, attribute: "prev-disabled" },
    nameDisabled: { type: Boolean, attribute: "name-disabled" },
    nextDisabled: { type: Boolean, attribute: "next-disabled" },
    prevStop: { type: String, attribute: "prev-stop" },
    nextStop: { type: String, attribute: "next-stop" },
    nameStop: { type: String, attribute: "name-stop" },
    prevAction: { attribute: false },
    nextAction: { attribute: false },
    nameAction: { attribute: false },
    prevGlyph: { attribute: false },
    nextGlyph: { attribute: false },
    several: { type: Boolean },
    plain: { type: Boolean, reflect: true },
    prevAria: { type: String, attribute: "prev-aria-label" },
    nextAria: { type: String, attribute: "next-aria-label" },
  };

  declare label: string;
  declare variant: McStepperVariant;
  declare selected: boolean | undefined;
  declare prevLabel: string;
  declare nextLabel: string;
  declare prevDisabled: boolean;
  declare nameDisabled: boolean;
  declare nextDisabled: boolean;
  declare prevStop: string;
  declare nextStop: string;
  declare nameStop: string;
  declare prevAction: unknown;
  declare nextAction: unknown;
  declare nameAction: unknown;
  declare prevGlyph: ControlGlyph | undefined;
  declare nextGlyph: ControlGlyph | undefined;
  declare several: boolean;
  declare plain: boolean;
  declare prevAria: string;
  declare nextAria: string;

  constructor() {
    super();
    this.label = "";
    this.variant = "chip";
    this.selected = undefined;
    this.prevLabel = "<";
    this.nextLabel = ">";
    this.prevDisabled = false;
    this.nameDisabled = false;
    this.nextDisabled = false;
    this.prevStop = "";
    this.nextStop = "";
    this.nameStop = "";
    this.prevAction = null;
    this.nextAction = null;
    this.nameAction = null;
    this.prevGlyph = undefined;
    this.nextGlyph = undefined;
    this.several = true;
    this.plain = false;
    this.prevAria = "";
    this.nextAria = "";
  }

  /** Each part's action (the owner's, else the part's name) and whether it is off, worked out once for both variants. */
  #config(part: StepperPart): { action: unknown; disabled: boolean } {
    const own = { prev: this.prevAction, name: this.nameAction, next: this.nextAction }[part];
    const off = { prev: this.prevDisabled, name: this.nameDisabled, next: this.nextDisabled }[part];
    return { action: own ?? part, disabled: off };
  }

  #arrow(part: "prev" | "next", glyph: ControlGlyph | undefined, aria: string) {
    const { action, disabled } = this.#config(part);
    return html`<div class="arrow" style=${styleMap({ "--mc-label-shift": `${glyphLabelShift(glyph)}px` })}>
      <slot name=${part}>
        <mc-chip
          label=${part === "prev" ? "◂" : "▸"}
          .stop=${part === "prev" ? this.prevStop : this.nextStop}
          .action=${action}
          ?disabled=${disabled}
          aria-label=${ifDefined(aria || undefined)}
        ></mc-chip>
      </slot>
      <mc-glyph-hint .glyph=${glyph}></mc-glyph-hint>
    </div>`;
  }

  /** A button part's tap: `mc-pressed` with the part's action. */
  #press(part: StepperPart, event: Event): void {
    event.stopPropagation();
    this.dispatchEvent(
      new CustomEvent(PRESS_EVENT, {
        detail: { action: this.#config(part).action, hold: false },
        bubbles: true,
        composed: true,
      }),
    );
  }

  #button(part: StepperPart, label: string, stop: string, selected: boolean, aria = "") {
    return html`<mc-button
      data-stop=${stop}
      .label=${label}
      ?selected=${selected}
      ?disabled=${this.#config(part).disabled}
      accessible-label=${aria}
      @mc-press=${(e: Event) => this.#press(part, e)}
    ></mc-button>`;
  }

  override render() {
    if (this.variant === "button") {
      return html`${this.#button("prev", this.prevLabel, this.prevStop, false, this.prevAria)}
      ${this.#button("name", this.label, this.nameStop, this.selected === true)}
      ${this.#button("next", this.nextLabel, this.nextStop, false, this.nextAria)}`;
    }
    const name = this.#config("name");
    return html`${this.several ? this.#arrow("prev", this.prevGlyph, this.prevAria) : nothing}
    ${
      this.plain
        ? html`<span class="name value">${this.label}</span>`
        : html`<mc-chip
            class="name"
            label=${this.label}
            ?selected=${this.selected !== false}
            .stop=${this.nameStop}
            .action=${name.action}
            ?disabled=${name.disabled}
          ></mc-chip>`
    }
    ${this.several ? this.#arrow("next", this.nextGlyph, this.nextAria) : nothing}`;
  }
}
