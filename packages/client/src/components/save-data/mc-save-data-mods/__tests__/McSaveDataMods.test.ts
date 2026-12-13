// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "@mc/ui";
import "../mc-save-data-mods.js";
import type { McSaveDataMods } from "../McSaveDataMods.js";
import type { SaveDataModsInput } from "../../save-data.types.js";

afterEach(() => document.body.replaceChildren());

const INPUT: SaveDataModsInput = {
  title: "Mods missing",
  body: "Reinstall them.",
  note: null,
  rows: [
    { id: "fan-hero", name: "Fan Hero", version: "v1.0.0", state: "missing", stateLabel: "In the Mod Store" },
    { id: "gone", name: "Gone", version: "v2.0.0", state: "unavailable", stateLabel: "Can't be reinstalled" },
  ],
  reinstallLabel: "Reinstall missing mods",
  doneLabel: "Done",
  busy: false,
};

async function mount(input: SaveDataModsInput = INPUT): Promise<McSaveDataMods> {
  const el = document.createElement("mc-save-data-mods");
  el.input = input;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

const press = (el: McSaveDataMods, stop: string): void => {
  el.shadowRoot!.querySelector(`[data-stop='${stop}']`)!.dispatchEvent(
    new CustomEvent("mc-press", { bubbles: true, composed: true }),
  );
};

describe("mc-save-data-mods", () => {
  it("lists each mod with its version and where it stands, in words", async () => {
    const el = await mount();
    const rows = [...el.shadowRoot!.querySelectorAll(".mod")];
    expect(rows.map((row) => row.getAttribute("data-state"))).toEqual(["missing", "unavailable"]);
    expect(rows[1]!.textContent).toContain("Gone");
    expect(rows[1]!.textContent).toContain("v2.0.0");
    expect(rows[1]!.textContent).toContain("Can't be reinstalled");
    expect(el.shadowRoot!.querySelector(".note")).toBeNull();
  });

  it("says reinstall and done", async () => {
    const el = await mount();
    const heard = vi.fn();
    el.addEventListener("mc-save-data", (event) => heard((event as CustomEvent).detail));
    press(el, "reinstall");
    press(el, "done");
    expect(heard.mock.calls).toEqual([[{ type: "reinstall" }], [{ type: "done" }]]);
  });

  it("has no Reinstall when nothing can be reinstalled, and shows the offline note", async () => {
    const el = await mount({ ...INPUT, reinstallLabel: null, note: "Offline." });
    expect(el.shadowRoot!.querySelector("[data-stop='reinstall']")).toBeNull();
    expect(el.shadowRoot!.querySelector(".note")!.textContent).toBe("Offline.");
  });

  it("says nothing while a reinstall runs", async () => {
    const el = await mount({ ...INPUT, busy: true });
    const heard = vi.fn();
    el.addEventListener("mc-save-data", heard);
    press(el, "done");
    expect(heard).not.toHaveBeenCalled();
  });
});
