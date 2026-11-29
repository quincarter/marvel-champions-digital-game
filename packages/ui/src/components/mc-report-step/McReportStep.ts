import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles } from "../../shared/theme.styles.js";
import "../mc-popup-button/mc-popup-button.js";
import { McReportStepStyles } from "./mc-report-step.styles.js";
import type { ReportStep } from "./mc-report-step.types.js";

/**
 * # Report step
 * One numbered step of "Report an issue": a heading, what to do in a sentence or two, and rows of buttons.
 *
 * @element mc-report-step
 * @attr phone - A phone's smaller type (reflected).
 * @fires mc-activate - `detail.key`: one of the step's buttons was pressed.
 */
export class McReportStep extends LitElement {
  static override styles = [ThemeStyles, McReportStepStyles];

  static override properties: PropertyDeclarations = {
    step: { attribute: false },
    phone: { type: Boolean, reflect: true },
  };

  declare step: ReportStep | null;
  declare phone: boolean;

  constructor() {
    super();
    this.step = null;
    this.phone = false;
  }

  override render() {
    const step = this.step;
    if (!step) return nothing;
    return html`<h3>${step.title}</h3>
      <p>${step.body}</p>
      ${repeat(
        step.rows,
        (row) => row.map((button) => button.key).join("|"),
        (row) =>
          html`<div class="row">
            ${repeat(
              row,
              (button) => button.key,
              (button) => html`<mc-popup-button .button=${button}></mc-popup-button>`,
            )}
          </div>`,
      )}`;
  }
}
