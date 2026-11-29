import { html, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { McPress, ThemeStyles } from "@mc/ui";
import type { SagaEvent, SagaVolumeModel } from "../saga.types.js";
import { McSagaRowStyles } from "./mc-saga-row.styles.js";

/**
 * # Saga row
 * A volume in the list view (the phone's start): the number block, the name (two lines at most), the box code and the status
 * chip on one line, an amber ADJUSTED flag before the chip for a volume won only by adjusted runs. A tap raises its `volume`
 * action; the featured volume is ringed in red and a sealed one fades (the chip's word says it too).
 *
 * @element mc-saga-row
 * @prop model - `SagaVolumeModel`.
 * @fires mc-pressed - `PressDetail` whose `action` is `{ type: "volume", number }`.
 */
export class McSagaRow extends McPress {
  static override styles = [ThemeStyles, McSagaRowStyles];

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
    this.setAttribute("aria-label", m?.label ?? "");
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    this.toggleAttribute("selected", m.selected);
    this.toggleAttribute("sealed", m.sealed);
    return html`<span class="block">${m.rowTag.map((line) => html`<span>${line}</span>`)}</span>
      <span class="body">
        <span class="name">${m.name.toLocaleUpperCase()}</span>
        <span class="foot">
          <span class="code">${m.code.toLocaleUpperCase()}</span>
          <span class="chips"
            >${m.adjusted ? html`<mc-stamp tone="caution" label=${m.adjusted}></mc-stamp>` : nothing}<mc-stamp
              tone=${m.chipTone === "outline" ? "parchment" : m.chipTone}
              label=${m.chip}
            ></mc-stamp
          ></span>
        </span>
      </span>`;
  }
}
