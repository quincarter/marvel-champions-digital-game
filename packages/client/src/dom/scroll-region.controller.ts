import { revealDeltas } from "./scroll-geometry.js";
import type { ReactiveController, ReactiveControllerHost } from "lit";
import type { ScrollMemory } from "./scroll-memory.js";

export interface ScrollRegionOptions {
  /** The host's native scroller now, or null while it is not drawn (an empty list). */
  readonly scroller: () => HTMLElement | null;
  /** What list this is ("grid:heroes", a pack's gallery id); empty means it is not remembered. */
  readonly key: () => string;
  /** The memory the list reads and writes (the store's own, handed down). */
  readonly memory: () => ScrollMemory;
  /** The list's content identity: when it changes the remembered place is put back (swapped, shrunk or newly arrived). */
  readonly version?: () => unknown;
  /** Called once after every update, after the place is back: the one "rendered" notification the pad's stops wait for. */
  readonly rendered?: () => void;
  /**
   * Resolves once what gives the list its height has drawn, for a list whose parts draw after the host does: the list is
   * still short when the host has updated, and the browser cuts a place put back then. The place is put back again once this
   * resolves, and nothing is remembered over it until then. Without it the list is taken to be as tall as it will be.
   */
  readonly ready?: () => Promise<unknown>;
}

/** The controller each attached scroller belongs to, so code that moves a scroller can say so through it (`scrollRegionBy`). */
const REGIONS = new WeakMap<HTMLElement, ScrollRegionController>();

/**
 * Moves `scroller` by `top` pixels from code (a pad stick, paging, a reveal). A scroller a `ScrollRegionController` follows
 * is moved through it, so the new offset is in its memory the same instant (not when a `scroll` event is eventually
 * delivered, which a removal right after never sees); any other scroller is just scrolled.
 */
export function scrollRegionBy(scroller: HTMLElement, delta: { readonly left?: number; readonly top?: number }): void {
  const region = REGIONS.get(scroller);
  if (region) region.scrollBy(delta.top ?? 0);
  if (!region && delta.top) scroller.scrollTop += delta.top;
  if (delta.left) scroller.scrollLeft += delta.left;
}

/**
 * Reveals `item` in `scroller` (the least vertical scroll, scale-aware: that shows all of it, or its top if taller), moving that scroller
 * alone (a native `scrollIntoView` also moves every ancestor) and recording the offset in its region's memory at once. This is
 * the focus route's reveal for a scroller a `ScrollRegionController` follows. Returns false, having done nothing, for any other
 * scroller: the caller keeps its own way for those.
 *
 * A native scroll that nobody routes through here (a browser's own focus scroll, a user drag whose `scroll` event has not
 * yet been delivered) is the one case this cannot see: it is recorded by the `scroll` event, and by the capture before the
 * region's next update, but a removal in the same task as such a scroll can still lose it.
 */
export function revealInRegion(scroller: HTMLElement, item: HTMLElement): boolean {
  const region = REGIONS.get(scroller);
  if (!region) return false;
  region.placeNow();
  // Scale-aware (`scroll-geometry.ts`): vertical moves are recorded in the region at once, a sideways one just scrolls.
  const { left, top } = revealDeltas(scroller, item);
  if (top !== 0) region.scrollBy(top);
  if (left !== 0) scroller.scrollLeft += left;
  return true;
}

/**
 * A natively scrolling list's remembered place, as one reactive controller (feature-neutral: the Mod Store's lists and the
 * Stats tabs compose it, each with its own `ScrollMemory` and key policy; `KeyedScroll` is its sibling for a keyed reset or
 * reveal after a model change, a different job): it follows the host's scroller (listening for its scrolls, set
 * up again when the scroller element is replaced or the host is re-attached, released on disconnect), remembers the offset
 * under the list's key, puts it back when the key, the content or the scroller element changes, and says "rendered" once per
 * update. `reset()` sends the list to its top (a new filter). Every list that keeps its place composes it, so their keying,
 * invalidation and notification cannot differ.
 */
export class ScrollRegionController implements ReactiveController {
  readonly #options: ScrollRegionOptions;
  #element: HTMLElement | null = null;
  #key = "";
  /** The memory the attached scroller was restored against (a scroll writes here, never to whatever the options say now). */
  #memory: ScrollMemory | null = null;
  #version: unknown = undefined;
  #seen = false;
  /** The place waiting for the list to draw (`ready`): while it is set the scroller's own offset is not the list's place. */
  #held: { readonly top: number } | null = null;
  /** Whether the host is attached now: an update that finishes after a detach reconciles and notifies nothing. */
  #connected = false;
  /** An update finished while detached and was skipped: the reconnect owes it (the restore and the notification). */
  #pending = false;

  readonly #host: ReactiveControllerHost & { readonly isUpdatePending?: boolean };

  constructor(host: ReactiveControllerHost & { readonly isUpdatePending?: boolean }, options: ScrollRegionOptions) {
    this.#options = options;
    this.#host = host;
    host.addController(this);
  }

