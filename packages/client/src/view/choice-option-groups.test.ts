import { applyCommand, createGame, type GameState } from "@mc/engine";
import { wave1Scenario } from "@mc/cards";
import { describe, expect, test } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { choiceRowsOf } from "./choice-option-rows.js";
import { groupIdenticalOptions } from "./choice-option-groups.js";
import { optionPreventionsOf } from "./choice-prevention.js";
import { DAMAGE_INTERRUPT_CONFIG } from "../store/dev-damage-interrupt-game.js";

function ok(state: GameState, command: Parameters<typeof applyCommand>[1]): GameState {
  const result = applyCommand(state, command, POOL_DEPS);
  if (!result.ok) throw new Error(`${command.type}: ${result.error.message}`);
  return result.state;
}

/** Rhino's attack on a solo Spider-Man holding `copies` Backflips: the damage window, open. */
function damageWindow(copies: number): GameState {
  const created = createGame(
    wave1Scenario("rhino", { players: [{ starterDeckId: "core-spider-man-justice" }], seed: 1 }),
    POOL_DEPS,
  );
  if (!created.ok) throw new Error(created.error.message);
  let state = created.state;
  const player = state.players[0]!;
  const backflips = [...player.deck, ...player.hand, ...player.discard].filter(
    (id) => state.instances[id]?.cardId === "01003",
  );
  const give = backflips.slice(0, copies);
  state = {
    ...state,
    players: state.players.map((p) => ({
      ...p,
      hand: give,
      deck: [...p.deck, ...p.hand, ...p.discard].filter((id) => !give.includes(id)),
      discard: [],
    })),
  };
  let flipped = false;
  for (let guard = 0; guard < 80; guard++) {
    const choice = state.pendingChoice;
    if (choice?.prompt.kind === "chooseTriggers" && choice.prompt.event.kind === "dealDamage") return state;
    if (choice) {
      state = ok(state, {
        type: "resolveChoice",
        playerId: choice.playerId,
        choiceId: choice.choiceId,
        // Keep the Backflips: the end-of-turn discard takes the other cards.
        selectedOptionIds: choice.options
          .filter((o) => !o.label.startsWith("Backflip"))
          .slice(0, choice.minSelections)
          .map((o) => o.optionId)
          .concat(choice.options.filter((o) => o.label.startsWith("Backflip")).map((o) => o.optionId))
          .slice(0, choice.minSelections),
      });
      continue;
    }
    const playerId = state.players[0]!.playerId;
    if (state.step.phase !== "player") throw new Error(`stuck in ${state.step.phase}`);
    if (!flipped) {
      flipped = true;
      state = ok(state, { type: "changeForm", playerId });
    } else state = ok(state, { type: "endTurn", playerId });
  }
  throw new Error("no damage window");
}

describe("identical options and prevention in a damage window", () => {
  test("two Backflips in hand are one tile with a count of 2", () => {
    expect(DAMAGE_INTERRUPT_CONFIG.scenarioId).toBe("rhino");
    const state = damageWindow(2);
    const choice = state.pendingChoice!;
    const backflips = choice.options.filter((o) => o.ref.kind !== "none");
    expect(backflips.length).toBeGreaterThanOrEqual(2);
    const grouped = groupIdenticalOptions(state, choice, POOL_DEPS);
    expect(grouped.choice.options.length).toBe(choice.options.length - 1);
    expect([...grouped.counts.values()]).toEqual([2]);
    expect(grouped.choice.maxSelections).toBeLessThanOrEqual(grouped.choice.options.length);
  });

  test("the row list built from the grouped prompt never indexes past the shown options", () => {
    const state = damageWindow(2);
    const grouped = groupIdenticalOptions(state, state.pendingChoice!, POOL_DEPS);
    const rows = choiceRowsOf(grouped.choice, []);
    expect(rows.length).toBe(grouped.choice.options.length);
    for (const row of rows) {
      expect(row.kind).toBe("option");
      if (row.kind === "option") expect(grouped.choice.options[row.optionIndex]).toBeDefined();
    }
  });

  test("one Backflip is not grouped and says it prevents all", () => {
    const state = damageWindow(1);
    const choice = state.pendingChoice!;
    expect(groupIdenticalOptions(state, choice, POOL_DEPS).choice).toBe(choice);
    const notes = [...optionPreventionsOf(state, choice, POOL_DEPS).values()];
    expect(notes.length).toBe(1);
    expect(notes[0]!.level).toBe("all");
    expect(notes[0]!.note).toMatch(/^prevents all \d+$/);
  });
});

const BACKFLIP = "01003.backflip-interrupt";
const withBackflipPrevents = (amount: number | undefined) =>
  ({
    ...POOL_DEPS,
    abilities: {
      ...POOL_DEPS.abilities,
      [BACKFLIP]: {
        ...POOL_DEPS.abilities[BACKFLIP]!,
        effects: [
          amount === undefined
            ? { kind: "preventDamage" }
            : { kind: "preventDamage", amount: { kind: "const", value: amount } },
        ],
      },
    },
  }) as typeof POOL_DEPS;

/** The window's damage event, patched on its frame (what an earlier effect would have done to it). */
const patchDamage = (state: GameState, patch: Record<string, unknown>): GameState => ({
  ...state,
  stack: state.stack.map((f) =>
    f.kind === "event" && f.event.kind === "dealDamage" ? ({ ...f, event: { ...f.event, ...patch } } as typeof f) : f,
  ),
});

