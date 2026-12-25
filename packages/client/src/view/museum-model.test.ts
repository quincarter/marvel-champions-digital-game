import type { GameEvent, GameState, InstanceId, ZoneId } from "@mc/engine";
import { describe, expect, it } from "vitest";
import { LocalEngineHost } from "../engine/local-host.js";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import { SessionStore } from "../store/session-store.js";
import {
  ALARM_OPENING_MS,
  ALARM_RISE_MS,
  alarmOpening,
  ExhibitLedger,
  exhibitReturns,
  exhibitCountLine,
  exhibitLabel,
  hasAlarm,
  inMuseum,
  museumLight,
} from "./museum-model.js";

const AREA = { kind: "scenarioArea", name: "The Collection" } as ZoneId;
const DISCARD = { kind: "encounterDiscard" } as ZoneId;
const id = (name: string): InstanceId => name as InstanceId;
const move = (name: string, from: ZoneId, to: ZoneId): GameEvent =>
  ({ type: "cardMoved", instanceId: id(name), cardId: "x", from, to }) as GameEvent;
const into = (name: string): GameEvent => move(name, DISCARD, AREA);
const out = (name: string): GameEvent => move(name, AREA, DISCARD);

const observe = (
  ledger: ExhibitLedger,
  version: number,
  events: readonly GameEvent[],
  shown: readonly string[],
  history: readonly GameEvent[] = [],
  game = "g",
): void => ledger.observe({ game, version, events, history, shown: shown.map(id) });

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

describe("exhibit numbers", () => {
  it("number cards as they arrive and keep the numbers when one leaves", () => {
    const ledger = new ExhibitLedger();
    observe(ledger, 1, [into("a"), into("b")], ["a", "b"]);
    observe(ledger, 2, [into("c")], ["a", "b", "c"]);
    observe(ledger, 3, [out("a")], ["b", "c"]);
    expect([ledger.numberOf(id("b")), ledger.numberOf(id("c"))]).toEqual([2, 3]);
    observe(ledger, 4, [into("a")], ["b", "c", "a"]);
    expect(ledger.numberOf(id("a"))).toBe(4);
  });

  it("strike out what an undo takes back", () => {
    const ledger = new ExhibitLedger();
    observe(ledger, 1, [into("a")], ["a"]);
    observe(ledger, 2, [into("b")], ["a", "b"]);
    observe(ledger, 1, [], ["a"]);
    observe(ledger, 2, [into("c")], ["a", "c"]);
    expect([ledger.numberOf(id("a")), ledger.numberOf(id("c")), ledger.numberOf(id("b"))]).toEqual([1, 2, null]);
  });

  it("come out the same from a resumed game's history", () => {
    const ledger = new ExhibitLedger();
    observe(ledger, 3, [], ["b"], [into("a"), into("b"), out("a")]);
    expect(ledger.numberOf(id("b"))).toBe(2);
  });

  it("start over in another game, and number a card no event told of", () => {
    const ledger = new ExhibitLedger();
    observe(ledger, 1, [into("a")], ["a"]);
    observe(ledger, 0, [], ["z"], [], "other");
    expect([ledger.numberOf(id("a")), ledger.numberOf(id("z"))]).toEqual([null, 1]);
  });

  it("tell a card that came back out", () => {
    expect(exhibitReturns([into("a"), out("b")])).toEqual(["b"]);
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
  async function museumGame(): Promise<{ game: GameState; card: InstanceId }> {
    const store = new SessionStore(new LocalEngineHost());
    await store.start({
      scenarioId: "infiltrate-the-museum",
      difficulty: "standard",
      players: [{ starterDeckId: "groot-protection" }],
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
    expect([encounter.loan, encounter.source]).toEqual(["Found in the encounter deck", "encounter"]);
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
});
