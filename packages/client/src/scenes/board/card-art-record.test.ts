import type { InstanceId } from "@mc/engine";
import { describe, expect, it, vi } from "vitest";
import type { CharacterPanel } from "../../view/board-model.js";
import { drawCharacter } from "./character-panel.js";
import type { BoardDrawContext } from "./context.js";
import { drawPictureTile } from "./loose/tiles/picture-tile.js";
import { drawFormCards } from "./zones.js";

/** A scene object: every call answers the object itself, and it sits in the scene's list like any other. */
const made = vi.hoisted(() => (list: unknown[], type: string) => {
  const self: Record<string, unknown> = { type, scene: {}, visible: true, x: 0, y: 0, width: 10, height: 10, text: "" };
  const chain: unknown = new Proxy(self, {
    get: (target, key) =>
      key in target ? target[key as string] : key === "then" || typeof key === "symbol" ? undefined : () => chain,
  });
  list.push(chain);
  return chain;
});

vi.mock("phaser", () => {
  class Nothing {}
  const anything: unknown = new Proxy(function () {}, {
    get: (_target, key) => (key === "prototype" ? {} : key === Symbol.toPrimitive ? () => 0 : anything),
    construct: () => new Nothing(),
  });
  return { default: anything };
});
vi.mock("../../ui/theme.js", () => ({ textStyle: () => ({}), cssOf: () => "", skin: () => ({}) }));
vi.mock("../../ui/widgets.js", () => ({
  fitText: () => undefined,
  fitTight: () => undefined,
  fitWrapped: () => undefined,
  hatchRect: () => undefined,
  label: (scene: { add: { text: () => unknown } }) => scene.add.text(),
  paintPanel: () => undefined,
  paintThreatMeter: () => undefined,
  McButton: class {},
  McHpPlate: class {},
}));
vi.mock("../../art/card-art.js", () => ({ drawArt: () => null, cardArt: () => ({}), artKeyFor: () => "" }));
vi.mock("../../ui/rex.js", () => ({ setMask: () => undefined, rexUI: {} }));
vi.mock("../../session.js", () => ({ appSession: () => ({ store: { state: { game: null } } }) }));

/** The table, with only what the painters read of it; everything else answers nothing. */
function table() {
  const list: unknown[] = [];
  const add = new Proxy({}, { get: (_t, key) => () => made(list, key === "zone" ? "Zone" : String(key)) });
  const scene = {
    add,
    children: { list },
    time: { now: 0 },
    scale: { gameSize: { width: 800, height: 600 } },
    tweens: { add: () => ({}), killTweensOf: () => undefined, addCounter: () => ({}) },
    events: { once: () => undefined, on: () => undefined, off: () => undefined },
  };
  const quiet = new Proxy({}, { get: (_t, key) => () => (key === "statusGhosts" ? [] : null) });
  const frame = new Proxy({ cardArt: new Map() } as Record<string | symbol, unknown>, {
    get: (target, key) => (key in target ? target[key] : (target[key] = new Map())),
  });
  const ctx = {
    scene,
    frame,
    looseCards: true,
    motion: quiet,
    controller: {
      selection: { kind: "idle" },
      abilityLine: () => null,
      refusedAbilityLines: () => [],
      paymentView: () => null,
      onCharacterTap: () => undefined,
      view: null,
    },
    art: { request: () => undefined },
    formFan: { open: false, t: 0 },
    tableMarks: null,
    zones: { me: null },
    opened: null,
    makeTapTarget: () => undefined,
    playAreaScroll: { row: { drag: undefined } },
  } as unknown as BoardDrawContext;
  return { ctx, list, recorded: (id: string) => ctx.frame.cardArt.get(id as InstanceId) ?? [] };
}

const panel = (id: string) =>
  ({
    instanceId: id,
    name: "Hero",
    subtitle: "",
    cardType: "hero",
    stats: [],
    statuses: [],
    counters: [],
    attachments: [],
    tucked: [],
    traits: [],
    keywords: [],
    effects: [],
    grantedKeywords: [],
    inactiveKeywords: [],
    hp: null,
    art: undefined,
    exhausted: false,
    defeat: null,
    damage: 0,
    threat: 0,
  }) as unknown as CharacterPanel;
const rect = { x: 0, y: 0, width: 160, height: 220 };
const drawn = (list: readonly unknown[]) => list.filter((one) => (one as { type: string }).type !== "Zone");

describe("the painters' record of what is drawn for a card", () => {
  it.each([
    ["a whole card", drawCharacter],
    ["a picture tile, which is also the hero on a phone", drawPictureTile],
  ])("holds every object of %s", (_what, paint) => {
    const { ctx, list, recorded } = table();
    paint(ctx, rect, panel("hero"));
    expect(recorded("hero").length).toBeGreaterThan(0);
    expect(recorded("hero")).toEqual(drawn(list));
  });

  it("holds each form card's own objects", () => {
    const { ctx, recorded } = table();
    const card = (instanceId: string, active: boolean) => ({ instanceId, active, name: instanceId, art: undefined });
    drawFormCards(ctx, { x: 0, y: 0, width: 300, height: 220 }, {
      title: "Forms",
      cards: [card("gamma", true), card("photon", false)],
    } as never);
    expect(recorded("gamma").length).toBeGreaterThan(0);
    expect(recorded("photon").length).toBeGreaterThan(0);
    expect(recorded("gamma").filter((one) => recorded("photon").includes(one))).toEqual([]);
  });
});
