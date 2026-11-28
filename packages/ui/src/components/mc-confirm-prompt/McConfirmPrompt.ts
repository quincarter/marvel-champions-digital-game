import { html, LitElement, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "../../shared/theme.styles.js";
import type { ControlGlyphs, PopupButton } from "../../shared/popup.types.js";
import { McConfirmPromptStyles } from "./mc-confirm-prompt.styles.js";

/**
 * # Confirm prompt
 * A yes/no pop-up: a dialog with a title, a sentence and a row of buttons (End your turn?, Unlock this by hand?). Each
 * button is a focus stop by its key and says its press as `mc-activate` `{ key }`; a tap on the scrim says
 * `mc-dialog-dismiss`. A key or pad glyph hangs on a button while a keyboard or pad is in use.
 *
 * @element mc-confirm-prompt
 * @prop heading - The title.
 * @prop body - The sentence.
 * @prop buttons - `PopupButton`s.
 * @prop glyphs - `ControlGlyphs` by button key.
 * @prop width - The box's widest, px (560).
 * @fires mc-activate - `{ key }`: a button was pressed (from `mc-popup-button`).
 * @fires mc-dialog-dismiss - A tap on the scrim (from `mc-dialog`).
 */
export class McConfirmPrompt extends LitElement {
  static override styles = [ThemeStyles, McConfirmPromptStyles];

  static override properties: PropertyDeclarations = {
    heading: { type: String },
    body: { type: String },
    buttons: { attribute: false },
    glyphs: { attribute: false },
    width: { type: Number },
  };

  declare heading: string;
  declare body: string;
  declare buttons: readonly PopupButton[];
  declare glyphs: ControlGlyphs;
  declare width: number;

  constructor() {
    super();
    this.heading = "";
    this.body = "";
    this.buttons = [];
    this.glyphs = {};
    this.width = 560;
  }

  override render() {
    return html`<mc-dialog .heading=${this.heading} .width=${this.width}>
      <p class="sentence">${this.body}</p>
      <div slot="footer" class="buttons">
        ${this.buttons.map(
          (button) =>
            html`<mc-popup-button .button=${button} .glyph=${this.glyphs[button.key] ?? null}></mc-popup-button>`,
        )}
      </div>
    </mc-dialog>`;
  }
}
