import { afterEach, describe, expect, it, vi } from "vitest";
import type { GameState, PlayerId } from "@mc/engine";

const pictures = vi.hoisted(() => ({
  ensurePictureLoaded: vi.fn(),
  ensureBakedPictureLoaded: vi.fn(),
  releasePicture: vi.fn(),
  onPictureLoadFailed: vi.fn((_listener: (key: string) => void) => () => undefined),
  bakedKeyOf: (picture: { key: string }, slot: { width: number }) => `${picture.key}@${slot.width}`,
}));
vi.mock("../../../art/pictures.js", () => pictures);
vi.mock("../../../art/power-art.js", () => ({
  POWER_ART: new Map(
    [
      "captain-marvel",
      "thor",
      "thor-marks",
      "wolverine",
      "wolverine-marks",
      "iron-man",
      "iron-man-marks",
      "storm",
      "storm-sky",
      "storm-marks",
      "spider-man",
      "spider-man-marks",
      "spider-man-kick",
      "msm",
      "drs",
      "deadpool",
      "deadpool-marks",
      "gamora",
      "gamora-marks",
    ].map((name) => [name, { key: `art/powers/${name}`, url: `mcart:powers/${name}.webp` }]),
  ),
}));

const { setInstalledArt } = await import("../../../art/art-url.js");
const { cardArtGives } = await import("../../../art/memory-budget.js");
const { marksFit, playPower, powerReady, readyPowers: ready, releasePowers } = await import("./power.js");
type Ready = Parameters<typeof ready>;
const atOnce: Ready[4] = (go) => (go(), () => undefined);
const readyPowers = (scene: Ready[0], game: Ready[1], seat: Ready[2], playing: Ready[3] = [], whenStill = atOnce) =>
  ready(scene, game, seat, playing, whenStill);

const file = (name: string): [string, string] => [`powers/${name}.webp`, `asset://${name}.webp`];
const install = (...names: string[]): void => setInstalledArt(Object.fromEntries(names.map(file)));
const loaded = (): string[] => pictures.ensurePictureLoaded.mock.calls.map(([, picture]) => picture.url);
const released = (): string[] => pictures.releasePicture.mock.calls.map(([, key]) => key);

const game = (turn: string): GameState =>
  ({
    step: { activePlayerId: turn },
    players: [
      { playerId: "p1", identity: { instanceId: "one" }, playArea: ["ally"], hand: [], resolving: [] },
      { playerId: "p2", identity: { instanceId: "two" }, playArea: [], hand: [], resolving: [] },
    ],
    instances: { one: { cardId: "06001a" }, two: { cardId: "01029a" }, ally: { cardId: "32041" } },
  }) as unknown as GameState;
const p1 = "p1" as PlayerId;

it("lifts a card with Jessica Jones only where there is one, however large it is", () => {
  const at = { x: 400, y: 60 };
  const card = { ...at, width: 325, height: 455 };
  const side = { ...at, width: 260, height: 900 };
  const tile = { ...at, width: 245, height: 129 };
  expect([card, side, tile].map((rect) => marksFit("jessica-jones", rect))).toEqual([true, false, false]);
  // A villain's part of a side two of them share may have a card's shape.
  expect(marksFit("jessica-jones", card, true)).toBe(false);
  expect(marksFit("iron-man", side)).toBe(true);
});

