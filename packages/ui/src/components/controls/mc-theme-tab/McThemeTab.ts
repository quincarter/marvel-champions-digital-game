import { html, nothing, type PropertyDeclarations } from "lit";
import { styleMap } from "lit/directives/style-map.js";
import type { ControlGlyph } from "../../../shared/popup.types.js";
import { McPress } from "../../../shared/press/McPress.js";
import type { ChromeBox } from "../../mc-chrome-layer/mc-chrome-layer.types.js";
import "../mc-icon-button/mc-icon-button.js";
import { McThemeTabStyles } from "./mc-theme-tab.styles.js";

/** The tab's rim (px). */
const RIM = 2;

/**
 * # Theme tab
 * The dark mode toggle: a short ink tab with a paper rim hanging from the top edge, a moon while the screens are
 * light and a sun while they are dark (where a tap goes). The host is the press area (a touch target, larger than
 * the drawn tab on a phone); the tab is an `mc-icon-button` set into it. A tap raises `mc-pressed` with its
 * `action`; the focus route presses it through `click()`.
 *
 * @element mc-theme-tab
 * @prop tab - The drawn tab's box.
 * @prop area - The press area's box, in the same px.
 * @attr icon - moon | sun.
 * @attr name - Assistive text and tooltip.
 * @prop glyph - The hung press glyph.
 * @fires mc-pressed - `PressDetail`.
 */
export class McThemeTab extends McPress {
  static override styles = McThemeTabStyles;

  static override properties: PropertyDeclarations = {
    ...McPress.properties,
    tab: { attribute: false },
    area: { attribute: false },
    icon: { type: String, reflect: true },
    name: { type: String },
    glyph: { attribute: false },
  };

  declare tab: ChromeBox | null;
  declare area: ChromeBox | null;
  declare icon: "moon" | "sun";
  declare name: string;
  declare glyph: ControlGlyph | null;

  constructor() {
    super();
    this.tab = null;
    this.area = null;
    this.icon = "moon";
    this.name = "";
    this.glyph = null;
  }

  protected override willUpdate(): void {
    if (this.name) this.setAttribute("aria-label", this.name);
  }

  override render() {
    const { tab: slot, area: press } = this;
    if (!slot || !press) return nothing;
    // Hanging from the very top edge, its top rim is off the screen: a whole box there looks cut off.
    const off = slot.y === 0 ? RIM : 0;
    return html`<mc-icon-button
      role="presentation"
      style=${styleMap({
        left: `${slot.x - press.x}px`,
        top: `${slot.y - press.y - off}px`,
        "--icon-button-width": `${slot.width}px`,
        "--icon-button-size": `${slot.height + off}px`,
        "--icon-button-rim": `var(--theme-tab-rim, ${RIM}px)`,
        "--icon-size": `${Math.min(18, Math.round(slot.height * 0.55))}px`,
      })}
      icon=${this.icon}
      name=${this.name}
      .glyph=${this.glyph}
    ></mc-icon-button>`;
  }
}
