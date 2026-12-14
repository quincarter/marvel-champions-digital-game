import { afterEach, describe, expect, it } from "vitest";
import "../mc-toast.js";
import type { ReadyToast, ToastActionDetail } from "../mc-toast.types.js";

afterEach(() => document.body.replaceChildren());

const model: ReadyToast = {
  key: "ready-check",
  variant: "ready",
  box: { x: 10, y: 20, width: 340, height: 200 },
  alpha: 1,
  dx: 0,
  dy: 0,
  heading: "Ready check",
  detail: "The host asks if you're ready to play.",
  time: "18 s left",
  fraction: 0.6,
  rows: [
    { key: "a", name: "Ana", status: "Ready", tone: "ready" },
    { key: "b", name: "Bo", status: "Not yet", tone: "not-yet" },
  ],
  buttons: [
    { action: "ready", label: "Ready", selected: false, primary: true, glyph: "Y" },
    { action: "not-yet", label: "Not yet", selected: true, primary: false, glyph: null },
  ],
  closeName: "Close",
};

async function toast(next: ReadyToast) {
  const el = document.createElement("mc-toast");
  el.variant = "ready";
  el.model = next;
  document.body.append(el);
  await el.updateComplete;
  const seen: ToastActionDetail[] = [];
  el.addEventListener("mc-toast-action", (e) => seen.push((e as CustomEvent<ToastActionDetail>).detail));
  return { root: el.shadowRoot!, seen };
}

const press = (el: Element) => el.dispatchEvent(new CustomEvent("mc-press"));

