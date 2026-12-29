import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { CardWatchController } from "@mc/ui";
import { McInspectChipsStyles } from "./mc-inspect-chips.styles.js";
import type { InspectChipInput, InspectChipRowInput } from "../shared/inspect.types.js";

/**
 * # Inspect chips
 * A labelled, wrapping row of outlined chips: a card's keywords (a tap opens Rules reference at that term), its traits
 * (plain words in a box) or the cards attached to it (a tap opens that card in place; a card named by id, a linked
 * card, also opens the hover popover). Each pressable chip is an `mc-chip` that raises `mc-pressed` with its action, a focus stop `chip:<kind>:<id>`.
 *
 * @element mc-inspect-chips
 * @prop row - `InspectChipRowInput`.
 * @fires mc-pressed - A chip's press, `{ type: "keyword" | "card", id }`.
 */
export class McInspectChips extends LitElement {
  static override styles = McInspectChipsStyles;

  static override properties: PropertyDeclarations = { row: { attribute: false } };

  declare row: InspectChipRowInput | null;

  constructor() {
    super();
    // A chip that names a card by id (`data-card`) opens the card hover popover under a mouse.
    new CardWatchController(this, "[data-card]", (chip) => {
      const cardId = chip.dataset.card;
      if (!cardId) return null;
      const { face, side, stage, showsSide } = chip.dataset;
      const sideIndex = showsSide ?? side;
      if (sideIndex !== undefined)
        return {
          cardId,
          face: { kind: "villainStage", sideIndex: Number(sideIndex), stageIndex: Number(stage ?? 0) },
        };
      return face === "flipSide" || face === "alterEgo" ? { cardId, face: { kind: face } } : { cardId };
    });
    this.row = null;
  }

  /**
   * A hold or right-click on a card in play does what its press does, opening the one in play: left to bubble it would
   * open the printed card.
   */
  #pressOnHold(action: NonNullable<InspectChipInput["action"]>) {
    return (event: Event): void => {
      event.stopPropagation();
      this.dispatchEvent(new CustomEvent("mc-pressed", { detail: action, bubbles: true, composed: true }));
    };
  }

  override render() {
    const row = this.row;
    if (!row || row.chips.length === 0) return nothing;
    // One card can have a chip for each of its sides, so the side is part of a chip's key.
    const keyOf = (action: NonNullable<InspectChipInput["action"]>): string =>
      `chip:${action.type}:${action.id}${action.face ? `:${action.face}` : ""}${
        action.side === undefined ? "" : `:side${action.side}`
      }`;
    return html`${row.heading ? html`<h4 class="heading">${row.heading}</h4>` : nothing}
      <div class="chips">
        ${repeat(
          row.chips,
          (chip) => (chip.action ? keyOf(chip.action) : `plain:${chip.text}`),
          (chip) =>
            chip.action
              ? html`<mc-chip
                  class="chip"
                  data-stop=${keyOf(chip.action)}
                  data-card=${chip.hover?.cardId ?? (chip.action.type === "cardId" ? chip.action.id : nothing)}
                  data-face=${chip.hover?.face ?? chip.action.face ?? nothing}
                  data-side=${chip.action.side ?? nothing}
                  data-shows-side=${chip.hover?.stage?.sideIndex ?? chip.action.shows?.sideIndex ?? nothing}
                  data-stage=${chip.hover?.stage?.stageIndex ?? chip.action.shows?.stageIndex ?? nothing}
                  ?data-pictured=${Boolean(chip.picture)}
                  .picture=${chip.picture ?? null}
                  .label=${chip.text}
                  .action=${chip.action}
                  @mc-card-inspect=${chip.action.type === "card" ? this.#pressOnHold(chip.action) : nothing}
                ></mc-chip>`
              : html`<span class="chip plain">${chip.text}</span>`,
        )}
      </div>`;
  }
}
