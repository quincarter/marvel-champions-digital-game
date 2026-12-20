import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { listPassVerifier } from "./durable-objects.js";
import { GameRoomLogic, sha256Hex, type RoomDirectoryHooks, type RoomSocket } from "./game-room.js";
import { LIVE_PUBLISH_MIN_MS, type LiveRoomEntry, type Participant, type ServerMessage } from "./room-protocol.js";
import { makeServerPass } from "./server-pass.js";
import { LISTING_SERVER_ID, SERVER_PASS_CLOCK_SLACK_MS, SERVER_PASS_TTL_MS } from "./server-pass-protocol.js";
import { MemoryStorage, makeEnv } from "./test-support.js";

// The room lists only for an account on the official server (#1598); passes are the real ones, made and read by the service's code.
const TOKEN = "T".repeat(32);
const BUILD = { appVersion: "1.2.3", contentVersion: "c9", rules: "r1" };
const CODE = "K7M2PQ";
const START = 1_000_000;
const env = makeEnv({ ACCOUNT_KEY_SECRET: "s".repeat(40) });

class FakeSocket implements RoomSocket {
  readonly sent: ServerMessage[] = [];
  attachment: Participant | null = null;
  send(text: string) {
    this.sent.push(JSON.parse(text) as ServerMessage);
  }
  close() {}
  getParticipant() {
    return this.attachment;
  }
  setParticipant(p: Participant) {
    this.attachment = p;
  }
  clearParticipant() {
    this.attachment = null;
  }
  get refusals() {
    return this.sent.flatMap((m) => (m.kind === "refused" ? [m.reason as string] : []));
  }
  get caps() {
    return this.sent.flatMap((m) => (m.kind === "welcome" ? [...m.caps] : []));
  }
}

const passFor = async (over: { server?: string; via?: "account" | "code"; space?: string; at?: number } = {}) =>
  (await makeServerPass(
    env,
    { server: over.server ?? LISTING_SERVER_ID, spaceId: over.space ?? "a1".repeat(16), via: over.via ?? "account" },
    over.at ?? START,
    (n) => new Uint8Array(n).fill(7),
  ))!.pass;

