import { BaseStyles, BlockStyles, InkTextStyles, type McInputDetail } from "@mc/ui/panel";
import { html, LitElement, type PropertyDeclarations, type PropertyValues } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { type FormState, NO_FORM } from "../../protocol/admin-protocol.js";
import { McAdminFormStyles } from "./mc-admin-form.styles.js";
import "../mc-admin-choice/mc-admin-choice.js";
import type { AdminChooseDetail } from "../mc-admin-choice/mc-admin-choice.types.js";
import type { AdminFormField, AdminSubmitDetail } from "./mc-admin-form.types.js";

const isLocked = (field: AdminFormField): boolean => field.locked === true;

/**
 * # Admin form
 * Labelled fields, questions with a few answers, and one button. What is typed goes with the element, once the worker
 * has let them in; the worker checks it and says in `state` which field it refused, which then takes the caret.
 *
 * @element mc-admin-form
 * @attr label - What the form is for, for a screen reader.
 * @attr button - The button's words.
 * @attr caret - It is what the page is for: it starts with the caret in its first field.
 * @slot start - Other buttons, before the form's own.
 * @fires mc-admin-submit - `AdminSubmitDetail`: the button, or Enter in a field.
 * @fires mc-admin-choose - `AdminChooseDetail`, from a question.
 */
export class McAdminForm extends LitElement {
  static override styles = [BaseStyles, BlockStyles, InkTextStyles, McAdminFormStyles];

  static override properties: PropertyDeclarations = {
    fields: { attribute: false },
    label: { type: String },
    button: { type: String },
    state: { attribute: false },
    caret: { type: Boolean },
    edited: { state: true },
  };

  declare fields: readonly AdminFormField[];
  declare label: string;
  declare button: string;
  declare state: FormState;
  declare caret: boolean;
  /** Something was typed since the last answer, so what it said is no longer true. */
  declare edited: boolean;
  readonly #values = new Map<string, string>();

  constructor() {
    super();
    this.fields = [];
    this.label = "";
    this.button = "";
    this.state = NO_FORM;
    this.caret = false;
    this.edited = false;
  }

  protected override willUpdate(changed: PropertyValues): void {
    const before = changed.get("state") as FormState | undefined;
    if (before && before.attempt !== this.state.attempt) this.edited = false;
    // A new value from the server takes the place of what was typed over the old one.
    const fields = changed.get("fields") as readonly AdminFormField[] | undefined;
    for (const { key, value } of fields ?? []) {
      if (this.fields.find((field) => field.key === key)?.value !== value) this.#values.delete(key);
    }
  }

  protected override firstUpdated(): void {
    if (this.caret) this.#focus(this.fields.find((field) => !isLocked(field))?.key);
  }

  #edit(key: string, value: string): void {
    this.#values.set(key, value);
    this.edited = true;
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
    const values = Object.fromEntries(
      this.fields
        .filter((field) => !isLocked(field))
        .map(({ key, value }) => [key, this.#values.get(key) ?? value ?? ""]),
    );
    this.dispatchEvent(
      new CustomEvent<AdminSubmitDetail>("mc-admin-submit", { detail: { values }, bubbles: true, composed: true }),
    );
  };

  #field(field: AdminFormField) {
    const { field: refused, error } = this.state;
    if (field.type === "choice") {
      return html`<mc-admin-choice
        .label=${field.label}
        .options=${field.options}
        .value=${field.value ?? ""}
        .intro=${field.intro ?? ""}
        .help=${field.help ?? ""}
        @mc-admin-choose=${({ detail }: CustomEvent<AdminChooseDetail>) => this.#edit(field.key, detail.value)}
      ></mc-admin-choice>`;
    }
    return html`<mc-form-field
      data-key=${field.key}
      .label=${field.label}
      .value=${field.value ?? ""}
      .type=${field.type}
      .autocomplete=${field.autocomplete}
      .help=${field.help ?? ""}
      .placeholder=${field.placeholder ?? ""}
      .error=${refused === field.key ? error : ""}
      .locked=${field.locked ?? false}
      @mc-input=${(event: CustomEvent<McInputDetail>) => this.#edit(field.key, event.detail.value)}
    ></mc-form-field>`;
  }

  override render() {
    const { busy, field: refused, error, done } = this.state;
    // A switch on the same page says for itself what became of it.
    const mine = refused === null || this.fields.some(({ key }) => key === refused);
    return html`<div class="form" role="form" aria-label=${this.label} @mc-submit=${this.#submit}>
      ${repeat(
        this.fields,
        (field) => field.key,
        (field) => this.#field(field),
      )}
      <p class="error" role="alert">${refused === null ? error : ""}</p>
      <div class="actions">
        <slot name="start"></slot>
        <mc-button
          kind="primary"
          tabbable
          .label=${this.button}
          .disabled=${busy}
          @mc-press=${this.#submit}
        ></mc-button>
      </div>
      <p class="done" role="status">${this.edited || !mine ? "" : done}</p>
    </div>`;
  }
}
