import { BaseStyles, BlockStyles, type DataActionDetail, InkTextStyles, type McInputDetail } from "@mc/ui/panel";
import { html, LitElement, type PropertyDeclarations, type PropertyValues } from "lit";
import {
  type BackupsView,
  type FormState,
  NO_FORM,
  type StorageResult,
  type StorageView,
  type StorageWork,
} from "../../protocol/admin-protocol.js";
import { NotesStyles } from "../../shared/notes.styles.js";
import { roomPath } from "../../shared/route.js";
import { goTo, send, text } from "../../store/admin.store.js";
import type { AdminToggleDetail } from "../mc-admin-switch/mc-admin-switch.types.js";
import { tableTemplate } from "../table-template.js";
import { McAdminStorageStyles } from "./mc-admin-storage.styles.js";

/** The server names the file, and sends it as a download: the page stays. */
function download(id: string): void {
  const link = document.createElement("a");
  link.href = `/api/backups/${encodeURIComponent(id)}`;
  link.download = "";
  document.body.append(link);
  link.click();
  link.remove();
}

/**
 * # Admin storage
 * What the server stores: its rooms with their sizes, and their backups. A restore starts with a file and changes
 * nothing yet: the server reads it, and the panel's dialog then says what it would replace.
 *
 * @element mc-admin-storage
 */
export class McAdminStorage extends LitElement {
  static override styles = [BaseStyles, BlockStyles, InkTextStyles, NotesStyles, McAdminStorageStyles];

  static override properties: PropertyDeclarations = {
    view: { attribute: false },
    state: { attribute: false },
    storing: { attribute: false },
    stored: { attribute: false },
    typed: { state: true },
  };

  declare view: StorageView;
  /** The form's state: whether a save is on its way, and what became of the last one. */
  declare state: FormState;
  /** What is being done with a backup now, and what the last one came to. */
  declare storing: StorageWork | null;
  declare stored: StorageResult | null;
  /** The number to keep, while what is typed differs from what the server holds; null: the same. */
  declare typed: string | null;

  constructor() {
    super();
    this.state = NO_FORM;
    this.storing = null;
    this.stored = null;
    this.typed = null;
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (changed.has("view") && this.typed === this.view.backups?.keep.value) this.typed = null;
    const before = changed.get("state") as FormState | undefined;
    const { attempt, field, error } = this.state;
    if (before && before.attempt !== attempt && field === "keepBackups" && error === "") this.typed = null;
  }

  protected override updated(changed: PropertyValues): void {
    const before = changed.get("state") as FormState | undefined;
    const { attempt, field, error } = this.state;
    if (before && before.attempt !== attempt && field === "keepBackups" && error !== "") {
      this.renderRoot.querySelector("mc-text-field")?.focusInput();
    }
  }

  #type = ({ detail }: CustomEvent<McInputDetail>): void => {
    this.typed = detail.value === this.view.backups?.keep.value ? null : detail.value;
  };

  #save = (): void => {
    if (this.typed !== null && !this.state.busy) send({ type: "keep-backups", keep: this.typed });
  };

  #choose = (): void => {
    if (this.storing === null) this.renderRoot.querySelector<HTMLInputElement>("input")?.click();
  };

  #picked = (event: Event): void => {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    // So the same file can be picked again after it was refused.
    input.value = "";
    if (file && this.storing === null) send({ type: "restore-file", file });
  };

  #rooms() {
    const { rooms, total } = this.view;
    const t = text.content.rooms;
    return html`<mc-admin-panel class="rooms" .heading=${t.heading} .note=${total}>
      <div @mc-row-action=${({ detail }: CustomEvent<DataActionDetail>) => goTo(roomPath(detail.row))}>
        ${tableTemplate(rooms)}
      </div>
      <p class="note">${t.note}</p>
    </mc-admin-panel>`;
  }

  #keep({ label, detail, value }: BackupsView["keep"]) {
    const { busy, field, error, done } = this.state;
    const mine = field === "keepBackups";
    const refused = mine ? error : "";
    return html`<div class="keep rule">
        <div class="words">
          <span class="label">${label}</span>
          <span class="detail">${detail}</span>
        </div>
        <mc-text-field
          class="number"
          .label=${label}
          .description=${refused || detail}
          .value=${this.typed ?? value}
          .inputMode=${"numeric"}
          .submits=${true}
          .invalid=${refused !== ""}
          .disabled=${busy}
          @mc-input=${this.#type}
          @mc-submit=${this.#save}
        ></mc-text-field>
        <mc-button
          class="save"
          hug
          tabbable
          .label=${text.content.backups.save}
          .disabled=${busy || this.typed === null}
          @mc-press=${this.#save}
        ></mc-button>
      </div>
      <p class="error" role="alert">${refused}</p>
      <p class="done" role="status">${mine && this.typed === null ? done : ""}</p>`;
  }

  #backups() {
    const t = text.content.backups;
    const { backups } = this.view;
    if (!backups) {
      return html`<mc-admin-panel class="backups" .heading=${t.heading}>
        <p class="error" role="alert">${t.unavailable}</p>
      </mc-admin-panel>`;
    }
    const { daily, failed, keep, leftOut, table } = backups;
    const { storing, stored } = this;
    const status = storing === null ? (stored?.done ?? "") : storing === "read" ? t.reading : t.making;
    return html`<mc-admin-panel class="backups" .heading=${t.heading}>
      <mc-admin-switch
        .view=${daily}
        .state=${this.state}
        @mc-admin-toggle=${({ detail }: CustomEvent<AdminToggleDetail>) =>
          send({ type: "daily-backup", on: detail.value })}
      ></mc-admin-switch>
      <p class="error" role="alert">${failed}</p>
      <p class="error left-out" role="alert">${leftOut}</p>
      ${this.#keep(keep)}
      <div class="rule" @mc-row-action=${({ detail }: CustomEvent<DataActionDetail>) => download(detail.row)}>
        ${tableTemplate(table)}
      </div>
      <div class="actions">
        <mc-button
          class="now"
          kind="primary"
          hug
          tabbable
          .label=${t.now}
          .disabled=${storing !== null}
          @mc-press=${() => send({ type: "back-up" })}
        ></mc-button>
        <mc-button
          class="restore"
          hug
          tabbable
          .label=${t.restore}
          .disabled=${storing !== null}
          @mc-press=${this.#choose}
        ></mc-button>
        <input type="file" hidden aria-label=${t.file} @change=${this.#picked} />
      </div>
      <p class="done" role="status" aria-busy=${storing === null ? "false" : "true"}>${status}</p>
      <p class="error" role="alert">${stored?.error ?? ""}</p>
      <p class="note">${t.note}</p>
    </mc-admin-panel>`;
  }

  override render() {
    return html`${this.#rooms()}${this.#backups()}`;
  }
}
