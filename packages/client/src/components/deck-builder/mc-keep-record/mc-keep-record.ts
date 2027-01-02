import { McKeepRecord } from "./McKeepRecord.js";

if (!customElements.get("mc-keep-record")) {
  customElements.define("mc-keep-record", McKeepRecord);
}

export { McKeepRecord };
