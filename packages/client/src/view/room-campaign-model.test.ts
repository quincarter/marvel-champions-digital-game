import { describe, expect, it } from "vitest";
import { CAMPAIGN_LOG_SCHEMA } from "@mc/engine";
import type { CampaignSummary } from "../engine/campaign-storage.js";
import { campaignFailureKey, recordOfCopy, runPickRows } from "./room-campaign-model.js";
import { en } from "../i18n/en.js";
import { es } from "../i18n/es.js";

const summary = (over: Partial<CampaignSummary> = {}): CampaignSummary =>
  ({
    id: "run-1",
    campaignId: "no-such-box",
    recordSchema: 1,
    schema: CAMPAIGN_LOG_SCHEMA,
    definitionVersion: "x",
    name: "Mutants",
    box: "Box",
    status: "active",
    modes: {},
    position: { nextNodeId: null, resolved: {} },
    seats: [
      { seatNumber: 1, identityCardId: "a" },
      { seatNumber: 2, identityCardId: "b", identityName: "Custom Hero" },
    ],
    createdAt: 1,
    updatedAt: 2,
    ...over,
  }) as unknown as CampaignSummary;

describe("the run picker's rows", () => {
  it("lists only runs that can be played now, naming each hero", () => {
    // No definition is registered for the box, so the run reads as incompatible and is not offered.
    expect(runPickRows([summary()], (id) => id.toUpperCase())).toEqual([]);
  });

  it("offers a run the build can read, with its box, place and heroes (a custom hero by its own name)", () => {
    const definition = { version: "x", graph: { kind: "linear", nodes: [{ id: "n1" }, { id: "n2" }] } };
    const rows = runPickRows(
      [summary({ position: { nextNodeId: "n2", resolved: { n1: "completed" } } as never })],
      (id) => id.toUpperCase(),
      () => definition as never,
    );
    expect(rows).toEqual([{ id: "run-1", name: "Mutants", detail: "Box · Scenario 2 of 2", heroes: "A, Custom Hero" }]);
  });

  it("says when a run's issue was played to the end but its result is not recorded yet (issue #1568)", () => {
    const definition = { version: "x", graph: { kind: "linear", nodes: [{ id: "n1" }, { id: "n2" }] } };
    const position = { position: { nextNodeId: "n2", resolved: { n1: "completed" } } as never };
    const detail = (toRecord: Map<string, "win" | "loss">): string =>
      runPickRows(
        [summary(position)],
        (id) => id,
        () => definition as never,
        toRecord,
      )[0]!.detail;
    expect(detail(new Map([["run-1", "win"]]))).toBe("Box · Scenario 2 of 2 · Win not recorded yet");
    expect(detail(new Map([["run-1", "loss"]]))).toBe("Box · Scenario 2 of 2 · Result not recorded yet");
    expect(detail(new Map([["other-run", "win"]]))).toBe("Box · Scenario 2 of 2");
  });

  it("offers a stored online copy too, marked as one, but not a finished copy", () => {
    const definition = { version: "x", graph: { kind: "linear", nodes: [{ id: "n1" }, { id: "n2" }] } };
    const online = { role: "copy", runId: "run-1", receivedAt: 1 } as never;
    const rows = runPickRows(
      [summary({ online })],
      (id) => id,
      () => definition as never,
    );
    expect(rows.map((row) => [row.id, row.copy])).toEqual([["run-1", true]]);
    expect(runPickRows([summary({ online, status: "won" as CampaignSummary["status"] })], (id) => id)).toEqual([]);
  });

  it("leaves out a finished run", () => {
    expect(runPickRows([summary({ status: "won" as CampaignSummary["status"] })], (id) => id)).toEqual([]);
  });
});

describe("the bind failure words", () => {
  it("has English and Spanish for every reason", () => {
    for (const reason of ["not-host", "no-run", "mods", "lobby"] as const) {
      const key = campaignFailureKey(reason);
      expect(en[key], key).toBeTruthy();
      expect(es[key], key).toBeTruthy();
    }
  });
});

describe("the room's copy of a run", () => {
  const record = { id: "run-1", campaignId: "box", seats: [], position: { resolved: {} } };

  it("reads a record out of the copy", () => {
    expect(recordOfCopy({ record: JSON.stringify(record) })?.id).toBe("run-1");
  });

  it("gives each carried pack back from the installed ones, and reads the log without one that is missing", () => {
    const ref = (id: string) => ({ id, version: "1.0.0", name: id, requires: [], cards: [], abilities: {}, decks: [] });
    const withPacks = { ...record, heroPacks: [ref("hero"), ref("gone")] };
    const installed = [{ ...ref("hero"), cards: [{ id: "h-1" }] }] as never;
    const read = recordOfCopy({ record: JSON.stringify(withPacks) }, installed);
    expect(read?.heroPacks?.map((pack) => [pack.id, pack.cards.length])).toEqual([
      ["hero", 1],
      ["gone", 0],
    ]);
    expect(read?.id).toBe("run-1");
  });

  it("reads nothing from no copy, text that is not JSON or JSON that is not a run", () => {
    expect(recordOfCopy(null)).toBeNull();
    expect(recordOfCopy({ record: "{not json" })).toBeNull();
    expect(recordOfCopy({ record: "[1]" })).toBeNull();
    expect(recordOfCopy({ record: JSON.stringify({ id: 3 }) })).toBeNull();
    expect(recordOfCopy({ record: "null" })).toBeNull();
  });
});
