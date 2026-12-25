import type { GameEvent, GameState, InstanceId, ZoneId } from "@mc/engine";
import { describe, expect, it } from "vitest";
import { LocalEngineHost } from "../engine/local-host.js";
import { POOL_DEPS } from "../content/pool.js";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import { SessionStore } from "../store/session-store.js";
import { scenarioAreaPanels } from "./board-model.js";
import { loadCardNames } from "./card-names.js";
import {
  ALARM_OPENING_MS,
  ALARM_RISE_MS,
  alarmOpening,
  exhibitCountLine,
  exhibitLabel,
  exhibitNumbers,
  exhibitReturns,
  hasAlarm,
  inMuseum,
  liveLog,
  museumLight,
  replayLogAfter,
  returnSpot,
  type LogSource,
  type ReplayLog,
} from "./museum-model.js";

const AREA = { kind: "scenarioArea", name: "The Collection" } as ZoneId;
const DISCARD = { kind: "encounterDiscard" } as ZoneId;
const id = (name: string): InstanceId => name as InstanceId;
const move = (name: string, from: ZoneId, to: ZoneId): GameEvent =>
  ({ type: "cardMoved", instanceId: id(name), cardId: "x", from, to }) as GameEvent;
const into = (name: string): GameEvent => move(name, DISCARD, AREA);
const out = (name: string): GameEvent => move(name, AREA, DISCARD);

describe("where the museum is", () => {
  it("covers both museum scenarios, one-off or in the campaign, and no other", () => {
    expect(inMuseum("infiltrate-the-museum")).toBe(true);
    expect(inMuseum("escape-the-museum")).toBe(true);
    expect(inMuseum("brotherhood-of-badoon")).toBe(false);
    expect(inMuseum(undefined)).toBe(false);
    expect(hasAlarm("escape-the-museum")).toBe(true);
    expect(hasAlarm("infiltrate-the-museum")).toBe(false);
  });
});

const logged = (
  creation: readonly GameEvent[],
  commands: readonly (readonly GameEvent[])[],
  more: Partial<LogSource> = {},
): LogSource => ({
  version: commands.length,
  creationEvents: creation,
  commandTrail: commands.map((events) => ({ events })),
  lastEvents: commands.at(-1) ?? [],
  resumedHistory: [],
  ...more,
});
const numbers = (log: readonly GameEvent[], shown: readonly string[], ...of: string[]): (number | null)[] => {
  const numberOf = exhibitNumbers(log, shown.map(id));
  return of.map((name) => numberOf(id(name)));
};

