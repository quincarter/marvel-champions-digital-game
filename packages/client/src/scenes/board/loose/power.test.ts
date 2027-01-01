import { afterEach, describe, expect, it, vi } from "vitest";
import type { GameState, PlayerId } from "@mc/engine";

const pictures = vi.hoisted(() => ({ ensurePictureLoaded: vi.fn(), releasePicture: vi.fn() }));
vi.mock("../../../art/pictures.js", () => pictures);
vi.mock("../../../art/power-art.js", () => ({
  POWER_ART: new Map(
    ["thor", "thor-marks", "hawkeye", "iron-man", "iron-man-marks"].map((name) => [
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
  const scene = {} as never;
  afterEach(() => {
    releasePowers(scene);
    vi.clearAllMocks();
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

  it("has the power of whoever's turn it is too, and lets it go once it is not", () => {
    install("thor", "iron-man");
    readyPowers(scene, game("p2"), p1);
    expect(loaded()).toEqual(["asset://thor.webp", "asset://iron-man.webp"]);
    readyPowers(scene, game("p1"), p1);
    expect(released()).toEqual(["art/powers/iron-man"]);
  });

  it("lets them all go as the table closes", () => {
    install("thor", "thor-marks");
    readyPowers(scene, game("p1"), p1);
    releasePowers(scene);
    expect(released()).toEqual(["art/powers/thor", "art/powers/thor-marks"]);
  });

  it("plays nothing while a sheet is still on its way", () => {
    install("thor");
    const waiting = { textures: { exists: () => false }, scale: { gameSize: { width: 1440, height: 900 } } } as never;
    expect(playPower(waiting, "thor", { x: 0, y: 0 }, { x: 300, y: 0, width: 60, height: 87 })).toBeNull();
  });
});
