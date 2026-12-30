import { ThemeStyles, type McDialog, type PopupButton } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { McReplayMenuStyles } from "./mc-replay-menu.styles.js";
import type { ReplayMenuModel } from "./mc-replay-menu.types.js";

/**
 * # Replay menu
 * What a replay's bar has no room for on an upright phone (#659): a dialog with a grid of buttons, in groups, over Close.
 * The buttons scroll when they outgrow the screen. Each is a focus stop by its key.
 *
 * @element mc-replay-menu
 * @prop model - `ReplayMenuModel`.
 * @fires mc-activate - `{ key }`: a button was pressed (from `mc-popup-button`).
 * @fires mc-dialog-dismiss - A tap on the scrim (from `mc-dialog`).
 */
export class McReplayMenu extends LitElement {
  static override styles = [ThemeStyles, McReplayMenuStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: ReplayMenuModel | null;

  constructor() {
    super();
    this.model = null;
  }

  /** The buttons' scroller, for the pad's right stick. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<McDialog>("mc-dialog")?.scroller ?? null;
  }

  readonly #button = (button: PopupButton) =>
    html`<mc-popup-button wrap .button=${button} .glyph=${this.model?.glyphs[button.key] ?? null}></mc-popup-button>`;

  override render() {
    const model = this.model;
    if (!model) return nothing;
    return html`<mc-dialog .heading=${model.heading} .width=${420}>
      ${model.groups
        .filter((group) => group.length > 0)
        .map((group) => html`<div class="group">${repeat(group, (button) => button.key, this.#button)}</div>`)}
      <mc-popup-button
        slot="footer"
        .button=${model.close}
        .glyph=${model.glyphs[model.close.key] ?? null}
      ></mc-popup-button>
    </mc-dialog>`;
  }
}
