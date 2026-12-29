import { html, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { McPress, ThemeStyles } from "@mc/ui";
import { BriefingPressStyles } from "../shared/briefing.styles.js";
import { McBriefingDeckRowStyles } from "./mc-briefing-deck-row.styles.js";
import type { DeckRowModel } from "./mc-briefing-deck-row.types.js";

/**
 * # Briefing deck row
 * One seat deck on the Decks panel: the hero's face, the name, the aspect and deck count under it, and "Edit". The whole row is a button into that
 * seat own deck (a tap raises `mc-pressed` with an `edit-decks` action; the press and the lift of a swipe are not a tap). A row
 * naming a problem wraps it under the hero in red behind a "!" (words and a mark, never the red wash alone).
 *
 * @element mc-briefing-deck-row
 * @prop row - `DeckRowModel`.
 * @fires mc-pressed - `PressDetail` whose `action` is `{ type: "edit-decks", seat }`.
 */
export class McBriefingDeckRow extends McPress {
  static override styles = [ThemeStyles, BriefingPressStyles, McBriefingDeckRowStyles];

  static override properties: PropertyDeclarations = {
    ...McPress.properties,
    row: { attribute: false },
  };

  declare row: DeckRowModel | null;

  constructor() {
    super();
    this.row = null;
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (changed.has("row")) this.action = this.row ? { type: "edit-decks", seat: this.row.seat } : null;
  }

  override render() {
    const row = this.row;
    if (!row) return nothing;
    return html`<div class=${row.problem ? "row problem" : "row"}>
      <span class="face">
        ${row.picture ? html`<mc-picture-tile .picture=${row.picture} ground="ink" .frame=${0}></mc-picture-tile>` : nothing}
      </span>
      <span class="who"><span class="title">${row.name}</span><span class="detail">${row.detail}</span></span>
      <span class="go">${row.edit}</span>
      ${row.problem ? html`<span class="why">! ${row.problem}</span>` : nothing}
    </div>`;
  }
}
