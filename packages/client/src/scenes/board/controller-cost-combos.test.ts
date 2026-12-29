/**
 * `LegalAction.combos` on the board (#1242): an answer (a helper, a target) narrows the questions after it, and the
 * command is built for the picks, not from `example`'s target or branch. Synthetic supports from the engine's test
 * scaffolding ("Choose a card in your hand, and …"), on a fake store; the entry's combos (and helpers) are written as
 * the engine reports them, since no card in the pool has a cost whose lists over-offer.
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
let A: InstanceId;
let B: InstanceId;
let ME: PlayerId;
let YOU: PlayerId;
let dispatch: ReturnType<typeof vi.fn>;

const picked = { chooseCard: { slot: "picked", from: { zone: "hand", player: "you" } } } as const;
/** The other sources, by name: their card and ability ids. */
let other: Record<"branched" | "xed" | "helped", { readonly id: InstanceId; readonly abilityId: string }>;

function setup(): void {
  const mk = (id: string, cost: object) => {
    const ability = T.abilities.stubAbility(`${id}.action`, { trigger: { kind: "action" }, cost, effects: [] });
    return { ability, card: T.fixtures.stubSupport({ id, cost: 0, abilities: [ability.ref] }) };
  };
  /** "Choose a card in your hand, and either exhaust this card or take 1 damage →." */
  const branched = mk("branched-card", { ...picked, either: [{ exhaustSelf: true }, { damageSelf: 1 }] });
  /** "Choose a card in your hand and choose X →." */
  const xed = mk("xed-card", { ...picked, chooseX: { min: 1, max: 3, bind: "x" } });
  /**
   * "Choose a card in your hand and discard the top card of your deck, and either exhaust this card and take 1 damage,
   * or take 1 damage →", helpable.
   */
  const helped = mk("helped-card", {
    ...picked,
    discardFromDeck: 1,
    either: [{ exhaustSelf: true, damageSelf: 1 }, { damageSelf: 1 }],
  });
  /** "While paying costs on attached card, any player may help pay those costs." */
  const helpRule = T.abilities.stubAbility("help.constant", {
    trigger: { kind: "constant", rules: [{ kind: "costsPayableByAnyPlayer", card: { hostOfSelf: true } }] },
    effects: [],
  });
  const help = T.fixtures.stubUpgrade({ id: "help-card", cost: 0, abilities: [helpRule.ref] });
  const all = [branched, xed, helped];
  held.deps = T.abilities.depsOf(...all.map((m) => m.ability), helpRule);
  const start: GameState = T.wave3.gameAtFirstTurn({
    players: 2,
    cards: [...all.map((m) => m.card), help],
    deps: held.deps,
    deck: [...all.map((m) => m.card.id), "help-card"],
  });
  let state = start;
  const put = (card: string): InstanceId => {
    const r = T.wave3.playerCardIntoPlay(state, card);
    state = r.state;
    return r.id as InstanceId;
  };
  other = {
    branched: { id: put("branched-card"), abilityId: branched.ability.ref.id },
    xed: { id: put("xed-card"), abilityId: xed.ability.ref.id },
    helped: { id: put("helped-card"), abilityId: helped.ability.ref.id },
  };
  // The help upgrade on the helped card (surgery: no play, no attach check).
  const helpId = put("help-card");
  const host = other.helped.id;
  game = {
    ...state,
    instances: {
      ...state.instances,
      [helpId]: { ...state.instances[helpId]!, attachedTo: host },
      [host]: { ...state.instances[host]!, attachments: [helpId] },
    },
  };
  ME = T.wave3.P1;
  YOU = T.wave3.P2;
  const hand = game.players.find((p) => p.playerId === ME)!.hand;
  [A, B] = [hand[0]!, hand[1]!];
}

