// @vitest-environment happy-dom
/** Escape on a stop that has taken the arrows lets them go first; the screen's cancel waits for the next press. */
import { describe, expect, it, vi } from "vitest";

vi.mock("phaser", () => {
  class Scene {}
  return { default: { Scene, Scenes: { Events: { SHUTDOWN: "shutdown" } }, Math: {}, Input: { Keyboard: {} } } };
});
vi.mock("../session.js", () => ({ appSession: () => ({ settings: { keyboardHand: "left" } }) }));
vi.mock("../ui/widgets.js", () => ({ McSelectionRing: class {} }));
vi.mock("../services/overlays.js", () => ({ overlays: {} }));

const { FocusRoute } = await import("./focus-route.js");

describe("FocusRoute cancel", () => {
  it("asks the focused stop to release before it cancels the screen", () => {
    const keydown: ((event: unknown) => void)[] = [];
    const nothing = () => undefined;
    const events = { on: nothing, once: nothing, off: nothing };
    const scene = {
      events,
      input: {
        enabled: true,
        keyboard: {
          enabled: true,
          on: (name: string, run: (event: unknown) => void) => void (name.startsWith("keydown") && keydown.push(run)),
          once: nothing,
          off: nothing,
          addCapture: nothing,
          removeCapture: nothing,
        },
      },
      sys: { settings: { key: "Test" }, game: { events } },
      game: { events, loop: { frame: 1 } },
      time: { now: 0 },
      scene: { key: "Test", manager: { getScenes: () => [], getScene: () => null, isActive: () => false, scenes: [] } },
    };
    const onCancel = vi.fn();
    let holding = true;
    const release = vi.fn(() => {
      const was = holding;
      holding = false;
      return was;
    });
    const route = new FocusRoute(scene as never, {
      onCancel,
      ring: () => ({ show: nothing, hide: nothing, destroy: nothing }) as never,
    });
    route.set(
      ["place"],
      new Map([["place", { rect: { x: 0, y: 0, width: 10, height: 10 }, activate: nothing, release }]]),
    );
    route.focusKey("place");
    const escape = () => {
      for (const run of keydown) {
        const held = { repeat: false, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false };
        run({ code: "Escape", key: "Escape", ...held, preventDefault: nothing });
      }
    };
    escape();
    expect(release).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
    escape();
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
