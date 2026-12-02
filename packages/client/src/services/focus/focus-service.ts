/**
 * Keyboard and pad focus for the pages the router renders, with no scene behind it: the port of `FocusRoute`
 * (`scenes/focus-route.ts`) for a page that is a normal element.
 *
 * Pages register stops through `FocusStopsController` (`focus-stops.ts`), keyed by id, each a control (`element`) with what
 * Enter does. The service owns what `FocusRoute` owned: the order (document order unless a stop says otherwise), the focus,
 * the ring (`focus-ring.ts`), and the input. Tab and Shift+Tab walk the order; the arrows and the d-pad go to the nearest stop
 * that way on screen (`view/spatial-nav.ts`, the same rule); Enter, Space or A presses the focused stop (the screen's primary
 * stop with none focused); Escape or B is the page's `onCancel`, which is how Back already works (the platform's Back is an
 * Escape, `platform/back-gesture.ts`: replace-only URLs plus the Escape trap, unchanged). The mouse and a touch hide the ring; the
 * next key or pad input brings it back on the same stop.
 */
import { inputDevice, onInputDeviceChange } from "../../platform/input-device.js";
import { currentKeyboardHand } from "../../scenes/board/input.js";
import { stepKey } from "../../view/focus.js";
import { directionOf, type GamepadIntent } from "../../view/gamepad.js";
import { navIntentOf, peekExpandOf } from "../../view/keyboard-intent.js";
import { spatialStep } from "../../view/spatial-nav.js";
import { shortcutsFor } from "../../view/input-shortcuts.js";
import { isTextEntry } from "../../view/keyboard-intent.js";
import { composedContains, deepActiveElement, focusStopElement } from "../../dom/element-stops.js";
import { blurFieldLater } from "./focus-caret.js";
import { pollPad } from "./pad-poll.js";
import { FocusRingView, type Box } from "./focus-ring.js";
import { chromeAboveOf, elementBox, insetBox, overlaps } from "./focus-geometry.js";
import { InspectZoom, type InspectInput } from "./inspect-zoom.js";
import type { PadPress } from "./pad-poll.js";

export interface FocusStop {
  readonly id: string;
  /** The control: its box is where the ring goes and what arrows measure from. */
  readonly element: HTMLElement;
  /** What Enter does. A control that cannot be used right now does nothing, exactly as a tap on it does. */
  readonly activate?: () => void;
  /** Drawn but unusable right now: still a stop, so focus does not jump as it comes and goes. */
  readonly disabled?: boolean;
  /** What Inspect does, where the stop shows a card. */
  readonly inspect?: () => void;
  /** A slider: Left and Right step it instead of moving focus. */
  readonly adjust?: (direction: -1 | 1) => void;
  /** A stop with a cursor of its own: return false at its edge and the arrow moves focus as usual. */
  readonly steer?: (direction: "up" | "down" | "left" | "right") => boolean;
  /** The ring sits this many pixels inside the control (a bar that spans the window, so the ring stays on screen). */
  readonly inset?: number;
  /** The scrolling region the stop is seen through: while the stop lies wholly outside it the ring hides. */
  readonly view?: () => Box;
  /** Where the stop is when it is not its element's own box (a card in a virtual grid, whose row may not be drawn yet). */
  readonly box?: () => Box;
  /** Brings the stop on screen (a virtual grid scrolls its row in) before the ring is drawn on it. */
  readonly ensureVisible?: () => void;
}

