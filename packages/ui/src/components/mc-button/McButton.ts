import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ifDefined } from "lit/directives/if-defined.js";
import { ThemeStyles } from "../../shared/theme.styles.js";
import { PressController } from "../../shared/press/press.controller.js";
import type { McButtonKind } from "../../shared/button.types.js";
import { McButtonStyles } from "./mc-button.styles.js";

/**
 * # Button
 * The client's `McButton` as a web component: the same kinds and states, pressed only by a tap (press and release on
 * it, nothing scrolled between: `shared/tap.ts`), never by the lift that ends a swipe. It takes no keyboard focus of
 * its own: the game's focus route (keyboard and pad) presses it through the scene.
 *
 * @element mc-button
 * @attr kind - primary | secondary | quiet | onInk | rail (a tab cell: parchment, an ink fill when selected)
 *   | tab (a page's tab on an ink bar: dark at rest, the page's own paper when selected)
 * @attr selected - The control's on / chosen state.
 * @attr hug - The button is as wide as its word (a chip): the label is never shrunk to fit, the button pads it instead.
 * @attr wrap - A label that wraps onto a second line, shrinking a step before it would need a third.
 * @attr grow - With `wrap`: the button grows to as many lines as the label needs, and the label is never shrunk.
 * @prop expanded - For a button that shows or hides something: read as `aria-expanded`. Unset, neither.
 * @attr still - No label slide when a glyph makes room (reduced motion).
 * @attr accessible-label - What a screen reader says when the label is a symbol (translated by the owner).
 * @attr disabled - Unavailable: kept in place, dimmed, presses do nothing. `reason` says why, as a tooltip.
 * @attr pressable - With `disabled`: still dimmed, but a tap raises `mc-press` (the screen says why it does nothing).
 * @attr framed - The inner paper frame an "on" switch carries.
 * @attr display - A Bangers label.
 * @attr row - A call to action with a second line: the label at the left over `subtitle`, a `chevron` at the right.
 * @attr subtitle-label - A row's subtitle as a small tracked caption.
 * @attr plain - A label in its own case, with no tracking (a row title, as against the capitals of a label).
 * @attr tabbable - Reached by Tab, with its own focus ring: for a page with no focus route (the room server's panel).
 *   Unless `selected`, it is then read as a plain button, not a toggle.
 * @cssprop --mc-button-pad-inline - The room each side of the label (6px).
 * @fires mc-press - A tap on an enabled button.
 */
export class McButton extends LitElement {
  static override styles = [ThemeStyles, McButtonStyles];

  static override properties: PropertyDeclarations = {
    kind: { type: String, reflect: true },
    label: { type: String },
    selected: { type: Boolean, reflect: true },
    disabled: { type: Boolean, reflect: true },
    pressable: { type: Boolean, reflect: true },
    framed: { type: Boolean, reflect: true },
    display: { type: Boolean, reflect: true },
    plain: { type: Boolean, reflect: true },
    wrap: { type: Boolean, reflect: true },
    grow: { type: Boolean, reflect: true },
    still: { type: Boolean, reflect: true },
    hug: { type: Boolean, reflect: true },
    reason: { type: String },
    row: { type: Boolean, reflect: true },
    subtitle: { type: String },
    subtitleLabel: { type: Boolean, reflect: true, attribute: "subtitle-label" },
    chevron: { type: Boolean },
    accessibleLabel: { type: String, attribute: "accessible-label" },
    tabbable: { type: Boolean, reflect: true },
    expanded: { attribute: false },
  };

  declare kind: McButtonKind;
  declare label: string;
  declare selected: boolean;
  declare disabled: boolean;
  declare pressable: boolean;
  declare framed: boolean;
  declare display: boolean;
  declare plain: boolean;
  /** A label that wraps onto a second line (a built game's name), shrinking a step before it would need a third. */
  declare wrap: boolean;
  /**
   * With `wrap`: the button's height is the owner's to leave automatic, so it grows with as many lines as the label needs
   * and the label keeps its size (it is never shrunk to fit a height).
   */
  declare grow: boolean;
  /** No label slide (reduced motion). */
  declare still: boolean;
  declare hug: boolean;
  declare reason: string;
  /** A row button (a call to action with a second line): the title at the left over an optional subtitle, a chevron at the right. */
  declare row: boolean;
  /** A row's second line, under its title. */
  declare subtitle: string;
  /** The second line as a small tracked caption rather than a sentence. */
  declare subtitleLabel: boolean;
  /** A row's "▸" at the right end. */
  declare chevron: boolean;
  /** What assistive technology reads when the visible words are a symbol (`<`, `-`): already translated; empty reads the words. */
  declare accessibleLabel: string;
  /** Reached by Tab: a page whose keyboard the browser owns, not a focus route. */
  declare tabbable: boolean;
  /** Whether what this button opens is showing; undefined for a button that opens nothing. */
  declare expanded: boolean | undefined;
  #resize: ResizeObserver | null = null;
  #frame = 0;

  constructor() {
    super();
    this.kind = "secondary";
    this.label = "";
    this.selected = false;
    this.disabled = false;
    this.pressable = false;
    this.framed = false;
    this.display = false;
    this.plain = false;
    this.wrap = false;
    this.grow = false;
    this.still = false;
    this.hug = false;
    this.reason = "";
    this.row = false;
    this.subtitle = "";
    this.subtitleLabel = false;
    this.chevron = false;
    this.accessibleLabel = "";
    this.tabbable = false;
  }

