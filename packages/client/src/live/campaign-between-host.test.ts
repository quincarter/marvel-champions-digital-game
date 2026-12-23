import { beforeEach, describe, expect, test, vi } from "vitest";
import type { CampaignChoiceAnswer, CampaignPendingChoice } from "@mc/engine";
import type { BetweenSession, BetweenSessionView } from "../campaign/between-session.js";
import type { CampaignRecord } from "../engine/campaign-storage.js";
import {
  ACK_BASE_MS,
  ACK_MAX_MS,
  ACK_RETRIES,
  PUBLISH_BURST,
  resetPublishHighWater,
  PUBLISH_REFILL_MS,
  STOPPED_RETRIES,
  staleResultOf,
  startBetweenHost,
  type BetweenHostDeps,
  type BetweenOutgoing,
  type BetweenWireRequest,
} from "./campaign-between-host.js";
import { betweenKeyOf, type BetweenSeatHolder } from "./campaign-between.js";

const recordOf = (revision = 7, extra: Record<string, unknown> = {}): CampaignRecord =>
  ({
    id: "run1",
    campaignId: "trors",
    revision,
    seats: [1, 2].map((seatNumber) => ({
      seatNumber,
      identityCardId: `hero${seatNumber}`,
      deck: { identityCardId: `hero${seatNumber}`, aspects: [], cards: [] },
      grants: [{ cardId: "reward1", optional: true }],
      fields: {},
    })),
    attempt: null,
    ...extra,
  }) as unknown as CampaignRecord;

const choiceOf = (extra: Partial<CampaignPendingChoice> = {}): CampaignPendingChoice => ({
  instructionId: "i1",
  slot: "s1",
  seatNumber: 2,
  text: "Pick one.",
  citation: "MC10 p. 1",
  chooser: "eachSeat",
  options: ["a", "b"],
  count: 1,
  optional: false,
  minSelections: 1,
  maxSelections: 1,
  ...extra,
});

const roomDeck = (hero: string) => ({
  name: "d",
  hero,
  heroName: hero,
  aspects: ["justice"],
  cards: [{ cardId: "c1", quantity: 2 }],
  mods: [],
});

