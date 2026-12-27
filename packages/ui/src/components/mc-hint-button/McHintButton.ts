import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { PressController } from "../../shared/press/press.controller.js";
import { ThemeStyles } from "../../shared/theme.styles.js";
import type { McButtonKind } from "../../shared/button.types.js";
import "../mc-button/mc-button.js";
import "../mc-glyph/mc-glyph.js";
import { GLYPH_TAB_WIDTH, layoutGlyph } from "../mc-glyph/glyph-layout.js";
import { McHintButtonStyles } from "./mc-hint-button.styles.js";
import type { HintGlyph } from "./mc-hint-button.types.js";

/** The room between the glyph and the word. */
const GAP = 8;

/**
 * # Hint button
 * An `mc-button` that carries a key or pad glyph beside its word while a keyboard or controller is in use (the word
 * keeps clear of it); with no glyph it is the plain button. The button is pressed by a tap only, as ever.
 *
 * @element mc-hint-button
 * @attr kind - As `mc-button`.
 * @attr label - The word, already translated.
 * @attr selected - On.
 * @attr disabled - Unavailable (dimmed); `reason` is its tooltip.
 * @attr pressable - With `disabled`: a tap still raises `mc-press`.
 * @attr display - A Bangers label.
 * @attr plain - A label in its own case.
 * @attr wrap - As `mc-button`: a long word wraps onto a second line, shrinking a step before a third.
 * @attr hug - The button is as wide as its word (and glyph), never shrinking the word (a Back button).
 * @attr row - As `mc-button`: a row with `subtitle`, `subtitle-label` and a `chevron` (the glyph then hangs at its left).
 * @attr steady - Keeps an open glyph's room once there has been a glyph, whether it is folded (a moving mouse) or gone
 *   (a finger), so neither the word nor what stands beside the button ever moves under the pointer.
 * @prop glyph - `HintGlyph`, or null for none.
 * @fires mc-press - A tap on an enabled button (from the inner `mc-button`, re-raised unchanged).
 */
export class McHintButton extends LitElement {
  static override styles = [ThemeStyles, McHintButtonStyles];

  static override properties: PropertyDeclarations = {
    kind: { type: String, reflect: true },
    label: { type: String },
    selected: { type: Boolean, reflect: true },
    disabled: { type: Boolean, reflect: true },
    pressable: { type: Boolean, reflect: true },
    display: { type: Boolean, reflect: true },
    plain: { type: Boolean, reflect: true },
    hug: { type: Boolean, reflect: true },
    wrap: { type: Boolean, reflect: true },
    reason: { type: String },
    row: { type: Boolean, reflect: true },
    subtitle: { type: String },
    subtitleLabel: { type: Boolean, reflect: true, attribute: "subtitle-label" },
    chevron: { type: Boolean },
    steady: { type: Boolean },
    glyph: { attribute: false },
  };

  declare kind: McButtonKind;
  declare label: string;
  declare selected: boolean;
  declare disabled: boolean;
  declare pressable: boolean;
  declare display: boolean;
  declare plain: boolean;
  declare hug: boolean;
  declare wrap: boolean;
  declare reason: string;
  declare row: boolean;
  declare subtitle: string;
  declare subtitleLabel: boolean;
  declare chevron: boolean;
  declare steady: boolean;
  declare glyph: HintGlyph | null;

  constructor() {
    super();
    this.kind = "secondary";
    this.label = "";
    this.selected = false;
    this.disabled = false;
    this.pressable = false;
    this.display = false;
    this.plain = false;
    this.hug = false;
    this.wrap = false;
    this.reason = "";
    this.row = false;
    this.subtitle = "";
    this.subtitleLabel = false;
    this.chevron = false;
    this.steady = false;
    this.glyph = null;
  }

  /** The room the glyph takes at the button's left edge, so the word centres in what is left. */
  #inset(glyph: HintGlyph): number {
    const { fullWidth } = layoutGlyph(glyph.specs, glyph.height);
    return Math.max(GLYPH_TAB_WIDTH, fullWidth) + GAP;
  }

  /** The shared activation path: a focus stop `click()` (`detail` 0) presses an enabled button; a pointer press is the inner button's tap, which owns it. */
  protected readonly activation = new PressController(this, {
    enabled: () => !this.disabled || this.pressable,
    onPress: () => this.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true })),
  });

  /** The room the last glyph took, which a `steady` button keeps. */
  #held = 0;

  protected override updated(): void {
    if (this.glyph) this.#held = this.#inset(this.glyph);
    else if (!this.steady) this.#held = 0;
    const inset = this.steady || this.glyph?.expanded ? this.#held : 0;
    this.style.setProperty("--mc-label-inset", `${inset}px`);
  }

  /** The host is not focusable itself: real focus goes to the inner `mc-button` (see `McButton.focus`). */
  override focus(options?: FocusOptions): void {
    this.renderRoot.querySelector<HTMLElement>("mc-button")?.focus(options);
  }

  override render() {
    const glyph = this.glyph;
    return html`<mc-button
        .kind=${this.kind}
        .label=${this.label}
        ?selected=${this.selected}
        ?disabled=${this.disabled}
        ?pressable=${this.pressable}
        ?display=${this.display}
        ?plain=${this.plain}
        ?hug=${this.hug}
        ?wrap=${this.wrap}
        .reason=${this.reason}
        ?row=${this.row}
        .subtitle=${this.subtitle}
        ?subtitle-label=${this.subtitleLabel}
        ?chevron=${this.chevron}
      ></mc-button>
      ${
        glyph
          ? html`<mc-glyph
              .specs=${glyph.specs}
              .height=${glyph.height}
              .ground=${glyph.ground}
              .openness=${glyph.expanded ? 1 : 0}
              ?still=${glyph.still}
            ></mc-glyph>`
          : nothing
      }`;
  }
}
