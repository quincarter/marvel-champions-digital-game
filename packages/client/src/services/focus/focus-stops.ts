/**
 * How a page takes part in focus: a `ReactiveController` that registers the page's stops with the app's `FocusService`.
 *
 *   class MyPage extends LitElement {
 *     readonly stops = new FocusStopsController(this, () => ({ stops: [...], handlers: { onCancel: () => ... } }));
 *   }
 *
 * The page's `stops` function is read on every update (after the render, so each stop's element exists), and the page's
 * stops replace its earlier ones. The service is found by an event the shell answers (`mc-focus-service`), so a page names no
 * global and a test hands it any service. On disconnect the page's stops go.
 */
import type { ReactiveController, ReactiveControllerHost } from "lit";
import type { FocusHandlers, FocusService, FocusStop } from "./focus-service.js";

export const FOCUS_SERVICE_EVENT = "mc-focus-service";

/** The request a page's controller raises; whoever owns the service sets `service`. */
export class FocusServiceRequest extends Event {
  service: FocusService | null = null;
  constructor() {
    super(FOCUS_SERVICE_EVENT, { bubbles: true, composed: true });
  }
}

export interface StopsOf {
  readonly stops: readonly FocusStop[];
  readonly handlers?: FocusHandlers;
}

export class FocusStopsController implements ReactiveController {
  readonly #host: ReactiveControllerHost & HTMLElement;
  readonly #read: () => StopsOf | null;
  #service: FocusService | null = null;

  /** `read` gives null while the page has nothing to show (no stops, no handlers: it is not registered). */
  constructor(host: ReactiveControllerHost & HTMLElement, read: () => StopsOf | null) {
    this.#host = host;
    this.#read = read;
    host.addController(this);
  }

  /** The stop that has focus, or null. */
  get focused(): string | null {
    return this.#service?.focused ?? null;
  }

  /** Draws the ring again (what blocks the page changed). */
  refreshRing(): void {
    this.#service?.refresh();
  }

  /** Moves focus to a stop of this page. */
  focus(id: string | null): boolean {
    return this.#service?.focus(id) ?? false;
  }

  /** Registers stops the page read off its own render (after its children settled), in place of the `read` callback's. */
  set(stops: readonly FocusStop[], handlers?: FocusHandlers): void {
    if (this.#host.isConnected) this.#service?.register(this, stops, handlers, this.#host);
  }

  /** The page has nothing to show now (a zero-size pass): its stops and handlers go until it registers again. */
  clear(): void {
    this.#service?.unregister(this);
  }

  hostConnected(): void {
    const request = new FocusServiceRequest();
    this.#host.dispatchEvent(request);
    this.#service = request.service;
  }

  hostUpdated(): void {
    // Only the connected page publishes stops; a page with nothing drawn publishes none.
    if (!this.#host.isConnected) return;
    const read = this.#read();
    if (read) this.#service?.register(this, read.stops, read.handlers, this.#host);
    else this.#service?.unregister(this);
  }

  hostDisconnected(): void {
    this.#service?.unregister(this);
    this.#service = null;
  }
}
