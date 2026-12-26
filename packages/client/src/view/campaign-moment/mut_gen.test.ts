/** The wanted wall against real Mutant Genesis logs: only what each log says. */
import { beforeAll, describe, expect, it } from "vitest";
import { campaignDefinitionOf } from "@mc/cards";
import type { CampaignLog } from "@mc/engine";
import { POOL_CARDS } from "../../content/pool.js";
import { briefingMomentOf } from "./briefing-moment.js";
import type { WantedMomentModel } from "./briefing-moment.types.js";
import { flag, list, newRun, play } from "./run-log.test-helper.js";

const names = new Map(POOL_CARDS.map((card) => [card.id as string, card.name]));
const wall = (log: CampaignLog, team: readonly string[] = ["Colossus"]): WantedMomentModel | null =>
  briefingMomentOf({
    record: log,
    nodeId: log.position.nextNodeId as string,
    heroes: team.map((hero) => ({ name: hero, cardId: hero, identity: hero, face: null })),
    reducedMotion: false,
    cardName: (id) => names.get(id) ?? id,
    cardPicture: () => ({ src: null }),
  }) as WantedMomentModel | null;
const states = (model: WantedMomentModel) =>
  Object.fromEntries(model.posters.map((p) => [p.name, `${p.state}${p.news ? `+${p.news}` : ""}`]));

const DEF = campaignDefinitionOf("mut_gen")!;

describe("the wanted wall", () => {
  let fresh: CampaignLog;
  let afterOne: CampaignLog;
  let afterTwo: CampaignLog;
  let afterThree: CampaignLog;
  let lostThree: CampaignLog;
  beforeAll(() => {
    fresh = newRun(DEF, ["colossus", "shadowcat"]);
    afterOne = play(DEF, fresh, "won");
    afterTwo = play(DEF, afterOne, "won", [
      ["mc32.s2.victory.jubilee", "jubilee", flag(true)],
      ["mc32.s2.victory.captives", "captives", list("32089", "32091")],
    ]);
    lostThree = play(DEF, afterTwo, "lost");
    afterThree = play(DEF, afterTwo, "won", [
      ["mc32.s3.victory.jubilee", "jubilee", flag(false)],
      ["mc32.s3.victory.held-allies", "heldAllies", list("32089")],
    ]);
  });

  it("shows nothing before Project Wideawake is won", () => {
    expect(wall(fresh)).toBeNull();
    expect(wall(afterOne)).toBeNull();
  });

  it("puts up the five mutants as the log has them the first time, freed ones torn and the rest stamped", () => {
    const m = wall(afterTwo)!;
    expect(states(m)).toEqual({
      Jubilee: "large+torn",
      Rictor: "large+torn",
      "Boom Boom": "missing+stamp",
      Cannonball: "large+torn",
      Wolfsbane: "missing+stamp",
    });
    expect(m.summary).toBe("At large: 3. Missing: 2.");
    expect(m.notes).toEqual([
      "Jubilee starts this mission in play. (MC32 p. 12)",
      "Each may be shuffled into a player's deck: Rictor and Cannonball. (MC32 p. 12)",
    ]);
    expect(wall(lostThree)!.posters).toEqual(m.posters);
  });

  it("stamps only what the last mission changed, and keeps a held ally out of the campaign", () => {
    const m = wall(afterThree)!;
    expect(states(m)).toEqual({
      Jubilee: "missing+stamp",
      Rictor: "taken+stamp",
      "Boom Boom": "missing",
      Cannonball: "large",
      Wolfsbane: "missing",
    });
    // Only a mutant the log records as held is "taken".
    expect(m.summary).toBe("At large: 1. Taken: 1. Missing: 3.");
    expect(m.notes).toEqual([
      "May be shuffled into a player's deck: Cannonball. (MC32 p. 16)",
      "Out of the campaign, held at the end of issue #3: Rictor. (MC32 p. 12)",
    ]);
  });

  it("leaves a mutant who is one of the heroes off the posters and out of the notes and counts", () => {
    const m = wall(afterTwo, ["Jubilee", "Colossus"])!;
    expect(m.posters.map((poster) => poster.name)).toEqual(["Rictor", "Boom Boom", "Cannonball", "Wolfsbane"]);
    expect(m.summary).toBe("At large: 2. Missing: 2.");
    expect(m.notes.join(" ")).not.toContain("Jubilee");
    expect(m.pictureLabel).not.toContain("Jubilee, ");
    expect(wall(afterTwo, ["Cannonball"])!.posters.map((poster) => poster.name)).not.toContain("Cannonball");
  });

  it("names a held ally once, however many of that name the players lost", () => {
    const byName = new Map<string, string[]>();
    for (const card of POOL_CARDS)
      if (card.type === "ally") byName.set(card.name, [...(byName.get(card.name) ?? []), card.id as string]);
    const [name, ids] = [...byName].find(([, found]) => found.length > 1)!;
    const log = play(DEF, afterTwo, "won", [["mc32.s3.victory.held-allies", "heldAllies", list(ids[0]!, ids[1]!)]]);
    expect(wall(log)!.notes.at(-1)).toBe(`Out of the campaign, held at the end of issue #3: ${name}. (MC32 p. 12)`);
  });
});
