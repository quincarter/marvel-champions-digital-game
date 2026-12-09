import { ThemeStyles } from "@mc/ui";
import { html, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { PastGamesElement } from "../shared/PastGamesElement.js";
import { McPastGamesRemoveStyles } from "./mc-past-games-remove.styles.js";
import type {
  McPastGamesRemoveProps,
  PastGamesRemoveGroup,
  PastGamesRemoveDates,
  PastGamesRemoveModel,
} from "./mc-past-games-remove.types.js";

/**
 * # Remove from history (sheet)
 * The confirm for deleting finished games from Past games (#1159): a dialog over the page. For one game it is a question
 * (heading, the warning that it also leaves stats and every synced device, Cancel and Remove). For several it adds the
 * filters (platform and device chips, a From and To day, "older than" presets) and a live preview ("12 games, 5 wins").
 * Stops: `remove:platform:<value>`, `remove:device:<value>`, `remove:older:<days>`, `remove:from`, `remove:to`,
 * `remove:cancel`, `remove:confirm`. A scrim tap cancels, unless it is running.
 *
 * Needs `@mc/ui` defined (`mc-dialog`, `mc-button`, `mc-filter-chip`).
 *
 * @element mc-past-games-remove
 * @prop model - `PastGamesRemoveModel`; null draws nothing.
 * @fires mc-past-games - `remove-toggle`, `remove-older`, `remove-day`, `remove-confirm`, `remove-cancel`.
 */
export class McPastGamesRemove extends PastGamesElement implements McPastGamesRemoveProps {
  static override styles = [ThemeStyles, McPastGamesRemoveStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: PastGamesRemoveModel | null;

  constructor() {
    super();
    this.model = null;
  }

  #group(group: PastGamesRemoveGroup, busy: boolean) {
    return html`<div class="group">
      <p class="label">${group.label}</p>
      <div class="chips">
        ${repeat(
          group.chips,
          (chip) => chip.value,
          (chip) =>
            html`<mc-filter-chip
              hug
              count-always
              data-stop=${`remove:${group.id}:${chip.value}`}
              data-key=${`remove:${group.id}:${chip.value}`}
              .label=${chip.label}
              .count=${chip.count}
              .value=${chip.value}
              ?selected=${chip.selected}
              ?disabled=${busy}
              @mc-activate=${(event: Event) => {
                event.stopPropagation();
                this.emit({ type: "remove-toggle", group: group.id, value: chip.value });
              }}
            ></mc-filter-chip>`,
        )}
      </div>
    </div>`;
  }

  #day(edge: "from" | "to", label: string, value: string, disabled: boolean) {
    return html`<label class="day"
      >${label}
      <input
        type="date"
        data-stop=${`remove:${edge}`}
        .value=${value}
        ?disabled=${disabled}
        @change=${(event: Event) =>
          this.emit({ type: "remove-day", edge, day: (event.target as HTMLInputElement).value })}
      />
    </label>`;
  }

  #dates(dates: PastGamesRemoveDates, busy: boolean) {
    return html`<div class="group">
      <p class="label">${dates.label}</p>
      <div class="days">
        ${this.#day("from", dates.fromLabel, dates.from, busy)} ${this.#day("to", dates.toLabel, dates.to, busy)}
      </div>
      <div class="chips">
        ${repeat(
          dates.presets,
          (preset) => preset.days,
          (preset) =>
            html`<mc-filter-chip
              hug
              data-stop=${`remove:older:${preset.days}`}
              data-key=${`remove:older:${preset.days}`}
              .label=${preset.label}
              ?selected=${preset.selected}
              ?disabled=${busy}
              @mc-activate=${(event: Event) => {
                event.stopPropagation();
                this.emit({ type: "remove-older", days: preset.days });
              }}
            ></mc-filter-chip>`,
        )}
      </div>
    </div>`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<mc-dialog
      .heading=${m.heading}
      .width=${m.mode === "many" ? 640 : 520}
      tone="ink"
      alert
      .locked=${m.busy}
      @mc-dialog-dismiss=${() => this.emit({ type: "remove-cancel" })}
      @mc-dialog-tab=${(event: Event) => event.preventDefault()}
    >
      <p class="sentence">${m.body}</p>
      ${m.groups.map((group) => this.#group(group, m.busy))} ${m.dates ? this.#dates(m.dates, m.busy) : nothing}
      ${m.error ? html`<p class="error" role="alert">${m.error}</p>` : nothing}
      ${
        // In the footer, beside the buttons: on a small screen the body scrolls, and the count the buttons act on stays in view.
        m.mode === "many" ? html`<p slot="footer" class="preview" aria-live="polite">${m.preview}</p>` : nothing
      }
      <mc-button-row slot="footer" class="buttons">
        <mc-button
          kind="secondary"
          data-stop="remove:cancel"
          data-key="remove:cancel"
          ?disabled=${m.busy}
          .label=${m.cancelLabel}
          @mc-press=${(event: Event) => {
            event.stopPropagation();
            this.emit({ type: "remove-cancel" });
          }}
        ></mc-button>
        <mc-button
          kind="primary"
          data-stop="remove:confirm"
          data-key="remove:confirm"
          ?disabled=${m.confirmDisabled}
          .label=${m.confirmLabel}
          @mc-press=${(event: Event) => {
            event.stopPropagation();
            this.emit({ type: "remove-confirm" });
          }}
        ></mc-button>
      </mc-button-row>
    </mc-dialog>`;
  }
}
