import type { PropertyDeclarations, PropertyValues } from "lit";
import { McPress } from "@mc/ui";
import { inspectOf, type BriefingCard } from "../briefing.types.js";

/**
 * A press that opens one card in Inspect and answers nothing: a tap and a hold (the pad Inspect) both carry the card's
 * `inspect` detail, from the one derivation (`inspectOf`), so every card picture and "Inspect" chip behaves the same.
 * With no `card` it presses nothing. A subclass draws it (`render`) and keeps its own stop.
 *
 * @prop card - The card it opens (with a `choice` that adds "Take this card" to Inspect).
 * @fires mc-pressed - `PressDetail` whose `action` is the inspect detail.
 */
export abstract class BriefingInspectPress extends McPress {
  static override properties: PropertyDeclarations = {
    ...McPress.properties,
    card: { attribute: false },
  };

  declare card: BriefingCard | null;

  constructor() {
    super();
    this.card = null;
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (changed.has("card")) {
      const detail = this.card ? inspectOf(this.card) : null;
      this.action = detail;
      this.holdAction = detail;
    }
  }
}
