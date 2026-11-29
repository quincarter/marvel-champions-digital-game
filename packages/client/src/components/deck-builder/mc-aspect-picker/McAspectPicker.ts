import { html, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles, type McTipChip } from "@mc/ui";
import { BuilderElement } from "../shared/BuilderElement.js";
import { McAspectPickerStyles } from "./mc-aspect-picker.styles.js";
import type { AspectPickerModel } from "./mc-aspect-picker.types.js";

/**
 * # Aspect picker
 * One chip per choosable aspect in the aspect's own card-frame colors (a tint is a fill, so what is chosen is also said by
 * the tick on the chip, never by colour alone), each with an "i" segment that opens the aspect's tip. A mouse resting on
 * the "i" says so (`aspect-hover`) and the scene opens the tip after a pause; a tap opens it at once.
 *
 * Focus stops: `aspect:<aspect>`.
 *
 * @element mc-aspect-picker
 * @prop model - The picker (`AspectPickerModel`).
 * @fires mc-deck-builder - `aspect`, `aspect-info`, `aspect-hover`.
 */
export class McAspectPicker extends BuilderElement {
  static override styles = [ThemeStyles, McAspectPickerStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: AspectPickerModel | null;

  constructor() {
    super();
    this.model = null;
  }

  /** The "i" segment of `aspect`'s chip, once drawn: where its tip points. Null when it has none. */
  async infoElementOf(aspect: string): Promise<HTMLElement | null> {
    await this.updateComplete;
    const chip = this.renderRoot.querySelector<McTipChip>(`mc-tip-chip[data-aspect="${CSS.escape(aspect)}"]`);
    if (!chip) return null;
    await chip.updateComplete;
    return chip.infoElement;
  }

  override render() {
    const model = this.model;
    if (!model) return nothing;
    return html`<div class="label">${model.label}</div>
      <div class="chips">
        ${repeat(
          model.chips,
          (chip) => chip.aspect,
          (chip) =>
            html`<mc-tip-chip
              data-aspect=${chip.aspect}
              .value=${chip.aspect}
              .label=${chip.label}
              .tint=${{ fill: chip.fill, ink: chip.ink }}
              .stop=${`aspect:${chip.aspect}`}
              .infoLabel=${chip.infoLabel ?? ""}
              .size=${11}
              ?selected=${chip.selected}
              ?disabled=${chip.disabled !== null}
              .reason=${chip.disabled && chip.disabled !== "" ? chip.disabled : ""}
              ?info-open=${chip.infoOpen}
              @mc-activate=${(event: Event) => {
                event.stopPropagation();
                this.emit({ type: "aspect", aspect: chip.aspect });
              }}
              @mc-info-hover=${(event: CustomEvent<{ key: string; over: boolean }>) => {
                // A mouse over an "i" (the chip says so itself; a finger never hovers): the scene opens its tip after a pause.
                event.stopPropagation();
                this.emit({ type: "aspect-hover", aspect: chip.aspect, over: event.detail.over });
              }}
              @mc-info=${(event: Event) => {
                event.stopPropagation();
                this.emit({ type: "aspect-info", aspect: chip.aspect });
              }}
            ></mc-tip-chip>`,
        )}
      </div>`;
  }
}
