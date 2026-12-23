/**
 * Issue #1340: the card names a log line prints are found so the log can link them to the card.
 */

import { activeVillain, cardOf } from "@mc/engine";
import { shownLine } from "./log-words.js";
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
    const line = log.lines.map(shownLine).find((l) => / attacks /.test(l.text))!;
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

  test("a card hidden again by the end of the command keeps its printed name's link, on its one face", () => {
    // A boost card turned faceup, then shuffled back into the deck in the same command: the line printed its name.
    const hidden = Object.keys(state.instances).find((id) => {
      const card = cardOf(state, id as InstanceId);
      return !faceVisible(state, id as InstanceId) && card?.type === "minion" && !("flipSide" in card);
    }) as InstanceId;
    expect(hidden).toBeDefined();
    const card = cardOf(state, hidden)!;
    const event = { type: "cardMoved", instanceId: hidden, cardId: card.id } as unknown as GameEvent;
    expect(cardMentionsOf(`${card.name} goes back into the deck.`, state, [event], 0)).toEqual([
      { start: 0, end: card.name.length, cardId: card.id },
    ]);
    // A line that does not print the name links nothing.
    expect(cardMentionsOf("A facedown card goes back into the deck.", state, [event], 0)).toEqual([]);
  });

  test("a hidden card with another face links nothing, even where its name is printed", () => {
    // A facedown card in the encounter deck, made a villain card (it has stages): its name may not open its faces.
    const hidden = Object.keys(state.instances).find((id) => !faceVisible(state, id as InstanceId)) as InstanceId;
    const villainCard = cardOf(state, villain)!;
    const instance = state.instances[hidden]!;
    const twoFaced = { ...state, instances: { ...state.instances, [hidden]: { ...instance, cardId: villainCard.id } } };
    expect(faceVisible(twoFaced, hidden)).toBe(false);
    // The event carries the card id beside the instance: that must not open the hidden card's faces either.
    const event = { type: "cardMoved", instanceId: hidden, cardId: villainCard.id } as unknown as GameEvent;
    expect(cardMentionsOf(`${villainCard.name} moves.`, twoFaced, [event], 0)).toEqual([]);
  });

  test("an identity links the face a line names, whichever is up now", () => {
    const identity = cardOf(state, identity1)! as { hero: { faceName: string }; alterEgo: { faceName: string } };
    const event = { type: "cardMoved", instanceId: identity1 } as unknown as GameEvent;
    const text = `${identity.alterEgo.faceName} becomes ${identity.hero.faceName}.`;
    const mentions = cardMentionsOf(text, state, [event], 0);
    expect(mentions.map((m) => [text.slice(m.start, m.end), (m.face as { kind: string }).kind])).toEqual([
      [identity.alterEgo.faceName, "alterEgo"],
      [identity.hero.faceName, "hero"],
    ]);
  });

  test("an event that carries a card's id beside its instance still links it, on the face it shows", () => {
    const rhino = cardOf(state, villain)!;
    const defeated = { type: "characterDefeated", instanceId: villain, cardId: rhino.id } as unknown as GameEvent;
    const [link] = cardMentionsOf("Rhino is defeated.", state, [defeated], 0);
    expect(link).toMatchObject({ start: 0, end: 5, cardId: rhino.id, face: { kind: "villainStage" } });
    const hero = cardOf(state, identity1)! as { id: string; alterEgo: { faceName: string } };
    const moved = { type: "cardMoved", instanceId: identity1, cardId: hero.id } as unknown as GameEvent;
    const text = `${hero.alterEgo.faceName} moves.`;
    expect(cardMentionsOf(text, state, [moved], 0)).toMatchObject([{ cardId: hero.id, face: { kind: "alterEgo" } }]);
  });

  test("a villain defeated and advanced in the same command links the stage the line names", () => {
    // Codex on #1344: the attack and defeat lines are worded from the state after the advance.
    const rhino = cardOf(state, villain)!;
    const at = activeVillain(state).stageIndex;
    const advanced = {
      ...state,
      villains: state.villains.map((v) => (v.instanceId === villain ? { ...v, stageIndex: at + 1 } : v)),
    } as GameState;
    const events = [
      { type: "characterDefeated", instanceId: villain, cardId: rhino.id },
      { type: "villainStageAdvanced", stageIndex: at + 1, instanceId: villain },
      { type: "cardMoved", instanceId: villain },
    ] as unknown as GameEvent[];
    const [before] = cardMentionsOf("Rhino is defeated.", advanced, events, 0);
    expect(before).toMatchObject({ cardId: rhino.id, face: { kind: "villainStage", stageIndex: at } });
    const [after] = cardMentionsOf("Rhino moves.", advanced, events, 2);
    expect(after).toMatchObject({ cardId: rhino.id, face: { kind: "villainStage", stageIndex: at + 1 } });
  });

  test("a main scheme that advanced later in the command links the stage it was at", () => {
    const scheme = state.mainScheme.instanceId;
    const card = cardOf(state, scheme)!;
    const moved = { type: "cardMoved", instanceId: scheme, cardId: card.id } as unknown as GameEvent;
    const text = `${card.name} gains threat.`;
    expect(cardMentionsOf(text, state, [moved], 0)).toMatchObject([{ cardId: card.id }]);
    const mentionBefore = (advance: object) => {
      const advanced = { type: "mainSchemeAdvanced", ...advance } as unknown as GameEvent;
      return cardMentionsOf(text, state, [moved, advanced], 0)[0]?.face;
    };
    expect(mentionBefore({ stageIndex: 1 })).toEqual({ kind: "mainSchemeStage", stageIndex: 0, side: "B" });
    // A scheme that skipped stages says which it left (Kang's stage 3).
    expect(mentionBefore({ stageIndex: 5, fromStageIndex: 2 })).toMatchObject({ stageIndex: 2 });
  });

  test("a long history rebuilt at once finds names for the kept lines only, in about linear time", () => {
    // Codex on #1344: a resumed game words its whole saved history in one call.
    const formChange = { type: "formChanged", playerId: p1, to: "hero" } as unknown as GameEvent;
    const events = Array.from({ length: 5_000 }, (_, i) => (i % 40 === 39 ? formChange : attack()));
    const plainStarted = performance.now();
    appendEvents(emptyLog(), events, state, p1, POOL_DEPS, 400, false);
    const plain = performance.now() - plainStarted;
    const started = performance.now();
    const log = appendEvents(emptyLog(), events, state, p1, POOL_DEPS);
    const took = performance.now() - started;
    expect(log.lines.length).toBe(400);
    expect(log.lines.map(shownLine).some((line) => (line.cards?.length ?? 0) > 0)).toBe(true);
    // Finding names for 400 kept lines costs little next to wording 5,000 events; quadratic work cost many times it.
    expect(took).toBeLessThan(plain * 2 + 1_000);
  });

  test("a bare id of a card with stages (a replaced villain's old card) stays plain: it says no face", () => {
    const rhino = cardOf(state, villain)!;
    const replaced = { type: "villainReplaced", fromCardId: rhino.id, toCardId: rhino.id } as unknown as GameEvent;
    expect(cardMentionsOf("Rhino is replaced.", state, [replaced], 0)).toEqual([]);
  });

  test("a name two different cards answer to stays plain", () => {
    const byName = new Map<string, string[]>();
    for (const card of Object.values(state.cardPool)) {
      if (card.type === "hero_identity" || card.type === "villain" || card.type === "main_scheme") continue;
      byName.set(card.name, [...(byName.get(card.name) ?? []), card.id]);
    }
    const [name, ids] = [...byName].find(([n, list]) => n.length >= 3 && new Set(list).size > 1) ?? [];
    expect(name).toBeDefined();
    if (!name || !ids) return;
    const event = { type: "x", a: ids[0], b: ids.find((id) => id !== ids[0]) } as unknown as GameEvent;
    expect(cardMentionsOf(`${name} is here.`, state, [event], 0)).toEqual([]);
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
    for (const line of log.lines.map(shownLine)) expect(line.cards).toBeUndefined();
  });
});
