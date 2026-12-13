import { BaseStyles, BlockStyles, InkTextStyles, type PressDetail } from "@mc/ui/panel";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { McAdminChoiceStyles } from "./mc-admin-choice.styles.js";
import type { AdminChoiceOption, AdminChooseDetail } from "./mc-admin-choice.types.js";

/**
 * # Admin choice
 * A question with a few answers, one under another, each with a line about what it means.
 *
 * @element mc-admin-choice
 * @attr label - The question.
 * @attr value - The key of the answer chosen, or "" for none.
 * @attr intro - A line between the question and the answers.
 * @attr help - A line under the answers.
 * @fires mc-admin-choose - `AdminChooseDetail`.
 */
export class McAdminChoice extends LitElement {
  static override styles = [BaseStyles, BlockStyles, InkTextStyles, McAdminChoiceStyles];

  static override properties: PropertyDeclarations = {
    label: { type: String },
    options: { attribute: false },
    value: { type: String },
    intro: { type: String },
    help: { type: String },
  };

  declare label: string;
  declare options: readonly AdminChoiceOption[];
  declare value: string;
  declare intro: string;
  declare help: string;

  constructor() {
    super();
    this.label = "";
    this.options = [];
    this.value = "";
    this.intro = "";
    this.help = "";
  }

  #choose = (event: CustomEvent<PressDetail>): void => {
    event.stopPropagation();
    const detail: AdminChooseDetail = { value: event.detail.action as string };
    this.dispatchEvent(new CustomEvent("mc-admin-choose", { detail, bubbles: true, composed: true }));
  };

  override render() {
    return html`<div class="label" aria-hidden="true">${this.label}</div>
      ${this.intro ? html`<p class="intro" aria-hidden="true">${this.intro}</p>` : nothing}
      <div
        class="options"
        role="group"
        aria-label=${this.label}
        aria-description=${[this.intro, this.help].filter(Boolean).join(" ") || nothing}
        @mc-pressed=${this.#choose}
      >
        ${this.options.map(
          ({ key, label, detail, disabled }) =>
            html`<mc-press-card
              tabindex="0"
              .action=${key}
              .selected=${key === this.value}
              .disabled=${disabled === true}
              .dim=${disabled === true}
            >
              <div class="name">${label}</div>
              <div class="detail">${detail}</div>
            </mc-press-card>`,
        )}
      </div>
      ${this.help ? html`<p aria-hidden="true">${this.help}</p>` : nothing}`;
  }
}
