import { html, LitElement, svg, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { LAYOUT_PICTURE } from "../../../table-layouts/table-layout.js";
import type { LayoutChoice } from "../../../view/table-view-model.js";
import type { LayoutPickAction } from "./mc-layout-picker.types.js";
import { McLayoutPickerStyles } from "./mc-layout-picker.styles.js";

const pickOf = (id: string): LayoutPickAction => ({ type: "layout", id });

/**
 * # Layout picker
 * The table layouts as tiles (`mc-press-card`): the table in miniature, the name, and the sentence that describes it
 * (from the layout's own folder). Tiles stand side by side, or one a row where the picker is narrow. The one in use is
 * ink with a red ring and reads as pressed. Each tile is its
 * own focus stop and raises its own `mc-pressed` with `actionOf(id)`, for the owning screen to turn into its event.
 *
 * @element mc-layout-picker
 * @prop choices - `LayoutChoice[]`.
 * @prop actionOf - What a press on a layout's tile raises. Default: `{ type: "layout", id }`.
 * @attr stop-prefix - A tile's stop is this and the layout's id (`layout:`).
 * @attr label - The group's name, already translated.
 * @fires mc-pressed - `PressDetail`, from the tile pressed.
 */
export class McLayoutPicker extends LitElement {
  static override styles = McLayoutPickerStyles;

  static override properties: PropertyDeclarations = {
    choices: { attribute: false },
    actionOf: { attribute: false },
    stopPrefix: { type: String, attribute: "stop-prefix" },
    label: { type: String },
  };

  declare choices: readonly LayoutChoice[];
  declare actionOf: (id: string) => unknown;
  declare stopPrefix: string;
  declare label: string;

  constructor() {
    super();
    this.choices = [];
    this.actionOf = pickOf;
    this.stopPrefix = "layout:";
    this.label = "";
  }

  override render() {
    return html`<div class="tiles" role="group" aria-label=${this.label} data-count=${this.choices.length}>
      ${repeat(
        this.choices,
        (choice) => choice.id,
        (choice) =>
          html`<mc-press-card
            .stop=${`${this.stopPrefix}${choice.id}`}
            ?selected=${choice.selected}
            .action=${this.actionOf(choice.id)}
          >
            <span class="tile">
              <svg viewBox="0 0 ${LAYOUT_PICTURE.width} ${LAYOUT_PICTURE.height}" aria-hidden="true">
                ${choice.picture.map((shape) => svg`<path class=${shape.fill} d=${shape.d}></path>`)}
              </svg>
              <span class="words">
                <span class="name">${choice.name}</span>
                <span class="about">${choice.about}</span>
              </span>
            </span>
          </mc-press-card>`,
      )}
    </div>`;
  }
}
