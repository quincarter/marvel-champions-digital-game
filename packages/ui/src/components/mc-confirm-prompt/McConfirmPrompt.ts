import { html, LitElement, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles } from "../../shared/theme.styles.js";
import type { ControlGlyphs, PopupButton } from "../../shared/popup.types.js";
import { McConfirmPromptStyles } from "./mc-confirm-prompt.styles.js";

/**
 * # Confirm prompt
 * A yes/no pop-up: a dialog with a title, a sentence and a row of buttons (End your turn?, Unlock this by hand?, and,
 * in the ink tone, Pause's Concede). Each button is a focus stop by its key and says its press as `mc-activate`
 * `{ key }`; a tap on the scrim says `mc-dialog-dismiss` (unless it is locked). A key or pad glyph hangs on a button
 * while a keyboard or pad is in use.
 *
 * @element mc-confirm-prompt
 * @prop heading - The title.
 * @prop body - The sentence.
 * @prop buttons - `PopupButton`s.
 * @prop glyphs - `ControlGlyphs` by button key.
 * @prop width - The box's widest, px (560; Pause's ink confirm sets 420).
 * @prop tone - paper (default) | ink: the destructive confirm over Pause. An ink box with a bold sentence and Bangers
 *   buttons, drawn above the sheet it covers.
 * @prop plain - With the ink tone: the one-time questions and notices over a screen (sync setup, win rates, renderer notice):
 *   a regular sentence and the plain buttons, not Pause's bold sentence and Bangers buttons.
 * @prop locked - A tap on the scrim answers nothing (a confirm that must be answered).
 * @prop alert - The box is an alertdialog.
 * @prop label - The box's assistive name when it has no heading (the sentence).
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
    tone: { type: String, reflect: true },
    locked: { type: Boolean },
    plain: { type: Boolean, reflect: true },
    alert: { type: Boolean },
    label: { type: String },
  };

  declare heading: string;
  declare body: string;
  declare buttons: readonly PopupButton[];
  declare glyphs: ControlGlyphs;
  declare width: number;
  declare tone: "paper" | "ink";
  declare locked: boolean;
  declare plain: boolean;
  declare alert: boolean;
  declare label: string;

  constructor() {
    super();
    this.heading = "";
    this.body = "";
    this.buttons = [];
    this.glyphs = {};
    this.width = 560;
    this.tone = "paper";
    this.locked = false;
    this.plain = false;
    this.alert = false;
    this.label = "";
  }

  override render() {
    const ink = this.tone === "ink";
    return html`<mc-dialog
      .heading=${this.heading}
      .width=${this.width}
      .tone=${this.tone}
      .locked=${this.locked}
      .alert=${this.alert}
      .label=${this.label}
    >
      <p class="sentence">${this.body}</p>
      <mc-button-row slot="footer" class="buttons">
        ${repeat(
          this.buttons,
          (button) => button.key,
          (button) =>
            html`<mc-popup-button
              .button=${button}
              .glyph=${this.glyphs[button.key] ?? null}
              ?display=${ink && !this.plain}
            ></mc-popup-button>`,
        )}
      </mc-button-row>
    </mc-dialog>`;
  }
}
