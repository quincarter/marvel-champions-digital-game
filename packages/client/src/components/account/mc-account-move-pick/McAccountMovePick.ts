import { ThemeStyles, type PressDetail } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { accountEvent, type AccountEventDetail } from "../shared/account-events.types.js";
import type { AccountMoveButton, AccountMovePickModel } from "../shared/account-move.types.js";
import { McAccountMovePickStyles } from "./mc-account-move-pick.styles.js";

/**
 * # Account: choose what moves
 * The platform, device and date filters (over the games), then games, campaigns and decks to tick, "Select all shown"
 * and "Select none", the count chosen and Continue. The whole page scrolls; every control takes a tap, never a swipe's
 * lift. Stops: `move-filter:<group>:<value>`, `move-older:<days>`, `move-from`, `move-to`, `move:select-all`,
 * `move:select-none`, `move-item:<key>`, `move:next`, `move:back`.
 *
 * Needs `@mc/ui` defined (`mc-button`, `mc-check-row`, `mc-filter-chip`).
 *
 * @element mc-account-move-pick
 * @prop model - `AccountMovePickModel`.
 * @fires mc-account - `move`, `move-toggle`, `move-filter`, `move-older` and `move-day`.
 */
export class McAccountMovePick extends LitElement {
  static override styles = [ThemeStyles, McAccountMovePickStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: AccountMovePickModel | null;

  constructor() {
    super();
    this.model = null;
  }

  #say(detail: AccountEventDetail): void {
    this.dispatchEvent(accountEvent(detail));
  }

  #button(button: AccountMoveButton): TemplateResult {
    return html`<mc-button
      data-stop=${`move:${button.action}`}
      kind=${button.primary ? "primary" : "secondary"}
      wrap
      .label=${button.label}
      ?disabled=${button.disabled ?? false}
      @mc-press=${(event: Event) => {
        event.stopPropagation();
        if (!button.disabled) this.#say({ type: "move", action: button.action });
      }}
    ></mc-button>`;
  }

  #chip(stop: string, label: string, selected: boolean, detail: AccountEventDetail, count?: number): TemplateResult {
    return html`<mc-filter-chip
      hug
      ?count-always=${count !== undefined}
      data-stop=${stop}
      data-key=${stop}
      .label=${label}
      .count=${count}
      .value=${stop}
      ?selected=${selected}
      @mc-activate=${(event: Event) => {
        event.stopPropagation();
        this.#say(detail);
      }}
    ></mc-filter-chip>`;
  }

  #day(edge: "from" | "to", label: string, value: string): TemplateResult {
    return html`<label class="day"
      >${label}
      <input
        type="date"
        data-stop=${`move-${edge}`}
        .value=${value}
        @change=${(event: Event) =>
          this.#say({ type: "move-day", edge, day: (event.target as HTMLInputElement).value })}
      />
    </label>`;
  }

  #filters(m: AccountMovePickModel): TemplateResult {
    const dates = m.dates;
    return html`${m.groups.map(
      (group) =>
        html`<div class="group">
          <p class="label">${group.label}</p>
          <div class="chips">
            ${group.chips.map((chip) =>
              this.#chip(
                `move-filter:${group.id}:${chip.value}`,
                chip.label,
                chip.selected,
                { type: "move-filter", group: group.id, value: chip.value },
                chip.count,
              ),
            )}
          </div>
        </div>`,
    )}
    ${
      dates
        ? html`<div class="group">
            <p class="label">${dates.label}</p>
            <div class="days">
              ${this.#day("from", dates.fromLabel, dates.from)} ${this.#day("to", dates.toLabel, dates.to)}
            </div>
            <div class="chips">
              ${dates.presets.map((preset) =>
                this.#chip(`move-older:${preset.days}`, preset.label, preset.selected, {
                  type: "move-older",
                  days: preset.days,
                }),
              )}
            </div>
          </div>`
        : nothing
    }`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<h2>${m.heading}</h2>
      <p>${m.note}</p>
      ${
        m.loading
          ? html`<p role="status">${m.loading}</p>`
          : html`${this.#filters(m)}
              <div class="select">
                ${this.#button({ action: "select-all", label: m.selectAll })}
                ${this.#button({ action: "select-none", label: m.selectNone })}
              </div>
              ${m.sections.map(
                (section) =>
                  html`<h3>${section.heading}</h3>
                    ${section.rows.length ? nothing : html`<p>${section.empty}</p>`}
                    <div
                      class="rows"
                      @mc-pressed=${(event: CustomEvent<PressDetail>) => {
                        event.stopPropagation();
                        this.#say({ type: "move-toggle", key: event.detail.action as string });
                      }}
                    >
                      ${repeat(
                        section.rows,
                        (row) => row.key,
                        (row) =>
                          html`<mc-check-row
                            data-key=${row.key}
                            .stop=${row.locked ? "" : `move-item:${row.key}`}
                            .action=${row.key}
                            .name=${row.name}
                            .meta=${row.meta}
                            ?checked=${row.checked}
                            ?locked=${row.locked}
                            wrap
                          ></mc-check-row>`,
                      )}
                    </div>`,
              )}`
      }
      <p class="count" role="status">${m.count}</p>
      <p class="status" role="status" data-tone=${m.status?.tone ?? "info"}>${m.status?.text ?? nothing}</p>
      <div class="foot">${this.#button(m.next)} ${this.#button({ action: "back", label: m.cancel })}</div>`;
  }
}
