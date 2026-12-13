import { ThemeStyles } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { dialogButton, dialogKeys, ownedDialogDismiss, ownedDialogKey } from "../../../dom/dialog-actions.js";
import { McLanSupportDialogStyles } from "./mc-lan-support-dialog.styles.js";
import { lanSupportEvent, type LanSupportDialogModel } from "./mc-lan-support-dialog.types.js";

/**
 * # LAN games: what works where (dialog)
 * A line about what LAN games need, a real table of the platforms (Host, Finds games, Joins by link; every cell is a word,
 * never colour alone), two notes and the buttons the model gives (Full guide, Close). A press raises `mc-lan-support`
 * `{ type: "press", key }`, the scrim `{ type: "dismiss" }`. The body scrolls natively on a short screen while the buttons
 * stay put.
 *
 * Focus stops: each button's key.
 *
 * @element mc-lan-support-dialog
 * @prop model - `LanSupportDialogModel`.
 * @fires mc-lan-support - `LanSupportEventDetail`.
 */
export class McLanSupportDialog extends LitElement {
  static override styles = [ThemeStyles, McLanSupportDialogStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: LanSupportDialogModel | null;

  constructor() {
    super();
    this.model = null;
  }

  /** The dialog's scrolling body, for the pad's stick and paging. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector("mc-dialog")?.scroller ?? null;
  }

  #dismiss = (event: Event): void => {
    if (ownedDialogDismiss(event)) this.dispatchEvent(lanSupportEvent({ type: "dismiss" }));
  };

  #press = (event: Event): void => {
    const m = this.model;
    const key = m ? ownedDialogKey(event, dialogKeys(m.buttons)) : null;
    if (key) this.dispatchEvent(lanSupportEvent({ type: "press", key }));
  };

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<mc-dialog
      .heading=${m.title}
      .width=${520}
      @mc-dialog-dismiss=${this.#dismiss}
      @mc-activate=${this.#press}
    >
      <div class="body">
        <p class="intro">${m.intro}</p>
        <table>
          <caption>
            ${m.caption}
          </caption>
          <thead>
            <tr>
              ${m.columns.map((text) => html`<th scope="col">${text}</th>`)}
            </tr>
          </thead>
          <tbody>
            ${m.rows.map(
              (row) =>
                html`<tr>
                  <th scope="row">${row.label}</th>
                  ${row.cells.map((cell) => html`<td data-value=${cell.value}>${cell.text}</td>`)}
                </tr>`,
            )}
          </tbody>
        </table>
        ${m.notes.map((note) => html`<p class="note">${note}</p>`)}
      </div>
      <div slot="footer" class="buttons">${m.buttons.map((button) => dialogButton(button, m.glyphs))}</div>
    </mc-dialog>`;
  }
}
