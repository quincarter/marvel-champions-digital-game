/**
 * An upgrade or a support dropped on the card its ability goes at: its cost is paid as from Inspect, and the target it
 * was dropped on answers the question the engine then asks. Real content and real sessions.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { AbilityId } from "@mc/content";
import { cardsInPlay, type AbilityDefinition, type InstanceId, type LegalActions } from "@mc/engine";
import { LocalEngineHost } from "../../engine/local-host.js";
import { defaultGuidePrefs, withLevel } from "../../guide/guide-prefs.js";
import { resetGuidePrefsCacheForTests, setGuidePrefs } from "../../guide/guide-store.js";
import { gameDeps } from "../../content/game-deps.js";
import { appSession } from "../../session.js";
import { defaultSettings } from "../../settings.js";
import {
  CROWD_CONTROL,
  ENERGY_CHANNEL,
  HYDRA_MERCENARY,
  LAW_DIVISION,
  MARK_V_HELMET,
  POWERED_GAUNTLETS,
  ROCKET_BOOTS,
  startAbilityDragGame,
  startLawDivisionGame,
  startTwoActionsGame,
  TAC_TEAM,
} from "../../store/dev-ability-drag-game.js";
import { codeOf } from "../../store/dev-game-steps.js";
import { SessionStore, type SessionState } from "../../store/session-store.js";
import type { BoardModel } from "../../view/board-model.js";
import type { Highlights } from "../../view/highlights.js";
import { TableAnswerer } from "../../view/table-answer.js";
import { BoardController, type BoardControllerHost } from "./controller.js";

class NoopWorker {
  addEventListener(): void {}
  removeEventListener(): void {}
  postMessage(): void {}
  terminate(): void {}
}
(globalThis as unknown as { Worker: unknown }).Worker = NoopWorker;

let store: SessionStore;
let controller: BoardController;
let guiding = false;
let inBox = true;
const inspected = vi.fn();

const host = (): BoardControllerHost => ({
  model: (): BoardModel | null => ({ hand: [] }) as unknown as BoardModel,
  marks: (): Highlights | null => ({ playable: new Set() }) as unknown as Highlights,
  smallScreen: (): boolean => false,
  redraw: (): void => {},
  inspect: (id) => inspected(id),
  usesCardsInBox: () => inBox,
  confirmEndTurn: vi.fn(),
  holdOn: vi.fn(),
  guideStepActive: () => guiding,
});

const game = () => store.state.game!;
const the = (code: string): InstanceId => cardsInPlay(game()).find((id) => codeOf(game(), id) === code)!;
const rhino = (): InstanceId => game().activeVillainId;
const mainScheme = (): InstanceId => game().mainScheme.instanceId;
const aimFrom = (code: string) => {
  const start = controller.dragStart(the(code));
  return start?.kind === "aim" ? start.aim.targets : null;
};
const drop = async (code: string, target: InstanceId): Promise<void> => {
  await controller.commitAbilityDrag(the(code), aimFrom(code)!.get(target)?.use ?? [], target);
};
/** The store's state with parts of it replaced, until the spy is restored. */
const withState = (parts: Partial<SessionState>) =>
  vi.spyOn(store, "state", "get").mockReturnValue({ ...store.state, ...parts });
/** What the Board does with a choice the drop may answer. */
const settle = async (): Promise<string> => {
  const answerer = new TableAnswerer(
    () => undefined,
    (choice, local) => controller.droppedAnswer(choice, local),
  );
  const situation = { leaving: false, replay: false, villainPhaseOpen: false, local: true };
  const outcome = answerer.answer(store.state, situation, gameDeps(), store);
  await vi.waitFor(() => expect(store.state.inFlight).toBe(false));
  return outcome;
};

