import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ifDefined } from "lit/directives/if-defined.js";
import { ThemeStyles } from "../../shared/theme.styles.js";
import { tapped } from "../../shared/tapped.js";
import { SWIPE_SLOP, swipeOutcome } from "./dialog-swipe.js";
import { McDialogStyles } from "./mc-dialog.styles.js";

let titleSeq = 0;

/** The focused element, through open shadow roots. */
function activeDeep(): HTMLElement | null {
  let active: Element | null = document.activeElement;
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
  return active instanceof HTMLElement ? active : null;
}

const FOCUSABLE = "a[href], button, input, select, textarea, [tabindex]";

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
 * Accessible modal contract: the box is a `dialog` (or an `alertdialog`) with `aria-modal`, named by its heading
 * (`aria-labelledby`) or, with none, by `label` (a dialog with neither is unnamed: give it one). Focus moves into the
 * box when it opens (unless a part inside already took it), Tab and Shift+Tab wrap within the box, and focus goes back
 * to the control that had it when the dialog closes. The focus route's own stops (`data-stop`, pressed by `click()`)
 * are untouched: the box takes focus without one, so `bindStopFocus` ignores it.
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
  #opener: HTMLElement | null = null;
  readonly #titleId = `mc-dialog-title-${++titleSeq}`;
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
    this.#takeFocus();
    const offered = this.dispatchEvent(
      new CustomEvent("mc-dialog-grab", { bubbles: true, composed: true, cancelable: true }),
    );
    if (!offered) this.grab = false;
  }

  /** Whether `node` is inside this dialog, through slots and shadow roots. */
  #holds(node: Node | null): boolean {
    for (let at: Node | null = node; at; at = at.parentNode ?? (at as ShadowRoot).host ?? null) {
      if (at === this) return true;
    }
    return false;
  }

  /** Remembers who had focus and moves it into the box, unless a part inside already took it. */
  #takeFocus(): void {
    const active = activeDeep();
    if (active && this.#holds(active)) return;
    this.#opener = active;
    this.#box?.focus({ preventScroll: true });
  }

  /** The tabbable parts of the box in order: its own, its slotted ones and their shadow roots'. */
  #tabbables(): HTMLElement[] {
    const found: HTMLElement[] = [];
    const walk = (node: ParentNode): void => {
      for (const child of node.children) {
        if (child instanceof HTMLSlotElement) {
          for (const assigned of child.assignedElements({ flatten: true })) visit(assigned);
          continue;
        }
        visit(child);
      }
    };
    const visit = (element: Element): void => {
      if (element instanceof HTMLElement && element.matches(FOCUSABLE) && element.tabIndex >= 0) {
        const off = (element as HTMLButtonElement).disabled || element.hasAttribute("hidden");
        if (!off) found.push(element);
      }
      if (element.shadowRoot) walk(element.shadowRoot);
      walk(element);
    };
    const box = this.#box;
    if (box) walk(box);
    return found;
  }

  /** Tab and Shift+Tab wrap inside the box, so the keyboard never reaches what the dialog covers. */
  #key = (event: KeyboardEvent): void => {
    if (event.key !== "Tab" || event.defaultPrevented) return;
    const items = this.#tabbables();
    const box = this.#box;
    if (items.length === 0) {
      event.preventDefault();
      box?.focus({ preventScroll: true });
      return;
    }
    const active = activeDeep();
    const first = items[0]!;
    const last = items[items.length - 1]!;
    if (event.shiftKey && (active === first || active === box)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || active === box)) {
      event.preventDefault();
      first.focus();
    }
  };

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    const opener = this.#opener;
    this.#opener = null;
    const active = document.activeElement;
    // Focus goes back only when it was ours or lost with the dialog, never when another control has taken it since.
    if (opener?.isConnected && (!active || active === document.body || this.#holds(activeDeep()))) {
      opener.focus({ preventScroll: true });
    }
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
      <div
        class="box"
        role=${this.alert ? "alertdialog" : "dialog"}
        aria-modal="true"
        aria-labelledby=${ifDefined(this.heading ? this.#titleId : undefined)}
        aria-label=${ifDefined(this.heading ? undefined : this.label || undefined)}
        tabindex="-1"
        @keydown=${this.#key}
      >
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
        ${this.heading ? html`<h2 class="heading" id=${this.#titleId}>${this.heading}</h2>` : nothing}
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
