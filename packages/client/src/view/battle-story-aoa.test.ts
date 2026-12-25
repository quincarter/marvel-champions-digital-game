import { describe, expect, test } from "vitest";
import { AOA_MISSIONS } from "@mc/cards";
import { abilityId } from "@mc/content";
import { applyCommand, remainingHitPoints, type GameEvent, type GameState, type LogValue } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { seedAoaComposed, type AoaRunStop } from "../campaign/dev-fixtures.js";
import {
  battlesOf,
  defeat,
  fill,
  find,
  finish,
  first,
  heroForm,
  patch,
  play,
  withLog,
  type Played,
} from "./battle-story-testing.js";

const { battle, opening, lines, told } = battlesOf<AoaRunStop>("aoa", seedAoaComposed);
const flag = (value: boolean): LogValue => ({ kind: "flag", value });
const choice = (option: string): LogValue => ({ kind: "choice", option });

const missionNow = (game: GameState) =>
  Object.values(game.instances).find((instance) => /^45(16[6-9]|170)a$/.test(instance.cardId as string))!;
/** Mission Team's own attempt, with nobody at the mission to help. */
const attempt = (game: GameState): Pick<Played, "state" | "events"> => {
  const { playerId } = first(game);
  const asked = applyCommand(
    game,
    {
      type: "useAbility",
      playerId,
      cardInstanceId: find(game, "45171a").instanceId,
      abilityId: abilityId("45171a.mission-team-action"),
      payment: [],
    },
    POOL_DEPS,
  );
  if (!asked.ok) throw new Error(JSON.stringify(asked.error));
  const choice = asked.state.pendingChoice!;
  // The second of its two options is the attempt.
  const done = play(asked.state, {
    type: "resolveChoice",
    playerId,
    choiceId: choice.choiceId,
    selectedOptionIds: [choice.options[1]!.optionId],
  });
  return { state: done.state, events: [...asked.events, ...done.events] };
};
describe("Age of Apocalypse's battle lines", () => {
  test("each issue opens on its own mission, and remembers how the last one went", async () => {
    const unus = await battle("fresh");
    for (const { id, name } of AOA_MISSIONS)
      expect(opening(withLog(unus, { currentMission: choice(name) }), "unus")).toEqual(["unus-opening", `unus-${id}`]);
    const later = [
      ["afterIssue1", "four-horsemen", "horsemen"],
      ["afterIssue2", "apocalypse", "apocalypse"],
      ["afterIssue3", "dark-beast", "beast"],
      ["afterIssue4", "en-sabah-nur", "nur"],
    ] as const;
    for (const [stop, node, prefix] of later) {
      const game = await battle(stop);
      const own = opening(game, node);
      expect(own.slice(0, 2)).toEqual([`${prefix}-last-won`, `${prefix}-opening`]);
      expect(own).toHaveLength(3);
      expect(opening(withLog(game, { missionDefeated: flag(false) }), node)[0]).toBe(`${prefix}-last-lost`);
    }
  }, 120_000);

  test("a mission out of attempts is lost, and one defeated is won: never both", async () => {
    const game = heroForm(await battle("fresh"));
    const mission = missionNow(game);
    const row = AOA_MISSIONS.find((each) => each.cardId === mission.cardId)!;
    const last = attempt(patch(game, mission.instanceId, { counters: { attempt: 3 } }));
    expect(lines("unus", last)).toEqual([`unus-${row.id}-lost`]);
    const overseer = Object.values(game.instances).find((each) => /^45(179|18[0-3])a$/.test(each.cardId as string))!;
    const cleared = finish(game, "damage", overseer.instanceId);
    expect(lines("unus", cleared)).toEqual(["unus-overseer"]);
    // One last attempt that beats the Overseer and still fails says only that the mission is lost.
    const both = { state: last.state, events: [...cleared.events, ...last.events] };
    expect(lines("unus", both)).toEqual([`unus-${row.id}-lost`]);
    const won = finish(cleared.state, "threat", mission.instanceId);
    expect(lines("unus", won)).toEqual([`unus-${row.id}-won`]);
    // An ability that answers an ally leaving play (Web of Life and Destiny) splits the defeat from the turning over.
    const turned = won.events.findIndex((event) => event.type === "cardFlippedToOtherFace");
    expect(turned).toBeGreaterThan(0);
    const split = [[], won.events.slice(0, turned), won.events.slice(turned)];
    const ids = told("unus", split, won.state);
    expect(ids).toContain(`unus-${row.id}-won`);
    expect(ids).not.toContain(`unus-${row.id}-lost`);
  }, 60_000);

  test("Golden Horse finds its rider", async () => {
    const game = await battle("afterIssue1");
    const horse = find(game, "45090").instanceId;
    // Dealt to the first player, to be revealed this villain phase.
    let state: GameState = {
      ...game,
      players: game.players.map((seat, at) => (at === 0 ? { ...seat, dealtEncounter: [horse] } : seat)),
      encounterDecks: Object.fromEntries(
        Object.entries(game.encounterDecks).map(([id, each]) => [
          id,
          { ...each, deck: each.deck.filter((card) => card !== horse) },
        ]),
      ),
    };
    const events: GameEvent[] = [];
    for (const { playerId } of game.players) {
      const ended = play(state, { type: "endTurn", playerId });
      state = ended.state;
      events.push(...ended.events);
    }
    expect(lines("four-horsemen", { state, events })).toContain("horsemen-horse");
  }, 60_000);

  test("a Horseman at 0 hit points stays up while another stands", async () => {
    const game = await battle("afterIssue1");
    const horseman = game.activeVillainId;
    expect(lines("four-horsemen", finish(game, "damage", horseman))).toEqual(["horsemen-held"]);
    // Brought to exactly 0, with no damage past it.
    const left = remainingHitPoints(game, horseman, POOL_DEPS)!;
    const exact = { kind: "damage", instanceId: horseman, amount: left } as const;
    const { playerId } = first(game);
    expect(lines("four-horsemen", play(game, { type: "adjust", playerId, adjustment: exact }))).toEqual([
      "horsemen-held",
    ]);
  }, 60_000);

  test("Apocalypse's side schemes fall in turn, and the last one leaves him mortal", async () => {
    const game = await battle("afterIssue2");
    expect(lines("apocalypse", finish(game, "damage", game.activeVillainId))).toEqual(["apocalypse-reset"]);
    const at = (id: string) => ({ state: game, events: defeat("schemeDefeated", id) });
    expect(lines("apocalypse", at("45104a"))).toEqual(["apocalypse-heart"]);
    expect(lines("apocalypse", at("45104b"))).toEqual([]);
    expect(lines("apocalypse", at("45105a"))).toEqual(["apocalypse-unworthy"]);
  }, 60_000);

  test("En Sabah Nur's pyramid fills and his second stage arrives", async () => {
    const game = await battle("afterIssue4");
    expect(lines("en-sabah-nur", fill(game, game.mainScheme!.instanceId))).toContain("nur-rise");
    // Three power counters on the scheme, and the villain phase adds the fourth: a real Superpower, a real new form.
    let state = patch(game, game.mainScheme!.instanceId, { counters: { power: 3 } });
    const events: GameEvent[] = [];
    for (const { playerId } of game.players) {
      const ended = play(state, { type: "endTurn", playerId });
      state = ended.state;
      events.push(...ended.events);
    }
    const forms = events.flatMap((event) => (event.type === "villainFlipped" ? [event.to] : []));
    expect(forms.length).toBeGreaterThan(0);
    const told = lines("en-sabah-nur", { state, events });
    expect(told.includes("nur-cyberpath")).toBe(forms.includes("B"));
    expect(told.includes("nur-giant")).toBe(forms.includes("C"));
    const side = (to: string) => ({ state: game, events: [{ type: "villainFlipped", to } as unknown as GameEvent] });
    expect(lines("en-sabah-nur", side("B"))).toEqual(["nur-cyberpath"]);
    expect(lines("en-sabah-nur", side("C"))).toEqual(["nur-giant"]);
    expect(lines("en-sabah-nur", side("A"))).toEqual([]);
  }, 60_000);
});
