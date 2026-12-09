import { ThemeStyles, type McInputDetail, type McTextSubmitDetail } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { dialogButton, ownedDialogDismiss, ownedDialogKey } from "../../../dom/dialog-actions.js";
import { McModularCombosDialogStyles } from "./mc-modular-combos-dialog.styles.js";
import {
  modularCombosEvent,
  type ModularComboRow,
  type ModularCombosDialogModel,
  type ModularCombosEventDetail,
} from "./mc-modular-combos-dialog.types.js";

/** The row actions a button key carries: `load:<id>`, `delete:<id>`, `confirm:<id>`, `keep:<id>`. */
const ROW_ACTIONS = ["load", "delete", "confirm", "keep"] as const;
type RowAction = (typeof ROW_ACTIONS)[number];

/** A row button's key. */
export const rowKey = (action: RowAction, id: string): string => `${action}:${id}`;

/**
 * # Saved modular set combinations (dialog)
 * Set up the table's saved combinations (#1383), in one of two modes. `save`: the explanation, one name field (the focus
 * stop `field`) and Cancel / Save. `load`: the saved combinations newest first, each with its sets and Load / Delete
 * (Delete asks once: Delete / Keep), and Close. A tap on the scrim cancels. The body scrolls natively on a short screen
 * while the buttons stay put.
 *
 * Needs `@mc/ui` defined (`mc-dialog`, `mc-text-field`, `mc-popup-button`).
 *
 * @element mc-modular-combos-dialog
 * @prop model - `ModularCombosDialogModel`.
 * @fires mc-modular-combos - `ModularCombosEventDetail`.
 */
export class McModularCombosDialog extends LitElement {
  static override styles = [ThemeStyles, McModularCombosDialogStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: ModularCombosDialogModel | null;

  constructor() {
    super();
    this.model = null;
  }

  /** The name field (Save), for the scene's `restoreValue`, its caret and the pad's way out of it. */
  get field(): (HTMLElement & { restoreValue(text: string): void; focusInput(): void; blurInput(): void }) | null {
    return this.renderRoot.querySelector("mc-text-field");
  }

  /** The dialog's native scroller, for the pad's stick. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<{ scroller: HTMLElement | null } & HTMLElement>("mc-dialog")?.scroller ?? null;
  }

  #say(detail: ModularCombosEventDetail): void {
    this.dispatchEvent(modularCombosEvent(detail));
  }

  /** Every key this dialog drew, so `ownedDialogKey` reads only its own buttons. */
  #keys(m: ModularCombosDialogModel): string[] {
    const rows = m.rows.flatMap((row) =>
      row.confirming
        ? [rowKey("confirm", row.id), rowKey("keep", row.id)]
        : [rowKey("load", row.id), rowKey("delete", row.id)],
    );
    return ["cancel", "save", ...(m.mode === "load" ? rows : [])];
  }

  readonly #activated = (event: Event): void => {
    const m = this.model;
    if (!m) return;
    const key = ownedDialogKey(event, this.#keys(m));
    if (!key) return;
    if (key === "cancel" || key === "save") return this.#say({ type: key });
    const at = key.indexOf(":");
    const action = key.slice(0, at) as RowAction;
    this.#say({ type: action, id: key.slice(at + 1) });
  };

  #save(m: ModularCombosDialogModel) {
    return html`<p class="body">${m.body}</p>
      <mc-text-field
        data-stop="field"
        submits
        .maxLength=${m.maxLength}
        .value=${m.value}
        .placeholder=${m.placeholder}
        @mc-input=${(event: CustomEvent<McInputDetail>) => {
          event.stopPropagation();
          this.#say({ type: "input", text: event.detail.value });
        }}
        @mc-submit=${(event: CustomEvent<McTextSubmitDetail>) => {
          event.stopPropagation();
          this.#say({ type: "save" });
        }}
      ></mc-text-field>
      ${m.problem ? html`<p class="problem" role="alert">${m.problem}</p>` : nothing}`;
  }

  #row(m: ModularCombosDialogModel, row: ModularComboRow) {
    const buttons = row.confirming
      ? [
          { key: rowKey("confirm", row.id), label: m.confirmLabel, kind: "primary" as const },
          { key: rowKey("keep", row.id), label: m.keepLabel, kind: "secondary" as const },
        ]
      : [
          { key: rowKey("load", row.id), label: m.loadLabel, kind: "primary" as const },
          { key: rowKey("delete", row.id), label: m.deleteLabel, kind: "secondary" as const },
        ];
    return html`<li class="row">
      <div>
        <div class="name">${row.name}</div>
        <div class="meta">${row.meta}</div>
      </div>
      <div class="actions">${buttons.map((button) => dialogButton(button, {}))}</div>
    </li>`;
  }

  #load(m: ModularCombosDialogModel) {
    if (m.rows.length === 0) return html`<p class="empty">${m.empty}</p>`;
    return html`<p class="body">${m.body}</p>
      ${m.problem ? html`<p class="problem" role="alert">${m.problem}</p>` : nothing}
      <ul class="rows">
        ${repeat(
          m.rows,
          (row) => row.id,
          (row) => this.#row(m, row),
        )}
      </ul>`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    const save = m.mode === "save";
    const cancelGlyphs = m.cancelGlyph ? { cancel: m.cancelGlyph } : {};
    return html`<mc-dialog
      .heading=${m.title}
      .width=${560}
      @mc-dialog-dismiss=${(event: Event) => {
        if (ownedDialogDismiss(event)) this.#say({ type: "cancel" });
      }}
      @mc-activate=${this.#activated}
    >
      ${save ? this.#save(m) : this.#load(m)}
      <div slot="footer" class=${save ? "buttons" : "buttons one"}>
        ${dialogButton({ key: "cancel", label: m.cancelLabel, kind: "secondary" }, cancelGlyphs)}
        ${save ? dialogButton({ key: "save", label: m.saveLabel, kind: "primary" }, {}) : nothing}
      </div>
    </mc-dialog>`;
  }
}
