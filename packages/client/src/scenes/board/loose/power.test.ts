import { afterEach, describe, expect, it, vi } from "vitest";
import type { GameState, PlayerId } from "@mc/engine";

const pictures = vi.hoisted(() => ({
  ensurePictureLoaded: vi.fn(),
  ensureBakedPictureLoaded: vi.fn(),
  releasePicture: vi.fn(),
  bakedKeyOf: (picture: { key: string }, slot: { width: number }) => `${picture.key}@${slot.width}`,
}));
vi.mock("../../../art/pictures.js", () => pictures);
vi.mock("../../../art/power-art.js", () => ({
  POWER_ART: new Map(
    ["thor", "thor-marks", "hawkeye", "hawkeye-marks", "iron-man", "iron-man-marks"].map((name) => [
      name,
      { key: `art/powers/${name}`, url: `mcart:powers/${name}.webp` },
    ]),
  ),
}));

const { setInstalledArt } = await import("../../../art/art-url.js");
const { playPower, readyPowers, releasePowers } = await import("./power.js");

const file = (name: string): [string, string] => [`powers/${name}.webp`, `asset://${name}.webp`];
const install = (...names: string[]): void => setInstalledArt(Object.fromEntries(names.map(file)));
const loaded = (): string[] => pictures.ensurePictureLoaded.mock.calls.map(([, picture]) => picture.url);
const released = (): string[] => pictures.releasePicture.mock.calls.map(([, key]) => key);

const game = (turn: string): GameState =>
  ({
    step: { activePlayerId: turn },
    players: [
      { playerId: "p1", identity: { instanceId: "one" }, playArea: ["ally"] },
      { playerId: "p2", identity: { instanceId: "two" }, playArea: [] },
    ],
    instances: { one: { cardId: "06001a" }, two: { cardId: "01029a" }, ally: { cardId: "01066" } },
  }) as unknown as GameState;
const p1 = "p1" as PlayerId;

describe("the sheets of the powers", () => {
  const scene = { renderer: { gl: {} } } as never;
  afterEach(() => {
    releasePowers(scene);
    vi.clearAllMocks();
    vi.unstubAllGlobals();
    setInstalledArt({});
  });

  it("loads the installed app's own files, for the hero looked at and their allies", () => {
    install("thor", "thor-marks", "hawkeye");
    readyPowers(scene, game("p1"), p1);
    expect(loaded()).toEqual(["asset://thor.webp", "asset://thor-marks.webp", "asset://hawkeye.webp"]);
  });

  it("loads nothing where the art is not downloaded", () => {
    readyPowers(scene, game("p1"), p1);
    expect(loaded()).toEqual([]);
  });

  it("loads nothing for the canvas renderer, which cannot draw them", () => {
    install("thor");
    readyPowers({ renderer: {} } as never, game("p1"), p1);
    expect(loaded()).toEqual([]);
  });

  it("has the power of whoever's turn it is too, and lets it go once it is not", () => {
    install("thor", "iron-man");
    readyPowers(scene, game("p2"), p1);
    expect(loaded()).toEqual(["asset://thor.webp", "asset://iron-man.webp"]);
    readyPowers(scene, game("p1"), p1);
    expect(released()).toEqual(["art/powers/iron-man"]);
  });

  it("keeps the power being played though the ally who used it is gone", () => {
    install("thor", "hawkeye");
    readyPowers(scene, game("p1"), p1);
    const after = game("p1");
    readyPowers(scene, { ...after, players: after.players.map((p) => ({ ...p, playArea: [] })) }, p1, ["hawkeye"]);
    expect(released()).toEqual([]);
  });

  it.each([
    [
      "half-size",
      "an iPhone",
      2048,
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1",
    ],
    ["half-size", "the Linux app", 2048, "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/605.1.15 Safari/605.1.15"],
    [
      "three-quarter-size",
      "an Android phone",
      3072,
      "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36",
    ],
  ])("keeps %s sheets on %s, as far as its budget goes", (_size, _device, side, userAgent) => {
    vi.stubGlobal("navigator", { userAgent, maxTouchPoints: 0 });
    install("thor", "thor-marks", "hawkeye", "hawkeye-marks", "iron-man", "iron-man-marks");
    readyPowers(scene, game("p2"), p1);
    expect(loaded()).toEqual([]);
    const baked = pictures.ensureBakedPictureLoaded.mock.calls.map(([, { url }, { width }]) => [url, width]);
    expect(baked).toEqual([
      ["asset://thor.webp", side],
      ["asset://thor-marks.webp", side / 2],
      ["asset://iron-man.webp", side],
      ["asset://iron-man-marks.webp", side / 2],
    ]);
    readyPowers(scene, game("p1"), p1);
    expect(released()).toEqual([`art/powers/iron-man@${side}`, `art/powers/iron-man-marks@${side / 2}`]);
  });

  it("lets them all go as the table closes", () => {
    install("thor", "thor-marks");
    readyPowers(scene, game("p1"), p1);
    releasePowers(scene);
    expect(released()).toEqual(["art/powers/thor", "art/powers/thor-marks"]);
  });

  it("draws the two nearest frames over the target, mirrored from the right, and nothing once it is over", () => {
    install("iron-man");
    interface Quad {
      visible: boolean;
      scale: number[];
      uniforms: () => Record<string, unknown>;
    }
    const drawn: Quad[] = [];
    const table = {
      textures: { exists: () => true, get: () => ({ source: [{ width: 3960, height: 3942 }] }) },
      scale: { gameSize: { width: 1440, height: 900 } },
      add: {
        shader: (config: { setupUniforms: (set: (name: string, value: unknown) => void) => void }) => {
          const quad = {
            visible: true,
            scale: [] as number[],
            uniforms: () => {
              const all: Record<string, unknown> = {};
              config.setupUniforms((name, value) => void (all[name] = value));
              return all;
            },
            setOrigin: () => quad,
            setRotation: () => quad,
            setPosition: () => quad,
            setScale: (x: number, y: number) => ((quad.scale = [x, y]), quad),
            setVisible: (on: boolean) => ((quad.visible = on), quad),
          };
          drawn.push(quad);
          return quad;
        },
      },
    } as never;
    const clip = playPower(table, "iron-man", { x: 900, y: 600 }, { x: 300, y: 100, width: 120, height: 174 })!;
    const [quad] = drawn;
    expect(quad!.scale[0]).toBe(-quad!.scale[1]!);
    clip.place(-560);
    // Rows are counted from the bottom, so the first frame is in the top one, the ninth.
    expect(quad!.uniforms()).toMatchObject({ uFrame: [0, 8], uNext: [1, 8], uMix: 0 });
    clip.place(1100);
    expect(quad!.uniforms()).toMatchObject({ uFrame: [5, 0], uNext: [5, 0] });
    clip.place(1101);
    expect(quad!.visible).toBe(false);
  });

  it("plays nothing while a sheet is still on its way", () => {
    install("thor");
    const waiting = { textures: { exists: () => false }, scale: { gameSize: { width: 1440, height: 900 } } } as never;
    expect(playPower(waiting, "thor", { x: 0, y: 0 }, { x: 300, y: 0, width: 60, height: 87 })).toBeNull();
  });
});
