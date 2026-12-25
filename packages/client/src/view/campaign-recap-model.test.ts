/** What the Aftermath lists as logged, against real finished runs: which lines, why, what next, and which way each counts. */
import { beforeAll, describe, expect, it } from "vitest";
import { CAMPAIGNS } from "@mc/cards";
import { POOL_CARDS, POOL_DEPS } from "../content/pool.js";
import { CampaignService } from "../campaign/campaign-service.js";
import { seedAoaRun, seedGmwRun, seedMtsRun } from "../campaign/dev-fixtures.js";
import type { CampaignRecord } from "../engine/campaign-storage.js";
import { MemoryCampaignStorage } from "../engine/campaign-storage.js";
import { dossierFreshOf, freshFieldKey } from "./campaign-dossier-fresh.js";
import { campaignDossierLog } from "./campaign-dossier-model.js";
import { logChangeTone } from "./campaign-log-tone.js";
import { campaignRecapOf, countOf, laterUseOf, printedReasonOf, type RecapRow } from "./campaign-recap-model.js";

const byId = new Map(POOL_CARDS.map((card) => [card.id as string, card]));
const nameOf = (id: string): string => byId.get(id)?.name ?? id;
const service = new CampaignService({
  storage: new MemoryCampaignStorage(),
  campaignDeps: { pool: Object.fromEntries(byId) },
  engineDeps: POOL_DEPS,
});
const recap = (record: CampaignRecord, nodeId: string): readonly RecapRow[] =>
  campaignRecapOf(record, service.definitionFor(record), nodeId, {
    cardName: nameOf,
    heroName: nameOf,
    cardType: (id) => byId.get(id)?.type,
    cardTypeByName: (name) => POOL_CARDS.find((card) => card.name === name),
  });

describe("campaignRecapOf", () => {
  let gmw: CampaignRecord;
  beforeAll(async () => {
    gmw = await seedGmwRun(service, "afterIssue2");
  });

  it("gives each logged line its printed reason, page and what it changes later", () => {
    const collection = recap(gmw, "infiltrate-the-museum").find((row) => row.tone === "harm")!;
    expect(collection.tone).toBe("harm");
    expect(collection.why).toContain("The Collection");
    expect(collection.citation).toBe("MC16 p. 10");
    expect(collection.next).toContain("Issue #3");
  });

  it("falls back on the first later setup that reads the field, and says nothing past the last issue", () => {
    const units = recap(gmw, "infiltrate-the-museum").find((row) => row.headline.includes("unit"))!;
    expect(units.next).toMatch(/^Issue #3: .*Market/);
    const definition = service.definitionFor(gmw);
    expect(laterUseOf(gmw, definition, "ronan-the-accuser", "units")).toBeNull();
    // An expert campaign's own instruction is never promised to a standard run.
    expect(laterUseOf(gmw, definition, "brotherhood-of-badoon", "remainingHp")).toBeNull();
  });

  it("lists what the victory recorded, never what the Market took before the game", () => {
    const rows = recap(gmw, "infiltrate-the-museum");
    expect(rows.filter((row) => row.headline.includes("unit")).every((row) => row.tone === "help")).toBe(true);
    expect(rows.some((row) => /^[-−]/.test(row.headline))).toBe(false);
  });

  it("tells a campaign pool card that helps from one that hurts", async () => {
    const rows = recap(await seedMtsRun(service, "afterIssue2"), "tower-defense");
    const toneOf = (name: string) => rows.find((row) => row.headline.toLowerCase().includes(name))?.tone;
    expect(toneOf("shawarma")).toBe("help");
    expect(toneOf("black swan")).toBe("harm");
  });

  it("reads a mission by how it went", async () => {
    const rows = recap(await seedAoaRun(service, "finished"), "unus");
    expect(rows.find((row) => row.headline === "Evacuate Survivors: defeated")?.tone).toBe("help");
  });

  it("is empty for an issue nobody has won", () => {
    expect(recap(gmw, "ronan-the-accuser")).toEqual([]);
    expect(recap(gmw, "no-such-node")).toEqual([]);
  });
});

describe("countOf", () => {
  it("takes the number a headline opens with, and leaves a loss or a word alone", () => {
    expect(countOf("+3 units → Groot")).toEqual({ sign: "+", value: 3, rest: " units → Groot" });
    expect(countOf("−2 units → Groot")).toBeNull();
    expect(countOf("+ Vine Shield")).toBeNull();
  });
});

describe("printedReasonOf", () => {
  it("never gives one of our own notes as the reason, in any box", () => {
    const halves = Object.values(CAMPAIGNS).flatMap((campaign) =>
      campaign.graph.nodes.flatMap((node) =>
        node.victory
          .filter((instruction) => instruction.unprinted)
          .map((instruction) => {
            const { step } = instruction;
            const field = step.kind === "record" ? (step.writes[0]?.field ?? null) : null;
            return { id: instruction.id, reason: printedReasonOf(node.victory, instruction.id, field) };
          }),
      ),
    );
    expect(halves.length).toBeGreaterThan(5);
    expect(halves.filter(({ reason }) => !reason || reason.text.startsWith("("))).toEqual([]);
  });
});

describe("logChangeTone", () => {
  const toneOf = (field: string, value: number) =>
    logChangeTone(
      { kind: "write", field, seatNumber: 1, value: { kind: "number", value } },
      { cardType: () => undefined, poolHelps: () => undefined },
    );

  it("turns a total that went down the other way round, but never calls spending units a loss", () => {
    expect(toneOf("units", 3)).toBe("help");
    expect(toneOf("units", -3)).toBe("plain");
    expect(toneOf("evasionCounters", -1)).toBe("harm");
    expect(toneOf("delayCounters", -1)).toBe("help");
  });
});

describe("dossierFreshOf", () => {
  const freshOf = (record: CampaignRecord) =>
    dossierFreshOf(record, campaignDossierLog(record, service.definitionFor(record), nameOf, nameOf), {
      cardType: (id) => byId.get(id)?.type,
      poolHelps: () => undefined,
    });

  it("marks the last win's lines and fields, each seat on its own", async () => {
    const fresh = freshOf(await seedGmwRun(service, "afterIssue1"))!;
    expect(fresh.nodeId).toBe("brotherhood-of-badoon");
    expect(fresh.fields.get(freshFieldKey("units", 1))).toBe("help");
    expect(fresh.fields.get(freshFieldKey("units", 2))).toBe("help");
    expect(fresh.fields.has(freshFieldKey("collectionCount"))).toBe(false);
    expect([...fresh.entries.keys()].every((key) => key.startsWith("brotherhood-of-badoon:"))).toBe(true);
  });

  it("marks nothing before the first win, and still the last win's after a loss put the log back", async () => {
    expect(freshOf(await seedGmwRun(service, "fresh"))).toBeNull();
    const lost = freshOf(await seedGmwRun(service, "lostIssue3"));
    expect(lost).toMatchObject({ nodeId: "infiltrate-the-museum", attempts: 2 });
  });
});