/** What a page asks of the service beyond its stops (the options of `FocusRoute`, for the ones a page uses). */
export interface FocusHandlers {
  /** Escape or B. Without one it just drops the ring. */
  readonly onCancel?: () => void;
  readonly onPage?: (direction: 1 | -1) => void;
  readonly onHomeEnd?: (edge: "home" | "end") => void;
  /** True while something above the page (a sheet, a text field) owns the keyboard and pad. */
  readonly blocked?: () => boolean;
  /** True while something above the page answers the pad though it leaves the page its keys (a pop-up from the top row). */
  readonly padHeld?: () => boolean;
  /** The key of the primary stop right now (Start, Continue), pressed by Enter with nothing focused. */
  readonly primary?: () => string | null;
  /** An arrow that finds nothing in its cone goes to the nearest stop strictly that way. */
  readonly reachAcross?: boolean;
  readonly onFocusChange?: (id: string | null) => void;
  /** The route's order, by id (the screen states it; document order is only the default). Stops not listed are not on the route. */
  readonly order?: readonly string[];
  /** Stops that Down from the top bar's buttons (ids starting `chrome:`) never lands on. */
  readonly notBelowChrome?: readonly string[];
  /** A bar across the screen above the top row: Up that would land on it goes to the top-row button nearest instead. */
  readonly barAboveChrome?: string;
  /** X / G: one extra toggle. */
  readonly onToggle?: () => void;
  /** View / Select and the Peek key. */
  readonly onView?: () => void;
  /** R3 and the Expand key. */
  readonly onExpand?: () => void;
  /** Menu / Start: without one it presses the primary stop, as Enter does with nothing focused. */
  readonly onPause?: () => void;
  /** The right stick, as pixels to scroll (positive down) a frame at a time. */
  readonly onScroll?: (dx: number, dy: number, dtMs: number) => void;
  /** LB / RB on a pad, and the zone keys (R / F, P / ; and [ / ]): a screen with tabs steps them. Without one the pad pages instead. */
  readonly onTab?: (direction: 1 | -1) => void;
  /** LT / RT pressed on a pad. */
  readonly onTrigger?: (trigger: "lt" | "rt") => void;
  /** Inspect (Y, E / O) with no stop that inspects focused: true when the page took it. */
  readonly onInspect?: () => boolean;
  /** Hold Inspect (Y, or E / O): true when the hold starts, false when it ends; a tap still inspects (`inspect-zoom.ts`). */
  readonly onInspectZoom?: (zooming: boolean) => void;
  /** False while the zoom is switched off (Card hover size "off"): a hold is then a tap. */
  readonly zoomEnabled?: () => boolean;
}

const inputOf = (source: "key" | undefined, pad: PadPress | undefined): InspectInput =>
  source === "key" ? { source } : pad ? { source: "pad", pad: pad.pad, button: pad.button } : { source: "pad" };

const boxOf = (stop: FocusStop): Box => stop.box?.() ?? elementBox(stop.element);

/** How long the page stays deaf to the pad after what held it went away. */
const PAD_HELD_GRACE_MS = 80;

