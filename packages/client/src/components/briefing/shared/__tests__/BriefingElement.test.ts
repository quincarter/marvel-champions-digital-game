// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { briefingEvents, find, mount } from "../../test-support.js";
import "../../mc-briefing-option-tile/mc-briefing-option-tile.js";

afterEach(() => document.body.replaceChildren());

const tile = (action: unknown) => ({ stop: "call-option:x", action, title: "T", body: "b", available: true });
const pressed = (action: unknown): CustomEvent =>
  new CustomEvent("mc-pressed", { detail: { action, hold: false }, bubbles: true, composed: true });

describe("the Briefing feature relay", () => {
  it("turns an owned control's Briefing action into mc-briefing and stops the press", async () => {
    const el = await mount("mc-briefing-option-tile", { tile: tile({ type: "answer", picked: ["x"] }) });
    const above = vi.fn();
    document.body.addEventListener("mc-pressed", above);
    const seen = briefingEvents(el);
    find(el, "mc-press-card")!.dispatchEvent(pressed({ type: "answer", picked: ["x"] }));
    expect(seen).toEqual([{ type: "answer", picked: ["x"] }]);
    expect(above).not.toHaveBeenCalled();
  });

  it("does not take a malformed Briefing payload: it bubbles on unread", async () => {
    const el = await mount("mc-briefing-option-tile", { tile: tile(null) });
    const above = vi.fn();
    document.body.addEventListener("mc-pressed", above);
    const seen = briefingEvents(el);
    find(el, "mc-press-card")!.dispatchEvent(pressed({ type: "answer" }));
    expect(seen).toEqual([]);
    expect(above).toHaveBeenCalledOnce();
  });

  it("does not take a step action or a control it did not author", async () => {
    const el = await mount("mc-briefing-option-tile", { tile: tile(null) });
    const above = vi.fn();
    document.body.addEventListener("mc-pressed", above);
    const seen = briefingEvents(el);
    find(el, "mc-press-card")!.dispatchEvent(pressed({ type: "role", id: "r" }));
    const foreign = document.createElement("button");
    el.append(foreign);
    foreign.dispatchEvent(pressed({ type: "back" }));
    expect(seen).toEqual([]);
    expect(above).toHaveBeenCalledTimes(2);
  });
});
