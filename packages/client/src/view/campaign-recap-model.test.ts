/**
 * What the Aftermath lists as logged, against real finished runs: which lines, why, what next, and which way each
 * counts.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { CAMPAIGNS } from "@mc/cards";
import { POOL_CARDS, POOL_DEPS } from "../content/pool.js";
import { CampaignService } from "../campaign/campaign-service.js";
import {
  seedAoaRun,
  seedDesignRun,
  seedFreshRun,
  seedGmwRun,
  seedMtsRun,
  seedNextEvolRun,
  seedSmRun,
} from "../campaign/dev-fixtures.js";
import type { CampaignRecord } from "../engine/campaign-storage.js";
import { MemoryCampaignStorage } from "../engine/campaign-storage.js";
import { dossierFreshOf, freshCardTone, freshFieldKey } from "./campaign-dossier-fresh.js";
import { campaignDossierHero, campaignDossierLog } from "./campaign-dossier-model.js";
import { unlistedFieldIds } from "./campaign-log-deltas.js";
import { logChangeTone } from "./campaign-log-tone.js";
import { missionResultWordsOf } from "./campaign-mission-model.js";
import { unlockTone } from "./campaign-recap-nodes.js";
import { campaignRecapOf, countOf, laterUseOf, type RecapRow } from "./campaign-recap-model.js";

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
    expect(rows.map((row) => row.headline)).toContain("Black Swan added to campaign pool");
  });

  it("reads a mission by how it went", async () => {
    const rows = recap(await seedAoaRun(service, "finished"), "unus");
    expect(rows.find((row) => row.headline === "Evacuate Survivors: defeated")?.tone).toBe("help");
  });

  it("gives each hero their own line when both took the same card", async () => {
    const rows = recap(await seedSmRun(service, "afterIssue3"), "mysterio").filter((row) =>
      row.headline.includes("added"),
    );
    expect(rows).toHaveLength(2);
    expect(rows[0]!.headline).toBe(rows[1]!.headline);
    expect(rows[0]!.next).not.toBe(rows[1]!.next);
  });

  it("says what a crossed reputation node gave and what it adds to every later issue, once", async () => {
    const run = await seedSmRun(service, "afterIssue4");
    const one = recap(run, "sandman");
    const osborn = one.find((row) => row.headline.startsWith("+ "))!;
    expect(osborn).toMatchObject({ tone: "harm", why: "Your reputation reached 1." });
    expect(osborn.next).toBe("Shuffled into every later encounter deck.");
    // Its own row says it, so the node does not again.
    expect(one.some((row) => row.headline === "Reputation 1 reached")).toBe(false);
    expect(one[0]!.why).toMatch(/^Using the "Conditions" section, .* … then mark that number of nodes/);
    const two = recap(run, "venom").filter((row) => row.headline === "Reputation 5 reached");
    expect(two.map((row) => row.tone)).toEqual(["help", "harm"]);
    const four = recap(run, "sinister-six");
    expect(four.filter((row) => row.headline.startsWith("Reputation ")).map((row) => row.headline)).toEqual([
      "Reputation 13 reached",
    ]);
    expect(four.find((row) => row.next === "Shuffled into every later encounter deck.")?.why).toBe(
      "Your reputation reached 13.",
    );
  });

  it("promises nothing after the last issue", async () => {
    const rows = recap(await seedSmRun(service, "finished"), "venom-goblin");
    expect(rows.find((row) => row.headline.endsWith("reputation"))?.next).toBeNull();
    expect(rows.some((row) => row.headline.startsWith("Reputation "))).toBe(false);
  });

  it("keeps the Planning Ahead line when it is the card just taken for Aspect Advantage", async () => {
    const run = structuredClone(await seedSmRun(service, "afterIssue3"));
    const step = run.history.find((each) => each.nodeId === "mysterio")!.steps.find((each) => each.grants.length > 0)!;
    const taken = step.writes.filter((write) => write.field === "aspectAdvantage");
    expect(taken).toHaveLength(2);
    const ids = ["sm.rep.node17.reward", "sm.rep.node17.penalty"];
    const queue = {
      field: "reputationSetups",
      seatNumber: null,
      mode: "append",
      value: { kind: "instructionList", ids },
    };
    Object.assign(step, {
      writes: [...step.writes, ...taken.map((write) => ({ ...write, field: "planningAhead" })), queue],
    });
    Object.assign(run.shared, { reputationSetups: queue.value });
    const planned = recap(run, "mysterio").filter((row) => row.headline.startsWith("planning ahead"));
    expect(planned).toHaveLength(2);
    expect(planned[0]).toMatchObject({ tone: "help", why: "Your reputation reached 17." });
    expect(planned[0]!.next).toMatch(/^Every later issue: .*Planning Ahead/);
  });

  it("splits the copies an older save names no hero for, and says so once for each hero", async () => {
    const copies = async (perSeat: readonly number[]) => {
      const run = structuredClone(await seedSmRun(service, "afterIssue3"));
      const step = run.history
        .find((each) => each.nodeId === "mysterio")!
        .steps.find((each) => each.grants.length > 0)!;
      Object.assign(step, {
        grants: step.grants.flatMap(({ seatNumber: _seat, ...grant }, at) =>
          Array.from({ length: perSeat[at]! }, () => grant),
        ),
      });
      return recap(run, "mysterio")
        .filter((row) => row.headline.includes(" added"))
        .map((row) => [row.headline, row.next]);
    };
    expect(await copies([3, 3])).toEqual([
      ["Brawn added ×3", expect.stringContaining("Ghost-Spider")],
      ["Brawn added ×3", expect.stringContaining("Spider-Man")],
    ]);
    expect(await copies([3, 2])).toEqual([["Brawn added ×5", expect.stringMatching(/^Added to the deck/)]]);
  });

  it("has a side for every instruction a reputation node can switch on", () => {
    const { conditionalInstructions } = service.definitionFor({ ...gmw, campaignId: "sm" as never });
    const printed = Object.values(conditionalInstructions ?? {}).filter((each) => !each.unprinted);
    expect(printed.filter((each) => unlockTone(each.id) === "plain").map((each) => each.id)).toEqual([]);
  });

  it("says which hero each reward went to in a box that logs no name for it", async () => {
    const rows = recap(await seedAoaRun(service, "finished"), "four-horsemen").filter((row) =>
      row.headline.endsWith(" added"),
    );
    expect(rows.map((row) => row.next)).toEqual([
      expect.stringContaining("Added to Bishop's deck"),
      expect.stringContaining("Added to Magik's deck"),
    ]);
  });

  it("says a two-sided card is gone once", async () => {
    const run = await seedNextEvolRun(service, "afterIssue1");
    const gone = recap(run, run.history.at(-1)!.nodeId).filter((row) =>
      row.headline.endsWith("removed from the campaign"),
    );
    expect(gone.map((row) => row.headline)).toEqual(["Establish Safehouse removed from the campaign"]);
  });

  it("names a card once when the log lists it and a later step puts it in a deck", async () => {
    const run = structuredClone(await seedDesignRun(service, "afterIssue3"));
    const entry = run.history.find((each) => each.nodeId === "crossbones")!;
    const granting = entry.steps.find((step) => step.grants.length > 0)!;
    const { cardId } = granting.grants[0]!;
    const named = (): number =>
      recap(run, "crossbones").filter((row) => row.headline.includes(nameOf(cardId as string))).length;
    expect(named()).toBe(1);
    const write = {
      field: "rescuedAllies",
      seatNumber: 1,
      mode: "append",
      value: { kind: "cardList", cardIds: [cardId] },
    };
    Object.assign(entry, { steps: [{ ...granting, grants: [], writes: [write] }, ...entry.steps] });
    expect(named()).toBe(1);
  });

  it("gives no issue number in a box whose players pick the next scenario, and still says what comes of it", async () => {
    const run = structuredClone(await seedFreshRun(service, "fne"));
    Object.assign(run.modes.campaign!, { expertCampaign: true });
    const use = laterUseOf(run, service.definitionFor(run), "art-museum-heist", "remainingHp");
    expect(use?.issue).toBeNull();
    expect(use?.text).toContain("hit points");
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

describe("the side each field counts on", () => {
  /** Read by a later setup, and good or bad only by what else is in play. */
  const NEITHER = new Set([
    "remainingHp",
    // Only the Expert Campaign reads it (MC10 p. 15).
    "engagedWithEnemy",
    "communityService",
    "modularSets",
    "missions",
    "overseers",
    "sideSchemeScenario1",
    "sideSchemeScenario2",
    "sideSchemeScenario3",
    "sideSchemeScenario4",
    "secrets1",
    "secrets2",
    "secrets3",
    "secrets4",
  ]);

  it("is known for every field a victory logs and a later setup reads", () => {
    const plain = Object.values(CAMPAIGNS).flatMap((definition) => {
      const { everyNodeSetup, everyNodeVictory, graph, logFields } = definition;
      const unlisted = unlistedFieldIds(definition);
      const victory = JSON.stringify([everyNodeVictory, graph.nodes.map((node) => node.victory)]);
      const setup = JSON.stringify(
        [...(everyNodeSetup ?? []), ...graph.nodes.flatMap((node) => node.setup)].map(({ step, when }) => [step, when]),
      );
      return logFields
        .map((field) => field.id)
        .filter((id) => !unlisted.has(id) && [victory, setup].every((text) => text.includes(`"${id}"`)))
        .filter((id) => {
          const mission = missionResultWordsOf(id, "defeated") !== null;
          // A pool slot's side is its card's (`poolHelps`).
          if (mission || id.endsWith("InPool")) return false;
          const change = { kind: "write", field: id, seatNumber: null, value: { kind: "flag", value: true } } as const;
          return logChangeTone(change, { cardType: () => undefined, poolHelps: () => undefined }) === "plain";
        });
    });
    expect(plain.filter((id) => !NEITHER.has(id))).toEqual([]);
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

  it("marks the campaign cards the last win gave each hero, not the ones from before", async () => {
    const run = await seedSmRun(service, "afterIssue3");
    const fresh = freshOf(run)!;
    const definition = service.definitionFor(run);
    const cards = run.seats.flatMap(({ seatNumber }) =>
      campaignDossierHero(run, definition, seatNumber, (id) => byId.get(id))!.campaignCards.map((card) => ({
        latest: card.grantedAtNodeId === fresh.nodeId,
        tone: freshCardTone(fresh, seatNumber, card),
      })),
    );
    expect(new Set(cards.map((card) => card.latest))).toEqual(new Set([true, false]));
    for (const card of cards) expect(card.tone !== undefined).toBe(card.latest);
  });

  it("does not mark a total the last win added nothing to", async () => {
    const run = structuredClone(await seedGmwRun(service, "afterIssue1"));
    const last = run.history.at(-1)!;
    const two = { kind: "number", value: 2 } as const;
    Object.assign(last.logBefore.shared, { headhunterDefeated: two });
    const write = { field: "headhunterDefeated", seatNumber: null, mode: "add", value: two };
    Object.assign(last, { steps: [{ ...last.steps.at(-1)!, skipped: false, grants: [], writes: [write] }] });
    expect(freshOf(run)!.fields.has(freshFieldKey("headhunterDefeated"))).toBe(false);
    Object.assign(write, { value: { kind: "number", value: 3 } });
    expect(freshOf(run)!.fields.get(freshFieldKey("headhunterDefeated"))).toBe("harm");
  });

  it("does not mark the Power Stone when nobody holds it", async () => {
    const run = structuredClone(await seedGmwRun(service, "afterIssue1"));
    const last = run.history.at(-1)!;
    const write = { field: "powerStoneControl", seatNumber: null, mode: "set", value: { kind: "cardRef", cardId: "" } };
    Object.assign(last, { steps: [{ ...last.steps.at(-1)!, skipped: false, grants: [], writes: [write] }] });
    expect(freshOf(run)!.fields.has(freshFieldKey("powerStoneControl"))).toBe(false);
  });

  it("marks nothing before the first win, and still the last win's after a loss put the log back", async () => {
    expect(freshOf(await seedGmwRun(service, "fresh"))).toBeNull();
    const lost = freshOf(await seedGmwRun(service, "lostIssue3"));
    expect(lost).toMatchObject({ nodeId: "infiltrate-the-museum", attempts: 2 });
  });
});
