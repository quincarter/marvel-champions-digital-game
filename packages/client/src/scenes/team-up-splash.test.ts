/** The Team-Up splash's banner is worded in the language that is on. */
import { afterEach, expect, test, vi } from "vitest";
import { useEnglish, useSpanish } from "../i18n/test-language.js";

vi.mock("phaser", () => ({ default: { Scene: class {}, Scenes: { Events: { SHUTDOWN: "shutdown" } } } }));
vi.mock("../art/pictures.js", () => ({ ensurePictureLoaded: () => "picture" }));
vi.mock("../ui/theme.js", () => ({ textStyle: () => ({}) }));
vi.mock("../ui/destroy-children.js", () => ({ destroyChildren: () => {} }));
vi.mock("../ui/transitions.js", () => ({
  OverlayMotion: class {
    readonly leaving = false;
    enter(): void {}
  },
}));
vi.mock("./extra-input.js", () => ({ bindExtraInput: () => {} }));
vi.mock("./overlay/silenced-input.js", () => ({ lockInput: () => null, releaseInput: () => {} }));

const { TeamUpSplashOverlay } = await import("./team-up-splash.js");

afterEach(() => {
  useEnglish();
  vi.unstubAllGlobals();
});

/** Stands in for any Phaser object: every property and call answers with another one. */
const anything = (): unknown => {
  const target = (): void => {};
  const proxy: unknown = new Proxy(target, { get: () => proxy, apply: () => proxy });
  return proxy;
};

function banner(label: string): string {
  vi.stubGlobal("__MC_TEST_HOOKS__", false);
  const written: string[] = [];
  const add = new Proxy(
    {},
    {
      get:
        (_target, name) =>
        (...args: unknown[]) => {
          if (name === "text") written.push(args[2] as string);
          return anything();
        },
    },
  );
  const scene = new TeamUpSplashOverlay();
  Object.assign(scene, {
    add,
    input: { keyboard: null },
    scale: { gameSize: { width: 1200, height: 800 }, on: () => {}, off: () => {} },
    events: { once: () => {} },
    scene: { get: () => null, isActive: () => false, stop: () => {} },
    textures: { get: () => ({ getSourceImage: () => ({ width: 800, height: 600 }) }) },
    tweens: anything(),
  });
  scene.create({ label, picture: {} as never });
  return written[0]!;
}

test("the banner says Team-Up, or Equipo in Spanish", () => {
  expect(banner("Gambit and Rogue")).toBe("TEAM-UP: GAMBIT AND ROGUE");
  useSpanish();
  expect(banner("Gambito y Pícara")).toBe("EQUIPO: GAMBITO Y PÍCARA");
});
