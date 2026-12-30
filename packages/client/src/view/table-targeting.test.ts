import type { InstanceId } from "@mc/engine";
import { describe, expect, it } from "vitest";
import type { TargetingPanel } from "./targeting-panel.js";
import {
  aboveBox,
  barredParts,
  cardUnder,
  cutShape,
  cutToFit,
  dimRects,
  mostlyUnder,
  sideAbove,
  picksOnTable,
  tableTargetWords,
  targetOutcomes,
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

  it("is the table on touch once every outcome is on show", () => {
    expect(picksOnTable(question({ inputMode: "touch", outcomesShown: true }))).toBe(true);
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

  it("adds no reason the question gives already, and no name a reason has in it", () => {
    const label = "Rhino can't be attacked right now.";
    const barred = { ...panel, excluded: [], refusals: [{ instanceId: id("r"), name: "Rhino", label }] };
    expect(tableTargetWords(barred, `Pick an enemy  ·  ${label}`, id("r")).lines).toHaveLength(1);
    expect(tableTargetWords(barred, "?", id("r")).lines).toEqual(["?", label]);
  });
});

describe("cutShape", () => {
  const leaning = [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 60, y: 100 },
    { x: 0, y: 100 },
  ];

  it("keeps the slant of a side inside the rect", () => {
    expect(cutShape(leaning, { x: 0, y: 0, width: 100, height: 50 })).toEqual([
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 80, y: 50 },
      { x: 0, y: 50 },
    ]);
  });

  it("is empty where the two do not meet", () => {
    expect(cutShape(leaning, { x: 90, y: 80, width: 40, height: 20 })).toEqual([]);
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

describe("barredParts", () => {
  const area = (points: readonly { x: number; y: number }[]): number =>
    Math.abs(
      points.reduce((sum, a, index) => {
        const b = points[(index + 1) % points.length]!;
        return sum + a.x * b.y - b.x * a.y;
      }, 0),
    ) / 2;
  const total = (parts: ReturnType<typeof barredParts>): number => parts.reduce((sum, part) => sum + area(part), 0);
  const card = (x: number, y: number) => ({ area: { x, y, width: 40, height: 40 } });

  it("darkens the shared part of two overlapping cards once", () => {
    expect(total(barredParts([card(0, 0), card(20, 0)], []))).toBe(60 * 40);
    expect(total(barredParts([card(0, 0), card(20, 0)], [{ x: 0, y: 0, width: 60, height: 10 }]))).toBe(60 * 30);
  });

  it("darkens a card lying on a whole side once, whichever comes first", () => {
    const side = [
      { x: 0, y: 0 },
      { x: 200, y: 0 },
      { x: 100, y: 100 },
      { x: 0, y: 100 },
    ];
    const whole = { area: { x: 0, y: 0, width: 200, height: 100 }, side };
    expect(total(barredParts([whole], []))).toBeCloseTo(15_000);
    expect(total(barredParts([whole, card(20, 20)], []))).toBeCloseTo(15_000);
    expect(total(barredParts([card(20, 20), whole], []))).toBeCloseTo(15_000);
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
    expect(sideAbove(side, { x: 50, y: 400, width: 100, height: 200 })).toMatchObject({
      info: side.info,
      lifted: { y: -108, height: 500 },
    });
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

describe("targetOutcomes", () => {
  const drones = (first: string, second: string): TargetingPanel => ({
    ...panel,
    options: [first, second].map((line, index) => ({
      instanceId: id(`d${index}`),
      name: "Drone",
      lines: ["Engaged with Spider-Man · 1/1 HP", line],
      outcome: [line],
      confirmLine: "",
      art: null,
    })),
  });

  it("writes each outcome and warning on its card, without what the card shows already", () => {
    expect(targetOutcomes(panel, () => true)?.tags).toEqual(
      new Map([
        [id("a"), "3 HP → 1 HP"],
        [id("b"), "Toughness absorbed it.\n! Retaliate 1"],
      ]),
    );
    expect(targetOutcomes(drones("1 HP → Defeated", "?"), () => true)?.tags.get(id("d0"))).toBe("1 HP → Defeated");
  });

  it("puts the number on the card, with words beside it only where they say more", () => {
    const [first, second] = panel.options;
    const hit: TargetingPanel = {
      ...panel,
      options: [
        { ...first!, burst: 2, burstSaysAll: true },
        { ...second!, lines: ["2 HP → Defeated"], burst: 2 },
      ],
    };
    const outcomes = targetOutcomes(hit, () => true)!;
    expect([...outcomes.bursts]).toEqual([
      [id("a"), 2],
      [id("b"), 2],
    ]);
    expect([...outcomes.tags.values()]).toEqual(["", "2 HP → Defeated\n! Retaliate 1"]);
    // Room for the number only: the box says the rest, unless the box has none either.
    const bare = (_id: InstanceId, words: string, burst?: number) => burst === undefined || words === "";
    const numbers = targetOutcomes(hit, bare)!;
    expect([...numbers.tags.values()]).toEqual(["", ""]);
    expect(numbers.lines).toEqual([`${second!.name}: 2 HP → Defeated ! Retaliate 1`]);
    const worded = targetOutcomes(hit, bare, () => true, { numbersFirst: false })!;
    expect(worded.lines).toEqual([]);
    expect(worded.tags.get(id("b"))).toBe("2 HP → Defeated\n! Retaliate 1");
    // No room for the burst: the words alone, and all of them.
    const small = targetOutcomes(hit, (_id, _words, burst) => burst === undefined)!;
    expect(small.bursts.size).toBe(0);
    expect(small.tags.get(id("a"))).toBe("3 HP → 1 HP");
  });

  it("puts in the box, by name, what does not fit on its card", () => {
    const outcomes = targetOutcomes(panel, (target) => target === id("a"));
    expect([...outcomes!.tags.keys()]).toEqual([id("a")]);
    expect(outcomes!.lines).toEqual(["Sandman: Toughness absorbed it. ! Retaliate 1"]);
  });

  it("says one outcome once for all it is the same for", () => {
    const same: TargetingPanel = {
      ...panel,
      options: panel.options.map(({ warning: _warning, ...option }) => ({ ...option, lines: ["Gone"] })),
    };
    expect(targetOutcomes(same, () => false)?.lines).toEqual(["Hydra Mercenary, Sandman: Gone"]);
    expect(targetOutcomes(drones("Gone", "Gone"), () => false)?.lines).toEqual(["Drone: Gone"]);
  });

  it("has look-alikes read one at a time, and nothing else", () => {
    const [ultron] = panel.options;
    const mixed: TargetingPanel = { ...panel, options: [ultron!, ...drones("Gone", "Stays").options] };
    const outcomes = targetOutcomes(
      mixed,
      (target) => target === ultron!.instanceId,
      () => true,
      { readFirst: true },
    )!;
    expect([...outcomes.readFirst]).toEqual([id("d0"), id("d1")]);
    expect([...outcomes.tags.keys()]).toEqual([ultron!.instanceId]);
    expect(outcomes.lines).toEqual([]);
    // One's burst says it all: only the other has to be read.
    const hits = drones("Gone", "Stays");
    const [first, second] = hits.options;
    const burst: TargetingPanel = {
      ...hits,
      options: [
        { ...first!, burst: 3, burstSaysAll: true },
        { ...second!, burst: 1, burstSaysAll: true },
      ],
    };
    const told = targetOutcomes(
      burst,
      (target) => target === id("d0"),
      () => true,
      { readFirst: true },
    )!;
    expect([...told.readFirst]).toEqual([id("d1")]);
    // One has room for its words: only the other has to be read.
    const one = (target: InstanceId) => target === id("d0");
    const half = targetOutcomes(drones("Gone", "Stays"), one, () => true, { readFirst: true })!;
    expect([[...half.readFirst], [...half.tags.keys()], half.lines]).toEqual([[id("d1")], [id("d0")], []]);
    const alike = targetOutcomes(
      drones("Gone", "Gone"),
      () => false,
      () => true,
      { readFirst: true },
    )!;
    expect([alike.readFirst.size, alike.lines]).toEqual([0, ["Drone: Gone"]]);
  });

  it("leaves it to the panel when the box could not tell two of a name apart", () => {
    expect(targetOutcomes(drones("Gone", "Stays"), () => false)).toBeNull();
    expect(targetOutcomes(drones("Gone", "Stays"), (target) => target === id("d0"))).toBeNull();
    // Asked there before the outcomes were known, it stays and says both.
    const held = targetOutcomes(
      drones("Gone", "Stays"),
      () => false,
      () => true,
      { held: true },
    );
    expect(held?.lines).toEqual(["Drone: Gone", "Drone: Stays"]);
  });

  it("keeps a tag beside a box line of the same name and words, and gives up where one of the name says nothing", () => {
    const outcomes = targetOutcomes(drones("Gone", "Gone"), (target) => target === id("d0"));
    expect([...outcomes!.tags.keys()]).toEqual([id("d0")]);
    expect(outcomes!.lines).toEqual(["Drone: Gone"]);
    const pair = drones("Gone", "");
    const silent = { ...pair, options: [pair.options[0]!, { ...pair.options[1]!, lines: [], outcome: [] }] };
    expect(targetOutcomes(silent, () => false)).toBeNull();
  });

  it("says in the box all about a card whose tile had no room for it", () => {
    const stunned = { ...panel.options[0]!, lines: ["Engaged with She-Hulk", "Gone"], outcome: ["Gone"] };
    const one: TargetingPanel = { ...panel, options: [{ ...stunned, statuses: [{ status: "stunned", count: 1 }] }] };
    const outcomes = targetOutcomes(
      one,
      () => true,
      () => false,
    );
    expect(outcomes!.tags.size).toBe(0);
    expect(outcomes!.lines).toEqual(["Hydra Mercenary: Stunned Engaged with She-Hulk Gone"]);
  });
});
