import { ThemeStyles, type McDialog } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { keyed } from "lit/directives/keyed.js";
import { McOptionNoticeStyles } from "./mc-option-notice.styles.js";
import type { OptionNoticeModel } from "./mc-option-notice.types.js";

/**
 * # Option notice
 * The "only one option" notice (#412): a dialog with the title, a line under it and every option on the card, the one
 * taken drawn solid and marked, each other one faded with why it was not offered (every one, when no option was left,
 * #1655). The words scroll natively and the buttons are a fixed footer, so a long reason or a short landscape phone
 * never pushes OK off the screen. Focus stops: `ok`, and `never` ("Don't show again", or the notice's own action).
 *
 * @element mc-option-notice
 * @prop model - `OptionNoticeModel`.
 * @fires mc-activate - `{ key }`: `ok` or `never` (from `mc-popup-button`).
 * @fires mc-dialog-dismiss - A tap on the scrim.
 */
export class McOptionNotice extends LitElement {
  static override styles = [ThemeStyles, McOptionNoticeStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: OptionNoticeModel | null;

  constructor() {
    super();
    this.model = null;
  }

  /** The words' scroller, for the pad's right stick. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<McDialog>("mc-dialog")?.scroller ?? null;
  }

  override render() {
    const model = this.model;
    if (!model) return nothing;
    // Keyed by the notice: the next one is a fresh box, so a press begun on this one cannot finish on that one.
    return keyed(
      model.id,
      html`<mc-dialog .heading=${model.heading} .width=${560}>
        <p class="lead">${model.lead}</p>
        ${model.rows.map((row) => html`<div class="row" data-kind=${row.kind}>${row.text}</div>`)}
        <mc-button-row slot="footer" class="buttons" ?stacked=${model.stacked}>
          ${repeat(
            model.buttons,
            (button) => button.key,
            (button) =>
              html`<div class="button">
                <mc-popup-button .button=${button} .glyph=${model.glyphs[button.key] ?? null}></mc-popup-button>
              </div>`,
          )}
        </mc-button-row>
      </mc-dialog>`,
    );
  }
}
