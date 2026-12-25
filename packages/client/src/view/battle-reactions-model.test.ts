import { describe, expect, test, vi } from "vitest";
import type { VillainCard } from "@mc/content";
import {
  applyCommand,
  maxHitPoints,
  mainSchemeValue,
  stepOneThreatOf,
  type Command,
  type GameEvent,
  type GameState,
  type InstanceId,
} from "@mc/engine";
import { setArtLanguage } from "../art/art-source.js";
import { CAMPAIGNS } from "@mc/cards";
import { BATTLE_CAMPAIGNS, battleStoryOf } from "../campaign/battle/index.js";
import { POOL_CARDS, POOL_DEPS, POOL_SCENARIOS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { en } from "../i18n/en.js";
import { inLanguage } from "../i18n/translate.js";
import { SessionStore } from "../store/session-store.js";
import { SHARED_LINES, VILLAIN_LINES, type ReactionKind, type ReactionLine } from "./battle-reaction-lines.js";
import {
  momentsOf,
  reactionLine,
  reactionReadingMs,
  Reactions,
  REACTION_GRACE_MS,
  REACTIONS_A_GAME,
  stillHolds,
  type BanterMemory,
  type BanterRecord,
  turnSlotOf,
  type ReactionMoment,
} from "./battle-reactions-model.js";

const store = new SessionStore(new LocalEngineHost());
await store.start({
  scenarioId: "rhino",
  difficulty: "standard",
  players: [{ starterDeckId: "core-she-hulk-aggression" }, { starterDeckId: "core-black-panther-protection" }],
  seed: 5,
});
for (let i = 0; i < 40 && store.state.legal?.actions.kind === "choice"; i++) {
  const { choice } = store.state.legal.actions;
  await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((o) => o.optionId));
}
const GAME = store.state.game! as GameState;
const VILLAIN = GAME.activeVillainId;
const [HERO, FRIEND] = GAME.players.map((seat) => seat.identity.instanceId) as [InstanceId, InstanceId];
const MAIN = GAME.mainScheme.instanceId;

const patch = (game: GameState, id: InstanceId, change: object): GameState => ({
  ...game,
  instances: { ...game.instances, [id]: { ...game.instances[id]!, ...change } },
});
const max = (game: GameState, id: InstanceId) => maxHitPoints(game, id, POOL_DEPS)!;
/** `id` with this share of its hit points left. */
const left = (game: GameState, id: InstanceId, share: number): GameState =>
  patch(game, id, { damage: max(game, id) - Math.ceil(max(game, id) * share) });
const kinds = (before: GameState, after: GameState, events: GameEvent[] = []) =>
  momentsOf(before, after, events, POOL_DEPS).map((moment) => moment.kind);

const command = (
  reactions: Reactions,
  version: number,
  before: GameState | null,
  after: GameState,
  events = [] as GameEvent[],
) => reactions.observe({ game: "g", version, seed: "5", before, after, events, deps: POOL_DEPS });
const clear = { taken: false, later: false };
const show = (reactions: Reactions) => {
  reactions.tick(16, clear);
  return reactions.lineFor("g");
};
/** A game at `round`, so two commands are turns apart. */
const round = (game: GameState, n: number): GameState => ({ ...game, round: n });

test("a line already up is worded again when the language changes", () => {
  const reactions = new Reactions();
  command(reactions, 1, GAME, left(GAME, VILLAIN, 0.4));
  const english = show(reactions)!;
  vi.stubGlobal("__CARD_LANGS__", "en,es");
  setArtLanguage("es");
  const spanish = reactions.lineFor("g")!;
  setArtLanguage("en");
  vi.unstubAllGlobals();
  expect(spanish.id).toBe(english.id);
  expect(spanish.text).not.toBe(english.text);
});

