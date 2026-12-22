/**
 * "Take the room's version" end to end through the real `CampaignService` and storage (docs/host-migration.md 2.14): the wiring
 * asks `CampaignService.replaceRun`, the run on this device becomes the room's, and a run that moved is left alone.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { TRORS_CAMPAIGN } from "@mc/content";
import { createCampaignLog } from "@mc/engine";
import { TRORS_CAMPAIGN_DEFINITION } from "@mc/cards";
import { CampaignService } from "../campaign/campaign-service.js";
import { compareStamps, type CampaignStamp } from "../campaign/campaign-stamp.js";
import { CAMPAIGN_STORAGE_SCHEMA, MemoryCampaignStorage, type CampaignRecord } from "../engine/campaign-storage.js";
import { createResumeWiring, type WiringRoom } from "./campaign-resume-wiring.js";
import { NO_SEAT_MOVE } from "./room-state.js";

const base = (over: Partial<CampaignRecord> = {}): CampaignRecord => ({
  ...createCampaignLog(TRORS_CAMPAIGN_DEFINITION, {
    id: "run",
    seats: [],
    modes: { campaign: { campaignId: TRORS_CAMPAIGN_DEFINITION.campaignId } },
    poolVersion: "t",
    seed: 1,
  }),
  recordSchema: CAMPAIGN_STORAGE_SCHEMA,
  name: TRORS_CAMPAIGN.name,
  box: TRORS_CAMPAIGN.boxCode,
  createdAt: 1,
  updatedAt: 1,
  ...over,
});

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function setup() {
  const storage = new MemoryCampaignStorage();
  const campaigns = new CampaignService({
    storage,
    campaignDeps: { pool: {} },
    engineDeps: {} as never,
    now: () => 1_000,
  });
  const haves: (CampaignStamp | null)[] = [];
  const wiring = createResumeWiring({
    replaceRun: (runId, expected, record, mark) => campaigns.replaceRun(runId, expected, record, mark),
    store: (record, mark) => campaigns.storeCopy(record, mark),
    replaceCopy: (runId, expected, record, mark) => campaigns.replaceCopy(runId, expected, record, mark),
    stored: async (runId) => {
      const record = await campaigns.load(runId);
      const stamp = record ? await campaigns.stampOf(runId) : null;
      return { stamp, ...(record?.online ? { online: record.online } : {}) };
    },
    sendHave: (_runId, stamp) => haves.push(stamp),
    requestSeat: () => undefined,
    missesMods: () => false,
    syncedSeat: () => null,
    rememberSeat: () => null,
    freshSeats: async () => "ready",
    now: () => Date.now(),
    after: (ms, run) => {
      const t = setTimeout(run, ms);
      return () => clearTimeout(t);
    },
  });
  return { storage, campaigns, wiring, haves };
}

const roomWith = (mine: CampaignStamp): WiringRoom => ({
  role: "guest",
  connection: "connected",
  roomId: "room-1",
  me: { id: "me", name: "Me" },
  participants: [{ id: "host", name: "Hosty", role: "host" }] as unknown as WiringRoom["participants"],
  seats: [{ id: "h1", holder: null }] as unknown as WiringRoom["seats"],
  seatMove: NO_SEAT_MOVE,
  buildMatches: true,
  mySeats: ["h1"],
  settings: { campaign: { runId: "run" } } as unknown as WiringRoom["settings"],
  campaignCopy: {
    runId: "run",
    rev: mine.rev + 2,
    record: JSON.stringify({
      ...base({ name: "the room's" }),
      revision: 9,
      writeId: "x",
      line: {
        rev: mine.rev + 2,
        writeId: "rw2",
        recent: [
          { rev: mine.rev + 2, id: "rw2" },
          { rev: mine.rev + 1, id: "rw1" },
        ],
      },
      online: { role: "run", branch: "b2", parent: mine },
    }),
  },
});

describe("takeRoomVersion through CampaignService", () => {
  test("replaces the run, clears the offer, says the new stamp and lets the run's next write continue the line", async () => {
    const { storage, campaigns, wiring, haves } = setup();
    await storage.create(base({ name: "mine" }));
    const mine = (await campaigns.stampOf("run"))!;
    wiring.observe(roomWith(mine));
    await vi.advanceTimersByTimeAsync(0);
    expect(wiring.roomVersion()).toMatchObject({ kind: "newer" });
    expect(await wiring.takeRoomVersion("run")).toEqual({ ok: true });
    const row = (await campaigns.load("run"))!;
    expect(row.name).toBe("the room's");
    expect(row.online?.role).toBe("run");
    expect(wiring.roomVersion()).toBeNull();
    const taken = (await campaigns.stampOf("run"))!;
    expect(taken.rev).toBe(mine.rev + 2);
    expect(compareStamps(taken, mine)).toBe("ahead");
    await vi.advanceTimersByTimeAsync(2000);
    expect(haves.at(-1)).toEqual(taken);
    const next = await storage.put(row);
    expect(next.line?.rev).toBe(mine.rev + 3);
  });

  test("a run that was written after the offer is left exactly as it was", async () => {
    const { storage, campaigns, wiring } = setup();
    await storage.create(base({ name: "mine" }));
    const mine = (await campaigns.stampOf("run"))!;
    wiring.observe(roomWith(mine));
    await vi.advanceTimersByTimeAsync(0);
    await storage.put((await storage.load("run"))!);
    const before = (await campaigns.load("run"))!;
    expect(await wiring.takeRoomVersion("run")).toEqual({ ok: false, reason: "changed" });
    expect(await campaigns.load("run")).toEqual(before);
    expect(wiring.roomVersion()).not.toBeNull();
  });
});
