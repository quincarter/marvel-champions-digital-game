/** Issue #1655's prompts on real games: the cost-damage warning, In Harm's Way's amount, Mitigated Threat's hosts. */
import { afterEach, describe, expect, test } from "vitest";
import {
  applyCommand,
  couldLessenDamage,
  legalActions,
  type AbilityDefinition,
  type EffectSpec,
  type GameState,
  type InstanceId,
} from "@mc/engine";
import { LocalEngineHost } from "../engine/local-host.js";
import { gameDeps } from "../content/game-deps.js";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import { attackAmountsOf } from "../view/attack-amount.js";
import { choiceSheetNoteOf } from "../view/choice-sheet-notes.js";
import { optionCounterNotesOf } from "../view/choice-tile-notes.js";
import { costDamageWarningOf } from "../view/cost-damage-warning.js";
import { cardName } from "../view/names.js";
import { targetingPanelOf, targetOrderOf } from "../view/targeting-panel.js";
import { triggerWindowContextOf } from "../view/trigger-window-context.js";
import { MITIGATED_THREAT, startPromptClarityGame } from "./dev-prompt-clarity-game.js";
import { codeOf } from "./dev-game-steps.js";
import { SessionStore } from "./session-store.js";

async function at(fixture: string): Promise<{ store: SessionStore; game: GameState }> {
  const store = new SessionStore(new LocalEngineHost());
  await startPromptClarityGame(store, fixture);
  expect(store.state.error).toBeNull();
  return { store, game: store.state.game! };
}

afterEach(() => useEnglish());

