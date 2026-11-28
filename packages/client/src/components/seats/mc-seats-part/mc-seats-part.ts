import { McSeatsPart } from "./McSeatsPart.js";

if (!customElements.get("mc-seats-part")) {
  customElements.define("mc-seats-part", McSeatsPart);
}
