/**
 * The guard warning before an attack-labelled play (issue #1135, item 13), against a real Core Set game (Rhino, solo
 * Spider-Man) with a fabricated minion engaged with the player.
 */
import { beforeAll, describe, expect, test } from "vitest";
import { cardId, cycleId, encounterSetId, setCode, unerrataedText, type MinionCard } from "@mc/content";
import {
  abilityRefsOf,
  cardOf,
  getPlayer,
  instanceId,
  type Command,
  type EngineDeps,
  type GameState,
  type PlayerId,
  type TargetQuery,
} from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";
import { guardAttackWarningOf } from "./guard-attack-warning.js";

let base: GameState;
let me: PlayerId;

beforeAll(async () => {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({
    scenarioId: "rhino",
    difficulty: "standard",
    players: [{ starterDeckId: "core-spider-man-justice" }],
    seed: 4,
  });
  for (let step = 0; step < 12 && store.state.legal?.actions.kind === "choice"; step++) {
    const { choice } = store.state.legal.actions as {
      choice: { options: readonly { optionId: string }[]; minSelections: number };
    };
    await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((option) => option.optionId));
  }
  base = store.state.game!;
  me = store.state.perspectiveId!;
});

/** A minion engaged with `engagedWith`, with guard when `guard`. */
function withMinion(state: GameState, guard: boolean, engagedWith: PlayerId, tag = ""): GameState {
  const cid = cardId(`guard-warning-test-minion${guard ? "-guard" : ""}${tag}`);
  const minion: MinionCard = {
    id: cid,
    type: "minion",
    name: "Test Bodyguard",
    setCode: setCode("core"),
    cycleId: cycleId("core"),
    collectorNumber: "test",
    quantityInSet: 1,
    unique: false,
    encounterSetIds: [encounterSetId("guard-warning-test")],
    boostIcons: 0,
    traits: [],
    keywords: guard ? [{ name: "guard" }] : [],
    atk: 1,
    sch: 0,
    hp: 5,
    text: unerrataedText(""),
    abilities: [],
  };
  const id = instanceId(`minion-guard-warning${tag}`);
  return {
    ...state,
    cardPool: { ...state.cardPool, [cid]: minion },
    players: state.players.map((p) => (p.playerId === me ? { ...p, playArea: [...p.playArea, id] } : p)),
    instances: {
      ...state.instances,
      [id]: {
        instanceId: id,
        cardId: cid,
        ownerId: null,
        controllerId: me,
        home: { kind: "activeEncounterDeck" },
        faceup: true,
        exhausted: false,
        damage: 0,
        threat: 0,
        statuses: { stunned: 0, confused: 0, tough: 0 },
        counters: {},
        attachedTo: null,
        attachments: [],
        boostCards: [],
        tucked: [],
        facedownAs: null,
        engagedWith,
        flipped: false,
      },
    },
  };
}

const attackLabelled = (state: GameState, id: string): boolean =>
  abilityRefsOf(cardOf(state, id as never)!).some((ref) => POOL_DEPS.abilities[ref.id]?.label?.includes("attack"));

/** A `playCard` for the first card of the player's deck/hand that does (or does not) carry an attack label. */
function playOf(state: GameState, attack: boolean): Command {
  const player = getPlayer(state, me)!;
  const card = [...player.hand, ...player.deck].find(
    (id) => cardOf(state, id)?.type === "event" && attackLabelled(state, id) === attack,
  );
  if (!card) throw new Error(`no ${attack ? "attack" : "non-attack"} event in the deck`);
  return { type: "playCard", playerId: me, cardInstanceId: card, payment: [], attachToInstanceId: null };
}

