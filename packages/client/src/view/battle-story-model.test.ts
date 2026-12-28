import { afterEach, describe, expect, test, vi } from "vitest";
import { applyCommand, maxHitPoints, type Command, type GameEvent, type GameState, type InstanceId } from "@mc/engine";
import { CAMPAIGNS } from "@mc/cards";
import { BATTLE_CAMPAIGNS, battleStoryOf } from "../campaign/battle/index.js";
import { CampaignService } from "../campaign/campaign-service.js";
import { seedMtsComposed, type MtsRunStop } from "../campaign/dev-fixtures.js";
import { CARDS_BY_ID, POOL_CARDS, POOL_DEPS } from "../content/pool.js";
import { MemoryCampaignStorage } from "../engine/campaign-storage.js";
import { MemoryGameStorage } from "../engine/game-storage.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { EngineSessionCore } from "../engine/session-core.js";
import { SessionStore } from "../store/session-store.js";
import { StoryQueue } from "./story-bubble-model.js";
import { setArtLanguage } from "../art/art-source.js";
import {
  battleLinesFor,
  battleOpening,
  beatsTold,
  conditionsOf,
  logMarks,
  storyLogOf,
  talkSideOf,
  storyUnread,
  wordBeat,
} from "./battle-story-model.js";

const NONE: ReadonlySet<string> = new Set();
const at = (nodeId: string) => ({ scenarioId: nodeId, campaign: { campaignId: "mts", nodeId } });
const cardPool = Object.fromEntries(POOL_CARDS.map((card) => [card.id as string, card]));

/** The next issue of a real run after `stop`, launched: Spectrum and Adam Warlock, with that run's own log. */
async function battle(stop: MtsRunStop): Promise<GameState> {
  const service = new CampaignService({
    storage: new MemoryCampaignStorage(),
    campaignDeps: { pool: cardPool },
    engineDeps: POOL_DEPS,
  });
  const composed = await seedMtsComposed(service, stop);
  const started = await new EngineSessionCore({ storage: new MemoryGameStorage() }).start(
    service.launchConfig(composed),
  );
  return { ...started.snapshot.state, cardPool } as GameState;
}

/** `command`, then every choice answered with its fewest picks. The new state, and everything that happened. */
function play(game: GameState, command: Command | null): { state: GameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  let state = game;
  let next = command;
  for (let step = 0; step < 40; step++) {
    if (next) {
      const result = applyCommand(state, next, POOL_DEPS);
      if (!result.ok) throw new Error(JSON.stringify(result));
      state = result.state;
      events.push(...result.events);
    }
    const choice = state.pendingChoice;
    if (!choice) return { state, events };
    const selectedOptionIds = choice.options.slice(0, choice.minSelections).map((option) => option.optionId);
    next = { type: "resolveChoice", playerId: choice.playerId, choiceId: choice.choiceId, selectedOptionIds };
  }
  throw new Error("still choosing");
}

const solo = (game: GameState): GameState => ({ ...game, players: game.players.slice(0, 1) });
const defeated = (cardId: string) => ({ type: "schemeDefeated", instanceId: "x", cardId }) as unknown as GameEvent;

afterEach(() => {
  setArtLanguage("en");
  vi.unstubAllGlobals();
});

