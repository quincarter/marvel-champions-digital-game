// @vitest-environment happy-dom
import { render } from "lit";
import { describe, expect, it } from "vitest";
import { momentTemplate } from "./moment-template.js";

describe("momentTemplate", () => {
  it("draws each kind as its own element, and nothing for none", () => {
    const tags = {
      web: "mc-moment-web",
      "front-page": "mc-moment-front-page",
      board: "mc-moment-board",
      shards: "mc-moment-shards",
    };
    for (const [kind, tag] of Object.entries(tags)) {
      const host = document.createElement("div");
      // Not connected, so the element is created and given its model without rendering one.
      render(momentTemplate({ kind } as never), host);
      expect(host.firstElementChild!.localName).toBe(tag);
    }
    const empty = document.createElement("div");
    render(momentTemplate(null), empty);
    expect(empty.children).toHaveLength(0);
  });
});
