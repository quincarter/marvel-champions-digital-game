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
 * The Mod Store's scroll regions, as one reactive controller: it follows the host's scroller (listening for its scrolls, set
 * up again when the scroller element is replaced or the host is re-attached, released on disconnect), remembers the offset
 * under the list's key, puts it back when the key, the content or the scroller element changes, and says "rendered" once per
 * update. `reset()` sends the list to its top (a new filter). Every list in the store composes it, so their keying,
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

  constructor(host: ReactiveControllerHost, options: ScrollRegionOptions) {
    this.#options = options;
    host.addController(this);
  }

  hostConnected(): void {
    // A re-attached host has no update coming: pick its scroller up again now.
    if (!this.#seen) return;
    const scroller = this.#options.scroller();
    this.#attach(scroller);
    this.#key = this.#options.key();
    this.#memory = this.#options.memory();
    if (scroller) this.#restore(scroller);
  }

  hostDisconnected(): void {
    this.#attach(null);
  }

  hostUpdated(): void {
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

  /** Sends the list to its top and remembers it there. */
  reset(): void {
    const key = this.#options.key();
    this.#options.memory().reset(key);
    if (this.#element) this.#element.scrollTop = 0;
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
