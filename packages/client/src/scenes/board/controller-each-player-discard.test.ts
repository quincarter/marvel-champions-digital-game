/**
 * "Each hero discards 2 cards from hand →" (#1218) on the board: the in-play pick first, then the command goes without
 * the each-player slot and the engine asks each paying seat itself (a PendingChoice for that seat). A synthetic support
 * from the engine's test scaffolding, on a fake store that serves that game and its deps.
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
import { tPlural } from "../../i18n/translate.js";
import { promptTitleOf } from "../../view/choice-source.js";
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
let ownSource: InstanceId;
let ownAbilityId: string;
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
  const own = mk("own-card", { discardFromHand: { min: 1 }, eachPlayer: { discardFromHand: 1 } });
  const ally = T.fixtures.stubAlly({ id: "an-ally", cost: 0, atk: 1, thw: 1, hp: 2 });
  held.deps = T.abilities.depsOf(each.ability, plain.ability, own.ability);
  const start: GameState = T.wave3.gameAtFirstTurn({
    players: 2,
    cards: [each.card, plain.card, own.card, ally],
    deps: held.deps,
    deck: ["each-card", "plain-card", "own-card", "an-ally", "an-ally", "an-ally", "an-ally", "an-ally", "an-ally"],
  });
  let state = start;
  const put = (card: string) => {
    const r = T.wave3.playerCardIntoPlay(state, card);
    state = r.state;
    return r.id as InstanceId;
  };
  source = put("each-card");
  plainSource = put("plain-card");
  ownSource = put("own-card");
  ownAbilityId = own.ability.ref.id;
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
    smallScreen: (): boolean => false,
    redraw: (): void => {},
    inspect: vi.fn(),
    confirmEndTurn: vi.fn(),
    holdOn: vi.fn(),
  } as never);

beforeEach(() => {
  setup();
  install();
  appSession().settings = defaultSettings();
  resetGuidePrefsCacheForTests();
  setGuidePrefs(withLevel(defaultGuidePrefs, "off"));
});

describe("each-player hand discard on the board", () => {
  test("the board sends the play without the each-player slot; the engine then asks each seat itself", async () => {
    const c = controllerOf();
    c.useAbilityById(source, abilityId as never);
    expect(c.selection.kind).toBe("choosingInPlayCost");
    expect(c.tapInMode(allies[1]!)).toBe(true);
    await c.confirmInPlayCost();
    // No device-local picker answers for the other seats: the command goes out at once.
    expect(c.selection.kind).toBe("idle");
    expect(dispatch).toHaveBeenCalledTimes(1);
    const sent = dispatch.mock.calls[0]![0] as Extract<Command, { type: "useAbility" }>;
    expect(sent.costChoices?.paid).toEqual([allies[1]]);
    expect(sent.costChoices?.[EACH_PLAYER_DISCARD_SLOT]).toBeUndefined();
    const result = applyCommand(game, sent, held.deps);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const ask = result.state.pendingChoice!;
    expect(ask.playerId).toBe(T.wave3.P1);
    expect(ask.minSelections).toBe(2);
    expect(ask.prompt).toMatchObject({
      kind: "chooseCostCards",
      slot: EACH_PLAYER_DISCARD_SLOT,
      mode: "discardFromHand",
    });
    // The sheet words it for the seat asked, from the engine's own choice.
    expect(promptTitleOf(ask.prompt, held.deps, ask, result.state)).toMatch(/discards 2 cards from hand/);
  });

  test("the initiator's own hand-row pick leaves the each-player slot to the engine and is not offered again", () => {
    const c = controllerOf();
    c.useAbilityById(ownSource, ownAbilityId as never);
    expect(c.selection.kind).toBe("choosingDiscard");
    const view0 = c.discardChoiceView()!;
    const mine = view0.candidates[0]!;
    c.toggleDiscardPick(mine);
    const command = c.discardChoiceView()!.command as Extract<Command, { type: "useAbility" }>;
    expect(command.costChoices?.discard).toEqual([mine]);
    expect(command.costChoices?.[EACH_PLAYER_DISCARD_SLOT]).toBeUndefined();
    const result = applyCommand(game, command, held.deps);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const ask = result.state.pendingChoice!;
    expect(ask.prompt).toMatchObject({ kind: "chooseCostCards", slot: EACH_PLAYER_DISCARD_SLOT });
    expect(ask.options.map((o) => o.optionId)).not.toContain(mine);
  });

  test("the title is singular for one card, and Spanish for a Spanish player", () => {
    expect(tPlural("eachPlayerDiscard.title", 1, { hero: "Namor" }, "en")).toBe("Namor discards 1 card from hand");
    expect(tPlural("eachPlayerDiscard.title", 2, { hero: "Namor" }, "en")).toBe("Namor discards 2 cards from hand");
    expect(tPlural("eachPlayerDiscard.title", 1, { hero: "Namor" }, "es")).toBe("Namor descarta 1 carta de la mano");
    expect(tPlural("eachPlayerDiscard.title", 2, { hero: "Namor" }, "es")).toBe("Namor descarta 2 cartas de la mano");
  });

  test("a cost without eachPlayer is untouched", async () => {
    const c = controllerOf();
    c.useAbilityById(plainSource, plainAbilityId as never);
    await Promise.resolve();
    expect(dispatch).toHaveBeenCalledTimes(1);
  });
});
