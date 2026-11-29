import { html, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import type { McSettingsRow } from "@mc/ui";
import type { PauseChoiceInput, PauseSwitchInput, PauseTableInput } from "../pause.types.js";
import { PauseElement } from "../shared/PauseElement.js";
import { McPauseTableStyles } from "./mc-pause-table.styles.js";

/**
 * # Pause Table and Guide
 * The phone's inline settings: "Stop tutorial" and "Turn guide off" during a guided run, then Table (the card size and a
 * switch per quick setting), then Guide (the level as three tiles and a switch or door per row). Every row is a focus stop;
 * a press raises `mc-pause`. The page scrolls it.
 *
 * Focus stops: `guide-stop-tutorial`, `guide-turn-guide-off`, `table:card-size:<size>`, `table:<row>`,
 * `guide:guide-level:<level>`, `guide:<row>`.
 *
 * @element mc-pause-table
 * @prop input - The groups (`PauseTableInput`).
 * @fires mc-pause - `card-size`, `table`, `guide-level`, `guide`, or `{ type: "menu" }` for the guided run's buttons.
 */
export class McPauseTable extends PauseElement {
  static override styles = McPauseTableStyles;

  static override properties: PropertyDeclarations = {
    input: { attribute: false },
  };

  declare input: PauseTableInput | null;

  constructor() {
    super();
    this.input = null;
  }

  #choice(choice: PauseChoiceInput, caption?: string): McSettingsRow {
    return {
      kind: "choice",
      id: choice.id,
      ...(caption ? { caption } : {}),
      look: choice.look,
      options: choice.options,
    };
  }

  #switch(r: PauseSwitchInput): McSettingsRow {
    return {
      kind: "switch",
      id: r.id,
      stop: r.stop,
      title: r.title,
      detail: r.detail,
      state: r.state,
      on: r.on,
      unavailable: r.unavailable,
      action: r.action,
    };
  }

  override render() {
    const input = this.input;
    if (!input) return nothing;
    const rows: McSettingsRow[] = [
      ...input.guideRun.map((button): McSettingsRow => ({ kind: "slot", id: `run:${button.id}`, name: button.id })),
      { kind: "heading", id: "heading:table", text: input.tableHeading },
      this.#choice(input.cardSize, input.cardSize.title),
      ...input.rows.map((r) => this.#switch(r)),
      { kind: "heading", id: "heading:guide", text: input.guideHeading },
      ...(input.level ? [this.#choice(input.level)] : []),
      ...input.guideRows.map((r) => this.#switch(r)),
    ];
    return html`<mc-settings-list .rows=${rows}>
      ${repeat(
        input.guideRun,
        (button) => button.id,
        (button) =>
          html`<div class="run" slot=${button.id}>
            <mc-button
              kind="secondary"
              plain
              data-stop=${button.id}
              .label=${button.label}
              @mc-press=${() => this.emit({ type: "menu", id: button.id })}
            ></mc-button>
          </div>`,
      )}
    </mc-settings-list>`;
  }
}
