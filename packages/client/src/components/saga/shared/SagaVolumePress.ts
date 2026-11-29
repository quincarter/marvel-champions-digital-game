import type { PropertyDeclarations, PropertyValues } from "lit";
import { McPress, type PressSemantics } from "@mc/ui";
import type { SagaEvent, SagaVolumeModel } from "../saga.types.js";

/**
 * The one contract of a volume on the shelf, whichever way it is laid out (a tile or a row): the model gives its focus stop, its
 * `volume` action and its accessible name; the featured volume is exposed as pressed (`aria-pressed`, not only a red ring), and a
 * sealed one is marked for the stylesheets. With no model it is inert and says nothing (a reused element keeps no old state). A
 * subclass draws it (`render`) and styles its own layout.
 *
 * @prop model - `SagaVolumeModel`.
 * @fires mc-pressed - `PressDetail` whose `action` is `{ type: "volume", number }`.
 */
export abstract class SagaVolumePress extends McPress {
  static override properties: PropertyDeclarations = {
    ...McPress.properties,
    model: { attribute: false },
  };

  declare model: SagaVolumeModel | null;

  constructor() {
    super();
    this.model = null;
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (!changed.has("model")) return;
    const m = this.model;
    this.stop = m?.stop ?? "";
    this.action = m ? ({ type: "volume", number: m.number } satisfies SagaEvent) : null;
    if (m) this.setAttribute("aria-label", m.label);
    else this.removeAttribute("aria-label");
    this.toggleAttribute("selected", m?.selected ?? false);
    this.toggleAttribute("sealed", m?.sealed ?? false);
  }

  protected override semantics(): PressSemantics {
    return { role: "button", ...(this.model ? { pressed: this.model.selected } : {}) };
  }
}
