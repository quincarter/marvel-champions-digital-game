/** How to play over the Board: leaving it for a screen leaves the game under it too; a lesson restarts the Board instead. */
import { describe, expect, it, vi } from "vitest";

vi.mock("phaser", () => ({ default: { Scenes: { Events: { SHUTDOWN: "shutdown" } } } }));
vi.mock("../../views/how-to-play/mc-how-to-play-page/mc-how-to-play-page.js", () => ({}));
vi.mock("@mc/ui", () => ({}));
vi.mock("../../dom/element-region.js", () => ({}));
vi.mock("../../dom/dom-ring.js", () => ({}));
vi.mock("../focus-route.js", () => ({}));
vi.mock("../../dom/control-glyphs.js", () => ({}));
vi.mock("../../ui/transitions.js", () => ({}));

const { overlayHost } = await import("./overlay.js");
const { SCENES } = await import("../keys.js");

function hubOver(boardUp: boolean) {
  const shutdown: (() => void)[] = [];
  const scene = {
    events: { once: (_event: string, fn: () => void) => shutdown.push(fn) },
    scene: { isPaused: () => false, stop: vi.fn() },
  };
  const base = { isActive: (key: string) => boardUp && key === SCENES.board, leave: vi.fn() };
  const host = overlayHost(scene as never, base as never);
  return { scene, base, host, shutdown };
}

describe("How to play over the Board", () => {
  it("Back to the Title leaves the game under the hub once the hub has gone", () => {
    const s = hubOver(true);
    s.host.leave(SCENES.title);
    expect(s.base.leave).toHaveBeenCalledWith(SCENES.title, undefined);
    expect(s.scene.scene.stop).not.toHaveBeenCalled();
    for (const fn of s.shutdown) fn();
    expect(s.scene.scene.stop).toHaveBeenCalledWith(SCENES.board);
  });

  it("a lesson's game restarts the Board: nothing stops it", () => {
    const s = hubOver(true);
    s.host.leave(SCENES.board);
    expect(s.shutdown).toHaveLength(0);
    expect(s.base.leave).toHaveBeenCalledWith(SCENES.board, undefined);
  });

  it("with no game under it, nothing is stopped", () => {
    const s = hubOver(false);
    s.host.leave(SCENES.howToWin, { backTo: "howToPlay" });
    for (const fn of s.shutdown) fn();
    expect(s.scene.scene.stop).not.toHaveBeenCalled();
  });
});
