// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SCENES } from "../../scenes/keys.js";
import { MEDIA_SETUP_KEY } from "../../view/media-setup-model.js";

const goToScreen = vi.fn();
vi.mock("../../ui/transitions.js", () => ({ goToScreen: (...args: unknown[]) => goToScreen(...args) }));
vi.mock("./mount-media-strip.js", () => ({ startMediaStrip: () => {} }));

const pack = (name: string, dir: string) => ({ name, dir, size: 10, url: "", sha256: "aa" });
const fake = {
  available: true,
  packs: [pack("card-art-core", "assets/card-art/bundles/cards"), pack("music-title", "music/title")],
  installed: [] as { name: string; sha256: string }[],
  started: [] as unknown[],
  running: false,
  state: { installed: [] } as object | null,
};
const store = {
  get available() {
    return fake.available;
  },
  packs: fake.packs,
  refresh: async () => {},
  mediaState: { get: () => fake.state },
  installedNames: { get: () => new Set(fake.installed.filter((p) => p.sha256 === "aa").map((p) => p.name)) },
  presentNames: { get: () => new Set(fake.installed.map((p) => p.name)) },
  running: { get: () => fake.running },
  start: async (...args: unknown[]) => void fake.started.push(args),
};
vi.mock("../../shared/stores/media-download.store.js", () => ({ mediaDownload: () => store }));

const { mountMediaSetup, mediaSetupDue, resetMediaSetupForTests } = await import("./mount-media-setup.js");

function router(scene: string) {
  const listeners = new Set<(change: { route: { scene: string } }) => void>();
  return {
    current: { scene },
    onChange: (l: (change: { route: { scene: string } }) => void) => (listeners.add(l), () => listeners.delete(l)),
    go(next: string) {
      this.current = { scene: next };
      for (const l of listeners) l({ route: { scene: next } });
    },
    listeners,
  };
}
const scene = { scene: { key: "title" } } as never;

beforeEach(() => {
  localStorage.clear();
  goToScreen.mockClear();
  resetMediaSetupForTests();
  Object.assign(fake, { available: true, installed: [], started: [], running: false, state: { installed: [] } });
});

describe("when the media flow is due", () => {
  it("is due only with a bridge and cards missing", async () => {
    expect(await mediaSetupDue(store as never)).toBe(true);
    fake.installed = [{ name: "card-art-core", sha256: "aa" }];
    expect(await mediaSetupDue(store as never)).toBe(false);
    fake.installed = [];
    fake.available = false;
    expect(await mediaSetupDue(store as never)).toBe(false);
  });

  it("routes to the flow from Title, once", async () => {
    expect(await mountMediaSetup(() => scene, router(SCENES.title) as never)).toBe(true);
    expect(goToScreen).toHaveBeenCalledWith(scene, SCENES.mediaSetup);
    expect(await mountMediaSetup(() => scene, router(SCENES.title) as never)).toBe(false);
    expect(goToScreen).toHaveBeenCalledTimes(1);
  });

  it("leaves a launch link's screen alone and offers the flow when Title shows", async () => {
    vi.useFakeTimers();
    const r = router(SCENES.roomLobby);
    expect(await mountMediaSetup(() => scene, r as never)).toBe(false);
    expect(goToScreen).not.toHaveBeenCalled();
    r.go(SCENES.title);
    await vi.advanceTimersByTimeAsync(1);
    expect(goToScreen).toHaveBeenCalledWith(scene, SCENES.mediaSetup);
    expect(r.listeners.size).toBe(0);
    vi.useRealTimers();
  });

  it("downloads quietly, Wi-Fi only, for a player who finished the flow, with no routing", async () => {
    localStorage.setItem(
      MEDIA_SETUP_KEY,
      JSON.stringify({ updating: false, whySeen: true, finished: true, parts: ["cards", "music"] }),
    );
    expect(await mountMediaSetup(() => scene, router(SCENES.title) as never)).toBe(false);
    expect(goToScreen).not.toHaveBeenCalled();
    expect(fake.started).toHaveLength(1);
    expect(fake.started[0]).toEqual(["en", new Set(["cards"]), { wifiOnly: true }]);
  });
});