/** `game` with two more seats, each a copy of the second under another hero's identity card. */
function fourSeats(game: GameState): GameState {
  const [first, second] = game.players as [GameState["players"][number], GameState["players"][number]];
  const extra = ["01001a", "01010a"].map((id, index) => ({
    ...second,
    playerId: `p${index + 3}` as typeof second.playerId,
    identity: { ...second.identity, cardId: id as typeof second.identity.cardId },
  }));
  return { ...game, players: [first, second, ...extra] };
}

describe("hit points", () => {
  for (const [who, id] of [
    ["villain", VILLAIN],
    ["hero", HERO],
  ] as const) {
    test(`a ${who} falling under half, then under a quarter`, () => {
      expect(kinds(GAME, left(GAME, id, 0.4))).toEqual([`${who}Half`]);
      expect(kinds(left(GAME, id, 0.4), left(GAME, id, 0.1))).toEqual([`${who}Quarter`]);
      expect(kinds(GAME, left(GAME, id, 0.6))).toEqual([]);
    });
    test(`one hit through both on a ${who} says only the lower`, () => {
      expect(kinds(GAME, left(GAME, id, 0.1))).toEqual([`${who}Quarter`]);
    });
    test(`a defeated ${who} says nothing`, () => {
      expect(kinds(GAME, patch(GAME, id, { damage: max(GAME, id) }))).toEqual([]);
    });
  }

  test("healing and falling again is not told twice", () => {
    const reactions = new Reactions();
    command(reactions, 1, GAME, left(GAME, VILLAIN, 0.4));
    expect(show(reactions)?.id).toContain("villainHalf");
    command(reactions, 2, round(left(GAME, VILLAIN, 0.4), 3), round(GAME, 3));
    command(reactions, 3, round(GAME, 5), round(left(GAME, VILLAIN, 0.4), 5));
    reactions.dismiss();
    expect(show(reactions)).toBeNull();
  });

  test("a new villain stage counts afresh, from full", () => {
    const reactions = new Reactions();
    command(reactions, 1, GAME, left(GAME, VILLAIN, 0.4));
    show(reactions);
    reactions.dismiss();
    const second: GameState = {
      ...round(left(GAME, VILLAIN, 0.4), 4),
      villains: GAME.villains.map((villain) => ({ ...villain, stageIndex: villain.stageIndex + 1 })),
    };
    command(reactions, 2, round(left(GAME, VILLAIN, 0.1), 4), second);
    expect(show(reactions)?.id).toContain("villainHalf");
  });

  test("infinite hit points never count", () => {
    const endless: GameState = {
      ...GAME,
      cardPool: Object.fromEntries(
        Object.entries(GAME.cardPool).map(([id, card]) =>
          card.type === "villain"
            ? [
                id,
                {
                  ...card,
                  sides: card.sides.map((s) => ({ ...s, stages: s.stages.map((x) => ({ ...x, infiniteHp: true })) })),
                },
              ]
            : [id, card],
        ),
      ) as GameState["cardPool"],
    };
    expect(max(endless, VILLAIN)).toBe(Number.POSITIVE_INFINITY);
    expect(kinds(endless, patch(endless, VILLAIN, { damage: 999 }))).toEqual([]);
  });
});

const target = mainSchemeValue(GAME, "targetThreat", POOL_DEPS, GAME.mainScheme);
const step = stepOneThreatOf(GAME, POOL_DEPS, MAIN)!.total;
const threat = (n: number) => patch(GAME, MAIN, { threat: n });
const removed = (amount: number): GameEvent => ({
  type: "threatRemoved",
  schemeInstanceId: MAIN,
  amount,
  sourceInstanceId: HERO,
});

