import { html, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { McPress, ThemeStyles } from "@mc/ui";
import type { SagaEvent, SagaVolumeModel } from "../saga.types.js";
import { McSagaTileStyles } from "./mc-saga-tile.styles.js";

/**
 * # Saga tile
 * A volume on the shelf's grid. The tile is a size container, so its type follows its own width and height: the title is the
 * smaller of 24% of either, the name 10% of the width. Its status chip says the state in words (a sealed volume's is an
 * outline, never colour alone); a volume won only by adjusted runs also wears an amber ADJUSTED flag, which a narrow tile gives
 * up for a bare tick. A tap, or the focus route's Enter on its stop, raises its `volume` action.
 *
 * @element mc-saga-tile
 * @prop model - `SagaVolumeModel`.
 * @fires mc-pressed - `PressDetail` whose `action` is `{ type: "volume", number }`.
 */
export class McSagaTile extends McPress {
  static override styles = [ThemeStyles, McSagaTileStyles];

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
    return html`${m.picture ? html`<mc-picture-tile class="art" .picture=${{ ...m.picture, cover: { x: 0.5, y: 0.15 } }} .frame=${0}></mc-picture-tile><span class="dim"></span>` : nothing}
      <span class="code">${m.code.toLocaleUpperCase()}</span>
      <span class="title">${m.tag}</span>
      <span class="name">${m.name.toLocaleUpperCase()}</span>
      <span class="chips" ?data-adjusted=${m.adjusted !== null}
        ><mc-stamp class="chip" tone=${m.chipTone} label=${m.chip}></mc-stamp
        >${m.adjusted ? html`<mc-stamp class="chip short" tone=${m.chipTone} label="✓"></mc-stamp><mc-stamp class="flag" tone="caution" label=${m.adjusted}></mc-stamp>` : nothing}</span
      >`;
  }
}
