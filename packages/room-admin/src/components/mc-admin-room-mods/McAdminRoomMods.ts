import { BaseStyles, BlockStyles, InkTextStyles, type McSearchDetail } from "@mc/ui/panel";
import { html, LitElement, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { repeat } from "lit/directives/repeat.js";
import type { AdminModRule } from "../../api/admin-api.types.js";
import { type ContentPlayersView, type FormState, type ModRowView, NO_FORM } from "../../protocol/admin-protocol.js";
import { text } from "../../store/admin.store.js";
import type { AdminChooseDetail } from "../mc-admin-choice/mc-admin-choice.types.js";
import { McAdminRoomModsStyles } from "./mc-admin-room-mods.styles.js";

const RULES: readonly AdminModRule[] = ["any", "chosen", "none"];

/**
 * # Admin room mods
 * Which mods a host may turn on in a room (#1454): any, the ones on the owner's list, or none. The list is only there
 * while it is the rule, with a search of the mod store to add to it. Every press is saved at once.
 *
 * @element mc-admin-room-mods
 * @fires mc-admin-mod-rule - `AdminModRuleDetail`.
 * @fires mc-admin-mod-choose - `AdminModChooseDetail`.
 * @fires mc-admin-mod-find - `AdminModFindDetail`.
 */
export class McAdminRoomMods extends LitElement {
  static override styles = [BaseStyles, BlockStyles, InkTextStyles, McAdminRoomModsStyles];

  static override properties: PropertyDeclarations = {
    view: { attribute: false },
    state: { attribute: false },
    pending: { state: true },
  };

  declare view: ContentPlayersView;
  /** The form's state: whether a save is on its way, and what became of the last one. */
  declare state: FormState;
  /** The rule that was pressed, until the server has answered. */
  declare pending: AdminModRule | null;
  /** The search as typed. Not read back from the worker, whose answer can be a letter behind the typist. */
  #query: string | null = null;

  constructor() {
    super();
    this.state = NO_FORM;
    this.pending = null;
  }

  protected override willUpdate(changed: PropertyValues): void {
    const before = changed.get("state") as FormState | undefined;
    // The answer is in, whichever way it went: what the server holds is what is shown.
    if (before && before.attempt !== this.state.attempt) this.pending = null;
  }

  #tell(name: string, detail: object): void {
    this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
  }

  #choose = (event: CustomEvent<AdminChooseDetail>): void => {
    event.stopPropagation();
    const rule = event.detail.value as AdminModRule;
    if (this.state.busy || rule === (this.pending ?? this.view.rule)) return;
    this.pending = rule;
    this.#tell("mc-admin-mod-rule", { rule });
  };

  #find = (event: CustomEvent<McSearchDetail>): void => {
    event.stopPropagation();
    this.#query = event.detail.value;
    this.#tell("mc-admin-mod-find", { query: event.detail.value });
  };

  #rows(rows: readonly ModRowView[], on: boolean) {
    const t = text.content.mods;
    return repeat(
      rows,
      ({ id }) => id,
      ({ id, name, detail }) =>
        html`<li>
          <div class="words">
            <div class="name">${name}</div>
            ${detail ? html`<div class="detail">${detail}</div>` : nothing}
          </div>
          <mc-button
            hug
            tabbable
            data-mod=${id}
            .kind=${"secondary"}
            .label=${on ? t.add : t.remove}
            .accessibleLabel=${on ? t.addName(name) : t.removeName(name)}
            @mc-press=${() => this.#tell("mc-admin-mod-choose", { id, on })}
          ></mc-button>
        </li>`,
    );
  }

  override render() {
    const t = text.content.mods;
    const { rule, mods } = this.view;
    const { field, error, done } = this.state;
    const mine = field === "modRule" || field === "chosenMods";
    this.#query ??= mods?.search.query ?? null;
    return html`<mc-admin-choice
        .label=${t.label}
        .options=${RULES.map((key) => ({ key, ...t.options[key] }))}
        .value=${this.pending ?? rule}
        @mc-admin-choose=${this.#choose}
      ></mc-admin-choice>
      <p class="error" role="alert">${mine ? error : ""}</p>
      <p class="done" role="status">${mine && this.pending === null ? done : ""}</p>
      ${
        mods
          ? html`<h3>${t.chosen}</h3>
              ${
                mods.chosen.length > 0
                  ? html`<ul class="chosen">
                      ${this.#rows(mods.chosen, false)}
                    </ul>`
                  : html`<p class="note">${t.empty}</p>`
              }
              <mc-search-field
                escape-clears
                .value=${this.#query ?? ""}
                .placeholder=${t.find}
                .clearLabel=${t.clear}
                @mc-search=${this.#find}
              ></mc-search-field>
              <ul class="found">
                ${this.#rows(mods.search.found, true)}
              </ul>
              <p class="note" role="status">${mods.search.note}</p>`
          : nothing
      }
      <p class="note rule">${t.note}</p>`;
  }
}
