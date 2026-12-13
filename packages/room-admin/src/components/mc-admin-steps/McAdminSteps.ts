import { BaseStyles, InkTextStyles } from "@mc/ui/panel";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { McAdminStepsStyles } from "./mc-admin-steps.styles.js";

/**
 * # Admin steps
 * Where someone is in a run of steps: each by name, with a bar over those reached.
 *
 * @element mc-admin-steps
 * @attr label - What the steps are for, for a screen reader.
 * @attr current - The step shown, counted from 0.
 */
export class McAdminSteps extends LitElement {
  static override styles = [BaseStyles, InkTextStyles, McAdminStepsStyles];

  static override properties: PropertyDeclarations = {
    label: { type: String },
    steps: { attribute: false },
    current: { type: Number },
  };

  declare label: string;
  declare steps: readonly string[];
  declare current: number;

  constructor() {
    super();
    this.label = "";
    this.steps = [];
    this.current = 0;
  }

  override render() {
    return html`<ol aria-label=${this.label}>
      ${this.steps.map(
        (step, index) =>
          html`<li ?data-reached=${index <= this.current} aria-current=${index === this.current ? "step" : nothing}>
            ${step}
          </li>`,
      )}
    </ol>`;
  }
}
