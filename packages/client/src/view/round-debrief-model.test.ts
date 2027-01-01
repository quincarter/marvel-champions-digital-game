/**
 * `view/round-debrief-model.ts` (guided mode G8 part 1, `docs/guided-mode.md` §4): the "Worth remembering"
 * heuristics against synthetic `GameEvent`s, the lesson checklist mapping, the Log-tab unlock note, and the
 * headline/layout math. Real card ids (Black Cat `01002`, an ally with a real printed cost; Backflip `01003`, a
 * zero-cost card) come from the pool (`content/pool.ts`), the same "real data, not a hand-rolled mock" discipline
 * `how-to-win-model.test.ts` follows.
 */
import { EngineSessionCore } from "../engine/session-core.js";
import { TUTORIAL_CONFIG, TUTORIAL_SCRIPT } from "../guide/tutorial-config.js";
import { TUTORIAL_LESSONS } from "../guide/tutorial-lessons.js";
import { describe, expect, test } from "vitest";
import type { GameEvent, InstanceId, PlayerId } from "@mc/engine";
import { instanceId, playerId } from "@mc/engine";
import { CARDS_BY_ID } from "../content/pool.js";
import type { Lesson, LessonListEntry } from "./lesson-model.js";
import {
  blockedWithAllyLine,
  headlineFor,
  lessonRowsOf,
  newOnBoardLines,
  paidExactlyLine,
  roundDebriefContentOf,
  roundDebriefLayout,
  roundDebriefLayoutRects,
  schemeGrewUnthwartedLine,
  undefendedAttackLine,
  worthRemembering,
} from "./round-debrief-model.js";

const P1: PlayerId = playerId("p1");
const BLACK_CAT_CARD = CARDS_BY_ID.get("01002")!; // Black Cat — an ally, cost 2.
const SCHEME_ID: InstanceId = instanceId("scheme:1");
const ATTACK_ID: InstanceId = instanceId("attack:1");

const EMPTY_POOL = { physical: 0, mental: 0, energy: 0, wild: 0 };

function cardPlayed(instId: InstanceId, cardId: string, resourcesPaid: number): GameEvent {
  return {
    type: "cardPlayed",
    playerId: P1,
    instanceId: instId,
    cardId: cardId as never,
    resourcesPaid,
    paid: EMPTY_POOL,
  };
}

function lesson(id: string, overrides: Partial<Lesson> = {}): Lesson {
  return { id, title: `Lesson ${id}`, steps: [], ...overrides };
}

function entries(...statuses: readonly ["done" | "current" | "upcoming", Lesson][]): readonly LessonListEntry[] {
  return statuses.map(([status, l]) => ({ lesson: l, status }));
}

