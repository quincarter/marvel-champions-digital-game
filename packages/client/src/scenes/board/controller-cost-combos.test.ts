/**
 * `LegalAction.combos` on the board (#1242): an answer narrows the questions after it, and a target the narrowing leaves
 * alone is aimed at rather than `example`'s. A synthetic support from the engine's test scaffolding ("Choose a card in
 * your hand →"), on a fake store; the entry's helpers and combos are written as the engine reports them, since no card
 * in the pool has a shareable cost whose lists over-offer.
 */
import { beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import {
  legalActions,
  type Command,
  type CostCombo,
  type CostHelp,
  type EngineDeps,
  type GameState,
  type InstanceId,
  type LegalAction,
  type PlayerId,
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
let abilityId: string;
let A: InstanceId;
let B: InstanceId;
let ME: PlayerId;
let YOU: PlayerId;
let dispatch: ReturnType<typeof vi.fn>;

function setup(): void {
  const ability = T.abilities.stubAbility("pick-card.action", {
    trigger: { kind: "action" },
    cost: { chooseCard: { slot: "picked", from: { zone: "hand", player: "you" } } },
    effects: [],
  });
  const card = T.fixtures.stubSupport({ id: "pick-card", cost: 0, abilities: [ability.ref] });
  held.deps = T.abilities.depsOf(ability);
  const start: GameState = T.wave3.gameAtFirstTurn({ players: 2, cards: [card], deps: held.deps, deck: ["pick-card"] });
  const put = T.wave3.playerCardIntoPlay(start, "pick-card");
  game = put.state;
  source = put.id;
  abilityId = ability.ref.id;
  ME = T.wave3.P1;
  YOU = T.wave3.P2;
  const hand = game.players.find((p) => p.playerId === ME)!.hand;
  [A, B] = [hand[0]!, hand[1]!];
}

/** The store serves the engine's own entry for the ability, with `costHelp` and `combos` written in. */
function install(costHelp: readonly CostHelp[], combos: readonly CostCombo[]): void {
  const listed = legalActions(game, ME, held.deps);
  if (listed.kind !== "turn") throw new Error(listed.kind);
  const legal = {
    ...listed,
    legal: listed.legal.map((entry): LegalAction =>
      entry.action.kind === "useAbility" && entry.action.instanceId === source
        ? { ...entry, targets: [A, B], costHelp, combos }
        : entry,
    ),
  };
  dispatch = vi.fn(async () => {});
  (appSession() as unknown as { store: unknown }).store = {
    state: { game, legal: { actions: legal }, perspectiveId: ME, peekSeat: null, version: 0 },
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

beforeEach(() => {
  setup();
  appSession().settings = defaultSettings();
  resetGuidePrefsCacheForTests();
  setGuidePrefs(withLevel(defaultGuidePrefs, "off"));
});

/** The command waiting on the helper's yes (another player pays a part, so they are asked before it is sent). */
const waiting = (c: BoardController): Extract<Command, { type: "useAbility" }> => {
  const selection = c.selection as { readonly kind: string; readonly command?: Command };
  expect(selection.kind).toBe("confirmingAllianceHelp");
  return selection.command as Extract<Command, { type: "useAbility" }>;
};

describe("`LegalAction.combos` on the board (#1242)", () => {
  test("a helper's answer that leaves one target aims at it, not at the example's", async () => {
    install(
      [{ part: "damageSelf", payers: [ME, YOU] }],
      [
        { target: A, payers: { damageSelf: ME } },
        { target: B, payers: { damageSelf: YOU } },
      ],
    );
    const c = controllerOf();
    c.useAbilityById(source, abilityId as never);
    expect(c.costHelpView()?.options.map((o) => o.playerId)).toEqual([ME, YOU]);
    await c.chooseCostHelper(YOU);
    // `example` picks A, the first hand card; the answer left only B.
    expect(waiting(c).costChoices?.picked).toEqual([B]);
    expect(waiting(c).costSelection?.paidBy).toEqual({ damageSelf: YOU });
  });

  test("two helped parts: the second question offers only the payers that pay with the first answer", async () => {
    install(
      [
        { part: "damageSelf", payers: [ME, YOU] },
        { part: "discardFromDeck", payers: [ME, YOU] },
      ],
      [
        { target: A, payers: { damageSelf: ME, discardFromDeck: YOU } },
        { target: B, payers: { damageSelf: YOU, discardFromDeck: ME } },
      ],
    );
    const c = controllerOf();
    c.useAbilityById(source, abilityId as never);
    await c.chooseCostHelper(ME);
    expect(c.costHelpView()?.part).toBe("discardFromDeck");
    expect(c.costHelpView()?.options.map((o) => o.playerId)).toEqual([YOU]);
    // The payer ruled out is refused; the one left carries the use on, aimed at A.
    await c.chooseCostHelper(ME);
    expect(c.costHelpView()?.part).toBe("discardFromDeck");
    await c.chooseCostHelper(YOU);
    expect(waiting(c).costChoices?.picked).toEqual([A]);
    expect(waiting(c).costSelection?.paidBy).toEqual({ discardFromDeck: YOU });
  });
});
