/**
 * Issue #1340: the card names a log line prints are found so the log can link them to the card.
 */

import { activeVillain, cardOf } from "@mc/engine";
import { beforeAll, describe, expect, test } from "vitest";
import type { GameEvent, GameState, InstanceId, PlayerId } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";
import { cardMentionsOf } from "./log-card-mentions.js";
import { faceVisible } from "./visibility.js";
import { appendEvents, emptyLog } from "./log-lines.js";

let state: GameState;
let p1: PlayerId;
let villain: InstanceId;
let identity1: InstanceId;

beforeAll(async () => {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({
    scenarioId: "rhino",
    difficulty: "standard",
    players: [{ starterDeckId: "core-spider-man-justice" }],
    seed: 3,
  });
  state = store.state.game!;
  p1 = state.players[0]!.playerId;
  villain = activeVillain(state).instanceId;
  identity1 = state.players[0]!.identity.instanceId;
}, 30_000);

/** Read once the game is up: the ids come from `beforeAll`. */
const attack = (): GameEvent =>
  ({
    type: "triggerEvent",
    phase: "initiated",
    event: {
      kind: "enemyAttack",
      enemyInstanceId: villain,
      attackedPlayerId: p1,
      targetPlayerId: p1,
      targetInstanceId: identity1,
    },
  }) as GameEvent;

const linked = (text: string, mentions: readonly { start: number; end: number }[]): string[] =>
  mentions.map((m) => text.slice(m.start, m.end));

describe("log card mentions", () => {
  test("an attack line links the villain, on the stage it is at", () => {
    const log = appendEvents(emptyLog(), [attack()], state, p1, POOL_DEPS);
    const line = log.lines.find((l) => / attacks /.test(l.text))!;
    expect(line).toBeDefined();
    expect(linked(line.text, line.cards ?? [])).toContain("Rhino");
    const rhino = line.cards!.find((m) => line.text.slice(m.start, m.end) === "Rhino")!;
    expect(rhino.cardId).toBe(cardOf(state, villain)!.id);
    expect(rhino.face).toMatchObject({ kind: "villainStage" });
  });

  test("a name inside a longer word is not linked", () => {
    expect(cardMentionsOf("Rhinoceros charges.", state, [attack()], 0)).toEqual([]);
    expect(linked("Rhino charges.", cardMentionsOf("Rhino charges.", state, [attack()], 0))).toEqual(["Rhino"]);
  });

  test("a card the table may not see links nothing, even where its name is printed", () => {
    const hidden = Object.keys(state.instances).find((id) => !faceVisible(state, id as InstanceId)) as InstanceId;
    expect(hidden).toBeDefined();
    const name = cardOf(state, hidden)!.name;
    // Events carry the moved card's id beside its instance: that must not link the hidden front either.
    const event = { type: "cardMoved", instanceId: hidden, cardId: cardOf(state, hidden)!.id } as unknown as GameEvent;
    expect(cardMentionsOf(`${name} moves.`, state, [event], 0)).toEqual([]);
  });

  test("the cards of the events just before a line are linked too, the line's own first", () => {
    const own = { type: "cardMoved", instanceId: identity1 } as unknown as GameEvent;
    const hero = cardOf(state, identity1)!;
    const text = `Rhino hits ${hero.name}.`;
    const mentions = cardMentionsOf(text, state, [attack(), own], 1);
    expect(linked(text, mentions)).toEqual(expect.arrayContaining(["Rhino"]));
    expect(mentions.every((m, at) => at === 0 || m.start >= mentions[at - 1]!.end)).toBe(true);
  });

  test("a line that names no card carries no links", () => {
    const log = appendEvents(emptyLog(), [{ type: "roundStarted", round: 2 } as GameEvent], state, p1, POOL_DEPS);
    for (const line of log.lines) expect(line.cards).toBeUndefined();
  });
});
