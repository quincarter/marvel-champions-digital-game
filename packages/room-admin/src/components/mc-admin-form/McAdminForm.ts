import { BaseStyles, BlockStyles, InkTextStyles, type McInputDetail } from "@mc/ui/panel";
import { html, LitElement, type PropertyDeclarations, type PropertyValues } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { type FormState, NO_FORM } from "../../protocol/admin-protocol.js";
import { McAdminFormStyles } from "./mc-admin-form.styles.js";
import type { AdminFormField, AdminSubmitDetail } from "./mc-admin-form.types.js";

/**
 * # Admin form
 * Labelled fields and one button. What is typed goes with the element, once the worker has let them in; the worker
 * checks it and says in `state` which field it refused, which then takes the caret.
 *
 * @element mc-admin-form
 * @attr label - What the form is for, for a screen reader.
 * @attr button - The button's words.
 * @fires mc-admin-submit - `AdminSubmitDetail`: the button, or Enter in a field.
 */
export class McAdminForm extends LitElement {
  static override styles = [BaseStyles, BlockStyles, InkTextStyles, McAdminFormStyles];

  static override properties: PropertyDeclarations = {
    fields: { attribute: false },
    label: { type: String },
    button: { type: String },
    state: { attribute: false },
  };

  declare fields: readonly AdminFormField[];
  declare label: string;
  declare button: string;
  declare state: FormState;
  readonly #values = new Map<string, string>();

  constructor() {
    super();
    this.fields = [];
    this.label = "";
    this.button = "";
    this.state = NO_FORM;
  }

  protected override firstUpdated(): void {
    this.#focus(this.fields[0]?.key);
  }

  protected override updated(changed: PropertyValues): void {
    const before = changed.get("state") as FormState | undefined;
    if (before && before.attempt !== this.state.attempt && this.state.field) this.#focus(this.state.field);
  }

  async #focus(key: string | undefined): Promise<void> {
    const field = key && this.renderRoot.querySelector<HTMLElementTagNameMap["mc-form-field"]>(`[data-key="${key}"]`);
    if (!field) return;
    await field.updateComplete;
    field.focus();
  }

  #submit = (event: Event): void => {
    event.stopPropagation();
    if (this.state.busy) return;
    const values = Object.fromEntries(this.fields.map(({ key }) => [key, this.#values.get(key) ?? ""]));
    this.dispatchEvent(
      new CustomEvent<AdminSubmitDetail>("mc-admin-submit", { detail: { values }, bubbles: true, composed: true }),
    );
  };

  override render() {
    const { busy, field: refused, error } = this.state;
    return html`<div class="form" role="form" aria-label=${this.label} @mc-submit=${this.#submit}>
      ${repeat(
        this.fields,
        (field) => field.key,
        (field) =>
          html`<mc-form-field
            data-key=${field.key}
            .label=${field.label}
            .type=${field.type}
            .autocomplete=${field.autocomplete}
            .help=${field.help ?? ""}
            .error=${refused === field.key ? error : ""}
            @mc-input=${(event: CustomEvent<McInputDetail>) => this.#values.set(field.key, event.detail.value)}
          ></mc-form-field>`,
      )}
      <p class="error" role="alert">${refused === null ? error : ""}</p>
      <mc-button kind="primary" tabbable .label=${this.button} .disabled=${busy} @mc-press=${this.#submit}></mc-button>
    </div>`;
  }
}
