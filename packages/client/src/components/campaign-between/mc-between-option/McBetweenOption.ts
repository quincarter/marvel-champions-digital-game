import { html, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { McPress } from "@mc/ui";
import { BetweenTextStyles } from "../shared/between.styles.js";
import type { BetweenOptionModel, CampaignBetweenEvent } from "../campaign-between.types.js";
import { McBetweenOptionStyles } from "./mc-between-option.styles.js";

/**
 * # Between scenarios option
 * One answer of a question, a card with its picture and name or a plain word. The ones picked (mine, not yet sent), the seat's
 * answer or the host's proposal are framed in yellow and say so in words. Only my open question can be pressed; every card
 * can still be read (a hold, or the route's Inspect), and the mouse over a picture opens the card hover popover. A reward
 * shows whether the copy is in the deck and a press flips it.
 *
 * @element mc-between-option
 * @prop model - `BetweenOptionModel`.
 * @fires mc-pressed - `PressDetail` whose `action` is `{ type: "pick", key, id }` or `{ type: "reward", seat, cardId, included }`, and for a hold `{ type: "inspect", cardId }`.
 */
export class McBetweenOption extends McPress {
  static override styles = [BetweenTextStyles, McBetweenOptionStyles];

  static override properties: PropertyDeclarations = {
    ...McPress.properties,
    model: { attribute: false },
    chosen: { type: Boolean, reflect: true },
  };

  declare model: BetweenOptionModel | null;
  declare chosen: boolean;

  constructor() {
    super();
    this.model = null;
    this.chosen = false;
    this.inspectWhenDisabled = true;
  }

  protected override semantics() {
    return { role: "button", pressed: this.chosen };
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (!changed.has("model")) return;
    const m = this.model;
    this.stop = m?.pickable ? m.stop : "";
    this.disabled = !(m?.pickable ?? false);
    this.chosen = m?.chosen ?? false;
    this.action =
      m?.pickable && m.action === "pick"
        ? ({ type: "pick", key: m.key, id: m.id } satisfies CampaignBetweenEvent)
        : m?.pickable && m.action === "reward" && m.cardId
          ? ({
              type: "reward",
              seat: m.seat ?? "",
              cardId: m.cardId,
              included: !(m.included ?? false),
            } satisfies CampaignBetweenEvent)
          : null;
    this.holdAction = m?.cardId ? ({ type: "inspect", cardId: m.cardId } satisfies CampaignBetweenEvent) : null;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`${
        m.cardId
          ? html`<mc-card-art
              hover-only
              card-id=${m.cardId}
              .picture=${m.picture}
              ground="ink"
              .frame=${1}
            ></mc-card-art>`
          : nothing
      }
      <span class="display name">${m.name.toLocaleUpperCase()}</span>
      ${m.chosen && m.tag ? html`<span class="tag">${m.tag.toLocaleUpperCase()}</span>` : nothing}`;
  }
}
