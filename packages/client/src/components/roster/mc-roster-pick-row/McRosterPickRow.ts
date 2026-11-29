import { html, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { McPress, ThemeStyles, fitTextWithin } from "@mc/ui";
import type { RosterEvent, RosterPickRowModel } from "../roster.types.js";
import { McRosterPickRowStyles } from "./mc-roster-pick-row.styles.js";

/**
 * # Roster picker row
 * A deck row. The picture is a card picture (the mouse over it opens the card hover popover; this press owns the hold). A hero
 * that cannot be seated (locked, or already at another seat) is dimmed, says why in words where the source note goes, takes no
 * seating press, and can still be looked at (Inspect). Aspect badges say their name on their printed colour and wrap.
 *
 * @element mc-roster-pick-row
 * @prop model - `RosterPickRowModel`.
 * @fires mc-pressed - `PressDetail` whose `action` is `{ type: "pick", deckId }` and, for a hold, `{ type: "inspect", cardId }`.
 */
export class McRosterPickRow extends McPress {
  static override styles = [ThemeStyles, McRosterPickRowStyles];

  static override properties: PropertyDeclarations = {
    ...McPress.properties,
    model: { attribute: false },
  };

  declare model: RosterPickRowModel | null;

  constructor() {
    super();
    this.model = null;
    this.inspectWhenDisabled = true;
  }

  /** The hero's name as the row draws it, for the specs' debug hook. */
  get heroName(): string {
    return this.model?.name ?? "";
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (!changed.has("model")) return;
    const m = this.model;
    this.stop = m?.stop ?? "";
    this.disabled = m?.blocked ?? false;
    this.action = m ? ({ type: "pick", deckId: m.deckId } satisfies RosterEvent) : null;
    this.holdAction = m ? ({ type: "inspect", cardId: m.cardId } satisfies RosterEvent) : null;
    this.toggleAttribute("blocked", m?.blocked ?? false);
  }

  protected override updated(): void {
    fitTextWithin(this.renderRoot);
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<mc-card-art
        hover-only
        card-id=${m.cardId}
        .picture=${m.picture}
        ground="parchment"
        .frame=${1.5}
      ></mc-card-art>
      <div class="text">
        <div class="head">
          <span class="name" data-fit>${m.name.toLocaleUpperCase()}</span>
          ${m.teamUp ? html`<span class="team">${m.teamUp.toLocaleUpperCase()}</span>` : nothing}
        </div>
        ${m.deckName ? html`<span class="deck">${m.deckName}</span>` : nothing}
        <div class="chips">
          ${m.stamps.map((stamp) => html`<mc-aspect-chip aspect=${stamp.aspect} label=${stamp.label} .height=${14} .size=${10}></mc-aspect-chip>`)}
          <span class="note">${m.note}</span>
        </div>
        ${m.reason ? html`<span class="reason">${m.reason}</span>` : nothing}
      </div>`;
  }
}
