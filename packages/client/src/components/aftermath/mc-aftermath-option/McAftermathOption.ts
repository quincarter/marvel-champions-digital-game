import { html, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { McPress } from "@mc/ui";
import { AftermathTextStyles } from "../shared/aftermath.styles.js";
import type { AftermathEvent, AftermathOptionModel } from "../aftermath.types.js";
import { McAftermathOptionStyles } from "./mc-aftermath-option.styles.js";

/**
 * # Aftermath option row
 * One card a hero may take: its picture, its name and its effect (at most two lines; the card's own text is one hold away). The
 * card this hero picked is framed in yellow and says YOURS; a card another hero took says WITH THEM, is dimmed and cannot be taken.
 * A row of a confirmed column cannot be pressed either; every row can still be read (a hold, or the route's Inspect). The mouse over
 * the picture opens the card hover popover.
 *
 * @element mc-aftermath-option
 * @prop model - `AftermathOptionModel`.
 * @fires mc-pressed - `PressDetail` whose `action` is `{ type: "pick", seat, cardId }`, and for a hold `{ type: "inspect", cardId }`.
 */
export class McAftermathOption extends McPress {
  static override styles = [AftermathTextStyles, McAftermathOptionStyles];

  static override properties: PropertyDeclarations = {
    ...McPress.properties,
    model: { attribute: false },
    selected: { type: Boolean, reflect: true },
    taken: { type: Boolean, reflect: true },
  };

  declare model: AftermathOptionModel | null;
  declare selected: boolean;
  declare taken: boolean;

  constructor() {
    super();
    this.model = null;
    this.selected = false;
    this.taken = false;
    this.inspectWhenDisabled = true;
  }

  protected override semantics() {
    return { role: "button", pressed: this.selected };
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (!changed.has("model")) return;
    const m = this.model;
    this.stop = m?.pickable ? m.stop : "";
    this.disabled = !(m?.pickable ?? false);
    this.selected = m?.yours != null;
    this.taken = m?.taken != null;
    this.action = m?.pickable ? ({ type: "pick", seat: m.seat, cardId: m.cardId } satisfies AftermathEvent) : null;
    this.holdAction = m ? ({ type: "inspect", cardId: m.cardId } satisfies AftermathEvent) : null;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<mc-card-art
        hover-only
        card-id=${m.cardId}
        .picture=${m.picture}
        ground="ink"
        .frame=${1}
      ></mc-card-art>
      <div class="text">
        <span class="display name">${m.name.toLocaleUpperCase()}</span>
        ${m.effect ? html`<span class="body effect">${m.effect}</span>` : nothing}
      </div>
      ${m.yours ? html`<span class="tag yours">${m.yours.toLocaleUpperCase()}</span>` : nothing}
      ${m.taken ? html`<span class="label with">${m.taken.toLocaleUpperCase()}</span>` : nothing}`;
  }
}
