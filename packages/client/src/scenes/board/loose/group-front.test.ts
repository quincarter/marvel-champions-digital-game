import type { InstanceId } from "@mc/engine";
import { describe, expect, it, vi } from "vitest";
import { StackState, type StackGroup } from "../../../view/stack-state.js";
import type { BoardDrawContext } from "../context.js";
import { drawCardGroup, type GroupItem, type GroupPlace } from "./card-group.js";
import { GroupMotion } from "./group-motion.js";

vi.mock("phaser", () => ({ default: {}, BlendModes: {} }));
vi.mock("../../../ui/hold-target.js", () => ({ bindDragSurface: () => {} }));
vi.mock("../../../ui/tap.js", () => ({ onTap: () => {} }));
const settings = vi.hoisted(() => ({}) as { stackFront?: "art" | "card" });
vi.mock("../../../session.js", () => ({
  appSession: () => ({ settings, store: { state: {} } }),
}));
vi.mock("./hand-fan.js", () => ({ clipFan: () => {} }));
vi.mock("./stacks.js", () => ({ HEADING: 24, thumbDrag: () => ({}) }));
vi.mock("../stat-chip.js", () => ({ drawSmallWords: () => {} }));
vi.mock("../../../ui/widgets.js", () => ({ fitText: () => {} }));

/** Anything drawn: it takes every call and has a size. */
const drawn: unknown = new Proxy(() => {}, {
  get: (_target, key) => (key === "width" || key === "height" || key === "x" || key === "y" ? 10 : () => drawn),
});

type Card = readonly [id: string, group: StackGroup];

/** A table that draws `cards` in `area`, and again after every change. */
function table(
  cards: readonly Card[],
  area: GroupPlace["area"],
  readable: number,
  paints: (id: string) => Partial<GroupItem> = () => ({}),
) {
  let draws = (): void => {};
  const stacks = new StackState(() => draws());
  const cardActivate = new Map<InstanceId, () => void>();
  const front = new Map<StackGroup, string>();
  const ctx = {
    stacks,
    cardGroups: { opens: true },
    formFactor: "phone",
    focusedAmong: () => null,
    makeTapTarget: () => {},
    scene: { add: new Proxy({}, { get: () => () => drawn }), children: { list: [], moveBelow: () => {} } },
    frame: new Proxy({}, { get: (_target, key) => (key === "cardActivate" ? cardActivate : new Map()) }),
    controller: { selection: { kind: "idle" } },
  } as unknown as BoardDrawContext;
  const group = (own: readonly Card[], name: StackGroup): void => {
    const items = own.map(([id, of]): GroupItem => {
      const paint = (): void => {};
      return {
        id: id as InstanceId,
        group: of,
        hasCard: () => true,
        whole: paint,
        tile: paint,
        strip: paint,
        ...paints(id),
      };
    });
    if (items.length === 0) return;
    const at = stacks.opened === name ? { x: 0, y: 300, width: 130, height: 140 } : area;
    drawCardGroup(ctx, items, {
      group: name,
      area: at,
      aspect: 5 / 7,
      numbered: false,
      readable,
      heading: { words: name },
      sheet: () => {},
    });
    const ids = items.map((item) => item.id);
    front.set(name, ids[stacks.frontOf(name, ids, null)]!);
  };
  draws = () => {
    cardActivate.clear();
    const out = stacks.opened;
    const closed = cards.filter(([, of]) => of !== out);
    group(closed, closed[0]?.[1] ?? "attached");
    if (out)
      group(
        cards.filter(([, of]) => of === out),
        out,
      );
  };
  draws();
  return { stacks, front, press: (id: string) => cardActivate.get(id as InstanceId)!() };
}

describe("the card in front of a group that opens", () => {
  const shared: readonly Card[] = [
    ["a", "attached"],
    ["b", "attached"],
    ["c", "environments"],
    ["d", "environments"],
  ];
  const low = { x: 0, y: 0, width: 130, height: 100 };

  it("is the one that led the stack it shares, by its card and by its heading", () => {
    for (const byCard of [true, false]) {
      const { stacks, front, press } = table(shared, low, 76);
      press("d");
      expect(stacks.opened).toBeNull();
      if (byCard) press("d");
      else stacks.toggle("environments");
      expect(stacks.opened).toBe("environments");
      expect(front.get("environments")).toBe("d");
    }
  });

  it("stays in front of the stack it shares once closed again", () => {
    const { stacks, front, press } = table(shared, low, 76);
    press("d");
    press("d");
    press("c");
    expect(front.get("environments")).toBe("c");
    stacks.close();
    press("c");
    expect(stacks.opened).toBe("environments");
    expect(front.get("environments")).toBe("c");
  });

  it("is the one pressed where they lay side by side", () => {
    const cards = ["a", "b", "c", "d", "e", "f"].map((id): Card => [id, "upgrade"]);
    const { stacks, front, press } = table(cards, { x: 0, y: 0, width: 720, height: 160 }, 60);
    press("f");
    expect(stacks.opened).toBe("upgrade");
    expect(front.get("upgrade")).toBe("f");
  });
});

describe("the player's look for the front card of a stack", () => {
  const cards = ["a", "b", "c", "d"].map((id): Card => [id, "upgrade"]);
  const low = { x: 0, y: 0, width: 130, height: 100 };

  /** What each card of a stack is drawn as, and the look it is told the player wants. */
  function looks(stackFront: "art" | "card", own: Partial<GroupItem> = {}) {
    settings.stackFront = stackFront;
    const drawn: Record<string, string> = {};
    const as =
      (id: string, look: string): GroupItem["whole"] =>
      (ctx) =>
        void (drawn[id] = `${look} ${ctx.stackFront ?? "-"}`);
    table(cards, low, 76, (id) => ({
      whole: as(id, "whole"),
      tile: as(id, "tile"),
      strip: as(id, "strip"),
      ...own,
    }));
    delete settings.stackFront;
    return drawn;
  }

  it("reaches that card alone", () => {
    expect(looks("card")).toEqual({ a: "whole card", b: "strip -", c: "strip -", d: "strip -" });
    expect(looks("art")).toEqual({ a: "tile art", b: "strip -", c: "strip -", d: "strip -" });
  });

  it("leaves a card that would not be drawn whole as it was, asked with that look in mind", () => {
    const asked: unknown[] = [];
    const drawn = looks("card", { hasCard: (ctx) => asked.push(ctx.stackFront) < 0 });
    expect(drawn.a).toBe("tile card");
    expect(asked[0]).toBe("card");
  });

  it("moves as the whole card where its tile is drawn as that", () => {
    const noted = vi.spyOn(GroupMotion.prototype, "looks");
    looks("card", { cramped: () => true, wholeAsTile: () => true });
    expect(noted.mock.calls.find(([id]) => id === "a")![1]).toMatchObject({ look: "whole", cut: false });
    noted.mockRestore();
  });

  it("leaves a card that would hide something on it as it was", () => {
    expect(looks("card", { cramped: () => true }).a).toBe("tile card");
  });
});