  hostConnected(): void {
    this.#connected = true;
    // The host's DOM is behind its model (a key or content change is waiting to render): the scroller on the page is the
    // previous list's, so nothing is attached, restored or remembered from it now. The coming update draws the current key's
    // DOM and `hostUpdated` does all of it, against that.
    if (this.#host.isUpdatePending === true) {
      this.#pending = false;
      return;
    }
    if (this.#pending) {
      // An update was skipped while detached: it is done now, as the update it was.
      this.#pending = false;
      this.hostUpdated();
      return;
    }
    // A re-attached host has no update coming: pick its scroller up again now.
    if (!this.#seen) return;
    const scroller = this.#options.scroller();
    this.#attach(scroller);
    this.#key = this.#options.key();
    this.#memory = this.#options.memory();
    if (scroller) this.#restore(scroller);
  }

  hostDisconnected(): void {
    // Best effort at the last moment: where the scroller still reports a live offset (it is still connected, as in a test DOM
    // or when only a parent was moved) it is kept under the key and memory it was restored against, in case a programmatic
    // scroll has not yet raised its `scroll` event. A browser that has already detached it reads 0 and is skipped (`isConnected`),
    // never written; the scroll events and `hostUpdate` are the guarantee there.
    if (this.#element?.isConnected) this.#keep();
    this.#connected = false;
    this.#attach(null);
  }

  /**
   * Before the host reconciles (its key, memory or content may have changed since the last update, the DOM has not): the
   * attached scroller's actual offset is kept under the key and memory it was restored against. A move made in code and
   * followed at once by a key change, before any `scroll` event is delivered, is therefore not lost.
   */
  hostUpdate(): void {
    if (!this.#connected || !this.#element?.isConnected) return;
    this.#keep();
  }

  hostUpdated(): void {
    if (!this.#connected) {
      // A queued update finished after the host left: its scroller is detached, so it is not attached, restored or announced.
      this.#pending = true;
      return;
    }
    const options = this.#options;
    const scroller = options.scroller();
    const key = options.key();
    const version = options.version?.();
    const memory = options.memory();
    const moved =
      !this.#seen ||
      scroller !== this.#element ||
      key !== this.#key ||
      memory !== this.#memory ||
      version !== this.#version;
    this.#attach(scroller);
    this.#key = key;
    this.#memory = memory;
    this.#version = version;
    this.#seen = true;
    if (moved && scroller) this.#restore(scroller);
    options.rendered?.();
  }

  /** Moves the attached scroller to `top` and records the offset it really took under its captured key, synchronously. */
  scrollTo(top: number): void {
    const element = this.#element;
    if (!element) return;
    this.#held = null;
    element.scrollTop = top;
    this.#keep();
  }

  /** Moves the attached scroller by `pixels` from the list's place, one still waiting for `ready` included (see `scrollTo`). */
  scrollBy(pixels: number): void {
    this.placeNow();
    if (this.#element) this.scrollTo(this.#element.scrollTop + pixels);
  }

  /** Puts a place that waits for `ready` back now (as far as the list has drawn) and stops waiting. */
  placeNow(): void {
    const held = this.#held;
    this.#held = null;
    if (held && this.#element && this.#element.scrollTop !== held.top) this.#element.scrollTop = held.top;
  }

  /**
   * Sends the list to its top and remembers it there. The attached scroller is moved only while it still belongs to the key
   * and memory asked for: when either has changed since the last update it is still the previous list's, and moving it would
   * raise a scroll that overwrites that list's saved place with zero. The next update restores the reset place instead.
   */
  reset(): void {
    const key = this.#options.key();
    const memory = this.#options.memory();
    memory.reset(key);
    if (this.#element && key === this.#key && memory === this.#memory) {
      this.#held = null;
      this.#element.scrollTop = 0;
    }
  }

  /** Remembers where the attached scroller stands, unless the list's place still waits to be put back. */
  #keep(): void {
    if (this.#element && !this.#held) this.#memory?.keep(this.#key, this.#element.scrollTop);
  }

  #restore(scroller: HTMLElement): void {
    const top = this.#memory?.get(this.#key) ?? 0;
    const ready = this.#options.ready;
    const held = ready && top > 0 ? { top } : null;
    this.#held = held;
    if (scroller.scrollTop !== top) scroller.scrollTop = top;
    if (!ready || !held) return;
    // Another restore, a move or a detach since has its own say: only the place this one holds is put back.
    void ready().finally(() => {
      if (this.#held === held) this.placeNow();
    });
  }

  readonly #scrolled = (): void => {
    // The key and memory captured when this scroller was last restored: a scroll queued from the previous list, after the key
    // changed but before the next update, still lands on that list's own offset.
    this.#keep();
  };

  #attach(scroller: HTMLElement | null): void {
    if (scroller === this.#element) return;
    this.#element?.removeEventListener("scroll", this.#scrolled);
    if (this.#element && REGIONS.get(this.#element) === this) REGIONS.delete(this.#element);
    this.#element = scroller;
    this.#held = null;
    if (scroller) REGIONS.set(scroller, this);
    scroller?.addEventListener("scroll", this.#scrolled, { passive: true });
  }
}
