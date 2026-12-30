import type { InstanceId, LegalAction, PendingChoice } from "@mc/engine";
import { beforeAll, describe, expect, it } from "vitest";
import { gameDeps } from "../content/game-deps.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { codeOf, ids, nextTurn } from "../store/dev-game-steps.js";
import { startEngagedTargetGame } from "../store/dev-engaged-target-game.js";
import { SessionStore } from "../store/session-store.js";
import { PREVIEW_PENDING, setPreviewSource } from "./previews.js";
import { askedCard, asksOnTable, handQuestionOf, PICKED, tableQuestionOf } from "./table-question.js";
import type { TargetingSource } from "./targeting-panel.js";

const id = (value: string): InstanceId => value as InstanceId;

describe("a decision put on the table", () => {
  const store = new SessionStore(new LocalEngineHost());
  let choice: PendingChoice;
  let source: TargetingSource;
  beforeAll(async () => {
    await startEngagedTargetGame(store);
    choice = store.state.game!.pendingChoice!;
    source = { label: "Repulsor Blast", name: "Repulsor Blast", instanceId: store.state.game!.players[0]!.discard[0]! };
  }, 120_000);
  const ask = (asked: PendingChoice, selected: readonly string[] = []) =>
    tableQuestionOf(store.state.game!, asked, selected, source, gameDeps());

  it("offers every card the engine does, and says what is the same for all of them once", () => {
    const question = ask(choice)!;
    expect(question.panel.options.map((option) => question.optionIds.get(option.instanceId))).toEqual(
      choice.options.map((option) => option.optionId),
    );
    expect(question.many).toBe(false);
    expect(question.shared).toBe("Depends on hidden cards.");
    expect(question.panel.options.every((option) => option.outcome?.length === 0)).toBe(true);
  });

  it("marks what is picked only where several can be", () => {
    const first = choice.options[0]!.optionId;
    const marked = (asked: PendingChoice) => ask(asked, [first])!.panel.options.map((option) => option.outcome);
    expect(marked({ ...choice, maxSelections: 2 })).toEqual([[PICKED], ...choice.options.slice(1).map(() => [])]);
    expect(marked(choice).flat()).toEqual([]);
  });

  it("says on each card what the Board's own question would come to with it", () => {
    const last = choice.options.at(-1)!.optionId;
    const asked = tableQuestionOf(store.state.game!, choice, [], source, gameDeps(), (option) =>
      option === last ? "X = 2 threat" : "X = 1 threat",
    )!;
    expect(asked.panel.options.at(-1)!.outcome).toEqual(["X = 2 threat"]);
    expect(asked.panel.options[0]!.outcome).toEqual(["X = 1 threat"]);
    expect(asked.shared).toBeNull();
  });

  it("shares no words while an outcome is still being worked out", () => {
    const { shared, panel } = ask(choice)!;
    setPreviewSource(() => null);
    try {
      const waiting = ask(choice)!;
      expect(waiting.shared).toBeNull();
      expect(waiting.panel.options.map((option) => option.outcome)).toEqual(
        choice.options.map(() => [PREVIEW_PENDING]),
      );
    } finally {
      setPreviewSource();
    }
    expect(ask(choice)).toMatchObject({ shared, panel });
  });

  it("leaves a card in hand to the sheet", () => {
    const [instanceId] = store.state.game!.players[0]!.hand;
    const options = [{ ...choice.options[0]!, ref: { kind: "card" as const, instanceId: instanceId! } }];
    expect(ask({ ...choice, prompt: { kind: "chooseCards" } as PendingChoice["prompt"], options })).toBeNull();
  });

  it("leaves to the sheet what a press on one card cannot answer", () => {
    expect(asksOnTable(store.state.game!, choice)).toBe(true);
    const [first, ...rest] = choice.options;
    const sheets: readonly PendingChoice[] = [
      { ...choice, ordered: true },
      { ...choice, maxSelections: 0, minSelections: 0 },
      { ...choice, options: [] },
      // A scheme offered twice, for its THW and its ATK.
      { ...choice, options: [first!, ...choice.options] },
      { ...choice, options: [{ ...first!, ref: { kind: "player", playerId: choice.playerId } }, ...rest] },
      { ...choice, prompt: { kind: "chooseOption" } },
    ];
    for (const sheet of sheets) expect(ask(sheet)).toBeNull();
  });
});

