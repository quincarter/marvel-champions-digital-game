import { describe, expect, test } from "vitest";
import type { CampaignRecord } from "../engine/campaign-storage.js";
import { MIN_GAP_MS, QUIET_MS, createCopySender } from "./campaign-copy-sender.js";

const run = (revision: number, id = "r"): CampaignRecord => ({ id, revision }) as unknown as CampaignRecord;

function rig() {
  let now = 0;
  let up = true;
  let timer: { at: number; run: () => void } | null = null;
  const sent: number[] = [];
  const sender = createCopySender({
    send: (record) => {
      if (!up) return false;
      sent.push(record.revision ?? 0);
      return true;
    },
    now: () => now,
    after: (ms, fn) => {
      const mine = { at: now + ms, run: fn };
      timer = mine;
      return () => {
        if (timer === mine) timer = null;
      };
    },
  });
  const advance = (ms: number): void => {
    const target = now + ms;
    while (timer && timer.at <= target) {
      const due = timer;
      timer = null;
      now = due.at;
      due.run();
    }
    now = target;
  };
  return {
    sender,
    sent,
    advance,
    connect: (on: boolean) => {
      up = on;
    },
  };
}

describe("createCopySender", () => {
  test("a burst of writes sends only the newest, once things are quiet", () => {
    const { sender, sent, advance } = rig();
    sender.push(run(1));
    advance(QUIET_MS - 1);
    sender.push(run(2));
    advance(QUIET_MS - 1);
    expect(sent).toEqual([]);
    advance(1);
    expect(sent).toEqual([2]);
  });

  test("two sends are never closer than the room's rate allows", () => {
    const { sender, sent, advance } = rig();
    sender.push(run(1));
    advance(QUIET_MS);
    expect(sent).toEqual([1]);
    sender.push(run(2));
    advance(QUIET_MS);
    expect(sent).toEqual([1]);
    advance(MIN_GAP_MS);
    expect(sent).toEqual([1, 2]);
  });

  test("an older revision of the same run never replaces a newer one that waits", () => {
    const { sender, sent, advance } = rig();
    sender.push(run(5));
    sender.push(run(4));
    advance(QUIET_MS);
    expect(sent).toEqual([5]);
  });

  test("a send the room could not take keeps the record, and retry sends it once connected", () => {
    const { sender, sent, advance, connect } = rig();
    connect(false);
    sender.push(run(1));
    advance(QUIET_MS);
    advance(MIN_GAP_MS * 3);
    expect(sent).toEqual([]);
    connect(true);
    sender.retry();
    advance(MIN_GAP_MS);
    expect(sent).toEqual([1]);
  });

  test("a newer write while disconnected replaces the waiting one", () => {
    const { sender, sent, advance, connect } = rig();
    connect(false);
    sender.push(run(1));
    advance(QUIET_MS);
    sender.push(run(2));
    connect(true);
    advance(MIN_GAP_MS);
    expect(sent).toEqual([2]);
  });

  test("retry with nothing waiting does nothing", () => {
    const { sender, sent, advance } = rig();
    sender.retry();
    advance(MIN_GAP_MS);
    expect(sent).toEqual([]);
  });

  test("cancel drops what waits", () => {
    const { sender, sent, advance } = rig();
    sender.push(run(1));
    sender.cancel();
    advance(MIN_GAP_MS * 2);
    expect(sent).toEqual([]);
  });
});
