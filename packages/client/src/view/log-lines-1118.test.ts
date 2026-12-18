/**
 * Issue #1118: in the reporter's Ebony Maw game, Hercules revealed Channeling Trance and the log then showed his whole
 * deck "discarded from the top of their deck", which read as the treachery milling it. The engine was right: Channeling
 * Trance took Fireball's last invocation counter, Fireball dealt 4 damage and defeated Hercules, and his elimination put
 * every card he owns in his discard pile (RRG 1.8 "Player Elimination", p. 34, step 4). The cleanup now has no line per
 * card; the "out of the game" line says the hand and deck went with him. This replays the reporter's game, then checks
 * the log reads each move's own reason (`cardMoved.why`), not the events around it: a mill in the same burst keeps its
 * line, and a hidden deck top among the cleanup moves (Magik's, `elimination-moves-1118.test.ts` in @mc/cards) does not
 * bring one back.
 */
import { readFileSync } from "node:fs";
import { shownLine } from "./log-words.js";
import { beforeAll, describe, expect, test } from "vitest";
import {
  applyCommands,
  type Command,
  type GameEvent,
  type GameState,
  type InstanceId,
  type PlayerId,
} from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { MemoryGameStorage } from "../engine/game-storage.js";
import { EngineSessionCore } from "../engine/session-core.js";
import { fullLogLines } from "./log-export.js";
import { appendEvents, emptyLog } from "./log-lines.js";
import { cardName } from "./names.js";

const replay = JSON.parse(readFileSync(new URL("./fixtures/issue-1118-replay.json", import.meta.url), "utf8")) as {
  readonly config: Parameters<EngineSessionCore["start"]>[0];
  readonly commands: readonly { readonly command: Command }[];
};

let end: GameState;
let p1: PlayerId;
let live: readonly string[];
let history: readonly GameEvent[];

beforeAll(async () => {
  const core = new EngineSessionCore({ storage: new MemoryGameStorage() });
  await core.start(replay.config);
  let state = core.save().initialState;
  p1 = state.players[0]!.playerId;
  let log = emptyLog();
  const events: GameEvent[] = [];
  for (const { command } of replay.commands) {
    const result = applyCommands(state, [command], POOL_DEPS);
    if (!result.ok) throw new Error(result.error.message);
    state = result.state;
    events.push(...result.events);
    // No line cap, so the checks below read the whole game as the folded log does.
    log = appendEvents(log, result.events, state, p1, POOL_DEPS, Number.POSITIVE_INFINITY);
  }
  end = state;
  live = log.lines.map(shownLine).map((line) => line.text);
  history = events;
}, 60_000);

const heroOf = (state: GameState): InstanceId => state.players[0]!.identity.instanceId;

const folded = (): string[] =>
  appendEvents(emptyLog(), history, end, p1, POOL_DEPS, Number.POSITIVE_INFINITY)
    .lines.map(shownLine)
    .map((line) => line.text);

describe("issue #1118: the reporter's game", () => {
  test("Fireball's last counter defeats Hercules, and the game is lost", () => {
    const trance = live.indexOf("You revealed Channeling Trance.");
    expect(trance).toBeGreaterThan(0);
    expect(live.slice(trance + 1, trance + 6)).toEqual([
      "Manipulation loses 1 invocation counter.",
      "Fireball loses 1 invocation counter.",
      "Fireball left play.",
      "Hercules took 4 damage from Fireball.",
      "Hercules was defeated.",
    ]);
    expect(end.outcome).toMatchObject({ result: "loss", reason: "allPlayersDefeated" });
  });

  test("the elimination's cleanup has no mill line per card, live or folded", () => {
    for (const lines of [live, folded()]) {
      expect(lines.filter((line) => line.includes("from the top of your deck"))).toEqual([]);
      expect(lines).toContain("You are out of the game, with your hand, deck and discard pile.");
    }
  });

  test("the exported log, read by no player, says it in the third person", () => {
    const lines = fullLogLines(history, end, POOL_DEPS).map((line) => line.text);
    expect(lines.filter((line) => line.includes("from the top of"))).toEqual([]);
    expect(lines).toContain("Hercules is out of the game, with their hand, deck and discard pile.");
  });

  test("every deck move of the cleanup says it is the elimination's", () => {
    const eliminated = history.findIndex((e) => e.type === "playerEliminated");
    const defeated = history.findIndex((e) => e.type === "characterDefeated" && e.instanceId === heroOf(end));
    const deckMoves = history
      .slice(defeated, eliminated)
      .filter((e) => e.type === "cardMoved" && e.from.kind === "deck" && e.to.kind === "discard");
    expect(deckMoves.length).toBeGreaterThan(0);
    expect(deckMoves.every((e) => e.type === "cardMoved" && e.why?.kind === "playerEliminated")).toBe(true);
  });
});

describe("issue #1118: the log reads the move's reason", () => {
  const millLine = (id: InstanceId, whose: "your" | "their") =>
    `${cardName(end, id)} is discarded from the top of ${whose} deck.`;
  const move = (id: InstanceId, eliminated = false): GameEvent => ({
    type: "cardMoved",
    instanceId: id,
    cardId: end.instances[id]!.cardId,
    from: { kind: "deck", playerId: p1 },
    to: { kind: "discard", playerId: p1 },
    ...(eliminated ? { why: { kind: "playerEliminated" as const } } : {}),
  });
  const textsOf = (events: readonly GameEvent[], viewer: PlayerId | null): string[] =>
    appendEvents(emptyLog(), events, end, viewer, POOL_DEPS)
      .lines.map(shownLine)
      .map((line) => line.text);

  test("a mill keeps its line, for its player and for everyone else", () => {
    const [a] = end.players[0]!.discard;
    expect(textsOf([move(a!)], p1)).toContain(millLine(a!, "your"));
    expect(textsOf([move(a!)], null)).toContain(millLine(a!, "their"));
  });

  test("a mill and then an elimination in one burst: only the mill has a line, whatever lands between the moves", () => {
    const [milled, b, c, d] = end.players[0]!.discard;
    const lines = textsOf(
      [
        move(milled!),
        move(b!, true),
        { type: "deckTopHidden", playerId: p1 },
        move(c!, true),
        { type: "deckTopHidden", playerId: p1 },
        move(d!, true),
        { type: "playerEliminated", playerId: p1 },
      ],
      p1,
    );
    expect(lines.filter((line) => line.includes("from the top of"))).toEqual([millLine(milled!, "your")]);
    expect(lines).toContain("You are out of the game, with your hand, deck and discard pile.");
  });
});