describe("the cards an event's question bars", () => {
  /** Spider-Man in hero form, `encounter` revealed in the villain phase before, on the question `event` asks. */
  async function askedWith(encounter: string, event: string) {
    const store = new SessionStore(new LocalEngineHost());
    await store.start({
      scenarioId: "rhino",
      difficulty: "standard",
      players: [{ starterDeckId: "core-spider-man-justice" }],
      seed: 1,
      // A boost card with no icons first.
      stack: { encounter: ids("01104", encounter), players: { 0: ids(event) } },
    });
    const take = async (wanted: (action: LegalAction["action"]) => boolean) =>
      store.dispatch((await nextTurn(store))!.legal.find((entry) => wanted(entry.action))!.example);
    await take((action) => action.kind === "endTurn");
    await take((action) => action.kind === "changeForm");
    await take((action) => action.kind === "playCard" && codeOf(store.state.game!, action.instanceId) === event);
    const game = store.state.game!;
    const source = { label: "", name: "", instanceId: game.players[0]!.identity.instanceId };
    const { panel } = tableQuestionOf(game, game.pendingChoice!, [], source, gameDeps())!;
    return { game, panel };
  }

  it("bars a villain behind a guard minion from an attack event, and says it is guarded", async () => {
    const { game, panel } = await askedWith("01101", "01005");
    expect(panel.options.map(({ name }) => name)).toEqual(["Hydra Mercenary"]);
    expect(panel.refusals).toEqual([
      {
        instanceId: game.activeVillainId,
        name: "Rhino",
        label: "Rhino can't be attacked while Hydra Mercenary (guard) is engaged with you.",
        guarded: true,
      },
    ]);
  }, 120_000);

  it("bars the main scheme under a crisis icon from a thwart event, with no word of a guard", async () => {
    const { game, panel } = await askedWith("01108", "01060");
    expect(panel.options.map(({ name }) => name)).toEqual(["Crowd Control"]);
    expect(panel.refusals).toEqual([
      {
        instanceId: game.mainScheme.instanceId,
        name: "The Break-In!",
        label: "Threat cannot be removed from The Break-In!",
      },
    ]);
  }, 120_000);
});

describe("a decision about the hand", () => {
  const store = new SessionStore(new LocalEngineHost());
  let choice: PendingChoice;
  let hand: readonly InstanceId[];
  beforeAll(async () => {
    await startEngagedTargetGame(store);
    const { game } = store.state;
    hand = game!.players[0]!.hand;
    choice = {
      ...game!.pendingChoice!,
      prompt: { kind: "discardDownToHandSize", handSize: 5 },
      minSelections: 0,
      maxSelections: hand.length,
      options: hand.map((instanceId) => ({
        optionId: `o-${instanceId}`,
        label: "",
        ref: { kind: "card", instanceId },
      })),
    };
  }, 120_000);
  const ask = (asked: PendingChoice, selected: readonly string[] = []) =>
    handQuestionOf(store.state.game!, asked, selected, gameDeps());

  it("offers each card, and knows what is picked", () => {
    const question = ask(choice, [`o-${hand[1]}`])!;
    expect([...question.optionIds.keys()]).toEqual(hand);
    expect([...question.picked]).toEqual([hand[1]]);
  });

  it("leaves to the sheet a card that is not in the hand, a total to keep under, and an order", () => {
    const [first, ...rest] = choice.options;
    const { discard } = store.state.game!.players[0]!;
    const elsewhere = { ...first!, ref: { kind: "card" as const, instanceId: discard[0]! } };
    const maxTotal = { of: "printedCost", atMost: 3, values: {} } as const;
    for (const sheet of [
      { ...choice, options: [elsewhere, ...rest] },
      { ...choice, prompt: { kind: "chooseCards", slot: "x", maxTotal } },
      { ...choice, prompt: { kind: "chooseOption" } },
      { ...choice, ordered: true },
      { ...choice, options: [] },
    ] as PendingChoice[])
      expect(ask(sheet)).toBeNull();
  });
});

describe("a hand held large", () => {
  const store = new SessionStore(new LocalEngineHost());
  let base: PendingChoice;
  let hand: readonly InstanceId[];
  beforeAll(async () => {
    await startEngagedTargetGame(store);
    const { game } = store.state;
    hand = game!.players[0]!.hand;
    base = {
      ...game!.pendingChoice!,
      prompt: { kind: "chooseCards", slot: "x", ownHand: true },
      minSelections: 0,
      maxSelections: 2,
      options: hand.map((instanceId) => ({
        optionId: instanceId,
        label: "",
        ref: { kind: "card", instanceId },
      })),
    };
  }, 120_000);
  const ask = (asked: PendingChoice, large: boolean) => handQuestionOf(store.state.game!, asked, [], gameDeps(), large);

  it("asks a total and a cap that only it can explain", () => {
    const maxTotal = { of: "printedCost", atMost: 3, values: {} } as const;
    const cost: PendingChoice["prompt"] = {
      kind: "chooseCostCards",
      instanceId: hand[0]!,
      abilityId: "x" as never,
      slot: "discard",
      mode: "discardFromHand",
      atMostOf: { cards: [hand[1]!], atMost: 1 },
    };
    for (const prompt of [{ ...base.prompt, maxTotal } as PendingChoice["prompt"], cost]) {
      expect(ask({ ...base, prompt }, false)).toBeNull();
      expect([...ask({ ...base, prompt }, true)!.optionIds.keys()]).toEqual(hand);
    }
  });

  it("still leaves a total from a look at other cards to the sheet", () => {
    const maxTotal = { of: "printedCost", atMost: 3, values: {} } as const;
    expect(ask({ ...base, prompt: { kind: "chooseCards", slot: "x", maxTotal } }, true)).toBeNull();
  });
});

describe("askedCard", () => {
  it("answers with the card, or with its host when only that is offered", () => {
    expect(askedCard([id("a"), id("b")], id("a"), id("b"))).toBe("a");
    expect(askedCard([id("b")], id("a"), id("b"))).toBe("b");
    expect(askedCard([id("c")], id("a"), id("b"))).toBeNull();
    expect(askedCard([id("c")], id("a"))).toBeNull();
  });
});
