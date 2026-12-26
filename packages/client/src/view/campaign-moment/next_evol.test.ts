/** Hope's photograph against real NeXt Evolution logs: only what each log says. */
import { beforeAll, describe, expect, it } from "vitest";
import { NEXT_EVOL_CAMPAIGN_DEFINITION as DEF } from "@mc/cards";
import type { CampaignLog } from "@mc/engine";
import { POOL_CARDS } from "../../content/pool.js";
import { briefingMomentOf } from "./briefing-moment.js";
import type { PhotographMomentModel } from "./briefing-moment.types.js";
import { count, newRun, play } from "./run-log.test-helper.js";

const names = new Map(POOL_CARDS.map((card) => [card.id as string, card.name]));
const photo = (log: CampaignLog): PhotographMomentModel | null =>
  briefingMomentOf({
    record: log,
    nodeId: log.position.nextNodeId as string,
    heroes: [],
    reducedMotion: false,
    cardName: (id) => names.get(id) ?? id,
    cardPicture: () => ({ src: null }),
  }) as PhotographMomentModel | null;

describe("Hope's photograph", () => {
  let fresh: CampaignLog;
  let two: CampaignLog;
  let three: CampaignLog;
  let four: CampaignLog;
  let five: CampaignLog;
  beforeAll(() => {
    fresh = newRun(DEF, ["cable", "domino"]);
    two = play(DEF, fresh, "won", [["mc40.s1.victory.morlocks", "morlocksSaved", count(3)]]);
    three = play(DEF, two, "won");
    four = play(DEF, three, "won", [["mc40.s3.victory.hope", "hopeDamage3", count(1)]]);
    five = play(DEF, four, "won", [["mc40.s4.victory.hope", "hopeDamage4", count(2)]]);
  });

  it("shows nothing before Morlock Siege is won", () => expect(photo(fresh)).toBeNull());

  it("writes the Morlocks saved and leaves the print unscratched until Hope's damage is recorded", () => {
    for (const log of [two, three]) {
      expect(photo(log)!.scratches).toEqual({ total: 0, old: 0 });
      expect(photo(log)!.morlocks).toEqual({ count: 3, text: "3 Morlocks saved" });
      expect(photo(log)!.summary).toBe("No damage on Hope Summers is in the log yet.");
    }
    expect(photo(two)!.notes[0]).toContain("(MC40 p. 11)");
    expect(photo(three)!.notes[0]).toContain("(MC40 p. 14)");
  });

  it("scratches the latest record once per damage, only the added ones new, never summed", () => {
    expect(photo(four)!.scratches).toEqual({ total: 1, old: 0 });
    expect(photo(four)!.notes).toEqual([
      "Choose: place that damage on Hope Summers, or that much threat on Teleported Away. (MC40 p. 16)",
    ]);
    expect(photo(five)!.scratches).toEqual({ total: 2, old: 1 });
    expect(photo(five)!.notes[0]).toContain("Stryfe's Grasp. (MC40 p. 18)");
  });

  it("says unrecorded, not unhurt, when Juggernaut was won with no entry for her", () => {
    const blank = play(DEF, three, "won");
    const { hopeDamage3: _, ...shared } = blank.shared;
    const m = photo({ ...blank, shared })!;
    expect(m.summary).toBe("No damage on Hope Summers is in the log yet.");
    expect(m.notes).toEqual([]);
  });

  it("says there is nothing to place when she was recorded unhurt", () => {
    const unhurt = play(DEF, three, "won", [["mc40.s3.victory.hope", "hopeDamage3", count(0)]]);
    expect(photo(unhurt)!.summary).toBe("The log records no damage on Hope Summers.");
    expect(photo(unhurt)!.notes[0]).toContain("nothing to place");
  });
});
