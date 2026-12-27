import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { SETTINGS_EVENT, type SettingsEventDetail, type SettingsResolutionInput } from "../settings.types.js";
import { McSettingsResolutionStyles } from "./mc-settings-resolution.styles.js";

/**
 * # Settings resolution
 * The Resolution row of the desktop app: the title and detail, a dropdown field showing the size picked (pending until it is
 * applied; stop `row:resolution:field`) and Apply (stop `row:resolution:apply`, live only while the pick differs from what
 * is in effect). Opened, the list holds each size as a button (stops `list:<i>`, the picked one marked with a tick and
 * `aria-selected`) under the field, scrolling when there are many; a tap anywhere else closes it without a change, and a
 * pick makes the size pending for Apply to put into effect.
 *
 * @element mc-settings-resolution
 * @attr page - Always set: a row of Settings' paper page (`PageRowStyles`).
 * @prop input - `SettingsResolutionInput`.
 * @fires mc-settings - `{ type: "press", key }` for `resolution:field`, `resolution:apply`, `list:<i>` and `list:close`.
 */
export class McSettingsResolution extends LitElement {
  static override styles = McSettingsResolutionStyles;

  static override properties: PropertyDeclarations = {
    input: { attribute: false },
  };

  declare input: SettingsResolutionInput | null;

  constructor() {
    super();
    this.input = null;
  }

  /** Brings the picked size into view in the open list. */
  showPicked(): void {
    this.renderRoot.querySelector<HTMLElement>("[aria-selected='true']")?.scrollIntoView({ block: "nearest" });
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

  override render() {
    const input = this.input;
    if (!input) return nothing;
    return html`<div class="text">
        <span class="heading">${input.title}</span>
        <span class="detail">${input.detail}</span>
      </div>
      <div class="controls">
        <mc-hint-button
          class="field"
          kind="secondary"
          plain
          data-stop="row:resolution:field"
          aria-haspopup="listbox"
          aria-expanded=${input.open ? "true" : "false"}
          .label=${`${input.picked} ▾`}
          @mc-press=${this.#press("resolution:field")}
        ></mc-hint-button>
        <mc-hint-button
          class="apply"
          kind=${input.pending ? "primary" : "secondary"}
          data-stop="row:resolution:apply"
          .label=${input.applyLabel}
          ?disabled=${!input.pending}
          @mc-press=${this.#press("resolution:apply")}
        ></mc-hint-button>
      </div>
      ${
        input.open
          ? html`<mc-hit-area
                class="backdrop"
                .action=${{ type: "press", key: "list:close" } satisfies SettingsEventDetail}
              ></mc-hit-area>
              <div class="list" role="listbox">
                ${input.options.map(
                  (option, index) =>
                    html`<mc-hint-button
                      role="option"
                      aria-selected=${option.selected ? "true" : "false"}
                      kind="secondary"
                      ?selected=${option.selected}
                      plain
                      data-stop=${`list:${index}`}
                      .label=${option.selected ? `✓ ${option.label}` : option.label}
                      @mc-press=${this.#press(`list:${index}`)}
                    ></mc-hint-button>`,
                )}
              </div>`
          : nothing
      }`;
  }
}
