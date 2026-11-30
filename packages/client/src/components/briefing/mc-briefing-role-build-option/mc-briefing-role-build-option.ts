import { McBriefingRoleBuildOption } from "./McBriefingRoleBuildOption.js";

if (!customElements.get("mc-briefing-role-build-option")) {
  customElements.define("mc-briefing-role-build-option", McBriefingRoleBuildOption);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-briefing-role-build-option": McBriefingRoleBuildOption;
  }
}
