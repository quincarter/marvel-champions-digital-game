import type { ReactiveController, ReactiveControllerHost } from "lit";

/**
 * # Reconnect update
 * A reactive controller for an element whose `updated()` reconciles something it removes on disconnect (an imperative
 * child, an observer): reattaching the same instance with unchanged properties schedules no update of its own, so this
 * asks for one, and `updated()` restores what the disconnect dropped. The same lifecycle `NearViewController` follows.
 */
export class ReconnectUpdate implements ReactiveController {
  readonly #host: ReactiveControllerHost & { readonly hasUpdated: boolean };

  constructor(host: ReactiveControllerHost & { readonly hasUpdated: boolean }) {
    this.#host = host;
    host.addController(this);
  }

  hostConnected(): void {
    if (this.#host.hasUpdated) this.#host.requestUpdate();
  }
}
