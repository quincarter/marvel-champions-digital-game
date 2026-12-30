/** Where a story line may stand over a villain's side: the active villain's own picture, also where two share the side. */
import { beforeEach, expect, test, vi } from "vitest";
import type { BoardModel, CharacterPanel, VillainPanel } from "../../view/board-model.js";
import type { TableSide } from "../../view/layout.js";
import { sharedSide } from "../../view/shared-side.js";
import { emptyFrame, type BoardDrawContext } from "./context.js";
import { drawVillainSides } from "./side-panel.js";

vi.mock("phaser", () => {
  const Base = class {};
  const GameObjects = { Container: Base, Graphics: Base, Text: Base, Image: Base, Zone: Base };
  return { default: { Input: { Events: {} }, Scene: Base, GameObjects, Math: { Vector2: Base } } };
});
vi.mock("../../ui/rex.js", () => ({ setMask: () => undefined }));
vi.mock("../../session.js", () => ({
  appSession: () => ({ settings: { heroArt: "game" }, store: { state: { game: null, config: null } } }),
}));

/** A text or a shape that takes any call: only where things are said matters here. */
const drawn = (text: unknown = ""): unknown => {
  const own: Record<PropertyKey, unknown> = {
    width: 60,
    height: 20,
    text,
    style: { strokeThickness: 3 },
    context: { measureText: () => ({ width: 5 }) },
    getTextMetrics: () => ({ ascent: 10 }),
    getWrappedText: () => [""],
  };
  const it: unknown = new Proxy(own, { get: (_own, key) => (key in own ? own[key] : () => it) });
  return it;
};

const side: TableSide = {
  rect: { x: 1116, y: 50, width: 324, height: 850 },
  info: { x: 1180, y: 540, width: 250, height: 340 },
  lean: { edge: "left", by: 54 },
};
const { main, other } = sharedSide(side)!;

const villain = (instanceId: string, name: string): VillainPanel =>
  ({
    active: instanceId === "active",
    activationOrder: null,
    areaLabel: null,
    defeated: false,
    panel: {
      instanceId,
      name,
      subtitle: "Villain · Stage I",
      art: null,
      hp: { current: 10, max: 14 },
      stats: [{ label: "ATK", value: 2, bonus: 0 }],
      statuses: [],
      attachments: [],
      counters: [],
      effects: [],
      keywords: [],
      grantedKeywords: [],
      inactiveKeywords: [],
      disabledActions: [],
      tucked: [],
      tuckedCount: 0,
      boostCount: 0,
      threat: 0,
      damageNote: null,
      countNote: null,
    } as unknown as CharacterPanel,
  }) as unknown as VillainPanel;

let frame = emptyFrame();
beforeEach(() => {
  frame = emptyFrame();
});

/** A display list in Phaser's order, and what is put together in a container to move as one. */
function scene() {
  const list: unknown[] = [];
  const groups: (readonly unknown[])[] = [];
  const add =
    (text = "") =>
    (): unknown => {
      const it = drawn(text);
      list.push(it);
      return it;
    };
  return {
    groups,
    sys: { renderer: {} },
    children: { list, bringToTop: (it: unknown) => list.push(...list.splice(list.indexOf(it), 1)) },
    add: {
      graphics: add("plate"),
      image: add(),
      text: (_x: number, _y: number, words: string) => add(words)(),
      container: (_x: number, _y: number, parts: readonly unknown[] = []) => {
        groups.push(parts);
        for (const part of parts) list.splice(list.indexOf(part), 1);
        return add()();
      },
    },
    tweens: { add: () => undefined },
    textures: { exists: () => false },
  };
}

function draw(sharing: boolean, motion: Record<string, unknown> = {}): ReturnType<typeof scene> {
  const table = scene();
  const active = villain("active", "Proxima Midnight");
  const second = villain("second", "Corvus Glaive");
  const ctx = {
    scene: table,
    frame,
    game: null,
    formFactor: "desktop",
    looseCards: true,
    art: { request: () => null },
    motion: new Proxy(motion, { get: (own, key) => () => own[String(key)] ?? (key === "statusGhosts" ? [] : null) }),
    controller: {
      selection: { kind: "idle" },
      abilityLine: () => null,
      refusedAbilityLines: () => [],
      formLockedAbilityLine: () => null,
    },
    makeTapTarget: () => undefined,
  } as unknown as BoardDrawContext;
  const model = { villain: active.panel, villains: [active, second] } as unknown as BoardModel;
  const sides = sharing ? { main, other: { side: other, villain: second } } : { main: side, other: null };
  drawVillainSides(ctx, sides, model, {});
  return table;
}

test("a story line stands over the active villain, though another has the top of the side", () => {
  draw(true);
  // Both were drawn, the second villain last.
  expect([...frame.sideStackTops.keys()]).toEqual(["active", "second"]);
  const head = frame.sideHeads.get("villain")!;
  expect(head.height).toBeGreaterThan(0);
  expect(head.y).toBeGreaterThanOrEqual(main.rect.y);
  expect(head.y + head.height).toBeLessThanOrEqual([...frame.sideStackTops.values()][0]!);
});

test("with the side to himself he has the head of all of it", () => {
  draw(false);
  expect(frame.sideHeads.get("villain")!.y).toBeLessThan(main.rect.y);
});

test("a Tough that is used up takes its plate with it, not only its word", () => {
  const ghost = { status: "tough", progress: 0, remainingMs: 300 };
  const { groups } = draw(false, { statusGhosts: [ghost] });
  const words = groups.map((parts) => parts.map((part) => (part as { text: string }).text));
  expect(words).toContainEqual(["plate", "TOUGH"]);
});
