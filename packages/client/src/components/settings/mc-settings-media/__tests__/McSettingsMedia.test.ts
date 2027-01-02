// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-settings-media.js";
import type { McSettingsMedia } from "../McSettingsMedia.js";
import type { SettingsEventDetail, SettingsMediaInput } from "../../settings.types.js";

afterEach(() => document.body.replaceChildren());

const INPUT: SettingsMediaInput = {
  title: "Downloaded media",
  detail: "d",
  free: "Free space: 12.4 GB",
  notice: "",
  progress: null,
  parts: [
    {
      id: "cards",
      name: "Cards in Spanish",
      sub: "s",
      status: "Installed · 450 MB",
      state: "installed",
      downloading: false,
      download: null,
      remove: { label: "Remove", disabled: true, reason: "These stay while you use the language." },
    },
    {
      id: "music",
      name: "Music",
      sub: "m",
      status: "Not downloaded · 696 MB",
      state: "missing",
      downloading: false,
      download: { label: "Download 696 MB", disabled: false, reason: "" },
      remove: null,
    },
  ],
};

async function mount(input: SettingsMediaInput): Promise<McSettingsMedia> {
  const el = document.createElement("mc-settings-media");
  el.input = input;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-settings-media", () => {
  it("shows each part's state, a disabled Remove with its reason, and the free space", async () => {
    const root = (await mount(INPUT)).shadowRoot!;
    expect(root.querySelectorAll(".part")).toHaveLength(2);
    const remove = root.querySelector("[data-stop='row:media:cards:remove']")!;
    expect(remove.hasAttribute("disabled")).toBe(true);
    expect(root.querySelector("[data-part=cards] .reason")!.textContent).toBe("These stay while you use the language.");
    expect(root.querySelector("[data-stop='row:media:cards:download']")).toBeNull();
    expect(root.querySelector("[data-part=music] .status")!.textContent).toBe("Not downloaded · 696 MB");
    expect(root.querySelector(".free")!.textContent).toBe("Free space: 12.4 GB");
    expect(root.querySelector(".progress")).toBeNull();
  });

  it("says which control was pressed", async () => {
    const el = await mount(INPUT);
    const heard: SettingsEventDetail[] = [];
    el.addEventListener("mc-settings", (event) => heard.push((event as CustomEvent<SettingsEventDetail>).detail));
    el.shadowRoot!.querySelector("[data-stop='row:media:music:download']")!.dispatchEvent(
      new CustomEvent("mc-press", { bubbles: true }),
    );
    expect(heard).toEqual([{ type: "press", key: "media:music:download" }]);
  });

  it("draws a Wait for Wi-Fi button beside Download on mobile data, and presses it", async () => {
    const wait = { label: "Wait for Wi-Fi", disabled: false, reason: "" };
    const el = await mount({
      ...INPUT,
      parts: INPUT.parts.map((part) => (part.id === "music" ? { ...part, waitWifi: wait } : part)),
    });
    const heard: SettingsEventDetail[] = [];
    el.addEventListener("mc-settings", (event) => heard.push((event as CustomEvent<SettingsEventDetail>).detail));
    el.shadowRoot!.querySelector("[data-stop='row:media:music:wifi']")!.dispatchEvent(
      new CustomEvent("mc-press", { bubbles: true }),
    );
    expect(heard).toEqual([{ type: "press", key: "media:music:wifi" }]);
    expect(el.shadowRoot!.querySelector("[data-stop='row:media:cards:wifi']")).toBeNull();
  });

  it("draws Repair when offered, and presses it", async () => {
    expect((await mount(INPUT)).shadowRoot!.querySelector("[data-stop='row:media:repair']")).toBeNull();
    const el = await mount({
      ...INPUT,
      repair: { label: "Repair", detail: "Checks.", disabled: false, reason: "", status: "All fine." },
    });
    expect(el.shadowRoot!.querySelector("[data-part=repair] .status")!.textContent).toBe("All fine.");
    const heard: SettingsEventDetail[] = [];
    el.addEventListener("mc-settings", (event) => heard.push((event as CustomEvent<SettingsEventDetail>).detail));
    el.shadowRoot!.querySelector("[data-stop='row:media:repair']")!.dispatchEvent(
      new CustomEvent("mc-press", { bubbles: true }),
    );
    expect(heard).toEqual([{ type: "press", key: "media:repair" }]);
  });

  it("draws Run first launch again only when offered, says why it is off, and presses it", async () => {
    expect((await mount(INPUT)).shadowRoot!.querySelector("[data-stop='row:media:restart']")).toBeNull();
    const restart = { label: "Run first launch again", detail: "As on first launch.", disabled: false, reason: "" };
    const el = await mount({ ...INPUT, restart });
    const heard: SettingsEventDetail[] = [];
    el.addEventListener("mc-settings", (event) => heard.push((event as CustomEvent<SettingsEventDetail>).detail));
    el.shadowRoot!.querySelector("[data-stop='row:media:restart']")!.dispatchEvent(
      new CustomEvent("mc-press", { bubbles: true }),
    );
    expect(heard).toEqual([{ type: "press", key: "media:restart" }]);
    const off = await mount({ ...INPUT, restart: { ...restart, disabled: true, reason: "Wait." } });
    const root = off.shadowRoot!;
    expect(root.querySelector("[data-stop='row:media:restart']")!.hasAttribute("disabled")).toBe(true);
    expect(root.querySelector("[data-part=restart] .reason")!.textContent).toBe("Wait.");
  });

  it("draws the folder with its path and every button, and presses them", async () => {
    const more = [{ id: "default", label: "Use the default folder" }];
    const el = await mount({
      ...INPUT,
      folder: { label: "Change folder", detail: "Kept in:", path: "D:/Media", disabled: false, reason: "", more },
    });
    const root = el.shadowRoot!;
    expect(root.querySelector("[data-part=folder] .path")!.textContent).toBe("D:/Media");
    const heard: SettingsEventDetail[] = [];
    el.addEventListener("mc-settings", (event) => heard.push((event as CustomEvent<SettingsEventDetail>).detail));
    for (const stop of ["row:media:folder", "row:media:folder:default"])
      root.querySelector(`[data-stop='${stop}']`)!.dispatchEvent(new CustomEvent("mc-press", { bubbles: true }));
    expect(heard.map((detail) => "key" in detail && detail.key)).toEqual(["media:folder", "media:folder:default"]);
  });

  it("turns only the first button of a line off when that one is blocked, and says why", async () => {
    const more = [{ id: "leave", label: "Leave it" }];
    const line = { label: "Move it", detail: "Move?", disabled: false, reason: "", blocked: "No room", more };
    const el = await mount({ ...INPUT, folder: line });
    const off = (stop: string) => el.shadowRoot!.querySelector(`[data-stop='${stop}']`)!.hasAttribute("disabled");
    expect([off("row:media:folder"), off("row:media:folder:leave")]).toEqual([true, false]);
    expect(el.shadowRoot!.querySelector("[data-part=folder] .reason")!.textContent).toBe("No room");
  });

  it("draws a running download with its bar and Cancel", async () => {
    const el = await mount({
      ...INPUT,
      progress: {
        fraction: 0.4,
        percent: "40%",
        line: "300 MB / 750 MB",
        label: "Download progress",
        cancelLabel: "Cancel",
      },
    });
    const root = el.shadowRoot!;
    expect(root.querySelector(".pct")!.textContent).toBe("40%");
    expect(root.querySelector("[role=progressbar]")!.getAttribute("aria-valuenow")).toBe("40");
    expect(root.querySelector("[data-stop='row:media:cancel']")).not.toBeNull();
    // What can't be cancelled has no button for it.
    const cleaning = { fraction: 1, percent: "100%", line: "", label: "Moving", cancelLabel: "" };
    const still = (await mount({ ...INPUT, progress: cleaning })).shadowRoot!;
    expect(still.querySelector(".progress")).not.toBeNull();
    expect(still.querySelector("[data-stop='row:media:cancel']")).toBeNull();
    expect(el.style.getPropertyValue("--mc-media-done")).toBe("40.0%");
  });
});