beforeEach(async () => {
  guiding = false;
  appSession().settings = defaultSettings();
  resetGuidePrefsCacheForTests();
  setGuidePrefs(withLevel(defaultGuidePrefs, "off"));
  store = new SessionStore(new LocalEngineHost());
  await startAbilityDragGame(store);
  (appSession() as unknown as { store: SessionStore }).store = store;
  controller = new BoardController(host());
});

afterEach(() => vi.restoreAllMocks());

test("the cards whose ability goes at an enemy or a scheme can be dragged, and no other", () => {
  const dragged = [POWERED_GAUNTLETS, MARK_V_HELMET, TAC_TEAM, ROCKET_BOOTS].map((code) =>
    controller.dragsFrom(the(code)),
  );
  expect(dragged).toEqual([true, true, true, false]);
});

describe("Powered Gauntlets", () => {
  test("only what an attack can reach takes the drop, and guard says why Rhino does not", () => {
    const targets = aimFrom(POWERED_GAUNTLETS)!;
    expect(targets.get(the(HYDRA_MERCENARY))).toMatchObject({
      allowed: true,
      power: "attack",
      title: "Use Powered Gauntlets on Hydra Mercenary",
      lines: ["3 HP → 2 HP"],
    });
    expect(targets.get(rhino())).toMatchObject({ allowed: false, lines: ["Hydra Mercenary has Guard"] });
    expect(targets.has(mainScheme())).toBe(false);
  });

  test("the drop exhausts them and the target is not asked for again", async () => {
    const mercenary = the(HYDRA_MERCENARY);
    await drop(POWERED_GAUNTLETS, mercenary);
    expect(game().instances[the(POWERED_GAUNTLETS)]!.exhausted).toBe(true);
    expect(game().pendingChoice?.prompt.kind).toBe("chooseTarget");
    expect(await settle()).toBe("sent");
    expect(game().pendingChoice).toBeNull();
    expect(game().instances[mercenary]!.damage).toBe(1);
  });

  test("exhausted, a pull only says so", async () => {
    await drop(POWERED_GAUNTLETS, the(HYDRA_MERCENARY));
    await settle();
    expect(controller.dragsFrom(the(POWERED_GAUNTLETS))).toBe(true);
    expect(controller.dragStart(the(POWERED_GAUNTLETS))).toEqual({
      kind: "exhausted",
      id: the(POWERED_GAUNTLETS),
    });
  });

  test("ready, while the hero its cost would exhaust too is not, a pull names the hero (Disguise, 47013)", () => {
    const { legal } = store.state;
    const turn = legal!.actions as Extract<LegalActions, { kind: "turn" }>;
    const entry = controller.usableAbilitiesFor(the(POWERED_GAUNTLETS))[0]!;
    const refused = { ...entry, reason: "already_exhausted", message: "your identity is already exhausted" };
    const actions = { ...turn, legal: turn.legal.filter((each) => each !== entry), illegal: [refused] };
    withState({ legal: { ...legal!, actions: actions as unknown as LegalActions } });
    const hero = game().players[0]!.identity.instanceId;
    expect(controller.dragStart(the(POWERED_GAUNTLETS))).toEqual({ kind: "exhausted", id: hero });
  });

  test("with two abilities that reach the same enemy, the drop is kept while the player says which", async () => {
    const { legal } = store.state;
    const turn = legal!.actions as Extract<LegalActions, { kind: "turn" }>;
    const entry = controller.usableAbilitiesFor(the(POWERED_GAUNTLETS))[0]!;
    const second = "test.second-action" as AbilityId;
    const abilities = gameDeps().abilities as Record<AbilityId, AbilityDefinition>;
    abilities[second] = { ...abilities[entry.action.abilityId]! };
    try {
      const twin = { ...entry, action: { ...entry.action, abilityId: second } };
      const spy = withState({ legal: { ...legal!, actions: { ...turn, legal: [...turn.legal, twin] } } });
      const mercenary = the(HYDRA_MERCENARY);
      expect(aimFrom(POWERED_GAUNTLETS)!.get(mercenary)!.use).toHaveLength(2);
      await drop(POWERED_GAUNTLETS, mercenary);
      expect(controller.handUseChoice()).not.toBeNull();
      spy.mockRestore();
      await controller.chooseHandUse(0);
      expect(await settle()).toBe("sent");
      expect(game().pendingChoice).toBeNull();
      expect(game().instances[mercenary]!.damage).toBe(1);
    } finally {
      delete abilities[second];
    }
  });

  test("used from Inspect after a drop was called off, the target is asked for", async () => {
    vi.spyOn(store, "dispatch").mockResolvedValueOnce(false as never);
    await drop(POWERED_GAUNTLETS, the(HYDRA_MERCENARY));
    const { abilityId } = controller.usableAbilitiesFor(the(POWERED_GAUNTLETS))[0]!.action;
    controller.useAbilityById(the(POWERED_GAUNTLETS), abilityId);
    await vi.waitFor(() => expect(game().pendingChoice).not.toBeNull());
    expect(controller.droppedAnswer(game().pendingChoice!, true)).toBeNull();
  });

  test("a drop where the ability cannot go does nothing", async () => {
    const dispatch = vi.spyOn(store, "dispatch");
    const { use } = aimFrom(POWERED_GAUNTLETS)!.get(the(HYDRA_MERCENARY))!;
    await controller.commitAbilityDrag(the(POWERED_GAUNTLETS), use!, rhino());
    expect(dispatch).not.toHaveBeenCalled();
  });
});