describe("worthRemembering heuristics", () => {
  test("blockedWithAllyLine: an ally played this round later defends", () => {
    const events: readonly GameEvent[] = [
      cardPlayed(instanceId("ally:1"), "01002", 2),
      { type: "defenderDeclared", attackInstanceId: ATTACK_ID, defenderInstanceId: instanceId("ally:1"), playerId: P1 },
    ];
    expect(blockedWithAllyLine(events)).toBe(
      `You blocked with ${BLACK_CAT_CARD.name} — good call. That's what allies are for.`,
    );
  });

  test("blockedWithAllyLine: null when the defender wasn't an ally played this round", () => {
    const events: readonly GameEvent[] = [
      { type: "defenderDeclared", attackInstanceId: ATTACK_ID, defenderInstanceId: instanceId("hero:1"), playerId: P1 },
    ];
    expect(blockedWithAllyLine(events)).toBeNull();
  });

  // #1135: a custom ally lives only in the game's own card pool, never in the built-in cards.
  test("blockedWithAllyLine: a custom ally from the game's card pool is recognized", () => {
    const custom = { ...BLACK_CAT_CARD, id: "custom-ally-1135", name: "Custom Ally" } as typeof BLACK_CAT_CARD;
    const events: readonly GameEvent[] = [
      cardPlayed(instanceId("ally:9"), "custom-ally-1135", 2),
      { type: "defenderDeclared", attackInstanceId: ATTACK_ID, defenderInstanceId: instanceId("ally:9"), playerId: P1 },
    ];
    expect(blockedWithAllyLine(events)).toBeNull();
    expect(blockedWithAllyLine(events, { [custom.id as string]: custom })).toBe(
      "You blocked with Custom Ally — good call. That's what allies are for.",
    );
    expect(worthRemembering(events, { [custom.id as string]: custom })).toContain("Custom Ally");
  });

  test("undefendedAttackLine: fires on defenseDeclined", () => {
    const events: readonly GameEvent[] = [{ type: "defenseDeclined", attackInstanceId: ATTACK_ID, playerId: P1 }];
    expect(undefendedAttackLine(events)).toContain("without defending");
  });

  test("undefendedAttackLine: an undefended attack a card prevented (Backflip) is not called a mistake", async () => {
    const core = new EngineSessionCore();
    await core.start(TUTORIAL_CONFIG);
    const events: GameEvent[] = [];
    TUTORIAL_SCRIPT.slice(0, 20).forEach((command, index) => {
      const result = core.dispatch(command);
      if (!result.ok) throw new Error(result.error.message);
      if (index > 10) events.push(...result.snapshot.events);
    });
    expect(undefendedAttackLine(events)).toContain("still did nothing");
    // A second attack, which nothing stopped.
    const landed: GameEvent = { type: "defenseDeclined", attackInstanceId: ATTACK_ID, playerId: P1 };
    expect(undefendedAttackLine([...events, landed])).toContain("without defending");
  });

  test("undefendedAttackLine: null with no defenseDeclined", () => {
    expect(undefendedAttackLine([])).toBeNull();
  });

  test("schemeGrewUnthwartedLine: threat placed, none removed", () => {
    const events: readonly GameEvent[] = [
      { type: "threatPlaced", schemeInstanceId: SCHEME_ID, amount: 2, sourceInstanceId: null },
    ];
    expect(schemeGrewUnthwartedLine(events)).toContain("didn't thwart");
  });

  test("schemeGrewUnthwartedLine: null once a thwart lands", () => {
    const events: readonly GameEvent[] = [
      { type: "threatPlaced", schemeInstanceId: SCHEME_ID, amount: 2, sourceInstanceId: null },
      { type: "threatRemoved", schemeInstanceId: SCHEME_ID, amount: 3, sourceInstanceId: null },
    ];
    expect(schemeGrewUnthwartedLine(events)).toBeNull();
  });

  test("paidExactlyLine: resourcesPaid matches the printed cost", () => {
    const cost = "cost" in BLACK_CAT_CARD ? (BLACK_CAT_CARD as { cost: number }).cost : 0;
    expect(cost).toBeGreaterThan(0);
    const events: readonly GameEvent[] = [cardPlayed(instanceId("c:1"), "01002", cost)];
    expect(paidExactlyLine(events)).toBe(`You paid exactly ${cost} for ${BLACK_CAT_CARD.name} — no resources wasted.`);
  });

  test("paidExactlyLine: null for a play abandoned because its cost was left unpaid (#1235)", () => {
    const cost = "cost" in BLACK_CAT_CARD ? (BLACK_CAT_CARD as { cost: number }).cost : 0;
    const id = instanceId("c:1");
    const events: readonly GameEvent[] = [
      cardPlayed(id, "01002", cost),
      { type: "playCostNotPaid", instanceId: id, playerId: P1 },
    ];
    expect(paidExactlyLine(events)).toBeNull();
  });

  test("paidExactlyLine: reads the settled payment, not the priced one (#1235)", () => {
    const cost = "cost" in BLACK_CAT_CARD ? (BLACK_CAT_CARD as { cost: number }).cost : 0;
    const id = instanceId("c:1");
    const pool = (energy: number) => ({ physical: 0, mental: 0, energy, wild: 0 });
    const settled = (paid: number, overpaid: number): GameEvent => ({
      type: "playPaymentSettled",
      playerId: P1,
      instanceId: id,
      paid: pool(paid),
      overpaid: pool(overpaid),
    });
    // Priced at the cost, then a failed resource ability and an oversized cover: one resource overpaid.
    expect(paidExactlyLine([cardPlayed(id, "01002", cost), settled(cost, 1)])).toBeNull();
    // Priced over the cost, then a failed resource ability: exactly the cost is left.
    expect(paidExactlyLine([cardPlayed(id, "01002", cost + 1), settled(cost, 0)])).toBe(
      `You paid exactly ${cost} for ${BLACK_CAT_CARD.name} — no resources wasted.`,
    );
  });

  test("paidExactlyLine: null when the payment overshoots the cost", () => {
    const events: readonly GameEvent[] = [cardPlayed(instanceId("c:1"), "01002", 99)];
    expect(paidExactlyLine(events)).toBeNull();
  });

  test("paidExactlyLine: null for a zero-cost card (Backflip)", () => {
    const events: readonly GameEvent[] = [cardPlayed(instanceId("c:1"), "01003", 0)];
    expect(paidExactlyLine(events)).toBeNull();
  });

  test("worthRemembering: falls back with no notable events", () => {
    expect(worthRemembering([])).toBe("A clean round — nothing to flag.");
  });

  test("worthRemembering: blocked-with-ally outranks a wasted payment in the same round", () => {
    const events: readonly GameEvent[] = [
      cardPlayed(instanceId("ally:1"), "01002", 2),
      { type: "defenderDeclared", attackInstanceId: ATTACK_ID, defenderInstanceId: instanceId("ally:1"), playerId: P1 },
      cardPlayed(instanceId("c:1"), "01003", 99),
    ];
    expect(worthRemembering(events)).toContain("blocked with");
  });
});

