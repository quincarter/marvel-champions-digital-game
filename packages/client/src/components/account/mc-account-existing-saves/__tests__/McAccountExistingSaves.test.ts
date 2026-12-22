// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import type { AccountEventDetail } from "../../shared/account-events.types.js";
import type { AccountExistingSavesModel } from "../../shared/account-models.types.js";
import "../mc-account-existing-saves.js";

afterEach(() => document.body.replaceChildren());

const model: AccountExistingSavesModel = {
  heading: "This device already has saves",
  busy: false,
  device: "This device: 1 game.",
  account: "The account already holds saves (about 1 KB).",
  replace: { label: "Use the account's saves", detail: "Removes." },
  merge: { label: "Add this device's saves", detail: "Adds." },
  cancel: { label: "Cancel", detail: "Nothing changes." },
  backup: "Save a backup file first",
  status: null,
};

async function mount(next: AccountExistingSavesModel = model) {
  const el = document.createElement("mc-account-existing-saves");
  el.model = next;
  document.body.append(el);
  await el.updateComplete;
  const seen: AccountEventDetail[] = [];
  el.addEventListener("mc-account", (event) => seen.push(event.detail));
  return { el, seen, buttons: () => [...el.shadowRoot!.querySelectorAll("mc-button")] };
}

const press = (button: Element) => button.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));

describe("mc-account-existing-saves", () => {
  it("draws both sides, then replace (primary), merge, cancel and the backup", async () => {
    const { el, buttons } = await mount();
    const text = el.shadowRoot!.textContent!;
    for (const words of [model.heading, model.device, model.account, "Removes.", "Adds.", "Nothing changes."])
      expect(text).toContain(words);
    expect(buttons().map((b) => b.dataset.stop)).toEqual([
      "existing-replace",
      "existing-merge",
      "existing-cancel",
      "existing-backup",
    ]);
    expect(buttons().map((b) => b.getAttribute("kind"))).toEqual(["primary", "secondary", "secondary", "secondary"]);
  });

  it("says which was pressed", async () => {
    const { buttons, seen } = await mount();
    buttons().forEach(press);
    expect(seen).toEqual([
      { type: "existing-saves", choice: "replace" },
      { type: "existing-saves", choice: "merge" },
      { type: "existing-saves", choice: "cancel" },
      { type: "existing-backup" },
    ]);
  });

  it("is inert while busy", async () => {
    const { buttons, seen } = await mount({ ...model, busy: true });
    for (const button of buttons()) {
      expect(button.hasAttribute("disabled")).toBe(true);
      press(button);
    }
    expect(seen).toEqual([]);
  });

  it("shows the status line with its tone", async () => {
    const { el } = await mount({ ...model, status: { tone: "error", text: "Problem: no room" } });
    const status = el.shadowRoot!.querySelector<HTMLElement>(".status")!;
    expect(status.getAttribute("role")).toBe("status");
    expect(status.dataset.tone).toBe("error");
    expect(status.textContent).toContain("Problem: no room");
  });
});