export class FocusService {
  readonly #owners = new Map<object, { stops: readonly FocusStop[]; handlers: FocusHandlers; root: Node | null }>();
  readonly #ring: FocusRingView;
  #focus: string | null = null;
  #ringHidden = false;
  #detach: (() => void) | null = null;
  /** A held Inspect, bound to the page that took its press: its callbacks go to that page, and it ends when the page loses the input. */
  readonly #zoom = new InspectZoom<object>({
    onZoom: (owner) => this.#owners.get(owner)?.handlers.onInspectZoom,
    enabled: (owner) => this.#owners.get(owner)?.handlers.zoomEnabled?.() !== false,
    owns: (owner) => this.#top() === owner && this.#owners.get(owner)?.handlers.blocked?.() !== true,
    // Only while its page still owns the input (owns), so the focused stop is still that page's.
    inspect: () => (this.#focus === null ? undefined : this.#stop(this.#focus))?.inspect?.(),
  });

  constructor(ring: FocusRingView = new FocusRingView()) {
    this.#ring = ring;
  }

  /** The id of the stop with focus, or null. */
  get focused(): string | null {
    return this.#focus;
  }

  /** Whether the ring is drawn. */
  get ringShown(): boolean {
    return this.#ring.visible;
  }

  /**
   * Replaces `owner`'s stops and handlers (a page registers all of its own on each render). `root` is the page element: a
   * text field inside it is the page's (its caret rules apply); without one, a field inside one of its stops is.
   */
  register(owner: object, stops: readonly FocusStop[], handlers: FocusHandlers = {}, root: Node | null = null): void {
    // A new page on top replaces the one a held Inspect belongs to: the hold ends on its own page's handlers first.
    if (!this.#owners.has(owner)) this.#zoom.cancel();
    this.#owners.set(owner, { stops, handlers, root });
    // The same page drawn again keeps its hold, unless something now blocks it.
    this.#zoom.check();
    // Focus survives a redraw while its stop is still there; otherwise it is dropped.
    if (this.#focus !== null && !this.#stop(this.#focus)) this.#set(null);
    else this.#draw(false);
  }

  /** A page left: its stops go, and focus with them if it was on one. */
  unregister(owner: object): void {
    // Its held Inspect ends while its handlers are still there to close the zoom.
    this.#zoom.cancelFor(owner);
    this.#owners.delete(owner);
    this.#zoom.check();
    if (this.#focus !== null && !this.#stop(this.#focus)) this.#set(null);
  }

  /**
   * Every stop, in order: each page's own `order` when it states one (the stops it lists, in that order), else document order;
   * pages in the order they registered.
   */
  #order(): readonly FocusStop[] {
    const out: FocusStop[] = [];
    for (const { stops, handlers } of this.#owners.values()) {
      if (handlers.order) {
        const byId = new Map(stops.map((stop) => [stop.id, stop]));
        for (const id of handlers.order) {
          const stop = byId.get(id);
          if (stop) out.push(stop);
        }
        continue;
      }
      out.push(
        ...[...stops].sort((a, b) =>
          a.element === b.element
            ? 0
            : a.element.compareDocumentPosition(b.element) & Node.DOCUMENT_POSITION_FOLLOWING
              ? -1
              : 1,
        ),
      );
    }
    return out;
  }

  #stop(id: string): FocusStop | undefined {
    return this.#order().find((stop) => stop.id === id);
  }

  #handlers(): FocusHandlers {
    const last = [...this.#owners.values()].at(-1);
    return last?.handlers ?? {};
  }

  /** The page on top (the last registered), whose handlers answer the input. */
  #top(): object | null {
    return [...this.#owners.keys()].at(-1) ?? null;
  }

  /** Whether `field` is on one of the registered pages (never, with none registered: a Phaser-hosted screen's field). */
  #owns(field: Element): boolean {
    for (const { stops, root } of this.#owners.values()) {
      if (root ? composedContains(root, field) : stops.some((stop) => composedContains(stop.element, field)))
        return true;
    }
    return false;
  }

  /** The text field with the caret, or null. */
  #typing(): Element | null {
    const active = deepActiveElement();
    return active !== null && isTextEntry(active) ? active : null;
  }

  /** Draws the ring again (what blocks the page changed: an overlay opened or closed). */
  refresh(): void {
    this.#zoom.check();
    this.#draw(false);
  }

  /** Moves focus to `id` (the ring comes back). Returns false for an id that is not a stop. */
  focus(id: string | null): boolean {
    if (id !== null && !this.#stop(id)) return false;
    this.#ringHidden = false;
    this.#set(id);
    return true;
  }

  #set(id: string | null): void {
    const changed = id !== this.#focus;
    this.#focus = id;
    this.#draw(changed);
    if (changed) this.#handlers().onFocusChange?.(id);
  }

  /** `moved`: focus just landed on this stop, so DOM focus and the scroll follow it; a redraw only places the ring. */
  #draw(moved: boolean): void {
    const stop = this.#focus === null ? undefined : this.#stop(this.#focus);
    if (!stop || this.#ringHidden || inputDevice().mode === "touch" || this.#handlers().blocked?.()) {
      this.#ring.hide();
      return;
    }
    if (moved) {
      stop.ensureVisible?.();
      // Real DOM focus follows the ring, so the two are one (a text field keeps its own caret). A stop with a box of its
      // own is a placeholder in a virtual list (its element is the list): the list's first control would take focus and
      // its focusin would send the ring to that card, so the ring is the only focus there.
      if (!stop.box) {
        focusStopElement(stop.element);
        stop.element.scrollIntoView?.({ block: "nearest", inline: "nearest" });
      }
    }
    const box = insetBox(boxOf(stop), stop.inset ?? 0);
    if (stop.view && !overlaps(box, stop.view())) this.#ring.hide();
    else this.#ring.show(box, stop.element);
  }

  /**
   * One navigation intent, from the keyboard or a pad. Returns whether the service took it, so a caller can let an unclaimed
   * key through.
   */
  intent(intent: GamepadIntent, source?: "key", pad?: PadPress): boolean {
    this.#zoom.check();
    const handlers = this.#handlers();
    if (handlers.blocked?.()) return false;
    // A field with the caret keeps the keys; B, A and Start (and Escape) take the caret out, and that press is no one else's.
    // Only a field on one of this service's pages: any other (a Phaser-hosted screen's, its dialog's) is left its keys.
    const typing = this.#typing();
    if (typing !== null) {
      if (!this.#owns(typing)) return false;
      if (intent === "cancel" || intent === "activate" || intent === "pause") {
        blurFieldLater(typing, deepActiveElement);
        return true;
      }
      return false;
    }
    const stops = this.#order();
    if (intent === "cancel") {
      // Without a page handler Escape just drops focus (and the key goes on).
      if (!handlers.onCancel) {
        this.#set(null);
        return false;
      }
      this.#ring.hide();
      handlers.onCancel();
      return true;
    }
    if (stops.length === 0) return false;
    if (this.#ringHidden) {
      // The mouse hid the ring: the first move, press or inspect only brings it back, on the stop it was on (a press never
      // acts on a stop the player cannot see). With nothing focused a direction moves as usual.
      this.#ringHidden = false;
      this.#draw(false);
      const reveals =
        intent === "activate" ||
        intent === "inspect" ||
        directionOf(intent) !== null ||
        intent === "next" ||
        intent === "previous";
      if (this.#focus !== null && reveals) return true;
    }
    const ids = stops.map((stop) => stop.id);
    const current = this.#focus === null ? undefined : this.#stop(this.#focus);
    switch (intent) {
      case "next":
      case "previous":
        this.#set(stepKey(ids, this.#focus, intent === "next" ? 1 : -1));
        return true;
      case "up":
      case "down":
      case "left":
      case "right": {
        const direction = directionOf(intent)!;
        if (current?.steer?.(direction)) return true;
        if (current?.adjust && (direction === "left" || direction === "right")) {
          current.adjust(direction === "left" ? -1 : 1);
          return true;
        }
        const rects = new Map(stops.map((stop) => [stop.id, boxOf(stop)]));
        const fromChrome = this.#focus?.startsWith("chrome:") ?? false;
        // The icon row ends over a panel on a wide screen: Down from it still goes to the menu column.
        const notBelow = new Set(handlers.notBelowChrome ?? []);
        const route =
          direction === "down" && fromChrome && notBelow.size > 0 ? ids.filter((id) => !notBelow.has(id)) : ids;
        const next = spatialStep(
          route,
          (id) => rects.get(id),
          this.#focus,
          direction,
          (handlers.reachAcross ?? false) || fromChrome,
        );
        // Up that would land on the notice bar above the top row goes to the row's button nearest instead.
        if (direction === "up" && handlers.barAboveChrome !== undefined && next === handlers.barAboveChrome) {
          const above = chromeAboveOf(this.#focus, ids, rects);
          if (above !== null) {
            this.#set(above);
            return true;
          }
        }
        this.#set(next);
        return true;
      }
      case "toggleGuide":
        if (!handlers.onToggle) return false;
        handlers.onToggle();
        return true;
      case "view":
        if (!handlers.onView) return false;
        handlers.onView();
        return true;
      case "expand":
        if (!handlers.onExpand) return false;
        handlers.onExpand();
        return true;
      case "pause": {
        if (handlers.onPause) {
          handlers.onPause();
          return true;
        }
        // Start is "forward": it presses the primary stop, as Enter does with nothing focused.
        const primary = handlers.primary?.();
        const target = primary ? this.#stop(primary) : undefined;
        if (!target) return false;
        if (target.disabled !== true) target.activate?.();
        return true;
      }
      case "activate": {
        const target = current ?? (handlers.primary?.() ? this.#stop(handlers.primary()!) : undefined);
        if (!target) return false;
        if (target.disabled !== true) target.activate?.();
        return true;
      }
      case "inspect":
        // A page with a card to enlarge splits Inspect: the release decides between a tap and a hold.
        if (current?.inspect && this.#zoom.press(inputOf(source, pad), this.#top()!)) return true;
        // Nothing focused (or a stop with no card): the page's own Inspect, if it has one (Y as the filters' fold).
        if (!current?.inspect) return handlers.onInspect?.() ?? false;

        current.inspect();
        return true;
      case "pagePrevious":
      case "pageNext":
        // A pad's shoulder buttons step a screen's tabs; the keyboard's Page keys always page.
        if (handlers.onTab && source !== "key") {
          handlers.onTab(intent === "pageNext" ? 1 : -1);
          return true;
        }
        if (!handlers.onPage) return false;
        handlers.onPage(intent === "pageNext" ? 1 : -1);
        return true;
      case "home":
      case "end":
        if (!handlers.onHomeEnd) return false;
        handlers.onHomeEnd(intent);
        return true;
      default:
        return false;
    }
  }

  /**
   * LT or RT, from the pad poll: the page's `onTrigger`, under the same owners as every other press (read now, so a press
   * earlier in the same poll that opened an overlay counts). Nothing while a text field has the caret, the page is blocked
   * or something above it holds the pad. Returns whether the page took it.
   */
  trigger(trigger: "lt" | "rt"): boolean {
    const handlers = this.#handlers();
    if (!handlers.onTrigger || handlers.blocked?.() || handlers.padHeld?.() || this.#typing() !== null) return false;
    handlers.onTrigger(trigger);
    return true;
  }

  /** The right stick, from the pad poll: handed to the page's `onScroll`. */
  stick(dx: number, dy: number, dtMs: number): void {
    const handlers = this.#handlers();
    if (!handlers.blocked?.()) handlers.onScroll?.(dx, dy, dtMs);
  }

  /** Listens to the keyboard on `win`, and to a pad while one is connected. Returns the way to stop. */
  attach(win: Window = window): () => void {
    this.#detach?.();
    const onKey = (event: KeyboardEvent): void => {
      if (event.defaultPrevented) return;
      // A text field keeps its keys, except Escape, which leaves it.
      const origin = (event.composedPath?.()[0] ?? event.target) as Element | null;
      if ((isTextEntry(origin) || isTextEntry(deepActiveElement())) && event.code !== "Escape") return;
      let intent = navIntentOf(event, currentKeyboardHand());
      if (intent === null && !event.repeat) {
        // View (the Peek key) and Expand have their own keys: the same two intents a pad's View and R3 send.
        // A page with neither leaves R / P and F / ; to the zone keys below, which step its tabs.
        const extra = peekExpandOf(event, currentKeyboardHand());
        const handlers = this.#handlers();
        if (extra === "peek" && handlers.onView) intent = "view";
        else if (extra === "expand" && handlers.onExpand) intent = "expand";
      }
      if (intent === null) {
        // The zone keys step tabs, the keyboard's match for LB / RB.
        const onTab = this.#handlers().onTab;
        if (
          onTab &&
          !this.#handlers().blocked?.() &&
          !event.ctrlKey &&
          !event.altKey &&
          !event.metaKey &&
          !event.shiftKey
        ) {
          const ids = shortcutsFor(event, currentKeyboardHand());
          const direction = ids.includes("zoneUp") ? -1 : ids.includes("zoneDown") ? 1 : 0;
          if (direction !== 0) {
            event.preventDefault();
            onTab(direction);
          }
        }
        return;
      }
      if (this.intent(intent, "key")) event.preventDefault();
    };
    // The mouse moving hides the ring (it comes back on the same stop at the next key or pad input); so does a touch.
    const off = onInputDeviceChange((state) => {
      if (state.mouseMoving || state.mode === "touch") {
        this.#ringHidden = true;
        this.#draw(false);
      }
    });
    // The release of a held Inspect key ends its zoom (or, for a tap, inspects); the window losing focus drops the hold.
    const onKeyUp = (event: KeyboardEvent): void => {
      if (navIntentOf(event, currentKeyboardHand()) === "inspect") this.#zoom.release({ source: "key" });
    };
    const onBlur = (): void => this.#zoom.cancel();
    win.addEventListener("keydown", onKey);
    win.addEventListener("keyup", onKeyUp);
    win.addEventListener("blur", onBlur);
    let heldAt = -Infinity;
    const stopPad = pollPad(win, {
      held: () => {
        this.#zoom.check();
        const handlers = this.#handlers();
        const now = Date.now();
        if (handlers.blocked?.() || handlers.padHeld?.()) heldAt = now;
        // A pop-up closes on the same press that is still down: it stays held a moment past it, so that press is not also the page's.
        return now - heldAt < PAD_HELD_GRACE_MS;
      },
      onIntent: (intent, press) => void this.intent(intent, undefined, press),
      // Only the pad and button that pressed a held Inspect end it; its pad leaving or its system button drops it.
      onRelease: (intent, press) => {
        if (intent === "inspect") this.#zoom.release(inputOf(undefined, press));
      },
      onPadInterrupted: (pad) => this.#zoom.cancelPad(pad),
      onTrigger: (trigger) => void this.trigger(trigger),
      onStick: (dx, dy, dt) => this.stick(dx, dy, dt),
    });
    const detach = (): void => {
      win.removeEventListener("keydown", onKey);
      win.removeEventListener("keyup", onKeyUp);
      win.removeEventListener("blur", onBlur);
      this.#zoom.cancel();
      off();
      stopPad();
      this.#ring.hide();
      this.#detach = null;
    };
    this.#detach = detach;
    return detach;
  }

  destroy(): void {
    this.#detach?.();
    this.#ring.destroy();
    this.#owners.clear();
  }
}
