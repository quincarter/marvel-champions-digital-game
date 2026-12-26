/** The front page, the Board and the shards against real runs' logs: only what each log says. */
import { beforeAll, describe, expect, it } from "vitest";
import { AOA_MISSIONS } from "@mc/cards";
import { POOL_CARDS, POOL_DEPS } from "../../content/pool.js";
import { CampaignService } from "../../campaign/campaign-service.js";
import { seedAoaRun, seedAosRun, seedFneRun } from "../../campaign/dev-fixtures.js";
import { MemoryCampaignStorage, type CampaignRecord } from "../../engine/campaign-storage.js";
import { campaignRecapOf } from "../campaign-recap-model.js";
import { campaignMomentOf } from "./moment.js";
import type { BoardMomentModel, FrontPageMomentModel, ShardsMomentModel } from "./moment.types.js";

const byId = new Map(POOL_CARDS.map((card) => [card.id as string, card]));
const cardName = (id: string): string => byId.get(id)?.name ?? id;
const service = new CampaignService({
  storage: new MemoryCampaignStorage(),
  campaignDeps: { pool: Object.fromEntries(byId) },
  engineDeps: POOL_DEPS,
});
const moment = <T>(record: CampaignRecord, nodeId: string): T | null =>
  campaignMomentOf({
    record,
    definition: service.definitionFor(record),
    nodeId,
    hero: { name: "Daredevil", face: null },
    reducedMotion: false,
    cardName,
  }) as T | null;
const lastWon = (record: CampaignRecord): string =>
  record.history.filter((entry) => entry.outcome === "won").at(-1)!.nodeId as string;
const covered = (record: CampaignRecord, field: string) =>
  campaignRecapOf(record, service.definitionFor(record), lastWon(record), {
    cardName,
    heroName: (id) => id,
    cardType: (id) => byId.get(id)?.type,
  }).filter((row) => row.field === field);

describe("the Fear No Evil front page", () => {
  let one: CampaignRecord;
  let three: CampaignRecord;
  let lost: CampaignRecord;
  let turned: CampaignRecord;
  beforeAll(async () => {
    one = await seedFneRun(service, "afterIssue1");
    three = await seedFneRun(service, "afterIssue3");
    lost = await seedFneRun(service, "lostIssue3");
    turned = await seedFneRun(service, "lostToKingpin");
  });

  it("headlines the case just closed with its recorded villain and the run's lead hero", () => {
    const node = lastWon(one);
    const m = moment<FrontPageMomentModel>(one, node)!;
    expect(one.position.resolved[node]).toBe("completed");
    expect(m.headline).toMatch(/beaten!$/);
    expect(m.deck).toContain("Daredevil and the team close the case");
    expect(m.covers).toBe(`completed.${node}`);
    expect(covered(one, m.covers)).toHaveLength(1);
    expect(m.note).toContain("(MC60 p. 8)");
    for (const story of m.stories) expect(story.mark.label).not.toBe("Solved");
  });

  it("tells the earlier cases as the log has them, solved only where they stand solved", () => {
    const m = moment<FrontPageMomentModel>(three, lastWon(three))!;
    const solved = Object.values(three.position.resolved).filter((state) => state === "completed").length;
    expect(m.stories.filter((story) => story.mark.label === "Solved")).toHaveLength(solved - 1);
  });

  it("says a game lost as lost", () => {
    const node = lost.history.at(-1)!.nodeId as string;
    const m = moment<FrontPageMomentModel>(lost, node)!;
    expect(m.headline).toMatch(/gets away$/);
    expect(m.flash).toBe("Late edition");
  });

  it("claims no win for a case a loss turned back to Failed", () => {
    const flipped = turned.history.find(
      (entry) => entry.outcome === "won" && turned.position.resolved[entry.nodeId as string] === "failed",
    )!;
    const other = turned.history.find(
      (entry) => entry.outcome === "won" && turned.position.resolved[entry.nodeId as string] === "completed",
    )!;
    const m = moment<FrontPageMomentModel>(turned, other.nodeId as string)!;
    const title = service.definitionFor(turned).graph.nodes.find((node) => node.id === flipped.nodeId)!.label;
    const story = m.stories.find((each) => each.title === title)!;
    expect(story.mark.label).toBe("Failed");
    expect(story.text).toBe("Solved once, then turned to Failed.");
  });
});

describe("the Board convenes", () => {
  let one: CampaignRecord;
  let flipped: CampaignRecord;
  beforeAll(async () => {
    one = await seedAosRun(service, "afterIssue1");
    flipped = await seedAosRun(service, "afterIssue3", { flipped: true });
  });

  it("seats the three members with the secrets the log records and what they were", () => {
    const m = moment<BoardMomentModel>(one, "black-widow")!;
    expect(m.members.map((member) => member.secrets)).toEqual([0, 3, 2]);
    expect(m.members.map((member) => member.change)).toEqual(["was 2", "was 2", null]);
    expect(m.covers).toBe("secrets1");
    expect(covered(one, m.covers).length).toBeGreaterThan(0);
    expect(m.note).toContain("(MC50 p. 6)");
  });

  it("turns a flipped member's chair", () => {
    const m = moment<BoardMomentModel>(flipped, "modok")!;
    expect(m.members.map((member) => member.turned)).toEqual([false, false, true]);
    expect(m.summary).toBe("1 Board Member has turned against you.");
    expect(m.pictureLabel).toContain("chair facing away");
  });

  it("is the same whatever the A.I.M. envelope holds", () => {
    const sealed = flipped.hidden?.["aimEnvelope"];
    expect(sealed).toBeDefined();
    const other = { kind: "cardList", cardIds: ["50185", "50188", "50191"] } as never;
    const nothing: CampaignRecord = { ...flipped, hidden: {} };
    const changed: CampaignRecord = { ...flipped, hidden: { ...flipped.hidden, aimEnvelope: other } };
    expect(changed.hidden).not.toEqual(flipped.hidden);
    for (const record of [changed, nothing]) expect(moment(record, "modok")).toEqual(moment(flipped, "modok"));
  });
});

describe("the M'Kraan shards", () => {
  let won: CampaignRecord;
  let lostMission: CampaignRecord;
  beforeAll(async () => {
    won = await seedAoaRun(service, "afterIssue2");
    lostMission = await seedAoaRun(service, "afterIssue1", { missionsDefeated: false });
  });

  it("lights this scenario's shard gold after the ones before it", () => {
    const m = moment<ShardsMomentModel>(won, lastWon(won))!;
    expect(m.shards.map((shard) => shard.state)).toEqual(["won", "won", "unplayed", "unplayed"]);
    expect(m.shards.map((shard) => shard.newest)).toEqual([false, true, false, false]);
    expect(AOA_MISSIONS.map((row) => row.resultField)).toContain(m.covers);
    expect(covered(won, m.covers).length).toBeGreaterThan(0);
    expect(m.summary).toMatch(/^Mission won: /);
    expect(m.overseer).toContain("was not defeated");
    // Find Lost Mutants gives its ally at once: the recap names it, so no line repeats it here.
    expect(m.note).toBeNull();
  });

  it("leaves a lost mission's shard dark", () => {
    const m = moment<ShardsMomentModel>(lostMission, "unus")!;
    expect(m.shards[0]).toMatchObject({ state: "lost", newest: true, stateText: "Lost" });
    expect(m.pictureLabel).toContain("Lost.");
    expect(m.note === null || m.note.includes("(MC45 p. 24)")).toBe(true);
  });
});
