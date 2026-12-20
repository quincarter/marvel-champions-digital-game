import { html, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import type { PauseRoomInput, PauseRoomRowInput } from "../pause.types.js";
import { PauseElement } from "../shared/PauseElement.js";
import { McPauseRoomStyles } from "./mc-pause-room.styles.js";

/**
 * # Pause Room
 * The host's room controls in Pause (#884), shown only to the host of a room that offers hand-over: the co-host picker (who
 * takes over, in what order, if the host leaves) and Hand over hosting (pick a seated player, then confirm). Every row and
 * answer is a focus stop; a press raises `mc-pause` as `{ type: "room-host", id }`. The confirm opens under the rows once a
 * player is picked, so no control sits over another.
 *
 * The Ready check row (#1490) leads the section when the room offers it, and stands alone in a room without hand-over.
 *
 * The People group (#1598) lists each person the host may remove, one stop `remove-person:<id>` each; its press raises
 * `{ type: "room-host", id: "remove:<id>" }` and Pause asks to confirm.
 *
 * Focus stops: `room:ready`, `remove-person:<id>`, `room:cohost:<seat>`, `room:handover:<seat>`, `room:handover-yes`, `room:handover-cancel`.
 *
 * @element mc-pause-room
 * @prop input - The groups (`PauseRoomInput`).
 * @prop tone - `paper` (the wide pane) or `ink` (the phone sheet), for the buttons' kind.
 * @fires mc-pause - `{ type: "room-host", id }`.
 */
export class McPauseRoom extends PauseElement {
  static override styles = McPauseRoomStyles;

  static override properties: PropertyDeclarations = {
    input: { attribute: false },
    tone: { type: String, reflect: true },
  };

  declare input: PauseRoomInput | null;
  declare tone: "paper" | "ink";

  constructor() {
    super();
    this.input = null;
    this.tone = "paper";
  }

  #rows(rows: readonly PauseRoomRowInput[]) {
    const kind = this.tone === "ink" ? "onInk" : "secondary";
    return html`<div class="rows">
      ${repeat(
        rows,
        (row) => row.stop,
        (row) =>
          html`<mc-button
            row
            plain
            kind=${kind}
            data-stop=${row.stop}
            .label=${row.title}
            .subtitle=${row.detail}
            ?selected=${row.selected}
            ?disabled=${row.disabled}
            @mc-press=${() => this.emit(row.action)}
          ></mc-button>`,
      )}
    </div>`;
  }

  override render() {
    const input = this.input;
    if (!input) return nothing;
    const { coHosts, handOver } = input;
    const kind = this.tone === "ink" ? "onInk" : "secondary";
    const confirm = handOver.confirm;
    const ready = input.ready ?? null;
    const readySection = ready
      ? html`<section class="ready">
          <p class="label">${ready.heading}</p>
          <p class="note">${ready.note}</p>
          ${this.#rows([ready.row])}
        </section>`
      : nothing;
    const people = input.people && input.people.rows.length > 0 ? input.people : null;
    const peopleSection = people
      ? html`<section class="people">
          <p class="label">${people.heading}</p>
          ${this.#rows(people.rows)}
        </section>`
      : nothing;
    if (input.hosting === false) return html`${readySection}${peopleSection}`;
    return html`${readySection}${peopleSection}
      <section class="co-hosts">
        <p class="label">${coHosts.heading}</p>
        <p class="note">${coHosts.note}</p>
        ${this.#rows(coHosts.rows)}
      </section>
      <section class="hand-over">
        <p class="label">${handOver.heading}</p>
        <p class=${handOver.busy ? "note busy" : "note"}>${handOver.note}</p>
        ${this.#rows(handOver.rows)}
        ${
          confirm
            ? html`<div class="confirm" role="alertdialog" aria-label=${confirm.title}>
                <p class="title">${confirm.title}</p>
                <p class="body">${confirm.body}</p>
                <div class="answers">
                  <mc-button
                    kind="primary"
                    plain
                    data-stop=${confirm.yes.stop}
                    .label=${confirm.yes.label}
                    @mc-press=${() => this.emit(confirm.yes.action)}
                  ></mc-button>
                  <mc-button
                    kind=${kind}
                    plain
                    data-stop=${confirm.cancel.stop}
                    .label=${confirm.cancel.label}
                    @mc-press=${() => this.emit(confirm.cancel.action)}
                  ></mc-button>
                </div>
              </div>`
            : nothing
        }
      </section>`;
  }
}
