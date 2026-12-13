// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-lan-support-dialog.js";
import { collectStops } from "../../../../dom/element-stops.js";
import { lanSupportModelOf } from "../../../../view/lan-support-model.js";
import type { LanSupportDialogModel } from "../mc-lan-support-dialog.types.js";

afterEach(() => document.body.replaceChildren());

async function mount(m: LanSupportDialogModel) {
  const el = document.createElement("mc-lan-support-dialog");
  el.model = m;
  document.body.append(el);
  await el.updateComplete;
  for (let pass = 0; pass < 3; pass++)
    for (const child of el.shadowRoot!.querySelectorAll<HTMLElement & { updateComplete?: Promise<unknown> }>("*"))
      await child.updateComplete;
  const seen: unknown[] = [];
  el.addEventListener("mc-lan-support", (event) => seen.push(event.detail));
  return { el, seen };
}

describe("mc-lan-support-dialog", () => {
  it("draws a real table: column heads, a row head per platform and a word in every cell", async () => {
    const { el } = await mount(lanSupportModelOf({}));
    const root = el.shadowRoot!;
    expect([...root.querySelectorAll('th[scope="col"]')].map((th) => th.textContent!.trim())).toEqual([
      "Where",
      "Host",
      "Finds games",
      "Joins by link",
    ]);
    const rows = [...root.querySelectorAll("tbody tr")];
    expect(rows.map((row) => row.querySelector('th[scope="row"]')!.textContent!.trim())).toEqual([
      "Windows, macOS and Linux app",
      "Android app",
      "iPhone and iPad app",
      "Website in Chrome or Edge",
      "Website in Firefox or Safari",
    ]);
    expect(rows.map((row) => [...row.querySelectorAll("td")].map((td) => td.textContent!.trim()))).toEqual([
      ["Yes", "Yes", "Yes"],
      ["No", "Yes", "Yes"],
      ["No", "No", "Not tested"],
      ["No", "No", "Yes"],
      ["No", "No", "No"],
    ]);
    expect(root.querySelector("caption")!.textContent!.trim()).not.toBe("");
  });

  it("says what a LAN game needs, the two notes, and has a stop for each button", async () => {
    const { el } = await mount(lanSupportModelOf({}));
    const root = el.shadowRoot!;
    expect(root.querySelector(".intro")!.textContent).toContain("no internet, account or password");
    expect([...root.querySelectorAll(".note")].map((note) => note.textContent)).toEqual([
      expect.stringContaining("Press Allow"),
      expect.stringContaining("counts as Safari"),
    ]);
    expect(collectStops(el).map((stop) => stop.key)).toEqual(["guide", "close"]);
  });

  it("says a press by key and a dismissal from the scrim", async () => {
    const { el, seen } = await mount(lanSupportModelOf({}));
    collectStops(el)[0]!.element.click();
    collectStops(el)[1]!.element.click();
    el.shadowRoot!.querySelector("mc-dialog")!.dispatchEvent(new CustomEvent("mc-dialog-dismiss", { bubbles: true }));
    expect(seen).toEqual([{ type: "press", key: "guide" }, { type: "press", key: "close" }, { type: "dismiss" }]);
  });
});
