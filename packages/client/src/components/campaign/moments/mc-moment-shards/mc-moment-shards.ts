import { McMomentShards } from "./McMomentShards.js";

if (!customElements.get("mc-moment-shards")) {
  customElements.define("mc-moment-shards", McMomentShards);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-moment-shards": McMomentShards;
  }
}
