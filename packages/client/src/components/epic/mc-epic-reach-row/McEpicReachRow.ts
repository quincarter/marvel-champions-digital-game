import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles, CardWatchController } from "@mc/ui";
import type { EpicReachModel } from "../epic.types.js";
import { McEpicReachRowStyles } from "./mc-epic-reach-row.styles.js";

/**
 * # Epic reach row
 * One card in another table that my table may attack or thwart: its picture (a mouse over it opens the card popover, a hold
 * inspects), its name with what is left on it, the table it is in, and one button per character the engine lists the power for
 * (or the words saying no hero can). The buttons are press controls: their `action` (a typed `mc-epic` detail) goes up as
 * `mc-pressed` for the sheet's relay.
 *
 * Needs `@mc/ui` defined (`mc-picture-tile`, `mc-chip`). Focus stops: each button's `row:remote:...` key.
 *
 * @element mc-epic-reach-row
 * @prop model - The card (`EpicReachModel`).
 */
export class McEpicReachRow extends LitElement {
  static override styles = [ThemeStyles, McEpicReachRowStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: EpicReachModel | null;

  constructor() {
    super();
    // Reconciles the picture by identity, so a render that drops and recreates it keeps its hover and Inspect.
    new CardWatchController(this, ".art", () =>
      this.model?.cardId ? { cardId: this.model.cardId, face: { kind: "front" } } : null,
    );
    this.model = null;
  }

  override render() {
    const row = this.model;
    if (!row) return nothing;
    return html`<div class="head">
        <div class="art"><mc-picture-tile .picture=${row.picture}></mc-picture-tile></div>
        <div class="words">
          <div class="name">${row.name}</div>
          <div class="table">${row.tableName}</div>
        </div>
      </div>
      ${row.noHero === null ? nothing : html`<p class="none">${row.noHero}</p>`}
      ${row.actions.map(
        (button) =>
          html`<mc-chip
            data-stop=${button.stop}
            .label=${button.label}
            ?selected=${button.look === "primary"}
            .action=${button.action}
          ></mc-chip>`,
      )}`;
  }
}
