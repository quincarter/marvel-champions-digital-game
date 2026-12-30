/**
 * A card dragged out of the hand (issue #1800) goes on where a tapped one does: its questions, its price, then the
 * engine. Real content and a real session, like the tests of the drags on the table (`controller-drag.test.ts`).
 */
import { beforeEach, expect, test, vi } from "vitest";
import { legalActions, type InstanceId } from "@mc/engine";
import { gameDeps } from "../../content/game-deps.js";
import { LocalEngineHost } from "../../engine/local-host.js";
import { defaultGuidePrefs, withLevel } from "../../guide/guide-prefs.js";
import { resetGuidePrefsCacheForTests, setGuidePrefs } from "../../guide/guide-store.js";
import { appSession } from "../../session.js";
import { defaultSettings } from "../../settings.js";
import { codeOf, ids, nextTurn } from "../../store/dev-game-steps.js";
import {
  CRISIS_INTERDICTION,
  GET_READY,
  HAND_DRAG_CONFIG,
  HAWKEYE,
  INSPIRED,
  MARIA_HILL,
  MOCKINGBIRD,
  startHandDragGame,
} from "../../store/dev-hand-drag-game.js";
import { ENERGY_CARD, SLINGSHOT_CARD, startSlingshotDevGame } from "../../store/dev-slingshot-game.js";
import { SessionStore } from "../../store/session-store.js";
import type { BoardModel } from "../../view/board-model.js";
import { legalEntriesOf } from "../../view/highlights.js";
import type { Highlights } from "../../view/highlights.js";
import { BoardController } from "./controller.js";

const WEBBED_UP = "01009";

class NoopWorker {
  addEventListener(): void {}
  removeEventListener(): void {}
  postMessage(): void {}
  terminate(): void {}
}
(globalThis as unknown as { Worker: unknown }).Worker = NoopWorker;

let store: SessionStore;

beforeEach(() => {
  appSession().settings = defaultSettings();
  resetGuidePrefsCacheForTests();
  setGuidePrefs(withLevel(defaultGuidePrefs, "off"));
});

async function open(start: (store: SessionStore) => Promise<void> = startHandDragGame) {
  store = new SessionStore(new LocalEngineHost());
  await start(store);
  expect(store.state.error).toBeNull();
  (appSession() as unknown as { store: SessionStore }).store = store;
  const plays = () => {
    const actions = store.state.legal?.actions;
    if (!actions) throw new Error("no actions");
    const legal = legalEntriesOf(actions);
    const illegal = actions.kind === "turn" ? actions.illegal : [];
    return {
      playable: new Set(legal.flatMap(({ action }) => (action.kind === "playCard" ? [action.instanceId] : []))),
      unplayable: new Map(
        illegal.flatMap(({ action, reason, message }) =>
          action.kind === "playCard" ? [[action.instanceId, { code: reason, message }] as const] : [],
        ),
      ),
    };
  };
  const controller = new BoardController({
    model: () =>
      ({ hand: store.state.game!.players[0]!.hand.map((instanceId) => ({ instanceId })) }) as unknown as BoardModel,
    marks: () => plays() as unknown as Highlights,
    smallScreen: () => false,
    redraw: () => {},
    inspect: vi.fn(),
    confirmEndTurn: vi.fn(),
    holdOn: vi.fn(),
  });
  return { controller, dispatch: vi.spyOn(store, "dispatch") };
}

const inHand = (code: string): InstanceId => {
  const game = store.state.game!;
  return game.players[0]!.hand.find((id) => codeOf(game, id) === code)!;
};
const inPlay = (code: string): InstanceId => {
  const game = store.state.game!;
  return game.players[0]!.playArea.find((id) => codeOf(game, id) === code)!;
};

test("an upgrade is dropped on the ally it goes on, and its price is all that is left to ask", async () => {
  const { controller, dispatch } = await open();
  const pull = controller.handPull(inHand(INSPIRED))!;
  expect([...pull.targets].filter(([, words]) => words.allowed).map(([id]) => id)).toEqual(
    expect.arrayContaining([inPlay(MARIA_HILL), inPlay(HAWKEYE)]),
  );
  await controller.commitPull(inHand(INSPIRED), inPlay(HAWKEYE));
  const { selection } = controller;
  expect(selection.kind === "paying" && selection.payment.target).toBe(inPlay(HAWKEYE));
  expect(dispatch).not.toHaveBeenCalled();
});

