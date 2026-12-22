// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import type { AccountEventDetail } from "../../shared/account-events.types.js";
import type { AccountReplaceModel } from "../../shared/account-models.types.js";
import "../mc-account-replace.js";

afterEach(() => document.body.replaceChildren());

const model = (over: Partial<AccountReplaceModel> = {}): AccountReplaceModel => ({
  heading: "Replace?",
  lines: ["Deleted: 1 game", "Can't be undone"],
  busy: false,
  replacing: false,
  backup: "Export a backup first",
  confirm: "Replace everything",
  cancel: "Cancel",
  status: null,
  ...over,
});

async function pressAll(m: AccountReplaceModel) {
  const el = document.createElement("mc-account-replace");
  el.model = m;
  const seen: AccountEventDetail["type"][] = [];
  el.addEventListener("mc-account", (event) => seen.push(event.detail.type));
  document.body.append(el);
  await el.updateComplete;
  const stops = [...el.shadowRoot!.querySelectorAll<HTMLElement>("[data-stop]")];
  for (const node of stops) node.dispatchEvent(new CustomEvent("mc-press"));
  return { el, seen, stops: stops.map((node) => node.getAttribute("data-stop")) };
}

describe("mc-account-replace", () => {
  it("has the backup, the replace and Cancel in that order", async () => {
    const t = await pressAll(model());
    expect(t.stops).toEqual(["replace-backup", "replace-confirm", "replace-cancel"]);
    expect(t.seen).toEqual(["replace-backup", "replace-confirm", "replace-cancel"]);
    expect(t.el.shadowRoot!.querySelector('[data-stop="replace-confirm"]')!.classList.contains("danger")).toBe(true);
  });

  it("leaves only Cancel while the backup runs, and nothing while replacing", async () => {
    expect((await pressAll(model({ busy: true }))).seen).toEqual(["replace-cancel"]);
    expect((await pressAll(model({ busy: true, replacing: true }))).seen).toEqual([]);
  });
});
