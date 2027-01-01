import { describe, expect, it, vi } from "vitest";

const begun = vi.hoisted(() => [] as boolean[]);
vi.mock("phaser", () => ({ default: { Scenes: { Events: { SHUTDOWN: "shutdown" } } } }));
vi.mock("./overlay/overlay-scene.js", () => ({ OverlayScene: class {} }));
// The box reads `startConfirms` once, in `begin`: with it, Start answers yes from anywhere.
vi.mock("./overlay/confirm-scene.js", () => ({
  ConfirmScene: class {
    protected startConfirms = false;
    protected begin(): void {
      begun.push(this.startConfirms);
    }
  },
}));
const { EndTurnConfirmOverlay } = await import("./end-turn-confirm.js");

describe("the question box", () => {
  it("lets Start answer yes, except for a question that says it must not, and again for the next one", () => {
    // One scene asks every question: Phaser keeps it.
    const box = new EndTurnConfirmOverlay();
    const question = { sentence: "?", from: "Title", onConfirm: () => {} };
    box.create({ ...question, startConfirms: false });
    box.create(question);
    expect(begun).toEqual([false, true]);
  });
});