describe("mc-toast ready variant", () => {
  it("draws the heading, detail, time, bar and one line per row with its words", async () => {
    const { root } = await toast(model);
    expect(root.querySelector(".heading")!.textContent).toBe("Ready check");
    expect(root.querySelector(".ready-detail")!.textContent).toContain("ready to play");
    expect(root.querySelector(".ready-time")!.textContent).toBe("18 s left");
    expect(root.querySelector<HTMLElement>(".ready-fill")!.style.getPropertyValue("--fraction")).toBe("0.6");
    const rows = [...root.querySelectorAll(".ready-row")];
    expect(rows.map((r) => r.querySelector(".who")!.textContent)).toEqual(["Ana", "Bo"]);
    expect(rows.map((r) => r.querySelector(".status")!.textContent)).toEqual(["Ready", "Not yet"]);
  });

  it("leaves out the bar, time, detail, rows and close when they are null or empty", async () => {
    const { root } = await toast({ ...model, fraction: null, time: null, detail: null, rows: [], closeName: null });
    expect(root.querySelector(".ready-track")).toBeNull();
    expect(root.querySelector(".ready-time")).toBeNull();
    expect(root.querySelector(".ready-detail")).toBeNull();
    expect(root.querySelector(".ready-rows")).toBeNull();
    expect(root.querySelector(".ready-close")).toBeNull();
  });

  it("is one fixed line with no rows when compact, the detail still whole in its title", async () => {
    const { root } = await toast({
      ...model,
      compact: true,
      rows: [],
      detail: "1 of 3 ready · Bo: Not yet",
      closeName: null,
    });
    const panel = root.querySelector(".panel.ready")!;
    expect(panel.classList.contains("compact")).toBe(true);
    expect(root.querySelector(".ready-rows")).toBeNull();
    expect(root.querySelector(".ready-detail")!.getAttribute("title")).toBe("1 of 3 ready · Bo: Not yet");
    expect(root.querySelectorAll(".ready-buttons mc-button")).toHaveLength(2);
  });

  it("makes the bar's words a press that opens the status box, only when the toast says so", async () => {
    const bar = { ...model, compact: true, rows: [], detail: "1/2 ready" };
    const plain = await toast(bar);
    expect(plain.root.querySelector(".ready-text")!.getAttribute("data-tap")).toBeNull();
    expect(plain.root.querySelector(".ready-caret")).toBeNull();
    const open = await toast({ ...bar, expandable: true, expanded: false });
    const words = open.root.querySelector(".ready-text")!;
    expect(words.getAttribute("data-tap")).toBe("status");
    expect(words.getAttribute("role")).toBe("button");
    expect(words.getAttribute("aria-expanded")).toBe("false");
    expect(open.root.querySelector(".ready-caret")!.textContent).toBe("▾");
    const shown = await toast({ ...bar, expandable: true, expanded: true });
    expect(shown.root.querySelector(".ready-text")!.getAttribute("aria-expanded")).toBe("true");
    expect(shown.root.querySelector(".ready-caret")!.textContent).toBe("▴");
  });

  it("puts the count and the rows in one box, a guest's view with its buttons below", async () => {
    const { root } = await toast({ ...model, detail: "The host asks.", count: "1 of 2 ready" });
    const box = root.querySelector(".ready-box")!;
    expect(box.querySelector(".ready-count")!.textContent).toBe("1 of 2 ready");
    expect(box.querySelectorAll(".ready-row")).toHaveLength(2);
    expect(root.querySelectorAll(".ready-buttons mc-button")).toHaveLength(2);
  });

  it("draws no count line when there is none", async () => {
    const { root } = await toast(model);
    expect(root.querySelector(".ready-box")).not.toBeNull();
    expect(root.querySelector(".ready-count")).toBeNull();
  });

  it("marks each row by its answer: a check for Ready, a cross for Not yet, neutral otherwise", async () => {
    const rows = [
      { key: "a", name: "Ana", status: "Ready", tone: "ready" as const },
      { key: "b", name: "Bo", status: "Not yet", tone: "not-yet" as const },
      { key: "c", name: "Cy", status: "Waiting", tone: "waiting" as const },
      { key: "d", name: "Di", status: "Away", tone: "away" as const },
      { key: "e", name: "Ed", status: "No answer", tone: "none" as const },
    ];
    const { root } = await toast({ ...model, rows });
    const seen = [...root.querySelectorAll(".ready-row")].map((r) => [
      r.classList.contains("ready") ? "ready" : r.classList.contains("not-yet") ? "not-yet" : "neutral",
      r.querySelector(".mark")!.textContent,
    ]);
    expect(seen).toEqual([
      ["ready", "\u2713"],
      ["not-yet", "\u2715"],
      ["neutral", "\u2026"],
      ["neutral", "\u2013"],
      ["neutral", ""],
    ]);
  });

  it("moves a row to its new state when the answer arrives, keeping the row", async () => {
    const el = document.createElement("mc-toast");
    el.variant = "ready";
    const waiting = { key: "b", name: "Bo", status: "Waiting", tone: "waiting" as const };
    el.model = { ...model, rows: [waiting] };
    document.body.append(el);
    await el.updateComplete;
    const row = el.shadowRoot!.querySelector(".ready-row")!;
    expect(row.classList.contains("ready")).toBe(false);
    el.model = { ...model, rows: [{ ...waiting, status: "Ready", tone: "ready" }] };
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector(".ready-row")).toBe(row);
    expect(row.classList.contains("ready")).toBe(true);
    expect(row.querySelector(".mark")!.textContent).toBe("\u2713");
  });

  it("folds away when closing and takes no motion when still", async () => {
    const plain = (await toast(model)).root.querySelector(".panel.ready")!;
    expect(plain.classList.contains("closing")).toBe(false);
    expect(plain.classList.contains("still")).toBe(false);
    document.body.replaceChildren();
    const { root } = await toast({ ...model, closing: true, still: true });
    const panel = root.querySelector(".panel.ready")!;
    expect(panel.classList.contains("closing")).toBe(true);
    expect(panel.classList.contains("still")).toBe(true);
  });

  it("is not compact by default", async () => {
    const { root } = await toast(model);
    expect(root.querySelector(".panel.ready")!.classList.contains("compact")).toBe(false);
  });

  it("raises mc-toast-action with the button's action when it is pressed", async () => {
    const { root, seen } = await toast(model);
    const buttons = root.querySelectorAll(".ready-buttons mc-button");
    expect(buttons).toHaveLength(2);
    press(buttons[1]!);
    press(buttons[0]!);
    expect(seen).toEqual([
      { key: "ready-check", action: "not-yet" },
      { key: "ready-check", action: "ready" },
    ]);
  });

  it("draws the selected button pressed and announces it with aria-pressed", async () => {
    const { root } = await toast(model);
    const [ready, notYet] = [...root.querySelectorAll<HTMLElement & { updateComplete: Promise<boolean> }>("mc-button")];
    await Promise.all([ready!.updateComplete, notYet!.updateComplete]);
    expect(ready!.hasAttribute("selected")).toBe(false);
    expect(notYet!.hasAttribute("selected")).toBe(true);
    expect(ready!.getAttribute("kind")).toBe("primary");
    expect(notYet!.shadowRoot!.querySelector("button")!.getAttribute("aria-pressed")).toBe("true");
    expect(ready!.shadowRoot!.querySelector("button")!.getAttribute("aria-pressed")).toBe("false");
  });

  it("shows a glyph hint only where the button has one", async () => {
    const { root } = await toast(model);
    const glyphs = [...root.querySelectorAll(".glyph")];
    expect(glyphs.map((g) => g.textContent)).toEqual(["Y"]);
    expect(glyphs[0]!.getAttribute("aria-hidden")).toBe("true");
  });

  it("raises dismiss from the close button, named for assistive technology", async () => {
    const { root, seen } = await toast(model);
    const close = root.querySelector(".ready-close")!;
    expect(close.getAttribute("aria-label")).toBe("Close");
    press(close);
    expect(seen).toEqual([{ key: "ready-check", action: "dismiss" }]);
  });

  it("is an alertdialog only while it has buttons", async () => {
    const asking = await toast(model);
    expect(asking.root.querySelector(".ready")!.getAttribute("role")).toBe("alertdialog");
    document.body.replaceChildren();
    const status = await toast({ ...model, buttons: [] });
    expect(status.root.querySelector(".ready")!.getAttribute("role")).not.toBe("alertdialog");
    expect(status.root.querySelector(".ready-buttons")).toBeNull();
  });

  it("keeps up to eight rows inside a scrolling list", async () => {
    const rows = Array.from({ length: 8 }, (_, i) => ({
      key: `p${i}`,
      name: `Player ${i}`,
      status: "Waiting",
      tone: "waiting" as const,
    }));
    const { root } = await toast({ ...model, rows });
    expect(root.querySelectorAll(".ready-rows > .ready-row")).toHaveLength(8);
  });
});