describe("grouped tile through the real engine", () => {
  test("playing the grouped tile prevents the damage and leaves the other copy in hand, not re-offered", () => {
    const state = damageWindow(2);
    const choice = state.pendingChoice!;
    const grouped = groupIdenticalOptions(state, choice, POOL_DEPS);
    const shownId = grouped.choice.options[0]!.optionId;
    const hand = state.players[0]!.hand.filter((id) => state.instances[id]?.cardId === "01003");
    let after = ok(state, {
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.choiceId,
      selectedOptionIds: [shownId],
    });
    for (let guard = 0; after.pendingChoice && guard < 6; guard++) {
      const next = after.pendingChoice;
      if (next.prompt.kind !== "payForCard") break;
      after = ok(after, {
        type: "resolveChoice",
        playerId: next.playerId,
        choiceId: next.choiceId,
        selectedOptionIds: next.options.slice(0, next.minSelections).map((o) => o.optionId),
      });
    }
    const player = after.players[0]!;
    expect(hand.filter((id) => player.discard.includes(id)).length).toBe(1);
    expect(hand.filter((id) => player.hand.includes(id)).length).toBe(1);
    // A full prevention leaves nothing to prevent: the damage window is not offered again.
    const again = after.pendingChoice;
    expect(again?.prompt.kind === "chooseTriggers" && again.prompt.event.kind === "dealDamage").toBe(false);
  });

  test("a partial prevention re-opens the window, where the second copy is offered", () => {
    const deps = withBackflipPrevents(1);
    const state = damageWindow(2);
    const choice = state.pendingChoice!;
    expect(optionPreventionsOf(state, choice, deps).get(choice.options[0]!.optionId)?.level).toBe("some");
    const grouped = groupIdenticalOptions(state, choice, deps);
    const result = applyCommand(
      state,
      {
        type: "resolveChoice",
        playerId: choice.playerId,
        choiceId: choice.choiceId,
        selectedOptionIds: [grouped.choice.options[0]!.optionId],
      },
      deps,
    );
    if (!result.ok) throw new Error(result.error.message);
    let after = result.state;
    for (let guard = 0; after.pendingChoice?.prompt.kind === "payForCard" && guard < 4; guard++) {
      const pay = after.pendingChoice;
      const next = applyCommand(
        after,
        { type: "resolveChoice", playerId: pay.playerId, choiceId: pay.choiceId, selectedOptionIds: [] },
        deps,
      );
      if (!next.ok) throw new Error(next.error.message);
      after = next.state;
    }
    // Backflip (prevent 1) left damage to take: the window opens again with the second copy, still one tile.
    const reopened = after.pendingChoice!;
    expect(reopened.prompt.kind === "chooseTriggers" && reopened.prompt.event.kind === "dealDamage").toBe(true);
    expect(reopened.options.filter((o) => o.optionId.includes("backflip")).length).toBe(1);
  });

  test("copies that differ in card or in what they prevent stay apart", () => {
    const state = damageWindow(2);
    const choice = state.pendingChoice!;
    const [first, second] = choice.options.map((o) =>
      o.ref.kind === "card" || o.ref.kind === "ability" ? o.ref.instanceId : "",
    );
    const other = {
      ...state,
      instances: {
        ...state.instances,
        [second!]: {
          ...state.instances[second!]!,
          cardId:
            state.instances[state.players[0]!.hand.find((id) => state.instances[id]?.cardId !== "01003")!]!.cardId,
        },
      },
    };
    expect(first).not.toBe(second);
    expect(groupIdenticalOptions(other, choice, POOL_DEPS).choice.options.length).toBe(choice.options.length);
  });

  test("unpreventable damage reads none", () => {
    const state = patchDamage(damageWindow(1), { unpreventable: true });
    const notes = [...optionPreventionsOf(state, state.pendingChoice!, POOL_DEPS).values()];
    expect(notes.map((n) => n.level)).toEqual(["none"]);
    expect(notes[0]!.note).toMatch(/^prevents 0 of \d+$/);
  });

  test("a partial prevention reads some, as taken (prevents 1 of N)", () => {
    const state = damageWindow(1);
    const notes = [...optionPreventionsOf(state, state.pendingChoice!, withBackflipPrevents(1)).values()];
    expect(notes[0]!.level).toBe("some");
    expect(notes[0]!.note).toMatch(/^prevents 1 of \d+$/);
  });

  test("a constant reduction counts: the totals are what the target takes", () => {
    const state = damageWindow(1);
    const raw = (
      state.stack.find((f) => f.kind === "event" && f.event.kind === "dealDamage") as { event: { amount: number } }
    ).event.amount;
    const reduce = {
      ...POOL_DEPS,
      abilities: {
        ...POOL_DEPS.abilities,
        "01001a.spider-sense": {
          ...POOL_DEPS.abilities["01001a.spider-sense"]!,
          trigger: {
            kind: "constant",
            rules: [{ kind: "reduceDamageTaken", target: { categories: ["identity"], controller: "you" }, amount: 1 }],
          },
          effects: [],
        },
      },
    } as unknown as typeof POOL_DEPS;
    const [note] = [...optionPreventionsOf(state, state.pendingChoice!, reduce).values()];
    expect(note!.note).toBe(`prevents all ${raw - 1}`);
  });
});