/** Maria Hill has an Inspired already, a second is in hand, and only Hawkeye can take it. */
async function startSecondInspired(store: SessionStore): Promise<void> {
  const stacked = [MARIA_HILL, "01089", HAWKEYE, "01014", INSPIRED, GET_READY, INSPIRED, "01088", "01090", MOCKINGBIRD];
  await store.start({ ...HAND_DRAG_CONFIG, stack: { ...HAND_DRAG_CONFIG.stack, players: { 0: ids(...stacked) } } });
  for (const [code, paid] of [
    [MARIA_HILL, "01089"],
    [HAWKEYE, "01014"],
    [INSPIRED, GET_READY],
  ]) {
    const turn = await nextTurn(store);
    const game = store.state.game!;
    const { hand, playArea } = game.players[0]!;
    const example = turn!.legal
      .map((entry) => entry.example)
      .find((each) => each.type === "playCard" && codeOf(game, each.cardInstanceId) === code);
    if (example?.type !== "playCard") throw new Error(`${code} cannot be played`);
    const onto = code === INSPIRED ? playArea.find((id) => codeOf(game, id) === MARIA_HILL)! : null;
    const payment = [{ fromHand: hand.find((id) => codeOf(game, id) === paid)! }];
    await store.dispatch({ ...example, payment, attachToInstanceId: onto });
  }
  const end = (await nextTurn(store))!.legal.find(({ action }) => action.kind === "endTurn")!;
  await store.dispatch(end.example);
  await nextTurn(store);
}

test("with one ally left to go on, the ones it can't go on still say so", async () => {
  const { controller } = await open(startSecondInspired);
  const { targets } = controller.handPull(inHand(INSPIRED))!;
  expect(targets.get(inPlay(HAWKEYE))).toMatchObject({ allowed: true });
  expect(targets.get(inPlay(MARIA_HILL))).toMatchObject({ allowed: false, title: "Can't play on Maria Hill" });
  await controller.commitPull(inHand(INSPIRED), inPlay(HAWKEYE));
  const { selection } = controller;
  expect(selection.kind === "paying" && selection.payment.target).toBe(inPlay(HAWKEYE));
  // Let go over open table, there is one place for it: it asks only its price, as after a tap.
  controller.cancel();
  await controller.commitPull(inHand(INSPIRED), null);
  expect(controller.selection.kind).toBe("paying");
});

test("dropped anywhere else, it asks which ally as a tap does", async () => {
  const { controller, dispatch } = await open();
  await controller.commitPull(inHand(INSPIRED), null);
  expect(controller.selection.kind).toBe("targeting");
  controller.cancel();
  // And on a card it cannot go on.
  await controller.commitPull(inHand(INSPIRED), store.state.game!.activeVillainId);
  expect(controller.selection.kind).toBe("targeting");
  expect(dispatch).not.toHaveBeenCalled();
});

test("a free card needs no second yes, where a tap asks for one", async () => {
  const { controller, dispatch } = await open();
  const card = inHand(GET_READY);
  controller.tapHandCard(card);
  expect(controller.selection.kind).toBe("confirmingPlay");
  controller.cancel();
  await controller.commitPull(card, null);
  expect(dispatch).toHaveBeenCalledTimes(1);
  expect(store.state.game!.players[0]!.hand).not.toContain(card);
});

test("a card with a price opens its payment, and nothing else can be pulled out meanwhile", async () => {
  const { controller, dispatch } = await open();
  await controller.commitPull(inHand(MOCKINGBIRD), null);
  expect(controller.selection.kind).toBe("paying");
  expect(controller.handPull(inHand(GET_READY))).toBeNull();
  expect(dispatch).not.toHaveBeenCalled();
});

