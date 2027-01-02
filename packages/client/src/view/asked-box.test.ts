import { describe, expect, test } from "vitest";
import type { PendingChoice } from "@mc/engine";
import { gameDeps } from "../content/game-deps.js";
import { LocalEngineHost } from "../engine/local-host.js";
import {
  startNumber,
  startOneOfEffects,
  startResponse,
  startSchemePick,
  startTwoResponses,
} from "../store/dev-asked-box-game.js";
import { startKillerInstinctGame } from "../store/dev-killer-instinct-game.js";
import { SessionStore } from "../store/session-store.js";
import { answersInBox, askedBoxOf, type BoxAsked } from "./asked-box.js";
import { decisionLabel } from "./villain-walkthrough.js";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import { loadCardNames } from "./card-names.js";
import { choiceHeadOf } from "./choice-option-words.js";
import { choiceHeaderText } from "./choice-source.js";

async function asked(start: (store: SessionStore, seats: number) => Promise<void>, seats = 1) {
  const store = new SessionStore(new LocalEngineHost());
  await start(store, seats);
  const state = store.state.game!;
  const choice = state.pendingChoice!;
  const viewer = choice.playerId;
  return {
    state,
    choice,
    box: (change: Partial<BoxAsked> = {}) =>
      askedBoxOf({
        state,
        choice,
        copies: new Map(),
        viewer,
        perspectiveId: viewer,
        epic: null,
        deps: gameDeps(),
        ...change,
      }),
  };
}

describe("the box that asks beside the asking card", () => {
  test("one of several effects names its card, offers what can be chosen and says why the rest cannot", async () => {
    const { state, choice, box } = await asked(startOneOfEffects);
    expect(answersInBox(state, choice)).toBe(true);
    const drawn = box();
    expect(drawn.asker?.name).toBe("Nick Fury");
    expect(drawn.direct).toBe(true);
    // The barred effect is the card's first, and goes after the two that can be chosen (#1827).
    expect(drawn.rows.map((row) => row.kind)).toEqual(["option", "option", "barred"]);
    expect(drawn.rows[2]).toMatchObject({ why: "Not available: no scheme has threat on it." });
    expect(drawn.lines.join(" ")).not.toContain("choose one");
  }, 120_000);

  test("in Spanish the box calls its card by its Spanish name, and every other surface as it did", async () => {
    const { state, choice, box } = await asked(startSchemePick);
    useSpanish();
    try {
      await loadCardNames("es");
      expect(box().title).toContain("¡Por la justicia!");
      expect(choiceHeadOf(state, choice, gameDeps(), null).title).toContain("For Justice!");
      expect(choiceHeaderText(state, choice, gameDeps(), "Elige")).toContain("For Justice!");
      expect(choiceHeaderText(state, choice, gameDeps(), "Elige", true)).toContain("¡Por la justicia!");
    } finally {
      useEnglish();
    }
  }, 120_000);

  test("one Response alone is its card's question, to use or pass", async () => {
    const { state, choice, box } = await asked(startResponse);
    expect(answersInBox(state, choice)).toBe(true);
    const drawn = box();
    expect(drawn.asker?.name).toBe("Daredevil");
    expect(drawn.lone?.label).toBe("Daredevil");
    expect(drawn.rows).toEqual([]);
  }, 120_000);

  test("Responses of several cards each have their card, and are picked and confirmed", async () => {
    const { choice, box } = await asked(startTwoResponses);
    const drawn = box();
    expect(drawn.asker).toBeNull();
    expect(drawn.lone).toBeNull();
    expect(drawn.direct).toBe(false);
    expect(drawn.title).toBe("Trigger an ability?");
    expect(drawn.rows.map((row) => (row.kind === "option" ? row.card?.name : null))).toEqual([
      "Indomitable",
      "Counter-Punch",
    ]);
    expect(drawn.lines).toContain("select 0–2 · order matters");

    // Ordering every one of them: the count is said as one number.
    const ordering = box({
      choice: { ...choice, prompt: { ...choice.prompt, kind: "orderTriggers" } as never, minSelections: 2 },
    });
    expect(ordering.direct).toBe(false);
    expect(ordering.lines).toContain("select 2 · order matters");

    // Identical ones grouped: how many is beside the label, never in it.
    const [first] = choice.options;
    const grouped = box({ copies: new Map([[first!.optionId, 2]]) }).rows[0];
    expect(grouped).toMatchObject({ label: "Indomitable", copies: 2 });

    // Two of one card are that card's question, each still its own row, told apart by number.
    const twice = box({ choice: { ...choice, options: [first!, { ...first!, optionId: "again" }] } });
    expect(twice.asker?.name).toBe("Indomitable");
    expect(twice.rows).toHaveLength(2);
    expect(new Set(twice.rows.map((row) => (row.kind === "option" ? row.notes[0] : null))).size).toBe(2);
  }, 120_000);

  test("an ability answering a boost card keeps its own card and words under that card", async () => {
    const { box } = await asked(startKillerInstinctGame);
    const drawn = box();
    expect(drawn.asker?.name).toBe("Weapons Runner");
    expect(drawn.rows).toHaveLength(1);
    expect(drawn.lone).not.toBeNull();
    const row = drawn.rows[0]!;
    if (row.kind !== "option") throw new Error("expected an answer");
    expect(row.card?.name).toBe("Elektra");
    expect(row.notes.join(" ")).toContain("Killer Instinct");
  }, 120_000);

  test("another seat's question says whose it is, and Peril that nobody may help", async () => {
    const { state, choice, box } = await asked(startResponse, 2);
    const drawn = box({
      choice: { ...choice, soleDecider: true },
      perspectiveId: state.players[1]!.playerId,
    });
    expect(drawn.lines).toContain(decisionLabel(choice, state, state.players[1]!.playerId));
    expect(drawn.lines.find((line) => line.startsWith("Spider-Man"))).toBeDefined();
    expect(drawn.lines.join(" ")).toContain("Peril");
  }, 120_000);

  test("a pick of schemes is asked on the table, not in the box", async () => {
    const { state, choice } = await asked(startSchemePick);
    expect(answersInBox(state, choice)).toBe(false);
  }, 120_000);
});

