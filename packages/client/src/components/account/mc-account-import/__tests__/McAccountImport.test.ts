// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import type { AccountEventDetail } from "../../shared/account-events.types.js";
import type { AccountImportModel } from "../../shared/account-models.types.js";
import "../mc-account-import.js";

afterEach(() => document.body.replaceChildren());

const model: AccountImportModel = {
  heading: "Import a save file",
  busy: false,
  file: { heading: "In the file", lines: ["2 games", "Saved today"] },
  here: { heading: "Here", lines: ["1 game"] },
  choices: [
    { key: "all", label: "Add everything", detail: "All of it", primary: true },
    { key: "games", label: "Choose games", detail: "None left", disabled: true },
    { key: "cancel", label: "Cancel", detail: "Nothing" },
  ],
  status: null,
};

describe("mc-account-import", () => {
  it("shows both sides and says which choice was pressed, never a disabled one", async () => {
    const el = document.createElement("mc-account-import");
    el.model = model;
    const seen: AccountEventDetail[] = [];
    el.addEventListener("mc-account", (event) => seen.push(event.detail));
    document.body.append(el);
    await el.updateComplete;
    expect(el.shadowRoot!.textContent).toContain("Saved today");
    for (const key of ["all", "games", "cancel"])
      el.shadowRoot!.querySelector(`[data-stop="import-${key}"]`)!.dispatchEvent(new CustomEvent("mc-press"));
    expect(seen).toEqual([
      { type: "import-choice", choice: "all" },
      { type: "import-choice", choice: "cancel" },
    ]);
  });
});
