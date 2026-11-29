// @vitest-environment happy-dom
import "@mc/ui";
import { render } from "lit";
import { afterEach, describe, expect, it } from "vitest";
import type { McLinkRow } from "@mc/ui";
import type { SearchLinkRow } from "./mc-search-results/mc-search-results.types.js";
import { searchLinkRow } from "./search-link-row.js";

afterEach(() => document.body.replaceChildren());

const row = (over: Partial<SearchLinkRow> = {}): SearchLinkRow => ({
  stop: "quick:glossary",
  title: "Keyword glossary",
  detail: "3 terms on the table",
  variant: "panel",
  action: { type: "quick", id: "glossary" },
  ...over,
});

async function drawn(input: SearchLinkRow): Promise<McLinkRow> {
  const host = document.createElement("div");
  document.body.append(host);
  render(searchLinkRow(input), host);
  const el = host.querySelector("mc-link-row")!;
  await el.updateComplete;
  return el;
}

describe("searchLinkRow", () => {
  it("is a focus stop on the shared link row that raises its action, with its chevron", async () => {
    const el = await drawn(row());
    expect(el.getAttribute("data-stop")).toBe("quick:glossary");
    expect(el.shadowRoot!.querySelector(".heading")!.textContent).toBe("Keyword glossary");
    expect(el.shadowRoot!.querySelector(".chev")).not.toBeNull();
    const seen: unknown[] = [];
    el.addEventListener("mc-pressed", (e) => seen.push((e as CustomEvent).detail));
    el.click();
    expect(seen).toEqual([{ action: { type: "quick", id: "glossary" }, hold: false }]);
  });

  it("draws a compact cell as its title alone and a disabled row dimmed, with no chevron, doing nothing", async () => {
    const compact = await drawn(row({ variant: "compact", title: "Music" }));
    expect(compact.hasAttribute("compact")).toBe(true);
    expect(compact.shadowRoot!.querySelector(".detail")).toBeNull();
    const off = await drawn(row({ disabled: true }));
    expect(off.hasAttribute("disabled")).toBe(true);
    expect(off.querySelector('[slot="trail"]')).not.toBeNull();
    const seen: unknown[] = [];
    off.addEventListener("mc-pressed", () => seen.push(1));
    off.click();
    expect(seen).toEqual([]);
  });

  it("marks what a search matched in a result's title and detail, and shows where it was found", async () => {
    const el = await drawn(
      row({
        variant: "result",
        title: "Card size",
        detail: "Bigger cards",
        place: "Settings",
        titleRanges: [{ start: 0, end: 4 }],
        detailRanges: [{ start: 7, end: 12 }],
      }),
    );
    expect(el.getAttribute("tone")).toBe("flat");
    expect([...el.querySelectorAll("mark")].map((m) => m.textContent)).toEqual(["Card", "cards"]);
    expect(el.querySelector(".place")!.textContent).toBe("Settings");
  });
});
