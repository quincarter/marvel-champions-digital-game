import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles, type McDialog } from "@mc/ui";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { epicAnswers } from "../../../components/epic/epic-answers.js";
import { type EpicButtonModel, type EpicEvent, type EpicSheetModel } from "../../../components/epic/epic.types.js";
import { EPIC_FEATURE } from "../../../components/epic/epic.feature.js";
import { McEpicSheetStyles } from "./mc-epic-sheet.styles.js";

/**
 * # Epic Multiplayer's sheet
 * One overlay with the pickers the lobby and the board need, as an `mc-dialog` over whichever screen opened it (which stays
 * shown under its scrim): `tables` (the cards in other tables my table may attack or thwart, `mc-answer-row` in its card look, then every
 * table with its status, `mc-answer-row`), `rename` (a table's name, in a real field) and `host` (who hosts a table). The
 * list scrolls natively and every control is a tap (a swipe never presses one: issue #227). Nothing is decided here: each press
 * is the one `mc-epic` event. A tap on the scrim leaves without applying a rename.
 *
 * Needs `@mc/ui` defined. Focus stops: the rows' stable `row:<command>:<id>` keys, `rename-field` and `done`.
 *
 * @element mc-epic-sheet
 * @prop model - The sheet (`EpicSheetModel`); null draws nothing.
 * @fires mc-epic - `EpicEvent`.
 */
export class McEpicSheet extends LitElement {
  static override styles = [ThemeStyles, McEpicSheetStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: EpicSheetModel | null;
  readonly #relay = new FeatureRelay<EpicEvent>(this, EPIC_FEATURE);

  constructor() {
    super();
    this.model = null;
  }

  /** The list's scrolling box, for the pad's stick and paging. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<McDialog>("mc-dialog")?.scroller ?? null;
  }

  #chip(button: EpicButtonModel) {
    return html`<mc-chip
      class="wide"
      data-stop=${button.stop}
      .label=${button.label}
      ?selected=${button.look === "primary"}
      ?disabled=${button.disabled === true}
      .action=${button.action}
    ></mc-chip>`;
  }

  #close = (event: Event): void => {
    event.stopPropagation();
    this.#relay.say({ type: "close" });
  };

  #tables(m: EpicSheetModel) {
    return html`${
      m.reach
        ? html`<h3 class="heading">${m.reach.heading}</h3>
            ${m.reach.none === null ? nothing : html`<p class="none">${m.reach.none}</p>`}
            ${m.reach.rows.map(
              (row) =>
                html`<mc-answer-row
                  look="card"
                  .heading=${row.name}
                  .detail=${row.tableName}
                  .note=${row.noHero ?? ""}
                  .picture=${row.picture}
                  .cardId=${row.cardId}
                  .answers=${epicAnswers(row.actions, true)}
                ></mc-answer-row>`,
            )}`
        : nothing
    }
    ${m.tables.map(
      (table) =>
        html`<mc-answer-row
          .heading=${table.status}
          .detail=${table.info}
          .answers=${epicAnswers(table.buttons, false)}
        ></mc-answer-row>`,
    )}
    ${m.note === null ? nothing : html`<p class="note">${m.note}</p>`}`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<mc-dialog
      .heading=${m.title}
      .width=${560}
      ?tall=${m.kind === "tables"}
      @mc-dialog-dismiss=${this.#close}
    >
      ${
        m.kind === "rename" && m.rename
          ? html`<mc-search-field
              class="field"
              data-stop="rename-field"
              .value=${m.rename.value}
              .placeholder=${m.rename.label}
              .maxLength=${40}
              .debounce=${0}
              .clearable=${false}
              keep-focus
            ></mc-search-field>`
          : m.kind === "host"
            ? html`${m.hostNobody === null ? nothing : html`<p class="none">${m.hostNobody}</p>`}
              ${m.people.map((person) => this.#chip(person))}`
            : this.#tables(m)
      }
      <mc-chip slot="footer" class="done" data-stop="done" .label=${m.doneLabel} .action=${{ type: "done" }}></mc-chip>
    </mc-dialog>`;
  }
}
