import { McAnswerRow } from "./McAnswerRow.js";

if (!customElements.get("mc-answer-row")) {
  customElements.define("mc-answer-row", McAnswerRow);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-answer-row": McAnswerRow;
  }
}

export { McAnswerRow };
