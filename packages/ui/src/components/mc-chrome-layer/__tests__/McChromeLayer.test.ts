import { afterEach, describe, expect, it } from "vitest";
import "../mc-chrome-layer";
import type { PressDetail } from "../../../shared/press/press.types";

afterEach(() => document.body.replaceChildren());

const box = (x: number) => ({ x, y: 5, width: 44, height: 44 });

async function layer(input: Omit<NonNullable<HTMLElementTagNameMap["mc-chrome-layer"]["input"]>, "toasts"> | null) {
  const el = document.createElement("mc-chrome-layer");
  el.input = input ? { ...input, toasts: [] } : null;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-chrome-layer", () => {
  it("draws only the buttons that are up, each a chrome focus stop", async () => {
    const el = await layer({
      theme: { slot: box(10), press: box(10), icon: "moon", name: "Dark mode" },
      language: { slot: box(60), name: "Language", lit: false, label: "ES" },
      music: null,
      report: { slot: box(160), name: "Report", lit: false },
    });
    const root = el.shadowRoot!;
    expect(root.querySelector("mc-theme-tab")?.getAttribute("data-stop")).toBe("chrome:theme");
    expect(root.querySelector("mc-icon-button[icon=globe]")?.getAttribute("data-stop")).toBe("chrome:language");
    expect(root.querySelector("mc-icon-button[icon=globe]")?.getAttribute("label")).toBe("ES");
    expect(root.querySelector("mc-icon-button[icon=note]")).toBeNull();
    expect(root.querySelector("mc-icon-button[icon=bug]")).not.toBeNull();
  });

  it("draws every button quiet in a quiet bar, and none elsewhere", async () => {
    const buttons = {
      theme: { slot: box(10), press: box(10), icon: "moon" as const, name: "Dark mode" },
      language: null,
      music: { slot: box(60), name: "Music", lit: false },
      report: { slot: box(160), name: "Report", lit: false },
    };
    const quiet = await layer({ ...buttons, quiet: true });
    expect(quiet.shadowRoot!.querySelectorAll(".quiet")).toHaveLength(3);
    const plain = await layer(buttons);
    expect(plain.shadowRoot!.querySelectorAll(".quiet")).toHaveLength(0);
  });

  it("marks the theme tab floating only while no row button is up, so it drops below the download strip", async () => {
    const theme = { slot: box(10), press: box(10), icon: "moon" as const, name: "Dark mode" };
    const alone = await layer({ theme, language: null, music: null, report: null });
    expect(alone.shadowRoot!.querySelector("mc-theme-tab")!.classList.contains("floating")).toBe(true);
    const inRow = await layer({ theme, language: null, music: { slot: box(60), name: "M", lit: false }, report: null });
    expect(inRow.shadowRoot!.querySelector("mc-theme-tab")!.classList.contains("floating")).toBe(false);
    const css = String((customElements.get("mc-chrome-layer") as unknown as { styles: unknown }).styles);
    expect(css).toMatch(/\.floating\s*\{\s*translate: 0 var\(--mc-media-strip-reserve, 0px\)/);
  });

  it("places a button at its box and lights it while its pop-up is open", async () => {
    const el = await layer({
      theme: null,
      language: null,
      music: { slot: box(300), name: "Music", lit: true },
      report: null,
    });
    const music = el.shadowRoot!.querySelector("mc-icon-button")!;
    expect(music.style.left).toBe("300px");
    expect(music.style.top).toBe("5px");
    expect(music.style.getPropertyValue("--icon-button-width")).toBe("44px");
    expect(music.hasAttribute("lit")).toBe(true);
  });

  it("anchors a top toast by its top edge, as tall as its words and no taller than its box", async () => {
    const el = document.createElement("mc-chrome-layer");
    el.input = {
      theme: null,
      language: null,
      music: null,
      report: null,
      toasts: [
        {
          key: "ready-check",
          variant: "ready",
          anchor: "top",
          box: { x: 20, y: 76, width: 340, height: 500 },
          alpha: 1,
          dx: 0,
          dy: 0,
          heading: "Ready check",
          detail: null,
          time: null,
          fraction: null,
          rows: [],
          buttons: [],
          closeName: null,
        },
      ],
    };
    document.body.append(el);
    await el.updateComplete;
    const toast = el.shadowRoot!.querySelector("mc-toast")!;
    expect(toast.style.top).toBe("76px");
    expect(toast.style.left).toBe("20px");
    expect(toast.style.width).toBe("340px");
    expect(toast.style.height).toBe("auto");
    expect(toast.style.maxHeight).toBe("500px");
  });

  it("draws nothing without an input", async () => {
    const el = await layer(null);
    expect(el.shadowRoot!.querySelector("mc-icon-button")).toBeNull();
  });

  it("raises the button's key when it is pressed", async () => {
    const el = await layer({
      theme: null,
      language: null,
      music: null,
      report: { slot: box(1), name: "R", lit: false },
    });
    const seen: PressDetail[] = [];
    el.addEventListener("mc-pressed", (e) => seen.push((e as CustomEvent<PressDetail>).detail));
    el.shadowRoot!.querySelector<HTMLElement>("mc-icon-button")!.click();
    expect(seen).toEqual([{ action: "report", hold: false }]);
  });
});
