import type { InstanceId } from "@mc/engine";
import { describe, expect, it } from "vitest";
import type { BasicAction } from "./highlights.js";
import { focusNeedsDraw, focusReader, greyedReader, inputSignature, type FocusStep } from "./focus-redraw.js";

const card = (id: string) => ({ kind: "card", instanceId: id as InstanceId }) as const;

const step = (over: Partial<FocusStep> = {}): FocusStep => ({
  from: card("ally"),
  to: card("upgrade"),
  selection: "idle",
  focusShown: false,
  drawStale: false,
  bound: new Set(["fanned" as InstanceId]),
  greyedWhy: new Set(["attack"] as const),
  covered: new Map([["under" as InstanceId, "over"]]),
  placed: true,
  ...over,
});

describe("focusNeedsDraw", () => {
  it("moves only the ring between stops the table is drawn the same for", () => {
    expect(focusNeedsDraw(step())).toBe(false);
    expect(focusNeedsDraw(step({ selection: "paying", to: { kind: "bar", index: 0 } }))).toBe(false);
    expect(focusNeedsDraw(step({ from: null }))).toBe(false);
    expect(focusNeedsDraw(step({ to: null, placed: false }))).toBe(false);
  });

  it("draws for a card that lifts or scrolls into view, on the way on and on the way off", () => {
    expect(focusNeedsDraw(step({ to: card("fanned") }))).toBe(true);
    expect(focusNeedsDraw(step({ from: card("fanned") }))).toBe(true);
    expect(focusNeedsDraw(step({ from: card("fanned"), to: null }))).toBe(true);
  });

  it("draws for a stop the table says something about", () => {
    for (const target of [{ kind: "undo" }, { kind: "prompt", index: 0 }, { kind: "story" }] as const) {
      expect(focusNeedsDraw(step({ to: target }))).toBe(true);
      expect(focusNeedsDraw(step({ from: target }))).toBe(true);
    }
  });

  it("draws for a greyed power, which says why while focused, and for no other", () => {
    expect(focusNeedsDraw(step({ to: { kind: "basic", action: "attack" } }))).toBe(true);
    expect(focusNeedsDraw(step({ from: { kind: "basic", action: "attack" } }))).toBe(true);
    expect(focusNeedsDraw(step({ to: { kind: "basic", action: "thwart" } }))).toBe(false);
  });

  it("draws while a mode or a shown card follows focus, or the last draw is out of date", () => {
    expect(focusNeedsDraw(step({ selection: "targeting" }))).toBe(true);
    expect(focusNeedsDraw(step({ focusShown: true }))).toBe(true);
    expect(focusNeedsDraw(step({ drawStale: true }))).toBe(true);
  });

  it("draws for a stop with no place yet, or one under another card", () => {
    expect(focusNeedsDraw(step({ placed: false }))).toBe(true);
    expect(focusNeedsDraw(step({ to: card("under") }))).toBe(true);
  });
});

describe("focusReader", () => {
  it("marks every card a drawer asks about, and answers only with one of them", () => {
    const bound = new Set<InstanceId>();
    const read = focusReader("b" as InstanceId, bound);
    expect(read(["a" as InstanceId, "b" as InstanceId])).toBe("b");
    expect(read(["c" as InstanceId])).toBeNull();
    expect([...bound]).toEqual(["a", "b", "c"]);
    expect(read([])).toBeNull();
  });
});

describe("greyedReader", () => {
  it("marks every greyed power asked about, and knows the focused one", () => {
    const greyed = new Set<BasicAction>();
    const read = greyedReader({ kind: "basic", action: "attack" }, greyed);
    expect([read("attack"), read("thwart")]).toEqual([true, false]);
    expect([...greyed]).toEqual(["attack", "thwart"]);
    expect(greyedReader(card("ally"), greyed)("attack")).toBe(false);
  });
});

describe("inputSignature", () => {
  it("changes when one controller takes over from another", () => {
    const pad = { family: "xbox", steam: false, handheld: false } as const;
    const signature = inputSignature({ mode: "pad", pad });
    expect(inputSignature({ mode: "pad", pad: { ...pad } })).toBe(signature);
    expect(inputSignature({ mode: "pad", pad: { ...pad, family: "playstation" } })).not.toBe(signature);
    expect(inputSignature({ mode: "pad", pad: { ...pad, steam: true } })).not.toBe(signature);
    expect(inputSignature({ mode: "pad", pad: { ...pad, handheld: true } })).not.toBe(signature);
    expect(inputSignature({ mode: "keyboard", pad })).not.toBe(signature);
  });
});
