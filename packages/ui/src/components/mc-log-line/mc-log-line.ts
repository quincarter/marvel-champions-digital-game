import { McLogLine } from "./McLogLine.js";

if (!customElements.get("mc-log-line")) {
  customElements.define("mc-log-line", McLogLine);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-log-line": McLogLine;
  }
}

export { McLogLine };
