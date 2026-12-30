import { cardId } from "@mc/content";
import type { GameState, InstanceId } from "@mc/engine";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { CARDS_BY_ID, POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { appSession } from "../session.js";
import { villainSideSplit } from "../scenes/board/table-extras.js";
import { nextTurn } from "../store/dev-game-steps.js";
import { SessionStore } from "../store/session-store.js";
import { boardModel } from "./board-model.js";
import { boardLayout } from "../table-layouts/board-layout.js";
import { t } from "../i18n/translate.js";
import { counterGoalsOf } from "./counter-goal.js";
import { COUNTDOWN_COUNTERS } from "./loose-kind-table.js";
import { looseMarks, type MarkKind } from "./loose-marks.js";
import { stripItems } from "./loose-strip-items.js";

async function start(scenarioId: string): Promise<GameState> {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({
    scenarioId,
    difficulty: "standard",
    players: [{ starterDeckId: "core-spider-man-justice" }],
    seed: 3,
  });
  await nextTurn(store);
  return store.state.game!;
}

/** `scenarioId` with its main scheme at `stageIndex` and a set-aside `code` in the first seat's area. */
async function atStage(scenarioId: string, stageIndex: number, code: string) {
  const state = await start(scenarioId);
  const id = state.encounterSetAside.find((each) => state.instances[each]!.cardId === code)!;
  return {
    ...state,
    mainScheme: { ...state.mainScheme, stageIndex },
    encounterSetAside: state.encounterSetAside.filter((each) => each !== id),
    players: state.players.map((player, at) => (at === 0 ? { ...player, playArea: [...player.playArea, id] } : player)),
    instances: {
      ...state.instances,
      [id]: { ...state.instances[id]!, faceup: true, controllerId: state.players[0]!.playerId },
    },
  } as GameState;
}

/** An encounter card stood in as `code`, in the first seat's area or attached to `host`, holding `counters`. */
function standIn(state: GameState, code: string, counters: Record<string, number> = {}, host?: InstanceId) {
  const used = new Set(state.players[0]!.playArea);
  const id = Object.values(state.encounterDecks)[0]!.deck.find((each) => !used.has(each))!;
  const next = {
    ...state,
    cardPool: { ...state.cardPool, [code]: CARDS_BY_ID.get(code)! },
    encounterDecks: Object.fromEntries(
      Object.entries(state.encounterDecks).map(([key, pile]) => [
        key,
        { ...pile, deck: pile.deck.filter((each) => each !== id) },
      ]),
    ),
    players: state.players.map((player, at) =>
      at === 0 && !host ? { ...player, playArea: [...player.playArea, id] } : player,
    ),
    instances: {
      ...state.instances,
      ...(host
        ? { [host]: { ...state.instances[host]!, attachments: [...state.instances[host]!.attachments, id] } }
        : {}),
      [id]: {
        ...state.instances[id]!,
        cardId: cardId(code),
        faceup: true,
        counters,
        attachedTo: host ?? null,
        controllerId: state.players[0]!.playerId,
      },
    },
  } as GameState;
  return { state: next, id };
}

const marksOf = (state: GameState, id: InstanceId, kind: MarkKind) =>
  (looseMarks(state, POOL_DEPS).byCard.get(id) ?? []).filter((mark) => mark.kind === kind);

const codesMarked = (state: GameState, kind: MarkKind): string[] =>
  [...looseMarks(state, POOL_DEPS).byCard]
    .filter(([, marks]) => marks.some((mark) => mark.kind === kind))
    .map(([id]) => state.instances[id]!.cardId as string);

describe("marks from real cards", () => {
  let rhino: GameState;
  beforeAll(async () => {
    rhino = await start("rhino");
  });

  test("Morlocks, counted toward the loss, are allies to protect", async () => {
    expect(codesMarked(await atStage("morlock-siege", 1, "40079"), "protect")).toEqual(["40079"]);
  });

  test("Rescued Captives, counted toward the loss, are allies to protect", async () => {
    expect(codesMarked(await atStage("batroc", 2, "50091"), "protect")).toEqual(["50091"]);
  });

  test("a plain ally is not one to protect", () => {
    const plain = standIn(rhino, "01011");
    expect(CARDS_BY_ID.get("01011")!.type).toBe("ally");
    expect(marksOf(plain.state, plain.id, "protect")).toEqual([]);
  });

  test("the Daily Bugle's supports are ones to protect", async () => {
    const codes = codesMarked(await start("stop-the-presses"), "protect");
    expect(codes.length).toBeGreaterThan(0);
    for (const code of codes) expect(CARDS_BY_ID.get(code)!.type).toBe("support");
  });

  test("a Daily Bugle support's last counter loses the game, so it is said in red", async () => {
    const presses = await start("stop-the-presses");
    const id = [...looseMarks(presses, POOL_DEPS).byCard].find(([, marks]) =>
      marks.some((m) => m.kind === "protect"),
    )![0];
    const support = presses.instances[id]!;
    const [name] = Object.keys(support.counters);
    const toneAt = (count: number) => {
      const counters = { ...support.counters, [name!]: count };
      const state = { ...presses, instances: { ...presses.instances, [id]: { ...support, counters } } } as GameState;
      return marksOf(state, id, "countdown")[0]!.tone;
    };
    expect(toneAt(1)).toBe("danger");
    expect(toneAt(2)).toBe("info");
  });

  test("a facedown campaign card says nothing", () => {
    const team = standIn(rhino, "40190b", { assembly: 1 });
    const down = {
      ...team.state,
      instances: { ...team.state.instances, [team.id]: { ...team.state.instances[team.id]!, faceup: false } },
    } as GameState;
    expect(marksOf(down, team.id, "campaign")).toEqual([]);
  });

  test("Team Assembled says its assembly counter as uses left", () => {
    const team = standIn(rhino, "40190b", { assembly: 1 });
    expect(marksOf(team.state, team.id, "campaign")[0]!.words).toContain("1");
    // Its one use, unspent, is no warning.
    expect(marksOf(team.state, team.id, "campaign")[0]!.tone).toBe("info");
    const spent = standIn(rhino, "40190b", { assembly: 0 });
    expect(marksOf(spent.state, spent.id, "campaign")[0]!.words).toContain("0");
    // The badge of the small card on the hero's side.
    expect(marksOf(spent.state, spent.id, "campaign")[0]!.left).toBe(0);
  });

  test.each([
    ["55007a", "charm"],
    ["65072a", "corruption"],
  ])("%s fills with %s, said on its host from the first counter and in red when close", (code, counter) => {
    const hero = rhino.players[0]!.identity.instanceId;
    const early = standIn(rhino, code, { [counter]: 2 }, hero);
    expect(marksOf(early.state, hero, "countdown")[0]!.tone).toBe("info");
    const close = standIn(rhino, code, { [counter]: 4 }, hero);
    expect(marksOf(close.state, hero, "countdown")[0]!.tone).toBe("danger");
  });

  test("a new Gaze, with no counter of any kind, counts toward its five, and the Trance it turns into counts nothing", () => {
    const hero = rhino.players[0]!.identity.instanceId;
    const gaze = standIn(rhino, "55007a", {}, hero);
    expect(marksOf(gaze.state, gaze.id, "countdown")).toEqual([
      { kind: "countdown", words: t("board.mark.filled", { count: 0, goal: 5 }), tone: "info" },
    ]);
    const { instances } = gaze.state;
    const turned = { ...instances, [gaze.id]: { ...instances[gaze.id]!, flipped: true } };
    const trance = { ...gaze.state, instances: turned } as GameState;
    expect(marksOf(trance, gaze.id, "countdown")).toEqual([]);
    expect(marksOf(trance, hero, "countdown")).toEqual([]);
  });

  test("no other card of the pool counts before it holds a counter", () => {
    const { state, id } = standIn(rhino, "55007a");
    const counting = [...CARDS_BY_ID.values()].filter((card) => {
      const instances = { ...state.instances, [id]: { ...state.instances[id]!, cardId: card.id } };
      const one = { ...state, instances, cardPool: { ...state.cardPool, [card.id]: card } } as GameState;
      return Object.keys(counterGoalsOf(one, id, POOL_DEPS)).some((name) => name in COUNTDOWN_COUNTERS);
    });
    // The five enchantments and Creeping Corruption, each printed "if there are 5 or more counters here".
    expect(counting.map((card) => card.id as string).sort()).toEqual([
      "55007a",
      "55008a",
      "55009a",
      "55010a",
      "55011a",
      "65072a",
    ]);
  });

  test.each([
    ["60080", "drain"],
    ["04064", "ammo"],
  ])("%s running out is good news, said on its host and not in red", (code, counter) => {
    const villain = rhino.villains[0]!.instanceId;
    const last = standIn(rhino, code, { [counter]: 1 }, villain);
    expect(marksOf(last.state, villain, "countdown")).toHaveLength(1);
    expect(marksOf(last.state, villain, "countdown")[0]!.tone).toBe("info");
  });

  test("Baron Zemo's sealed evidence is counted", async () => {
    expect(looseMarks(await start("baron-zemo"), POOL_DEPS).evidence).toBeGreaterThan(0);
    expect(looseMarks(rhino, POOL_DEPS).evidence).toBeNull();
  });
});

describe("the villain's side and captives", () => {
  let lies: GameState;
  beforeAll(async () => {
    lies = await start("god-of-lies");
  });
  const model = () => boardModel(lies, lies.players[0]!.playerId, POOL_DEPS);

  test("loose cards keep the scenario's area in the strip, not under the enemies", () => {
    const zones = boardLayout({ x: 0, y: 0, width: 1440, height: 900 }, { playerCount: 1 }).zones;
    expect(villainSideSplit(zones, model(), { tabbed: false, looseCards: false }).stripAreas).toHaveLength(1);
    expect(villainSideSplit(zones, model(), { tabbed: false, looseCards: true }).stripAreas).toEqual([]);
    const { items, headings } = stripItems(model(), { evidence: null, referenceCards: [] });
    expect(headings.size).toBe(1);
    expect(items.map((item) => item.kind)).toContain("scheme");
  });
});

describe("the position cards of Shadowland", () => {
  beforeAll(() => {
    vi.stubGlobal("window", {});
    vi.stubGlobal(
      "Worker",
      class {
        postMessage(): void {}
        addEventListener(): void {}
        terminate(): void {}
      },
    );
  });
  afterAll(() => vi.unstubAllGlobals());

  test("say where the villain is and where you are", async () => {
    const { startDevShadowlandGame } = await import("../store/dev-shadowland-game.js");
    await startDevShadowlandGame({ corruption: 4, traps: 5, flip: false });
    const game = appSession().store.state.game!;
    expect(codesMarked(game, "villainSpot")).toHaveLength(1);
    expect(codesMarked(game, "yourSpot")).toHaveLength(1);
  });
});