describe("thwarting", () => {
  test("the main scheme one step from completing, and pulled back", () => {
    expect(kinds(threat(0), threat(target - step))).toEqual(["mainEdge"]);
    expect(kinds(threat(0), threat(target - step - 1))).toEqual([]);
    expect(kinds(threat(target - 1), threat(target - step - 1), [removed(step)])).toContain("mainSaved");
  });

  test("a big share at once, and a side scheme cleared", () => {
    expect(kinds(threat(5), threat(1), [removed(4)])).toContain("bigThwart");
    expect(kinds(threat(20), threat(16), [removed(4)])).not.toContain("bigThwart");
    const side = Object.values(GAME.instances).find((i) => GAME.cardPool[i.cardId as string]?.type === "side_scheme")!;
    expect(kinds(GAME, GAME, [{ type: "schemeDefeated", instanceId: side.instanceId, cardId: side.cardId }])).toEqual([
      "sideCleared",
    ]);
  });
});

const source = Object.values(GAME.instances).find((i) => i.cardId === "01098")!.instanceId;
const status = (to: InstanceId, from?: InstanceId): GameEvent => ({
  type: "statusGiven",
  instanceId: to,
  status: "stunned",
  ...(from ? { sourceInstanceId: from } : {}),
});

describe("statuses and attachments", () => {
  const moments = (after: GameState, event: GameEvent) => momentsOf(GAME, after, [event], POOL_DEPS);
  const stunned = { stunned: 1, confused: 0, tough: 0 };
  const faceup = patch(patch(patch(GAME, source, { faceup: true }), HERO, { statuses: stunned }), VILLAIN, {
    statuses: stunned,
  });

  test("a status names the card that gave it", () => {
    expect(moments(faceup, status(HERO, source))[0]).toMatchObject({ kind: "heroStunned", card: "Armored Rhino Suit" });
    expect(moments(faceup, status(VILLAIN, source))[0]?.kind).toBe("villainStunned");
  });

  test("no card named when absent, facedown, unknown or the character's own", () => {
    for (const event of [status(HERO), status(HERO, "nothing" as InstanceId), status(HERO, HERO)]) {
      expect(moments(faceup, event)[0]?.card).toBeUndefined();
    }
    expect(moments(patch(faceup, source, { faceup: false }), status(HERO, source))[0]?.card).toBeUndefined();
  });

  test("a villain's or a hero's own ability names no card", () => {
    const shown = patch(patch(patch(faceup, VILLAIN, { faceup: true }), HERO, { faceup: true }), FRIEND, {
      faceup: true,
    });
    for (const by of [VILLAIN, FRIEND]) {
      const [moment] = moments(shown, status(HERO, by));
      expect(moment?.kind).toBe("heroStunned");
      expect(moment?.card).toBeUndefined();
    }
    expect(moments(shown, status(VILLAIN, HERO))[0]?.card).toBeUndefined();
  });

  test("a status a rule keeps handing back is not news", () => {
    expect(moments(GAME, { ...status(HERO), reason: "constant" } as GameEvent)).toEqual([]);
  });

  test("an attachment on the villain is named, a facedown one is left out", () => {
    const move = {
      type: "cardMoved",
      instanceId: source,
      cardId: GAME.instances[source]!.cardId,
      from: { kind: "setAside" },
      to: { kind: "attachment", hostInstanceId: VILLAIN },
    } as unknown as GameEvent;
    const on = patch(GAME, source, { attachedTo: VILLAIN, faceup: true });
    expect(moments(on, move)[0]).toMatchObject({ kind: "villainAttached", card: "Armored Rhino Suit" });
    expect(moments(patch(on, source, { faceup: false }), move)).toEqual([]);
  });
});

