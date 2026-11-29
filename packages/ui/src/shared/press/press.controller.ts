import type { ReactiveController, ReactiveControllerHost } from "lit";
import { bindActivation, type Activation, type ActivationOptions } from "./activation.js";
import { newOwnership, syncSemantics, type PressSemantics } from "./press-semantics.js";

export interface PressControllerOptions extends ActivationOptions {
  /** What the host says to assistive technology (role, checked / pressed, disabled), applied after every update. */
  readonly semantics?: () => PressSemantics;
}

/**
 * Lit reactive controller over `bindActivation`: binds the host's activation path when it connects, re-reads its hold
 * after each update, applies its accessibility semantics, and removes everything when it disconnects (binding again when
 * it is re-attached). A component never registers a pointer, click or key listener of its own.
 */
export class PressController implements ReactiveController {
  readonly #host: ReactiveControllerHost & HTMLElement;
  readonly #options: PressControllerOptions;
  #activation: Activation | null = null;
  readonly #written = newOwnership();

  constructor(host: ReactiveControllerHost & HTMLElement, options: PressControllerOptions) {
    this.#host = host;
    this.#options = options;
    host.addController(this);
  }

  hostConnected(): void {
    this.#activation ??= bindActivation(this.#host, this.#options);
    this.#semantics();
  }

  hostUpdated(): void {
    this.#activation?.sync();
    this.#semantics();
  }

  hostDisconnected(): void {
    this.#activation?.dispose();
    this.#activation = null;
  }

  #semantics(): void {
    if (this.#options.semantics) syncSemantics(this.#host, this.#options.semantics(), this.#written);
  }
}
