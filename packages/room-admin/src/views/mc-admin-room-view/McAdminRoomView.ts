import { CHAT_BACKLOG_LINES } from "@mc/sync-worker/room-protocol";
import { BaseStyles, BlockStyles, type DataActionDetail, InkTextStyles } from "@mc/ui/panel";
import { html, LitElement, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import type { AdminRemoveLineDetail } from "../../components/mc-admin-chat/mc-admin-chat.types.js";
import { tableTemplate } from "../../components/table-template.js";
import { type FormState, NO_FORM, type RoomView, type TableView } from "../../protocol/admin-protocol.js";
import { ColumnsStyles } from "../../shared/columns.styles.js";
import { NotesStyles } from "../../shared/notes.styles.js";
import { PageLinkStyles } from "../../shared/page-link.styles.js";
import { PATHS } from "../../shared/route.js";
import { askToRemove, send, text } from "../../store/admin.store.js";
import type { AdminRoomChangeDetail } from "../../components/mc-admin-room-access/mc-admin-room-access.types.js";
import { McAdminRoomViewStyles } from "./mc-admin-room-view.styles.js";

/**
 * # Room
 * One room: who is in it, what they said, how it is set up, and closing it.
 *
 * @element mc-admin-room-view
 * @attr error - Why a line of the chat could not be taken out.
 */
export class McAdminRoomView extends LitElement {
  static override styles = [
    BaseStyles,
    BlockStyles,
    InkTextStyles,
    PageLinkStyles,
    ColumnsStyles,
    NotesStyles,
    McAdminRoomViewStyles,
  ];
  static override properties: PropertyDeclarations = {
    view: { attribute: false },
    error: { type: String },
    state: { attribute: false },
  };
  declare view: RoomView;
  declare error: string;
  /** The form answers of the name and the password. */
  declare state: FormState;

  constructor() {
    super();
    this.error = "";
    this.state = NO_FORM;
  }

  protected override updated(changed: PropertyValues): void {
    // The button that closed the room went with it: the reader is taken to what the page says now.
    const before = changed.get("view") as RoomView | undefined;
    if (before?.people && !this.view.people && document.activeElement === document.body) {
      this.renderRoot.querySelector<HTMLElement>("mc-admin-page")?.focus();
    }
  }

  #remove = ({ detail }: CustomEvent<DataActionDetail>): void => askToRemove(detail.row, "room");

  #removeLine = ({ detail }: CustomEvent<AdminRemoveLineDetail>): void =>
    send({ type: "remove-line", room: this.view.id, line: detail.line });

  #change = ({ detail }: CustomEvent<AdminRoomChangeDetail>): void =>
    send({ type: "change-room", room: this.view.id, change: detail });

  #close = (): void => send({ type: "ask", question: { kind: "close", room: this.view.id } });

  #sections(people: TableView) {
    const { peopleNote, facts, chat, access } = this.view;
    const { room: t, chat: c } = text;
    return html`<div class="columns">
      <div class="main">
        <mc-admin-panel .heading=${t.people} .note=${peopleNote}>
          <div @mc-row-action=${this.#remove}>${tableTemplate(people)}</div>
        </mc-admin-panel>
        ${
          chat
            ? html`<mc-admin-panel .heading=${c.title} .note=${c.last(CHAT_BACKLOG_LINES)}>
                <mc-admin-chat .lines=${chat} @mc-admin-remove-line=${this.#removeLine}></mc-admin-chat>
                <p class="error" role="alert">${this.error}</p>
                <p class="note">${c.note}</p>
              </mc-admin-panel>`
            : nothing
        }
      </div>
      <div class="beside">
        <mc-admin-panel .heading=${t.about}><mc-admin-facts .facts=${facts}></mc-admin-facts></mc-admin-panel>
        ${
          access
            ? html`<mc-admin-room-access
                .name=${access.name}
                .fallback=${access.fallback}
                .locked=${access.locked}
                .state=${this.state}
                @mc-admin-room-change=${this.#change}
              ></mc-admin-room-access>`
            : nothing
        }
        <mc-admin-panel .heading=${t.closeHeading}>
          <p class="note">${t.closeNote}</p>
          <mc-button tabbable .label=${t.close} @mc-press=${this.#close}></mc-button>
        </mc-admin-panel>
      </div>
    </div>`;
  }

  override render() {
    const { title, subtitle, people } = this.view;
    return html`<mc-admin-page .heading=${title} .subtitle=${subtitle}>
      <a slot="actions" href=${PATHS.rooms}>${text.room.back}</a>
      ${people ? this.#sections(people) : nothing}
    </mc-admin-page>`;
  }
}