describe("caps and order", () => {
  const hurt = left(left(GAME, VILLAIN, 0.4), HERO, 0.4);

  test("the most important moment wins", () => {
    const reactions = new Reactions();
    command(reactions, 1, GAME, hurt);
    expect(show(reactions)?.id).toContain("heroHalf");
  });

  test("one a turn, and never two turns running unless under a quarter", () => {
    const reactions = new Reactions();
    command(reactions, 1, GAME, left(GAME, VILLAIN, 0.4));
    show(reactions);
    reactions.dismiss();
    command(reactions, 2, left(GAME, VILLAIN, 0.4), left(left(GAME, VILLAIN, 0.4), HERO, 0.1));
    expect(show(reactions), "same turn").toBeNull();
    const nextTurn: GameState = { ...GAME, step: { ...GAME.step, activePlayerId: GAME.players[1]!.playerId } as never };
    expect(turnSlotOf(nextTurn, [])).toBe(turnSlotOf(GAME, []) + 1);
    command(reactions, 3, nextTurn, left(nextTurn, FRIEND, 0.4));
    expect(show(reactions), "the turn after").toBeNull();
    command(reactions, 4, nextTurn, left(nextTurn, VILLAIN, 0.1));
    expect(show(reactions)?.id).toContain("villainQuarter");
  });

  test("the villain phase is one turn however many commands it takes", () => {
    const phase = { ...GAME, step: { phase: "villain", kind: "threat" } as never };
    const change = { type: "stepChanged", from: GAME.step, to: phase.step } as GameEvent;
    expect(turnSlotOf(GAME, [change])).toBe(turnSlotOf(phase, []));
  });

  test(`no more than ${REACTIONS_A_GAME} a game`, () => {
    const reactions = new Reactions();
    let said = 0;
    for (let i = 1; i <= 20; i++) {
      const held = patch(GAME, VILLAIN, { statuses: { stunned: 1, confused: 0, tough: 0 } });
      command(reactions, i, round(GAME, i * 2), round(held, i * 2), [status(VILLAIN)]);
      if (show(reactions)) said++;
      reactions.dismiss();
    }
    expect(said).toBe(REACTIONS_A_GAME);
  });

  test("a line waits a few seconds for a clear table, then is dropped, never queued", () => {
    const reactions = new Reactions();
    command(reactions, 1, GAME, hurt);
    for (let t = 0; t < REACTION_GRACE_MS; t += 100) reactions.tick(100, { taken: true, later: false });
    expect(reactions.busy).toBe(false);
    expect(show(reactions)).toBeNull();
  });

  test("the wait does not count while the command is still being told", () => {
    const reactions = new Reactions();
    command(reactions, 1, GAME, hurt);
    for (let t = 0; t < 60_000; t += 100) reactions.tick(100, { taken: true, later: true });
    expect(show(reactions)).not.toBeNull();
  });

  test("it leaves by itself, and at once when something else comes", () => {
    const reactions = new Reactions();
    command(reactions, 1, GAME, hurt);
    const line = show(reactions)!;
    for (let t = 0; t <= reactionReadingMs(line); t += 100) reactions.tick(100, clear);
    expect(reactions.lineFor("g")).toBeNull();
    expect(reactionReadingMs(line)).toBeGreaterThanOrEqual(3000);
    expect(reactionReadingMs(line)).toBeLessThanOrEqual(4000);
    command(reactions, 2, round(GAME, 6), round(left(GAME, FRIEND, 0.4), 6));
    expect(show(reactions)).not.toBeNull();
    reactions.tick(16, { taken: true, later: false });
    expect(reactions.lineFor("g")).toBeNull();
  });

  test("undo and redo give the same line", () => {
    const reactions = new Reactions();
    command(reactions, 1, GAME, hurt);
    const first = show(reactions)!;
    command(reactions, 0, hurt, GAME);
    expect(reactions.lineFor("g")).toBeNull();
    command(reactions, 1, GAME, hurt);
    expect(show(reactions)?.text).toBe(first.text);
  });

  test("a game with two teams says nothing", () => {
    const reactions = new Reactions();
    command(reactions, 1, GAME, { ...hurt, teams: [{}, {}] as never });
    expect(reactions.busy).toBe(false);
  });
});

