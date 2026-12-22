import { glyphLabelShift, type ControlGlyph } from "@mc/ui";
import { html, type TemplateResult } from "lit";
import { styleMap } from "lit/directives/style-map.js";

/**
 * A step's button with the pad glyph of its shortcut hung inside it at the left while a controller is in
 * use (`mc-glyph-hint`, the convention the other pages use); with no glyph it is the button as it was.
 */
export function withGlyph(glyph: ControlGlyph | undefined, button: TemplateResult): TemplateResult {
  return html`<div class="ctl" style=${styleMap({ "--mc-label-shift": `${glyphLabelShift(glyph)}px` })}>
    ${button}<mc-glyph-hint .glyph=${glyph}></mc-glyph-hint>
  </div>`;
}