describe("the battle's story lines", () => {
  test("a hero the player picked opens the battle, and names the other one", async () => {
    const game = await battle("fresh");
    const [line] = battleOpening(game, at("ebony-maw"));
    expect(line?.speaker?.name).toBe("Spectrum");
    expect(line?.text).toContain("Adam Warlock, cover me.");
    expect(battleOpening(solo(game), at("ebony-maw"))[0]?.text).toBe(
      "Cosmo's pinned down at the landing pad. I'm not leaving him there.",
    );
  }, 30_000);

  test("what the last issues won comes back: Cosmo in Thanos's battle, Odin in Loki's", async () => {
    const [thanos, loki] = await Promise.all([battle("afterIssue2"), battle("beforeFinale")]);
    expect(battleOpening(thanos, at("thanos")).map((line) => line.id)).toContain("thanos-opening-cosmo");
    expect(battleOpening(loki, at("loki")).map((line) => line.id)).toEqual(["loki-opening-odin"]);
  }, 60_000);

  test("a defeated side scheme sets its line off once; an ordinary command, a one-off game and the end say nothing", async () => {
    const game = await battle("fresh");
    const events = [defeated("21180a")];
    const [line] = battleLinesFor(events, game, at("ebony-maw"), NONE);
    expect(line).toMatchObject({ id: "maw-cosmo", voice: "narrator", speaker: null });
    expect(line?.text).toContain("beside Spectrum");
    // Cosmo goes to the first player, whoever's turn it is.
    const passed = { ...game, firstPlayerId: game.players[1]!.playerId };
    expect(battleLinesFor(events, passed, at("ebony-maw"), NONE)[0]?.text).toContain("beside Adam Warlock");
    expect(battleLinesFor(events, game, at("ebony-maw"), new Set(["maw-cosmo"]))).toEqual([]);
    expect(battleLinesFor([defeated("21181")], game, at("ebony-maw"), NONE)).toEqual([]);
    expect(battleLinesFor(events, game, { scenarioId: "ebony-maw", campaign: null }, NONE)).toEqual([]);
    const won = [...events, { type: "gameEnded" } as GameEvent];
    expect(battleLinesFor(won, game, at("ebony-maw"), NONE)).toEqual([]);
  }, 30_000);

  test("Spanish reads in Spanish, with the hero named", async () => {
    const game = await battle("fresh");
    vi.stubGlobal("__CARD_LANGS__", "en,es");
    setArtLanguage("es");
    expect(battleLinesFor([defeated("21180a")], game, at("ebony-maw"), NONE)[0]?.text).toBe(
      "La plataforma está despejada. Un perro muy bueno se pone al lado de Spectrum.",
    );
  }, 30_000);
});

describe("the events that set a line off", () => {
  test("a real thwart that clears the landing pad", async () => {
    const opened = play(await battle("fresh"), null).state;
    const seat = opened.players.find((player) => player.playerId === opened.firstPlayerId)!;
    const hero = play(opened, { type: "changeForm", playerId: seat.playerId }).state;
    const pad = Object.values(hero.instances).find((instance) => instance.cardId === "21180a")!;
    const low = { ...hero, instances: { ...hero.instances, [pad.instanceId]: { ...pad, threat: 1 } } };
    const { state, events } = play(low, {
      type: "basicThwart",
      playerId: seat.playerId,
      thwarterInstanceId: seat.identity.instanceId,
      schemeInstanceId: pad.instanceId,
    });
    expect(battleLinesFor(events, state, at("ebony-maw"), NONE).map((line) => line.id)).toEqual(["maw-cosmo"]);
  }, 30_000);

  test("the main scheme's second stage, Black Swan defeated, and a Loki defeated but not swapped", async () => {
    const game = await battle("fresh");
    const ids = (node: string, event: object) =>
      battleLinesFor([event as GameEvent], game, at(node), NONE).map((line) => line.id);
    expect(ids("ebony-maw", { type: "mainSchemeAdvanced", stageIndex: 1 })).toEqual(["maw-breach"]);
    expect(ids("ebony-maw", { type: "mainSchemeAdvanced", stageIndex: 0 })).toEqual([]);
    expect(ids("tower-defense", { type: "characterDefeated", instanceId: "x", cardId: "21182b" })).toEqual([
      "tower-swan",
    ]);
    expect(ids("loki", { type: "villainReplaced", reason: "advance" })).toEqual(["loki-another"]);
    expect(ids("loki", { type: "villainReplaced", reason: "swap" })).toEqual([]);
  }, 30_000);
});