describe("the #1655 prompt fixtures", () => {
  test("Focused Rage's damage with Energy Barrier on offer: the window says the damage is a cost", async () => {
    const { store, game } = await at("prompt-cost-damage");
    const choice = game.pendingChoice!;
    expect(choice.prompt).toMatchObject({ kind: "chooseTriggers", timing: "interrupt", event: { kind: "dealDamage" } });
    expect(choiceSheetNoteOf(game, choice, gameDeps())).toBe(
      "This damage is a cost. Unless you take all of it, the ability won't resolve.",
    );
    useSpanish();
    expect(costDamageWarningOf(game, choice, gameDeps())).toMatch(/^Este daño es un coste\./);
    // And it is true: with the Barrier used, the cost is settled unpaid.
    await store.resolveChoice([choice.options[0]!.optionId]);
    for (let i = 0; i < 5 && store.state.game!.pendingChoice; i++) {
      const next = store.state.game!.pendingChoice!;
      await store.resolveChoice(next.options.slice(0, next.minSelections).map((o) => o.optionId));
    }
    const settled = store.state.commandTrail.flatMap((e) => e.events).filter((e) => e.type === "costDamageSettled");
    expect(settled).toMatchObject([{ paid: false }]);
  }, 60_000);

  test("Grim Resolve's damage says it generates no resources", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await (
      await startPromptClarityGame(store, "prompt-cost-villain")
    )();
    const game = store.state.game!;
    expect(costDamageWarningOf(game, game.pendingChoice, gameDeps())).toBe(
      "This damage is a cost. Unless you take all of it, the ability generates no resources.",
    );
  }, 60_000);

  test("damage that pays for a thwart (Cat in a Tree) says the thwart is what is lost", async () => {
    const { game } = await at("prompt-cost-damage");
    const settle = { kind: "settleBasicThwartCost", indirectDamage: 2 } as unknown as EffectSpec;
    const thwart: GameState = {
      ...game,
      stack: game.stack.map((frame) => {
        if (frame.kind === "effects")
          return { ...frame, effects: frame.effects.map((e) => (e.kind === "settleCostDamage" ? settle : e)) };
        // What a scheme's cost binds its damage to (`THWART_COST_DAMAGE`).
        if (frame.kind === "event" && frame.reportTo)
          return { ...frame, reportTo: { ...frame.reportTo, prefix: "thwartCostDamage" } };
        return frame;
      }),
    };
    expect(costDamageWarningOf(thwart, thwart.pendingChoice, gameDeps())).toBe(
      "This damage is a cost. Unless you take all of it, the thwart won't happen.",
    );
  }, 60_000);

  test("damage that is no cost has no warning: the same window with the settling step gone", async () => {
    const { game } = await at("prompt-cost-damage");
    const plain: GameState = {
      ...game,
      stack: game.stack.map((frame) =>
        frame.kind === "effects"
          ? { ...frame, effects: frame.effects.filter((effect) => effect.kind !== "settleCostDamage") }
          : frame,
      ),
    };
    expect(costDamageWarningOf(plain, plain.pendingChoice, gameDeps())).toBeNull();
  }, 60_000);

  test("an interrupt that reduces the damage (Metal Bracer's kind) gets the warning too", async () => {
    const { game } = await at("prompt-cost-damage");
    const [option] = game.pendingChoice!.options;
    if (option?.ref.kind !== "ability") throw new Error("expected an ability option");
    const deps = gameDeps();
    const id = option.ref.abilityId;
    const withEffects = (effects: readonly EffectSpec[]) => ({
      ...deps,
      abilities: { ...deps.abilities, [id]: { ...deps.abilities[id]!, effects } as AbilityDefinition },
    });
    expect(
      costDamageWarningOf(
        game,
        game.pendingChoice,
        withEffects([{ kind: "reduceDamage", amount: 1 } as unknown as EffectSpec]),
      ),
    ).not.toBeNull();
    expect(costDamageWarningOf(game, game.pendingChoice, withEffects([]))).toBeNull();
    // The prompt still says the damage is a cost, in the warning's place.
    const whyNow = (deps: ReturnType<typeof gameDeps>) =>
      triggerWindowContextOf(game, game.pendingChoice!, game.players[0]!.playerId, deps)?.whyNow;
    expect(whyNow(gameDeps())).toBeNull();
    expect(whyNow(withEffects([]))).toBe("This damage is taken as a cost.");
  }, 60_000);

  test("In Harm's Way's enemy pick says how much damage", async () => {
    const { game } = await at("prompt-harms-way");
    expect(game.pendingChoice?.prompt.kind).toBe("chooseTarget");
    expect(choiceSheetNoteOf(game, game.pendingChoice!, gameDeps())).toMatch(/^Deal \d damage$/);
  }, 60_000);

  test("Mitigated Threat lists the card with an icon first, and still lists every legal host", async () => {
    const { store, game } = await at("prompt-mitigated");
    const actions = store.state.legal!.actions;
    if (actions.kind !== "turn") throw new Error("expected a turn");
    const action = actions.legal.find(
      (e) => e.action.kind === "playCard" && codeOf(game, e.action.instanceId) === MITIGATED_THREAT,
    )!;
    if (action.action.kind !== "playCard") throw new Error("expected a play");
    const aim = (target: InstanceId) => ({ ...action.example, attachToInstanceId: target }) as typeof action.example;
    const source = { label: "", name: "", instanceId: action.action.instanceId };
    const names = targetingPanelOf(game, action, source, aim, gameDeps()).options.map((option) => option.name);
    expect(names[0]).toBe("Breakin' & Takin'");
    expect(names).toContain("Rhino");
    expect(names).toHaveLength(action.targets.length);
    // Tab and a pad step through the tiles in the order they are drawn.
    expect(targetOrderOf(game, gameDeps(), action).map((id) => cardName(game, id))).toEqual(names);
  }, 60_000);

  test("Cruisin' for a Bruisin' on Shocker: only its tile states the 2 additional damage", async () => {
    const { store, game } = await at("prompt-additional");
    const actions = store.state.legal!.actions;
    if (actions.kind !== "turn") throw new Error("expected a turn");
    const attack = actions.legal.find((e) => e.action.kind === "basicAttack")!;
    if (attack.action.kind !== "basicAttack") throw new Error("expected an attack");
    const source = { label: "", name: "", instanceId: attack.action.instanceId };
    const aim = (target: InstanceId) =>
      ({ ...attack.example, targetInstanceId: target }) as unknown as typeof attack.example;
    const lines = new Map(
      targetingPanelOf(game, attack, source, aim, gameDeps()).options.map((o) => [o.name, o.lines.join(" | ")]),
    );
    expect(lines.get("Shocker")).toContain("4 damage with this attack");
    expect(lines.get("Rhino")).toContain("2 damage with this attack");
  }, 60_000);

  test("Haymaker with Cruisin' on Shocker: each enemy says its own damage, and is dealt it", async () => {
    const { game } = await at("prompt-additional");
    const { playerId, hand, deck } = game.players[0]!;
    const [event, ...pay] = [...hand, ...deck].slice(0, 4) as InstanceId[];
    const cards = [event!, ...pay].map((id, i) => [
      id,
      { ...game.instances[id]!, cardId: i === 0 ? "01087" : "01088" },
    ]);
    const start = {
      ...game,
      instances: { ...game.instances, ...Object.fromEntries(cards) },
      players: [
        { ...game.players[0]!, hand: [event!, ...pay], deck: deck.filter((id) => id !== event && !pay.includes(id)) },
      ],
    } as GameState;
    const actions = legalActions(start, playerId, gameDeps());
    if (actions.kind !== "turn") throw new Error("expected a turn");
    const play = actions.legal.find((e) => e.action.kind === "playCard" && e.action.instanceId === event)!;
    const asked = applyCommand(start, play.example, gameDeps());
    if (!asked.ok) throw new Error(asked.error.message);
    const choice = asked.state.pendingChoice!;
    // No one line is true of both, so none is drawn above them.
    expect(choiceSheetNoteOf(asked.state, choice, gameDeps())).toBeNull();
    const notes = optionCounterNotesOf(asked.state, choice, gameDeps());
    for (const [name, damage] of [
      ["Shocker", 5],
      ["Rhino", 3],
    ] as const) {
      const option = choice.options.find((o) => o.ref.kind === "card" && cardName(game, o.ref.instanceId) === name)!;
      const id = (option.ref as { instanceId: InstanceId }).instanceId;
      expect(notes.get(option.optionId)).toBe(`Deal ${damage} damage`);
      const dealt = applyCommand(
        asked.state,
        { type: "resolveChoice", playerId, choiceId: choice.choiceId, selectedOptionIds: [option.optionId] },
        gameDeps(),
      );
      if (!dealt.ok) throw new Error(dealt.error.message);
      const hits = dealt.events.flatMap((e) =>
        e.type === "damageDealt" && e.targetInstanceId === id ? [e.amount] : [],
      );
      expect(hits).toEqual([damage]);
    }
  }, 60_000);

  test("the interrupts that leave damage untaken without preventing it: Starhawk, Scarlet Spider", () => {
    for (const id of ["16012.starhawk-interrupt", "52013.scarlet-spider-interrupt"])
      expect(couldLessenDamage(gameDeps().abilities[id])).toBe(true);
  });

  test("an attacker holding a facedown boost card gets no firm total: its icons are not known yet", async () => {
    const { store, game } = await at("prompt-additional");
    const actions = store.state.legal!.actions;
    if (actions.kind !== "turn") throw new Error("expected a turn");
    const attack = actions.legal.find((e) => e.action.kind === "basicAttack")!;
    if (attack.action.kind !== "basicAttack") throw new Error("expected an attack");
    const attacker = attack.action.instanceId;
    const boost = Object.values(game.encounterDecks)[0]!.deck[0]!;
    const held: GameState = {
      ...game,
      instances: {
        ...game.instances,
        [attacker]: { ...game.instances[attacker]!, boostCards: [boost] },
        [boost]: { ...game.instances[boost]!, faceup: false, heldForBasicPowers: true },
      },
    };
    const playerId = game.players[0]!.playerId;
    expect(attackAmountsOf(game, gameDeps(), playerId, attacker, attack.targets).size).toBe(attack.targets.length);
    expect(attackAmountsOf(held, gameDeps(), playerId, attacker, attack.targets).size).toBe(0);
  }, 60_000);
});
