import type { InstanceId } from "@mc/engine";
import { describe, expect, it } from "vitest";
import type { TargetingPanel } from "./targeting-panel.js";
import {
  aboveBox,
  cardUnder,
  cutToFit,
  dimRects,
  mostlyUnder,
  sideAbove,
  picksOnTable,
  tableTargetWords,
  type TableTargetingQuestion,
} from "./table-targeting.js";

const id = (value: string): InstanceId => value as InstanceId;

const question = (over: Partial<TableTargetingQuestion> = {}): TableTargetingQuestion => ({
  hasPromptBox: true,
  kind: "targeting",
  inputMode: "keyboard",
  targets: [id("a"), id("b")],
  pressableOnTable: () => true,
  inScrollingRow: () => false,
  ...over,
});

describe("picksOnTable", () => {
  it("is the table with a prompt box and every target pressable", () => {
    expect(picksOnTable(question())).toBe(true);
    expect(picksOnTable(question({ inputMode: null }))).toBe(true);
    expect(picksOnTable(question({ inputMode: "pad" }))).toBe(true);
  });

  it("keeps the panel without a box, for another mode, on touch, and with nothing to pick", () => {
    expect(picksOnTable(question({ hasPromptBox: false }))).toBe(false);
    expect(picksOnTable(question({ kind: "dividingPower" }))).toBe(false);
    expect(picksOnTable(question({ inputMode: "touch" }))).toBe(false);
    expect(picksOnTable(question({ targets: [] }))).toBe(false);
  });

  it("keeps the panel when any target is not on the table, unless a row scrolls it in", () => {
    const missing = { pressableOnTable: (target: InstanceId) => target === id("a") };
    expect(picksOnTable(question(missing))).toBe(false);
    expect(picksOnTable(question({ ...missing, inScrollingRow: (target) => target === id("b") }))).toBe(true);
  });
});

const panel: TargetingPanel = {
  title: "Choose a target",
  source: { label: "Spider-Man — Attack 2", name: "Spider-Man", instanceId: id("me"), art: null },
  options: [
    { instanceId: id("a"), name: "Hydra Mercenary", lines: ["3 HP → 1 HP"], confirmLine: "", art: null },
    {
      instanceId: id("b"),
      name: "Sandman",
      lines: ["Toughness absorbed it."],
      confirmLine: "",
      art: null,
      warning: "Retaliate 1",
    },
  ],
  excluded: [{ code: "guard", label: "Guarded.", names: ["Rhino"] }],
  refusals: [{ instanceId: id("r"), name: "Rhino", label: "Guarded." }],
};

describe("tableTargetWords", () => {
  it("says the question and why the others cannot be chosen before anything is pointed at", () => {
    expect(tableTargetWords(panel, "Choose who to attack", null)).toEqual({
      title: "Spider-Man — Attack 2",
      lines: ["Choose who to attack"],
      whyNot: ["Rhino — Guarded."],
    });
  });

  it("keeps the question, with the pointed-at target's outcome and warning under it", () => {
    expect(tableTargetWords(panel, "?", id("b")).lines).toEqual([
      "?",
      "Sandman: Toughness absorbed it.",
      "! Retaliate 1",
    ]);
  });

  it("says a barred card's reason once", () => {
    const words = tableTargetWords(panel, "?", id("r"));
    expect([words.lines, words.whyNot]).toEqual([["?", "Rhino — Guarded."], []]);
  });
});

describe("dimRects", () => {
  it("covers the area but not the holes, without overlapping", () => {
    const rects = dimRects({ x: 0, y: 0, width: 100, height: 100 }, [
      { x: 10, y: 10, width: 20, height: 20 },
      { x: 20, y: 20, width: 40, height: 40 },
    ]);
    const covering = (x: number, y: number): number =>
      rects.filter((r) => x >= r.x && x < r.x + r.width && y >= r.y && y < r.y + r.height).length;
    expect(covering(15, 15)).toBe(0);
    expect(covering(50, 50)).toBe(0);
    expect(covering(5, 5)).toBe(1);
    expect(covering(80, 80)).toBe(1);
    expect(rects.reduce((sum, r) => sum + r.width * r.height, 0)).toBe(10000 - 400 - 1600 + 100);
  });
});

describe("fitting the box", () => {
  it("cuts the why-not lines to what fits, saying more was cut", () => {
    const three = ["a", "b", "c"];
    expect(cutToFit(three, (kept) => kept.length <= 3)).toBe(three);
    expect(cutToFit(three, (kept) => kept.length <= 2)).toEqual(["a", "…"]);
    expect(cutToFit(three, (kept) => kept.length === 0)).toEqual([]);
  });

  it("counts a card half under the box as under it", () => {
    const box = { x: 0, y: 100, width: 100, height: 100 };
    expect(mostlyUnder({ x: 0, y: 60, width: 100, height: 80 }, box)).toBe(true);
    expect(mostlyUnder({ x: 0, y: 30, width: 100, height: 80 }, box)).toBe(false);
    expect(mostlyUnder({ x: 200, y: 100, width: 50, height: 50 }, box)).toBe(false);
  });

  it("stands a side's words above a box that lies under them", () => {
    const side = { info: { x: 0, y: 100, width: 100, height: 500 } };
    expect(sideAbove(side, { x: 50, y: 400, width: 100, height: 200 }).info.height).toBe(292);
    expect(sideAbove(side, { x: 300, y: 400, width: 100, height: 200 })).toBe(side);
    expect(sideAbove(side, { x: 0, y: 700, width: 100, height: 200 })).toBe(side);
  });
});

describe("cardUnder and aboveBox", () => {
  const host = { x: 0, y: 0, width: 100, height: 140 };
  it("takes the smallest card under the point", () => {
    const cards = [
      [id("host"), host],
      [id("strip"), { x: 0, y: 100, width: 100, height: 20 }],
    ] as const;
    expect(cardUnder({ x: 5, y: 110 }, cards)).toBe("strip");
    expect(cardUnder({ x: 5, y: 5 }, cards)).toBe("host");
    expect(cardUnder({ x: 500, y: 5 }, cards)).toBeNull();
  });

  it("cuts a rect off at the top of a box over its foot", () => {
    expect(aboveBox(host, { x: 50, y: 100, width: 100, height: 60 })?.height).toBe(100);
    expect(aboveBox({ x: 60, y: 110, width: 20, height: 30 }, { x: 50, y: 100, width: 100, height: 60 })).toBeNull();
    expect(aboveBox(host, { x: 200, y: 100, width: 100, height: 60 })).toBe(host);
    expect(aboveBox(host, null)).toBe(host);
  });
});
