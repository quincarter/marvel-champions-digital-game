import { html, LitElement, type PropertyDeclarations } from "lit";
import { BaseStyles } from "../../shared/styles/index.js";
import { McButtonRowStyles } from "./mc-button-row.styles.js";

/**
 * # Button row
 * Buttons across one row in equal widths (a plus and a minus, a pair of choices, a confirm prompt Yes and No), or, with
 * `stacked`, one under another. It is only the layout: the children keep their own presses and stops, and the row
 * raises nothing.
 *
 * @element mc-button-row
 * @attr stacked - One column instead of one row.
 * @slot - The buttons.
 * @cssprop --button-row-gap - The space between buttons (8px).
 * @cssprop --button-row-height - The row height; unset, each button is as tall as it is.
 */
export class McButtonRow extends LitElement {
  static override styles = [BaseStyles, McButtonRowStyles];

  static override properties: PropertyDeclarations = { stacked: { type: Boolean, reflect: true } };

  declare stacked: boolean;

  constructor() {
    super();
    this.stacked = false;
  }

  override render() {
    return html`<slot></slot>`;
  }
}
