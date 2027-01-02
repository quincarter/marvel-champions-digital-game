import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import {
  SETTINGS_EVENT,
  type SettingsEventDetail,
  type SettingsMediaInput,
  type SettingsMediaLineInput,
  type SettingsMediaPartInput,
} from "../settings.types.js";
import { McSettingsMediaStyles } from "./mc-settings-media.styles.js";

/**
 * # Settings media
 * The Downloaded media row of the installed app (#1486): a heading and detail, one line per part (the cards of the card
 * language, the English cards beside another language, the music) with whether it is installed, its size and a Download or
 * Remove button (a button that cannot be pressed now says why under the part), the download under way with a bar and
 * Cancel, the free space, the folder it is all kept in (desktop), and a notice. Stops `row:media:<part>:download`,
 * `row:media:<part>:remove`, `row:media:file`, `row:media:file:link`, `row:media:repair`, `row:media:restart`,
 * `row:media:clear`, `row:media:clear:link`, `row:media:folder`, `row:media:folder:<button>` and `row:media:cancel`.
 *
 * @element mc-settings-media
 * @prop input - `SettingsMediaInput`.
 * @fires mc-settings - `{ type: "press", key }` for `media:<part>:download`, `media:<part>:wifi`,
 *   `media:<part>:remove`, `media:file`, `media:file:link`, `media:repair`, `media:restart`,
 *   `media:clear`, `media:clear:link`, `media:folder`, `media:folder:<button>` and `media:cancel`.
 */
export class McSettingsMedia extends LitElement {
  static override styles = McSettingsMediaStyles;

  static override properties: PropertyDeclarations = {
    input: { attribute: false },
  };

  declare input: SettingsMediaInput | null;

  constructor() {
    super();
    this.input = null;
  }

  protected override updated(): void {
    const share = Math.min(1, Math.max(0, this.input?.progress?.fraction ?? 0));
    this.style.setProperty("--mc-media-done", `${(share * 100).toFixed(1)}%`);
  }

  #press(key: string) {
    return (event: Event): void => {
      event.stopPropagation();
      const detail: SettingsEventDetail = { type: "press", key };
      this.dispatchEvent(
        new CustomEvent<SettingsEventDetail>(SETTINGS_EVENT, { detail, bubbles: true, composed: true }),
      );
    };
  }

  #part(part: SettingsMediaPartInput) {
    const reasons = [part.download, part.remove].filter((a) => a?.disabled && a.reason).map((a) => a!.reason);
    return html`<div class="part" data-part=${part.id} data-state=${part.downloading ? "downloading" : part.state}>
      <div class="text">
        <span class="name">${part.name}</span>
        <span class="sub">${part.sub}</span>
        <span class="status">${part.status}</span>
        ${[...new Set(reasons)].map((reason) => html`<span class="reason">${reason}</span>`)}
      </div>
      <div class="buttons">
        ${
          part.download
            ? html`<mc-hint-button
                kind="primary"
                data-stop=${`row:media:${part.id}:download`}
                .label=${part.download.label}
                ?disabled=${part.download.disabled}
                @mc-press=${this.#press(`media:${part.id}:download`)}
              ></mc-hint-button>`
            : nothing
        }
        ${
          part.waitWifi
            ? html`<mc-hint-button
                kind="secondary"
                data-stop=${`row:media:${part.id}:wifi`}
                .label=${part.waitWifi.label}
                ?disabled=${part.waitWifi.disabled}
                @mc-press=${this.#press(`media:${part.id}:wifi`)}
              ></mc-hint-button>`
            : nothing
        }
        ${
          part.remove
            ? html`<mc-hint-button
                kind="secondary"
                data-stop=${`row:media:${part.id}:remove`}
                .label=${part.remove.label}
                ?disabled=${part.remove.disabled}
                @mc-press=${this.#press(`media:${part.id}:remove`)}
              ></mc-hint-button>`
            : nothing
        }
      </div>
    </div>`;
  }

  #line(id: "folder" | "file" | "repair" | "restart" | "clear", line: SettingsMediaLineInput) {
    return html`<div class="part" data-part=${id}>
      <div class="text">
        <span class="sub">${line.detail}</span>
        ${line.path ? html`<span class="path">${line.path}</span>` : nothing}
        ${line.status ? html`<span class="status" role="status">${line.status}</span>` : nothing}
        ${line.disabled && line.reason ? html`<span class="reason">${line.reason}</span>` : nothing}
        ${line.blocked ? html`<span class="reason">${line.blocked}</span>` : nothing}
      </div>
      <div class="buttons">
        <mc-hint-button
          kind="secondary"
          data-stop=${`row:media:${id}`}
          .label=${line.label}
          ?disabled=${line.disabled || !!line.blocked}
          @mc-press=${this.#press(`media:${id}`)}
        ></mc-hint-button>
        ${
          line.link
            ? html`<mc-hint-button
                kind="secondary"
                data-stop=${`row:media:${id}:link`}
                .label=${line.link}
                @mc-press=${this.#press(`media:${id}:link`)}
              ></mc-hint-button>`
            : nothing
        }
        ${line.more?.map(
          (button) =>
            html`<mc-hint-button
              kind="secondary"
              data-stop=${`row:media:${id}:${button.id}`}
              .label=${button.label}
              ?disabled=${line.disabled}
              @mc-press=${this.#press(`media:${id}:${button.id}`)}
            ></mc-hint-button>`,
        )}
      </div>
    </div>`;
  }

  override render() {
    const input = this.input;
    if (!input) return nothing;
    const progress = input.progress;
    return html`<div class="head">
        ${input.title ? html`<span class="heading">${input.title}</span>` : nothing}
        <span class="detail">${input.detail}</span>
      </div>
      ${input.notice ? html`<div class="notice" role="status">${input.notice}</div>` : nothing}
      ${input.parts.map((part) => this.#part(part))}
      ${
        progress
          ? html`<div class="progress">
              <div class="line">
                <span class="pct">${progress.percent}</span><span class="numbers">${progress.line}</span>
              </div>
              <div
                class="bar"
                role="progressbar"
                aria-label=${progress.label}
                aria-valuemin="0"
                aria-valuemax="100"
                aria-valuenow=${Math.round(Math.min(1, Math.max(0, progress.fraction)) * 100)}
              >
                <div class="fill"></div>
              </div>
              ${progress.note ? html`<span class="note" role="status">${progress.note}</span>` : nothing}
              ${
                progress.cancelLabel
                  ? html`<mc-hint-button
                      class="cancel"
                      kind="secondary"
                      data-stop="row:media:cancel"
                      .label=${progress.cancelLabel}
                      @mc-press=${this.#press("media:cancel")}
                    ></mc-hint-button>`
                  : nothing
              }
            </div>`
          : nothing
      }
      ${input.free ? html`<span class="free">${input.free}</span>` : nothing}
      ${input.folder ? this.#line("folder", input.folder) : nothing}
      ${input.file ? this.#line("file", input.file) : nothing}
      ${input.repair ? this.#line("repair", input.repair) : nothing}
      ${input.restart ? this.#line("restart", input.restart) : nothing}
      ${input.clear ? this.#line("clear", input.clear) : nothing}`;
  }
}
