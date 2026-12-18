import { McTinkererSheet } from "./McTinkererSheet.js";

if (!customElements.get("mc-tinkerer-sheet")) {
  customElements.define("mc-tinkerer-sheet", McTinkererSheet);
}