/** The store serves the engine's own entry for the ability on `card`, with `costHelp`, `combos` and `over` written in. */
function install(
  costHelp: readonly CostHelp[] | undefined,
  combos: readonly CostCombo[] | undefined,
  card: InstanceId,
  over: Partial<LegalAction> = {},
): void {
  const listed = legalActions(game, ME, held.deps);
  if (listed.kind !== "turn") throw new Error(listed.kind);
  const legal = {
    ...listed,
    legal: listed.legal.map((entry): LegalAction =>
      entry.action.kind === "useAbility" && entry.action.instanceId === card
        ? { ...entry, targets: [A, B], ...(costHelp ? { costHelp } : {}), ...(combos ? { combos } : {}), ...over }
        : entry,
    ),
  };
  dispatch = vi.fn(async () => {});
  (appSession() as unknown as { store: unknown }).store = {
    state: { game, legal: { actions: legal }, perspectiveId: ME, peekSeat: null, version: 0 },
    dispatch,
    advise: (message: string) => {
      throw new Error(`advised: ${message}`);
    },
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
        { target: A, branch: 1, payers: { damageSelf: ME } },
        { target: B, branch: 1, payers: { damageSelf: YOU } },
      ],
      other.helped.id,
    );
    const c = controllerOf();
    c.useAbilityById(other.helped.id, other.helped.abilityId as never);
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
        { target: A, branch: 1, payers: { damageSelf: ME, discardFromDeck: YOU } },
        { target: B, branch: 1, payers: { damageSelf: YOU, discardFromDeck: ME } },
      ],
      other.helped.id,
    );
    const c = controllerOf();
    c.useAbilityById(other.helped.id, other.helped.abilityId as never);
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

  test("several targets: the one picked offers only its own branch, and the command pays that branch", async () => {
    // The engine's example picks A on branch 0; A pays only on branch 1, B only on branch 0.
    install(
      undefined,
      [
        { target: A, branch: 1 },
        { target: B, branch: 0 },
      ],
      other.branched.id,
      { costBranches: [0, 1] },
    );
    const c = controllerOf();
    c.useAbilityById(other.branched.id, other.branched.abilityId as never);
    expect(c.selection.kind).toBe("targeting");
    c.tapInMode(A);
    await vi.waitFor(() => expect(dispatch).toHaveBeenCalledTimes(1));
    const command = dispatch.mock.calls[0]![0] as Extract<Command, { type: "useAbility" }>;
    expect(command.costChoices?.picked).toEqual([A]);
    expect(command.costSelection?.branch).toBe(1);
  });

  test("several targets with their own X: the one picked asks its own X values, and the command pays the X chosen", async () => {
    install(
      undefined,
      [
        { target: A, x: [1] },
        { target: B, x: [2, 3] },
      ],
      other.xed.id,
      { costX: [1, 2, 3] },
    );
    const c = controllerOf();
    c.useAbilityById(other.xed.id, other.xed.abilityId as never);
    c.tapInMode(B);
    await vi.waitFor(() => expect(c.selection.kind).toBe("choosingCostSelection"));
    const prompt = c.costChoiceView();
    expect(prompt?.kind === "counters" && prompt.values).toEqual([2, 3]);
    await c.chooseCostCounters(3);
    await vi.waitFor(() => expect(dispatch).toHaveBeenCalledTimes(1));
    const command = dispatch.mock.calls[0]![0] as Extract<Command, { type: "useAbility" }>;
    expect(command.costChoices?.picked).toEqual([B]);
    expect(command.costSelection?.x).toBe(3);
  });

  test("a helper's answer leaving one target and a free branch: the command pays that branch, not the example's", async () => {
    install(
      [{ part: "damageSelf", payers: [ME, YOU] }],
      [
        { target: A, branch: 0, payers: { damageSelf: ME } },
        { target: B, branch: 1, payers: { damageSelf: YOU } },
      ],
      other.helped.id,
      { costBranches: [0, 1] },
    );
    const c = controllerOf();
    c.useAbilityById(other.helped.id, other.helped.abilityId as never);
    await c.chooseCostHelper(YOU);
    await vi.waitFor(() => expect(c.selection.kind).toBe("confirmingAllianceHelp"));
    expect(waiting(c).costChoices?.picked).toEqual([B]);
    expect(waiting(c).costSelection).toMatchObject({ branch: 1, paidBy: { damageSelf: YOU } });
  });

  test("a targetless play: the helper's answer leaves a branch other than the example's, and the command pays it", async () => {
    // The hand's one playable card, made a free support (a hand card with a printed cost would ask for payment).
    const first = legalActions(game, ME, held.deps);
    if (first.kind !== "turn") throw new Error(first.kind);
    const only = first.legal.find((e) => e.action.kind === "playCard");
    if (!only || only.action.kind !== "playCard") throw new Error("no play");
    const id = only.action.instanceId;
    game = {
      ...game,
      instances: { ...game.instances, [id]: { ...game.instances[id]!, cardId: "branched-card" as never } },
    };
    const listed = legalActions(game, ME, held.deps);
    if (listed.kind !== "turn") throw new Error(listed.kind);
    const play = listed.legal.find((e) => e.action.kind === "playCard" && !e.needsPayment);
    if (!play || play.action.kind !== "playCard" || play.example.type !== "playCard") throw new Error("no free play");
    const card = play.action.instanceId;
    const entry: LegalAction = {
      ...play,
      targets: [],
      needsPayment: false,
      costHelp: [{ part: "damageSelf", payers: [ME, YOU] }],
      costBranches: [0, 1],
      combos: [
        { target: null, branch: 0, payers: { damageSelf: ME } },
        { target: null, branch: 1, payers: { damageSelf: YOU } },
      ],
      example: { ...play.example, costSelection: { branch: 0 } },
    };
    dispatch = vi.fn(async () => {});
    (appSession() as unknown as { store: unknown }).store = {
      state: {
        game,
        legal: { actions: { ...listed, legal: [entry] } },
        perspectiveId: ME,
        peekSeat: null,
        version: 0,
      },
      dispatch,
      advise: (message: string) => {
        throw new Error(`advised: ${message}`);
      },
    };
    const c = new BoardController({
      model: (): BoardModel | null => ({ hand: [] }) as unknown as BoardModel,
      marks: (): Highlights | null => ({ playable: new Set([card]) }) as unknown as Highlights,
      smallScreen: (): boolean => false,
      redraw: (): void => {},
      inspect: vi.fn(),
      confirmEndTurn: vi.fn(),
      holdOn: vi.fn(),
    } as never);
    await c.playCard(card);
    await c.chooseCostHelper(YOU);
    await vi.waitFor(() => expect(c.selection.kind).toBe("confirmingAllianceHelp"));
    const command = (c.selection as { readonly command?: Command }).command as Extract<Command, { type: "playCard" }>;
    expect(command.costSelection).toMatchObject({ branch: 1, paidBy: { damageSelf: YOU } });
  });
  test("unverified, a free branch 0 paying and an open branch 1 past the cap: choosing branch 0 sends it", async () => {
    // `costUnverified` with a paid example (Codex review of PR #1285): the free branch is sent, not refused.
    install(undefined, undefined, other.branched.id, {
      targets: [A],
      costBranches: [0, 1],
      needsPayment: false,
      costUnverified: true,
    });
    const c = controllerOf();
    c.useAbilityById(other.branched.id, other.branched.abilityId as never);
    await vi.waitFor(() => expect(c.selection.kind).toBe("choosingCostSelection"));
    await c.chooseCostBranch(0);
    await vi.waitFor(() => expect(dispatch).toHaveBeenCalledTimes(1));
    const command = dispatch.mock.calls[0]![0] as Extract<Command, { type: "useAbility" }>;
    expect(command.costChoices?.picked).toEqual([A]);
    expect(command.costSelection?.branch).toBe(0);
  });

  test("unverified, target B open past the cap: the free branch 0 is built for the target picked, not refused", async () => {
    install(undefined, undefined, other.branched.id, {
      costBranches: [0],
      needsPayment: false,
      costUnverified: true,
    });
    const c = controllerOf();
    c.useAbilityById(other.branched.id, other.branched.abilityId as never);
    expect(c.selection.kind).toBe("targeting");
    c.tapInMode(B);
    await vi.waitFor(() => expect(dispatch).toHaveBeenCalledTimes(1));
    const command = dispatch.mock.calls[0]![0] as Extract<Command, { type: "useAbility" }>;
    expect(command.costChoices?.picked).toEqual([B]);
    expect(command.costSelection?.branch).toBe(0);
  });
});
