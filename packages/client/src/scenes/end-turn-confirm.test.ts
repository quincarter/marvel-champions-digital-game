import { describe, expect, it, vi } from "vitest";

interface Opened {
  readonly route: { readonly onPause?: () => void };
}
const opened = vi.hoisted(() => [] as Opened[]);
vi.mock("phaser", () => ({ default: { Scenes: { Events: { SHUTDOWN: "shutdown" } } } }));
vi.mock("@mc/ui", () => ({}));
vi.mock("./overlay/overlay-scene.js", () => ({
  OverlayScene: class {
    protected openOverlay(options: Opened): void {
      opened.push(options);
    }
    protected close(then: () => void): void {
      then();
    }
  },
}));
const { EndTurnConfirmOverlay } = await import("./end-turn-confirm.js");

describe("the question box", () => {
  it("lets Start answer yes, except for a question that says it must not, and again for the next one", () => {
    // One scene asks every question: Phaser keeps it.
    const box = new EndTurnConfirmOverlay();
    const onConfirm = vi.fn();
    const question = { sentence: "?", from: "Title", onConfirm };
    box.create({ ...question, startConfirms: false });
    opened[0]!.route.onPause?.();
    expect(onConfirm).not.toHaveBeenCalled();
    box.create(question);
    opened[1]!.route.onPause!();
    expect(onConfirm).toHaveBeenCalledOnce();
  });
});
