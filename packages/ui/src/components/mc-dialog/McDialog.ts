import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ifDefined } from "lit/directives/if-defined.js";
import { ThemeStyles } from "../../shared/theme.styles.js";
import { tapped } from "../../shared/tapped.js";
import { layoutScale } from "../../shared/layout-scale.js";
import { SWIPE_SLOP, swipeOutcome } from "./dialog-swipe.js";
import { McDialogStyles } from "./mc-dialog.styles.js";
import { DialogMove, type MoveDirection } from "./dialog-move.js";
import type { DialogPlace } from "./mc-dialog.types.js";

let titleSeq = 0;

/** The focused element, through open shadow roots. */
function activeDeep(): HTMLElement | null {
  let active: Element | null = document.activeElement;
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
  return active instanceof HTMLElement ? active : null;
}

/** How long a swiped dialog may take to leave before it is put back in place (the pop-up exit is 120 ms). */
const RESTORE_AFTER_MS = 500;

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
 * `mc-dialog-grab` event (raised each time the dialog is attached, before it renders) to have no handle.
 *
 * Accessible modal contract: the box is a `dialog` (or an `alertdialog`) with `aria-modal`, named by its heading
 * (`aria-labelledby`) or, with none, by `label` (a dialog with neither is unnamed: give it one). Focus moves into the
 * box when it opens (unless a part inside already took it), Tab and Shift+Tab wrap within the box, and focus goes back
 * to the control that had it when the dialog closes. The focus route's own stops (`data-stop`, pressed by `click()`)
 * are untouched: the box takes focus without one, so `bindStopFocus` ignores it.
 *
 * Who owns Tab: the dialog's own wrap is for a host with no focus route of its own. It first raises the cancelable
 * `mc-dialog-tab`; a host that walks its own route over the box's stops (every pop-up scene) cancels it and keeps Tab, so
 * the key is read once, by one owner. Only when nobody cancels does the dialog wrap and take the key (it stops the event,
 * so a key listener higher up never reads it a second time).
 *
 * `variant="panel"` is the same modal in a different frame, for a whole menu screen (`mc-overlay-panel`): an ink panel
 * with a paper border, at most `width` px wide and filling the height, no heading or grab handle, its slotted content
 * (a top bar and a body, which scroll themselves) stacking inside it. The role, the accessible name (`label`), the focus
 * entry and restore and the Tab wrap are the dialog's, as they are for every other dialog.
 *
 * `movable` makes the box a small window: it sits low on the left (`--dialog-height` tall, 420px), its title bar drags it
 * (mouse, pen or touch), never past an edge. The bar's handle (`data-stop="move"`) is for keys and a pad: pressed, it
 * takes the arrows to move the box, until Escape or B (`release`), another press or a blur gives them back; until then
 * the arrows move focus as usual. The host keeps the place: each move raises `mc-dialog-move` `{ x, y }`, and `place`
 * puts it back. It stays a modal, and its dismissal is as without it, but the scrim is lighter (30, not 70) so the
 * screen under it can be read. The bar's buttons go in the `heading-end` slot; it has no grab handle.
 *
 * The scrim's strength is `--mc-dialog-scrim` (a percentage number, 70 by default; 30 when movable).
 *
 * @element mc-dialog
 * @attr heading - The title, already translated; none draws no heading (a pop-up whose first line is its own).
 * @attr width - The box's widest, px (520).
 * @attr tall - The box fills the height (a long list) instead of sizing to its body.
 * @attr tone - paper (default) | ink: an ink box with paper words, a paper frame and a red top edge (a destructive confirm).
 * @attr locked - A tap on the scrim does nothing (a confirm that must be answered).
 * @attr variant - dialog (default) | panel: the frame (see above).
 * @attr movable - The box is a draggable window (see above).
 * @attr move-label - The handle's assistive name, already translated.
 * @prop place - Where a movable box's top left corner is (`DialogPlace`); null for its starting place.
 * @fires mc-dialog-move - `DialogPlace`: the movable box was dragged or stepped.
 * @attr alert - The box is an alertdialog.
 * @attr label - The box's assistive name when it has no heading (the sentence).
 * @cssprop --dialog-width - The box's widest (set from `width`); --dialog-pad the box padding (16px); --dialog-inset the gap round the box (24px, 8px on a phone).
 * @slot - The body: scrolls when it outgrows the box.
 * @slot footer - Buttons under the body.
 * @slot heading-end - A small mark at the end of the heading's line (the BETA tag).
 * @fires mc-dialog-dismiss - A tap on the scrim, or a swipe down from the grab handle.
 * @fires mc-dialog-tab - Cancelable, raised before the dialog wraps a Tab (`detail.shift`): preventDefault keeps Tab for the host's own focus route.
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
    variant: { type: String, reflect: true },
    alert: { type: Boolean },
    label: { type: String },
    movable: { type: Boolean, reflect: true },
    moveLabel: { type: String, attribute: "move-label" },
    place: { attribute: false },
    moving: { state: true },
  };

  declare heading: string;
  declare width: number;
  declare tall: boolean;
  /** Whether the grab handle is offered (no host cancelled `mc-dialog-grab`). */
  declare grab: boolean;

  declare movable: boolean;
  declare moveLabel: string;
  declare place: DialogPlace | null;
  /** The handle has the arrows: they move the box, not the focus. */
  declare moving: boolean;

  readonly #move = new DialogMove(
    this,
    () => this.#box,
    (place) => {
      this.place = place;
      this.dispatchEvent(new CustomEvent("mc-dialog-move", { detail: place, bubbles: true, composed: true }));
    },
  );
  readonly #steer = (direction: MoveDirection): boolean => {
    if (!this.moving) return false;
    this.#move.step(direction);
    return true;
  };
  /** Enter or a pad's A (a click with no pointer behind it): the drag is the mouse's and the finger's way. */
  readonly #toggleMoving = (event: MouseEvent): void => {
    if (event.detail === 0) this.moving = !this.moving;
  };
  readonly #release = (): boolean => {
    if (!this.moving) return false;
    this.moving = false;
    return true;
  };
  #drag: Drag | null = null;
  #opener: HTMLElement | null = null;
  readonly #titleId = `mc-dialog-title-${++titleSeq}`;
  declare tone: "paper" | "ink";
  declare locked: boolean;
  declare alert: boolean;
  declare label: string;
  declare variant: "dialog" | "panel";
  /** The timer that puts a displaced box back when a swipe's dismissal changed nothing. */
  #restore: ReturnType<typeof setTimeout> | null = null;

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
    this.variant = "dialog";
    this.movable = false;
    this.moveLabel = "";
    this.place = null;
    this.moving = false;
  }

  /** The body's scroller, for the pad's stick and paging. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".body");
  }

  #dismiss = (): void => {
    if (this.locked) return;
    this.dispatchEvent(new CustomEvent("mc-dialog-dismiss", { bubbles: true, composed: true }));
  };

  /** Every time the dialog comes into the page, before it renders: the host says whether it has a grab handle (it is read by the render that follows, so it costs no update of its own). */
  #offerGrab(): void {
    this.grab = this.dispatchEvent(
      new CustomEvent("mc-dialog-grab", { bubbles: true, composed: true, cancelable: true }),
    );
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.#offerGrab();
    // A dialog attached again (the same instance, nothing changed) starts from rest and enters afresh: Lit does not
    // render it again, and `firstUpdated` ran only once.
    if (this.hasUpdated) void this.updateComplete.then(() => (this.isConnected ? this.#takeFocus() : undefined));
  }

  override firstUpdated(): void {
    this.#takeFocus();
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
    // A host with its own focus route keeps Tab (and reads it once): the dialog stands aside. Not while the caret is in a
    // text field, which no route reads a key for: the dialog's wrap is then the only thing holding Tab inside the box.
    const active0 = activeDeep();
    const typing = active0 instanceof HTMLInputElement || active0 instanceof HTMLTextAreaElement;
    const hostOwnsTab =
      !typing &&
      !this.dispatchEvent(
        new CustomEvent("mc-dialog-tab", {
          detail: { shift: event.shiftKey },
          bubbles: true,
          composed: true,
          cancelable: true,
        }),
      );
    if (hostOwnsTab) return;
    const items = this.#tabbables();
    const box = this.#box;
    if (items.length === 0) {
      event.preventDefault();
      event.stopPropagation();
      box?.focus({ preventScroll: true });
      return;
    }
    const active = activeDeep();
    const first = items[0]!;
    const last = items[items.length - 1]!;
    if (event.shiftKey && (active === first || active === box)) {
      event.preventDefault();
      event.stopPropagation();
      last.focus();
    } else if (!event.shiftKey && (active === last || active === box)) {
      event.preventDefault();
      event.stopPropagation();
      first.focus();
    }
  };

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#clearRestore();
    this.#drag = null;
    this.#move.cancel();
    this.moving = false;
    this.removeAttribute("dragging");
    // A dialog detached mid-swipe or mid-restore comes back in place and at full strength, not displaced and faded.
    const box = this.#box;
    if (box) box.style.transform = "";
    this.style.removeProperty("--dialog-fade");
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

  #clearRestore(): void {
    if (this.#restore !== null) clearTimeout(this.#restore);
    this.#restore = null;
  }

  #down = (event: PointerEvent): void => {
    if (event.pointerType === "mouse" || this.#drag) return;
    this.#clearRestore();
    this.#drag = {
      id: event.pointerId,
      y0: event.clientY,
      dragging: false,
      prev: { y: event.clientY, t: event.timeStamp },
      last: { y: event.clientY, t: event.timeStamp },
    };
    (event.currentTarget as Element).setPointerCapture?.(event.pointerId);
  };

  #swipe = (event: PointerEvent): void => {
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
    // The finger moves in screen pixels, the box is offset in its own layout pixels.
    this.#offset(Math.max(0, dy) / layoutScale(box).y, box);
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
    const scale = layoutScale(box).y;
    const dy = Math.max(0, event.clientY - drag.y0) / scale;
    const dt = drag.last.t - drag.prev.t;
    const velocity = dt > 0 ? (drag.last.y - drag.prev.y) / scale / dt : 0;
    if (event.type === "pointerup" && swipeOutcome({ dy, boxHeight: box.offsetHeight, velocity }) === "dismiss") {
      this.#dismiss();
      // The dismissal may change nothing (a host that is leaving or covered by another modal takes no answer, a locked
      // dialog ignores it): a box still here after the exit would have run is put back, not left displaced and faded.
      this.#clearRestore();
      this.#restore = setTimeout(() => {
        this.#restore = null;
        const here = this.#box;
        if (this.isConnected && here && !this.#drag) this.#offset(0, here);
      }, RESTORE_AFTER_MS);
    } else this.#offset(0, box);
  };

  override willUpdate(): void {
    this.style.setProperty("--dialog-width", `${this.width}px`);
    if (this.movable && this.place) {
      this.style.setProperty("--dialog-x", `${this.place.x}px`);
      this.style.setProperty("--dialog-y", `${this.place.y}px`);
    }
  }

  #bar() {
    return html`<div
      class="bar"
      @pointerdown=${this.#move.down}
      @pointermove=${this.#move.move}
      @pointerup=${this.#move.up}
      @pointercancel=${this.#move.up}
      @lostpointercapture=${this.#move.up}
    >
      <button
        type="button"
        class="move"
        data-stop="move"
        aria-label=${this.moveLabel}
        title=${this.moveLabel}
        aria-pressed=${this.moving}
        .steer=${this.#steer}
        .release=${this.#release}
        @click=${this.#toggleMoving}
        @blur=${() => (this.moving = false)}
      >
        <span class="grip" aria-hidden="true"></span>
      </button>
      <h2 class="heading" id=${this.#titleId}>${this.heading}</h2>
      <slot name="heading-end"></slot>
    </div>`;
  }

  override render() {
    return html`<div class="scrim" ${tapped(this.#dismiss)}></div>
      <div
        class=${this.movable && this.place ? "box placed" : "box"}
        role=${this.alert ? "alertdialog" : "dialog"}
        aria-modal="true"
        aria-labelledby=${ifDefined(this.heading ? this.#titleId : undefined)}
        aria-label=${ifDefined(this.heading ? undefined : this.label || undefined)}
        tabindex="-1"
        @keydown=${this.#key}
      >
        ${
          this.grab && !this.locked && !this.movable && this.variant !== "panel"
            ? html`<div
                class="grab"
                @pointerdown=${this.#down}
                @pointermove=${this.#swipe}
                @pointerup=${this.#up}
                @pointercancel=${this.#up}
                @lostpointercapture=${this.#up}
              >
                <span class="grab-bar"></span>
              </div>`
            : nothing
        }
        ${
          this.movable
            ? this.#bar()
            : this.heading
              ? html`<h2 class="heading" id=${this.#titleId}>${this.heading}<slot name="heading-end"></slot></h2>`
              : nothing
        }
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