test("a card that cannot be played says the engine's reason, and dropping it does nothing", async () => {
  const { controller, dispatch } = await open();
  const card = inHand(CRISIS_INTERDICTION);
  const { words } = controller.handPull(card)!;
  expect(words.allowed).toBe(false);
  expect(words.lines.join()).toMatch(/hero form/);
  await controller.commitPull(card, null);
  expect(controller.selection.kind).toBe("idle");
  expect(dispatch).not.toHaveBeenCalled();
});

test("a guided step holds back the cards it does not teach", async () => {
  const { controller } = await open();
  controller.setGuideGate({ actions: new Set(), cards: new Set([inHand(GET_READY)]) });
  expect(controller.pullHeldBack(inHand(GET_READY))).toBe(false);
  expect(controller.pullHeldBack(inHand(MOCKINGBIRD))).toBe(true);
});

test("a card on the table, or a hand that is only being looked at, is not pulled", async () => {
  const { controller } = await open();
  expect(controller.pullsFromHand(inHand(GET_READY))).toBe(true);
  expect(controller.pullsFromHand(inPlay(HAWKEYE))).toBe(false);
  controller.setReadOnly(true);
  expect(controller.pullsFromHand(inHand(GET_READY))).toBe(false);
});

test("Slingshot, playable or used from the hand, asks which", async () => {
  const { controller, dispatch } = await open(startSlingshotDevGame);
  expect(inHand(ENERGY_CARD)).toBeDefined();
  await controller.commitPull(inHand(SLINGSHOT_CARD), null);
  expect(controller.selection.kind).toBe("choosingHandUse");
  expect(dispatch).not.toHaveBeenCalled();
});

test("a card with only its Action to use from the hand says so, and the drop starts that", async () => {
  const { controller } = await open(startSlingshotDevGame);
  const { state } = store;
  const actions = state.legal!.actions;
  if (actions.kind !== "turn") throw new Error("not a turn");
  const legal = actions.legal.filter(({ action }) => action.kind !== "playCard");
  vi.spyOn(store, "state", "get").mockReturnValue({
    ...state,
    legal: { ...state.legal!, actions: { ...actions, legal } },
  });
  expect(controller.handPull(inHand(SLINGSHOT_CARD))?.words).toMatchObject({ allowed: true, title: "Use Slingshot" });
  await controller.commitPull(inHand(SLINGSHOT_CARD), null);
  expect(controller.selection.kind).toBe("paying");
});

test("a drop that uses a card's Action is over once the game has answered", async () => {
  const { controller, dispatch } = await open(startSlingshotDevGame);
  const { state } = store;
  const actions = state.legal!.actions;
  if (actions.kind !== "turn") throw new Error("not a turn");
  const legal = actions.legal
    .filter(({ action }) => action.kind !== "playCard")
    .map((entry) => ({ ...entry, needsPayment: false, combos: undefined, costUnverified: undefined }));
  vi.spyOn(store, "state", "get").mockReturnValue({
    ...state,
    legal: { ...state.legal!, actions: { ...actions, legal } },
  } as unknown as typeof state);
  let answer = (_done: boolean): void => {};
  dispatch.mockReturnValue(new Promise<boolean>((resolve) => (answer = resolve)));
  let over = false;
  const drop = controller.commitPull(inHand(SLINGSHOT_CARD), null).then(() => (over = true));
  await new Promise((resolve) => setTimeout(resolve));
  expect(dispatch).toHaveBeenCalledTimes(1);
  expect(over).toBe(false);
  answer(true);
  await drop;
});

test("an Action the player may take on another's turn is played then too, and every other card says why not", async () => {
  const { controller } = await open();
  const { state } = store;
  const actions = state.legal!.actions;
  if (actions.kind !== "turn") throw new Error("not a turn");
  const card = inHand(GET_READY);
  const during = (legal: typeof actions.legal) =>
    vi.spyOn(store, "state", "get").mockReturnValue({
      ...state,
      legal: { ...state.legal!, actions: { kind: "notYourTurn", activePlayerId: "p2", legal, illegal: [] } },
    } as unknown as typeof state);
  during(actions.legal.filter(({ action }) => action.kind === "playCard" && action.instanceId === card));
  expect(controller.handPull(card)?.words.allowed).toBe(true);
  // The rest of the hand waits for the player's own turn, and says so.
  expect(controller.handPull(inHand(MOCKINGBIRD))?.words).toMatchObject({ allowed: false, lines: ["Not your turn"] });
  during([]);
  expect(controller.handPull(card)).toBeNull();
});

