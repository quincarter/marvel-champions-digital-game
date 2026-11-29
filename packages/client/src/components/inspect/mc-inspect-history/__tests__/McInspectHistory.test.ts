// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-inspect-history";

afterEach(() => document.body.replaceChildren());

describe("mc-inspect-history", () => {
  it("draws a row per line with its round tag, oldest first", async () => {
    const el = document.createElement("mc-inspect-history");
    el.history = {
      heading: "this card, this game",
      rows: [
        { tag: "1.02", text: "Drawn." },
        { tag: "2.04", text: "Played for 2." },
      ],
    };
    document.body.append(el);
    await el.updateComplete;
    const rows = [...el.shadowRoot!.querySelectorAll("mc-log-line")];
    expect(rows.map((r) => r.tag)).toEqual(["1.02", "2.04"]);
    expect(rows.map((r) => r.look)).toEqual(["history", "history"]);
    expect(rows[1]!.text).toBe("Played for 2.");
  });

  it("draws nothing with no lines", async () => {
    const el = document.createElement("mc-inspect-history");
    el.history = { heading: "x", rows: [] };
    document.body.append(el);
    await el.updateComplete;
    expect(el.shadowRoot!.children.length).toBe(0);
  });
});
