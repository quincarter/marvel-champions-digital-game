// @vitest-environment happy-dom
/** The run's moment as the Aftermath and the Finale build it, named as the Spanish cards print them (#1682). */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { PictureLeases } from "../../dom/picture-leases.js";
import { MemoryCampaignStorage, type CampaignRecord } from "../../engine/campaign-storage.js";
import { CampaignService } from "../../campaign/campaign-service.js";
import { AOA_MISSIONS } from "@mc/cards";
import type { CardId } from "@mc/content";
import { seedAoaRun, seedAosRun, seedFneRun } from "../../campaign/dev-fixtures.js";
import { POOL_CARDS, POOL_DEPS } from "../../content/pool.js";
import { useEnglish, useSpanish } from "../../i18n/test-language.js";
import { loadCardText, localizedFaceOf } from "../../view/card-text.js";
import { runMomentOf } from "./moment-model.js";

const service = new CampaignService({
  storage: new MemoryCampaignStorage(),
  campaignDeps: { pool: Object.fromEntries(POOL_CARDS.map((card) => [card.id as string, card])) },
  engineDeps: POOL_DEPS,
});

vi.mock("../../session.js", () => ({
  appSession: () => ({ settings: { reducedMotion: true } }),
  campaignService: () => service,
}));
vi.mock("./briefing/pictures.js", () => ({ heroFace: () => null }));

const momentOf = (record: CampaignRecord) =>
  runMomentOf(
    record,
    record.history.filter((entry) => entry.outcome === "won").at(-1)!.nodeId as string,
    {} as PictureLeases,
  );
/** The Spanish printed names of `ids`, each of which the loaded table must have. */
const spanish = (ids: readonly string[]) => ids.map((id) => localizedFaceOf(id, "es")!.n!);

describe("the run's moment in Spanish", () => {
  beforeAll(async () => {
    useSpanish();
    await loadCardText("es");
  });
  afterAll(useEnglish);

  it("names the Executive Board's members as the Spanish cards do", async () => {
    const m = momentOf(await seedAosRun(service, "afterIssue2"))!;
    expect(m.kind).toBe("board");
    if (m.kind !== "board") return;
    expect(m.members.map((member) => member.name)).toEqual(spanish(["50181a", "50182a", "50183a"]));
  }, 120_000);

  it("names the missions on the shards as the Spanish cards do", async () => {
    const m = momentOf(await seedAoaRun(service, "afterIssue2"))!;
    expect(m.kind).toBe("shards");
    if (m.kind !== "shards") return;
    const names = spanish(AOA_MISSIONS.map((mission) => mission.cardId as string));
    const shown = m.shards.map((shard) => shard.name);
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.filter((name) => !names.includes(name))).toEqual([]);
  }, 120_000);
});

describe("the hero on the front page", () => {
  const caption = (record: CampaignRecord) => {
    const m = momentOf(record)!;
    return m.kind === "front-page" ? m.caption : m.kind;
  };

  it("is Spider-Man, and the full name only beside another Spider-Man", async () => {
    const run = await seedFneRun(service, "afterIssue2");
    const [first, second] = run.seats;
    const team = (a: string, b: string) => ({
      ...run,
      seats: [
        { ...first!, identityCardId: a as CardId },
        { ...second!, identityCardId: b as CardId },
      ],
    });
    expect(caption(team("01001a", "01010a"))).toBe("Spider-Man, on the case");
    expect(caption(team("01001a", "27030a"))).toBe("Spider-Man (Peter Parker), on the case");
  }, 120_000);
});
