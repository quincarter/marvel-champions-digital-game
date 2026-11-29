import { LitElement, type PropertyDeclarations } from "lit";
import { PressController } from "./press.controller.js";
import type { PressSemantics } from "./press-semantics.js";
import { PRESS_EVENT, type PressDetail } from "./press.types.js";

/**
 * The base of every pressable control: a tap on it (never the lift that ends a swipe) raises `mc-pressed` with its
 * `action`; `stop` names its focus stop (`data-stop`); a press-and-hold (or the route's Inspect) raises `holdAction`
 * where an element has one.
 *
 * Every way in goes through the one activation path (`PressController`, `shared/press/activation.ts`): a pointer tap, the
 * focus route's `element.click()` or a click an assistive technology dispatches (no pointer behind it), Enter or Space on
 * the host itself when it has focus, and a hold. A disabled control refuses all of them; a hold's Inspect is refused too
 * unless the owner sets `inspect-when-disabled` (a read-only control that may still be looked at). It takes no keyboard
 * focus by Tab: the route owns the keys, and a focus that lands on it (a screen reader) reaches the route through
 * `bindStopFocus` in the client. What it is to assistive technology (role, checked, pressed, disabled) is
 * `semantics()`, applied by the controller after every update.
 */
export abstract class McPress extends LitElement {
  static override properties: PropertyDeclarations = {
    stop: { type: String, reflect: true, attribute: "data-stop" },
    disabled: { type: Boolean, reflect: true },
    inspectWhenDisabled: { type: Boolean, reflect: true, attribute: "inspect-when-disabled" },
    action: { attribute: false },
    holdAction: { attribute: false },
  };

  /** The focus stop's key (`difficulty:expert`, `modular:bomb_scare`). */
  declare stop: string;
  declare disabled: boolean;
  /** A disabled control still raises its `holdAction` (Inspect): a read-only control that may be looked at. */
  declare inspectWhenDisabled: boolean;
  /** What a tap raises (null: nothing). */
  declare action: unknown;
  /** What a hold or the route's Inspect raises (null: none). */
  declare holdAction: unknown;

  /** The one activation path (a subclass reads it only to ask; it never binds its own listeners). */
  protected readonly activation = new PressController(this, {
    enabled: () => !this.disabled,
    inspectWhenDisabled: () => this.inspectWhenDisabled,
    onPress: () => this.press(),
    onHold: () => this.inspect(),
    wantsHold: () => this.holdAction !== null && this.holdAction !== undefined,
    keyboard: true,
    semantics: () => {
      const own = this.semantics();
      return { ...own, disabled: this.disabled || own.disabled === true };
    },
  });

  constructor() {
    super();
    this.stop = "";
    this.disabled = false;
    this.inspectWhenDisabled = false;
    this.action = null;
    this.holdAction = null;
  }

  /** What a tap raises; a control that is sometimes inert (a locked row) overrides it. */
  protected tapAction(): unknown {
    return this.action;
  }

  /** What this control is to assistive technology: a button by default; a check row says `checkbox` and its state. */
  protected semantics(): PressSemantics {
    return { role: "button" };
  }

  #say(action: unknown, hold: boolean): void {
    if (action === null || action === undefined) return;
    this.dispatchEvent(
      new CustomEvent<PressDetail>(PRESS_EVENT, { detail: { action, hold }, bubbles: true, composed: true }),
    );
  }

  /** What a tap, the route's Enter or Enter / Space on the host does. A disabled control does nothing. */
  press(): void {
    if (!this.disabled) this.#say(this.tapAction(), false);
  }

  /** The route's Inspect, or a hold. A disabled control does nothing unless it is `inspect-when-disabled`. */
  inspect(): void {
    if (this.disabled && !this.inspectWhenDisabled) return;
    this.#say(this.holdAction, true);
  }

  override connectedCallback(): void {
    super.connectedCallback();
    // Focusable by a click or a screen reader, never by Tab: the focus route owns the keyboard.
    if (!this.hasAttribute("tabindex")) this.setAttribute("tabindex", "-1");
    this.addEventListener("focus", this.#letGoOfPointerFocus);
  }

  /**
   * A touch or a click presses and stops there: the focus a tap leaves on a `tabindex=-1` control is let go at once, so
   * it draws no ring and moves no route. A key or a screen reader (`:focus-visible`) keeps its focus.
   */
  readonly #letGoOfPointerFocus = (): void => {
    try {
      if (!this.matches(":focus-visible")) this.blur();
    } catch {
      // A browser without :focus-visible keeps the focus.
    }
  };

  override disconnectedCallback(): void {
    this.removeEventListener("focus", this.#letGoOfPointerFocus);
    super.disconnectedCallback();
  }
}