function rig(
  initial: { record?: CampaignRecord; pending?: CampaignPendingChoice | null; step?: "aftermath" | "edit" } = {},
) {
  let view: BetweenSessionView = {
    step: initial.step ?? "aftermath",
    pending: initial.pending === undefined ? choiceOf() : initial.pending,
    record: initial.record ?? recordOf(),
  };
  const listeners = new Set<(next: BetweenSessionView) => void>();
  const set = (next: Partial<BetweenSessionView>): void => {
    view = { ...view, ...next };
    for (const listener of [...listeners]) listener(view);
  };
  const answers: CampaignChoiceAnswer[] = [];
  const adopted: CampaignRecord[] = [];
  let answerTakes = true;
  const session: BetweenSession = {
    runId: "run1",
    view: () => view,
    onChange: (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    adoptRecord: (next) => void adopted.push(next),
    answer: async (answer) => {
      if (!answerTakes) return false;
      answers.push(answer);
      // The fold asks the next question (or finishes) once it has the answer.
      set({ pending: null, step: "edit" });
      return true;
    },
  };
  const sent: BetweenOutgoing[] = [];
  let handler: ((msg: BetweenWireRequest, from?: string) => void) | null = null;
  let online = true;
  let clock = 0;
  const timers: { at: number; run: () => void; live: boolean }[] = [];
  let holders: BetweenSeatHolder[] = [
    { seatNumber: 1, holder: "host", holderName: "Host", away: false },
    { seatNumber: 2, holder: "guest", holderName: "Guest", away: false },
  ];
  const service = {
    load: vi.fn(async () => recordOf(8)),
    setSeatDeck: vi.fn(async (r: CampaignRecord, ..._rest: unknown[]) => recordOf((r.revision ?? 0) + 1)),
    switchSeatHero: vi.fn(async (r: CampaignRecord, ..._rest: unknown[]) => recordOf((r.revision ?? 0) + 1)),
    setSeatRewardIncluded: vi.fn(async (r: CampaignRecord, ..._rest: unknown[]) => recordOf((r.revision ?? 0) + 1)),
    optIntoDeckFreeze: vi.fn(async (r: CampaignRecord) => recordOf((r.revision ?? 0) + 1)),
  };
  const deps: BetweenHostDeps = {
    session,
    service: service as unknown as BetweenHostDeps["service"],
    send: (msg) => {
      if (!online) return false;
      sent.push(msg);
      return true;
    },
    onRequest: (next) => {
      handler = next;
      return () => void (handler = null);
    },
    holders: () => ({ hostId: "host", seats: holders }),
    judge: () => ({ deck: () => null, switched: () => null }),
    now: () => clock,
    after: (ms, run) => {
      const timer = { at: clock + ms, run, live: true };
      timers.push(timer);
      return () => void (timer.live = false);
    },
  };
  const advance = (ms: number): void => {
    clock += ms;
    for (const timer of timers.filter((candidate) => candidate.live && candidate.at <= clock)) {
      timer.live = false;
      timer.run();
    }
  };
  /** Delivers a request and waits for the driver to finish it (requests are queued). */
  const ask = async (msg: BetweenWireRequest, from?: string): Promise<void> => {
    // The room stamps who sent it; a test that names nobody is the holder of the seat when it sends.
    const sender = from ?? msg.from ?? holders.find((seat) => `h${seat.seatNumber}` === msg.seat)?.holder ?? undefined;
    handler!(msg, sender);
    await vi.waitFor(() => expect(sent.some((m) => m.kind === "campaign-result" && m.ref === msg.ref)).toBe(true));
  };
  const results = () =>
    sent.filter((m): m is Extract<BetweenOutgoing, { kind: "campaign-result" }> => m.kind === "campaign-result");
  const publishes = () =>
    sent.filter((m): m is Extract<BetweenOutgoing, { kind: "campaign-between" }> => m.kind === "campaign-between");
  return {
    view: () => view,
    set,
    session,
    answers,
    adopted,
    takeAnswers: (take: boolean) => void (answerTakes = take),
    sent,
    results,
    publishes,
    service,
    deps,
    advance,
    ask,
    setHolders: (next: BetweenSeatHolder[]) => void (holders = next),
    handler: () => handler,
    setOnline: (next: boolean) => void (online = next),
  };
}

const answerMsg = (key: string, picked: unknown, extra: Record<string, unknown> = {}): BetweenWireRequest =>
  ({ kind: "campaign-answer", runId: "run1", rev: 7, ref: 1, seat: "h2", key, picked, ...extra }) as BetweenWireRequest;

describe("publishing", () => {
  test("publishes the between state at start and on each change of the host's screen", () => {
    const r = rig();
    startBetweenHost(r.deps);
    expect(r.publishes()).toHaveLength(1);
    expect(r.publishes()[0]).toMatchObject({ runId: "run1", rev: 7, step: "aftermath" });
    expect(r.publishes()[0]!.prompts).toHaveLength(1);
    expect(r.publishes()[0]!.seats.map((seat) => [seat.seat, seat.status])).toEqual([
      ["h1", "done"],
      ["h2", "deciding"],
    ]);
    r.set({ pending: choiceOf({ seatNumber: 1, slot: "s2" }) });
    expect(r.publishes()).toHaveLength(2);
  });

  test("sends nothing until the run has loaded, and an unchanged state is not sent twice", () => {
    const r = rig();
    const view = r.view();
    r.set({ record: null });
    const host = startBetweenHost({ ...r.deps, session: { ...r.session, view: () => ({ ...view, record: null }) } });
    expect(r.publishes()).toHaveLength(0);
    r.set({ record: recordOf() });
    expect(r.publishes()).toHaveLength(1);
    host.holdersChanged();
    expect(r.publishes()).toHaveLength(1);
  });

  test("past a burst it waits and sends only the latest state when a send is free", () => {
    const r = rig();
    startBetweenHost(r.deps);
    for (let i = 0; i < PUBLISH_BURST + 4; i++) r.set({ pending: choiceOf({ slot: `s${i + 2}` }) });
    expect(r.publishes()).toHaveLength(PUBLISH_BURST);
    r.advance(PUBLISH_REFILL_MS - 1);
    expect(r.publishes()).toHaveLength(PUBLISH_BURST);
    r.advance(1);
    expect(r.publishes()).toHaveLength(PUBLISH_BURST + 1);
    expect((r.publishes().at(-1)!.prompts[0] as { slot: string }).slot).toBe(`s${PUBLISH_BURST + 4 + 1}`);
    r.advance(PUBLISH_REFILL_MS * 5);
    expect(r.publishes()).toHaveLength(PUBLISH_BURST + 1);
  });

  test("a roster change republishes the seat statuses", () => {
    const r = rig();
    const host = startBetweenHost(r.deps);
    r.setHolders([
      { seatNumber: 1, holder: "host", away: false },
      { seatNumber: 2, holder: null, away: true },
    ]);
    host.holdersChanged();
    expect(r.publishes().at(-1)!.seats[1]).toMatchObject({ status: "away", holder: null });
  });

  test("stop with the send budget used up still sends the final state when a send is free again", () => {
    const r = rig();
    const host = startBetweenHost(r.deps);
    for (let i = 0; i < PUBLISH_BURST + 2; i++) r.set({ pending: choiceOf({ slot: `s${i + 2}` }) });
    expect(r.publishes()).toHaveLength(PUBLISH_BURST);
    r.set({ step: "done", pending: null });
    host.stop();
    expect(r.publishes()).toHaveLength(PUBLISH_BURST);
    r.advance(PUBLISH_REFILL_MS);
    expect(r.publishes().at(-1)).toMatchObject({ step: "done" });
    expect(r.publishes()).toHaveLength(PUBLISH_BURST + 1);
  });

  test("a publish the room refused as rate limited is sent again after a second", () => {
    let refused: (() => void) | null = null;
    const r = rig();
    startBetweenHost({
      ...r.deps,
      onPublishRefused: (handler) => {
        refused = handler;
        return () => void (refused = null);
      },
    });
    expect(r.publishes()).toHaveLength(1);
    refused!();
    expect(r.publishes()).toHaveLength(1);
    r.advance(PUBLISH_REFILL_MS);
    expect(r.publishes()).toHaveLength(2);
  });

  test("a state the room's socket would not take is owed: retried after a refill, or at once on republish", () => {
    const r = rig();
    r.setOnline(false);
    const host = startBetweenHost(r.deps);
    expect(r.publishes()).toHaveLength(0);
    r.advance(PUBLISH_REFILL_MS * 3);
    expect(r.publishes()).toHaveLength(0);
    r.setOnline(true);
    r.advance(PUBLISH_REFILL_MS);
    expect(r.publishes()).toHaveLength(1);
    // Online again and unchanged: nothing more is sent, until the room's connection returns and the host says it again.
    r.advance(PUBLISH_REFILL_MS * 3);
    expect(r.publishes()).toHaveLength(1);
    host.republish();
    expect(r.publishes()).toHaveLength(2);
    expect(r.publishes()[1]).toEqual(r.publishes()[0]);
  });

  test("the final done state of a stop while disconnected goes out once the socket is back", () => {
    const r = rig();
    const host = startBetweenHost(r.deps);
    r.setOnline(false);
    r.set({ step: "done", pending: null });
    host.stop();
    expect(r.publishes().at(-1)!.step).not.toBe("done");
    r.advance(PUBLISH_REFILL_MS * 2);
    r.setOnline(true);
    r.advance(PUBLISH_REFILL_MS);
    expect(r.publishes().at(-1)).toMatchObject({ step: "done" });
  });

  test("after stop the retries of an unsent state are bounded", () => {
    const r = rig();
    const host = startBetweenHost(r.deps);
    r.setOnline(false);
    r.set({ step: "done", pending: null });
    host.stop();
    for (let i = 0; i < STOPPED_RETRIES + 5; i++) r.advance(PUBLISH_REFILL_MS);
    r.setOnline(true);
    r.advance(PUBLISH_REFILL_MS * 3);
    expect(r.publishes().at(-1)!.step).not.toBe("done");
  });

  test("stop sends a state still waiting when a send is free, then goes quiet", () => {
    const r = rig();
    const host = startBetweenHost(r.deps);
    r.set({ step: "done", pending: null });
    host.stop();
    expect(r.publishes().at(-1)!.step).toBe("done");
    r.set({ pending: choiceOf() });
    expect(r.handler()).toBeNull();
  });
});

describe("publish acknowledgement", () => {
  beforeEach(() => resetPublishHighWater());
  const rigAcked = () => {
    const r = rig();
    let ack: Parameters<NonNullable<BetweenHostDeps["onPublishAcked"]>>[0] | null = null;
    const deps: BetweenHostDeps = {
      ...r.deps,
      onPublishAcked: (handler) => {
        ack = handler;
        return () => void (ack = null);
      },
    };
    return {
      r,
      deps,
      ack: (seq: number) => ack?.({ runId: "run1", rev: 7, seq }),
      deliver: (a: Parameters<NonNullable<typeof ack>>[0]) => ack?.(a),
      subscribed: () => ack !== null,
    };
  };
  const seqs = (r: ReturnType<typeof rig>) => r.publishes().map((m) => m.seq);

  test("numbers its publishes, and sends the newest again with backoff until the room echoes it", () => {
    const { r, deps, ack } = rigAcked();
    startBetweenHost(deps);
    const first = r.publishes()[0]!.seq!;
    expect(first).toBeGreaterThan(0);
    r.advance(ACK_BASE_MS - 1);
    expect(r.publishes()).toHaveLength(1);
    r.advance(1);
    expect(r.publishes()).toHaveLength(2);
    // A retry of an unchanged state is the same message, the same number.
    expect(r.publishes()[1]).toEqual(r.publishes()[0]);
    // The second wait doubles.
    r.advance(ACK_BASE_MS * 2 - 1);
    expect(r.publishes()).toHaveLength(2);
    r.advance(1);
    expect(r.publishes()).toHaveLength(3);
    // An echo of an older publish does not settle the newest one.
    ack(first - 1);
    r.advance(ACK_MAX_MS);
    expect(r.publishes().length).toBeGreaterThan(3);
    const count = r.publishes().length;
    ack(first);
    r.advance(ACK_MAX_MS * 4);
    expect(r.publishes()).toHaveLength(count);
  });

  test("the resends are bounded", () => {
    const { r, deps, subscribed } = rigAcked();
    startBetweenHost(deps);
    for (let i = 0; i < ACK_RETRIES + 5; i++) r.advance(ACK_MAX_MS);
    expect(r.publishes()).toHaveLength(1 + ACK_RETRIES);
    expect(subscribed()).toBe(true);
  });

  test("the final done state keeps being sent after stop until it is echoed", () => {
    const { r, deps, ack, subscribed } = rigAcked();
    const host = startBetweenHost(deps);
    ack(r.publishes()[0]!.seq!);
    r.set({ step: "done", pending: null });
    host.stop();
    expect(r.publishes().at(-1)).toMatchObject({ step: "done" });
    const afterStop = r.publishes().length;
    r.advance(ACK_BASE_MS);
    r.advance(ACK_BASE_MS * 2);
    expect(r.publishes().length).toBe(afterStop + 2);
    expect(r.publishes().at(-1)).toMatchObject({ step: "done" });
    expect(subscribed()).toBe(true);
    ack(r.publishes().at(-1)!.seq!);
    expect(subscribed()).toBe(false);
    r.advance(ACK_MAX_MS * 4);
    expect(r.publishes().length).toBe(afterStop + 2);
  });

  test("after stop the done state is retried only within the bound", () => {
    const { r, deps, subscribed } = rigAcked();
    const host = startBetweenHost(deps);
    r.set({ step: "done", pending: null });
    host.stop();
    for (let i = 0; i < ACK_RETRIES + 5; i++) r.advance(ACK_MAX_MS);
    expect(subscribed()).toBe(false);
    const count = r.publishes().length;
    r.advance(ACK_MAX_MS * 4);
    expect(r.publishes()).toHaveLength(count);
  });

  test("a state other than done is not sent again after stop", () => {
    const { r, deps, subscribed } = rigAcked();
    const host = startBetweenHost(deps);
    host.stop();
    expect(subscribed()).toBe(false);
    r.advance(ACK_MAX_MS * 4);
    expect(r.publishes()).toHaveLength(1);
  });

  test("a new driver's publishes carry higher seqs than a stopped driver's done resends, so the room can tell them apart", () => {
    const { r, deps } = rigAcked();
    const first = startBetweenHost(deps);
    r.set({ step: "done", pending: null });
    first.stop();
    const oldSeqs = () => r.publishes().map((m) => m.seq!);
    r.advance(ACK_BASE_MS);
    const lastOld = Math.max(...oldSeqs());
    // The next visit's driver starts later on the same room (and shares the one clock of this rig).
    const before = r.publishes().length;
    startBetweenHost(deps);
    const fresh = r.publishes()[before]!;
    expect(fresh.seq!).toBeGreaterThan(lastOld);
    // The stopped driver's timer is still alive and sends its `done` again: its seq stays below the new driver's, which is
    // what the room compares for the same rev.
    r.advance(ACK_BASE_MS * 2);
    const stale = r
      .publishes()
      .slice(before + 1)
      .filter((m) => m.seq! < fresh.seq!);
    expect(stale.length).toBeGreaterThan(0);
    for (const resend of stale) expect(resend.step).toBe("done");
  });

  /** The room's rule for one rev: a lower seq than the kept one is dropped, an equal or higher one replaces. */
  const roomKeeping = () => {
    let kept: { rev: number; seq: number; step: string } | null = null;
    return {
      take: (m: { rev: number; seq?: number; step: string }) => {
        if (kept && m.rev < kept.rev) return;
        if (kept && m.rev === kept.rev && m.seq! < kept.seq) return;
        kept = { rev: m.rev, seq: m.seq!, step: m.step };
      },
      kept: () => kept,
    };
  };

  test("a new driver in the same millisecond, or after a clock rollback, numbers above the room's kept seq", () => {
    const { r, deps } = rigAcked();
    const first = startBetweenHost(deps);
    const firstSeq = r.publishes()[0]!.seq!;
    first.stop();
    // Same millisecond: the clock did not move.
    const before = r.publishes().length;
    startBetweenHost(deps);
    expect(r.publishes()[before]!.seq!).toBeGreaterThan(firstSeq);
    // A different tab or device, whose clock ran backwards: only the room's kept state says where to start.
    const kept = { runId: "run1", rev: 7, seq: 90_000 };
    const count = r.publishes().length;
    startBetweenHost({ ...deps, kept: () => kept });
    expect(r.publishes()[count]!.seq).toBe(90_001);
  });

  test("an old driver's done retry never overtakes the new driver, and the new driver's states are kept", () => {
    const { r, deps } = rigAcked();
    const room = roomKeeping();
    const old = startBetweenHost(deps);
    r.set({ step: "done", pending: null });
    old.stop();
    const oldDone = r.publishes().at(-1)!;
    expect(oldDone).toMatchObject({ step: "done" });
    room.take(oldDone);
    // The next visit's driver starts at once and the room has its states.
    r.set({ step: "aftermath", pending: choiceOf() });
    const before = r.publishes().length;
    startBetweenHost({ ...deps, kept: () => room.kept() && { runId: "run1", ...room.kept()! } });
    for (const m of r.publishes().slice(before)) room.take(m);
    const fresh = r.publishes()[before]!;
    expect(room.kept()).toMatchObject({ seq: fresh.seq, step: "aftermath" });
    // The old driver retries its done with its own number, below the new driver's, and the room keeps the new state.
    r.advance(ACK_BASE_MS * 4);
    const resends = r.publishes().slice(before + 1);
    const oldResends = resends.filter((m) => m.step === "done");
    expect(oldResends.length).toBeGreaterThan(0);
    for (const m of oldResends) {
      expect(m.seq).toBe(oldDone.seq);
      room.take(m);
    }
    for (const m of resends.filter((m) => m.step !== "done")) room.take(m);
    expect(room.kept()).toMatchObject({ step: "aftermath" });
  });

  test("a running driver numbered below the room's kept state takes a number above it when the room sends it back", () => {
    const { r, deps, ack } = rigAcked();
    startBetweenHost(deps);
    const first = r.publishes()[0]!.seq!;
    // The room echoes its kept state (a higher seq at the same rev) instead of storing the publish.
    ack(first + 500);
    expect(r.publishes()).toHaveLength(2);
    expect(r.publishes()[1]!.seq!).toBeGreaterThan(first + 500);
    ack(r.publishes()[1]!.seq!);
    r.advance(ACK_MAX_MS * 4);
    expect(r.publishes()).toHaveLength(2);
  });

  test("a stopped driver that finds a higher seq kept stops resending its done", () => {
    const { r, deps, ack, subscribed } = rigAcked();
    const host = startBetweenHost(deps);
    r.set({ step: "done", pending: null });
    host.stop();
    const sent = r.publishes().length;
    ack(r.publishes().at(-1)!.seq! + 1);
    expect(subscribed()).toBe(false);
    r.advance(ACK_MAX_MS * 4);
    expect(r.publishes()).toHaveLength(sent);
  });

  test("a state owed at stop is numbered at stop, below a driver that starts before it is sent", () => {
    const { r, deps } = rigAcked();
    const host = startBetweenHost(deps);
    // The burst is spent, so the next state waits for a send.
    for (let i = 0; i < PUBLISH_BURST; i++) r.set({ pending: choiceOf({ slot: `w${i}` }) });
    r.set({ step: "done", pending: null });
    host.stop();
    // The next visit's driver starts on an open question while the old driver's done is still waiting for a send.
    r.set({ step: "aftermath", pending: choiceOf() });
    const before = r.publishes().length;
    const next = startBetweenHost({ ...deps });
    const freshSeq = r.publishes()[before]!.seq!;
    r.advance(PUBLISH_REFILL_MS * 4);
    const doneSends = r
      .publishes()
      .slice(before)
      .filter((m) => m.step === "done");
    expect(doneSends.length).toBeGreaterThan(0);
    for (const m of doneSends) expect(m.seq!).toBeLessThan(freshSeq);
    next.stop();
  });

  test("two tabs numbering different states alike: the stale done never wins, and the other tab's state is kept", () => {
    const room = (() => {
      let kept: (BetweenOutgoing & { kind: "campaign-between" }) | null = null;
      return {
        // The room's rule: lower seq, or equal seq with other content, is bounced (the kept state goes back to the sender).
        take: (m: Extract<BetweenOutgoing, { kind: "campaign-between" }>) => {
          const key = (x: typeof m) => JSON.stringify([x.step, x.prompts, x.proposals, x.locked, x.seats]);
          if (kept && m.rev === kept.rev && (m.seq! < kept.seq! || (m.seq === kept.seq && key(m) !== key(kept)))) {
            return kept;
          }
          kept = m;
          return null;
        },
        kept: () => kept,
      };
    })();
    // Tab A: stored seq 40, then stop() stamps its `done` as 41 and the send fails.
    const a = rigAcked();
    const hostA = startBetweenHost(a.deps);
    room.take(a.r.publishes()[0]!);
    a.r.setOnline(false);
    a.r.set({ step: "done", pending: null });
    hostA.stop();
    // Tab B has its own high-water mark and reads kept 40 (rigged to the number tab A's stop used).
    const sentA = a.r.publishes().length;
    const doneSeq = a.r.publishes()[0]!.seq! + 1;
    resetPublishHighWater();
    const b = rigAcked();
    const hostB = startBetweenHost({ ...b.deps, kept: () => ({ runId: "run1", rev: 7, seq: doneSeq - 1 }) });
    const stateB = b.r.publishes()[0]!;
    expect(stateB.seq).toBe(doneSeq);
    expect(room.take(stateB)).toBeNull();
    // A reconnects and resends its done 41: the room bounces it, and A sees kept 41 with other content.
    a.r.setOnline(true);
    a.r.advance(PUBLISH_REFILL_MS * 2);
    const resent = a.r.publishes().slice(sentA);
    expect(resent.length).toBeGreaterThan(0);
    for (const m of resent) {
      expect(m.seq).toBe(doneSeq);
      const bounced = room.take(m);
      expect(bounced).not.toBeNull();
      a.deliver({ runId: "run1", rev: 7, seq: bounced!.seq!, content: bounced! });
    }
    expect(room.kept()).toMatchObject({ step: "aftermath" });
    // A is stopped: it takes the bounce as outranked and stops, not as its ack.
    const count = a.r.publishes().length;
    a.r.advance(ACK_MAX_MS * 4);
    expect(a.r.publishes()).toHaveLength(count);
    hostB.stop();
  });

  test("two running drivers sharing one room both publish at the same rev: their resends stop and one state is kept", () => {
    const state = { kept: null as Extract<BetweenOutgoing, { kind: "campaign-between" }> | null };
    const key = (x: Extract<BetweenOutgoing, { kind: "campaign-between" }>) =>
      JSON.stringify([x.step, x.prompts, x.proposals, x.locked, x.seats]);
    const make = () => {
      const r = rig();
      const acks = new Set<(a: { runId: string; rev: number; seq: number; content?: never }) => void>();
      const deps: BetweenHostDeps = {
        ...r.deps,
        onPublishAcked: (handler) => {
          acks.add(handler as never);
          return () => void acks.delete(handler as never);
        },
        kept: () => state.kept && { runId: "run1", rev: state.kept.rev, seq: state.kept.seq! },
      };
      return { r, deps, acks };
    };
    const one = make();
    const two = make();
    two.r.setHolders([
      { seatNumber: 1, holder: "host", holderName: "Other", away: false },
      { seatNumber: 2, holder: "guest", holderName: "Guest", away: false },
    ]);
    const hosts = [startBetweenHost(one.deps), startBetweenHost(two.deps)];
    const rigs = [one, two];
    const delivered = [0, 0];
    // Every publish goes through the one room, and the room echoes the kept state to everyone (the sender included).
    const pump = (): void => {
      for (let i = 0; i < 2; i++) {
        const sent = rigs[i]!.r.publishes();
        for (const m of sent.slice(delivered[i])) {
          const k = state.kept;
          if (!(k && m.rev === k.rev && (m.seq! < k.seq! || (m.seq === k.seq && key(m) !== key(k))))) state.kept = m;
          for (const rg of rigs)
            for (const ack of rg.acks)
              ack({ runId: "run1", rev: state.kept!.rev, seq: state.kept!.seq!, content: state.kept as never });
        }
        delivered[i] = sent.length;
      }
    };
    for (let i = 0; i < 40; i++) {
      pump();
      for (const rg of rigs) rg.r.advance(ACK_MAX_MS);
    }
    pump();
    const totals = rigs.map((rg) => rg.r.publishes().length);
    for (const rg of rigs) rg.r.advance(ACK_MAX_MS * 8);
    pump();
    expect(rigs.map((rg) => rg.r.publishes().length)).toEqual(totals);
    expect(state.kept).not.toBeNull();
    for (const h of hosts) h.stop();
  });

  test("without the echo hook the publishes carry no seq and are never resent", () => {
    const r = rig();
    startBetweenHost(r.deps);
    r.advance(ACK_MAX_MS * 4);
    expect(r.publishes()).toHaveLength(1);
    expect(seqs(r)).toEqual([undefined]);
  });
});

describe("answers", () => {
  const mine = choiceOf();
  const key = betweenKeyOf(mine);

  test("a holder's legal answer goes into the fold and is answered ok with its ref", async () => {
    const r = rig();
    startBetweenHost(r.deps);
    await r.ask(answerMsg(key, ["a"], { ref: 5 }));
    expect(r.answers).toEqual([{ instructionId: "i1", slot: "s1", seatNumber: 2, picked: ["a"] }]);
    expect(r.results()[0]).toEqual({ kind: "campaign-result", runId: "run1", rev: 7, ref: 5, seat: "h2", to: "guest" });
  });

  test("the result goes to the participant the room stamped as the sender, not the seat's holder now", async () => {
    const r = rig();
    startBetweenHost(r.deps);
    // Seat h2 was handed to "guest" after "ann" asked: the result is still ann's.
    await r.ask(answerMsg(key, ["a"], { ref: 5, from: "ann" }));
    expect(r.results()[0]).toMatchObject({ ref: 5, seat: "h2", to: "ann" });
  });

  test("the seat's pick stays shown beside the next question of the same printed choice", async () => {
    const r = rig({ pending: choiceOf({ seatNumber: 2, exclusive: true }) });
    startBetweenHost(r.deps);
    r.session.answer = async (answer) => {
      r.answers.push(answer);
      r.set({ pending: choiceOf({ seatNumber: 1, exclusive: true }) });
      return true;
    };
    await r.ask(answerMsg(betweenKeyOf(choiceOf({ seatNumber: 2 })), ["b"]));
    const prompts = r.publishes().at(-1)!.prompts as unknown as { seatNumber: number; picked: string[] | null }[];
    expect(prompts.map((prompt) => [prompt.seatNumber, prompt.picked])).toEqual([
      [2, ["b"]],
      [1, null],
    ]);
    r.set({ pending: choiceOf({ instructionId: "other" }) });
    expect(r.publishes().at(-1)!.prompts).toHaveLength(1);
  });

  test("a refused answer is answered with the reason and nothing reaches the fold", async () => {
    const r = rig();
    startBetweenHost(r.deps);
    await r.ask(answerMsg(key, ["zzz"], { ref: 2 }));
    await r.ask(answerMsg(key, ["a"], { ref: 3, rev: 6 }));
    await r.ask(answerMsg(key, ["a"], { ref: 4, seat: "h1" }));
    await r.ask(answerMsg("nope", ["a"], { ref: 5 }));
    await r.ask(answerMsg(key, "a", { ref: 6 }));
    expect(r.answers).toEqual([]);
    expect(r.results().map((m) => [m.ref, m.refused])).toEqual([
      [2, "illegal"],
      [3, "stale"],
      [4, "not-yours"],
      [5, "not-offered"],
      [6, "illegal"],
    ]);
    expect(r.results().every((m) => typeof m.reason === "string" && m.reason.length > 0)).toBe(true);
  });

  test("a screen that cannot take the answer refuses it as stale and forgets the pick", async () => {
    const r = rig();
    startBetweenHost(r.deps);
    r.takeAnswers(false);
    await r.ask(answerMsg(key, ["a"], { ref: 8 }));
    expect(r.results()[0]).toMatchObject({ ref: 8, refused: "stale" });
    expect((r.publishes().at(-1)!.prompts[0] as { picked: unknown }).picked).toBeNull();
  });

  test("a fold that fails and restores the question before it returns never leaves both copies in the entries, and the same answer goes through on a retry", async () => {
    const r = rig();
    let folds = 0;
    const session: BetweenSession = {
      ...r.session,
      answer: async (answer) => {
        folds += 1;
        if (folds === 1) {
          // The flow puts the question back (a new view of the same pending) before it says the answer was not taken.
          r.set({ pending: choiceOf() });
          return false;
        }
        r.answers.push(answer);
        r.set({ pending: null, step: "edit" });
        return true;
      },
    };
    startBetweenHost({ ...r.deps, session });
    await r.ask(answerMsg(key, ["a"], { ref: 8 }));
    expect(r.results()[0]).toMatchObject({ ref: 8, refused: "stale" });
    // Nothing published holds one key twice, and the question is open and unanswered.
    for (const state of r.publishes()) {
      const keys = (state.prompts as readonly { key: string }[]).map((prompt) => prompt.key);
      expect(new Set(keys).size).toBe(keys.length);
    }
    expect(r.publishes().at(-1)!.prompts).toHaveLength(1);
    expect((r.publishes().at(-1)!.prompts[0] as { picked: unknown }).picked).toBeNull();
    await r.ask(answerMsg(key, ["a"], { ref: 9 }));
    expect(r.results().find((m) => m.ref === 9)).not.toHaveProperty("refused");
    expect(r.answers).toHaveLength(1);
  });

  test("the screen's own reason for refusing an answer reaches the guest's result, and none falls back to the busy line", async () => {
    const r = rig();
    let reason: string | null = "The fold failed; try again.";
    r.session.answerRefusal = () => reason;
    startBetweenHost(r.deps);
    r.takeAnswers(false);
    await r.ask(answerMsg(key, ["a"], { ref: 8 }));
    reason = null;
    await r.ask(answerMsg(key, ["a"], { ref: 9 }));
    const byRef = (ref: number) => r.results().find((m) => m.ref === ref)!;
    expect(byRef(8)).toMatchObject({ refused: "stale", reason: "The fold failed; try again.", to: "guest" });
    expect(byRef(9)).toMatchObject({ refused: "stale" });
    expect(byRef(9).reason).not.toBe("The fold failed; try again.");
  });

  test("a request the driver cannot read still gets its result, and a bad ref gets none", async () => {
    const r = rig();
    startBetweenHost(r.deps);
    r.handler()!(
      { kind: "campaign-edit", runId: "run1", rev: 7, ref: 9, seat: "h2", edit: "deck", payload: { hero: 3 } },
      "guest",
    );
    await vi.waitFor(() => expect(r.results()).toHaveLength(1));
    expect(r.results()[0]).toMatchObject({ ref: 9, refused: "illegal" });
    r.handler()!(answerMsg(key, ["a"], { ref: 1.5 }), "guest");
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(r.results()).toHaveLength(1);
  });

  test("the sender comes from the room; a request it names nobody for is refused and goes unanswered", async () => {
    const r = rig();
    startBetweenHost(r.deps);
    await r.ask(answerMsg(key, ["a"], { ref: 1 }), "intruder");
    expect(r.results()[0]).toMatchObject({ refused: "not-yours" });
    r.handler()!(answerMsg(key, ["a"], { ref: 2 }));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(r.results()).toHaveLength(1);
    expect(r.answers).toHaveLength(0);
  });

  test("a queued request is judged as its sender, not as whoever holds the seat when it runs", async () => {
    const r = rig({ pending: null, step: "edit" });
    r.setHolders([
      { seatNumber: 1, holder: "ann", holderName: "Ann", away: false },
      { seatNumber: 2, holder: "guest", holderName: "Guest", away: false },
    ]);
    startBetweenHost(r.deps);
    let release!: () => void;
    r.service.setSeatRewardIncluded.mockImplementationOnce(
      (rec: CampaignRecord) =>
        new Promise<CampaignRecord>((resolve) => {
          release = () => resolve(recordOf((rec.revision ?? 0) + 1));
        }),
    );
    const edit = (ref: number, seat: string, included: boolean, rev: number): BetweenWireRequest => ({
      kind: "campaign-edit",
      runId: "run1",
      rev,
      ref,
      seat,
      edit: "reward",
      payload: { cardId: "reward1", included },
    });
    // The guest's own write is still running when Ann asks for h1.
    r.handler()!(edit(1, "h2", false, 7), "guest");
    await vi.waitFor(() => expect(r.service.setSeatRewardIncluded).toHaveBeenCalledOnce());
    // Ann saw the revision the guest's write produces, so her request is not stale when it runs.
    r.handler()!(edit(2, "h1", false, 8), "ann");
    // The seat is handed to Bob before Ann's request gets its turn.
    r.setHolders([
      { seatNumber: 1, holder: "bob", holderName: "Bob", away: false },
      { seatNumber: 2, holder: "guest", holderName: "Guest", away: false },
    ]);
    release();
    await vi.waitFor(() => expect(r.results()).toHaveLength(2));
    expect(r.results()[1]).toMatchObject({ ref: 2, to: "ann", refused: "not-yours" });
    expect(r.service.setSeatRewardIncluded).toHaveBeenCalledOnce();
    // Bob's own request afterwards is accepted.
    await r.ask(edit(3, "h1", false, 8), "bob");
    expect(r.results()[2]).toMatchObject({ ref: 3, to: "bob" });
    expect(r.results()[2]).not.toHaveProperty("refused");
    expect(r.service.setSeatRewardIncluded).toHaveBeenCalledTimes(2);
  });
});

describe("edits", () => {
  const editStep = () => rig({ pending: null, step: "edit" });

  test("a legal deck edit is written through the service and the new revision published", async () => {
    const r = editStep();
    startBetweenHost(r.deps);
    await r.ask({
      kind: "campaign-edit",
      runId: "run1",
      rev: 7,
      ref: 1,
      seat: "h2",
      edit: "deck",
      payload: roomDeck("hero2"),
    });
    expect(r.service.setSeatDeck).toHaveBeenCalledOnce();
    expect(r.service.setSeatDeck.mock.calls[0]![1]).toBe(2);
    expect(r.results()[0]).toMatchObject({ ref: 1, rev: 8 });
    expect(r.results()[0]).not.toHaveProperty("refused");
    expect(r.publishes().at(-1)!.rev).toBe(8);
  });

  test("the deck the guest took it from is written with a deck edit and a hero switch (issue #1655)", async () => {
    const seats = recordOf().seats.map((seat) => ({ ...seat, heroSwitchOffers: [{ identityCardId: "namor" }] }));
    const written = async (edit: "deck" | "switch", hero: string) => {
      const r = rig({ pending: null, step: "edit", record: recordOf(7, { seats }) });
      startBetweenHost(r.deps);
      const payload = { ...roomDeck(hero), deckId: "deck-9" } as never;
      await r.ask({ kind: "campaign-edit", runId: "run1", rev: 7, ref: 1, seat: "h2", edit, payload });
      return edit === "deck" ? r.service.setSeatDeck.mock.lastCall?.[5] : r.service.switchSeatHero.mock.lastCall?.[4];
    };
    expect(await written("deck", "hero2")).toMatchObject({ deckId: "deck-9" });
    expect(await written("switch", "namor")).toMatchObject({ deckId: "deck-9" });
  });

  test("another hero's deck, a refused deck and an edit with the issue composed write nothing", async () => {
    const r = editStep();
    startBetweenHost({ ...r.deps, judge: () => ({ deck: () => "Too many copies.", switched: () => null }) });
    await r.ask({
      kind: "campaign-edit",
      runId: "run1",
      rev: 7,
      ref: 1,
      seat: "h2",
      edit: "deck",
      payload: roomDeck("hero1"),
    });
    await r.ask({
      kind: "campaign-edit",
      runId: "run1",
      rev: 7,
      ref: 2,
      seat: "h2",
      edit: "deck",
      payload: roomDeck("hero2"),
    });
    expect(r.results().map((m) => [m.ref, m.refused])).toEqual([
      [1, "illegal"],
      [2, "illegal"],
    ]);
    expect(r.results()[1]!.reason).toBe("Too many copies.");
    expect(r.service.setSeatDeck).not.toHaveBeenCalled();
    r.set({ record: recordOf(7, { attempt: { nodeId: "n1" } }) });
    await r.ask({
      kind: "campaign-edit",
      runId: "run1",
      rev: 7,
      ref: 3,
      seat: "h2",
      edit: "reward",
      payload: { cardId: "reward1", included: true },
    });
    expect(r.results()[2]).toMatchObject({ refused: "illegal" });
    expect(r.service.setSeatRewardIncluded).not.toHaveBeenCalled();
  });

  test("a reward and a freeze go through their own service calls; an unoffered switch does not", async () => {
    const r = editStep();
    startBetweenHost(r.deps);
    await r.ask({
      kind: "campaign-edit",
      runId: "run1",
      rev: 7,
      ref: 1,
      seat: "h2",
      edit: "reward",
      payload: { cardId: "reward1", included: false },
    });
    expect(r.service.setSeatRewardIncluded.mock.calls[0]!.slice(1)).toEqual([2, "reward1", false]);
    await r.ask({
      kind: "campaign-edit",
      runId: "run1",
      rev: 8,
      ref: 2,
      seat: "h2",
      edit: "switch",
      payload: roomDeck("namor"),
    });
    expect(r.results()[1]).toMatchObject({ refused: "not-offered" });
    expect(r.service.switchSeatHero).not.toHaveBeenCalled();
  });

  test("a write that fails reloads the run: a moved revision is stale, otherwise illegal with the service's line", async () => {
    const r = editStep();
    startBetweenHost(r.deps);
    r.service.setSeatDeck.mockRejectedValueOnce(new Error("the run changed"));
    await r.ask({
      kind: "campaign-edit",
      runId: "run1",
      rev: 7,
      ref: 1,
      seat: "h2",
      edit: "deck",
      payload: roomDeck("hero2"),
    });
    expect(r.results()[0]).toMatchObject({ refused: "stale" });
    expect(r.publishes().at(-1)!.rev).toBe(8);
    r.service.load.mockResolvedValueOnce(recordOf(8));
    r.service.setSeatDeck.mockRejectedValueOnce(new Error("pack version clash"));
    await r.ask({
      kind: "campaign-edit",
      runId: "run1",
      rev: 8,
      ref: 2,
      seat: "h2",
      edit: "deck",
      payload: roomDeck("hero2"),
    });
    expect(r.results()[1]).toMatchObject({ refused: "illegal", reason: "pack version clash" });
  });

  test("an accepted edit hands the newer record to the screen; edits after done are refused", async () => {
    const r = editStep();
    startBetweenHost(r.deps);
    await r.ask({
      kind: "campaign-edit",
      runId: "run1",
      rev: 7,
      ref: 1,
      seat: "h2",
      edit: "reward",
      payload: { cardId: "reward1", included: true },
    });
    expect(r.adopted.map((record) => record.revision)).toEqual([8]);
    r.set({ step: "done" });
    await r.ask({
      kind: "campaign-edit",
      runId: "run1",
      rev: 8,
      ref: 2,
      seat: "h2",
      edit: "reward",
      payload: { cardId: "reward1", included: false },
    });
    expect(r.results()[1]).toMatchObject({ refused: "stale" });
    expect(r.service.setSeatRewardIncluded).toHaveBeenCalledOnce();
  });

  test("the screen's older copy of the run never replaces the driver's newer one", async () => {
    const r = editStep();
    startBetweenHost(r.deps);
    await r.ask({
      kind: "campaign-edit",
      runId: "run1",
      rev: 7,
      ref: 1,
      seat: "h2",
      edit: "reward",
      payload: { cardId: "reward1", included: true },
    });
    r.set({ step: "done", record: recordOf(7) });
    expect(r.publishes().at(-1)).toMatchObject({ step: "done", rev: 8 });
  });

  test("requests are handled in arrival order, one at a time", async () => {
    const r = editStep();
    startBetweenHost(r.deps);
    const order: number[] = [];
    r.service.setSeatDeck.mockImplementation(async (record: CampaignRecord) => {
      order.push(record.revision as number);
      await new Promise((resolve) => setTimeout(resolve, 5));
      return recordOf((record.revision as number) + 1);
    });
    const deck = (ref: number, rev: number): BetweenWireRequest => ({
      kind: "campaign-edit",
      runId: "run1",
      rev,
      ref,
      seat: "h2",
      edit: "deck",
      payload: roomDeck("hero2"),
    });
    r.handler()!(deck(1, 7), "guest");
    r.handler()!(deck(2, 7), "guest");
    await vi.waitFor(() => expect(r.results()).toHaveLength(2));
    // The second was made against revision 7, which the first write moved on.
    expect(order).toEqual([7]);
    expect(r.results().map((m) => m.refused)).toEqual([undefined, "stale"]);
  });
});

describe("group proposals", () => {
  const group = choiceOf({ chooser: "group", seatNumber: null });
  const key = betweenKeyOf(group);

  test("the host's screen hears each change (a proposal, a mark, the roster) until it unsubscribes", async () => {
    const r = rig({ pending: group });
    const host = startBetweenHost(r.deps);
    let heard = 0;
    const off = host.onChange(() => void heard++);
    host.propose(key, ["a"]);
    expect(heard).toBe(1);
    await r.ask({ kind: "campaign-mark", runId: "run1", rev: 7, ref: 1, seat: "h2", proposalKey: key, mark: "fine" });
    expect(heard).toBe(2);
    host.holdersChanged();
    expect(heard).toBe(3);
    off();
    host.holdersChanged();
    expect(heard).toBe(3);
  });

  test("a mark is recorded and published; a locked proposal takes no more marks", async () => {
    const r = rig({ pending: group });
    const host = startBetweenHost(r.deps);
    await r.ask({ kind: "campaign-mark", runId: "run1", rev: 7, ref: 1, seat: "h2", proposalKey: key, mark: "wait" });
    expect(r.publishes().at(-1)!.proposals[0]!.marks).toEqual({ 2: "wait" });
    host.propose(key, ["a"]);
    // The fold takes the answer but the question stays on the host's screen (it has not moved on yet).
    r.session.answer = async (answer) => {
      r.answers.push(answer);
      return true;
    };
    expect(await host.lock(key)).toEqual({ ok: true });
    expect(r.publishes().at(-1)!.locked).toEqual([key]);
    await r.ask({ kind: "campaign-mark", runId: "run1", rev: 7, ref: 2, seat: "h2", proposalKey: key, mark: "fine" });
    expect(r.results()[1]).toMatchObject({ ref: 2, refused: "stale" });
    expect(r.publishes().at(-1)!.proposals[0]!.marks).toEqual({ 2: "wait" });
  });

  test("the host proposes, seats see it, and Lock puts the pick into the fold whatever the marks say", async () => {
    const r = rig({ pending: group });
    const host = startBetweenHost(r.deps);
    expect(host.propose(key, ["zzz"])).toMatchObject({ refused: "illegal" });
    expect(host.propose(key, ["b"])).toEqual({ ok: true });
    expect(r.publishes().at(-1)!.proposals[0]).toMatchObject({ proposed: ["b"], locked: false });
    await r.ask({ kind: "campaign-mark", runId: "run1", rev: 7, ref: 1, seat: "h2", proposalKey: key, mark: "wait" });
    expect(await host.lock(key)).toEqual({ ok: true });
    expect(r.answers).toEqual([{ instructionId: "i1", slot: "s1", seatNumber: null, picked: ["b"] }]);
  });

  test("Lock needs a proposal, and a fold that will not take it leaves the proposal unlocked", async () => {
    const r = rig({ pending: group });
    const host = startBetweenHost(r.deps);
    expect(await host.lock(key)).toMatchObject({ refused: "illegal" });
    host.propose(key, ["a"]);
    r.takeAnswers(false);
    expect(await host.lock(key)).toMatchObject({ refused: "stale" });
    expect(r.publishes().at(-1)!.proposals[0]!.locked).toBe(false);
    expect(await host.lock("nope")).toMatchObject({ refused: "not-offered" });
  });

  test("a guest cannot answer a group question", async () => {
    const r = rig({ pending: group });
    startBetweenHost(r.deps);
    await r.ask(answerMsg(key, ["a"]));
    expect(r.results()[0]).toMatchObject({ refused: "not-yours" });
  });

  test("a first-player answer the fold refuses takes its lock back", async () => {
    const first = choiceOf({ chooser: "firstPlayer", seatNumber: null });
    const r = rig({ pending: first });
    startBetweenHost({ ...r.deps, firstPlayerSeat: () => 2 });
    r.takeAnswers(false);
    await r.ask(answerMsg(betweenKeyOf(first), ["a"], { ref: 1 }));
    expect(r.results()[0]).toMatchObject({ refused: "stale" });
    expect(r.publishes().at(-1)!.locked).toEqual([]);
    r.takeAnswers(true);
    await r.ask(answerMsg(betweenKeyOf(first), ["a"], { ref: 2 }));
    expect(r.results()[1]).not.toHaveProperty("refused");
  });

  test("a first-player question is answered by its seat's holder and locks as it goes in", async () => {
    const first = choiceOf({ chooser: "firstPlayer", seatNumber: null });
    const r = rig({ pending: first });
    startBetweenHost({ ...r.deps, firstPlayerSeat: () => 2 });
    r.session.answer = async (answer) => {
      r.answers.push(answer);
      return true;
    };
    await r.ask(answerMsg(betweenKeyOf(first), ["a"]));
    expect(r.answers).toHaveLength(1);
    expect(r.publishes().at(-1)!.locked).toEqual([betweenKeyOf(first)]);
  });
});

describe("the host answering for an away seat", () => {
  const mine = choiceOf();
  const key = betweenKeyOf(mine);
  const away: BetweenSeatHolder[] = [
    { seatNumber: 1, holder: "host", away: false },
    { seatNumber: 2, holder: "guest", away: true },
  ];

  test("the host's answer for an away seat goes through the same checks and the fold", async () => {
    const r = rig();
    const host = startBetweenHost(r.deps);
    r.setHolders(away);
    expect(await host.submitAsHost({ kind: "campaign-answer", seat: "h2", key, picked: ["b"] })).toEqual({ ok: true });
    expect(r.answers).toEqual([{ instructionId: "i1", slot: "s1", seatNumber: 2, picked: ["b"] }]);
    // Nobody holds the seat to read a result.
    expect(r.results()).toHaveLength(0);
  });

  test("the host cannot answer for a seat whose holder is present, nor with a bad pick", async () => {
    const r = rig();
    const host = startBetweenHost(r.deps);
    expect(await host.submitAsHost({ kind: "campaign-answer", seat: "h2", key, picked: ["a"] })).toMatchObject({
      refused: "not-yours",
    });
    r.setHolders(away);
    expect(await host.submitAsHost({ kind: "campaign-answer", seat: "h2", key, picked: ["zzz"] })).toMatchObject({
      refused: "illegal",
    });
    expect(r.answers).toEqual([]);
  });

  test("the host edits an away seat's deck through the service", async () => {
    const r = rig({ pending: null, step: "edit" });
    const host = startBetweenHost(r.deps);
    r.setHolders(away);
    expect(
      await host.submitAsHost({ kind: "campaign-edit", seat: "h2", edit: "deck", payload: roomDeck("hero2") }),
    ).toEqual({
      ok: true,
    });
    expect(r.service.setSeatDeck).toHaveBeenCalledOnce();
  });
});

describe("a request that reaches a host with no driver (the room changed hands)", () => {
  test("is answered stale, to the one who asked, with its ref and the host's revision", () => {
    expect(staleResultOf({ runId: "run1", ref: 4, seat: "h2" }, "guest-2", 9)).toMatchObject({
      kind: "campaign-result",
      to: "guest-2",
      runId: "run1",
      rev: 9,
      ref: 4,
      seat: "h2",
      refused: "stale",
    });
  });

  test("a request with no named sender or no usable ref has nobody to answer", () => {
    expect(staleResultOf({ runId: "run1", ref: 4, seat: "h2" }, undefined, 9)).toBeNull();
    expect(staleResultOf({ runId: "run1", ref: 4, seat: "h2" }, "", 9)).toBeNull();
    expect(staleResultOf({ runId: "run1", ref: -1, seat: "h2" }, "g", 9)).toBeNull();
    expect(staleResultOf({ runId: "run1", ref: 1.5, seat: "h2" }, "g", 9)).toBeNull();
  });
});
