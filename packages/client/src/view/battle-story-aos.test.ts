import { describe, expect, test } from "vitest";
import { cardId } from "@mc/content";
import type { GameEvent, GameState } from "@mc/engine";
import { seedAosComposed, type AosRunStop } from "../campaign/dev-fixtures.js";
import {
  battlesOf,
  cards,
  clear,
  defeat,
  find,
  finish,
  first,
  heroForm,
  number,
  patch,
  play,
  withLog,
} from "./battle-story-testing.js";

const { battle, opening, lines, told } = battlesOf<AosRunStop>("aos", seedAosComposed);
/** The same run with the Chief Tactical Officer recorded as turned in issue #3. */
const betrayed = battlesOf<AosRunStop>("aos", (service, stop) => seedAosComposed(service, stop, { flipped: true }));
const main = (game: GameState) => game.mainScheme!.instanceId;
/** `amount` counters put on a card by hand, or taken off. */
const count = (game: GameState, id: string, counterType: string, amount: number) =>
  play(game, {
    type: "adjust",
    playerId: first(game).playerId,
    adjustment: { kind: "counters", instanceId: find(game, id).instanceId, counterType, amount },
  });

describe("Agents of S.H.I.E.L.D.'s battle lines", () => {
  test("each issue opens on what the campaign log recorded", async () => {
    expect(opening(await battle("fresh"), "black-widow")).toEqual(["widow-opening", "widow-opening-widow"]);

    const batroc = await battle("afterIssue1");
    expect(opening(withLog(batroc, { minionsAndSideSchemes: number(2) }), "batroc")).toEqual([
      "batroc-opening-loud",
      "batroc-opening",
    ]);
    expect(opening(withLog(batroc, { minionsAndSideSchemes: number(0) }), "batroc")).toEqual([
      "batroc-opening-quiet",
      "batroc-opening",
    ]);

    const modok = await battle("afterIssue2");
    expect(opening(withLog(modok, { rescuedCaptives: number(2) }), "modok")).toEqual([
      "modok-opening-captives",
      "modok-opening",
    ]);

    const bolts = await battle("afterIssue3");
    expect(opening(withLog(bolts, { evidence: cards("50185") }), "thunderbolts")).toEqual([
      "bolts-opening-evidence",
      "bolts-opening",
    ]);
    expect(opening(withLog(bolts, { evidence: cards() }), "thunderbolts")).toEqual([
      "bolts-opening-nothing",
      "bolts-opening",
    ]);

    const zemo = await battle("afterIssue4");
    expect(opening(withLog(zemo, { survivingThunderbolts: cards("50139") }), "baron-zemo")).toEqual([
      "zemo-opening-bolts",
      "zemo-opening",
    ]);
    expect(opening(withLog(zemo, { survivingThunderbolts: cards() }), "baron-zemo")).toEqual([
      "zemo-opening-alone",
      "zemo-opening",
    ]);
  }, 120_000);

  test("a Board Member's fourth secret turns them for good", async () => {
    const game = await battle("fresh");
    expect(lines("black-widow", count(game, "50182a", "secret", 4))).toEqual(["widow-board"]);
  }, 60_000);

  test("a Board Member who turned in an earlier issue is no news, and the next one is", async () => {
    const { state, events } = await betrayed.launch("afterIssue3");
    expect(events.some((event) => event.type === "cardFlippedToOtherFace")).toBe(true);
    const game = play(state, null);
    expect(told("thunderbolts", [events, game.events], game.state)).not.toContain("bolts-board");
    // Another member turning before setup ends (an evidence card's secret, after mulligans) is news.
    const turnedNow = events.map((event) =>
      event.type === "cardFlippedToOtherFace" ? { ...event, to: cardId("50182b") } : event,
    );
    expect(told("thunderbolts", [turnedNow], state)).toContain("bolts-board");
    const next = count(game.state, "50182a", "secret", 4);
    expect(told("thunderbolts", [events, game.events, next.events], next.state)).toContain("bolts-board");
  }, 60_000);

  test("the embassy: the alarm, then the way in and the way out", async () => {
    const game = await battle("afterIssue1");
    const alarm = patch(game, find(game, "50090a").instanceId, { threat: 4 * game.players.length });
    expect(lines("batroc", play(alarm, { type: "changeForm", playerId: first(game).playerId }))).toEqual([
      "batroc-alert",
    ]);
    const inside = clear(heroForm(game), "50087a");
    expect(lines("batroc", inside)).toEqual(["batroc-locate"]);
    // Stage 2's first option moves on; the other, "Do not advance", looks for one more captive.
    const out = clear(inside.state, "50087a", true);
    // Stage 3 also turns Alert Level High.
    expect(lines("batroc", out)).toEqual(["batroc-alert", "batroc-extract"]);
  }, 60_000);

  test("a Holding Cell opens on whoever is inside", async () => {
    const game = await battle("afterIssue2");
    const cell = Object.values(game.instances).find(
      (each) => /^5010[5-8]a$/.test(each.cardId as string) && (each.counters?.["lock"] ?? 0) > 0,
    )!;
    // Two locks left, and M.O.D.O.K. brought to 0 hit points takes them off.
    const villain = game.villains[0]!.instanceId;
    const freed = finish(patch(game, cell.instanceId, { counters: { lock: 2 } }), "damage", villain);
    expect(lines("modok", freed)).toEqual([cell.cardId === "50107a" ? "modok-garza" : "modok-freed"]);
  }, 60_000);

  test("Thunderbolts fall one by one, and Jolt is another matter", async () => {
    const game = await battle("afterIssue3");
    const at = (id: string) => ({ state: game, events: defeat("characterDefeated", id) });
    expect(lines("thunderbolts", at("50139"))).toEqual(["bolts-down"]);
    expect(lines("thunderbolts", at("50133"))).toEqual(["bolts-jolt"]);
  }, 60_000);

  test("the accusation is made, and Zemo is unmasked", async () => {
    const game = await battle("afterIssue4");
    expect(find(game, "50167a").instanceId).toBe(main(game));
    let state = game;
    const events: GameEvent[] = [];
    for (const { playerId } of game.players) {
      const ended = play(state, { type: "endTurn", playerId }, true);
      state = ended.state;
      events.push(...ended.events);
    }
    const advanced = { state, events };
    expect(lines("baron-zemo", advanced)).toEqual(expect.arrayContaining(["zemo-accusation", "zemo-unmasked"]));
  }, 60_000);
});