const firstSeat = (game: GameState) => game.players.find((seat) => seat.playerId === game.firstPlayerId)!;
const patch = (game: GameState, id: InstanceId, change: object): GameState => ({
  ...game,
  instances: { ...game.instances, [id]: { ...game.instances[id]!, ...change } },
});

/** The first player's hero, turned to hero form, lands the last point of damage on the active villain. */
function finishTheVillain(start: GameState): { state: GameState; events: GameEvent[] } {
  const opened = play(start, null).state;
  const seat = firstSeat(opened);
  const hero = play(opened, { type: "changeForm", playerId: seat.playerId }).state;
  const villain = hero.activeVillainId;
  // No minion guards the villain, and no side scheme shields Loki.
  const clear: GameState = {
    ...hero,
    players: hero.players.map((player) => ({ ...player, playArea: [] })),
    instances: Object.fromEntries(
      Object.entries(hero.instances).map(([id, instance]) => [
        id,
        cardPool[instance.cardId as string]?.type === "side_scheme"
          ? { ...instance, cardId: "01186" as typeof instance.cardId }
          : instance,
      ]),
    ) as GameState["instances"],
  };
  const low = patch(clear, villain, { damage: maxHitPoints(clear, villain, POOL_DEPS)! - 1 });
  return play(low, {
    type: "basicAttack",
    playerId: seat.playerId,
    attackerInstanceId: seat.identity.instanceId,
    targetInstanceId: villain,
  });
}

describe("the flips and replacements the engine makes", () => {
  test("Hela really wounded", async () => {
    const { state, events } = finishTheVillain(await battle("afterIssue3"));
    const [line] = battleLinesFor(events, state, at("hela"), NONE);
    expect(line).toMatchObject({ id: "hela-wounded", voice: "you" });
  }, 60_000);

  test("Loki really replaced, and the new one does the talking", async () => {
    const before = await battle("beforeFinale");
    const { state, events } = finishTheVillain(before);
    const [line] = battleLinesFor(events, state, at("loki"), NONE);
    const next = state.instances[state.activeVillainId]!.cardId;
    expect(next).not.toBe(before.instances[before.activeVillainId]!.cardId);
    expect(line).toMatchObject({ id: "loki-another", speaker: { cardId: next }, instanceId: state.activeVillainId });
  }, 60_000);

  test("Avengers Tower really turned to its Damaged side", async () => {
    const started = await new EngineSessionCore({ storage: new MemoryGameStorage() }).start({
      scenarioId: "tower-defense",
      players: [{ starterDeckId: "spectrum-leadership" }],
      seed: 1,
      difficulty: "standard",
    });
    const game = play({ ...started.snapshot.state, cardPool } as GameState, null).state;
    const tower = Object.values(game.instances).find((instance) => instance.cardId === "21100a")!;
    // One point short, so the first damage the villain phase puts there turns it over.
    const near = patch(game, tower.instanceId, { damage: 9 * game.players.length - 1 });
    let turned = play(near, { type: "endTurn", playerId: near.firstPlayerId });
    for (let round = 0; round < 6 && !turned.state.instances[tower.instanceId]!.flipped; round++) {
      const next = play(turned.state, { type: "endTurn", playerId: turned.state.firstPlayerId });
      turned = { state: next.state, events: [...turned.events, ...next.events] };
    }
    expect(turned.state.instances[tower.instanceId]!.flipped).toBe(true);
    const ids = battleLinesFor(turned.events, turned.state, at("tower-defense"), NONE).map((line) => line.id);
    expect(ids).toContain("tower-damaged");
  }, 60_000);
});

