import { describe, expect, test } from "vitest";
import { cardId } from "@mc/content";
import type { GameState } from "@mc/engine";
import { seedAosComposed, type AosRunStop } from "../campaign/dev-fixtures.js";
import {
  battlesOf,
  cards,
  clear,
  defeat,
  endRound,
  find,
  first,
  heroForm,
  hurt,
  number,
  patch,
  play,
  withLog,
  type Pick,
} from "./battle-story-testing.js";

/** Each evidence card offers its Setup for secrets, enough together to turn the whole Board: all refused. */
const refuse: Pick = ({ options }) => options.find((option) => option.label.startsWith("Do not "))?.optionId;
const { battle, opening, lines, told } = battlesOf<AosRunStop>("aos", seedAosComposed, refuse);
/** The same run with the Chief Tactical Officer recorded as turned in issue #3. */
const betrayed = battlesOf<AosRunStop>(
  "aos",
  (service, stop) => seedAosComposed(service, stop, { flipped: true }),
  refuse,
);
const main = (game: GameState) => game.mainScheme!.instanceId;
/** `amount` counters put on a card by hand, or taken off. */
const count = (game: GameState, id: string, counterType: string, amount: number) =>
  play(game, {
    type: "adjust",
    playerId: first(game).playerId,
    adjustment: { kind: "counters", instanceId: find(game, id).instanceId, counterType, amount },
  });

/** A round that moves on to the accusation and makes this one. */
const accuse = (game: GameState, combination: string) =>
  endRound(game, true, ({ prompt }) => (prompt.kind === "accuse" ? combination : undefined));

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
    const { state, events } = await betrayed.setup("afterIssue3");
    expect(events.some((event) => event.type === "cardFlippedToOtherFace")).toBe(true);
    expect(told("thunderbolts", [events], state)).not.toContain("bolts-board");
    // Another member turning before setup ends (an evidence card's secret, after mulligans) is news.
    const turnedNow = events.map((event) =>
      event.type === "cardFlippedToOtherFace" ? { ...event, to: cardId("50182b") } : event,
    );
    expect(told("thunderbolts", [turnedNow], state)).toContain("bolts-board");
    const next = count(state, "50182a", "secret", 4);
    expect(told("thunderbolts", [events, next.events], next.state)).toContain("bolts-board");
  }, 60_000);

  test("the embassy: the alarm, then the way in and the way out", async () => {
    const game = await battle("afterIssue1");
    expect(lines("batroc", hurt(game, "50086a", 40))).toContain("batroc-reset");
    const alarm = patch(game, find(game, "50090a").instanceId, { threat: 4 * game.players.length });
    expect(lines("batroc", play(alarm, { type: "changeForm", playerId: first(game).playerId }))).toEqual([
      "batroc-alert",
    ]);
    const inside = clear(heroForm(game), "50087a");
    expect(lines("batroc", inside)).toEqual(["batroc-locate"]);
    // Stage 2's first option moves on; the other, "Do not advance", looks for one more captive.
    const out = clear(inside.state, "50087a");
    // Stage 3 also turns Alert Level High.
    expect(lines("batroc", out)).toEqual(["batroc-extract", "batroc-alert"]);
  }, 60_000);

  test("a Holding Cell opens on whoever is inside", async () => {
    const game = await battle("afterIssue2");
    const cell = Object.values(game.instances).find(
      (each) => /^5010[5-8]a$/.test(each.cardId as string) && (each.counters?.["lock"] ?? 0) > 0,
    )!;
    // Two locks left, and M.O.D.O.K. brought to 0 hit points takes them off.
    const freed = hurt(patch(game, cell.instanceId, { counters: { lock: 2 } }), "50103a", 40);
    expect(lines("modok", freed)).toEqual(["modok-reset", cell.cardId === "50107a" ? "modok-garza" : "modok-freed"]);
  }, 60_000);

  test("Thunderbolts fall one by one, and Jolt is another matter", async () => {
    const game = await battle("afterIssue3");
    const at = (id: string) => ({ state: game, events: defeat("characterDefeated", id) });
    expect(lines("thunderbolts", at("50139"))).toEqual(["bolts-down"]);
    expect(lines("thunderbolts", at("50133"))).toEqual(["bolts-jolt"]);
  }, 60_000);

  test("Citizen V stands at 0 hit points, and heals rather than leave his team's fight", async () => {
    const game = await battle("afterIssue3");
    expect(lines("thunderbolts", hurt(game, "50129a", 40))).toEqual(["bolts-held"]);
    // Damage that leaves him some is no news.
    expect(lines("thunderbolts", hurt(game, "50129a", 3))).toEqual([]);
    expect(lines("thunderbolts", endRound(game))).toContain("bolts-heals");
  }, 60_000);

  test("Zemo is reset until the accusation; then the mole is named and he is unmasked", async () => {
    const game = await battle("afterIssue4");
    expect(find(game, "50167a").instanceId).toBe(main(game));
    expect(lines("baron-zemo", hurt(game, "50165a", 40))).toEqual(["zemo-reset"]);

    // Nobody is near turning, so a wrong accusation does not lose the game at once.
    const calm = ["50181a", "50182a", "50183a"].reduce(
      (state, id) => patch(state, find(state, id).instanceId, { counters: {} }),
      game,
    );
    const mole = calm.hiddenPiles!["aim"]!.join("+");
    const right = accuse(calm, mole);
    const wrong = accuse(calm, mole.replace("50190", "50188"));
    expect(right.events).toContainEqual(expect.objectContaining({ type: "moleIdentified", wrong: [] }));
    expect(wrong.events).toContainEqual(
      expect.objectContaining({ type: "moleIdentified", wrong: ["motive", "boardMember"] }),
    );
    const turned = right.events.filter((event) => event.type === "cardFlippedToOtherFace");
    expect(turned).toHaveLength(1);
    // The mole turns too, and is not told a second time.
    expect(told("baron-zemo", right.commands, right.state)).toEqual(["zemo-accusation", "zemo-unmasked"]);
    // The member accused by mistake takes 5 secrets and turns first, which is news of its own.
    expect(told("baron-zemo", wrong.commands, wrong.state)).toEqual(["zemo-board", "zemo-accusation", "zemo-unmasked"]);

    // A member who turns before any accusation is news, and so is one who turns after it.
    const later = [...right.commands.slice(0, -1), turned];
    expect(told("baron-zemo", later, right.state)).toEqual(["zemo-accusation", "zemo-unmasked", "zemo-board"]);
    expect(lines("baron-zemo", { state: game, events: turned })).toEqual(["zemo-board"]);
  }, 60_000);
});