describe("lines", () => {
  const moment: ReactionMoment = { kind: "heroHalf", subject: HERO };

  test("a variant comes back only after the others", () => {
    const said: string[] = [];
    for (let i = 0; i < SHARED_LINES.heroHalf.length + 2; i++) {
      said.push(reactionLine(GAME, moment, "5", said)!.lineId);
    }
    // Rhino's own line takes the place of the three shared villain ones.
    const pool = new Set(said).size;
    expect(new Set(said.slice(0, pool)).size).toBe(pool);
    expect(said[pool]).toBe(said[0]);
  });

  test("at four seats the friend is any of the others, the same one for the same game", () => {
    const seats = fourSeats(GAME);
    const moment: ReactionMoment = { kind: "heroHalf", subject: HERO };
    const friends = new Set<string>();
    for (let seed = 0; seed < 60; seed++) {
      const said: string[] = [];
      for (let i = 0; i < 6; i++) {
        const line = reactionLine(seats, moment, `${seed}`, said)!;
        expect(reactionLine(seats, moment, `${seed}`, [...said])).toEqual(line);
        said.push(line.lineId);
        const entry = SHARED_LINES.heroHalf.find(([, english]) => english === line.lineId);
        if (entry?.[0] === "friend") friends.add(line.speaker!.cardId as string);
      }
    }
    const others = seats.players.slice(1).map((seat) => seat.identity.cardId as string);
    expect([...friends].sort()).toEqual([...others].sort());
  });

  test("Groot only says the one thing, with what he means underneath", () => {
    const id = GAME.instances[HERO]!.cardId as string;
    const groot = { ...GAME, cardPool: { ...GAME.cardPool, [id]: { ...GAME.cardPool[id]!, name: "Groot" } } };
    const said: string[] = [];
    let heard = 0;
    for (let i = 0; i < 8; i++) {
      const line = reactionLine(groot, moment, "5", said)!;
      said.push(line.lineId);
      if (line.speaker?.cardId !== id) continue;
      heard++;
      expect(line.text).toBe(en["story.groot"]);
      expect(line.meaning?.length).toBeGreaterThan(0);
    }
    expect(heard).toBeGreaterThan(0);
  });

  test("every villain of a campaign with battle lines has words of their own", () => {
    // A box whose lines are not written yet has none to match.
    const written = BATTLE_CAMPAIGNS.filter((box) => Object.values(battleStoryOf(box)).some((beats) => beats.length));
    expect(written).toContain("fne");
    for (const box of written) {
      const sets = CAMPAIGNS[box]!.graph.nodes.flatMap(({ id, scenario }) => {
        const played = scenario.kind === "fixed" ? scenario.scenarioId : undefined;
        const own = POOL_SCENARIOS.find((each) => each.id === played)?.encounterSetIds ?? [];
        return [...own, ...(battleStoryOf(box)[id] ?? []).flatMap((beat) => beat.villain ?? [])] as string[];
      });
      const villains = POOL_CARDS.filter(
        (card) => card.type === "villain" && card.encounterSetIds.some((set) => sets.includes(set)),
      );
      expect(villains.length, box).toBeGreaterThan(0);
      for (const { name } of villains) expect(VILLAIN_LINES[name], `${box}: ${name}`).toBeDefined();
    }
  });

  test("no token left in any line, in either language", () => {
    const all: Array<[ReactionKind, readonly ReactionLine[]]> = [
      ...Object.entries(SHARED_LINES),
      ...Object.values(VILLAIN_LINES).flatMap((lines) => Object.entries(lines)),
    ] as never;
    for (const [kind, lines] of all) {
      for (const [, english, spanish] of lines) {
        const tokens = (words: string) => [...words.matchAll(/\{\w+\}/g)].map(String).sort();
        expect(tokens(spanish), `${kind}: ${english}`).toEqual(tokens(english));
        for (const words of [english, spanish]) {
          expect(words.replace(/\{(you|friend|villain|card|scheme)\}/g, "")).not.toMatch(/[{}]/);
          expect(words).not.toMatch(/\d|issue|last time|again|campaign|chapter|número|otra vez|campaña|la última/i);
        }
      }
    }
    for (const language of ["en", "es"] as const) {
      inLanguage(language, () => {
        for (const kind of Object.keys(SHARED_LINES) as ReactionKind[]) {
          const said: string[] = [];
          for (let i = 0; i < 9; i++) {
            const card = kind.endsWith("Attached") ? "Card" : undefined;
            const line = reactionLine(GAME, { kind, subject: HERO, card, scheme: "01098" }, "5", said)!;
            said.push(line.lineId);
            expect(line.text).not.toMatch(/[{}]/);
          }
        }
      });
    }
  });
});

