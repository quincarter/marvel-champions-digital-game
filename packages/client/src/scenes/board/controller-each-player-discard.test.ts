/**
 * "Each hero discards 2 cards from hand →" (#1218) on the board: the in-play pick first, then each paying player's own
 * discard on the choice sheet, one seat at a time; the command sent carries both slots. A synthetic support from the
 * engine's test scaffolding, on a fake store that serves that game and its deps.
 */
import { beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import {
  EACH_PLAYER_DISCARD_SLOT,
  applyCommand,
  legalActions,
  type AbilityCost,
  type Command,
  type EngineDeps,
  type GameState,
  type InstanceId,
} from "@mc/engine";

const held = vi.hoisted(() => ({ deps: null as unknown as EngineDeps }));
vi.mock("../../content/game-deps.js", () => ({ gameDeps: () => held.deps }));

import { appSession } from "../../session.js";
import { defaultSettings } from "../../settings.js";
import { defaultGuidePrefs, withLevel } from "../../guide/guide-prefs.js";
import { resetGuidePrefsCacheForTests, setGuidePrefs } from "../../guide/guide-store.js";
import type { Highlights } from "../../view/highlights.js";
import type { BoardModel } from "../../view/board-model.js";
import { BoardController } from "./controller.js";

class NoopWorker {
  addEventListener(): void {}
  removeEventListener(): void {}
  postMessage(): void {}
  terminate(): void {}
}
(globalThis as unknown as { Worker: unknown }).Worker = NoopWorker;

const TESTING = import.meta.glob("../../../../engine/src/testing/{wave3,abilities,fixtures}.ts");
/* eslint-disable @typescript-eslint/no-explicit-any */
let T: { wave3: any; abilities: any; fixtures: any };
beforeAll(async () => {
  const load = async (name: string): Promise<any> =>
    Object.entries(TESTING).find(([path]) => path.endsWith(`/${name}.ts`))![1]();
  T = { wave3: await load("wave3"), abilities: await load("abilities"), fixtures: await load("fixtures") };
});

let game: GameState;
let source: InstanceId;
let plainSource: InstanceId;
let allies: readonly InstanceId[];
let abilityId: string;
let plainAbilityId: string;
let dispatch: ReturnType<typeof vi.fn>;

const EACH_COST: AbilityCost = {
  discardCards: { slot: "paid", query: { categories: ["ally"] }, min: 1, max: 1 },
  eachPlayer: { discardFromHand: 2 },
};

function setup(): void {
  const mk = (id: string, cost: AbilityCost) => {
    const ability = T.abilities.stubAbility(`${id}.action`, {
      trigger: { kind: "action" },
      cost,
      effects: [{ kind: "discardFromPlay", target: { kind: "self" } }],
    });
    return { ability, card: T.fixtures.stubSupport({ id, cost: 0, abilities: [ability.ref] }) };
  };
  const each = mk("each-card", EACH_COST);
  const plain = mk("plain-card", { exhaustSelf: true });
  const ally = T.fixtures.stubAlly({ id: "an-ally", cost: 0, atk: 1, thw: 1, hp: 2 });
  held.deps = T.abilities.depsOf(each.ability, plain.ability);
  const start: GameState = T.wave3.gameAtFirstTurn({
    players: 2,
    cards: [each.card, plain.card, ally],
    deps: held.deps,
    deck: ["each-card", "plain-card", "an-ally", "an-ally"],
  });
  let state = start;
  const put = (card: string) => {
    const r = T.wave3.playerCardIntoPlay(state, card);
    state = r.state;
    return r.id as InstanceId;
  };
  source = put("each-card");
  plainSource = put("plain-card");
  allies = [put("an-ally"), put("an-ally")];
  game = state;
  abilityId = each.ability.ref.id;
  plainAbilityId = plain.ability.ref.id;
}

function install(): void {
  const legal = legalActions(game, T.wave3.P1, held.deps);
  dispatch = vi.fn(async () => {});
  (appSession() as unknown as { store: unknown }).store = {
    state: { game, legal: { actions: legal }, perspectiveId: T.wave3.P1, peekSeat: null, version: 0 },
    dispatch,
  };
}

const controllerOf = (): BoardController =>
  new BoardController({
    model: (): BoardModel | null => ({ hand: [] }) as unknown as BoardModel,
    marks: (): Highlights | null => ({ playable: new Set() }) as unknown as Highlights,
    tabbed: (): boolean => false,
    redraw: (): void => {},
    inspect: vi.fn(),
    confirmEndTurn: vi.fn(),
    holdOn: vi.fn(),
  } as never);

const handOf = (player: string): readonly InstanceId[] => game.players.find((p) => p.playerId === player)!.hand;

beforeEach(() => {
  setup();
  install();
  appSession().settings = defaultSettings();
  resetGuidePrefsCacheForTests();
  setGuidePrefs(withLevel(defaultGuidePrefs, "off"));
});

describe("each-player hand discard on the board", () => {
  test("the in-play pick, then each seat's discards: both slots go out in one accepted command", async () => {
    const c = controllerOf();
    c.useAbilityById(source, abilityId as never);
    expect(c.selection.kind).toBe("choosingInPlayCost");
    expect(c.tapInMode(allies[1]!)).toBe(true);
    await c.confirmInPlayCost();
    expect(c.selection.kind).toBe("choosingEachPlayerDiscard");
    const first = c.eachPlayerDiscardDecision()!;
    expect(first.playerId).toBe(T.wave3.P1);
    expect(first.minSelections).toBe(2);
    const mine = handOf(T.wave3.P1).slice(-2);
    expect(await c.answerEachPlayerDiscard([mine[0]!])).toBe(false);
    expect(c.selection.kind).toBe("choosingEachPlayerDiscard");
    expect(await c.answerEachPlayerDiscard(mine)).toBe(true);
    expect(c.eachPlayerDiscardDecision()!.playerId).toBe(T.wave3.P2);
    const theirs = handOf(T.wave3.P2).slice(-2);
    expect(dispatch).not.toHaveBeenCalled();
    expect(await c.answerEachPlayerDiscard(theirs)).toBe(true);
    // Each seat picked its own cards and the card's text imposes the cost: no consent step.
    expect(c.selection.kind).toBe("idle");
    expect(dispatch).toHaveBeenCalledTimes(1);
    const sent = dispatch.mock.calls[0]![0] as Extract<Command, { type: "useAbility" }>;
    expect(sent.costChoices?.paid).toEqual([allies[1]]);
    expect(sent.costChoices?.[EACH_PLAYER_DISCARD_SLOT]).toEqual([...mine, ...theirs]);
    expect(applyCommand(game, sent, held.deps).ok).toBe(true);
  });

  test("cancel after the first seat drops the play with nothing sent", async () => {
    const c = controllerOf();
    c.useAbilityById(source, abilityId as never);
    await c.confirmInPlayCost();
    c.tapInMode(allies[0]!);
    await c.confirmInPlayCost();
    await c.answerEachPlayerDiscard(handOf(T.wave3.P1).slice(-2));
    c.cancel();
    expect(c.selection.kind).toBe("idle");
    expect(dispatch).not.toHaveBeenCalled();
  });

  test("a board tap during the question starts no play and changes nothing", async () => {
    const c = controllerOf();
    c.useAbilityById(source, abilityId as never);
    c.tapInMode(allies[0]!);
    await c.confirmInPlayCost();
    expect(c.selection.kind).toBe("choosingEachPlayerDiscard");
    expect(c.tapInMode(handOf(T.wave3.P1)[0]!)).toBe(true);
    expect(c.selection.kind).toBe("choosingEachPlayerDiscard");
    expect(dispatch).not.toHaveBeenCalled();
  });

  test("a cost without eachPlayer never asks it", async () => {
    const c = controllerOf();
    c.useAbilityById(plainSource, plainAbilityId as never);
    await Promise.resolve();
    expect(c.selection.kind).not.toBe("choosingEachPlayerDiscard");
    expect(dispatch).toHaveBeenCalledTimes(1);
  });
});
