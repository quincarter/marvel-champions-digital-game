/**
 * The "<hero> is stunned" warning before a labelled play a status card cancels (issue #1589), against a real Core Set
 * game (Rhino, solo Spider-Man) with status cards set on the identity. That the engine cancels such a play whole is the
 * engine's own tests' business (`labelCancels`).
 */
import { beforeAll, describe, expect, test } from "vitest";
import { abilityId as abilityIdOf, type AbilityId } from "@mc/content";
import {
  abilityRefsOf,
  applyCommand,
  instanceId,
  type AbilityLabel,
  cardOf,
  getPlayer,
  type Command,
  type EngineDeps,
  type GameState,
  type InstanceId,
  type PlayerId,
} from "@mc/engine";
import { POOL_CARDS, POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";
import { statusCancelWarningOf } from "./status-cancel-warning.js";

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

function identityOf(state: GameState): InstanceId {
  return getPlayer(state, me)!.identity.instanceId;
}

/** `state` with `count` of `status` on the player's identity (or on `id`). */
function withStatus(state: GameState, status: "stunned" | "confused", count = 1, id = identityOf(state)): GameState {
  const instance = state.instances[id]!;
  return {
    ...state,
    instances: { ...state.instances, [id]: { ...instance, statuses: { ...instance.statuses, [status]: count } } },
  };
}

const labelled = (state: GameState, id: InstanceId, label: AbilityLabel): boolean =>
  abilityRefsOf(cardOf(state, id)!).some((ref) => POOL_DEPS.abilities[ref.id]?.label?.includes(label));

/** A `playCard` for the first event of the player's hand or deck carrying `label`, moved into the hand. */
function playOf(state: GameState, label: AbilityLabel): { state: GameState; command: Command } {
  const player = getPlayer(state, me)!;
  const card = [...player.hand, ...player.deck].find(
    (id) => cardOf(state, id)?.type === "event" && labelled(state, id, label),
  );
  if (!card) throw new Error(`no ${label} event in the deck`);
  const moved: GameState = {
    ...state,
    players: state.players.map((p) =>
      p.playerId === me
        ? { ...p, hand: [...p.hand.filter((id) => id !== card), card], deck: p.deck.filter((id) => id !== card) }
        : p,
    ),
  };
  return {
    state: moved,
    command: { type: "playCard", playerId: me, cardInstanceId: card, payment: [], attachToInstanceId: null },
  };
}

describe("statusCancelWarningOf", () => {
  test("warns a stunned hero before an ATTACK event, naming the hero and the card", () => {
    const { state, command } = playOf(withStatus(base, "stunned"), "attack");
    const warning = statusCancelWarningOf(state, POOL_DEPS, command);
    expect(warning?.status).toBe("stunned");
    expect(warning?.title).toBe(`${warning?.characterName} is stunned`);
    expect(warning?.sentence).toContain(`${warning?.cardName} would still be played and paid for`);
  });

  test("a stunned and confused hero is told both cards go before an attack/thwart ability", () => {
    const { state, command } = playOf(withStatus(withStatus(base, "stunned"), "confused"), "attack");
    // Every attack-labelled ability relabelled (attack/thwart) for this test.
    const deps = {
      ...POOL_DEPS,
      abilities: Object.fromEntries(
        Object.entries(POOL_DEPS.abilities).map(([id, definition]) =>
          definition.label?.includes("attack")
            ? [id, { ...definition, label: ["attack", "thwart"] }]
            : [id, definition],
        ),
      ),
    } as EngineDeps;
    const warning = statusCancelWarningOf(state, deps, command);
    expect(warning?.status).toBe("stunned");
    expect(warning?.sentence).toMatch(/The confused card would be removed too\.$/);
    expect(statusCancelWarningOf(state, POOL_DEPS, command)?.sentence).not.toContain("confused card");
  });

  test("is quiet for an ATTACK event without a stunned card", () => {
    const { state, command } = playOf(base, "attack");
    expect(statusCancelWarningOf(state, POOL_DEPS, command)).toBeNull();
  });

  test("a confused hero is warned before a THWART event, not before an ATTACK event", () => {
    const thwart = playOf(withStatus(base, "confused"), "thwart");
    expect(statusCancelWarningOf(thwart.state, POOL_DEPS, thwart.command)?.status).toBe("confused");
    const attack = playOf(withStatus(base, "confused"), "attack");
    expect(statusCancelWarningOf(attack.state, POOL_DEPS, attack.command)).toBeNull();
  });

  test("a stunned hero is not warned before an unlabelled event", () => {
    const player = getPlayer(base, me)!;
    const card = [...player.hand, ...player.deck].find(
      (id) =>
        cardOf(base, id)?.type === "event" &&
        abilityRefsOf(cardOf(base, id)!).every((ref) => !POOL_DEPS.abilities[ref.id]?.label?.length),
    );
    if (!card) throw new Error("no unlabelled event in the deck");
    const command: Command = {
      type: "playCard",
      playerId: me,
      cardInstanceId: card,
      payment: [],
      attachToInstanceId: null,
    };
    expect(statusCancelWarningOf(withStatus(base, "stunned"), POOL_DEPS, command)).toBeNull();
  });

  test("is quiet for commands that are not plays or ability uses", () => {
    const command: Command = { type: "endTurn", playerId: me };
    expect(statusCancelWarningOf(withStatus(base, "stunned"), POOL_DEPS, command)).toBeNull();
  });
});

/**
 * A pool ally given an attack-labelled Action of its own. No playable ally prints one yet; community packs can (owner
 * decision 2026-12-05, PR #1210), and `labelCancels` reads the ally's own status for it.
 */
const ALLY_ATTACK = "status-warning-test.ally-attack";
const DEPS: EngineDeps = {
  ...POOL_DEPS,
  abilities: {
    ...POOL_DEPS.abilities,
    [ALLY_ATTACK]: POOL_DEPS.abilities["01054.uppercut-action"]!,
  },
};

function withAttackAlly(state: GameState): { state: GameState; allyId: InstanceId; abilityId: AbilityId } {
  const printed = POOL_CARDS.find((card) => card.type === "ally");
  if (!printed) throw new Error("no ally in the pool");
  const ally = { ...printed, abilities: [{ id: ALLY_ATTACK }] } as unknown as typeof printed;
  const abilityId = abilityIdOf(ALLY_ATTACK);
  const allyId = instanceId("status-warning-test-ally");
  const next: GameState = {
    ...state,
    cardPool: { ...state.cardPool, [ally.id]: ally },
    players: state.players.map((p) => (p.playerId === me ? { ...p, playArea: [...p.playArea, allyId] } : p)),
    instances: {
      ...state.instances,
      [allyId]: {
        ...state.instances[identityOf(state)]!,
        instanceId: allyId,
        cardId: ally.id,
        ownerId: me,
        controllerId: me,
        home: { kind: "playerDeck", playerId: me },
        flipped: false,
        statuses: { stunned: 0, confused: 0, tough: 0 },
        counters: {},
        attachments: [],
        attachedTo: null,
      },
    },
  } as GameState;
  return { state: next, allyId, abilityId };
}

describe("an ally's own labelled ability reads the ally (`labelCancels`)", () => {
  test("a stunned ally is warned before its own attack ability", () => {
    const { state, allyId, abilityId } = withAttackAlly(base);
    const command: Command = {
      type: "useAbility",
      playerId: me,
      cardInstanceId: allyId,
      abilityId,
      payment: [],
    };
    const warning = statusCancelWarningOf(withStatus(state, "stunned", 1, allyId), DEPS, command);
    expect(warning?.status).toBe("stunned");
    expect(warning?.characterName).toBe(cardOf(state, allyId)!.name);
    expect(warning?.sentence).toContain("ability would still be paid for");
  });

  test("a stunned hero is not warned before a ready ally's own attack ability", () => {
    const { state, allyId, abilityId } = withAttackAlly(base);
    const command: Command = {
      type: "useAbility",
      playerId: me,
      cardInstanceId: allyId,
      abilityId,
      payment: [],
    };
    expect(statusCancelWarningOf(withStatus(state, "stunned"), DEPS, command)).toBeNull();
  });
});

describe("the warning agrees with the engine", () => {
  test("the warned play resolves nothing and spends the stunned card; unwarned, it asks for a target", () => {
    // Hero form, so a Hero Action event can be played.
    const flipped = applyCommand(base, { type: "changeForm", playerId: me }, POOL_DEPS);
    expect(flipped.ok).toBe(true);
    const hero = (flipped as { state: GameState }).state;
    /** `playOf`'s command, paid with the fewest other hand cards the engine accepts. */
    const paidPlay = (state: GameState) => {
      const { state: moved, command } = playOf(state, "attack");
      const others = getPlayer(moved, me)!.hand.filter(
        (id) => id !== (command as { cardInstanceId: InstanceId }).cardInstanceId,
      );
      for (let count = 0; count <= others.length; count++) {
        const paid = { ...command, payment: others.slice(0, count).map((id) => ({ fromHand: id })) } as Command;
        const result = applyCommand(moved, paid, POOL_DEPS);
        if (result.ok) return { moved, paid, result };
      }
      throw new Error("the starting hand cannot pay for the attack event");
    };

    const stunned = paidPlay(withStatus(hero, "stunned"));
    expect(statusCancelWarningOf(stunned.moved, POOL_DEPS, stunned.paid)).not.toBeNull();
    expect(stunned.result.state.instances[identityOf(hero)]!.statuses.stunned).toBe(0);
    expect(stunned.result.state.pendingChoice).toBeNull();

    const clear = paidPlay(hero);
    expect(statusCancelWarningOf(clear.moved, POOL_DEPS, clear.paid)).toBeNull();
    expect(clear.result.state.pendingChoice).not.toBeNull();
  });
});

describe("a trigger window's pick (#1591)", () => {
  /**
   * `state` with an open `chooseTriggers` window offering the first attack-labelled event of the hand or deck (moved
   * to the hand, as Counter-Punch would be when the hero has defended), plus a pass-only unlabelled option.
   */
  function windowOf(state: GameState, prompt: "chooseTriggers" | "orderTriggers" = "chooseTriggers") {
    const { state: moved, command } = playOf(state, "attack");
    const card = (command as { cardInstanceId: InstanceId }).cardInstanceId;
    const ability = abilityRefsOf(cardOf(moved, card)!).find((ref) =>
      POOL_DEPS.abilities[ref.id]?.label?.includes("attack"),
    )!.id;
    const choiceId = "c-window";
    const windowed = {
      ...moved,
      pendingChoice: {
        choiceId,
        playerId: me,
        prompt: { kind: prompt, event: { kind: "defend" }, timing: "response" },
        minSelections: 0,
        maxSelections: 1,
        options: [{ optionId: "w0", label: "card", ref: { kind: "ability", instanceId: card, abilityId: ability } }],
        frameId: null,
        ordered: false,
        soleDecider: false,
        authority: "player",
      },
    } as unknown as GameState;
    const pick = (ids: readonly string[]): Command =>
      ({ type: "resolveChoice", playerId: me, choiceId, selectedOptionIds: ids }) as unknown as Command;
    return { state: windowed, pick };
  }

  test("warns a stunned hero who picks an attack response event, as a play of the event", () => {
    const { state, pick } = windowOf(withStatus(base, "stunned"));
    const warning = statusCancelWarningOf(state, POOL_DEPS, pick(["w0"]));
    expect(warning?.status).toBe("stunned");
    expect(warning?.sentence).toContain(`${warning?.cardName} would still be played and paid for`);
  });

  test("is quiet when passing, when not stunned, for a stale choice and for an order of triggers", () => {
    const stunned = windowOf(withStatus(base, "stunned"));
    expect(statusCancelWarningOf(stunned.state, POOL_DEPS, stunned.pick([]))).toBeNull();
    const clear = windowOf(base);
    expect(statusCancelWarningOf(clear.state, POOL_DEPS, clear.pick(["w0"]))).toBeNull();
    const stale = { ...(stunned.pick(["w0"]) as object), choiceId: "c-other" } as unknown as Command;
    expect(statusCancelWarningOf(stunned.state, POOL_DEPS, stale)).toBeNull();
    const ordered = windowOf(withStatus(base, "stunned"), "orderTriggers");
    expect(statusCancelWarningOf(ordered.state, POOL_DEPS, ordered.pick(["w0"]))).toBeNull();
  });

  test("a confused hero is not warned before an attack response", () => {
    const { state, pick } = windowOf(withStatus(base, "confused"));
    expect(statusCancelWarningOf(state, POOL_DEPS, pick(["w0"]))).toBeNull();
  });
});
