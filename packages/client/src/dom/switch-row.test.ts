// @vitest-environment happy-dom
import "@mc/ui";
import { render } from "lit";
import { afterEach, describe, expect, it } from "vitest";
import { effectiveSwitchMode, switchRow, type SwitchRowView } from "./switch-row.js";

afterEach(() => document.body.replaceChildren());

const base: SwitchRowView = { stop: "row:a", title: "A", detail: "d", state: "ON", on: true, action: { type: "go" } };

type Row = HTMLElement & { action: unknown; stop: string; updateComplete: Promise<unknown> };

async function draw(row: SwitchRowView): Promise<Row> {
  const host = document.createElement("div");
  document.body.append(host);
  render(switchRow(row), host);
  const el = host.querySelector("mc-switch-row") as Row;
  await el.updateComplete;
  return el;
}

describe("switchRow", () => {
  it("draws an editable row with its stop and action, as a switch that can be pressed", async () => {
    const el = await draw(base);
    expect(el.action).toEqual({ type: "go" });
    expect(el.stop).toBe("row:a");
    expect(el.getAttribute("role")).toBe("switch");
    expect(el.getAttribute("aria-checked")).toBe("true");
    expect(el.hasAttribute("readonly")).toBe(false);
  });

  it("draws a read-only row (a guest) full strength, focusable, with no action and aria-readonly", async () => {
    const el = await draw({ ...base, mode: "readonly", paper: true });
    expect(el.action).toBeNull();
    expect(el.stop).toBe("row:a");
    expect(el.hasAttribute("readonly")).toBe(true);
    expect(el.hasAttribute("onpaper")).toBe(true);
    expect(el.getAttribute("aria-readonly")).toBe("true");
  });

  it("draws an unavailable row dimmed in place with no action and aria-disabled", async () => {
    const el = await draw({ ...base, mode: "unavailable" });
    expect(el.action).toBeNull();
    expect(el.hasAttribute("unavailable")).toBe(true);
    expect(el.getAttribute("aria-disabled")).toBe("true");
  });

  it("treats an editable row with nothing to press as read-only", () => {
    expect(effectiveSwitchMode({ ...base, action: null })).toBe("readonly");
    expect(effectiveSwitchMode({ ...base, mode: "unavailable", action: null })).toBe("unavailable");
  });
});