describe("lessonRowsOf", () => {
  test("done lessons stay done; the first not-done lesson is upNext with a subline; the rest are upcoming", () => {
    const l1 = lesson("l1");
    const l2 = lesson("l2", { waitingCopy: "It starts at the top of round 2, after the villain phase." });
    const l3 = lesson("l3");
    const rows = lessonRowsOf(entries(["done", l1], ["upcoming", l2], ["upcoming", l3]));
    expect(rows).toEqual([
      { id: "l1", title: "Lesson l1", status: "done" },
      { id: "l2", title: "Lesson l2", status: "upNext", subline: "Next round · Lesson 2 of 3" },
      { id: "l3", title: "Lesson l3", status: "upcoming" },
    ]);
  });

  test("a long run shows the five lessons around the next one, and its last five once it is over", () => {
    const run = (done: number) =>
      lessonRowsOf(
        entries(
          ...Array.from({ length: 11 }, (_, i): ["done" | "upcoming", Lesson] => [
            i < done ? "done" : "upcoming",
            lesson(`l${i + 1}`),
          ]),
        ),
      );
    expect(run(6).map((row) => row.id)).toEqual(["l6", "l7", "l8", "l9", "l10"]);
    expect(run(6)[1]).toMatchObject({ status: "upNext", subline: "Next round · Lesson 7 of 11" });
    expect(run(0).map((row) => row.id)).toEqual(["l1", "l2", "l3", "l4", "l5"]);
    expect(run(11).map((row) => row.id)).toEqual(["l7", "l8", "l9", "l10", "l11"]);
  });

  test("every lesson done: no upNext row at all", () => {
    const rows = lessonRowsOf(entries(["done", lesson("l1")], ["done", lesson("l2")]));
    expect(rows.every((row) => row.status === "done")).toBe(true);
  });
});

describe("newOnBoardLines", () => {
  test("pending: names the lesson count as the unlock condition", () => {
    const rows = entries(["done", lesson("l1")], ["done", lesson("l2")], ["upcoming", lesson("l3")]);
    expect(newOnBoardLines(rows)).toEqual(["The Log tab unlocks after lesson 3."]);
  });

  test("the run's last lesson just finished: the unlocked note", () => {
    const rows = entries(["done", lesson("l1")], ["done", lesson("l2")]);
    expect(newOnBoardLines(rows)).toEqual(["The Log tab is open. It lists everything that has happened."]);
  });

  test("empty run: nothing to say", () => {
    expect(newOnBoardLines([])).toEqual([]);
  });
});

