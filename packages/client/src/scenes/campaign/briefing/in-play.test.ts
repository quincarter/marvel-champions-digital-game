import { describe, expect, test, vi } from "vitest";
import type { CampaignRecord } from "../../../engine/campaign-storage.js";
import { inPlayKeyOf, InPlayReader } from "./in-play.js";

const config = () => ({}) as never;
const settled = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("what is in play when you start", () => {
  test("is dealt once however often the page is drawn", async () => {
    const deal = vi.fn(async () => ["32087a"] as never[]);
    const reader = new InPlayReader(deal);
    const attempt = {};
    const arrived = vi.fn();
    expect(reader.cards(attempt, "a", config, arrived)).toEqual([]);
    expect(reader.cards(attempt, "a", config, arrived)).toEqual([]);
    await settled();
    expect(reader.cards(attempt, "a", config, arrived)).toEqual(["32087a"]);
    expect(deal).toHaveBeenCalledTimes(1);
    expect(arrived).toHaveBeenCalledTimes(1);
  });

  test("is dealt again for a setup variant on a storage that keeps the attempt object", async () => {
    const attempt = { nodeId: "n" };
    const run = (variant: string | null) =>
      ({ attempt, setupVariant: variant ? { nodeId: "n", id: variant } : undefined }) as unknown as CampaignRecord;
    const deal = vi.fn(async () => [`${deal.mock.calls.length}`] as never[]);
    const reader = new InPlayReader(deal);
    const read = (record: CampaignRecord) => reader.cards(attempt, inPlayKeyOf(record, 0, "1"), config, () => {});
    read(run(null));
    await settled();
    read(run("doom"));
    await settled();
    expect(read(run("doom"))).toEqual(["2"]);
  });

  test("asks again for a pack setting or another seat held here", () => {
    const record = { attempt: { nodeId: "n" } } as unknown as CampaignRecord;
    expect(inPlayKeyOf(record, 1, "1,2")).not.toBe(inPlayKeyOf(record, 0, "1,2"));
    expect(inPlayKeyOf(record, 0, "1,-")).not.toBe(inPlayKeyOf(record, 0, "1,2"));
  });
});
