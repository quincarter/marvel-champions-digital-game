import { describe, expect, test } from "vitest";
import type { GameEvent, GameState } from "@mc/engine";
import { seedSmComposed, type SmRunStop } from "../campaign/dev-fixtures.js";
import {
  battlesOf,
  cards,
  clear,
  defeat,
  fill,
  find,
  first,
  heroForm,
  number,
  patch,
  play,
  withLog,
} from "./battle-story-testing.js";

const { battle, opening, lines } = battlesOf<SmRunStop>("sm", seedSmComposed);

/** Nothing engaged with anyone: Life-Size Decoy forbids thwarting side schemes, and a guard would take the attack. */
const noMinions = (game: GameState): GameState => ({
  ...game,
  players: game.players.map((seat) => ({
    ...seat,
    playArea: seat.playArea.filter((id) => !game.instances[id]!.engagedWith),
  })),
});

describe("Sinister Motives' battle lines", () => {
  test("Sandman: the opening explains the sand and the reputation; the crowd turns with the first counter", async () => {
    const game = await battle("fresh");
    expect(opening(game, "sandman")).toEqual(["sandman-opening", "sandman-reputation"]);
    const outcry = find(game, "27174a");
    const removed = [
      { type: "counterRemoved", instanceId: outcry.instanceId, counterType: "notoriety" } as unknown as GameEvent,
    ];
    expect(outcry.counters["notoriety"]).toBeGreaterThan(0);
    expect(lines("sandman", { state: game, events: removed })).toEqual(["sandman-outcry"]);
    for (const id of ["27176", "27177", "27178", "27179", "27180"])
      expect(lines("sandman", { state: game, events: defeat("schemeDefeated", id) })).toEqual(["sandman-service"]);
    expect(lines("sandman", { state: game, events: defeat("schemeDefeated", "27068") })).toEqual(["sandman-trap"]);
    expect(lines("sandman", { state: game, events: defeat("characterDefeated", "27128") })).toEqual(["sandman-rhino"]);
  }, 60_000);

  test("Venom: the bell is heard when it rings, not when it goes quiet", async () => {
    const game = await battle("afterIssue1");
    const plain = withLog(game, { osbornTech: cards() });
    expect(opening(plain, "venom")).toEqual(["venom-opening", "venom-opening-bell"]);
    const tech = withLog(game, { osbornTech: cards("27147") });
    expect(opening(tech, "venom")).toEqual(["venom-opening-tech", "venom-opening-bell"]);
    const bell = find(game, "27077a");
    // One chime short of 3 per player: the hero's real attack, its damage put on the tower, rings it.
    const hero = heroForm(patch(game, bell.instanceId, { counters: { chime: 3 * game.players.length - 1 } }));
    const attack = play(
      patch(noMinions(hero), first(hero).identity.instanceId, { exhausted: false, statuses: {} }),
      {
        type: "basicAttack",
        playerId: first(hero).playerId,
        attackerInstanceId: first(hero).identity.instanceId,
        targetInstanceId: hero.activeVillainId,
      },
      true,
    );
    expect(lines("venom", attack)).toEqual(["venom-bell"]);
    const quiet = [{ type: "cardFlipped", instanceId: bell.instanceId, flipped: false } as GameEvent];
    expect(lines("venom", { state: game, events: quiet })).toEqual([]);
    expect(lines("venom", { state: game, events: defeat("schemeDefeated", "27079") })).toEqual(["venom-guard"]);
    expect(lines("venom", { state: game, events: defeat("schemeDefeated", "27081") })).toEqual(["venom-tantrum"]);
  }, 60_000);

  test("Mysterio: Venom is the first player's ally, and stage 2 opens the second act", async () => {
    const game = await battle("afterIssue2");
    expect(find(game, "27190").controllerId).toBe(game.firstPlayerId);
    const unknown = withLog(game, { reputation: number(4) });
    expect(opening(unknown, "mysterio")).toEqual(["mysterio-opening", "mysterio-opening-venom"]);
    const famous = withLog(game, { reputation: number(5) });
    expect(opening(famous, "mysterio")).toEqual(["mysterio-opening-famous", "mysterio-opening-venom"]);
    expect(lines("mysterio", fill(game, find(game, "27087a").instanceId))).toContain("mysterio-edge");
    expect(lines("mysterio", { state: game, events: defeat("characterDefeated", "27091") })).toEqual([
      "mysterio-apparition",
    ]);
  }, 60_000);

  test("The Sinister Six: the nightmare that followed or did not, and the way out", async () => {
    const game = await battle("afterIssue3");
    const node = "sinister-six";
    expect(opening(withLog(game, { wakingNightmare: number(2) }), node)).toEqual([
      "six-opening-nightmare",
      "six-opening",
    ]);
    expect(opening(withLog(game, { wakingNightmare: number(0) }), node)).toEqual(["six-opening-awake", "six-opening"]);
    for (const id of ["27094", "27095", "27096", "27097", "27098", "27099"])
      expect(lines(node, { state: game, events: defeat("characterDefeated", id) }), id).toEqual(["six-down"]);
    expect(lines(node, { state: game, events: defeat("schemeDefeated", "27177") })).toEqual(["six-service"]);
    const barricade = lines(node, { state: game, events: defeat("schemeDefeated", "27107") });
    expect(barricade).toEqual(["six-barricade"]);
    expect(lines(node, fill(game, find(game, "27100a").instanceId))).toContain("six-beatdown");
    expect(lines(node, clear(noMinions(heroForm(game)), "27102a"))).toContain("six-chase");
  }, 60_000);

  test("Venom Goblin: who is still standing from issue #4", async () => {
    const game = await battle("afterIssue4");
    const node = "venom-goblin";
    const standing = withLog(game, { lastOnesStanding: cards("27094") });
    const clearRun = withLog(game, { lastOnesStanding: cards() });
    expect(opening(standing, node)).toEqual(["goblin-opening-standing", "goblin-opening"]);
    expect(opening(clearRun, node)).toEqual(["goblin-opening-clear", "goblin-opening"]);
    const again = defeat("characterDefeated", "27158");
    expect(lines(node, { state: standing, events: again })).toEqual(["goblin-old-friend"]);
    expect(lines(node, { state: clearRun, events: again })).toEqual([]);
    expect(lines(node, { state: game, events: defeat("schemeDefeated", "27124") })).toEqual(["goblin-mass"]);
    const infested = fill(game, game.mainScheme.instanceId);
    expect(lines(node, infested)).toEqual(["goblin-infested"]);
  }, 60_000);
});