describe("guardAttackWarningOf", () => {
  test("warns for an attack play with a guard minion engaged with the player", () => {
    const state = withMinion(base, true, me);
    const warning = guardAttackWarningOf(state, POOL_DEPS, playOf(state, true));
    expect(warning?.minionName).toBe("Test Bodyguard");
    expect(warning?.sentence).toBe(
      `Guard: you can't attack ${warning?.villainName} while Test Bodyguard is engaged with you. You can still attack minions.`,
    );
  });

  test("is quiet without a guard minion", () => {
    const state = withMinion(base, false, me);
    expect(guardAttackWarningOf(state, POOL_DEPS, playOf(state, true))).toBeNull();
    expect(guardAttackWarningOf(base, POOL_DEPS, playOf(base, true))).toBeNull();
  });

  test("is quiet for a card that is not an attack", () => {
    const state = withMinion(base, true, me);
    expect(guardAttackWarningOf(state, POOL_DEPS, playOf(state, false))).toBeNull();
  });

  test("is quiet when the guard minion is engaged with another player", () => {
    const state = withMinion(base, true, "player-2" as PlayerId);
    expect(guardAttackWarningOf(state, POOL_DEPS, playOf(state, true))).toBeNull();
  });

  test("warns of each guard minion once per game, and again for a new one", () => {
    const state = withMinion(base, true, me);
    const play = playOf(state, true);
    const first = guardAttackWarningOf(state, POOL_DEPS, play);
    expect(first).not.toBeNull();
    const warned = new Set<string>([first!.guardInstanceId]);
    expect(guardAttackWarningOf(state, POOL_DEPS, play, warned)).toBeNull();
    const second = guardAttackWarningOf(withMinion(state, true, me, "-two"), POOL_DEPS, play, warned);
    expect(second?.guardInstanceId).toBe("minion-guard-warning-two");
  });

  describe("non-event cards and in-play abilities", () => {
    const attackAbility = (id: string): EngineDeps => ({
      abilities: {
        ...POOL_DEPS.abilities,
        [id]: {
          id,
          trigger: { kind: "action" },
          label: ["attack"],
          effects: [
            { kind: "chooseTarget", slot: "t", query: { categories: ["enemy"] }, chooser: { kind: "you" } },
            { kind: "attack", target: { kind: "slot", slot: "t" }, amount: { kind: "const", value: 2 } },
          ],
        } as never,
      },
    });
    /** `state` with its first hand card turned into a `type` card carrying `abilityId`, in play when `inPlay`. */
    const withCard = (state: GameState, type: "upgrade" | "ally", abilityId: string, inPlay: boolean) => {
      const player = getPlayer(state, me)!;
      const id = player.hand[0]!;
      const card = cardOf(state, id)!;
      const cid = state.instances[id]!.cardId;
      return {
        id,
        state: {
          ...state,
          cardPool: { ...state.cardPool, [cid]: { ...card, type, abilities: [{ id: abilityId }] } as never },
          players: state.players.map((p) =>
            p.playerId === me
              ? {
                  ...p,
                  hand: p.hand.filter((h) => h !== id),
                  playArea: inPlay ? [...p.playArea, id] : p.playArea,
                }
              : p,
          ),
        } as GameState,
      };
    };

    test("playing an upgrade with an attack action does not warn", () => {
      const deps = attackAbility("test.gauntlets-action");
      const { id, state } = withCard(withMinion(base, true, me), "upgrade", "test.gauntlets-action", false);
      const play: Command = {
        type: "playCard",
        playerId: me,
        cardInstanceId: id,
        payment: [],
        attachToInstanceId: null,
      };
      expect(guardAttackWarningOf(state, deps, play)).toBeNull();
    });

    test("an ally using its own attack ability warns", () => {
      const deps = attackAbility("test.ally-attack");
      const { id, state } = withCard(withMinion(base, true, me), "ally", "test.ally-attack", true);
      const use: Command = {
        type: "useAbility",
        playerId: me,
        cardInstanceId: id,
        abilityId: "test.ally-attack" as never,
        payment: [],
      };
      expect(guardAttackWarningOf(state, deps, use)).not.toBeNull();
    });
  });

  describe("by what the attack can target", () => {
    const ability = (id: string, enemyQuery: TargetQuery): EngineDeps => ({
      abilities: {
        ...POOL_DEPS.abilities,
        [id]: {
          id,
          trigger: { kind: "action" },
          label: ["attack"],
          effects: [
            { kind: "chooseTarget", slot: "t", query: enemyQuery, chooser: { kind: "you" } },
            { kind: "attack", target: { kind: "slot", slot: "t" }, amount: { kind: "const", value: 2 } },
          ],
        } as never,
      },
    });
    const use = (state: GameState, abilityId: string): Command => ({
      type: "useAbility",
      playerId: me,
      cardInstanceId: getPlayer(state, me)!.identity.instanceId,
      abilityId: abilityId as never,
      payment: [],
    });

    test("an attack that can only target minions is not warned about", () => {
      const state = withMinion(base, true, me);
      const deps = ability("test.minion-attack", { categories: ["minion"] });
      expect(guardAttackWarningOf(state, deps, use(state, "test.minion-attack"))).toBeNull();
    });

    test("an attack that can target any enemy is", () => {
      const state = withMinion(base, true, me);
      const deps = ability("test.enemy-attack", { categories: ["enemy"] });
      expect(guardAttackWarningOf(state, deps, use(state, "test.enemy-attack"))).not.toBeNull();
    });
  });
});