/** A game dealt and past its setup choices, and a way to play real commands in it. */
async function playing(scenarioId: string, starterDeckId: string, seed: number) {
  const session = new SessionStore(new LocalEngineHost());
  await session.start({ scenarioId, difficulty: "standard", players: [{ starterDeckId }], seed });
  const settle = async () => {
    for (let i = 0; i < 40 && session.state.legal?.actions.kind === "choice"; i++) {
      const { choice } = session.state.legal.actions;
      await session.resolveChoice(choice.options.slice(0, choice.minSelections).map((o) => o.optionId));
    }
  };
  await settle();
  const legal = () => (session.state.legal?.actions.kind === "turn" ? session.state.legal.actions.legal : []);
  const send = async (command: Command) => {
    await session.dispatch(command);
    expect(session.state.error).toBeNull();
  };
  const game = () => session.state.game! as GameState;
  const me = () => game().players[0]!;
  const flip = async () => {
    await send(legal().find((a) => a.action.kind === "changeForm")!.example);
    await settle();
  };
  return { session, settle, legal, send, game, me, flip };
}

describe("real commands", () => {
  test("a player's own upgrade on the villain is not the villain's to boast of", async () => {
    const table = await playing("rhino", "core-spider-man-justice", 5);
    await table.flip();
    await table.send({
      type: "adjust",
      playerId: table.me().playerId,
      adjustment: { kind: "draw", playerId: table.me().playerId, count: 25 },
    });
    const web = Object.values(table.game().instances).find((i) => i.cardId === "01009" && i.ownerId)!;
    const play = table.legal().find((a) => a.action.kind === "playCard" && a.action.instanceId === web.instanceId)!;
    const before = table.game();
    await table.send(play.example);
    const after = table.game();
    expect(after.instances[web.instanceId]?.attachedTo).toBe(after.activeVillainId);
    expect(momentsOf(before, after, table.session.state.lastEvents, POOL_DEPS)).toEqual([]);
  });

  test("Manual adjust is never remarked on", async () => {
    const table = await playing("rhino", "core-she-hulk-aggression", 5);
    const before = table.game();
    await table.send({
      type: "adjust",
      playerId: table.me().playerId,
      adjustment: { kind: "damage", instanceId: before.activeVillainId, amount: 12 },
    });
    expect(momentsOf(before, table.game(), table.session.state.lastEvents, POOL_DEPS)).toEqual([]);
  });

  /** Loki on `left` hit points, War in Asgard one thwart from defeat: defeating it swaps him. */
  async function lokiAboutToSwap(damage: number) {
    const table = await playing("loki", "core-she-hulk-aggression", 3);
    await table.flip();
    const state = table.game();
    const war = Object.values(state.instances).find((i) => i.cardId === "21167")!.instanceId;
    const set = patch(patch(state, war, { threat: 1 }), state.activeVillainId, { damage });
    const hero = table.me().identity.instanceId;
    const result = applyCommand(
      set,
      {
        type: "basicThwart",
        playerId: table.me().playerId,
        thwarterInstanceId: hero,
        schemeInstanceId: war,
      },
      POOL_DEPS,
    );
    if (!result.ok) throw new Error(JSON.stringify(result.error));
    let after = result.state;
    const events = [...result.events];
    for (let i = 0; i < 20 && after.pendingChoice; i++) {
      const { playerId, choiceId, options, minSelections } = after.pendingChoice;
      const next = applyCommand(
        after,
        {
          type: "resolveChoice",
          playerId,
          choiceId,
          selectedOptionIds: options.slice(0, minSelections).map((o) => o.optionId),
        },
        POOL_DEPS,
      );
      if (!next.ok) throw new Error(JSON.stringify(next.error));
      after = next.state;
      events.push(...next.events);
    }
    expect(events.some((e) => e.type === "villainReplaced" && e.reason === "swap")).toBe(true);
    return { before: set, after, events };
  }

  test("a swap is not a hit, and what was said of one Loki is said of the next", async () => {
    const hurtLoki = (swap: { before: GameState }) => swap.before.activeVillainId;
    const swap = await lokiAboutToSwap(14);
    const id = hurtLoki(swap);
    // 6 hit points of 20 before and after: under half already, so the swap crosses nothing.
    expect(maxHitPoints(swap.before, id, POOL_DEPS)! - swap.before.instances[id]!.damage).toBe(6);
    expect(momentsOf(swap.before, swap.after, swap.events, POOL_DEPS).map((m) => m.kind)).not.toContain("villainHalf");

    const reactions = new Reactions();
    const whole = patch(swap.before, id, { damage: 0 });
    command(reactions, 1, whole, swap.before);
    expect(show(reactions)?.id).toContain("villainHalf");
    command(reactions, 2, swap.before, swap.after, swap.events);
    expect(reactions.lineFor("g"), "that Loki is gone").toBeNull();
    const healed = round(patch(swap.after, id, { damage: 0 }), 8);
    command(reactions, 3, round(swap.after, 8), healed);
    command(reactions, 4, healed, round(swap.after, 8));
    expect(reactions.busy, "under half was already said").toBe(false);
  });
});

