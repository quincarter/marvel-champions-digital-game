import { afterEach, describe, expect, it, vi } from "vitest";
import type Phaser from "phaser";
import type { FocusStop } from "../scenes/focus-route.js";

vi.mock("phaser", () => ({ default: { Scenes: { Events: { SHUTDOWN: "shutdown" } } } }));
vi.mock("./theme.js", () => ({ caseOf: (_: unknown, text: string) => text, cssOf: String, textStyle: () => ({}) }));
vi.mock("../art/title-art.js", () => ({ TITLE_ART: [], pickTitleArtFor: () => null, titleArtSizeOf: () => null }));
vi.mock("../art/pictures.js", () => ({ ensurePictureLoaded: vi.fn() }));
vi.mock("../platform/screen-settings.js", () => ({ pictureDensity: () => 1 }));
vi.mock("../session.js", () => ({ appSession: () => ({ settings: { reducedMotion: true } }) }));
vi.mock("./widgets.js", () => ({
  McButton: class {
    destroy(): void {}
  },
}));

/** What a keyboard or a controller could press on the screen as last drawn. */
let stops: ReadonlyMap<string, FocusStop> = new Map();
vi.mock("../scenes/focus-route.js", () => ({
  FocusRoute: class {
    set(_: readonly string[], shown: ReadonlyMap<string, FocusStop>): void {
      stops = shown;
    }
  },
}));

const { SharedReplayLoading } = await import("./replay-link-loading.js");

/** Any Phaser object: every call on it gives it back. */
const drawn: unknown = new Proxy({ height: 20 } as Record<string, unknown>, {
  get: (target, key) => target[key as string] ?? (() => drawn),
});

function screen(openInApp: (() => void) | null) {
  const toMenu = vi.fn();
  const scene = {
    scale: { gameSize: { width: 1280, height: 800 }, on: vi.fn() },
    events: { once: vi.fn() },
    cameras: { main: { setBackgroundColor: vi.fn() } },
    tweens: { killTweensOf: vi.fn() },
    add: { text: () => drawn, graphics: () => drawn },
  } as unknown as Phaser.Scene;
  const loading = new SharedReplayLoading(scene, toMenu, openInApp, "live");
  return { loading, toMenu, press: () => stops.get("replay-link-action")!.activate() };
}

/** Whether `promise` has settled, once everything already under way has run. */
async function settled(promise: Promise<void>): Promise<boolean> {
  let done = false;
  void promise.then(() => (done = true));
  await new Promise((resolve) => setTimeout(resolve));
  return done;
}

afterEach(() => {
  stops = new Map();
});

describe("the choice between the desktop app and the browser", () => {
  it("waits for the player, and going on in the browser is not leaving", async () => {
    const { loading, toMenu, press } = screen(vi.fn());
    const choice = loading.appChoice();
    loading.ready();
    expect(await settled(choice)).toBe(false);
    press();
    expect(await settled(choice)).toBe(true);
    expect(toMenu).not.toHaveBeenCalled();
    press();
    expect(toMenu).toHaveBeenCalledOnce();
  });

  it("is over when the link fails: the first press goes to the menu", async () => {
    const { loading, toMenu, press } = screen(vi.fn());
    void loading.appChoice();
    loading.ready();
    await settled(Promise.resolve());
    loading.fail("replay.link.offline");
    press();
    expect(toMenu).toHaveBeenCalledOnce();
  });

  it("is over when the link failed before the screen was ready", async () => {
    const { loading, toMenu, press } = screen(vi.fn());
    void loading.appChoice();
    loading.fail("replay.link.offline");
    loading.ready();
    await settled(Promise.resolve());
    press();
    expect(toMenu).toHaveBeenCalledOnce();
  });
});
