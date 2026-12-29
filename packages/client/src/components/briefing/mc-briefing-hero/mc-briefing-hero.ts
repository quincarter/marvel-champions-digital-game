import "@mc/ui";
import { McBriefingHero } from "./McBriefingHero.js";

if (!customElements.get("mc-briefing-hero")) customElements.define("mc-briefing-hero", McBriefingHero);

declare global {
  interface HTMLElementTagNameMap {
    "mc-briefing-hero": McBriefingHero;
  }
}