describe("Mark V Helmet", () => {
  test("a crisis icon keeps the main scheme out, and says which card's", () => {
    const targets = aimFrom(MARK_V_HELMET)!;
    expect(targets.get(the(CROWD_CONTROL))).toMatchObject({ allowed: true, power: "thwart" });
    const main = targets.get(mainScheme())!;
    expect(main.allowed).toBe(false);
    expect(main.lines.join()).toContain("Crowd Control");
  });

  test("with Aerial it takes threat from each scheme, and any of them takes the drop", async () => {
    const boots = controller.usableAbilitiesFor(the(ROCKET_BOOTS))[0]!;
    await store.dispatch(boots.example);
    const control = the(CROWD_CONTROL);
    const before = game().instances[control]!.threat!;
    expect(aimFrom(MARK_V_HELMET)!.get(control)!.title).toBe("Use Mark V Helmet on each scheme");
    await drop(MARK_V_HELMET, control);
    expect(game().pendingChoice).toBeNull();
    expect(game().instances[control]!.threat).toBe(before - 1);
  });
});

test("Tac Team spends its counter as printed, on the enemy it was dropped on", async () => {
  const mercenary = the(HYDRA_MERCENARY);
  const counters = () => Object.values(game().instances[the(TAC_TEAM)]!.counters).reduce((sum, each) => sum + each, 0);
  const before = counters();
  // Not an attack: guard does not keep it from Rhino.
  expect(aimFrom(TAC_TEAM)!.get(rhino())!.allowed).toBe(true);
  await drop(TAC_TEAM, mercenary);
  await settle();
  expect(counters()).toBe(before - 1);
  expect(game().instances[mercenary]!.damage).toBe(2);
});

test("what the drop was for is kept while the cost is paid (Superhuman Law Division)", async () => {
  await startLawDivisionGame(store);
  const scheme = mainScheme();
  const before = game().instances[scheme]!.threat!;
  expect(aimFrom(LAW_DIVISION)!.get(scheme)).toMatchObject({
    allowed: true,
    power: "thwart",
    lines: ["Next: pay its cost"],
  });
  await drop(LAW_DIVISION, scheme);
  expect(controller.selection.kind).toBe("paying");
  expect(game().instances[the(LAW_DIVISION)]!.exhausted).toBe(false);
  if (controller.selection.kind !== "paying") return;
  const genius = controller.selection.payment.query.sources.find(
    (each) => codeOf(game(), each.instanceId) === "01089",
  )!;
  controller.togglePaymentOption(genius.optionId);
  await controller.commitPayment();
  await settle();
  expect(game().pendingChoice).toBeNull();
  expect(game().instances[scheme]!.threat).toBe(Math.max(0, before - 2));
  expect(game().instances[the(LAW_DIVISION)]!.exhausted).toBe(true);
});

