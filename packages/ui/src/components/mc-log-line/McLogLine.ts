import { html, LitElement, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { PRESS_EVENT, type PressDetail } from "../../shared/press/press.types.js";
import { onTap } from "../../shared/tap.js";
import { McLogLineStyles } from "./mc-log-line.styles.js";
import type { McLogLineLook, McLogLineProps } from "./mc-log-line.types.js";

/**
 * # Log line
 * One line of a log: a tag column (a beat such as "R3.2", or a round such as "2.04") and the words hanging beside it.
 *
 * - **log** (default): the pause log moment. With an Undo target (`action`, and its `stop`) it is outlined, marked ↶ at
 *   its right edge, a full touch target tall, and a tap (never the lift that ends a swipe) or the route Enter raises
 *   `mc-pressed` with the `action`. With none it is a flat line.
 * - **history**: a ruled line of a card history (Inspect): the tag in a narrow column, the words in the body size.
 *   `role="listitem"`, so its owner `role="list"` reads as a list.
 *
 * It is not `mc-game-log`, the table docked log panel (voice rules, status chips, follows the newest line). Every word
 * is passed in, already translated.
 *
 * @element mc-log-line
 * @attr tag - The beat or round, left.
 * @attr text - The words.
 * @attr look - log (default) | history.
 * @attr data-stop - The Undo target focus stop key (log look); none: no target.
 * @prop action - What a tap on an Undo target raises (null: none).
 * @fires mc-pressed - `PressDetail`, with the `action`, from a line with an Undo target.
 */
export class McLogLine extends LitElement implements McLogLineProps {
  static override styles = McLogLineStyles;

  static override properties: PropertyDeclarations = {
    tag: { type: String },
    text: { type: String },
    look: { type: String, reflect: true },
    stop: { type: String, reflect: true, attribute: "data-stop" },
    action: { attribute: false },
  };

  declare tag: string;
  declare text: string;
  declare look: McLogLineLook;
  declare stop: string;
  declare action: unknown;
  #untap: (() => void) | null = null;

  constructor() {
    super();
    this.tag = "";
    this.text = "";
    this.look = "log";
    this.stop = "";
    this.action = null;
  }

  /** Whether a tap does anything: an Undo target has an action. */
  get undoable(): boolean {
    return this.look === "log" && this.action !== null && this.action !== undefined;
  }

  /** The route Enter (or a tap): raises the Undo target action. */
  press(): void {
    if (!this.undoable) return;
    this.dispatchEvent(
      new CustomEvent<PressDetail>(PRESS_EVENT, {
        detail: { action: this.action, hold: false },
        bubbles: true,
        composed: true,
      }),
    );
  }

  /** `element.click()` (what the focus route does to a stop) presses it, as a tap does. */
  override click(): void {
    this.press();
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.#untap = onTap(this, () => this.press(), { enabled: () => this.undoable });
  }

  override disconnectedCallback(): void {
    this.#untap?.();
    this.#untap = null;
    super.disconnectedCallback();
  }

  protected override willUpdate(changed: PropertyValues): void {
    // The stop is the Undo target: a line with no action is not a stop, so it is not pointed at or pressed.
    if (changed.has("action") && !this.undoable) this.stop = "";
  }

  protected override updated(): void {
    // A reflected empty stop is still an attribute, and `[data-stop]` would match it.
    if (!this.stop) this.removeAttribute("data-stop");
    if (this.look === "history") this.setAttribute("role", "listitem");
    else if (this.undoable) this.setAttribute("role", "button");
    else this.removeAttribute("role");
    if (this.undoable) {
      if (!this.hasAttribute("tabindex")) this.setAttribute("tabindex", "-1");
    } else this.removeAttribute("tabindex");
  }

  override render() {
    return html`<div class="row">
      <span class="tag">${this.tag}</span>
      <span class="words">${this.text}</span>
      ${this.undoable ? html`<span class="undo" aria-hidden="true">↶</span>` : nothing}
    </div>`;
  }
}
