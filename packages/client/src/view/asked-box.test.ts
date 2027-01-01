import { describe, expect, test } from "vitest";
import { gameDeps } from "../content/game-deps.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { startOneOfEffects, startResponse, startSchemePick, startTwoResponses } from "../store/dev-asked-box-game.js";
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