test("a payment called off forgets the drop: used from Inspect next, the scheme is asked for", async () => {
  await startLawDivisionGame(store);
  await drop(LAW_DIVISION, mainScheme());
  expect(controller.dragStart(the(LAW_DIVISION))).toBeNull();
  controller.cancel();
  expect(controller.selection.kind).toBe("idle");
  const [entry] = controller.usableAbilitiesFor(the(LAW_DIVISION));
  await store.dispatch(entry!.example);
  expect(game().pendingChoice?.prompt.kind).toBe("chooseTarget");
  expect(controller.droppedAnswer(game().pendingChoice!, true)).toBeNull();
});

test("a second drop while the first is on its way changes nothing about the first", async () => {
  const gauntlets = aimFrom(POWERED_GAUNTLETS)!.get(the(HYDRA_MERCENARY))!.use!;
  const team = aimFrom(TAC_TEAM)!.get(the(HYDRA_MERCENARY))!.use!;
  const engine = LocalEngineHost.prototype;
  const send = engine.dispatch;
  let letGo = (): void => {};
  const held = new Promise<void>((resolve) => (letGo = resolve));
  vi.spyOn(engine, "dispatch").mockImplementation(async function (this: LocalEngineHost, command) {
    await held;
    return send.call(this, command);
  });
  const sent = controller.commitAbilityDrag(the(TAC_TEAM), team, rhino());
  await vi.waitFor(() => expect(store.state.inFlight).toBe(true));
  expect(controller.dragStart(the(POWERED_GAUNTLETS))).toBeNull();
  // A hero's own attack is pulled as ever, the table still waiting for the last answer.
  expect(controller.dragStart(game().players[0]!.identity.instanceId)?.kind).toBe("aim");
  await controller.commitAbilityDrag(the(TAC_TEAM), team, the(HYDRA_MERCENARY));
  await controller.commitAbilityDrag(the(POWERED_GAUNTLETS), gauntlets, the(HYDRA_MERCENARY));
  letGo();
  await sent;
  await settle();
  expect(game().instances[rhino()]!.damage).toBe(2);
  expect(game().instances[the(HYDRA_MERCENARY)]!.damage).toBe(0);
  expect(game().instances[the(POWERED_GAUNTLETS)]!.exhausted).toBe(false);
});

test("the drop answers only this device's question, and only with a target still on offer", async () => {
  await drop(TAC_TEAM, rhino());
  const choice = game().pendingChoice!;
  expect(controller.droppedAnswer(choice, false)).toBeNull();
  const gone = { ...choice, options: choice.options.filter(({ label }) => !label.includes("Rhino")) };
  // Not the one enemy left: the player aimed at another.
  expect(controller.droppedAnswer(gone, true)).toEqual({ ask: true });
  expect(controller.droppedAnswer(choice, true)).not.toBeNull();
});

test("stunned, an attack only removes the status card, and guard bars nothing from it", () => {
  const hero = game().players[0]!.identity.instanceId;
  const at = game().instances[hero]!;
  const stunned = {
    ...game(),
    instances: { ...game().instances, [hero]: { ...at, statuses: { ...at.statuses, stunned: 1 } } },
  };
  withState({ game: stunned });
  const targets = aimFrom(POWERED_GAUNTLETS)!;
  for (const id of [rhino(), the(HYDRA_MERCENARY)])
    expect(targets.get(id)).toMatchObject({ allowed: true, lines: ["Only removes your Stunned status card"] });
});

