import { BaseStyles, BlockStyles, InkTextStyles } from "@mc/ui/panel";
import { roomPicturePath, type RoomPicture } from "@mc/sync-worker/room-branding";
import { html, LitElement, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { type FormState, NO_FORM, type PictureWork } from "../../protocol/admin-protocol.js";
import { text } from "../../store/admin.store.js";
import type { AdminPicturePickDetail, AdminPictureRemoveDetail } from "./mc-admin-picture.types.js";
import { McAdminPictureStyles } from "./mc-admin-picture.styles.js";

/** What the file picker offers: the kinds the server takes. */
const ACCEPT = "image/png,image/jpeg,image/webp";

/** The first letters of the first two words of a name: what stands in for a logo. */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/u).filter(Boolean);
  const letters = (
    words.length > 1 ? words.slice(0, 2).map((word) => [...word][0]!) : [...(words[0] ?? "")].slice(0, 2)
  ).join("");
  return letters.toLocaleUpperCase();
}

/**
 * # Admin picture
 * One picture of the server's branding: a preview, what it is for, and the buttons to choose, replace or remove it. It
 * only reports what was picked; the worker checks it, shrinks it and sends it. With no logo the preview shows the
 * server's initials.
 *
 * @element mc-admin-picture
 * @attr picture - `logo` or `background`.
 * @attr picture-id - The id of the picture the server has, or none.
 * @attr name - The server's name, for the initials.
 * @fires mc-admin-picture-pick - `AdminPicturePickDetail`.
 * @fires mc-admin-picture-remove - `AdminPictureRemoveDetail`.
 */
export class McAdminPicture extends LitElement {
  static override styles = [BaseStyles, BlockStyles, InkTextStyles, McAdminPictureStyles];

  static override properties: PropertyDeclarations = {
    picture: { type: String },
    pictureId: { type: String, attribute: "picture-id" },
    name: { type: String },
    state: { attribute: false },
    work: { attribute: false },
    failed: { state: true },
  };

  declare picture: RoomPicture;
  declare pictureId: string;
  declare name: string;
  /** The form's state: whether anything is on its way, and what became of the last. */
  declare state: FormState;
  /** What is being done with a picture now; this row speaks of it when it is its own. */
  declare work: PictureWork | null;
  /** The server's picture did not load: the preview is as it is with none. */
  declare failed: boolean;
  /** The remove button had the focus, and is about to go. */
  #lost = false;

  constructor() {
    super();
    this.picture = "logo";
    this.pictureId = "";
    this.name = "";
    this.state = NO_FORM;
    this.work = null;
    this.failed = false;
  }

  /** A form or a picture is on its way. */
  get #waiting(): boolean {
    return this.state.busy || this.work !== null;
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (changed.has("pictureId") || changed.has("picture")) this.failed = false;
  }

  protected override updated(changed: PropertyValues): void {
    if (!this.#lost) return;
    if (changed.has("pictureId") && this.pictureId === "") {
      this.#lost = false;
      this.renderRoot.querySelector<HTMLElementTagNameMap["mc-button"]>(".choose")?.focus();
    } else if (!this.#waiting) {
      // It failed, so the button is still there.
      this.#lost = false;
    }
  }

  #choose = (): void => {
    if (!this.#waiting) this.renderRoot.querySelector<HTMLInputElement>("input")?.click();
  };

  #picked = (event: Event): void => {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    // So the same file can be picked again after it was refused.
    input.value = "";
    if (!file || this.#waiting) return;
    const detail: AdminPicturePickDetail = { picture: this.picture, file };
    this.dispatchEvent(new CustomEvent("mc-admin-picture-pick", { detail, bubbles: true, composed: true }));
  };

  #remove = (): void => {
    if (this.#waiting) return;
    this.#lost = true;
    const detail: AdminPictureRemoveDetail = { picture: this.picture };
    this.dispatchEvent(new CustomEvent("mc-admin-picture-remove", { detail, bubbles: true, composed: true }));
  };

  #preview(shown: boolean) {
    const t = text.branding;
    if (shown) {
      return html`<img
        src=${`/api${roomPicturePath(this.picture, this.pictureId)}`}
        alt=""
        @error=${() => void (this.failed = true)}
      />`;
    }
    return this.picture === "logo" ? html`<span>${initialsOf(this.name)}</span>` : html`<span>${t.none}</span>`;
  }

  override render() {
    const t = text.branding;
    const words = t[this.picture];
    const has = this.pictureId !== "";
    const shown = has && !this.failed;
    const { field, error, done } = this.state;
    const waiting = this.#waiting;
    const mine = field === this.picture;
    const doing = this.work?.picture === this.picture ? this.work : null;
    const status = doing ? (doing.remove ? t.removing : t.saving)[this.picture] : mine && !waiting ? done : "";
    return html`<div class="row">
      <div class="preview ${this.picture} ${shown ? "" : "empty"}" part="preview" aria-hidden="true">
        ${this.#preview(shown)}
      </div>
      <div class="words">
        <p class="title">${words.title}</p>
        <p class="help">${words.help}</p>
        <div class="actions">
          <mc-button
            class="choose"
            kind="secondary"
            hug
            tabbable
            .label=${has ? t.replace : t.choose}
            .accessibleLabel=${(has ? t.replaceNamed : t.chooseNamed)(words.noun)}
            .disabled=${waiting}
            @mc-press=${this.#choose}
          ></mc-button>
          ${
            has
              ? html`<mc-button
                  class="remove"
                  kind="quiet"
                  hug
                  tabbable
                  .label=${t.remove}
                  .accessibleLabel=${t.removeNamed(words.noun)}
                  .disabled=${waiting}
                  @mc-press=${this.#remove}
                ></mc-button>`
              : nothing
          }
        </div>
        <p class="status" role="status" aria-busy=${doing ? "true" : "false"}>${status}</p>
        <p class="error" role="alert">${mine ? error : ""}</p>
        <input type="file" hidden accept=${ACCEPT} @change=${this.#picked} />
      </div>
    </div>`;
  }
}
