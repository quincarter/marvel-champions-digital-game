// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import type { AccountEventDetail } from "../../shared/account-events.types.js";
import type { AccountDataModel } from "../../shared/account-models.types.js";
import "../mc-account-data.js";

afterEach(() => document.body.replaceChildren());

const model = (over: Partial<AccountDataModel> = {}): AccountDataModel => ({
  heading: "Your data",
  busy: false,
  exportLabel: "Export my data",
  importLabel: "Import a save file",
  status: null,
  mods: null,
  ...over,
});

async function mount(m: AccountDataModel) {
  const el = document.createElement("mc-account-data");
  el.model = m;
  const seen: AccountEventDetail[] = [];
  el.addEventListener("mc-account", (event) => seen.push(event.detail));
  document.body.append(el);
  await el.updateComplete;
  const press = (stop: string) =>
    el.shadowRoot!.querySelector(`[data-stop="${stop}"]`)!.dispatchEvent(new CustomEvent("mc-press"));
  return { el, seen, press };
}

describe("mc-account-data", () => {
  it("says export and import", async () => {
    const t = await mount(model());
    t.press("data-export");
    t.press("data-import");
    expect(t.seen).toEqual([{ type: "data-export" }, { type: "data-import" }]);
  });

  it("is silent while busy, and shows the status", async () => {
    const t = await mount(model({ busy: true, status: { tone: "ok", text: "Exported." } }));
    t.press("data-export");
    expect(t.seen).toEqual([]);
    expect(t.el.shadowRoot!.querySelector(".status")!.textContent).toContain("Exported.");
  });
});
