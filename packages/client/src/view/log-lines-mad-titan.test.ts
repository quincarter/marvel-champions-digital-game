/**
 * The Mad Titan's Shadow's log lines, played for real: an Infinity Stone put into play from its deck (Thanos), what a
 * player chose as Sanctuary was defeated, and a Tower Defense villain at no hit points that cannot be defeated yet.
 */
import type { GameEvent, GameState, InstanceId, PlayerId } from "@mc/engine";
import { beforeAll, describe, expect, test } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { inLanguage } from "../i18n/translate.js";
import { SessionStore } from "../store/session-store.js";
import { appendEvents, emptyLog } from "./log-lines.js";
import { shownLine } from "./log-words.js";
import { tableLogOf, type LogRow } from "./table-log.js";

const gameAt = async (scenarioId: string): Promise<GameState> => {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({
    scenarioId,
    difficulty: "standard",
    players: [{ starterDeckId: "core-spider-man-justice" }],
    seed: 3,
  });
  return store.state.game!;
};

const lines = (events: readonly GameEvent[], state: GameState, me: PlayerId): string[] =>
  appendEvents(emptyLog(), events, state, me, POOL_DEPS)
    .lines.map(shownLine)
    .map((line) => line.text);
/** The same on the new tables' log, the newest first. */
const rows = (events: readonly GameEvent[], state: GameState, me: PlayerId): readonly LogRow[] =>
  tableLogOf(appendEvents(emptyLog(), events, state, me, POOL_DEPS)).flatMap((group) => group.rows);
const idOf = (state: GameState, cardId: string): InstanceId =>
  (Object.keys(state.instances) as InstanceId[]).find((id) => state.instances[id]!.cardId === cardId)!;

describe("Thanos", () => {
  let state: GameState;
  let me: PlayerId;
  beforeAll(async () => {
    state = await gameAt("thanos");
    me = state.players[0]!.playerId;
  }, 60_000);

  const stoneEnters = (): GameEvent => ({
    type: "cardMoved",
    instanceId: idOf(state, "21130"),
    cardId: state.instances[idOf(state, "21130")]!.cardId,
    from: { kind: "scenarioDeck", name: "Infinity Stone" },
    to: { kind: "villainArea" },
    why: { kind: "putIntoPlay" },
  });

  test("a Stone put into play is named, with what sets it off", () => {
    expect(lines([stoneEnters()], state, me)).toEqual([
      "Mind Stone enters play. Infinity Gauntlet uses it after its villain activates.",
    ]);
    const spanish = inLanguage("es", () => lines([stoneEnters()], state, me));
    expect(rows([stoneEnters()], state, me)).toMatchObject([{ picture: { cardId: "21130" }, kinds: ["cards"] }]);
    expect(spanish).toHaveLength(1);
    expect(spanish[0]).toMatch(/entra en juego\. .+ la usará después de que se active su villano\.$/);
  });

  test("Sanctuary's defeat says what the player chose, 'Spend none' included", () => {
    const chose = (label: string, index: number): GameEvent => ({
      type: "optionChosen",
      label,
      index,
      askedBy: { playerId: me, sourceInstanceId: idOf(state, "21116") },
    });
    expect(lines([chose("Spend none", 0)], state, me)).toEqual(["Sanctuary: you chose “Spend none”."]);
    expect(rows([chose("Spend none", 0)], state, me)).toMatchObject([
      { text: "Sanctuary: you chose “Spend none”", picture: { cardId: "21116" }, kinds: ["cards"] },
    ]);
    expect(lines([chose("Spend 2 [physical]", 2)], state, me)[0]).toMatch(/^Sanctuary: you chose “Spend 2 .+”\.$/);
  });

  test("an option another kind of card asked about gets no line", () => {
    const event: GameEvent = {
      type: "optionChosen",
      label: "Spend none",
      index: 0,
      askedBy: { playerId: me, sourceInstanceId: state.players[0]!.identity.instanceId },
    };
    expect(lines([event], state, me)).toEqual([]);
  });
});

describe("Tower Defense", () => {
  test("a villain at no hit points says it can't be defeated yet, once, and not when both are at 0", async () => {
    const state = await gameAt("tower-defense");
    const me = state.players[0]!.playerId;
    const [first, second] = state.villains.map((v) => v.instanceId) as [InstanceId, InstanceId];
    const downed = (...ids: InstanceId[]): GameState => ({
      ...state,
      instances: {
        ...state.instances,
        ...Object.fromEntries(ids.map((id) => [id, { ...state.instances[id]!, damage: 99 }])),
      },
    });
    const hit = (id: InstanceId): GameEvent => ({
      type: "damageDealt",
      targetInstanceId: id,
      amount: 2,
      sourceInstanceId: null,
    });
    const held = /has no hit points left, but can't be defeated yet\.$/;
    const two = lines([hit(first), hit(first)], downed(first), me);
    expect(two.filter((line) => held.test(line))).toHaveLength(1);
    expect(two.at(-1)).toMatch(held);
    const shown = rows([hit(first), hit(first)], downed(first), me);
    expect(shown.map((row) => row.amount?.text)).toEqual(["-2", "-2"]);
    expect(shown.map((row) => /[^.]\. .+ has no hit points left, but can't be defeated yet$/.test(row.text))).toEqual([
      true,
      false,
    ]);
    // The last hit points lost to a hero's Retaliate, while the villain attacks.
    const retaliate: GameEvent = {
      type: "damageDealt",
      targetInstanceId: first,
      amount: 1,
      sourceInstanceId: state.players[0]!.identity.instanceId,
      retaliate: true,
    };
    expect(lines([retaliate], downed(first), me).filter((line) => held.test(line))).toHaveLength(1);
    expect(lines([hit(first)], state, me).filter((line) => held.test(line))).toEqual([]);
    expect(lines([hit(first)], downed(first, second), me).filter((line) => held.test(line))).toEqual([]);
  }, 60_000);
});