async function setup(opts: { account?: boolean; listAll?: boolean; lang?: string } = {}) {
  const storage = new MemoryStorage();
  const clock = { now: START };
  const entries: Omit<LiveRoomEntry, "updatedAt">[] = [];
  const hooks: RoomDirectoryHooks = {
    upsert: async (entry) => void entries.push(entry),
    remove: async () => {},
  };
  const limits = {
    maxParticipants: 25,
    maxMessageBytes: 64 * 1024,
    maxLogBytes: 8 * 1024 * 1024,
    ...(opts.listAll ? { listAll: true } : {}),
    ...(opts.account === false ? {} : { verifyListPass: listPassVerifier(env) }),
  };
  const room = new GameRoomLogic(storage, limits, () => clock.now, undefined, hooks);
  await room.create(await sha256Hex(TOKEN), clock.now, { code: CODE, roomId: "AAAAAAAAAAAA" });
  const send = (s: RoomSocket, m: unknown) => room.message(s, JSON.stringify({ v: 1, ...(m as object) }));
  const host = async () => {
    const s = new FakeSocket();
    await send(s, {
      ch: "room",
      kind: "hello",
      caps: ["watch", "chat", "seats"],
      build: BUILD,
      token: TOKEN,
      name: "Hosty",
      ...(opts.lang ? { lang: opts.lang } : {}),
    });
    return s;
  };
  const lobbySet = (s: RoomSocket, patch: object) => send(s, { ch: "room", kind: "lobby-set", ...patch });
  const settle = async () => {
    await vi.advanceTimersByTimeAsync(LIVE_PUBLISH_MIN_MS);
    await vi.advanceTimersByTimeAsync(0);
  };
  return { room, storage, clock, entries, host, lobbySet, send, settle, limits };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("listing a room needs an account (#1598)", () => {
  it("a room that asks for an account says so in its welcome; one without the hook does not", async () => {
    expect((await (await setup()).host()).caps).toContain("list-pass");
    expect((await (await setup({ account: false })).host()).caps).not.toContain("list-pass");
    expect((await (await setup({ listAll: true })).host()).caps).not.toContain("list-pass");
  });

  it("refuses to list without a pass, and applies nothing else in that lobby-set", async () => {
    const { host, lobbySet, entries, settle } = await setup();
    const h = await host();
    await lobbySet(h, { seats: [{ id: "s1" }], settings: { listed: true, chat: false } });
    await settle();
    expect(h.refusals).toEqual(["list-needs-account"]);
    expect(entries).toEqual([]);
    // Nothing else in that lobby-set was applied: chat is still on and no seat was added.
    const lobby = [...h.sent].reverse().find((m) => m.kind === "lobby") as
      | { settings: { chat: boolean }; seats: unknown[] }
      | undefined;
    expect(lobby?.settings.chat).toBe(true);
    expect(lobby?.seats).toEqual([]);
  });

  it("refuses a recovery-code pass, a pass for another server, an expired pass and junk", async () => {
    const { host, lobbySet, entries, settle, clock } = await setup();
    const h = await host();
    const tries = [await passFor({ via: "code" }), await passFor({ server: "5e".repeat(16) }), "mcp1.not.apass"];
    for (const listPass of tries) await lobbySet(h, { seats: [{ id: "s1" }], settings: { listed: true }, listPass });
    clock.now = START + SERVER_PASS_TTL_MS + SERVER_PASS_CLOCK_SLACK_MS + 1;
    await lobbySet(h, { seats: [{ id: "s1" }], settings: { listed: true }, listPass: await passFor() });
    await settle();
    expect(h.refusals).toEqual(Array(4).fill("list-needs-account"));
    expect(entries).toEqual([]);
  });

  it("lists with an account pass, and the listing's hostId is the pass's player", async () => {
    const { host, lobbySet, entries, settle } = await setup();
    const h = await host();
    await lobbySet(h, { seats: [{ id: "s1" }], settings: { listed: true }, listPass: await passFor() });
    await settle();
    expect(h.refusals).toEqual([]);
    expect(entries).toHaveLength(1);
    expect(entries[0]!.hostId).toMatch(/^[A-Za-z0-9_-]{20}$/);
    // The same account is the same host in another room; another account is another host.
    const again = await setup();
    const h2 = await again.host();
    await again.lobbySet(h2, {
      seats: [{ id: "s1" }],
      settings: { listed: true },
      listPass: await passFor({ at: START + 5 }),
    });
    await again.settle();
    expect(again.entries[0]!.hostId).toBe(entries[0]!.hostId);
    const other = await setup();
    const h3 = await other.host();
    await other.lobbySet(h3, {
      seats: [{ id: "s1" }],
      settings: { listed: true },
      listPass: await passFor({ space: "b2".repeat(16) }),
    });
    await other.settle();
    expect(other.entries[0]!.hostId).not.toBe(entries[0]!.hostId);
  });

  it("a change that keeps the room listed needs no pass, and turning listing off clears the host", async () => {
    const { host, lobbySet, entries, settle, storage } = await setup();
    const h = await host();
    await lobbySet(h, { seats: [{ id: "s1" }], settings: { listed: true }, listPass: await passFor() });
    await settle();
    await lobbySet(h, { settings: { chat: false } });
    await lobbySet(h, { settings: { listed: true } });
    expect(h.refusals).toEqual([]);
    await lobbySet(h, { settings: { listed: false } });
    expect((await storage.get<{ by?: string }>("listing"))?.by).toBeUndefined();
    // Listing again asks again.
    await lobbySet(h, { settings: { listed: true } });
    await settle();
    expect(h.refusals).toEqual(["list-needs-account"]);
    expect(entries.every((e) => e.hostId !== undefined)).toBe(true);
  });

  it("the host's account survives a wake: a new room object over the same storage still lists with it", async () => {
    const first = await setup();
    const h = await first.host();
    await first.lobbySet(h, { seats: [{ id: "s1" }], settings: { listed: true }, listPass: await passFor() });
    await first.settle();
    const hostId = first.entries[0]!.hostId;
    const entries: Omit<LiveRoomEntry, "updatedAt">[] = [];
    const woken = new GameRoomLogic(first.storage, first.limits, () => first.clock.now, undefined, {
      upsert: async (e) => void entries.push(e),
      remove: async () => {},
    });
    const s = new FakeSocket();
    await woken.message(
      s,
      JSON.stringify({
        v: 1,
        ch: "room",
        kind: "hello",
        caps: ["watch", "chat", "seats"],
        build: BUILD,
        token: TOKEN,
        name: "Hosty",
      }),
    );
    await first.settle();
    await vi.advanceTimersByTimeAsync(LIVE_PUBLISH_MIN_MS);
    expect(entries.at(-1)?.hostId).toBe(hostId);
  });

  it("no account is needed without the hook (self-hosted) or on a server that lists every room", async () => {
    for (const opts of [{ account: false }, { listAll: true }]) {
      const { host, lobbySet, entries, settle } = await setup(opts);
      const h = await host();
      await lobbySet(h, { seats: [{ id: "s1" }], settings: { listed: true } });
      await settle();
      expect(h.refusals).toEqual([]);
      expect(entries).toHaveLength(1);
      expect(entries[0]).not.toHaveProperty("hostId");
    }
  });
});

describe("what a listed room tells the directory (#1598)", () => {
  const listed = async (opts: { lang?: string } = {}, patch: object = {}) => {
    const s = await setup({ account: false, ...opts });
    const h = await s.host();
    await s.lobbySet(h, { seats: [{ id: "s1" }], settings: { listed: true }, ...patch });
    await s.settle();
    return { ...s, h };
  };

  it("carries the build the room seats, from the lobby settings", async () => {
    const { entries } = await listed();
    expect(entries.at(-1)!.build).toEqual(BUILD);
  });

  it("carries the host's language, and drops one that is not a language code", async () => {
    expect((await listed({ lang: "es" })).entries.at(-1)!.lang).toBe("es");
    expect((await listed({ lang: "Spanish; DROP" })).entries.at(-1)).not.toHaveProperty("lang");
    expect((await listed()).entries.at(-1)).not.toHaveProperty("lang");
  });

  it("carries a campaign flag and no kind for a Standard room", async () => {
    const { entries } = await listed(
      {},
      { settings: { listed: true, campaign: { runId: "r", campaignId: "c", name: "Run", heroes: ["a"] } } },
    );
    expect(entries.at(-1)).toMatchObject({ campaign: true });
    expect(entries.at(-1)).not.toHaveProperty("kind");
  });

  it("carries Competitive as the kind", async () => {
    const { entries } = await listed(
      {},
      {
        seats: [
          { id: "s1", team: "registration" },
          { id: "s2", team: "resistance" },
        ],
        settings: { listed: true, mode: "competitive", playMode: "host", multiSeat: false },
      },
    );
    expect(entries.at(-1)!.kind).toBe("competitive");
  });

  it("carries the host's plan difficulty and republishes when the plan changes it", async () => {
    const { entries, send, h, settle } = await listed();
    expect(entries.at(-1)).not.toHaveProperty("difficulty");
    expect(entries.at(-1)).not.toHaveProperty("scenarioId");
    const plan = (difficulty: string) => ({ scenarioId: "rhino", modularSetIds: [], difficulty });
    await send(h, { ch: "room", kind: "table-plan", plan: plan("expert") });
    await settle();
    expect(entries.at(-1)!.difficulty).toBe("expert");
    // Quick match (#1599) finds the room by the plan scenario id, not by the name the lobby shows.
    expect(entries.at(-1)!.scenarioId).toBe("rhino");
    await send(h, { ch: "room", kind: "table-plan", plan: plan("standard") });
    await settle();
    expect(entries.at(-1)!.difficulty).toBe("standard");
  });
});

describe("one build rule for the room and the list", () => {
  it("a guest on another build is refused a seat while the same build sits", async () => {
    const { host, lobbySet, send } = await setup({ account: false });
    const h = await host();
    await lobbySet(h, { seats: [{ id: "s1" }, { id: "s2" }] });
    const join = async (build: object) => {
      const s = new FakeSocket();
      await send(s, { ch: "room", kind: "hello", caps: ["watch", "chat", "seats"], build, name: "Ann" });
      await send(s, { ch: "room", kind: "seat-request", seat: "s1" });
      return s;
    };
    expect((await join({ ...BUILD, contentVersion: "other" })).refusals).toContain("build-mismatch");
    expect((await join({ ...BUILD, rules: "r2" })).refusals).toContain("build-mismatch");
    expect((await join(BUILD)).refusals).not.toContain("build-mismatch");
  });
});

describe("a listing says when the host approves seats (#1599)", () => {
  it("publishes askToSit when it is turned on, and republishes without it when it is turned off", async () => {
    const { host, lobbySet, entries, settle } = await setup({ listAll: true });
    const h = await host();
    await lobbySet(h, { seats: [{ id: "s1" }], settings: { listed: true } });
    await settle();
    expect(entries.at(-1)!.askToSit).toBeUndefined();
    await lobbySet(h, { settings: { askToSit: true } });
    await settle();
    expect(entries.at(-1)!.askToSit).toBe(true);
    await lobbySet(h, { settings: { askToSit: false } });
    await settle();
    expect(entries.at(-1)!.askToSit).toBeUndefined();
    expect(entries).toHaveLength(3);
  });
});