/** Spider-Man's second turn, in hero form, with a minion engaged and Webbed Up ("Attach to an enemy") to pay for. */
async function startWebbedUp(store: SessionStore): Promise<void> {
  const MINION = "01101";
  await store.start({
    ...HAND_DRAG_CONFIG,
    players: [{ starterDeckId: "core-spider-man-justice" }],
    stack: { players: { 0: ids(WEBBED_UP) }, encounter: ids("01104", MINION) },
  });
  for (const kind of ["endTurn", "changeForm"]) {
    const turn = await nextTurn(store);
    await store.dispatch(turn!.legal.find(({ action }) => action.kind === kind)!.example);
  }
  await nextTurn(store);
}

test("an upgrade for an enemy is dropped on the villain as on a minion", async () => {
  const { controller } = await open(startWebbedUp);
  const game = store.state.game!;
  const minion = game.players[0]!.playArea.find(
    (id) => game.cardPool[codeOf(game, id) as never]!["type"] === "minion",
  )!;
  for (const enemy of [game.activeVillainId, minion]) {
    expect(controller.handPull(inHand(WEBBED_UP))!.targets.get(enemy)).toMatchObject({ allowed: true });
    await controller.commitPull(inHand(WEBBED_UP), enemy);
    const { selection } = controller;
    expect(selection.kind === "paying" && selection.payment.target).toBe(enemy);
    controller.cancel();
  }
});

test("an upgrade for any player goes to the one whose hero it is dropped on", async () => {
  const COMBAT_TRAINING = "01057";
  const { controller } = await open((store) =>
    store
      .start({
        ...HAND_DRAG_CONFIG,
        players: [{ starterDeckId: "core-she-hulk-aggression" }, { starterDeckId: "core-captain-marvel-leadership" }],
        stack: { players: { 0: ids(COMBAT_TRAINING) } },
      })
      .then(async () => void (await nextTurn(store))),
  );
  const { players } = store.state.game!;
  const card = inHand(COMBAT_TRAINING);
  const [mine, theirs] = players.map(({ identity }) => identity.instanceId) as [InstanceId, InstanceId];
  expect([...controller.handPull(card)!.targets.keys()]).toEqual([mine, theirs]);
  await controller.commitPull(card, theirs);
  const { selection } = controller;
  expect(selection.kind === "paying" && selection.payment.controllerId).toBe(players[1]!.playerId);
  // Dropped on open table, it asks whose it is.
  controller.cancel();
  await controller.commitPull(card, null);
  expect(controller.selection.kind).toBe("choosingController");
  controller.cancel();

  // She has one already ("Max 1 per player"): the drop on her says so and plays nothing.
  const { state } = store;
  const copy = "her-copy" as InstanceId;
  const theirPlayer = players[1]!;
  const game = {
    ...state.game!,
    instances: {
      ...state.game!.instances,
      [copy]: {
        ...state.game!.instances[card]!,
        instanceId: copy,
        ownerId: theirPlayer.playerId,
        controllerId: theirPlayer.playerId,
      },
    },
    players: [players[0]!, { ...theirPlayer, playArea: [...theirPlayer.playArea, copy] }],
  } as NonNullable<typeof state.game>;
  vi.spyOn(store, "state", "get").mockReturnValue({
    ...state,
    game,
    legal: { ...state.legal!, actions: legalActions(game, players[0]!.playerId, gameDeps()) },
  });
  const { targets } = controller.handPull(card)!;
  expect(targets.get(mine)).toMatchObject({ allowed: true });
  expect(targets.get(theirs)).toMatchObject({ allowed: false, title: "Can't play on Captain Marvel" });
  expect(targets.get(theirs)!.lines[0]).toMatch(/max/);
  await controller.commitPull(card, mine);
  const now = controller.selection;
  expect(now.kind === "paying" && [now.payment.target, now.payment.controllerId]).toEqual([null, players[0]!.playerId]);
});
