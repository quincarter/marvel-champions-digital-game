import { describe, expect, it } from "vitest";
import { countsForRun, isOnlineCopy } from "../engine/room-play.js";
import { achievementStatuses, basePointsOf, type AchievementHistory, type AchievementSave } from "./achievements.js";
import { extrasProgressOf } from "./extras.js";
import { progressOf } from "./unlocks.js";

/** An online copy of a won Rise of Red Skull run (docs/online-campaigns.md 6.2), as a campaign row. */
const copy = { id: "run-1", status: "won", campaignId: "trors", online: { role: "copy" } };
/** The same run owned by this device (the original host, or a copy promoted by hosting a resume). */
const owned = { id: "run-1", status: "won", campaignId: "trors", online: { role: "run" } };
/** A run played offline, with no online mark at all. */
const offline = { id: "run-2", status: "won", campaignId: "trors" };

const roomPlay = (runId: string | null, mySeats: string[] = ["p1"]) => ({
  role: "guest",
  gameKey: `room-1:${runId}`,
  mode: "standard",
  roomId: "room-1",
  mySeats,
  friends: [],
  tookOver: [],
  chatSent: 0,
  strict: false,
  cheats: false,
  ...(runId === null ? {} : { campaign: { runId } }),
});
const played = (status: string, runId: string | null, mySeats?: string[]) => ({
  status,
  config: { scenarioId: "rhino", difficulty: "standard", players: [{ starterDeckId: "x" }] },
  roomPlay: roomPlay(runId, mySeats),
});

describe("the online copy mark", () => {
  it("reads only role copy, structurally", () => {
    expect(isOnlineCopy(copy)).toBe(true);
    expect(isOnlineCopy(owned)).toBe(false);
    expect(isOnlineCopy(offline)).toBe(false);
  });

  it("counts a run with no copy mark whatever the saves are", () => {
    expect(countsForRun(offline, [])).toBe(true);
    expect(countsForRun(owned, [])).toBe(true);
  });

  it("counts a copy only with a finished game of that run and a seat of its own", () => {
    expect(countsForRun(copy, [])).toBe(false);
    expect(countsForRun(copy, [played("won", "run-1")])).toBe(true);
    expect(countsForRun(copy, [played("lost", "run-1")])).toBe(true);
    expect(countsForRun(copy, [played("active", "run-1")])).toBe(false);
    expect(countsForRun(copy, [played("abandoned", "run-1")])).toBe(false);
    expect(countsForRun(copy, [played("won", "run-1", [])])).toBe(false);
    expect(countsForRun(copy, [played("won", "run-9")])).toBe(false);
    expect(countsForRun(copy, [played("won", null)])).toBe(false);
    const noId = { online: { role: "copy" } } as { id?: string };
    expect(countsForRun(noId, [played("won", "run-1")])).toBe(false);
  });
});

describe("a won online copy in the readers", () => {
  const stranger = [played("won", null)];
  const player = [played("won", "run-1")];

  it("unlocks: the copy opens the campaign only for a device that played in it", () => {
    expect(progressOf(stranger as never, [copy]).wonCampaignIds).toEqual([]);
    expect(progressOf(player as never, [copy]).wonCampaignIds).toEqual(["trors"]);
    expect(progressOf([], [owned]).wonCampaignIds).toEqual(["trors"]);
  });

  it("unlocks: offline campaign wins unlock as before", () => {
    expect(progressOf([], [offline]).wonCampaignIds).toEqual(["trors"]);
    expect(
      progressOf([], [{ ...offline, modes: { campaign: { expertCampaign: true } } }]).wonExpertCampaignIds,
    ).toEqual(["trors"]);
  });

  it("achievements: the campaign trophy and its points follow the same check", () => {
    const hist = (saves: AchievementSave[], campaigns: AchievementHistory["campaigns"]) => ({ saves, campaigns });
    const trophy = (h: AchievementHistory) => achievementStatuses(h).find((a) => a.def.id === "campaign-trors")!.earned;
    expect(trophy(hist([], [copy]))).toBe(false);
    expect(trophy(hist(stranger as never, [copy]))).toBe(false);
    expect(trophy(hist(player as never, [copy]))).toBe(true);
    expect(trophy(hist([], [offline]))).toBe(true);
    expect(basePointsOf(hist([], [copy]))).toBe(0);
    expect(basePointsOf(hist(player as never, [copy]))).toBeGreaterThan(0);
  });

  it("extras: the won campaign counts the same way", () => {
    const position = { nextNodeId: null, resolved: {} };
    const extras = (saves: object[], run: object) => extrasProgressOf(saves as never, [{ ...run, position }] as never);
    expect(extras(stranger, copy).wonCampaignIds).toEqual([]);
    expect(extras(player, copy).wonCampaignIds).toEqual(["trors"]);
    expect(extras([], offline).wonCampaignIds).toEqual(["trors"]);
  });

  it("extras: a copy the device never played is no started campaign, a played one is", () => {
    const position = { nextNodeId: null, resolved: { crossbones: "completed" } };
    const active = { ...copy, status: "active" };
    const extras = (saves: object[]) => extrasProgressOf(saves as never, [{ ...active, position }] as never);
    expect(extras(stranger).startedCampaignIds).toEqual([]);
    expect(extras(stranger).reachedIssues).toEqual([]);
    expect(extras(player).startedCampaignIds).toEqual(["trors"]);
    expect(extras([]).startedCampaignIds).toEqual([]);
  });
});