describe("exhibit numbers", () => {
  it("number cards as they arrive and keep the numbers when one leaves", () => {
    const log = [into("a"), into("b"), into("c"), out("a")];
    expect(numbers(log, ["b", "c"], "b", "c")).toEqual([2, 3]);
    expect(numbers([...log, into("a")], ["b", "c", "a"], "a")).toEqual([4]);
  });

  it("read the command the store has published but not yet put in its trail", () => {
    const published = logged([into("a")], [[into("b")]], { version: 2, lastEvents: [into("c")] });
    expect(numbers(liveLog(published), ["a", "b", "c"], "a", "b", "c")).toEqual([1, 2, 3]);
  });

  it("stay the same through an undo after a resume", () => {
    const creation = [into("a")];
    const commands = [[into("b")], [into("c")]];
    // The resume brings the whole history with the trail; the undo brings the trail cut back and no history.
    const resumed = logged(creation, commands, {
      lastEvents: [],
      resumedHistory: [...creation, ...commands.flat()],
    });
    const undone = logged(creation, commands.slice(0, 1), { lastEvents: [] });
    expect(numbers(liveLog(resumed), ["a", "b", "c"], "a", "b", "c")).toEqual([1, 2, 3]);
    expect(numbers(liveLog(undone), ["a", "b"], "a", "b", "c")).toEqual([1, 2, null]);
    const again = logged(creation, [commands[0]!, [into("d")]]);
    expect(numbers(liveLog(again), ["a", "b", "d"], "d")).toEqual([3]);
  });

  it("go back with a replay's seek, and start again when it is reopened", () => {
    const update = (kept: ReplayLog | null, version: number, events: GameEvent[], history: GameEvent[] = []) =>
      replayLogAfter(kept, { version, lastEvents: events, resumedHistory: history });
    // The replay host counts what it publishes, so its versions only climb.
    let log = update(null, 1, [], [into("a")]);
    log = update(log, 2, [into("b")]);
    log = update(log, 3, [into("c")]);
    expect(update(log, 3, [into("c")])).toBe(log);
    expect(numbers(log.events, ["a", "b", "c"], "c")).toEqual([3]);
    log = update(log, 4, [], [into("a")]);
    log = update(log, 5, [into("c")]);
    expect(numbers(log.events, ["a", "c"], "a", "b", "c")).toEqual([1, null, 2]);
    expect(numbers(update(log, 1, [], [into("a")]).events, ["a"], "a")).toEqual([1]);
  });

  it("put cards no event told of first, the oldest as No. 1", () => {
    expect(numbers([into("b")], ["y", "z", "b"], "y", "z", "b")).toEqual([1, 2, 3]);
  });

  it("tell a card that came back out", () => {
    expect(exhibitReturns([into("a"), out("b")])).toEqual(["b"]);
  });
});

describe("the returning card", () => {
  const viewport = { x: 0, y: 0, width: 400, height: 300 };
  const pile = { x: 340, y: 100, width: 50, height: 70 };
  const sizes = [
    { width: 120, height: 160, labeled: true },
    { width: 40, height: 60, labeled: false },
  ];
  const overlaps = (a: typeof viewport, b: typeof viewport): boolean =>
    a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

  it("stands on bare ground beside the pile, covering no card or control", () => {
    const villain = { x: 0, y: 0, width: 180, height: 300 };
    const spot = returnSpot({ viewport, anchor: pile, sizes, taken: [villain, pile] })!;
    expect(spot.size.labeled).toBe(true);
    for (const taken of [villain, pile]) expect(overlaps(spot.rect, taken)).toBe(false);
    expect(spot.rect.x + spot.rect.width).toBeGreaterThan(pile.x - 16);
  });

  it("gives up its label where ground is short, and stands nowhere when there is none", () => {
    const most = { x: 0, y: 0, width: 400, height: 220 };
    const spot = returnSpot({ viewport, anchor: pile, sizes, taken: [most] })!;
    expect(spot.size.labeled).toBe(false);
    expect(overlaps(spot.rect, most)).toBe(false);
    expect(returnSpot({ viewport, anchor: pile, sizes, taken: [viewport] })).toBeNull();
  });
});

describe("the alarm light", () => {
  it("is red, stronger at each stage, and daylight at the last", () => {
    const [first, second, last] = [museumLight(0, 3), museumLight(1, 3), museumLight(2, 3)];
    expect([first.tone, second.tone, last.tone]).toEqual(["alarm", "alarm", "day"]);
    expect(second.alpha).toBeGreaterThan(first.alpha);
    expect(last.alpha).toBeLessThan(first.alpha);
  });

  it("opens with one rise and one settling, each over a second, ending at the stage's level", () => {
    const alphas = Array.from({ length: 35 }, (_, i) => alarmOpening(i * 100, 0.45, false).alpha);
    // The light changes direction once: up, then down to its level.
    const turns = alphas.slice(2).filter((alpha, i) => (alpha - alphas[i + 1]!) * (alphas[i + 1]! - alphas[i]!) < 0);
    expect(turns.length).toBeLessThanOrEqual(1);
    expect(ALARM_RISE_MS).toBeGreaterThanOrEqual(1000);
    expect(ALARM_OPENING_MS - ALARM_RISE_MS).toBeGreaterThanOrEqual(1000);
    expect(alarmOpening(ALARM_OPENING_MS, 0.45, false)).toEqual({ sweep: 1, alpha: 0.45 });
  });

  it("is only a still tint under reduced motion", () => {
    for (const at of [0, 400, ALARM_RISE_MS, ALARM_OPENING_MS])
      expect(alarmOpening(at, 0.45, true)).toEqual({ sweep: 1, alpha: 0.45 });
  });
});

