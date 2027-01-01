import { beforeEach, describe, expect, it, vi } from "vitest";

interface Opened {
  readonly onPress: (key: string) => void;
  readonly onDismiss: () => void;
  readonly route: { readonly blocked?: () => boolean; readonly onPause?: () => void; readonly onCancel: () => void };
}
const opened = vi.hoisted(() => [] as Opened[]);
const ticks = vi.hoisted(() => [] as (() => void)[]);
vi.mock("phaser", () => ({ default: { Scenes: { Events: { SHUTDOWN: "shutdown" } } } }));
vi.mock("@mc/ui", () => ({}));
vi.mock("./overlay/overlay-scene.js", () => ({
  OverlayScene: class {
    time = {
      addEvent: ({ callback }: { callback: () => void }) => {
        ticks.push(callback);
        return { remove: () => {} };
      },
    };
    protected openOverlay(options: Opened): void {
      opened.push(options);
    }
    protected close(then?: () => void): void {
      then?.();
    }
  },
}));
const { EndTurnConfirmOverlay } = await import("./end-turn-confirm.js");

function ask(buttonsOnly?: boolean, box = new EndTurnConfirmOverlay()) {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  box.create({ sentence: "?", from: "Title", onConfirm, onCancel, ...(buttonsOnly ? { buttonsOnly } : {}) });
  return { box, onConfirm, onCancel, shown: opened.at(-1)! };
}

describe("the question box", () => {
  beforeEach(() => void (opened.length = ticks.length = 0));

  it("takes Start for yes and backing out for no, again after a question only its buttons answer", () => {
    // One scene asks every question: Phaser keeps it.
    const { box } = ask(true);
    const { shown, onConfirm, onCancel } = ask(undefined, box);
    shown.route.onPause!();
    expect(onConfirm).toHaveBeenCalledOnce();
    shown.route.onCancel();
    shown.onDismiss();
    expect(onCancel).toHaveBeenCalledTimes(2);
  });

  it("with `buttonsOnly`, takes no early press and leaves the question open when the player backs out", () => {
    const { shown, onConfirm, onCancel } = ask(true);
    shown.onPress("cancel");
    expect(shown.route.blocked!()).toBe(true);
    for (let n = 0; n < 10; n++) ticks[0]!();
    expect(shown.route.blocked!()).toBe(false);
    shown.route.onPause?.();
    shown.route.onCancel();
    shown.onDismiss();
    expect(onConfirm).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
    shown.onPress("cancel");
    expect(onCancel).toHaveBeenCalledOnce();
  });
});
