import { html, svg, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import { ModStorePress } from "../shared/ModStorePress.js";
import type { ModStoreEventDetail } from "../shared/mod-store-events.types.js";
import { McPackGearStyles } from "./mc-pack-gear.styles.js";
import type { McPackGearProps } from "./mc-pack-gear.types.js";

/** A cog: a disc ringed by eight teeth, with a hole, drawn in the current colour. */
const GEAR = svg`<g fill="currentColor"><circle cx="12" cy="12" r="6.6"/><rect x="10.3" y="2.2" width="3.4" height="5" rx="0.7" transform="rotate(0 12 12)"/><rect x="10.3" y="2.2" width="3.4" height="5" rx="0.7" transform="rotate(45 12 12)"/><rect x="10.3" y="2.2" width="3.4" height="5" rx="0.7" transform="rotate(90 12 12)"/><rect x="10.3" y="2.2" width="3.4" height="5" rx="0.7" transform="rotate(135 12 12)"/><rect x="10.3" y="2.2" width="3.4" height="5" rx="0.7" transform="rotate(180 12 12)"/><rect x="10.3" y="2.2" width="3.4" height="5" rx="0.7" transform="rotate(225 12 12)"/><rect x="10.3" y="2.2" width="3.4" height="5" rx="0.7" transform="rotate(270 12 12)"/><rect x="10.3" y="2.2" width="3.4" height="5" rx="0.7" transform="rotate(315 12 12)"/></g><circle cx="12" cy="12" r="2.7" fill="var(--gear-fill)"/>`;

/**
 * # Pack gear
 * The gear on an installed pack's page that declares settings (or is a house rule): a 44px square of ink with a paper rim,
 * paper while a mouse rests on it. A tap, or the focus route's Enter, opens that pack's settings in a sheet over the
 * store. A press control (`ModStorePress`), so it presses only when the press and the release are both on it.
 *
 * @element mc-pack-gear
 * @prop pack - The pack's id.
 * @prop label - Assistive text and tooltip.
 * @fires mc-mod-store - `{ type: "mod-settings", pack }`.
 */
export class McPackGear extends ModStorePress implements McPackGearProps {
  static override styles = [ThemeStyles, McPackGearStyles];

  static override properties: PropertyDeclarations = {
    ...ModStorePress.properties,
    pack: { type: String },
    label: { type: String },
  };

  declare pack: string;
  declare label: string;

  constructor() {
    super();
    this.pack = "";
    this.label = "";
    this.stop = "gear";
  }

  protected override pressed(): ModStoreEventDetail | null {
    return this.pack ? { type: "mod-settings", pack: this.pack } : null;
  }

  protected override willUpdate(): void {
    this.setAttribute("data-key", "gear");
    if (this.label) this.setAttribute("aria-label", this.label);
    else this.removeAttribute("aria-label");
  }

  override render() {
    return html`<div class="box" title=${this.label}>
      <svg viewBox="0 0 24 24" aria-hidden="true">${GEAR}</svg>
    </div>`;
  }
}