test("nothing is dragged while a guide step talks the player through it", () => {
  guiding = true;
  expect(controller.dragsFrom(the(POWERED_GAUNTLETS))).toBe(false);
  expect(controller.dragStart(the(POWERED_GAUNTLETS))).toBeNull();
});

describe("a tap on a card in play with an ability to use", () => {
  beforeEach(() => {
    inBox = true;
    inspected.mockClear();
  });

  test("asks on the table, with the card and its words, and uses nothing yet", () => {
    const dispatch = vi.spyOn(store, "dispatch");
    controller.onCharacterTap(the(ROCKET_BOOTS));
    const asked = controller.handUseChoice()!;
    expect(asked.card?.name).toBe("Rocket Boots");
    expect(asked.words).toEqual([expect.stringMatching(/^Hero Action: .*Aerial/)]);
    expect(asked.options.map((option) => option.kind)).toEqual(["ability", "read"]);
    expect(inspected).not.toHaveBeenCalled();
    expect(dispatch).not.toHaveBeenCalled();
  });

  test("the first answer uses it, the last one reads the card", async () => {
    const boots = the(ROCKET_BOOTS);
    controller.onCharacterTap(boots);
    await controller.chooseHandUse(1);
    expect(inspected).toHaveBeenCalledWith(boots);
    expect(controller.selection.kind).toBe("idle");
    controller.onCharacterTap(boots);
    await controller.chooseHandUse(0);
    // Its cost is the next thing asked, as from Inspect.
    expect(controller.selection.kind).toBe("paying");
  });

  test("a second tap puts the question away", () => {
    controller.onCharacterTap(the(ROCKET_BOOTS));
    expect(controller.tapInMode(the(ROCKET_BOOTS))).toBe(true);
    expect(controller.selection.kind).toBe("idle");
  });

  test("another seat shown takes it away", () => {
    controller.onCharacterTap(the(ROCKET_BOOTS));
    controller.dropOtherSeatsQuestion();
    expect(controller.handUseChoice()).not.toBeNull();
    vi.spyOn(store, "seatChanges", "get").mockReturnValue(store.seatChanges + 1);
    controller.dropOtherSeatsQuestion();
    expect(controller.handUseChoice()).toBeNull();
  });

  test("another table layout landing takes it away, and leaves a payment alone", async () => {
    controller.onCharacterTap(the(ROCKET_BOOTS));
    controller.dropBoxQuestion();
    expect(controller.handUseChoice()).toBeNull();
    controller.onCharacterTap(the(ROCKET_BOOTS));
    await controller.chooseHandUse(0);
    controller.dropBoxQuestion();
    expect(controller.selection.kind).toBe("paying");
  });

  test("another card is pressed as if nothing was asked", () => {
    controller.onCharacterTap(the(ROCKET_BOOTS));
    expect(controller.tapInMode(rhino())).toBe(false);
    expect(controller.selection.kind).toBe("idle");
  });

  test("with two abilities to use, the words of each are numbered as its answer", async () => {
    await startTwoActionsGame(store);
    controller.onCharacterTap(the(ENERGY_CHANNEL));
    const { words, options } = controller.handUseChoice()!;
    expect(options.map((option) => option.kind)).toEqual(["ability", "ability", "read"]);
    expect(words).toEqual([
      expect.stringMatching(/^1: Action: Spend X/),
      expect.stringMatching(/^2: Hero Action .*Discard/),
    ]);
  });

  test("a card with nothing to use opens to read, as does every card where the table does not ask", () => {
    controller.onCharacterTap(rhino());
    expect(inspected).toHaveBeenCalledWith(rhino());
    inBox = false;
    controller.onCharacterTap(the(ROCKET_BOOTS));
    expect(inspected).toHaveBeenLastCalledWith(the(ROCKET_BOOTS));
    expect(controller.selection.kind).toBe("idle");
  });
});