describe("the sheets of the powers", () => {
  const scene = { renderer: { gl: {} }, textures: { exists: () => false } } as never;
  afterEach(() => {
    releasePowers(scene);
    vi.clearAllMocks();
    vi.unstubAllGlobals();
    setInstalledArt({});
  });

  it("loads the installed app's own files, for the hero looked at and their allies", () => {
    install("thor", "thor-marks", "wolverine");
    readyPowers(scene, game("p1"), p1);
    expect(loaded()).toEqual(["asset://thor.webp", "asset://thor-marks.webp", "asset://wolverine.webp"]);
  });

  it("has each wait for a still table, in full size and a phone's", () => {
    install("thor");
    const whenStill = () => () => undefined;
    readyPowers(scene, game("p1"), p1, [], whenStill);
    expect(pictures.ensurePictureLoaded.mock.lastCall?.at(-1)).toBe(whenStill);
    vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 (Linux; Android 15) Chrome/140 Mobile" });
    readyPowers(scene, game("p1"), p1, [], whenStill);
    expect(pictures.ensureBakedPictureLoaded.mock.lastCall?.at(-1)).toBe(whenStill);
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

  it("has everyone's while there is room, so no turn and no one striking out of theirs waits for a sheet", () => {
    install("thor", "iron-man");
    readyPowers(scene, game("p1"), p1);
    expect(loaded()).toEqual(["asset://thor.webp", "asset://iron-man.webp"]);
    readyPowers(scene, game("p2"), p1);
    expect(released()).toEqual([]);
  });

  it("does not ask again at every draw for one that failed", () => {
    install("thor", "iron-man");
    readyPowers(scene, game("p1"), p1);
    for (const [listener] of pictures.onPictureLoadFailed.mock.calls) listener("art/powers/thor");
    readyPowers(scene, game("p1"), p1);
    expect(loaded()).toEqual(["asset://thor.webp", "asset://iron-man.webp", "asset://iron-man.webp"]);
  });

  it("has the power of a card in hand, or being played, before the other heroes' on a phone", () => {
    vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 (Linux; Android 15; Pixel 10)", maxTouchPoints: 5 });
    install("spider-man", "spider-man-marks", "spider-man-kick", "msm", "drs", "wolverine", "captain-marvel");
    const baked = (): string[] => pictures.ensureBakedPictureLoaded.mock.calls.map(([, { key }]) => key.slice(11));
    const spiderMan = { hand: [] as string[], resolving: [] as string[], playArea: [] as string[], turn: "p1" };
    const draw = (seat = p1): void => {
      pictures.ensureBakedPictureLoaded.mockClear();
      const player = (id: string) => ({
        playerId: id,
        identity: { instanceId: id },
        playArea: [],
        hand: [],
        resolving: [],
      });
      const players = [{ ...player("p1"), ...spiderMan }, player("p2"), player("p3")];
      const cards = { p1: "01001a", p2: "05001a", p3: "09001a", kick: "01005", ally: "32041", inHand: "01066" };
      const instances = Object.fromEntries(Object.entries(cards).map(([id, cardId]) => [id, { cardId }]));
      readyPowers(scene, { ...game(spiderMan.turn), players, instances } as unknown as GameState, seat);
    };
    draw();
    expect(baked()).toEqual(["spider-man", "spider-man-marks", "msm", "drs"]);
    spiderMan.hand = ["kick"];
    draw();
    expect(baked()).toEqual(["spider-man", "spider-man-marks", "spider-man-kick", "msm"]);
    spiderMan.playArea = ["ally"];
    draw();
    expect(baked()).toEqual(["spider-man", "spider-man-marks", "spider-man-kick", "wolverine"]);
    // An ally still in hand may never be played: theirs is the last, after one who can strike now.
    spiderMan.hand = ["inHand"];
    draw();
    expect(baked()).toEqual(["spider-man", "spider-man-marks", "wolverine", "msm"]);
    // Played by someone else than the hero looked at and the one whose turn it is.
    Object.assign(spiderMan, { hand: [], resolving: ["kick"], turn: "p3" });
    draw("p2" as PlayerId);
    expect(baked().slice(0, 3)).toEqual(["msm", "drs", "spider-man-kick"]);
  });

  it("keeps the power being played though the ally who used it is gone", () => {
    install("thor", "wolverine");
    readyPowers(scene, game("p1"), p1);
    const after = game("p1");
    readyPowers(scene, { ...after, players: after.players.map((p) => ({ ...p, playArea: [] })) }, p1, ["wolverine"]);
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
    [
      "three-quarter-size",
      "a tablet asking for desktop sites",
      3072,
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36",
      10,
    ],
  ])("keeps %s sheets on %s, as far as its budget goes", (_size, _device, side, userAgent, maxTouchPoints = 0) => {
    vi.stubGlobal("navigator", { userAgent, maxTouchPoints });
    install("thor", "thor-marks", "wolverine", "wolverine-marks", "iron-man", "iron-man-marks");
    readyPowers(scene, game("p2"), p1);
    expect(loaded()).toEqual([]);
    const baked = pictures.ensureBakedPictureLoaded.mock.calls.map(([, { url }, { width }]) => [url, width]);
    expect(baked).toEqual([
      ["asset://thor.webp", side],
      ["asset://thor-marks.webp", side / 2],
      ["asset://iron-man.webp", side],
      ["asset://iron-man-marks.webp", side / 2],
    ]);
    // On his own turn his ally goes before the other hero.
    readyPowers(scene, game("p1"), p1);
    expect(released()).toEqual([`art/powers/iron-man@${side}`, `art/powers/iron-man-marks@${side / 2}`]);
  });

  it("has room beside Storm, the largest, for one more on a phone", () => {
    for (const userAgent of ["iPhone", "Android"]) {
      pictures.ensureBakedPictureLoaded.mockClear();
      vi.stubGlobal("navigator", { userAgent, maxTouchPoints: 5 });
      install("storm", "storm-sky", "storm-marks", "iron-man", "iron-man-marks");
      const both = game("p2");
      const instances = { ...both.instances, one: { cardId: "36001a" } } as unknown as GameState["instances"];
      readyPowers(scene, { ...both, instances }, p1);
      expect(pictures.ensureBakedPictureLoaded, userAgent).toHaveBeenCalledTimes(5);
      releasePowers(scene);
    }
  });

  it("keeps a power whose marks alone failed", () => {
    install("thor", "thor-marks");
    readyPowers(scene, game("p1"), p1);
    for (const [listener] of pictures.onPictureLoadFailed.mock.calls) listener("art/powers/thor-marks");
    readyPowers(scene, game("p1"), p1);
    expect(released()).toEqual(["art/powers/thor-marks"]);
  });

  it("has none for Deadpool until what he draws is in too", () => {
    install("deadpool", "deadpool-marks");
    const exists = (key: string): boolean => key === "art/powers/deadpool";
    expect(powerReady({ textures: { exists } } as never, "deadpool")).toBe(false);
    expect(powerReady({ textures: { exists: () => true } } as never, "deadpool")).toBe(true);
  });

  it("does not load Deadpool alone where what he draws is missing", () => {
    install("deadpool");
    const table = { ...game("p1"), instances: { one: { cardId: "44001a" }, two: {}, ally: {} } };
    readyPowers(scene, table as unknown as GameState, p1);
    expect(loaded()).toEqual([]);
    install("deadpool", "deadpool-marks");
    readyPowers(scene, table as unknown as GameState, p1);
    expect(loaded()).toEqual(["asset://deadpool.webp", "asset://deadpool-marks.webp"]);
  });

  it("queues one warm-up however many sheets land, and gives it up as the table closes", () => {
    install("thor");
    const table = { renderer: { gl: {} }, textures: { exists: () => true } } as never;
    const waiting: object[] = [];
    const whenStill = (go: () => void) => (waiting.push(go), () => void waiting.splice(waiting.indexOf(go), 1));
    readyPowers(table, game("p1"), p1, [], whenStill);
    readyPowers(table, game("p1"), p1, [], whenStill);
    expect(waiting).toHaveLength(1);
    releasePowers(table);
    expect(waiting).toHaveLength(0);
  });

  it("takes its memory from the card pictures' on a phone", () => {
    vi.stubGlobal("navigator", { userAgent: "iPhone", maxTouchPoints: 5 });
    install("thor");
    readyPowers(scene, game("p1"), p1);
    expect(cardArtGives()).toBe(2048 * 2048 * 4);
    releasePowers(scene);
    expect(cardArtGives()).toBe(0);
  });

  it("lets them all go as the table closes", () => {
    install("thor", "thor-marks");
    readyPowers(scene, game("p1"), p1);
    releasePowers(scene);
    expect(released()).toEqual(["art/powers/thor", "art/powers/thor-marks"]);
  });

  interface Quad {
    scene: object | null;
    sheet: string;
    at: number[];
    size: number;
    visible: boolean;
    scale: number[];
    turned: number;
    uniforms: () => Record<string, unknown>;
  }
  const drawing = () => {
    const drawn: Quad[] = [];
    const table = {
      textures: { exists: () => true, get: () => ({ source: [{ width: 3960, height: 3942 }] }) },
      scale: { gameSize: { width: 1440, height: 900 } },
      add: {
        shader: (
          config: { setupUniforms: (set: (name: string, value: unknown) => void) => void },
          ...rest: unknown[]
        ) => {
          const quad = {
            scene: {} as object | null,
            destroy: () => void (quad.scene = null),
            sheet: (rest[4] as string[])[0]!,
            at: [rest[0], rest[1]] as number[],
            size: rest[2] as number,
            visible: true,
            scale: [] as number[],
            turned: 0,
            uniforms: () => {
              const all: Record<string, unknown> = {};
              config.setupUniforms((name, value) => void (all[name] = value));
              return all;
            },
            setOrigin: () => quad,
            setRotation: (by: number) => ((quad.turned = by), quad),
            setPosition: (x: number, y: number) => ((quad.at = [x, y]), quad),
            setScale: (x: number, y: number) => ((quad.scale = [x, y]), quad),
            setVisible: (on: boolean) => ((quad.visible = on), quad),
          };
          drawn.push(quad);
          return quad;
        },
      },
    } as never;
    return { drawn, table };
  };

  it("draws the two nearest frames over the target, mirrored from the right, and nothing once it is over", () => {
    install("iron-man");
    const { drawn, table } = drawing();
    const rect = { x: 300, y: 100, width: 120, height: 174 };
    const clip = playPower(table, "iron-man", { x: 900, y: 600 }, rect, [])!;
    const [quad] = drawn;
    expect(quad!.scale[0]).toBe(-quad!.scale[1]!);
    clip.place(-560);
    // Rows are counted from the bottom, so the first frame is in the top one, the ninth.
    expect(quad!.uniforms()).toMatchObject({ uFrame: [0, 8], uNext: [1, 8], uMix: 0 });
    clip.place(1085);
    // The last frame still holds a little smoke: it is all but gone before the picture is.
    expect(quad!.uniforms()).toMatchObject({ uFrame: [5, 0], uNext: [5, 0], uAlpha: 0.1 });
    clip.place(1100);
    expect(quad!.visible).toBe(false);
  });

  it("plays nothing while a sheet is still on its way", () => {
    install("thor");
    const waiting = { textures: { exists: () => false }, scale: { gameSize: { width: 1440, height: 900 } } } as never;
    expect(playPower(waiting, "thor", { x: 0, y: 0 }, { x: 300, y: 0, width: 60, height: 87 }, [])).toBeNull();
  });

  it("ends them at the card a beaten one's wide tile turns into", () => {
    install("gamora", "gamora-marks");
    const { drawn, table } = drawing();
    const rect = { x: 600, y: 100, width: 175, height: 135 };
    const within = { x: 640, y: 100, width: 95, height: 135 };
    playPower(table, "gamora", { x: 200, y: 800 }, rect, [{ rect, within, until: null }])!.place(200);
    expect(drawn[1]!.uniforms().uHalf).toEqual([47.5, 67.5]);
  });

  it("ends marks that are turned at the edges of the card, from either side", () => {
    install("gamora", "gamora-marks");
    const rect = { x: 600, y: 100, width: 120, height: 174 };
    for (const x of [200, 1100]) {
      const { drawn, table } = drawing();
      const clip = playPower(table, "gamora", { x, y: 800 }, rect, [{ rect, until: null }])!;
      clip.place(200);
      const [figure, marks] = drawn.map((quad) => quad.uniforms());
      expect(marks!.uHalf).toEqual([60, 87]);
      expect((figure!.uHalf as number[])[0]).toBeGreaterThan(1440);
      // A step across a frame and one down it, as the turned quad lays them on the table.
      const { scale, turned } = drawn[1]!;
      const [across, down] = [scale[0]! * 0.5, scale[1]! * 0.5];
      const [cos, sin] = [Math.cos(turned), Math.sin(turned)];
      expect(Math.abs(turned)).toBeGreaterThan(0.1);
      for (const [i, value] of [cos * across, -sin * down, sin * across, cos * down].entries())
        expect((marks!.uTurn as number[])[i]).toBeCloseTo(value);
    }
  });

  it("marks everyone it hit from the blow on, each until their card falls", () => {
    install("iron-man", "iron-man-marks");
    const { drawn, table } = drawing();
    const rect = { x: 300, y: 100, width: 120, height: 174 };
    const clip = playPower(table, "iron-man", { x: 900, y: 600 }, rect, [
      { rect, until: 620 },
      { rect, until: null },
    ])!;
    const seen = (t: number): boolean[] => (clip.place(t), drawn.map(({ visible }) => visible));
    // The figure is over the marks.
    const figure = drawn.findIndex(({ sheet }) => sheet === "art/powers/iron-man");
    expect(clip.quads[2]).toBe(drawn[figure]);
    expect(figure).toBe(0);
    expect(seen(-300)).toEqual([true, false, false]);
    expect(seen(100)).toEqual([true, true, true]);
    expect(seen(700)).toEqual([true, false, true]);
    // As tall as the card it marks, though its sheet is half the size.
    expect(drawn[1]!.size * Math.abs(drawn[1]!.scale[0]!)).toBe(660);
  });

  it("keeps Storm at her card, over the weather she brings down on her target", () => {
    install("storm", "storm-sky", "storm-marks");
    const { drawn, table } = drawing();
    const rect = { x: 300, y: 100, width: 120, height: 174 };
    const clip = playPower(table, "storm", { x: 900, y: 600 }, rect, [{ rect, until: null }])!;
    const sheets = (clip.quads as unknown as Quad[]).map(({ sheet }) => sheet);
    expect(sheets).toEqual(["storm-marks", "storm-sky", "storm"].map((name) => `art/powers/${name}`));
    clip.place(0);
    const [her, sky] = drawn;
    expect(sky!.at).toEqual([360, 187]);
    expect(her!.at[0]).toBeLessThan(900);
    expect(her!.at[0]! + 336.6).toBeCloseTo(900);
  });

  it("draws one where nothing shows once a sheet is in and the table still, and only once", () => {
    install("thor");
    const { drawn, table } = drawing();
    const onRender: (() => void)[] = [];
    const ready = {
      ...(table as object),
      renderer: { gl: {} },
      events: { once: (_: string, listener: () => void) => onRender.push(listener) },
    } as never;
    const textures = (table as { textures: { exists: () => boolean } }).textures;
    const loaded = vi.spyOn(textures, "exists").mockReturnValue(false);
    readyPowers(ready, game("p1"), p1);
    expect(drawn).toHaveLength(0);
    // The table need not be drawn again for it.
    loaded.mockRestore();
    (pictures.ensurePictureLoaded.mock.lastCall as unknown as [unknown, unknown, () => void])[2]();
    expect(drawn).toHaveLength(1);
    expect(drawn[0]!.scene).not.toBeNull();
    const rendered = (): void => onRender.splice(0).forEach((listener) => listener());
    rendered();
    expect(drawn[0]!.scene).toBeNull();
    // That frame passed without drawing it, so it is tried again.
    readyPowers(ready, game("p1"), p1);
    expect(drawn).toHaveLength(2);
    expect(drawn[1]!.uniforms()).toMatchObject({ uAlpha: 0 });
    rendered();
    readyPowers(ready, game("p1"), p1);
    expect(drawn).toHaveLength(2);
    releasePowers(ready);
  });

  it("waits for Storm's weather before it plays her", () => {
    install("storm", "storm-sky");
    const { table } = drawing();
    const partly = { ...(table as object), textures: { exists: (key: string) => !key.endsWith("sky") } } as never;
    expect(powerReady(partly, "storm")).toBe(false);
  });
});
