import { describe, expect, test } from "vitest";
import type { CampaignRecord } from "../engine/campaign-storage.js";
import { MAX_ATTEMPTS, MIN_GAP_MS, QUIET_MS, createCopySender, type CopySendResult } from "./campaign-copy-sender.js";

const run = (revision: number, id = "r"): CampaignRecord => ({ id, revision }) as unknown as CampaignRecord;

/** `echo`: the room accepts each send and relays it back at once, as the real room does. */
function rig(echo = true) {
  let now = 0;
  let mode: CopySendResult = "sent";
  let timer: { at: number; run: () => void } | null = null;
  const sent: number[] = [];
  const sender = createCopySender({
    send: (record) => {
      if (mode !== "sent") return mode;
      sent.push(record.revision ?? 0);
      if (echo) queueMicrotask(() => undefined);
      return "sent";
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
      if (echo && sent.length > 0) sender.ack("r", sent.at(-1)!);
    }
    now = target;
  };
  return {
    sender,
    sent,
    advance,
    mode: (next: CopySendResult) => {
      mode = next;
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

  test("an older revision of the same run never replaces a newer one that is kept", () => {
    const { sender, sent, advance } = rig();
    sender.push(run(5));
    sender.push(run(4));
    advance(QUIET_MS);
    expect(sent).toEqual([5]);
  });

  test("a copy the room refused or dropped is sent again after the window, until the echo comes", () => {
    const { sender, sent, advance } = rig(false);
    sender.push(run(3));
    advance(QUIET_MS);
    expect(sent).toEqual([3]);
    advance(MIN_GAP_MS);
    expect(sent).toEqual([3, 3]);
    advance(MIN_GAP_MS);
    expect(sent).toEqual([3, 3, 3]);
    // An echo of an older revision is not the delivery of this one.
    sender.ack("r", 2);
    advance(MIN_GAP_MS);
    expect(sent).toHaveLength(4);
    sender.ack("r", 3);
    advance(MIN_GAP_MS * 3);
    expect(sent).toHaveLength(4);
  });

  test("the ack is by the stamp's rev: a promoted run's echo carries rev 14, not its local 6", () => {
    const { sender, sent, advance } = rig(false);
    const parent = { branch: "a", rev: 12, writeId: "w", ancestry: [] };
    sender.push({
      id: "r",
      revision: 6,
      writeId: "y",
      online: { role: "run", branch: "b", parent, startLocal: 4 },
    } as unknown as CampaignRecord);
    advance(QUIET_MS);
    sender.ack("r", 13);
    advance(MIN_GAP_MS);
    expect(sent).toHaveLength(2);
    sender.ack("r", 14);
    advance(MIN_GAP_MS * 3);
    expect(sent).toHaveLength(2);
  });

  test("an echo of another run does not count, and a newer echo does", () => {
    const { sender, sent, advance } = rig(false);
    sender.push(run(3));
    advance(QUIET_MS);
    sender.ack("other", 9);
    advance(MIN_GAP_MS);
    expect(sent).toHaveLength(2);
    sender.ack("r", 7);
    advance(MIN_GAP_MS * 3);
    expect(sent).toHaveLength(2);
  });

  test("never retries forever, and a newer write starts the count again", () => {
    const { sender, sent, advance } = rig(false);
    sender.push(run(1));
    advance(QUIET_MS + MIN_GAP_MS * (MAX_ATTEMPTS + 3));
    expect(sent).toHaveLength(MAX_ATTEMPTS);
    sender.push(run(2));
    advance(QUIET_MS + MIN_GAP_MS);
    expect(sent.at(-1)).toBe(2);
    expect(sent.length).toBeGreaterThan(MAX_ATTEMPTS);
  });

  test("a send the room could not take keeps the record, and retry sends it once connected", () => {
    const { sender, sent, advance, mode } = rig();
    mode("wait");
    sender.push(run(1));
    advance(QUIET_MS);
    advance(MIN_GAP_MS * 3);
    expect(sent).toEqual([]);
    mode("sent");
    sender.retry();
    advance(MIN_GAP_MS);
    expect(sent).toEqual([1]);
  });

  test("a newer write while disconnected replaces the waiting one", () => {
    const { sender, sent, advance, mode } = rig();
    mode("wait");
    sender.push(run(1));
    advance(QUIET_MS);
    sender.push(run(2));
    mode("sent");
    advance(MIN_GAP_MS);
    expect(sent).toEqual([2]);
  });

  test("a copy that can never be accepted (dropped) is not kept or retried", () => {
    const { sender, sent, advance, mode } = rig(false);
    mode("dropped");
    sender.push(run(1));
    advance(QUIET_MS);
    mode("sent");
    sender.retry();
    advance(MIN_GAP_MS * 3);
    expect(sent).toEqual([]);
  });

  test("retry with nothing kept does nothing", () => {
    const { sender, sent, advance } = rig();
    sender.retry();
    advance(MIN_GAP_MS);
    expect(sent).toEqual([]);
  });

  test("cancel drops what is kept", () => {
    const { sender, sent, advance } = rig();
    sender.push(run(1));
    sender.cancel();
    advance(MIN_GAP_MS * 2);
    expect(sent).toEqual([]);
  });
});
