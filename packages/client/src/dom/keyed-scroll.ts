import type { ReactiveController, ReactiveControllerHost } from "lit";
import { layoutScale } from "./scroll-geometry.js";

/** What a screen asks of its list's scroller after a model change: a keyed reset to the top and a keyed reveal. */
export interface KeyedScrollRequest {
  /** The scroller to move: the one the keys were read against. */
  readonly scroller: HTMLElement;
  /** A key that, when it changes, scrolls the list to its top. */
  readonly resetKey: number;
  /** An item to bring into view once per `key` (after the frame its children draw in), else null. */
  readonly reveal: { readonly key: number; readonly find: () => HTMLElement | null } | null;
}

/**
 * # Keyed scroll
 * The reusable keyed reveal / reset a list that scrolls itself needs, as a reactive controller. A changed `resetKey` sends
 * the scroller to its top; a changed reveal key brings one item into view, a frame later (the item draws one child render
 * behind its list). Each request owns a token: a newer reset or reveal, a request that withdraws the reveal (`null`), a
 * different scroller, a detach or a removed item cancels the one still waiting for its frame, so a reveal queued for an earlier render never scrolls after the list was
 * reset. Only the given scroller moves (`scrollIntoView` would move every ancestor scroller too).
 */
export class KeyedScroll implements ReactiveController {
  #resetKey = -1;
  #revealKey = -1;
  #token = 0;
  #frame: number | null = null;
  /** The scroller the pending reveal (and the keys) were read against. */
  #scroller: HTMLElement | null = null;

  constructor(host: ReactiveControllerHost) {
    host.addController(this);
  }

  hostDisconnected(): void {
    this.cancel();
    this.#scroller = null;
  }

  /** Drops the reveal still waiting for its frame. */
  cancel(): void {
    this.#token++;
    if (this.#frame !== null) cancelAnimationFrame(this.#frame);
    this.#frame = null;
  }

  apply({ scroller, resetKey, reveal }: KeyedScrollRequest): void {
    // A request for another scroller, or one that withdraws the reveal, owns nothing the pending frame was armed for.
    if (scroller !== this.#scroller || !reveal) this.cancel();
    this.#scroller = scroller;
    if (resetKey !== this.#resetKey) {
      this.#resetKey = resetKey;
      this.cancel();
      scroller.scrollTop = 0;
    }
    if (!reveal || reveal.key === this.#revealKey) return;
    this.#revealKey = reveal.key;
    this.cancel();
    const token = this.#token;
    this.#frame = requestAnimationFrame(() => {
      this.#frame = null;
      if (token !== this.#token || !scroller.isConnected) return;
      const item = reveal.find();
      if (item && scroller.contains(item)) revealWithin(scroller, item);
    });
  }
}

/** `scrollIntoView({ block: "nearest" })` for `scroller` alone: the least scroll that shows all of `item`, or its top if taller. */
export function revealWithin(scroller: HTMLElement, item: HTMLElement): void {
  const box = scroller.getBoundingClientRect();
  const at = item.getBoundingClientRect();
  const scale = layoutScale(scroller).y;
  if (at.top < box.top || at.height > box.height) scroller.scrollTop += (at.top - box.top) / scale;
  else if (at.bottom > box.bottom) scroller.scrollTop += (at.bottom - box.bottom) / scale;
}
