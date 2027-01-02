// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "../../mc-media-frame/mc-media-frame.js";
import "../mc-media-parts.js";
import type { McMediaParts } from "../McMediaParts.js";

afterEach(() => document.body.replaceChildren());

/** A finger's press and release in the same place. */
function tap(element: Element): void {
  const at = { bubbles: true, composed: true, clientX: 5, clientY: 5, pointerId: 1, button: 0 };
  element.dispatchEvent(new PointerEvent("pointerdown", at));
  element.dispatchEvent(new PointerEvent("pointerup", at));
}

async function render(set: Partial<McMediaParts> = {}) {
  const el = document.createElement("mc-media-parts");
  el.rows = [
    { id: "cards", name: "Cards", sub: "", size: "450 MB", on: true, required: true },
    { id: "music", name: "Music", sub: "", size: "696 MB", on: true, required: false },
  ];
  el.download = "Download 1 GB";
  el.waitLabel = "Wait for Wi-Fi";
  el.laterLabel = "Not now";
  Object.assign(el, set);
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-media-parts", () => {
  it("answers a finger's tap, and not the click a phone sends after another step's tap in the same place (#1831)", async () => {
    const el = await render({ backLabel: "Back", metered: true });
    const heard: string[] = [];
    const answers = {
      back: "mc-media-back",
      download: "mc-media-start",
      wifi: "mc-media-start",
      later: "mc-media-later",
      "part:music": "mc-media-toggle",
    };
    for (const type of new Set(Object.values(answers))) el.addEventListener(type, () => heard.push(type));
    for (const [stop, type] of Object.entries(answers)) {
      const button = el.shadowRoot!.querySelector<HTMLElement>(`[data-stop="${stop}"]`)!;
      button.dispatchEvent(new MouseEvent("click", { bubbles: true, composed: true, detail: 1 }));
      expect(heard, `${stop}: the click a lift elsewhere sends`).toEqual([]);
      tap(button);
      expect(heard.splice(0), stop).toEqual([type]);
    }
  });

  it("starts nothing from a tap while the download is blocked", async () => {
    const el = await render({ metered: true, blocked: true });
    let starts = 0;
    el.addEventListener("mc-media-start", () => (starts += 1));
    for (const stop of ["download", "wifi"]) tap(el.shadowRoot!.querySelector(`[data-stop=${stop}]`)!);
    expect(starts).toBe(0);
  });

  it("makes a needed part fixed and the others switches", async () => {
    const el = await render();
    const root = el.shadowRoot!;
    expect(root.querySelectorAll("button.part")).toHaveLength(1);
    const toggles: string[] = [];
    el.addEventListener("mc-media-toggle", (e) => toggles.push((e as CustomEvent<string>).detail));
    root.querySelector<HTMLElement>("[data-stop='part:music']")!.click();
    expect(toggles).toEqual(["music"]);
  });

  it("starts Wi-Fi only on Wi-Fi, with Not now", async () => {
    const el = await render();
    const starts: boolean[] = [];
    let later = 0;
    el.addEventListener("mc-media-start", (e) =>
      starts.push((e as CustomEvent<{ wifiOnly: boolean }>).detail.wifiOnly),
    );
    el.addEventListener("mc-media-later", () => (later += 1));
    const root = el.shadowRoot!;
    expect(root.querySelector("[data-stop=wifi]")).toBeNull();
    root.querySelector<HTMLElement>("[data-stop=download]")!.click();
    root.querySelector<HTMLElement>("[data-stop=later]")!.click();
    expect(starts).toEqual([true]);
    expect(later).toBe(1);
  });

  it("offers Wait for Wi-Fi on mobile data, as a Wi-Fi-only start", async () => {
    const el = await render({ metered: true, meteredNotice: "You're on mobile data." });
    const starts: boolean[] = [];
    el.addEventListener("mc-media-start", (e) =>
      starts.push((e as CustomEvent<{ wifiOnly: boolean }>).detail.wifiOnly),
    );
    const root = el.shadowRoot!;
    expect(root.querySelector(".notice")!.textContent).toContain("mobile data");
    root.querySelector<HTMLElement>("[data-stop=wifi]")!.click();
    expect(starts).toEqual([true]);
  });

  it("sends Download on mobile data as the player's choice to use it", async () => {
    const el = await render({ metered: true, meteredNotice: "You're on mobile data." });
    const starts: boolean[] = [];
    el.addEventListener("mc-media-start", (e) =>
      starts.push((e as CustomEvent<{ wifiOnly: boolean }>).detail.wifiOnly),
    );
    el.shadowRoot!.querySelector<HTMLElement>("[data-stop=download]")!.click();
    expect(starts).toEqual([false]);
  });

  it("says a notice and leaves Download on: the press looks again", async () => {
    const root = (await render({ notice: "The folder isn't there" })).shadowRoot!;
    expect(root.querySelector(".notice")!.textContent).toContain("isn't there");
    expect(root.querySelector("[data-stop=download]")!.hasAttribute("disabled")).toBe(false);
  });

  it("turns Download off when the total does not fit", async () => {
    const el = await render({ blocked: true, blockedNotice: "Not enough space" });
    const root = el.shadowRoot!;
    expect(root.querySelector("[data-stop=download]")!.hasAttribute("disabled")).toBe(true);
    expect(root.querySelector(".notice")!.textContent).toContain("Not enough space");
  });
});
