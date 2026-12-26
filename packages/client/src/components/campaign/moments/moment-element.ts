import { LitElement, type PropertyDeclarations } from "lit";
import { EntranceController } from "../shared/entrance.controller.js";

/** What every moment's model says of its entrance. */
export interface MomentEntrance {
  /** One entrance a session for this key. */
  readonly key: string;
  /** The app's Reduced motion setting. */
  readonly reducedMotion: boolean;
  /** Not yet: the picture shows finished and the entrance waits for a model without this. */
  readonly held?: boolean;
}

/**
 * A campaign moment's element (#1682): `model` in, and one entrance held as `entering` while it plays
 * (`EntranceController`: a press or a key ends it, less motion never starts it). A subclass renders the model and, when
 * its animation is not this long, sets `entranceMs`. Adopt `EntranceStyles` and `MomentStyles` before its own.
 */
export abstract class McMomentElement<Model extends MomentEntrance> extends LitElement {
  static override properties: PropertyDeclarations = {
    model: { attribute: false },
  };

  /** How long the whole entrance runs: the last animation's delay plus its length, or a little more. */
  static entranceMs = 2400;

  declare model: Model | null;

  readonly #entrance: EntranceController;

  constructor() {
    super();
    this.model = null;
    this.#entrance = new EntranceController(this, {
      durationMs: (this.constructor as typeof McMomentElement).entranceMs,
    });
  }

  /** How long this model's entrance runs, for an element whose length depends on what it shows. */
  protected get runsMs(): number {
    return (this.constructor as typeof McMomentElement).entranceMs;
  }

  protected override willUpdate(): void {
    if (!this.model || this.model.held) return;
    this.#entrance.play(this.model.reducedMotion, this.model.key, { name: "", durationMs: this.runsMs });
  }
}