describe("a battle saved, closed and opened again", () => {
  test("repeats no line it has told", async () => {
    const service = new CampaignService({
      storage: new MemoryCampaignStorage(),
      campaignDeps: { pool: cardPool },
      engineDeps: POOL_DEPS,
    });
    const composed = await seedMtsComposed(service, "fresh");
    const storage = new MemoryGameStorage();
    const queue = new StoryQueue();
    /** What the mount does with each new state of the store. */
    const watch = (store: SessionStore, into: StoryQueue): void => {
      let seen = -1;
      store.subscribe((state) => {
        const { game, config } = state;
        if (!game || !config || state.version === seen) return;
        seen = state.version;
        const log = storyLogOf(state);
        into.observe({
          game: state.gameId!,
          version: state.version,
          unread: storyUnread(log, game),
          marks: logMarks(log),
          beats: (from, told) => beatsTold(log, game, config, from, told).map((b) => ({ ...b, readingMs: 1 })),
        });
      });
    };
    const drain = (from: StoryQueue): string[] => {
      const ids: string[] = [];
      for (; from.current; from.dismiss()) ids.push(from.current.id);
      return ids;
    };
    const answer = async (store: SessionStore): Promise<void> => {
      for (let i = 0; i < 40 && store.state.game?.pendingChoice; i++) {
        const choice = store.state.game.pendingChoice;
        await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((o) => o.optionId));
      }
    };
    const me = (store: SessionStore) => firstSeat(store.state.game as GameState);

    const first = new SessionStore(new LocalEngineHost(storage));
    watch(first, queue);
    await first.start(service.launchConfig(composed));
    await answer(first);
    await first.dispatch({ type: "changeForm", playerId: me(first).playerId });
    await answer(first);
    const pad = Object.values(first.state.game!.instances).find((instance) => instance.cardId === "21180a")!;
    await first.dispatch({
      type: "adjust",
      playerId: me(first).playerId,
      adjustment: { kind: "threat", instanceId: pad.instanceId, amount: 1 - pad.threat },
    });
    await first.dispatch({
      type: "basicThwart",
      playerId: me(first).playerId,
      thwarterInstanceId: me(first).identity.instanceId,
      schemeInstanceId: pad.instanceId,
    });
    await answer(first);
    expect(drain(queue)).toEqual(["maw-opening", "maw-cosmo"]);

    // Let the queued writes land.
    await new Promise((resolve) => setTimeout(resolve, 100));
    // The app closed: a new store and a new queue over the same save.
    const second = new SessionStore(new LocalEngineHost(storage));
    const reopened = new StoryQueue();
    watch(second, reopened);
    expect(await second.resume(first.state.gameId!, { sync: false })).toBe(true);
    expect(second.state.version).toBe(first.state.version);
    // The same commands read the same, though the arrays are new: a reload is not a replaced log.
    expect(logMarks(storyLogOf(second.state))).toEqual(logMarks(storyLogOf(first.state)));
    expect(drain(reopened)).toEqual([]);
    await second.dispatch({ type: "changeForm", playerId: me(second).playerId });
    await answer(second);
    await second.dispatch({ type: "endTurn", playerId: second.state.game!.firstPlayerId });
    await answer(second);
    expect(drain(reopened).filter((id) => id === "maw-opening" || id === "maw-cosmo")).toEqual([]);
  }, 60_000);
});

