/**
 * How the table draws and words the preview Weakened and Empowered statuses (issue #1827 §5.4), and that a game whose
 * cards give neither looks as it did before.
 */
import { beforeAll, beforeEach, describe, expect, test } from "vitest";
import type {
  AbilityCost,
  ChoicePrompt,
  AbilityDefinition,
  CardInstance,
  EffectSpec,
  EngineDeps,
  GameEvent,
  GameState,
  InstanceId,
  PlayerId,
} from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import { SessionStore } from "../store/session-store.js";
import { beatsFrom } from "./beats.js";
import { pipLabel, statusPips } from "./board-model.js";
import { promptTitleOf } from "./choice-source.js";
import { describeCost } from "./cost-choice-model.js";
import { hoverStateLines } from "./card-hover.js";
import { manualAdjustModel, previewStatusesOf } from "./manual-adjust-model.js";
import { previewEntries, rulesGlossaryOf } from "./rules-reference.js";
import { statusGhostsFrom, statusStampsFrom } from "./status-motion.js";

let game: GameState;
let seat: PlayerId;

beforeAll(async () => {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({
    scenarioId: "rhino",
    difficulty: "standard",
    players: [{ starterDeckId: "core-she-hulk-aggression" }],
    seed: 5,
  });
  game = store.state.game!;
  seat = store.state.perspectiveId!;
  if (game.pendingChoice) {
    await store.dispatch({
      type: "resolveChoice",
      playerId: seat,
      choiceId: game.pendingChoice.choiceId,
      selectedOptionIds: [],
    });
    game = store.state.game!;
  }
}, 30_000);

beforeEach(() => useEnglish());

const villainId = (): InstanceId => game.activeVillainId;

const withVillainStatuses = (statuses: Partial<CardInstance["statuses"]>): GameState => {
  const villain = game.instances[villainId()]!;
  return {
    ...game,
    instances: {
      ...game.instances,
      [villain.instanceId]: { ...villain, statuses: { ...villain.statuses, ...statuses } },
    },
  };
};

/** The pool's deps with one ability of the villain's card rewritten to give Weakened, as a pack's card would. */
function depsGivingWeakened(): EngineDeps {
  const card = game.cardPool[game.instances[villainId()]!.cardId]!;
  const json = JSON.stringify(card);
  const abilityId = Object.keys(POOL_DEPS.abilities).find((id) => json.includes(`"id":"${id}"`))!;
  const gives = {
    ...POOL_DEPS.abilities[abilityId]!,
    effect: { kind: "giveStatus", status: "weakened" },
  } as unknown as AbilityDefinition;
  return { abilities: { ...POOL_DEPS.abilities, [abilityId]: gives } };
}

const adjustLabels = (state: GameState, deps: EngineDeps): readonly string[] =>
  manualAdjustModel(state, seat, deps)
    .groups.flatMap((group) => group.targets)
    .find((target) => target.instanceId === state.activeVillainId)!
    .choices.map((choice) => choice.label);

describe("pips", () => {
  test("weakened and empowered are marked with their change, which no letter or overflow count can be read as", () => {
    const pips = statusPips(withVillainStatuses({ tough: 1, weakened: 1 }).instances[villainId()]!);
    expect(pips).toEqual([
      { status: "tough", count: 1 },
      { status: "weakened", count: 1 },
    ]);
    expect(pipLabel(pips[1]!)).toBe("\u25bc1");
    expect(pipLabel({ status: "empowered", count: 1 })).toBe("\u25b21");
    useSpanish();
    expect(pipLabel({ status: "weakened", count: 1 })).toBe("\u25bc1");
  });

  test("a character that never held one has no pip for it", () => {
    expect(statusPips(game.instances[villainId()]!)).toEqual([]);
  });

  test("the hover says which it holds and what it will do", () => {
    const lines = hoverStateLines({
      exhausted: false,
      damageNote: null,
      damage: 0,
      threatNote: null,
      threat: 0,
      counterNote: null,
      statuses: { stunned: 1, confused: 0, tough: 0, empowered: 1 },
      attachments: 0,
    });
    expect(lines).toEqual(["Stunned", "Empowered (+1)"]);
  });
});

describe("motion and pop-ups", () => {
  const removed = (more: object): GameEvent =>
    ({ type: "statusRemoved", instanceId: "v", status: "weakened", ...more }) as GameEvent;

  test("they stamp on and fade off as the other statuses do", () => {
    const given = { type: "statusGiven", instanceId: "v", status: "empowered" } as GameEvent;
    expect(statusStampsFrom([given])).toEqual([{ instanceId: "v", status: "empowered" }]);
    expect(statusGhostsFrom([removed({ reason: "activated" })])).toEqual([{ instanceId: "v", status: "weakened" }]);
  });

  test("the pop-up says the change an activation got, and what an opposed card went instead of", () => {
    const text = (event: GameEvent): string => beatsFrom([event])[0]!.text;
    expect(text(removed({ reason: "activated", activation: { power: "attack", bonus: -1 } }))).toBe(
      "WEAKENED \u22121 ATK",
    );
    expect(text(removed({ reason: "opposed", insteadOf: "empowered" }))).toBe("EMPOWERED CANCELS WEAKENED");
  });
});

