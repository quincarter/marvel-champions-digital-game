import { ThemeStyles, type PressDetail } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { accountEvent, type AccountEventDetail } from "../shared/account-events.types.js";
import type { AccountGamePickModel } from "../shared/account-models.types.js";
import { McAccountGamePickStyles } from "./mc-account-game-pick.styles.js";

/**
 * # Account: choose games
 * A save file's games as a checklist that scrolls between a fixed head (Select all, Select none) and foot (Add, Cancel),
 * so no button sits over the scrolling rows. A game already here is shown, unticked and inert. Stops: `pick-all`,
 * `pick-none`, `pick:<id>`, `pick-add`, `pick-cancel`.
 *
 * Needs `@mc/ui` defined (`mc-button`, `mc-check-row`).
 *
 * @element mc-account-game-pick
 * @prop model - `AccountGamePickModel`.
 * @fires mc-account - `pick-toggle`, `pick-all`, `pick-add` and `pick-cancel`.
 */
export class McAccountGamePick extends LitElement {
  static override styles = [ThemeStyles, McAccountGamePickStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: AccountGamePickModel | null;

  constructor() {
    super();
    this.model = null;
  }

  /** The list's scrolling box (the stick and the Page keys move it). */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".list");
  }

  #say(detail: AccountEventDetail): void {
    if (!this.model?.busy) this.dispatchEvent(accountEvent(detail));
  }

  #button(stop: string, label: string, detail: AccountEventDetail, disabled = false, kind = "secondary") {
    const off = disabled || (this.model?.busy ?? false);
    return html`<mc-button
      data-stop=${stop}
      kind=${kind}
      .label=${label}
      ?disabled=${off}
      @mc-press=${(event: Event) => {
        event.stopPropagation();
        if (!off) this.#say(detail);
      }}
    ></mc-button>`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<div class="head">
        <h2>${m.heading}</h2>
        <div class="buttons">
          ${this.#button("pick-all", m.all, { type: "pick-all", all: true })}
          ${this.#button("pick-none", m.none, { type: "pick-all", all: false })}
        </div>
        <p class="note">${m.note}</p>
      </div>
      <div
        class="list"
        tabindex="-1"
        @mc-pressed=${(event: CustomEvent<PressDetail>) => {
          event.stopPropagation();
          this.#say({ type: "pick-toggle", id: event.detail.action as string });
        }}
      >
        ${repeat(
          m.rows,
          (row) => row.id,
          // A row that can't be picked is no focus stop.
          (row) =>
            html`<mc-check-row
              data-id=${row.id}
              .stop=${row.here ? "" : `pick:${row.id}`}
              .action=${row.id}
              .name=${row.name}
              .meta=${row.meta}
              ?checked=${row.checked}
              ?disabled=${row.here || m.busy}
              wrap
            ></mc-check-row>`,
        )}
      </div>
      <p class="status" role="status" data-tone=${m.status?.tone ?? "info"}>${m.status?.text ?? nothing}</p>
      <div class="buttons foot">
        ${this.#button("pick-add", m.add.label, { type: "pick-add" }, m.add.disabled, "primary")}
        ${this.#button("pick-cancel", m.cancel, { type: "pick-cancel" })}
      </div>`;
  }
}
