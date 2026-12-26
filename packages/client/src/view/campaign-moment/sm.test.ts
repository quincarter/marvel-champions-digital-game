/** Sinister Motives' moment against real runs: what moved, which nodes lit, and that the recap does not repeat it. */
import { beforeAll, describe, expect, it } from "vitest";
import type { CampaignLog } from "@mc/engine";
import { POOL_CARDS, POOL_DEPS } from "../../content/pool.js";
import { CampaignService } from "../../campaign/campaign-service.js";
import { seedSmRun } from "../../campaign/dev-fixtures.js";
import { MemoryCampaignStorage, type CampaignRecord } from "../../engine/campaign-storage.js";
import { campaignRecapOf } from "../campaign-recap-model.js";
import { campaignMomentOf } from "./moment.js";
import type { WebMomentModel } from "./moment.types.js";

const byId = new Map(POOL_CARDS.map((card) => [card.id as string, card]));
const service = new CampaignService({
  storage: new MemoryCampaignStorage(),
  campaignDeps: { pool: Object.fromEntries(byId) },
  engineDeps: POOL_DEPS,
});
const moment = (record: CampaignRecord, nodeId: string) =>
  campaignMomentOf({
    record,
    definition: service.definitionFor(record),
    nodeId,
    heroes: [{ seatNumber: 1, cardId: "27001a", name: "Ghost-Spider", face: null }],
    reducedMotion: false,
    cardName: (id) => id,
  }) as WebMomentModel | null;

/** `record` with its reputation at `value`: what a log that did not climb would read. */
const scoredAt = (record: CampaignRecord, value: number): CampaignRecord => ({
  ...record,
  shared: { ...record.shared, reputation: { kind: "number", value } } satisfies CampaignLog["shared"],
});

describe("the Sinister Motives moment", () => {
  let first: CampaignRecord;
  let second: CampaignRecord;
  let whole: CampaignRecord;
  let lastLeft: CampaignRecord;
  beforeAll(async () => {
    first = await seedSmRun(service, "afterIssue1");
    second = await seedSmRun(service, "afterIssue2");
    whole = await seedSmRun(service, "finished");
    lastLeft = await seedSmRun(service, "afterIssue4");
  });

  it("starts the first mission from nothing and lights the node it crossed", () => {
    const m = moment(first, "sandman")!;
    expect([m.before, m.after, m.max]).toEqual([0, 4, 25]);
    expect(m.summary).toBe("Your first mission puts your reputation at 4.");
    expect(m.crossed.map((node) => node.at)).toEqual([1]);
    expect(m.crossed[0]!.effects.map((effect) => effect.mark.tone)).toEqual(["help", "harm"]);
    expect(m.note).toBe("1 more reputation reaches the next reward, at 5.");
    expect(m.hero.name).toBe("Ghost-Spider");
  });

  it("goes from the log before the mission to the log now, with only the nodes in between", () => {
    const m = moment(second, "venom")!;
    expect(m.summary).toBe("Your reputation rose from 4 to 8.");
    expect(m.crossed.map((node) => node.at)).toEqual([5]);
    expect(m.pictureLabel).toContain("from reputation 4 to 8");
  });

  it("says a number that held or fell", () => {
    expect(moment(scoredAt(second, 4), "venom")!.summary).toBe("Your reputation held at 4.");
    expect(moment(scoredAt(second, 2), "venom")!.summary).toBe("Your reputation fell from 4 to 2.");
  });

  it("promises nothing once the campaign is over", () => {
    const m = moment(whole, "venom-goblin")!;
    expect(m.crossed.map((node) => node.at)).toEqual([17]);
    expect(m.note).toBe("The campaign is over, so nothing more comes of these.");
  });

  it("promises no reward before the last issue, whose reputation only scores (MC27 p. 17)", () => {
    const node = service.definitionFor(lastLeft).graph.nodes[3]!.id;
    const m = moment(lastLeft, node)!;
    expect(m.note).toBe(
      "The next issue is the final one: the reputation you earn there only counts toward your final score.",
    );
  });

  it("is told only for an issue that was won", () => {
    expect(moment(first, "venom")).toBeNull();
  });

  it("covers the reputation's own recap rows and no other", () => {
    const rows = campaignRecapOf(second, service.definitionFor(second), "venom", {
      cardName: (id) => id,
      heroName: (id) => id,
      cardType: (id) => byId.get(id)?.type,
    });
    const covered = moment(second, "venom")!.covers;
    expect(rows.filter((row) => row.track === covered).map((row) => row.headline)).toEqual([
      "+4 reputation",
      "Reputation 5 reached",
      "Reputation 5 reached",
    ]);
    const firstRows = campaignRecapOf(first, service.definitionFor(first), "sandman", {
      cardName: (id) => id,
      heroName: (id) => id,
      cardType: (id) => byId.get(id)?.type,
    });
    // The cards node 1 gave are still listed by name.
    expect(firstRows.filter((row) => row.track !== covered).length).toBe(firstRows.length - 1);
    expect(firstRows.length).toBeGreaterThan(1);
  });
});
