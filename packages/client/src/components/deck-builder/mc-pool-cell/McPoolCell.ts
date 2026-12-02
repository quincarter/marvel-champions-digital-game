import { html, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import { BuilderElement } from "../shared/BuilderElement.js";
import "../mc-copy-buttons/mc-copy-buttons.js";
import { McPoolCellStyles } from "./mc-pool-cell.styles.js";
import type { PoolCardModel } from "./mc-pool-cell.types.js";

/**
 * # Pool cell
 * One card of Card view: the shared `mc-pool-card` (the scan with a cost pip, its name and caption) with a -, copies, +
 * strip under it. A tap on the picture or the caption opens Inspect (a hold or a right-click does too, and a mouse over
 * the picture opens the card popover); a card with copies in the deck wears a heavier red frame, so the state is the
 * frame and the count, never colour alone. A search match of an aspect the deck did not choose is dimmed with a dashed
 * frame.
 *
 * The cell is the `card:<id>` stop: Enter adds a copy (as its "+" does, and the scene refuses what the "+" refuses), Inspect
 * opens the card. The cell's box is the whole grid slot.
 *
 * @element mc-pool-cell
 * @prop model - The card (`PoolCardModel`).
 * @fires mc-deck-builder - `open`, `add`, `remove`.
 */
export class McPoolCell extends BuilderElement {
  static override styles = [ThemeStyles, McPoolCellStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    framed: { type: Boolean, reflect: true },
    dimmed: { type: Boolean, reflect: true },
    stop: { type: String, reflect: true, attribute: "data-stop" },
  };

  declare model: PoolCardModel | null;
  declare framed: boolean;
  declare dimmed: boolean;
  declare stop: string;

  constructor() {
    super();
    this.model = null;
    this.framed = false;
    this.dimmed = false;
    this.stop = "";
  }

  protected override willUpdate(): void {
    this.stop = this.model ? `card:${this.model.cardId}` : "";
    this.framed = (this.model?.quantity ?? 0) > 0;
    this.dimmed = this.model?.outside ?? false;
  }

  /** The route's Enter: one more copy. */
  override click(): void {
    if (this.model) this.emit({ type: "add", cardId: this.model.cardId });
  }

  /** The route's Inspect. */
  inspect(): void {
    if (this.model) this.emit({ type: "open", cardId: this.model.cardId, face: this.model.face });
  }

  /** A tap on the card's face (the shared card raises `mc-pressed`): opens Inspect. */
  readonly #pressed = (event: Event): void => {
    event.stopPropagation();
    this.inspect();
  };

  override render() {
    const model = this.model;
    if (!model) return nothing;
    return html`<mc-pool-card
      variant="boxed"
      card-id=${model.cardId}
      .picture=${model.picture}
      .face=${model.face ? { kind: "flipSide" } : undefined}
      .cost=${model.cost}
      cost-color=${model.costBadge?.color ?? ""}
      cost-ink=${model.costBadge?.ink ?? ""}
      .titleText=${model.title}
      .caption=${model.caption}
      .strong=${model.captionStrong}
      .copies=${model.quantity}
      .dimmed=${model.outside ?? false}
      @mc-pressed=${this.#pressed}
    >
      <mc-copy-buttons
        slot="controls"
        .model=${{ cardId: model.cardId, minus: model.minus, plus: model.plus }}
        .quantity=${model.quantity}
      ></mc-copy-buttons>
    </mc-pool-card>`;
  }
}
