import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "../../shared/theme.styles.js";
import { tapped } from "../../shared/tapped.js";
import { SWIPE_SLOP, swipeOutcome } from "./dialog-swipe.js";
import { McDialogStyles } from "./mc-dialog.styles.js";

interface Drag {
  readonly id: number;
  readonly y0: number;
  dragging: boolean;
  prev: { y: number; t: number };
  last: { y: number; t: number };
}

/**
 * # Dialog
 * A paper box with a 4px ink border over a scrim that dims the screen under it: a heading, a body that scrolls natively
 * and a footer. A tap on the scrim (never the lift that ends a swipe) raises `mc-dialog-dismiss`; the box itself takes
 * presses for its own parts. It fills the overlay region it is mounted in.
 *
 * On a phone or tablet layout (under 1280px wide) a grab handle sits on the box's top edge: a touch drag down from it
 * moves the box, and past a quarter of its height (or in a flick) raises `mc-dialog-dismiss`, as Cancel does. The handle
 * captures the finger, so nothing under it is pressed when it lifts. A host that must be answered cancels the
 * `mc-dialog-grab` event (raised once when the dialog first renders) to have no handle.
 *
 * The scrim's strength is `--mc-dialog-scrim` (a percentage number, 70 by default).
 *
 * @element mc-dialog
 * @attr heading - The title, already translated; none draws no heading (a pop-up whose first line is its own).
 * @attr width - The box's widest, px (520).
 * @attr tall - The box fills the height (a long list) instead of sizing to its body.
 * @attr tone - paper (default) | ink: an ink box with paper words, a paper frame and a red top edge (a destructive confirm).
 * @attr locked - A tap on the scrim does nothing (a confirm that must be answered).
 * @attr alert - The box is an alertdialog.
 * @attr label - The box's assistive name when it has no heading (the sentence).
 * @cssprop --dialog-width - The box's widest (set from `width`); --dialog-pad the box padding (16px); --dialog-inset the gap round the box (24px, 8px on a phone).
 * @slot - The body: scrolls when it outgrows the box.
 * @slot footer - Buttons under the body.
 * @fires mc-dialog-dismiss - A tap on the scrim, or a swipe down from the grab handle.
 * @fires mc-dialog-grab - Cancelable: preventDefault removes the grab handle (the dialog has no back-out path).
 */
export class McDialog extends LitElement {
  static override styles = [ThemeStyles, McDialogStyles];

  static override properties: PropertyDeclarations = {
    heading: { type: String },
    width: { type: Number },
    tall: { type: Boolean, reflect: true },
    grab: { state: true },
    tone: { type: String, reflect: true },
    locked: { type: Boolean, reflect: true },
    alert: { type: Boolean },
    label: { type: String },
  };

  declare heading: string;
  declare width: number;
  declare tall: boolean;
  /** Whether the grab handle is offered (no host cancelled `mc-dialog-grab`). */
  declare grab: boolean;

  #drag: Drag | null = null;
  declare tone: "paper" | "ink";
  declare locked: boolean;
  declare alert: boolean;
  declare label: string;

  constructor() {
    super();
    this.heading = "";
    this.width = 520;
    this.tall = false;
    this.grab = true;
    this.tone = "paper";
    this.locked = false;
    this.alert = false;
    this.label = "";
  }

  /** The body's scroller, for the pad's stick and paging. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".body");
  }

  #dismiss = (): void => {
    if (this.locked) return;
    this.dispatchEvent(new CustomEvent("mc-dialog-dismiss", { bubbles: true, composed: true }));
  };

  override firstUpdated(): void {
    const offered = this.dispatchEvent(
      new CustomEvent("mc-dialog-grab", { bubbles: true, composed: true, cancelable: true }),
    );
    if (!offered) this.grab = false;
  }

  get #box(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".box");
  }

  #down = (event: PointerEvent): void => {
    if (event.pointerType === "mouse" || this.#drag) return;
    this.#drag = {
      id: event.pointerId,
      y0: event.clientY,
      dragging: false,
      prev: { y: event.clientY, t: event.timeStamp },
      last: { y: event.clientY, t: event.timeStamp },
    };
    (event.currentTarget as Element).setPointerCapture?.(event.pointerId);
  };

  #move = (event: PointerEvent): void => {
    const drag = this.#drag;
    const box = this.#box;
    if (!drag || !box || event.pointerId !== drag.id) return;
    const dy = event.clientY - drag.y0;
    if (!drag.dragging) {
      if (Math.abs(dy) < SWIPE_SLOP) return;
      drag.dragging = true;
      this.setAttribute("dragging", "");
    }
    if (event.timeStamp - drag.last.t >= 50) drag.prev = drag.last;
    drag.last = { y: event.clientY, t: event.timeStamp };
    this.#offset(Math.max(0, dy), box);
    event.preventDefault();
  };

  /** Slides the box down by `dy` px; the scrim fades with it. */
  #offset(dy: number, box: HTMLElement): void {
    box.style.transform = dy > 0 ? `translateY(${dy}px)` : "";
    this.style.setProperty("--dialog-fade", String(Math.max(0, 1 - dy / Math.max(1, box.offsetHeight * 2))));
  }

  #up = (event: PointerEvent): void => {
    const drag = this.#drag;
    const box = this.#box;
    if (!drag || event.pointerId !== drag.id) return;
    this.#drag = null;
    this.removeAttribute("dragging");
    if (!drag.dragging || !box) return;
    const dy = Math.max(0, event.clientY - drag.y0);
    const dt = drag.last.t - drag.prev.t;
    const velocity = dt > 0 ? (drag.last.y - drag.prev.y) / dt : 0;
    if (event.type === "pointerup" && swipeOutcome({ dy, boxHeight: box.offsetHeight, velocity }) === "dismiss") {
      this.#dismiss();
    } else this.#offset(0, box);
  };

  override willUpdate(): void {
    this.style.setProperty("--dialog-width", `${this.width}px`);
  }

  override render() {
    return html`<div class="scrim" ${tapped(this.#dismiss)}></div>
      <div class="box" role=${this.alert ? "alertdialog" : "dialog"} aria-label=${this.label || this.heading}>
        ${
          this.grab && !this.locked
            ? html`<div
                class="grab"
                @pointerdown=${this.#down}
                @pointermove=${this.#move}
                @pointerup=${this.#up}
                @pointercancel=${this.#up}
              >
                <span class="grab-bar"></span>
              </div>`
            : nothing
        }
        ${this.heading ? html`<h2 class="heading">${this.heading}</h2>` : nothing}
        <slot name="intro"></slot>
        <div class="body"><slot></slot></div>
        <div class="footer"><slot name="footer"></slot></div>
      </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-dialog": McDialog;
  }
}
