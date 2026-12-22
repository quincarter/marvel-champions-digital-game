import { BaseStyles, BlockStyles, type DataActionDetail, InkTextStyles } from "@mc/ui/panel";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { tableTemplate } from "../../components/table-template.js";
import type { AdminsView } from "../../protocol/admin-protocol.js";
import { NotesStyles } from "../../shared/notes.styles.js";
import { send } from "../../store/admin.store.js";
import { McAdminAdminsViewStyles } from "./mc-admin-admins-view.styles.js";

/** What a row's button asks for. What takes someone's way in asks first; the rest is done at once. */
function act({ row: name, action }: DataActionDetail): void {
  switch (action) {
    case "password":
      return send({ type: "ask", question: { kind: "own-password" } });
    case "reset":
      return send({ type: "ask", question: { kind: "reset-user", name } });
    case "turn-off":
      return send({ type: "ask", question: { kind: "turn-off-user", name } });
    case "remove":
      return send({ type: "ask", question: { kind: "remove-user", name } });
    case "turn-on":
      return send({ type: "change-user", name, change: { disabled: false } });
    case "make-owner":
      return send({ type: "change-user", name, change: { role: "owner" } });
    case "make-moderator":
      return send({ type: "change-user", name, change: { role: "moderator" } });
  }
}

/**
 * # Admins
 * Who can sign in to the panel, what each role can do, and what admins did. Owners only.
 *
 * @element mc-admin-admins-view
 * @attr error - Why a row's button did nothing.
 * @attr done - What just went through.
 */
export class McAdminAdminsView extends LitElement {
  static override styles = [BaseStyles, BlockStyles, InkTextStyles, NotesStyles, McAdminAdminsViewStyles];
  static override properties: PropertyDeclarations = {
    view: { attribute: false },
    error: { type: String },
    done: { type: String },
  };
  declare view: AdminsView;
  declare error: string;
  declare done: string;

  constructor() {
    super();
    this.error = "";
    this.done = "";
  }

  #act = ({ detail }: CustomEvent<DataActionDetail>): void => act(detail);

  override render() {
    const { title, subtitle, add, users, roles, log } = this.view;
    return html`<mc-admin-page .heading=${title} .subtitle=${subtitle}>
      <mc-button
        slot="actions"
        class="add"
        kind="primary"
        hug
        tabbable
        .label=${add}
        @mc-press=${() => send({ type: "ask", question: { kind: "add-user" } })}
      ></mc-button>
      <mc-admin-panel>
        <div @mc-row-action=${this.#act}>${tableTemplate(users)}</div>
        <p class="error" role="alert">${this.error}</p>
        <p class="done" role="status">${this.done}</p>
      </mc-admin-panel>
      <div class="cards">
        <mc-admin-panel .heading=${roles.heading}><mc-admin-roles .view=${roles}></mc-admin-roles></mc-admin-panel>
        ${
          log
            ? html`<mc-admin-panel .heading=${log.heading} .note=${log.note}
                >${tableTemplate(log.table)}</mc-admin-panel
              >`
            : nothing
        }
      </div>
    </mc-admin-page>`;
  }
}
