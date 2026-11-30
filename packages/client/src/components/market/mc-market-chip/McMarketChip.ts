import { html, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { McPress } from "@mc/ui";
import { MarketTextStyles } from "../shared/market.styles.js";
import type { MarketChipModel, MarketEvent } from "../market.types.js";
import { McMarketChipStyles } from "./mc-market-chip.styles.js";

/**
 * # Market price chip
 * A "jump to price" chip ("2U"): a tap scrolls the stall to that tier. The chip of the tier at the top of the list is filled and says
 * it is current (`aria-pressed`); a price with no card on the shelf is dimmed and takes no press.
 *
 * @element mc-market-chip
 * @prop model - `MarketChipModel`.
 * @attr jump-label - The chip's accessible name prefix ("Jump to price"), already translated.
 * @fires mc-pressed - `PressDetail` whose `action` is `{ type: "jump", price }`.
 */
export class McMarketChip extends McPress {
  static override styles = [MarketTextStyles, McMarketChipStyles];

  static override properties: PropertyDeclarations = {
    ...McPress.properties,
    model: { attribute: false },
    active: { type: Boolean, reflect: true },
    jumpLabel: { type: String, attribute: "jump-label" },
  };

  declare model: MarketChipModel | null;
  declare active: boolean;
  declare jumpLabel: string;

  constructor() {
    super();
    this.model = null;
    this.active = false;
    this.jumpLabel = "";
  }

  protected override semantics() {
    return { role: "button", pressed: this.active };
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (!changed.has("model")) return;
    const m = this.model;
    this.stop = m?.enabled ? m.stop : "";
    this.disabled = !(m?.enabled ?? false);
    this.active = m?.active ?? false;
    this.action = m ? ({ type: "jump", price: m.price } satisfies MarketEvent) : null;
  }

  protected override updated(): void {
    const m = this.model;
    if (m) this.setAttribute("aria-label", `${this.jumpLabel} ${m.label}`.trim());
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<span class="display">${m.label}</span>`;
  }
}
