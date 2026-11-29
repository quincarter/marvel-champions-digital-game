import { onTap } from "@mc/ui";
import type { ReactiveController, ReactiveControllerHost } from "lit";

/**
 * A tap (never the lift that ends a swipe) on an element the host draws only sometimes or replaces, as a reactive controller:
 * exactly one `onTap` listener sits on the element `target()` names now, whichever render drew it. It is bound after any
 * update that changed the element (a grid that first rendered empty and got data later, one drawn again), taken off when the
 * host leaves the page and put back, on the element then drawn, when it returns.
 */
export class TapTarget implements ReactiveController {
  readonly #host: ReactiveControllerHost & { readonly isConnected: boolean; readonly hasUpdated?: boolean };
  readonly #target: () => HTMLElement | null;
  readonly #handler: (event: PointerEvent) => void;
  #bound: HTMLElement | null = null;
  #off: (() => void) | null = null;

  constructor(
    host: ReactiveControllerHost & { readonly isConnected: boolean; readonly hasUpdated?: boolean },
    target: () => HTMLElement | null,
    handler: (event: PointerEvent) => void,
  ) {
    this.#host = host;
    this.#target = target;
    this.#handler = handler;
    host.addController(this);
  }

  hostConnected(): void {
    // A host that returns has no update coming: bind its drawn element now (a first connect has nothing drawn yet).
    if (this.#host.hasUpdated) this.#sync();
  }

  hostUpdated(): void {
    this.#sync();
  }

  hostDisconnected(): void {
    this.#off?.();
    this.#off = null;
    this.#bound = null;
  }

  #sync(): void {
    const element = this.#host.isConnected ? this.#target() : null;
    if (element === this.#bound) return;
    this.#off?.();
    this.#off = null;
    this.#bound = element;
    if (element) this.#off = onTap(element, this.#handler);
  }
}