describe("numbers, a yes or no and keywords in the box", () => {
  const numbers = (most: number): PendingChoice["options"] =>
    Array.from({ length: most + 1 }, (_, n) => ({ optionId: String(n), label: String(n), ref: { kind: "none" } }));

  test("a few numbers are a button each, and one press answers", async () => {
    const { state, choice, box } = await asked(startOneOfEffects);
    const few: PendingChoice = { ...choice, prompt: { kind: "chooseNumber", min: 0, max: 3 }, options: numbers(3) };
    expect(answersInBox(state, few)).toBe(true);
    const drawn = box({ choice: few });
    expect(drawn.rows.map((row) => row.label)).toEqual(["0", "1", "2", "3"]);
    expect(drawn).toMatchObject({ direct: true, number: null, asker: { name: "Nick Fury" } });
  }, 120_000);

  test("many numbers are stepped through and confirmed", async () => {
    const { state, choice, box } = await asked(startOneOfEffects);
    const many: PendingChoice = { ...choice, prompt: { kind: "chooseNumber", min: 0, max: 30 }, options: numbers(30) };
    expect(answersInBox(state, many)).toBe(true);
    expect(box({ choice: many })).toMatchObject({ rows: [], direct: false, number: { min: 0, max: 30 } });
  }, 120_000);

  test("the minutes of a break keep their clock on the sheet", async () => {
    const { state, choice } = await asked(startOneOfEffects);
    const minutes: PendingChoice = {
      ...choice,
      prompt: { kind: "reportFact", fact: "minutesAway", answer: "wholeNumber" },
      options: [],
    };
    expect(answersInBox(state, minutes)).toBe(false);
  }, 120_000);

  test("keywords to order are named with what they do, and picked in turn", async () => {
    const { state, choice, box } = await asked(startOneOfEffects);
    const instanceId = state.activeVillainId;
    const ref = { kind: "card", instanceId } as const;
    const order: PendingChoice = {
      ...choice,
      prompt: { kind: "orderKeywords", instanceId },
      options: [
        { optionId: "quickstrike", label: "Quickstrike", ref },
        { optionId: "teamwork", label: "Teamwork", ref },
      ],
      minSelections: 2,
      maxSelections: 2,
      ordered: true,
    };
    expect(answersInBox(state, order)).toBe(true);
    const drawn = box({ choice: order });
    expect(drawn.direct).toBe(false);
    expect(drawn.rows.map((row) => row.label)).toEqual(["Quickstrike", "Teamwork"]);
    expect(drawn.rows.every((row) => row.kind === "option" && row.notes.length === 1)).toBe(true);
  }, 120_000);
});

test("a real number of counters to remove is asked by its card, a button for each", async () => {
  const { state, choice, box } = await asked(startNumber);
  expect(choice.prompt.kind).toBe("chooseCostCounters");
  expect(answersInBox(state, choice)).toBe(true);
  const drawn = box();
  expect(drawn.asker?.name).toBe("Gambit");
  expect(drawn.rows).toHaveLength(choice.options.length);
}, 120_000);

test("the other questions in words and of order keep their counts, their minions and their rows", async () => {
  const { state, choice, box } = await asked(startNumber);
  const none = { kind: "none" } as const;
  const drawn = (change: Partial<PendingChoice>) => {
    const question = { ...choice, ordered: false, ...change } as PendingChoice;
    expect(answersInBox(state, question)).toBe(true);
    return box({ choice: question });
  };
  const words = (...labels: string[]) => labels.map((label, index) => ({ optionId: `${index}`, label, ref: none }));
  const { instanceId } = state.players[0]!.identity;
  const villain = state.activeVillainId;

  const list = drawn({
    prompt: { kind: "chooseFromList", list: "cardType" } as unknown as PendingChoice["prompt"],
    options: words("Ally", "Event", "Support"),
    minSelections: 1,
    maxSelections: 1,
  });
  expect([list.direct, list.rows.map((row) => row.label)]).toEqual([true, ["Ally", "Event", "Support"]]);

  const counters = drawn({
    prompt: { kind: "chooseCounters", instanceId } as unknown as PendingChoice["prompt"],
    options: words("charge", "charge", "acceleration"),
    minSelections: 2,
    maxSelections: 2,
  });
  expect(counters.direct).toBe(false);
  expect(counters.rows).toHaveLength(3);
  expect(counters.lines.join(" ")).toMatch(/2/);

  const loop = drawn({
    prompt: { kind: "orderLoopKeywords" },
    options: [villain, instanceId].map((id) => ({
      optionId: `quickstrike:${id}`,
      label: `Quickstrike: ${id}`,
      ref: { kind: "card", instanceId: id },
    })) as unknown as PendingChoice["options"],
    minSelections: 2,
    maxSelections: 2,
    ordered: true,
  });
  expect(loop.direct).toBe(false);
  expect(loop.rows.map((row) => row.kind === "option" && row.card?.name)).toEqual(["Rhino", "Gambit"]);
  expect(loop.rows[0]).toMatchObject({ notes: expect.arrayContaining([expect.stringContaining("Rhino")]) });
}, 120_000);
