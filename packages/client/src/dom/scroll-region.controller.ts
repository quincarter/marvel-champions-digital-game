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
    if (this.#element?.isConnected) this.#memory?.keep(this.#key, this.#element.scrollTop);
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
    this.#memory?.keep(this.#key, this.#element.scrollTop);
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

  /**
   * Sends the list to its top and remembers it there. The attached scroller is moved only while it still belongs to the key
   * and memory asked for: when either has changed since the last update it is still the previous list's, and moving it would
   * raise a scroll that overwrites that list's saved place with zero. The next update restores the reset place instead.
   */
  reset(): void {
    const key = this.#options.key();
    const memory = this.#options.memory();
    memory.reset(key);
    if (this.#element && key === this.#key && memory === this.#memory) this.#element.scrollTop = 0;
  }

  #restore(scroller: HTMLElement): void {
    const top = this.#memory?.get(this.#key) ?? 0;
    if (scroller.scrollTop !== top) scroller.scrollTop = top;
  }

  readonly #scrolled = (): void => {
    // The key and memory captured when this scroller was last restored: a scroll queued from the previous list, after the key
    // changed but before the next update, still lands on that list's own offset.
    if (this.#element) this.#memory?.keep(this.#key, this.#element.scrollTop);
  };

  #attach(scroller: HTMLElement | null): void {
    if (scroller === this.#element) return;
    this.#element?.removeEventListener("scroll", this.#scrolled);
    this.#element = scroller;
    scroller?.addEventListener("scroll", this.#scrolled, { passive: true });
  }
}
