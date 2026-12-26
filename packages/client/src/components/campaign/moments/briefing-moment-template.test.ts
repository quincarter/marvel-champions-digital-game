// @vitest-environment happy-dom
import { render } from "lit";
import { describe, expect, it } from "vitest";
import { briefingMomentTemplate } from "./briefing-moment-template.js";

describe("briefingMomentTemplate", () => {
  it("draws each kind as its own element, and nothing for none", () => {
    for (const [kind, tag] of Object.entries({ wanted: "mc-moment-wanted", photograph: "mc-moment-photograph" })) {
      const host = document.createElement("div");
      // Not connected, so the element is created and given its model without rendering one.
      render(briefingMomentTemplate({ kind } as never), host);
      expect(host.firstElementChild!.localName).toBe(tag);
    }
    const empty = document.createElement("div");
    render(briefingMomentTemplate(null), empty);
    expect(empty.children).toHaveLength(0);
  });
});
