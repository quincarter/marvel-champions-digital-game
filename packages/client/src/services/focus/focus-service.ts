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
import { GAMEPAD_AXIS, directionOf, gamepadIntentFor, type GamepadIntent } from "../../view/gamepad.js";
import { navIntentOf, peekExpandOf } from "../../view/keyboard-intent.js";
import { spatialStep } from "../../view/spatial-nav.js";
import { isTextEntry } from "../../view/keyboard-intent.js";
import { FocusRingView, type Box } from "./focus-ring.js";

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
}

/** What a page asks of the service beyond its stops (the options of `FocusRoute`, for the ones a page uses). */
export interface FocusHandlers {
  /** Escape or B. Without one it just drops the ring. */
  readonly onCancel?: () => void;
  readonly onPage?: (direction: 1 | -1) => void;
  readonly onHomeEnd?: (edge: "home" | "end") => void;
  /** True while something above the page (a sheet, a text field) owns the keyboard and pad. */
  readonly blocked?: () => boolean;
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
}

const insetBox = (box: Box, by: number): Box =>
  by === 0 ? box : { x: box.x + by, y: box.y + by, width: box.width - by * 2, height: box.height - by * 2 };

const overlaps = (a: Box, b: Box): boolean =>
  a.y < b.y + b.height && a.y + a.height > b.y && a.x < b.x + b.width && a.x + a.width > b.x;

const boxOf = (element: HTMLElement): Box => {
  const r = element.getBoundingClientRect();
  return { x: r.left, y: r.top, width: r.width, height: r.height };
};

export class FocusService {
  readonly #owners = new Map<object, { stops: readonly FocusStop[]; handlers: FocusHandlers }>();
  readonly #ring: FocusRingView;
  #focus: string | null = null;
  #ringHidden = false;
  #detach: (() => void) | null = null;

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