describe("headlineFor", () => {
  test("deterministic per round, and varies across rounds", () => {
    const first = headlineFor(1);
    expect(headlineFor(1)).toBe(first);
    expect(headlineFor(2)).not.toBe(first);
  });
});

describe("roundDebriefContentOf", () => {
  test("assembles the whole screen from its inputs", () => {
    const lessons = entries(
      ["done", lesson("how-to-win")],
      ["done", lesson("hero-and-alter-ego")],
      ["done", lesson("paying-for-cards")],
      ["done", lesson("villain-phase")],
      ["upcoming", lesson("threat-and-thwarting", { waitingCopy: "It starts at the top of round 2." })],
    );
    const content = roundDebriefContentOf({ lessons, round: 1, events: [], level: "full" });
    expect(content.title).toBe("End of round 1");
    expect(content.lessons).toHaveLength(5);
    expect(content.lessons[4]).toMatchObject({ status: "upNext", subline: "Next round · Lesson 5 of 5" });
    expect(content.newOnBoard).toEqual(["The Log tab unlocks after lesson 5."]);
    expect(content.worthRemembering).toBe("A clean round — nothing to flag.");
    expect(content.level).toBe("full");
    expect(content.isFinal).toBe(false);
  });

  test("isFinal defaults to false, and threads through when set", () => {
    const lessons = entries(["done", lesson("l1")]);
    expect(roundDebriefContentOf({ lessons, round: 1, events: [], level: "full" }).isFinal).toBe(false);
    expect(roundDebriefContentOf({ lessons, round: 2, events: [], level: "hints", isFinal: true }).isFinal).toBe(true);
  });
});

describe("roundDebriefLayout", () => {
  const lessons = lessonRowsOf(
    entries(
      ["done", lesson("l1")],
      ["done", lesson("l2")],
      ["upcoming", lesson("l3", { waitingCopy: "It starts soon." })],
    ),
  );

  test("narrow (phone): stacked, no art panel", () => {
    const layout = roundDebriefLayout(390, 844, lessons);
    expect(layout.wide).toBe(false);
    expect(layout.art.width).toBe(0);
    expect(layout.lessonRows).toHaveLength(3);
  });

  test("wide (desktop): a left art panel, content to its right", () => {
    const layout = roundDebriefLayout(1440, 900, lessons);
    expect(layout.wide).toBe(true);
    expect(layout.art.width).toBeGreaterThan(0);
    expect(layout.header.x).toBeGreaterThanOrEqual(layout.art.x + layout.art.width);
  });

  test.each([
    // The iPhone SE, with and without Safari's toolbar.
    [375, 553],
    [375, 667],
    [390, 844],
    [667, 331],
    [667, 375],
    [860, 360],
    [768, 1024],
    [1024, 768],
    [1440, 900],
  ])("nothing overlaps or leaves the screen at %ix%i, with the tutorial's own lessons", (width, height) => {
    for (const done of [6, 9, TUTORIAL_LESSONS.length]) {
      const rows = lessonRowsOf(
        entries(
          ...TUTORIAL_LESSONS.map((l, i) => [i < done ? "done" : "upcoming", l] as [LessonListEntry["status"], Lesson]),
        ),
      );
      const layout = roundDebriefLayout(width, height, rows);
      const rects = roundDebriefLayoutRects(layout);
      expect(layout.worthRemembering.height, "three lines under its heading").toBeGreaterThanOrEqual(76);
      for (const [i, a] of rects.entries()) {
        expect(a.x >= 0 && a.y >= 0 && a.x + a.width <= width && a.y + a.height <= height).toBe(true);
        for (const b of rects.slice(i + 1))
          expect(a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y).toBe(
            false,
          );
      }
    }
  });
});
