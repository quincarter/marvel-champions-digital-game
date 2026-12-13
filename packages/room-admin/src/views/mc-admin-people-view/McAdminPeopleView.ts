import {
  BaseStyles,
  BlockStyles,
  type DataActionDetail,
  InkTextStyles,
  type McSearchDetail,
  type PressDetail,
} from "@mc/ui/panel";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { tableTemplate } from "../../components/table-template.js";
import type { PeopleFilter, PeopleView } from "../../protocol/admin-protocol.js";
import { NotesStyles } from "../../shared/notes.styles.js";
import { askToRemove, send, text } from "../../store/admin.store.js";
import { McAdminPeopleViewStyles } from "./mc-admin-people-view.styles.js";

/**
 * # People
 * Everyone in a room, with a search and who to show, and who is blocked. The worker searches and filters; this says
 * what was asked.
 *
 * @element mc-admin-people-view
 * @attr error - Why someone could not be unblocked.
 */
export class McAdminPeopleView extends LitElement {
  static override styles = [BaseStyles, BlockStyles, InkTextStyles, NotesStyles, McAdminPeopleViewStyles];
  static override properties: PropertyDeclarations = { view: { attribute: false }, error: { type: String } };
  declare view: PeopleView;
  declare error: string;
  /** The search as typed. Not read back from the worker, whose answer can be a letter behind the typist. */
  #query: string | null = null;

  constructor() {
    super();
    this.error = "";
  }

  #act = ({ detail: { row, action } }: CustomEvent<DataActionDetail>): void =>
    askToRemove(row, action === "block" ? "server" : "room");

  #unblock = ({ detail }: CustomEvent<DataActionDetail>): void => send({ type: "unblock", id: Number(detail.row) });

  #find(query: string, filter: PeopleFilter): void {
    this.#query = query;
    send({ type: "find-people", query, filter });
  }

  override render() {
    const { title, subtitle, filter, filters, people, blocked } = this.view;
    const t = text.people;
    this.#query ??= this.view.query;
    return html`<mc-admin-page .heading=${title} .subtitle=${subtitle}>
      <mc-admin-panel>
        <div class="tools">
          <mc-search-field
            escape-clears
            .value=${this.#query}
            .placeholder=${t.find}
            .clearLabel=${t.clear}
            @mc-search=${({ detail }: CustomEvent<McSearchDetail>) => this.#find(detail.value, filter)}
          ></mc-search-field>
          <div
            class="filters"
            role="group"
            aria-label=${t.filters}
            @mc-pressed=${({ detail }: CustomEvent<PressDetail>) =>
              this.#find(this.#query ?? "", detail.action as PeopleFilter)}
          >
            ${repeat(
              filters,
              ({ key }) => key,
              ({ key, label }) =>
                html`<mc-chip tabindex="0" .label=${label} .selected=${key === filter} .action=${key}></mc-chip>`,
            )}
          </div>
        </div>
        <div @mc-row-action=${this.#act}>${tableTemplate(people)}</div>
        <p class="note">${t.note}</p>
      </mc-admin-panel>
      ${
        blocked
          ? html`<mc-admin-panel .heading=${text.blocked.title}>
              <div @mc-row-action=${this.#unblock}>${tableTemplate(blocked)}</div>
              <p class="error" role="alert">${this.error}</p>
              <p class="note">${text.blocked.note}</p>
            </mc-admin-panel>`
          : nothing
      }
    </mc-admin-page>`;
  }
}