describe("a line that stops being true", () => {
  const status = { stunned: 1, confused: 0, tough: 0 };
  const stunnedNow = patch(GAME, VILLAIN, { statuses: status });
  const given: GameEvent = { type: "statusGiven", instanceId: VILLAIN, status: "stunned" };
  const cases: Array<[string, GameState, GameState, GameEvent[], GameState]> = [
    ["a healed villain", GAME, left(GAME, VILLAIN, 0.4), [], GAME],
    [
      "a new stage",
      GAME,
      left(GAME, VILLAIN, 0.1),
      [],
      { ...GAME, villains: GAME.villains.map((v) => ({ ...v, stageIndex: v.stageIndex + 1 })) },
    ],
    ["a status spent", GAME, stunnedNow, [given], GAME],
  ];
  for (const [name, before, after, events, later] of cases) {
    for (const shown of [false, true]) {
      test(`${name}, ${shown ? "shown" : "waiting"}`, () => {
        const reactions = new Reactions();
        command(reactions, 1, before, after, events);
        expect(reactions.busy).toBe(true);
        if (shown) show(reactions);
        command(reactions, 2, after, later);
        expect(reactions.busy).toBe(false);
      });
    }
  }

  test("a status gone within the command is never said", () => {
    expect(momentsOf(GAME, GAME, [given], POOL_DEPS)).toEqual([]);
  });

  test("an attachment taken off", () => {
    const on = patch(GAME, source, { attachedTo: VILLAIN, faceup: true });
    const moment: ReactionMoment = { kind: "villainAttached", subject: VILLAIN, attachment: source, card: "x" };
    expect(stillHolds(on, moment, POOL_DEPS)).toBe(true);
    expect(stillHolds(GAME, moment, POOL_DEPS)).toBe(false);
  });
});