describe("manual adjust", () => {
  test("a game whose cards give neither is not offered them", () => {
    expect([...previewStatusesOf(game, POOL_DEPS)]).toEqual([]);
    const labels = adjustLabels(game, POOL_DEPS);
    expect(labels).toContain("Give stunned");
    expect(labels).not.toContain("Give weakened");
    expect(labels).not.toContain("Give empowered");
  });

  test("a card that gives one offers that one", () => {
    const labels = adjustLabels(game, depsGivingWeakened());
    expect(labels).toContain("Give weakened");
    expect(labels).not.toContain("Give empowered");
  });

  test("one already on a card can always be removed", () => {
    expect(adjustLabels(withVillainStatuses({ empowered: 1 }), POOL_DEPS)).toContain("Remove empowered");
  });
});

describe("rules reference", () => {
  const ids = (state: GameState): readonly string[] => rulesGlossaryOf(state, POOL_DEPS).map((entry) => entry.id);

  test("the table lists nothing new until one of them is on it", () => {
    for (const id of ["weakened", "empowered", "buff", "debuff"]) expect(ids(game)).not.toContain(id);
    const heroId = game.players[0]!.identity.instanceId;
    const hero = game.instances[heroId]!;
    const held = ids({
      ...game,
      instances: { ...game.instances, [heroId]: { ...hero, statuses: { ...hero.statuses, weakened: 1 } } },
    });
    expect(held).toEqual(expect.arrayContaining(["weakened", "buff", "debuff"]));
    expect(held).not.toContain("empowered");
  });

  test("what only the villain holds is on the table too", () => {
    const entry = rulesGlossaryOf(withVillainStatuses({ empowered: 1 }), POOL_DEPS).find((e) => e.id === "empowered");
    expect(entry?.cardRefs.map((ref) => ref.instanceId)).toEqual([villainId()]);
  });

  test("the entries are marked as preview wording, and read in Spanish", () => {
    expect(previewEntries().map((entry) => entry.playerCiteLabel)).toEqual(
      Array(4).fill("Preview wording from Core Set 2"),
    );
    useSpanish();
    expect(previewEntries(new Set(["weakened", "empowered"])).map((entry) => entry.displayName)).toEqual([
      "Debilitado",
      "Potenciado",
    ]);
  });
});

describe("status names where a cost or a division says them", () => {
  test("are worded in the app's language, never as the engine's names", () => {
    useSpanish();
    for (const [status, noun, word] of [
      ["weakened", "debilitamiento", "Debilitado"],
      ["empowered", "potenciación", "Potenciado"],
    ] as const) {
      const divide = { kind: "divide", what: status, amount: 2 } as unknown as ChoicePrompt;
      expect(promptTitleOf(divide, POOL_DEPS)).toBe(`Reparte 2 cartas de ${noun}`);
      expect(describeCost({ discardStatus: { status } } as unknown as AbilityCost)).toBe(`quita ${word}`);
    }
  });
});

describe("manual adjust, reading the cards", () => {
  /** A card of the pool that no instance of this game is, and deps in which its ability divides Weakened cards. */
  const outsider = (): { readonly card: CardInstance["cardId"]; readonly deps: EngineDeps } => {
    const inGame = new Set<string>(Object.values(game.instances).map((instance) => instance.cardId));
    for (const card of Object.values(game.cardPool)) {
      const id =
        "abilities" in card ? (card as unknown as { abilities?: { id: string }[] }).abilities?.[0]?.id : undefined;
      if (inGame.has(card.id) || !id || !(id in POOL_DEPS.abilities)) continue;
      const divides = {
        ...POOL_DEPS.abilities[id as keyof typeof POOL_DEPS.abilities]!,
        effect: { kind: "divide", what: "weakened" },
      } as unknown as AbilityDefinition;
      return { card: card.id, deps: { abilities: { ...POOL_DEPS.abilities, [id]: divides } } };
    }
    throw new Error("no card outside the game");
  };

  test("a card added later that divides one is read, not answered from before it joined", () => {
    const { card, deps } = outsider();
    expect([...previewStatusesOf(game, deps)]).toEqual([]);
    const first = Object.values(game.instances)[0]!;
    const added = { ...first, instanceId: "added" as InstanceId, cardId: card };
    const joined = { ...game, instances: { ...game.instances, [added.instanceId]: added } };
    expect([...previewStatusesOf(joined, deps)]).toEqual(["weakened"]);
  });

  test("a status only the scenario gives, by a rule, its setup text or a setup option, is read too", () => {
    const text = { text: "", citation: "" };
    const gives = { kind: "giveStatus", target: { kind: "villain" }, status: "weakened" } as unknown as EffectSpec;
    const scenarios: readonly Partial<GameState["scenarioRules"]>[] = [
      { rules: [{ kind: "keepsGivingStatus", status: "weakened", target: { categories: ["villain"] } }] },
      { setupInstructions: [{ id: "setup", ...text, effects: [gives] }] },
      { setupOptions: [{ option: "option", amount: 1, ...text, effects: [gives] }] },
    ];
    for (const more of scenarios) {
      const ruled = { ...game, scenarioRules: { ...game.scenarioRules, ...more } };
      expect([...previewStatusesOf(ruled, POOL_DEPS)], Object.keys(more)[0]).toEqual(["weakened"]);
    }
  });
});