describe("the game's log, as the story reads it", () => {
  const created = [{ type: "gameCreated" }] as unknown as GameEvent[];
  const held = (commands: readonly (readonly GameEvent[])[], version = commands.length) => ({
    version,
    creationEvents: created,
    commandTrail: commands.map((events) => ({ events })),
    lastEvents: commands.at(-1) ?? created,
    resumedHistory: [],
  });
  const clearPad = [defeated("21180a")];
  const breach = [{ type: "mainSchemeAdvanced", stageIndex: 1 } as GameEvent];

  test("is read off the trail, a command still on its way to it included", async () => {
    const game = await battle("fresh");
    const whole = storyLogOf(held([clearPad, breach]));
    const behind = storyLogOf({ ...held([clearPad, breach]), commandTrail: [{ events: clearPad }] });
    expect(behind.entries).toEqual(whole.entries);
    const ids = (log: ReturnType<typeof storyLogOf>, from = 0) =>
      beatsTold(log, game, at("ebony-maw"), from).map((told) => [told.id, told.at]);
    expect(ids(whole)).toEqual([
      ["maw-opening", 0],
      ["maw-cosmo", 1],
      ["maw-breach", 2],
    ]);
    // A later read starts where the last one stopped, and an undone command set nothing off.
    expect(ids(whole, 2)).toEqual([["maw-breach", 2]]);
    expect(ids(storyLogOf(held([clearPad, breach], 1))).map(([id]) => id)).toEqual(["maw-opening", "maw-cosmo"]);
  }, 30_000);

  test("is unread until something is played past setup", async () => {
    const game = await battle("fresh");
    const past = { ...game, step: { phase: "player", kind: "turn" } } as unknown as GameState;
    const leave = [{ type: "stepChanged", from: { phase: "setup" }, to: { phase: "player" } }] as GameEvent[];
    expect(storyUnread(storyLogOf(held([])), past)).toBe(true);
    expect(storyUnread(storyLogOf(held([leave])), past)).toBe(true);
    expect(storyUnread(storyLogOf(held([leave, clearPad])), past)).toBe(false);
    // A guest who arrives after the host's first command still hears round 1.
    expect(storyUnread(storyLogOf(held([leave, clearPad])), { ...past, round: 1 }, true)).toBe(true);
    expect(storyUnread(storyLogOf(held([leave, clearPad])), { ...past, round: 2 }, true)).toBe(false);
    // With no trail to count by, only a game still in setup is new.
    expect(storyUnread(storyLogOf({ ...held([leave, clearPad]), commandTrail: [] }), past)).toBe(false);
  }, 30_000);

  test("a line queued before a language switch is worded in the new language, its citation too", async () => {
    const game = await battle("fresh");
    const [, told] = beatsTold(storyLogOf(held([clearPad])), game, at("ebony-maw"));
    expect(wordBeat(told!, game).citation).toBe("MC21 pp. 7, 17");
    vi.stubGlobal("__CARD_LANGS__", "en,es");
    setArtLanguage("es");
    const spanish = wordBeat(told!, game);
    expect(spanish.text).toContain("La plataforma está despejada");
    expect(spanish.citation).toBe("MC21 págs. 7, 17");
    const [opening] = battleOpening(game, at("ebony-maw"));
    expect(opening?.citation).toBe("MC21 pág. 7");
  }, 30_000);
});

describe("who a line names as the friend", () => {
  test("at four seats: any other living hero, the same one for the same game", async () => {
    const game = await battle("fresh");
    const [first, second] = game.players as [GameState["players"][number], GameState["players"][number]];
    const extra = ["01001a", "01010a"].map((id, index) => ({
      ...second,
      playerId: `p${index + 3}` as typeof second.playerId,
      identity: { ...second.identity, cardId: id as typeof second.identity.cardId },
    }));
    const seats: GameState = { ...game, players: [first, second, ...extra] };
    const friendAt = (seed: number) =>
      beatsTold({ entries: [[]], whole: true }, seats, { ...at("ebony-maw"), seed })[0]!.cast.friend!;
    const friends = new Set<string>();
    for (let seed = 0; seed < 40; seed++) {
      expect(friendAt(seed)).toBe(friendAt(seed));
      friends.add(friendAt(seed));
    }
    const others = seats.players.slice(1).map((seat) => seat.identity.cardId as string);
    expect([...friends].sort()).toEqual([...others].sort());
  }, 30_000);
});

