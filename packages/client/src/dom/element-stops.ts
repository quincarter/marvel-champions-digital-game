/**
 * The focus stops of a page built from custom elements. An element marks a focusable part with `data-stop="<key>"` (the
 * keys the specs and the pad route already use: `difficulty:expert`, `modular:bomb_scare`, `deal-it-out`); this walks the
 * page, open shadow roots included, and hands the keys to `FocusRoute` with live rects, so nothing is laid out twice.
 *
 * Activation is `click()` on a button-like element and `focus()` on a field; an element that offers an Inspect has an
 * `inspect()` method, and one with a cursor of its own a `steer(direction)` (`FocusStop.steer`) and, if it holds the
 * arrows, a `release()`. A stop inside a scroll container names it as its `view` (the ring hides while it is scrolled
 * away) and scrolls itself into view when focus lands on it.
 */
import type { FocusStop } from "../scenes/focus-route.js";
import { composedElements, composedSelfAndElements } from "./composed-tree.js";
import { isTextEntry } from "../view/keyboard-intent.js";
import { revealInRegion } from "./scroll-region.controller.js";
import type { Rect } from "../view/layout.js";

export interface ElementStop {
  readonly key: string;
  readonly element: HTMLElement;
  /** Where the part is now, in viewport pixels. */
  readonly rect: () => DOMRect;
}

const keyOf = (element: Element): string => (element as HTMLElement).dataset?.stop ?? "";

/**
 * Whether a part can be a focus stop now: it and every ancestor up the composed tree are drawn (not `hidden`, not `inert`,
 * not `display: none`), and it is not `visibility: hidden`. A conditionally rendered branch that is kept in the tree but
 * hidden is not a stop, so the keyboard and the pad never activate a control the player cannot see.
 */
export function participates(element: HTMLElement): boolean {
  if (getComputedStyle(element).visibility === "hidden") return false;
  let node: Node | null = element;
  while (node) {
    if (node instanceof HTMLElement) {
      if (node.hidden || node.hasAttribute("inert")) return false;
      if (getComputedStyle(node).display === "none") return false;
    }
    node = composedParentOf(node);
  }
  return true;
}

/**
 * Every `[data-stop]` under `root` that takes part in focus (`participates`), in composed document order: through open
 * shadow roots, and through slots (an assigned node, or the slot's fallback when nothing is assigned; never a light child no
 * slot takes in). `includeHidden` lists the hidden ones too (a diagnostic, a test).
 */
export function collectStops(root: ParentNode, options: { readonly includeHidden?: boolean } = {}): ElementStop[] {
  const all = collectAllStops(root);
  return options.includeHidden ? all : all.filter((stop) => participates(stop.element));
}

/** The keys that more than one participating stop carries: a page must name each stop once. */
export function duplicateStopKeys(stops: readonly ElementStop[]): string[] {
  const seen = new Set<string>();
  const duplicate = new Set<string>();
  for (const { key } of stops) (seen.has(key) ? duplicate : seen).add(key);
  return [...duplicate];
}

/** Every `[data-stop]` part of the rendered tree (`composed-tree.ts`): a light child no slot draws is not one. */
function collectAllStops(root: ParentNode): ElementStop[] {
  const found: ElementStop[] = [];
  for (const node of composedSelfAndElements(root)) {
    const key = keyOf(node);
    if (key.length > 0) found.push({ key, element: node as HTMLElement, rect: () => node.getBoundingClientRect() });
  }
  return found;
}

/** Whether the browser would draw a focus ring on `element` (a keyboard or assistive focus, not a pointer's). */
function focusVisible(element: HTMLElement): boolean {
  try {
    return element.matches(":focus-visible");
  } catch {
    return true;
  }
}

/**
 * The next node up the composed tree: a slotted element goes to the `<slot>` it is drawn in (so a control slotted into a
 * dialog reaches the dialog's own scrolling body, which is in the dialog's shadow root, not above the control in the light
 * tree), a shadow root to its host, anything else to its parent.
 */
export function composedParentOf(node: Node): Node | null {
  if (node instanceof Element && node.assignedSlot) return node.assignedSlot;
  if (node instanceof ShadowRoot) return node.host;
  return node.parentNode;
}

/** The scroll container `element` sits in (vertical or sideways), through slots and shadow roots, or null. */
export function scrollerOf(element: Element): HTMLElement | null {
  let node: Node | null = composedParentOf(element);
  while (node) {
    if (node instanceof HTMLElement) {
      const style = getComputedStyle(node);
      const scrolls = (overflow: string): boolean => overflow === "auto" || overflow === "scroll";
      if (scrolls(style.overflowY) && node.scrollHeight > node.clientHeight + 1) return node;
      // A sideways rail (the filter chips) is a scroller too: its chips scroll into view along it.
      if (scrolls(style.overflowX) && node.scrollWidth > node.clientWidth + 1) return node;
    }
    node = composedParentOf(node);
  }
  return null;
}

/** The element that has focus now, through every shadow root (null for none or the page itself). */
export function deepActiveElement(): Element | null {
  let active: Element | null = document.activeElement;
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
  return active === document.body ? null : active;
}

