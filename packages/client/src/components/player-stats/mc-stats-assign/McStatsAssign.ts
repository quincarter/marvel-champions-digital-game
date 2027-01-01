import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { statsEvent, type StatsEventDetail } from "../shared/stats-events.types.js";
import { McStatsAssignStyles } from "./mc-stats-assign.styles.js";
import type { McStatsAssignProps, StatsAssignModel } from "./mc-stats-assign.types.js";

/**
 * # Stats assign
 * "These games belong to a deck" (#1827): an `mc-dialog` over Your stats, first with a button for each saved deck of
 * the same hero, then with the question about the one picked. It only says what was pressed; the screen moves the games.
 * Focus stops: `assign-to:<deckKey>`, `assign:confirm`, `assign:back`, `assign:cancel`.
 *
 * @element mc-stats-assign
 * @prop model - What to ask (`StatsAssignModel`).
 * @fires mc-player-stats - `assign-pick`, `assign-confirm`, `assign` (Back) or `assign-cancel`.
 */
export class McStatsAssign extends LitElement implements McStatsAssignProps {
  static override styles = McStatsAssignStyles;

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: StatsAssignModel | null;

  constructor() {
    super();
    this.model = null;
  }

  /** The dialog's scrolling body: the pad's stick and paging move it. */
  get scroller(): HTMLElement | null {
    return (
      this.renderRoot.querySelector<HTMLElement & { scroller?: HTMLElement | null }>("mc-dialog")?.scroller ?? null
    );
  }

  #button(stop: string, label: string, detail: StatsEventDetail, kind: "primary" | "secondary" = "secondary") {
    return html`<mc-button
      kind=${kind}
      wrap
      grow
      data-stop=${stop}
      .label=${label}
      @mc-press=${(event: Event) => {
        event.stopPropagation();
        this.dispatchEvent(statsEvent(detail));
      }}
    ></mc-button>`;
  }

  override render() {
    const model = this.model;
    if (!model) return nothing;
    const { confirm } = model;
    return html`<mc-dialog
      .heading=${model.heading}
      @mc-dialog-dismiss=${(event: Event) => {
        event.stopPropagation();
        this.dispatchEvent(statsEvent({ type: "assign-cancel" }));
      }}
    >
      <div class="content">
        ${model.failed && !confirm ? html`<p role="alert">${model.intro}</p>` : html`<p>${model.intro}</p>`}
        ${
          confirm
            ? html`<p>${confirm.text}</p>
                ${
                  !confirm.note
                    ? nothing
                    : model.failed
                      ? html`<p class="note" role="alert">${confirm.note}</p>`
                      : html`<p class="note">${confirm.note}</p>`
                }`
            : repeat(
                model.choices,
                (choice) => choice.deckKey,
                (choice) =>
                  this.#button(`assign-to:${choice.deckKey}`, choice.label, {
                    type: "assign-pick",
                    deckKey: choice.deckKey,
                  }),
              )
        }
      </div>
      <div slot="footer" class="footer">
        ${this.#button("assign:cancel", model.cancel, { type: "assign-cancel" })}
        ${
          confirm
            ? html`${this.#button("assign:back", confirm.back, { type: "assign", deckKey: confirm.from })}
              ${this.#button("assign:confirm", confirm.label, { type: "assign-confirm" }, "primary")}`
            : nothing
        }
      </div>
    </mc-dialog>`;
  }
}