describe("the labels", () => {
  /** A real Infiltrate the Museum: its setup puts the top card of the player's deck into The Collection. */
  async function museumGame(
    decks: readonly string[] = ["groot-protection"],
  ): Promise<{ game: GameState; card: InstanceId }> {
    const store = new SessionStore(new LocalEngineHost());
    await store.start({
      scenarioId: "infiltrate-the-museum",
      difficulty: "standard",
      players: decks.map((starterDeckId) => ({ starterDeckId })),
      seed: 2026,
    });
    for (let step = 0; step < 8 && store.state.legal?.actions.kind === "choice"; step++) {
      const { choice } = store.state.legal.actions;
      await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((option) => option.optionId));
    }
    const game = store.state.game!;
    return { game, card: game.scenarioAreas!["The Collection"]![0]! };
  }
  const changed = (game: GameState, card: InstanceId, change: object): GameState => ({
    ...game,
    instances: { ...game.instances, [card]: { ...game.instances[card]!, ...change } },
  });

  it("say whose a card is, and name nothing facedown", async () => {
    useEnglish();
    const { game, card } = await museumGame();
    const mine = exhibitLabel(game, card, 7);
    expect([mine.number, mine.loan, mine.source]).toEqual(["Exhibit No. 7", "On loan from Groot", "player"]);
    expect(mine.name.length).toBeGreaterThan(0);
    const encounter = exhibitLabel(changed(game, card, { ownerId: null }), card, 2);
    expect([encounter.loan, encounter.source]).toEqual(["An encounter card", "encounter"]);
    expect(exhibitLabel(changed(game, card, { faceup: false }), card, 3)).toEqual({
      number: "Exhibit No. 3",
      name: "A facedown card",
      loan: null,
      source: "facedown",
    });
  });

  it("count against the number that loses, in both languages", () => {
    useEnglish();
    expect(exhibitCountLine(3, 10)).toBe("3 of 10 cards on display. At 10, the players lose.");
    expect(exhibitCountLine(1, null)).toBe("1 card on display");
    useSpanish();
    expect(exhibitCountLine(3, 10)).toBe("3 de 10 cartas expuestas. Con 10, los jugadores pierden.");
    useEnglish();
  });

  it("names a card in the card language, and a facedown one not at all", async () => {
    const { game, card } = await museumGame();
    const english = exhibitLabel(game, card, 1).name;
    useSpanish();
    await loadCardNames("es", async () => ({ [game.instances[card]!.cardId]: "Nombre en español" }));
    expect(exhibitLabel(game, card, 1).name).toBe("Nombre en español");
    expect(exhibitLabel(changed(game, card, { faceup: false }), card, 1).name).not.toBe("Nombre en español");
    useEnglish();
    expect(exhibitLabel(game, card, 1).name).toBe(english);
  });

  it.each([
    [["groot-protection"], 5],
    [["groot-protection", "rocket-raccoon-aggression", "core-spider-man-justice"], 15],
    [["groot-protection", "rocket-raccoon-aggression", "core-spider-man-justice", "core-she-hulk-aggression"], 20],
  ] as const)("read the limit the scheme sets for %j", async (decks, limit) => {
    const { game } = await museumGame(decks);
    const area = scenarioAreaPanels(game, POOL_DEPS).find((panel) => panel.name === "The Collection")!;
    expect(area.limit).toBe(limit);
    expect(exhibitCountLine(area.count, area.limit)).toContain(`At ${limit}, the players lose.`);
  });
});
