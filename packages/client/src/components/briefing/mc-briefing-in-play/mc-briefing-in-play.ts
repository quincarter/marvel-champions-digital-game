import { McBriefingInPlay } from "./McBriefingInPlay.js";

if (!customElements.get("mc-briefing-in-play")) customElements.define("mc-briefing-in-play", McBriefingInPlay);

declare global {
  interface HTMLElementTagNameMap {
    "mc-briefing-in-play": McBriefingInPlay;
  }
}
