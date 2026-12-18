import { html, nothing, type PropertyDeclarations } from "lit";
import "../mc-seats-part/mc-seats-part.js";
import { ThemeStyles } from "@mc/ui";
import { SeatsElement } from "../SeatsElement.js";
import type { TinkererChoice, TinkererSheetModel } from "../seats.types.js";
import { McTinkererSheetStyles } from "./mc-tinkerer-sheet.styles.js";

/**
 * # Tinkerer: the roll seated nothing
 * The sheet Take your seats raises when Random, under the Tinkerer setting (#1558), rolled a hero and aspects it could not
 * seat (no deck for them, or one that can't take the seat), or when a deck built or imported for the seat can't take it:
 * the title, what was rolled (in words and as aspect stamps), an optional note, the model's choices (the first one
 * primary), and a Back under them. Like Pick a deck it is a sheet: a scrim covers the whole screen under it, and a tap on
 * the scrim closes it and presses nothing beneath. Escape closes it too. It decides nothing: the scene seats, edits,
 * builds, imports or rolls again.
 *
 * Needs `@mc/ui` defined (`mc-button`, `mc-aspect-stamps`). Focus stops: `tinkerer-<choice>` for each choice, then
 * `tinkerer-close`.
 *
 * @element mc-tinkerer-sheet
 * @prop model - The sheet (`TinkererSheetModel`); null draws nothing.
 * @fires mc-seats - `{ type: "tinkerer", choice }`: one of the model's choices, or `close` (Back, the scrim, Escape).
 */
export class McTinkererSheet extends SeatsElement {
  static override styles = [ThemeStyles, McTinkererSheetStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: TinkererSheetModel | null;

  constructor() {
    super();
    this.model = null;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.addEventListener("keydown", this.#onKey);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.removeEventListener("keydown", this.#onKey);
  }

  #onKey = (event: KeyboardEvent): void => {
    if (event.key !== "Escape") return;
    event.stopPropagation();
    this.emit({ type: "tinkerer", choice: "close" });
  };

  #button(choice: TinkererChoice, label: string, kind: "primary" | "secondary") {
    return html`<mc-button
      class=${choice}
      kind=${kind}
      label=${label}
      data-stop=${`tinkerer-${choice}`}
      @mc-press=${(event: Event) => {
        event.stopPropagation();
        this.emit({ type: "tinkerer", choice });
      }}
    ></mc-button>`;
  }

  override render() {
    const sheet = this.model;
    if (!sheet) return nothing;
    return html`<mc-seats-part .action=${{ type: "tinkerer", choice: "close" }}
        ><div class="scrim"></div
      ></mc-seats-part>
      <section class="box" role="dialog" aria-modal="true" aria-label=${sheet.title}>
        <h2 class="title">${sheet.title}</h2>
        <mc-aspect-stamps class="stamps" .stamps=${sheet.stamps}></mc-aspect-stamps>
        <p class="message">${sheet.message}</p>
        ${sheet.note ? html`<p class="note">${sheet.note}</p>` : nothing}
        <div class="choices">
          ${sheet.choices.map((one, at) => this.#button(one.choice, one.label, at === 0 ? "primary" : "secondary"))}
        </div>
        ${this.#button("close", sheet.backLabel, "secondary")}
      </section>`;
  }
}