  /** Replaces `owner`'s stops and handlers (a page registers all of its own on each render). */
  register(owner: object, stops: readonly FocusStop[], handlers: FocusHandlers = {}): void {
    this.#owners.set(owner, { stops, handlers });
    // Focus survives a redraw while its stop is still there; otherwise it is dropped.
    if (this.#focus !== null && !this.#stop(this.#focus)) this.#set(null);
    else this.#draw();
  }

  /** A page left: its stops go, and focus with them if it was on one. */
  unregister(owner: object): void {
    this.#owners.delete(owner);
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

  /** Draws the ring again (what blocks the page changed: an overlay opened or closed). */
  refresh(): void {
    this.#draw();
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
    this.#draw();
    if (changed) this.#handlers().onFocusChange?.(id);
  }

  #draw(): void {
    const stop = this.#focus === null ? undefined : this.#stop(this.#focus);
    if (!stop || this.#ringHidden || inputDevice().mode === "touch" || this.#handlers().blocked?.()) {
      this.#ring.hide();
      return;
    }
    // Real DOM focus follows the ring, so the two are one (a text field keeps its own caret).
    if (!isTextEntry(stop.element)) stop.element.focus({ preventScroll: true });
    stop.element.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    const box = insetBox(boxOf(stop.element), stop.inset ?? 0);
    if (stop.view && !overlaps(box, stop.view())) this.#ring.hide();
    else this.#ring.show(box, stop.element);
  }

  /**
   * One navigation intent, from the keyboard or a pad. Returns whether the service took it, so a caller can let an unclaimed
   * key through.
   */
  intent(intent: GamepadIntent): boolean {
    const handlers = this.#handlers();
    if (handlers.blocked?.()) return false;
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
    this.#ringHidden = false;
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
        const rects = new Map(stops.map((stop) => [stop.id, boxOf(stop.element)]));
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
          const above = this.#chromeAbove(ids, rects);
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
        if (!current?.inspect) return false;
        current.inspect();
        return true;
      case "pagePrevious":
      case "pageNext":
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

  /** The top row's button nearest (across) the focused stop and wholly above it, or null. */
  #chromeAbove(ids: readonly string[], rects: ReadonlyMap<string, Box>): string | null {
    const from = this.#focus === null ? undefined : rects.get(this.#focus);
    if (!from || this.#focus === null || this.#focus.startsWith("chrome:")) return null;
    const centre = from.x + from.width / 2;
    let best: { id: string; distance: number } | null = null;
    for (const id of ids) {
      if (!id.startsWith("chrome:")) continue;
      const box = rects.get(id);
      if (!box || box.y + box.height > from.y) continue;
      const distance = Math.abs(box.x + box.width / 2 - centre);
      if (!best || distance < best.distance) best = { id, distance };
    }
    return best?.id ?? null;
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
      if (isTextEntry(event.target as Element | null) && event.code !== "Escape") return;
      let intent = navIntentOf(event, currentKeyboardHand());
      if (intent === null && !event.repeat) {
        // View (the Peek key) and Expand have their own keys: the same two intents a pad's View and R3 send.
        const extra = peekExpandOf(event, currentKeyboardHand());
        intent = extra === "peek" ? "view" : extra;
      }
      if (intent === null) return;
      if (this.intent(intent)) event.preventDefault();
    };
    // The mouse moving hides the ring (it comes back on the same stop at the next key or pad input); so does a touch.
    const off = onInputDeviceChange((state) => {
      if (state.mouseMoving || state.mode === "touch") {
        this.#ringHidden = true;
        this.#draw();
      }
    });
    win.addEventListener("keydown", onKey);
    const stopPad = pollPad(
      win,
      (intent) => void this.intent(intent),
      (dx, dy, dt) => this.stick(dx, dy, dt),
    );
    const detach = (): void => {
      win.removeEventListener("keydown", onKey);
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

/** The stick's dead zone, and the pixels a full push scrolls per read. */
const STICK_DEAD = 0.25;
const STICK_PX = 18;

/** How often a connected pad is read. */
const PAD_POLL_MS = 16;

/**
 * Reads the first connected pad on a timer while one is connected, and reports each new press as its intent (`view/gamepad.ts`).
 * Nothing runs with no pad: the timer starts on `gamepadconnected` and stops on `gamepaddisconnected`.
 */
export function pollPad(
  win: Pick<Window, "addEventListener" | "removeEventListener" | "setInterval" | "clearInterval" | "navigator">,
  onIntent: (intent: GamepadIntent) => void,
  onStick?: (dx: number, dy: number, dtMs: number) => void,
): () => void {
  let timer: number | null = null;
  let down = new Set<number>();
  const poll = (): void => {
    const pad = [...(win.navigator.getGamepads?.() ?? [])].find((one) => one?.connected);
    const now = new Set<number>();
    pad?.buttons.forEach((button, index) => {
      if (button.pressed) now.add(index);
    });
    for (const index of now) {
      if (down.has(index)) continue;
      const intent = gamepadIntentFor(index);
      if (intent) onIntent(intent);
    }
    down = now;
    // The right stick scrolls: pixels a frame, past a dead zone.
    const axes = pad?.axes ?? [];
    const sx = axes[GAMEPAD_AXIS.rightX] ?? 0;
    const sy = axes[GAMEPAD_AXIS.rightY] ?? 0;
    if (onStick && (Math.abs(sx) > STICK_DEAD || Math.abs(sy) > STICK_DEAD))
      onStick(sx * STICK_PX, sy * STICK_PX, PAD_POLL_MS);
  };
  const start = (): void => {
    if (timer === null) timer = win.setInterval(poll, PAD_POLL_MS);
  };
  const stop = (): void => {
    if (timer !== null) win.clearInterval(timer);
    timer = null;
    down = new Set();
  };
  win.addEventListener("gamepadconnected", start);
  win.addEventListener("gamepaddisconnected", stop);
  if ([...(win.navigator.getGamepads?.() ?? [])].some((pad) => pad?.connected)) start();
  return () => {
    win.removeEventListener("gamepadconnected", start);
    win.removeEventListener("gamepaddisconnected", stop);
    stop();
  };
}