/** Whether `node` is `ancestor` or sits inside it, through slots and shadow roots. */
export function composedContains(ancestor: Node, node: Node): boolean {
  for (let at: Node | null = node; at; at = composedParentOf(at)) if (at === ancestor) return true;
  return false;
}

/**
 * Gives a stop its real DOM focus as the route moves to it, so the browser's focus and the route's ring name the same
 * control (a screen reader follows the ring; a control last clicked no longer keeps a second, stale focus). A text field
 * or an element with its own caret is left alone: focusing it would start typing. No scroll: `ensureVisible` has the say.
 */
export function focusStopElement(element: HTMLElement): void {
  if (isTextEntry(element) || typeof (element as { focusInput?: () => void }).focusInput === "function") return;
  const held = (): boolean => {
    const active = deepActiveElement();
    return active !== null && composedContains(element, active);
  };
  if (held()) return;
  element.focus({ preventScroll: true });
  if (held()) return;
  // A stop that is a wrapper (a tile whose button is inside it) is not focusable itself: its first focusable part is.
  for (const part of composedElements(element)) {
    if (!(part instanceof HTMLElement) || !part.matches("button:not([disabled]), a[href], [tabindex]")) continue;
    part.focus({ preventScroll: true });
    if (held()) return;
  }
}

/** What Enter does on `element`: a field takes the caret, anything else is pressed. */
export function activateStop(element: HTMLElement): void {
  if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) element.focus();
  else if (typeof (element as { focusInput?: () => void }).focusInput === "function")
    (element as unknown as { focusInput(): void }).focusInput();
  else element.click();
}

/** The stops as `FocusRoute` wants them. `toGame` turns a viewport box into the game's coordinates (`DomRegion.rectOf`). */
/** Keys already reported as duplicated, per page, so a page that is re-read every frame says it once. */
const reported = new WeakMap<ParentNode, Set<string>>();

export interface FocusStopsOptions {
  /** Hears each key a page names on more than one participating stop (default: one console warning per key and page). */
  readonly onDuplicate?: (key: string) => void;
}

export function focusStopsOf(
  root: ParentNode,
  toGame: (target: Element) => Rect,
  options: FocusStopsOptions = {},
): Map<string, FocusStop> {
  const stops = new Map<string, FocusStop>();
  const participating = collectStops(root);
  // The page boundary: a key must name one participating stop, else which control Enter presses would be an accident of order.
  // A colliding key is excluded outright (no control takes it) and reported, so the page fails visibly rather than
  // activating whichever came first; once one of them goes, the survivor is a stop again and a new collision is reported anew.
  const said = reported.get(root) ?? new Set<string>();
  reported.set(root, said);
  const colliding = new Set(duplicateStopKeys(participating));
  for (const key of said) if (!colliding.has(key)) said.delete(key);
  for (const key of colliding) {
    if (said.has(key)) continue;
    said.add(key);
    if (options.onDuplicate) options.onDuplicate(key);
    else
      console.warn(
        `focus stop "${key}" is on more than one visible control; none of them is a stop until it is named once`,
      );
  }
  for (const { key, element } of participating) {
    if (colliding.has(key)) continue;
    if (stops.has(key)) continue;
    const inspect = (element as { inspect?: () => void }).inspect;
    const steer = (element as { steer?: FocusStop["steer"] }).steer;
    const release = (element as { release?: FocusStop["release"] }).release;
    stops.set(key, {
      element,
      focusDom: () => focusStopElement(element),
      rect: () => toGame(element),
      activate: () => activateStop(element),
      ...(typeof inspect === "function" ? { inspect: () => inspect.call(element) } : {}),
      ...(typeof steer === "function" ? { steer: (direction) => steer.call(element, direction) } : {}),
      ...(typeof release === "function" ? { release: () => release.call(element) } : {}),
      view: () => {
        const scroller = scrollerOf(element);
        return scroller ? toGame(scroller) : toGame(element);
      },
      ensureVisible: () => {
        const scroller = scrollerOf(element);
        // A scroller a region controller follows is revealed (and remembered) through it, in itself alone.
        if (scroller && !revealInRegion(scroller, element))
          element.scrollIntoView({ block: "nearest", inline: "nearest" });
      },
    });
  }
  return stops;
}

/**
 * Tells `onFocus` the key of a `[data-stop]` part that took focus (a screen reader, a click on a native button): the
 * route follows, so Enter, Space and Inspect then act on that part and no other. Returns the function that undoes it.
 *
 * `visibleOnly`: only a focus the browser would draw a ring for (`:focus-visible`: a key, a screen reader) counts, so a
 * tap or a click on a control moves the route no more than it did before the screen was built from elements.
 */
export function bindStopFocus(
  root: HTMLElement,
  onFocus: (key: string) => void,
  options: { readonly visibleOnly?: boolean } = {},
): () => void {
  const handler = (event: FocusEvent): void => {
    const hit = event
      .composedPath()
      .find((node): node is HTMLElement => node instanceof HTMLElement && keyOf(node).length > 0);
    if (!hit) return;
    if (options.visibleOnly && !focusVisible(hit)) return;
    onFocus(keyOf(hit));
  };
  root.addEventListener("focusin", handler);
  return () => root.removeEventListener("focusin", handler);
}
