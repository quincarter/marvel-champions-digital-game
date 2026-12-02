import { html, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles, type McSettingsRow } from "@mc/ui";
import { ExtrasElement } from "../shared/ExtrasElement.js";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { type ExtrasEventDetail } from "../shared/extras-events.types.js";
import { EXTRAS_FEATURE } from "../shared/extras-events.feature.js";
import { McExtrasModsStyles } from "./mc-extras-mods.styles.js";
import type { McExtrasModsProps } from "./mc-extras-mods.types.js";

/**
 * # Extras mods
 * The Mod settings tab: an `@mc/ui` `mc-settings-list` on the ink, one heading per pack that declares settings, a
 * switch (`mc-switch-row`) for a toggle and a strip of cells (`mc-segments`) for a choice. Every switch and cell is a
 * focus stop (`mod:<pack>:<setting>` and `mod:<pack>:<setting>:<value>`); a press is relayed as `mc-extras`.
 *
 * @element mc-extras-mods
 * @prop rows - `McSettingsRow[]`.
 * @prop empty - What it says with no rows.
 * @fires mc-extras - `{ type: "mod-setting", pack, setting, value }`.
 */
export class McExtrasMods extends ExtrasElement implements McExtrasModsProps {
  static override styles = [ThemeStyles, ...McExtrasModsStyles];

  static override properties: PropertyDeclarations = {
    rows: { attribute: false },
    empty: { type: String },
  };

  declare rows: readonly McSettingsRow[];
  declare empty: string;

  constructor() {
    super();
    this.rows = [];
    this.empty = "";
    new FeatureRelay<ExtrasEventDetail>(this, EXTRAS_FEATURE);
  }

  /** The scrolling element: the stick moves it, and a focused row scrolls into view in it. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector(".scroller");
  }

  override render() {
    if (this.rows.length === 0) {
      return this.empty ? html`<mc-empty-state message=${this.empty}></mc-empty-state>` : nothing;
    }
    return html`<div class="scroller"><mc-settings-list .rows=${this.rows}></mc-settings-list></div>`;
  }
}