describe("the written lines", () => {
  const boxes = BATTLE_CAMPAIGNS.map((box) => [box, battleStoryOf(box)] as const);

  test("name real cards, and an id once in a box", () => {
    for (const [box, story] of boxes) {
      const beats = Object.values(story).flat();
      expect(new Set(beats.map((beat) => beat.id)).size, box).toBe(beats.length);
      for (const { id, on } of beats) {
        const cards = "cardIds" in on ? on.cardIds : "cardId" in on ? [on.cardId].flat() : [];
        for (const card of cards) expect(CARDS_BY_ID.has(card), `${id}: ${card}`).toBe(true);
      }
    }
  });

  test("a line that stands aside for another names one earlier in its battle", () => {
    for (const [, story] of boxes) {
      for (const beats of Object.values(story)) {
        const ids = beats.map((beat) => beat.id);
        beats.forEach(({ id, unless, notWith }, at) => {
          for (const other of [...(unless ? [unless] : []), ...(notWith ?? [])])
            expect(ids.slice(0, at), id).toContain(other);
        });
      }
    }
  });

  test("no game can hear more than 7 of Fear No Evil's, MojoMania's or Shadowland's", () => {
    for (const box of ["fne", "mojo", "shadowland"])
      for (const [node, beats] of Object.entries(battleStoryOf(box))) {
        const villains = new Set(beats.flatMap((beat) => beat.villain ?? []));
        const facts = [...new Set(beats.flatMap((beat) => conditionsOf(beat.when)).map((when) => when.flag))];
        for (const villain of villains.size > 0 ? villains : [undefined])
          // Every way the log can stand: each field it is asked about, held or not.
          for (let past = 0; past < 2 ** facts.length; past++) {
            const held = (flag: string): boolean => (past & (1 << facts.indexOf(flag))) !== 0;
            const heard = beats.filter(
              (beat) =>
                (beat.villain === undefined || beat.villain === villain) &&
                conditionsOf(beat.when).every(({ flag, is }) => held(flag) === is),
            );
            expect(heard.length, `${node}: ${heard.map((beat) => beat.id).join()}`).toBeLessThanOrEqual(7);
          }
      }
  });

  test("a line naming a friend has one for a hero alone", () => {
    for (const beat of boxes.flatMap(([, story]) => Object.values(story).flat())) {
      if (beat.text.includes("{friend}")) expect(beat.solo, beat.id).toBeTruthy();
      expect(beat.solo ?? "", beat.id).not.toContain("{friend}");
    }
  });

  test("read only fields the campaign's log keeps, on nodes it has", () => {
    for (const [box, story] of boxes) {
      const definition = CAMPAIGNS[box]!;
      const nodes = definition.graph.nodes.map((node) => node.id);
      const fields = definition.logFields.map((field) => field.id);
      for (const [node, beats] of Object.entries(story)) {
        expect(nodes, box).toContain(node);
        for (const beat of beats)
          for (const when of conditionsOf(beat.when)) expect(fields, beat.id).toContain(when.flag);
      }
    }
  });
});

describe("which face on the table says a line", () => {
  const game = {
    players: [
      { playerId: "p1", identity: { cardId: "hero-1" } },
      { playerId: "p2", identity: { cardId: "hero-2" } },
    ],
    villains: [
      { instanceId: "i1", cardId: "villain-1" },
      { instanceId: "i2", cardId: "villain-2" },
    ],
    activeVillainId: "i1",
  } as unknown as GameState;
  const said = (cardId: string, instanceId?: string) =>
    talkSideOf({ speaker: { name: "", cardId }, ...(instanceId ? { instanceId } : {}) } as never, game, "p1");

  test("your hero and the villain in play, and nobody else", () => {
    expect(said("hero-1")).toBe("hero");
    expect(said("hero-2")).toBeNull();
    expect(said("villain-1")).toBe("villain");
    expect(said("villain-1", "i1")).toBe("villain");
    expect(said("villain-2", "i2")).toBeNull();
    expect(talkSideOf({ speaker: null } as never, game, "p1")).toBeNull();
  });
});
