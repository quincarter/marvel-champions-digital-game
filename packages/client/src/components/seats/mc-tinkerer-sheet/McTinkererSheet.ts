import { html, nothing, type PropertyDeclarations } from "lit";
import "../mc-seats-part/mc-seats-part.js";
import { ThemeStyles } from "@mc/ui";
import { SeatsElement } from "../SeatsElement.js";
import type { TinkererChoice, TinkererSheetModel } from "../seats.types.js";
import { McTinkererSheetStyles } from "./mc-tinkerer-sheet.styles.js";

/**
 * # Tinkerer: no deck for the roll
 * The sheet Take your seats raises when Random, under the Tinkerer setting (#1558), rolled a hero and aspects the player has
 * no deck for: the title, what was rolled (in words and as aspect stamps), and Create deck, Import deck and Reroll, with a
 * Back under them. Like Pick a deck it is a sheet: a scrim covers the whole screen under it, and a tap on the scrim closes it
 * and presses nothing beneath. Escape closes it too. It decides nothing: the scene builds, imports or rolls again.
 *
 * Needs `@mc/ui` defined (`mc-button`, `mc-aspect-stamps`). Focus stops: `tinkerer-create`, `tinkerer-import`,
 * `tinkerer-reroll`, `tinkerer-close`.
 *
 * @element mc-tinkerer-sheet
 * @prop model - The sheet (`TinkererSheetModel`); null draws nothing.
 * @fires mc-seats - `{ type: "tinkerer", choice }`: `create`, `import`, `reroll`, or `close` (Back, the scrim, Escape).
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
        <div class="choices">
          ${this.#button("create", sheet.createLabel, "primary")}
          ${this.#button("import", sheet.importLabel, "secondary")}
          ${this.#button("reroll", sheet.rerollLabel, "secondary")}
        </div>
        ${this.#button("close", sheet.backLabel, "secondary")}
      </section>`;
  }
}