  /**
   * The one activation path (`shared/press/activation.ts`), as every `McPress` control: a tap, the focus route's `click()`
   * (`detail` 0) and a click an assistive technology dispatches on the inner `<button>` all raise `mc-press`, the
   * compatibility event this element keeps (`McPress` controls raise `mc-pressed` with an `action`). Its inner `<button>`
   * answers Enter and Space itself, so the controller does not also listen for keys.
   */
  protected readonly activation = new PressController(this, {
    enabled: () => !this.disabled || this.pressable,
    onPress: () => this.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true })),
  });

  override connectedCallback(): void {
    super.connectedCallback();
    // The label is fitted to the button's own width, so a button sized after the fact (by its sheet) refits.
    if (typeof ResizeObserver !== "undefined") {
      // Fitting the label can change the button's own size: refit a frame later, never inside the observer's delivery
      // (that is the "ResizeObserver loop completed with undelivered notifications" error).
      this.#resize = new ResizeObserver(() => {
        cancelAnimationFrame(this.#frame);
        this.#frame = requestAnimationFrame(() => {
          if (this.isConnected) this.#fit();
        });
      });
      // Fitted against the fallback font until the web fonts are in: fit again then.
      void document.fonts?.ready.then(() => {
        if (this.isConnected) this.#fit();
      });
      this.#resize.observe(this);
    }
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    cancelAnimationFrame(this.#frame);
    this.#resize?.disconnect();
    this.#resize = null;
  }

  override updated(): void {
    this.#fit();
  }

  /**
   * The host is not focusable itself: real focus goes to its inner button. A focus route that moves to this stop
   * (`stop.element.focus()`) would otherwise leave the browser's focus on the previous stop, whose own Enter handler
   * then answers the key meant for this one.
   */
  override focus(options?: FocusOptions): void {
    this.renderRoot.querySelector<HTMLButtonElement>("button")?.focus(options);
  }

  /** The inner button's padding, left and right, as the stylesheet sets it. */
  #padding(): number {
    const button = this.renderRoot.querySelector<HTMLElement>("button");
    if (!button) return 12;
    const style = getComputedStyle(button);
    return (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
  }

  /**
   * No label runs past its own button: it shrinks (down to the caption floor) to fit with 16px to spare, as the client's
   * Phaser `McButton` fits it, or inside the button's padding where that is wider, so a button as wide as its label and a
   * wide padding (a footer's pair) shows it at full size. What still doesn't fit is cut with an ellipsis by the stylesheet.
   */
  #fit(): void {
    const label = this.renderRoot.querySelector<HTMLElement>(".label");
    if (!label || this.clientWidth === 0) return;
    label.style.fontSize = "";
    // A hugging button takes its width from the word, so there is nothing to fit it to.
    if (this.hug) return;
    const style = getComputedStyle(label);
    // A primary call to action shrinks to fit only down to a size still read at a glance.
    const floor =
      this.kind === "primary" && this.display ? 14 : parseFloat(style.getPropertyValue("--mc-small-8")) || 8;
    // The room the label really has: a row's text box (the stylesheet has already taken its padding, a glyph's inset and the
    // chevron out of it), else the button less its own padding (`--mc-button-pad-inline` may widen it).
    const text = this.row ? this.renderRoot.querySelector<HTMLElement>(".text") : null;
    // At least 16px, as the client's Phaser button keeps; a wider padding (a footer's label-sized pair) is the room it keeps.
    // A page's tab is as wide as its word needs, so its own padding is all it keeps.
    const spare = this.kind === "tab" ? this.#padding() : Math.max(16, this.#padding());
    const room = text ? text.clientWidth : this.clientWidth - spare;
    let size = parseFloat(style.fontSize);
    if (this.wrap && this.grow) return;
    if (this.wrap) {
      // Two lines at most: a step smaller until the label's height fits the button.
      while (label.scrollHeight > this.clientHeight - 4 && size > floor) {
        size = Math.max(floor, size - 0.5);
        label.style.fontSize = `${size}px`;
      }
      return;
    }
    // An ellipsis-clipped label reports its full width as scrollWidth, so the loop measures the overflow itself.
    while (label.scrollWidth > room && size > floor) {
      size = Math.max(floor, size - 0.5);
      label.style.fontSize = `${size}px`;
    }
  }

  override render() {
    return html`<button
      type="button"
      tabindex=${this.tabbable ? "0" : "-1"}
      aria-label=${ifDefined(this.accessibleLabel || undefined)}
      aria-pressed=${ifDefined(this.tabbable && !this.selected ? undefined : this.selected ? "true" : "false")}
      aria-disabled=${this.disabled ? "true" : "false"}
      aria-expanded=${ifDefined(this.expanded === undefined ? undefined : this.expanded ? "true" : "false")}
      title=${this.disabled && this.reason ? this.reason : ""}
    >
      ${
        this.row
          ? html`<span class="text"
                ><span class="label">${this.label}</span
                >${this.subtitle ? html`<span class="sub">${this.subtitle}</span>` : nothing}</span
              >${this.chevron ? html`<span class="chevron" aria-hidden="true">▸</span>` : nothing}`
          : html`<span class="label">${this.label}</span>`
      }
    </button>`;
  }
}
