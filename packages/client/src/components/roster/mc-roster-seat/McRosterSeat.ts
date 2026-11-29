import { html, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { McPress, ThemeStyles, fitTextWithin } from "@mc/ui";
import type { RosterEvent, RosterSeatModel } from "../roster.types.js";
import { McRosterSeatStyles } from "./mc-roster-seat.styles.js";

/**
 * # Roster seat
 * A seat card. Filled: the hero's picture (a card picture: the mouse over it opens the card hover popover, the press owns the
 * hold) with the seat number at its corner, the Team-Up tag a phone puts on a paired card, and the footer: the hero in Bangers, a
 * saved deck's own name, the aspects and ILLEGAL in words when the deck is not legal. A card too short for all three lines keeps
 * the deck name and drops the aspects. Empty: a dashed frame that says "+ Seat #3". Its stop is `seat-N`.
 *
 * @element mc-roster-seat
 * @prop model - `RosterSeatModel`.
 * @fires mc-pressed - `PressDetail` whose `action` is `{ type: "seat", number }` and, for a hold, `{ type: "inspect", cardId }`.
 */
export class McRosterSeat extends McPress {
  static override styles = [ThemeStyles, McRosterSeatStyles];

  static override properties: PropertyDeclarations = {
    ...McPress.properties,
    model: { attribute: false },
  };

  declare model: RosterSeatModel | null;

  constructor() {
    super();
    this.model = null;
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (!changed.has("model")) return;
    const m = this.model;
    this.stop = m?.stop ?? "";
    this.action = m ? ({ type: "seat", number: m.number } satisfies RosterEvent) : null;
    this.holdAction = m && !m.empty ? ({ type: "inspect", cardId: m.cardId } satisfies RosterEvent) : null;
    this.setAttribute("aria-label", m ? (m.empty ? m.emptyLabel : `#${m.number} ${m.name}`) : "");
    this.toggleAttribute("empty", m?.empty ?? false);
    this.toggleAttribute("named", !!m?.deckName);
  }

  protected override updated(): void {
    fitTextWithin(this.renderRoot);
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    if (m.empty) return html`<span class="empty">${m.emptyLabel.toLocaleUpperCase()}</span>`;
    return html`<div class="art">
        <mc-card-art hover-only card-id=${m.cardId} .picture=${m.picture} ground="parchment" .frame=${0}></mc-card-art>
        <span class="num">${`#${m.number}`}</span>
        ${m.teamUp ? html`<span class="team">${m.teamUp.toLocaleUpperCase()}</span>` : nothing}
      </div>
      <div class="foot">
        <div class="line">
          <span class="name" data-fit>${m.name.toLocaleUpperCase()}</span>
          ${m.illegal ? html`<span class="illegal">${m.illegal.toLocaleUpperCase()}</span>` : nothing}
        </div>
        ${m.deckName ? html`<span class="deck">${m.deckName}</span>` : nothing}
        <span class="aspects">${m.aspects.toLocaleUpperCase()}</span>
      </div>`;
  }
}
