/** Preview answers arriving must not move a target question between the table's prompt box and the panel. */
import { expect, test, vi } from "vitest";
import { mostlyUnder, picksOnTable } from "../../view/table-targeting.js";
import type { TargetingPanel } from "../../view/targeting-panel.js";
import type { BoardDrawContext } from "./context.js";
import { forgetTableTargeting, planTableTargeting } from "./table-targeting.js";

// Only the plan is under test: a box is 20 px for each 40 characters or part of them in each of its lines.
vi.mock("./prompt-box.js", () => ({
  drawPromptBox: () => ({}),
  measurePromptBox: (_ctx: unknown, box: { height: number }, prompt: { lines: { text: string }[] }) =>
    Math.max(box.height, 40 + prompt.lines.reduce((sum, line) => sum + Math.ceil(line.text.length / 40) * 20, 0)),
}));
vi.mock("./pick-hints.js", () => ({}));
vi.mock("../../ui/theme.js", () => ({}));
vi.mock("../../session.js", () => ({ appSession: () => ({ store: { state: { version: 1 } } }) }));

const BOX = { x: 0, y: 300, width: 320, height: 80 };
const CAP = 120;

/** A one-target question: its outcome is `length` characters, with `held` blank lines kept while still coming. */
const panelOf = (length: number, held?: number): TargetingPanel =>
  ({
    source: { instanceId: "source", label: "Attack" },
    options: [
      {
        instanceId: "enemy",
        name: "Enemy",
        lines: ["x".repeat(length)],
        ...(held === undefined ? {} : { pendingLines: held }),
      },
    ],
    excluded: [],
  }) as unknown as TargetingPanel;

const plan = (scene: object, panel: TargetingPanel) =>
  planTableTargeting({ scene } as unknown as BoardDrawContext, BOX, CAP, panel, "Choose a target");

test("put on the table while pending, it stays there when the answer would not fit under the cap", () => {
  const long = panelOf(200);
  // Asked afresh, that answer goes to the panel.
  expect(plan({}, long)).toBeNull();
  const scene = {};
  expect(plan(scene, panelOf(1, 1))).not.toBeNull();
  const after = plan(scene, long);
  expect(after).not.toBeNull();
  // The plan's rect is the box that will be drawn, grown past the cap to say the answer whole.
  expect(after!.rect.height).toBeGreaterThan(CAP);
  expect(after!.rect.y + after!.rect.height).toBe(BOX.y + BOX.height);
});

test("a target under the grown box counts as covered, so the question is not left where it cannot be pressed", () => {
  // Clear of a box at its cap, and mostly under the grown one.
  const target = { x: 10, y: BOX.y + BOX.height - CAP - 60, width: 80, height: 60 };
  const scene = {};
  const picks = (rect: { x: number; y: number; width: number; height: number }) =>
    picksOnTable({
      hasPromptBox: true,
      kind: "targeting",
      inputMode: null,
      targets: ["enemy" as never],
      pressableOnTable: () => !mostlyUnder(target, rect),
      inScrollingRow: () => false,
    });
  expect(picks(plan(scene, panelOf(1, 1))!.rect)).toBe(true);
  expect(picks(plan(scene, panelOf(200))!.rect)).toBe(false);
});

test("another question, or the same one after targeting ended, inherits neither surface nor height", () => {
  const scene = {};
  const held = plan(scene, panelOf(1, 2))!.rect.height;
  expect(plan(scene, panelOf(1))!.rect.height).toBe(held);
  const other = { ...panelOf(1), source: { instanceId: "source", label: "Ability" } } as unknown as TargetingPanel;
  expect(plan(scene, other)!.rect.height).toBeLessThan(held);
  plan(scene, panelOf(1, 2));
  forgetTableTargeting(scene);
  expect(plan(scene, panelOf(1))!.rect.height).toBeLessThan(held);
});

test("given to the panel while pending, it stays there when the answer would fit", () => {
  const short = panelOf(1);
  expect(plan({}, short)).not.toBeNull();
  const scene = {};
  expect(plan(scene, panelOf(1, 6))).toBeNull();
  expect(plan(scene, short)).toBeNull();
});