describe("schemes", () => {
  const side = Object.values(GAME.instances).find((i) => GAME.cardPool[i.cardId as string]?.type === "side_scheme")!;
  const mine: GameState = {
    ...patch(GAME, side.instanceId, { threat: 6 }),
    cardPool: {
      ...GAME.cardPool,
      [side.cardId]: { ...GAME.cardPool[side.cardId as string]!, type: "player_side_scheme" } as never,
    },
  };
  const off = (amount: number): GameEvent => ({
    type: "threatRemoved",
    schemeInstanceId: side.instanceId,
    amount,
    sourceInstanceId: HERO,
  });

  test("a player side scheme is neither cleared nor thwarted", () => {
    const cleared: GameEvent = { type: "schemeDefeated", instanceId: side.instanceId, cardId: side.cardId };
    expect(kinds(mine, patch(mine, side.instanceId, { threat: 0 }), [off(6), cleared])).toEqual([]);
    expect(kinds(mine, patch(mine, side.instanceId, { threat: 1 }), [off(5)])).toEqual([]);
  });

  test("a big share taken off and put back is no thwart", () => {
    const held = patch(GAME, side.instanceId, { threat: 6 });
    expect(kinds(held, held, [off(5)])).toEqual([]);
  });

  test("the edge is reached by step one growing, never by step one placing nothing", () => {
    const at = threat(target - step - 1);
    const faster: GameState = {
      ...at,
      mainScheme: { ...at.mainScheme, accelerationTokens: at.mainScheme.accelerationTokens + 1 },
    };
    expect(kinds(at, faster)).toEqual(["mainEdge"]);
    // One threat short, and a step one that places nothing.
    const still = (state: GameState): GameState => ({
      ...state,
      mainScheme: { ...state.mainScheme, accelerationTokens: -step },
    });
    expect(kinds(still(threat(target - 2)), still(threat(target - 1)))).toEqual([]);
  });
});

test("a reload keeps the once-only thresholds and the count", () => {
  const stored = new Map<string, BanterRecord>();
  const memory: BanterMemory = {
    load: (game) => stored.get(game) ?? null,
    save: (game, record) => void stored.set(game, structuredClone(record)),
  };
  const first = new Reactions(memory);
  const see = (into: Reactions, version: number, before: GameState | null, after: GameState) =>
    into.observe({ game: "g", keep: true, version, seed: "5", before, after, events: [], deps: POOL_DEPS });
  see(first, 1, GAME, left(GAME, VILLAIN, 0.4));
  show(first);
  const again = new Reactions(memory);
  see(again, 1, null, round(GAME, 4));
  see(again, 2, round(GAME, 4), round(left(GAME, VILLAIN, 0.4), 4));
  expect(again.busy).toBe(false);
});

test("a line at the end of the player phase follows the last hero's turn", () => {
  const second: GameState = { ...GAME, step: { ...GAME.step, activePlayerId: GAME.players[1]!.playerId } as never };
  const closing: GameState = { ...GAME, step: { phase: "player", kind: "endPhaseReady" } };
  expect(turnSlotOf(closing, [])).toBe(turnSlotOf(second, []));
});

test("a Spanish villain spoken to by name drops the article", () => {
  const id = GAME.instances[VILLAIN]!.cardId as string;
  const name = "El Coleccionista";
  const card = GAME.cardPool[id]! as VillainCard;
  const renamed: VillainCard = { ...card, name, sides: [{ ...card.sides[0], name }] };
  const named: GameState = { ...GAME, cardPool: { ...GAME.cardPool, [id]: renamed } };
  inLanguage("es", () => {
    const said: string[] = [];
    for (let i = 0; i < 8; i++) {
      const line = reactionLine(named, { kind: "mainSaved" }, "5", said)!;
      said.push(line.lineId);
      if (line.lineId === "Not today, {villain}.") expect(line.text).toBe("Hoy no, Coleccionista.");
    }
    expect(said).toContain("Not today, {villain}.");
  });
});
