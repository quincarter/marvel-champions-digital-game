import { afterEach, describe, expect, it } from "vitest";
import "../mc-toast.js";
import type { ChromeToast, ToastActionDetail } from "../mc-toast.types.js";

afterEach(() => document.body.replaceChildren());

const box = { x: 10, y: 20, width: 300, height: 64 };
const base = { box, alpha: 1, dx: 0, dy: 0 } as const;

async function toast(model: ChromeToast) {
  const el = document.createElement("mc-toast");
  el.variant = model.variant;
  el.model = model;
  document.body.append(el);
  await el.updateComplete;
  const seen: ToastActionDetail[] = [];
  el.addEventListener("mc-toast-action", (e) => seen.push((e as CustomEvent<ToastActionDetail>).detail));
  return { el, seen };
}

describe("mc-toast chrome variants", () => {
  it("draws a pad toast with a Controls button that raises its action", async () => {
    const { el, seen } = await toast({
      ...base,
      key: "pad",
      variant: "pad",
      heading: "Controller connected",
      detail: "Xbox",
      off: false,
      button: { label: "Controls", stacked: false },
    });
    expect(el.shadowRoot!.querySelector(".heading")!.textContent).toContain("Controller connected");
    el.shadowRoot!.querySelector<HTMLElement>("mc-button")!.dispatchEvent(new CustomEvent("mc-press"));
    expect(seen).toEqual([{ key: "pad", action: "controls" }]);
  });

  it("draws a room toast and its close button", async () => {
    const { el, seen } = await toast({
      ...base,
      key: "room-toast:1",
      variant: "room",
      line: "quin joined",
      detail: null,
      joined: true,
      closeName: "Close",
    });
    expect(el.shadowRoot!.querySelector(".stripe.joined")).not.toBeNull();
    el.shadowRoot!.querySelector<HTMLElement>("mc-button")!.dispatchEvent(new CustomEvent("mc-press"));
    expect(seen[0]!.action).toBe("dismiss");
  });

  it("shields a backfill toast and fills its bar", async () => {
    const { el } = await toast({
      ...base,
      key: "backfill",
      variant: "backfill",
      shield: true,
      title: "Building your stats",
      count: "1 of 4",
      fraction: 0.25,
      note: "Closes itself",
      closeName: "Close",
    });
    expect(el.shadowRoot!.querySelector(".hit")).not.toBeNull();
    expect(el.shadowRoot!.querySelector<HTMLElement>(".fill")!.style.width).toBe("67px");
  });

  it("takes a press only where its model says so", async () => {
    const quiet = await toast({
      ...base,
      key: "line",
      variant: "line",
      text: "Checking",
    });
    expect(quiet.el.shadowRoot!.querySelector(".hit")).toBeNull();
    const stack = await toast({
      ...base,
      key: "a",
      variant: "achievement",
      tap: "expand",
      bar: box,
      badge: { cx: 40, cy: 50, r: 30 },
      badgeKind: "trophy",
      badgeScale: 1,
      open: 1,
      slim: false,
      heading: "Achievement unlocked",
      title: "First win",
      reward: "+25",
      monogram: { cx: 40, cy: 45, size: 12 },
      labelSize: 9,
      titleSize: 18,
      textX: 90,
      headingY: 34,
      titleY: 50,
      rightX: 300,
    });
    expect(stack.el.shadowRoot!.querySelector(".hit")?.getAttribute("data-tap")).toBe("expand");
    expect(stack.el.shadowRoot!.querySelector(".a-title")!.textContent).toContain("First win");
  });

  it("opens out a now-playing pill with its words", async () => {
    const { el } = await toast({
      ...base,
      key: "now-playing",
      variant: "now-playing",
      phone: false,
      progress: 1,
      label: "NOW PLAYING",
      name: "Main Title",
      oneLine: false,
      finalWidth: 200,
    });
    expect(el.shadowRoot!.querySelector(".np-name")!.textContent).toBe("Main Title");
    expect(el.hidden).toBe(false);
  });

  it("stays a plain note by default", async () => {
    const el = document.createElement("mc-toast");
    el.text = "Copied";
    document.body.append(el);
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector(".note")!.textContent).toBe("Copied");
  });
});
