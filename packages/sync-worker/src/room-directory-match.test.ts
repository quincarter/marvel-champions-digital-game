import { describe, expect, it } from "vitest";
import { handleRequest, type HandlerDeps } from "./handler.js";
import { RoomDirectory } from "./durable-objects.js";
import { RoomDirectoryLogic, type LiveRoomInput } from "./room-directory.js";
import {
  LIVE_MATCH_MAX,
  LIVE_MATCH_PATH,
  liveMatchQuery,
  liveRoomKindOf,
  matchLiveRooms,
  parseLiveMatchQuery,
  type LiveMatchAsk,
} from "./room-directory-protocol.js";
import { LIVE_ENTRY_TTL_MS, LIVE_LIST_MAX, type LiveRoomEntry, type RoomBuild } from "./room-protocol.js";
import { ROOM_MATCHES_PER_IP_PER_HOUR } from "./rate-limiter.js";
import { makeEnv, MemoryStorage } from "./test-support.js";

const BUILD = { appVersion: "1.8.0", contentVersion: "c1", rules: "r1" };
const ASK: LiveMatchAsk = { scenario: null, difficulty: null, kind: null, lang: null, build: BUILD };
const NOW = 1_000_000;

let n = 0;
const entry = (over: Partial<LiveRoomEntry> = {}): LiveRoomEntry => ({
  code: `R${String(10000 + n++)}`,
  host: "Hosty",
  mode: "strict",
  seatsTaken: 1,
  seatsTotal: 3,
  started: false,
  updatedAt: NOW,
  build: BUILD,
  ...over,
});
const codes = (rooms: readonly LiveRoomEntry[]) => rooms.map((r) => r.code);

describe("matchLiveRooms: what fits", () => {
  it("takes a plain listed room that the asker can sit in", () => {
    const room = entry();
    expect(matchLiveRooms([room], ASK, NOW)).toEqual([room]);
  });

  it("refuses a started room, a full room, a locked room and an expired one", () => {
    const rooms = [
      entry({ started: true }),
      entry({ seatsTaken: 3 }),
      entry({ locked: true }),
      entry({ updatedAt: NOW - LIVE_ENTRY_TTL_MS }),
    ];
    expect(matchLiveRooms(rooms, ASK, NOW)).toEqual([]);
    // One tick before it expires it still fits.
    expect(matchLiveRooms([entry({ updatedAt: NOW - LIVE_ENTRY_TTL_MS + 1 })], ASK, NOW)).toHaveLength(1);
  });

  it("needs the asker's build: another app version, content version or rules fingerprint is refused", () => {
    const other = (build: RoomBuild) => entry({ build });
    const { build: _none, ...unbuilt } = entry();
    const rooms = [
      other({ ...BUILD, appVersion: "1.7.0" }),
      other({ ...BUILD, contentVersion: "c2" }),
      other({ ...BUILD, rules: "r2" }),
      unbuilt,
    ];
    expect(matchLiveRooms(rooms, ASK, NOW)).toEqual([]);
    // A room or an asker without a rules fingerprint is judged on the versions alone, as the room does.
    const same = other({ appVersion: BUILD.appVersion, contentVersion: BUILD.contentVersion });
    expect(matchLiveRooms([same], ASK, NOW)).toEqual([same]);
    const noRules = { ...ASK, build: { appVersion: BUILD.appVersion, contentVersion: BUILD.contentVersion } };
    expect(matchLiveRooms([entry()], noRules, NOW)).toHaveLength(1);
  });

  it("matches a scenario by its id, and a room that has not picked one fits only any", () => {
    const rhino = entry({ scenarioId: "rhino", scenario: "Rhino" });
    const klaw = entry({ scenarioId: "klaw" });
    const none = entry();
    const ask = { ...ASK, scenario: "rhino" };
    expect(matchLiveRooms([klaw, none, rhino], ask, NOW)).toEqual([rhino]);
    expect(matchLiveRooms([klaw, none, rhino], ASK, NOW)).toHaveLength(3);
  });

  it("matches difficulty, language and each kind (standard, campaign, epic, competitive)", () => {
    const expert = entry({ difficulty: "expert" });
    const standard = entry({ difficulty: "standard" });
    const unplanned = entry();
    expect(matchLiveRooms([expert, standard, unplanned], { ...ASK, difficulty: "expert" }, NOW)).toEqual([expert]);

    const es = entry({ lang: "es" });
    const en = entry({ lang: "en" });
    expect(matchLiveRooms([es, en, entry()], { ...ASK, lang: "es" }, NOW)).toEqual([es]);

    const plain = entry();
    const campaign = entry({ campaign: true });
    const epic = entry({ kind: "epic" });
    const competitive = entry({ kind: "competitive" });
    const all = [plain, campaign, epic, competitive];
    expect(liveRoomKindOf(campaign)).toBe("campaign");
    for (const [kind, room] of [
      ["standard", plain],
      ["campaign", campaign],
      ["epic", epic],
      ["competitive", competitive],
    ] as const) {
      expect(matchLiveRooms(all, { ...ASK, kind }, NOW), kind).toEqual([room]);
    }
    // Any leaves a campaign run out.
    expect(matchLiveRooms(all, ASK, NOW)).toEqual(
      [plain, epic, competitive].sort((a, b) => (a.code < b.code ? -1 : 1)),
    );
  });

  it("leaves out a room whose host approves seats, and a hidden room or host", () => {
    const asks = entry({ askToSit: true });
    const hidden = entry();
    const other = entry({ hostId: "B".repeat(20) });
    const mine = entry({ hostId: "A".repeat(20) });
    expect(matchLiveRooms([asks, hidden, other, mine], ASK, NOW)).toHaveLength(3);
    expect(matchLiveRooms([asks], ASK, NOW)).toEqual([]);
    expect(matchLiveRooms([hidden, other, mine], { ...ASK, skipCodes: [hidden.code] }, NOW)).toEqual(
      matchLiveRooms([other, mine], ASK, NOW),
    );
    expect(matchLiveRooms([hidden, other, mine], { ...ASK, skipHosts: ["A".repeat(20)] }, NOW)).toEqual(
      matchLiveRooms([hidden, other], ASK, NOW),
    );
  });

  it("keeps hidden rooms from using up the cap", () => {
    const rooms = Array.from({ length: 12 }, (_, i) => entry({ updatedAt: NOW - i }));
    const skipCodes = rooms.slice(0, 8).map((r) => r.code);
    expect(codes(matchLiveRooms(rooms, { ...ASK, skipCodes }, NOW))).toEqual(codes(rooms.slice(8)));
  });

  it("applies every ask at once", () => {
    const want = entry({ scenarioId: "rhino", difficulty: "expert", kind: "epic", lang: "en" });
    const rooms = [
      want,
      entry({ scenarioId: "rhino", difficulty: "expert", kind: "epic", lang: "es" }),
      entry({ scenarioId: "rhino", difficulty: "standard", kind: "epic", lang: "en" }),
      entry({ scenarioId: "klaw", difficulty: "expert", kind: "epic", lang: "en" }),
      entry({ scenarioId: "rhino", difficulty: "expert", lang: "en" }),
    ];
    const ask = { ...ASK, scenario: "rhino", difficulty: "expert" as const, kind: "epic" as const, lang: "en" };
    expect(matchLiveRooms(rooms, ask, NOW)).toEqual([want]);
  });
});

describe("matchLiveRooms: order and cap", () => {
  it("puts the fullest room first (fewest free seats), then the newest, then by code", () => {
    const twoFree = entry({ code: "AAAAAA", seatsTaken: 1, seatsTotal: 3, updatedAt: NOW });
    const oneFreeOld = entry({ code: "BBBBBB", seatsTaken: 3, seatsTotal: 4, updatedAt: NOW - 5_000 });
    const oneFreeNew = entry({ code: "CCCCCC", seatsTaken: 1, seatsTotal: 2, updatedAt: NOW - 1_000 });
    const tieB = entry({ code: "EEEEEE", seatsTaken: 0, seatsTotal: 4, updatedAt: NOW });
    const tieA = entry({ code: "DDDDDD", seatsTaken: 0, seatsTotal: 4, updatedAt: NOW });
    const got = matchLiveRooms([twoFree, tieB, oneFreeOld, tieA, oneFreeNew], ASK, NOW);
    expect(codes(got)).toEqual(["CCCCCC", "BBBBBB", "AAAAAA", "DDDDDD", "EEEEEE"]);
  });

  it("answers at most LIVE_MATCH_MAX rooms, keeping the best", () => {
    const rooms = Array.from({ length: LIVE_MATCH_MAX + 4 }, (_, i) =>
      entry({ code: `Q${String(10000 + i)}`, seatsTaken: i % 3, seatsTotal: 4 }),
    );
    const got = matchLiveRooms(rooms, ASK, NOW);
    expect(got).toHaveLength(LIVE_MATCH_MAX);
    const free = got.map((r) => r.seatsTotal - r.seatsTaken);
    expect(free).toEqual([...free].sort((a, b) => a - b));
    expect(free[0]).toBe(2);
  });

  it("does not change the list it is given", () => {
    const rooms = [entry({ seatsTaken: 0 }), entry({ seatsTaken: 2 })];
    const before = codes(rooms);
    matchLiveRooms(rooms, ASK, NOW);
    expect(codes(rooms)).toEqual(before);
  });
});

describe("the match query", () => {
  const parse = (query: string) => parseLiveMatchQuery(new URLSearchParams(query));
  const base = "appVersion=1.8.0&contentVersion=c1";

  it("reads a full ask, treating a missing value and 'any' alike", () => {
    expect(parse(`${base}&rules=r1&scenario=rhino&difficulty=expert&kind=campaign&lang=es`)).toEqual({
      scenario: "rhino",
      difficulty: "expert",
      kind: "campaign",
      lang: "es",
      build: BUILD,
    });
    const any = parse(`${base}&scenario=any&difficulty=any&kind=any&lang=any`);
    expect(any).toEqual({
      scenario: null,
      difficulty: null,
      kind: null,
      lang: null,
      build: { appVersion: "1.8.0", contentVersion: "c1" },
    });
    expect(parse(base)).toEqual(any);
  });

  it("writes an ask back the way it reads it", () => {
    for (const ask of [
      ASK,
      { ...ASK, scenario: "rhino", difficulty: "extreme" as const, kind: "epic" as const, lang: "es" },
    ]) {
      expect(parse(liveMatchQuery(ask))).toEqual(ask);
    }
  });

  it("reads and writes skip and skipHost", () => {
    const host = "A".repeat(20);
    const ask = { ...ASK, skipCodes: ["ABC234", "XYZ789"], skipHosts: [host, `${"b".repeat(19)}_`] };
    expect(parse(liveMatchQuery(ask))).toEqual(ask);
    expect(parse(`${base}&skip=&skipHost=`)).toEqual(parse(base));
    const codes50 = Array.from({ length: 50 }, () => "ABC234").join(",");
    expect(parse(`${base}&skip=${codes50}`)?.skipCodes).toHaveLength(50);
    expect(parse(`${base}&skip=${codes50},ABC234`)).toBeNull();
    expect(parse(`${base}&skipHost=${Array.from({ length: 51 }, () => host).join(",")}`)).toBeNull();
    for (const q of [
      "skip=abc234",
      "skip=ABC23",
      "skip=ABC234,",
      "skip=ABC0O1",
      "skipHost=short",
      "skipHost=A,B",
      "skip=ABC234&skip=XYZ789",
    ]) {
      expect(parse(`${base}&${q}`), q).toBeNull();
    }
  });

  it("refuses what it does not understand", () => {
    const bad = [
      "",
      "appVersion=1.8.0",
      "contentVersion=c1",
      `${base}&appVersion=1.8.1`,
      `${base}&extra=1`,
      `${base}&scenario=`,
      `${base}&scenario=has space`,
      `${base}&scenario=${"a".repeat(65)}`,
      `${base}&scenario=../x`,
      `${base}&difficulty=hard`,
      `${base}&difficulty=`,
      `${base}&kind=solo`,
      `${base}&lang=English`,
      `${base}&lang=ES`,
      `appVersion=&contentVersion=c1`,
      `appVersion=${"v".repeat(121)}&contentVersion=c1`,
      `${base}&rules=`,
    ];
    for (const query of bad) expect(parse(query), query).toBeNull();
  });
});

describe("RoomDirectoryLogic.match", () => {
  const input = (code: string, over: Partial<LiveRoomInput> = {}): LiveRoomInput => ({
    code,
    host: "Hosty",
    mode: "strict",
    seatsTaken: 1,
    seatsTotal: 2,
    started: false,
    build: BUILD,
    ...over,
  });

  it("judges every listed entry, not only the newest LIVE_LIST_MAX the list shows", async () => {
    const dir = new RoomDirectoryLogic(new MemoryStorage());
    // The only room that fits is the oldest; newer rooms are started, so the list's newest 30 hold none that fit.
    await dir.upsert(input("OLDEST", { scenarioId: "rhino" }), 1_000);
    for (let i = 0; i < LIVE_LIST_MAX + 5; i++)
      await dir.upsert(input(`N${String(10000 + i)}`, { started: true }), 2_000 + i);
    const ask = { ...ASK, scenario: "rhino" };
    expect(codes(await dir.list(10_000)).includes("OLDEST")).toBe(false);
    expect(codes(await dir.match(ask, 10_000))).toEqual(["OLDEST"]);
  });

  it("answers nothing while the server lists nothing, and writes nothing", async () => {
    const storage = new MemoryStorage();
    let hidden = false;
    const dir = new RoomDirectoryLogic(storage, undefined, () => hidden);
    await dir.upsert(input("AAAAAA"), 1_000);
    const rows = storage.rowsWritten;
    expect(await dir.match(ASK, 2_000)).toHaveLength(1);
    hidden = true;
    expect(await dir.match(ASK, 2_000)).toEqual([]);
    expect(storage.rowsWritten).toBe(rows);
  });
});

describe(`GET ${LIVE_MATCH_PATH}`, () => {
  const ORIGIN = "https://marvel-champions-digital-game.netlify.app";
  const clock = { now: 5_000_000 };
  const deps: HandlerDeps = {
    now: () => clock.now,
    randomBytes: (len) => crypto.getRandomValues(new Uint8Array(len)),
    fetch: async () => Response.json({ success: true }),
  };
  const QUERY = "appVersion=1.8.0&contentVersion=c1&rules=r1";
  const ask = (env: ReturnType<typeof makeEnv>, query = QUERY, headers: Record<string, string> = {}) =>
    handleRequest(new Request(`https://sync.test${LIVE_MATCH_PATH}?${query}`, { headers }), env, deps);
  const publish = (env: ReturnType<typeof makeEnv>, over: Partial<LiveRoomInput>) =>
    env.ROOM_DIRECTORY.get(env.ROOM_DIRECTORY.idFromName("live")).fetch(
      new Request("https://directory/upsert", {
        method: "POST",
        headers: { "X-Now": String(clock.now) },
        body: JSON.stringify({
          code: "AAAAAA",
          host: "Hosty",
          mode: "strict",
          seatsTaken: 1,
          seatsTotal: 2,
          started: false,
          build: BUILD,
          ...over,
        }),
      }),
    );
  const codesOf = async (res: Response) =>
    ((await res.json()) as { rooms: { code: string }[] }).rooms.map((r) => r.code);

  it("answers the fitting rooms best first, with CORS and no caching", async () => {
    const env = makeEnv();
    await publish(env, { code: "AAAAAA", seatsTaken: 1, seatsTotal: 4, scenarioId: "rhino" });
    await publish(env, { code: "BBBBBB", seatsTaken: 3, seatsTotal: 4, scenarioId: "rhino" });
    await publish(env, { code: "CCCCCC", seatsTaken: 2, seatsTotal: 4, scenarioId: "klaw" });
    await publish(env, { code: "DDDDDD", started: true, scenarioId: "rhino" });
    await publish(env, { code: "EEEEEE", locked: true, scenarioId: "rhino" });
    await publish(env, { code: "FFFFFF", build: { appVersion: "1.7.0", contentVersion: "c1", rules: "r1" } });
    const res = await ask(env, QUERY, { Origin: ORIGIN });
    expect(res.status).toBe(200);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe(ORIGIN);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await codesOf(res)).toEqual(["BBBBBB", "CCCCCC", "AAAAAA"]);
    expect(await codesOf(await ask(env, `${QUERY}&scenario=rhino`))).toEqual(["BBBBBB", "AAAAAA"]);
  });

  it("is not answered from a cache: a room that fills is gone from the next ask", async () => {
    const store = new Map<string, string>();
    const cache = {
      match: async (req: Request) => (store.has(req.url) ? new Response(store.get(req.url)!) : undefined),
      put: async (req: Request, res: Response) => void store.set(req.url, await res.text()),
    };
    const env = makeEnv();
    await publish(env, { seatsTaken: 1 });
    const get = () =>
      handleRequest(new Request(`https://sync.test${LIVE_MATCH_PATH}?${QUERY}`), env, { ...deps, cache });
    expect(await codesOf(await get())).toEqual(["AAAAAA"]);
    await publish(env, { seatsTaken: 2 });
    expect(await codesOf(await get())).toEqual([]);
    expect(store.size).toBe(0);
  });

  it("is 400 for a bad query without spending an allowance, 404 for another method, 503 when rooms are off", async () => {
    const env = makeEnv();
    for (const query of ["", "appVersion=1", `${QUERY}&kind=solo`, `${QUERY}&lang=English`, `${QUERY}&x=1`]) {
      const res = await ask(env, query);
      expect([query, res.status]).toEqual([query, 400]);
      expect(((await res.json()) as { reason: string }).reason).toBe("bad-request");
    }
    const post = await handleRequest(
      new Request(`https://sync.test${LIVE_MATCH_PATH}?${QUERY}`, { method: "POST" }),
      env,
      deps,
    );
    expect(post.status).toBe(404);
    const pre = await handleRequest(
      new Request(`https://sync.test${LIVE_MATCH_PATH}`, { method: "OPTIONS", headers: { Origin: ORIGIN } }),
      env,
      deps,
    );
    expect(pre.status).toBe(204);
    expect((await ask(makeEnv({ ROOMS_ENABLED: "false" }))).status).toBe(503);
    // None of the refusals above counted: the full allowance is still there.
    const headers = { "CF-Connecting-IP": "203.0.113.9" };
    for (let i = 0; i < 5; i++) await ask(env, "appVersion=1", headers);
    for (let i = 0; i < ROOM_MATCHES_PER_IP_PER_HOUR; i++) expect((await ask(env, QUERY, headers)).status).toBe(200);
  });

  it("answers an empty list with no directory binding, and with LIVE_LIST off (as /rooms/live does)", async () => {
    const none = makeEnv();
    (none as { ROOM_DIRECTORY?: unknown }).ROOM_DIRECTORY = undefined;
    expect(await (await ask(none)).json()).toEqual({ rooms: [] });

    const env = makeEnv() as ReturnType<typeof makeEnv> & { LIVE_LIST?: string };
    const directory = new RoomDirectory({ storage: new MemoryStorage() }, env as never);
    await directory.fetch(
      new Request("https://directory/upsert", {
        method: "POST",
        body: JSON.stringify({
          code: "AAAAAA",
          host: "H",
          mode: "strict",
          seatsTaken: 0,
          seatsTotal: 2,
          started: false,
          build: BUILD,
        }),
      }),
    );
    const match = () => directory.fetch(new Request(`https://directory/match?${QUERY}`));
    expect(await codesOf(await match())).toEqual(["AAAAAA"]);
    env.LIVE_LIST = "false";
    expect(await (await match()).json()).toEqual({ rooms: [] });
    expect((await directory.fetch(new Request("https://directory/match?bad=1"))).status).toBe(400);
  });

  it("limits asks per IP per hour with Retry-After and no stored row, then frees them", async () => {
    const env = makeEnv();
    const from = { "CF-Connecting-IP": "203.0.113.50" };
    for (let i = 0; i < ROOM_MATCHES_PER_IP_PER_HOUR; i++) expect((await ask(env, QUERY, from)).status).toBe(200);
    const limited = await ask(env, QUERY, from);
    expect(limited.status).toBe(429);
    expect(((await limited.json()) as { reason: string }).reason).toBe("rate-limited");
    expect(Number(limited.headers.get("Retry-After"))).toBeGreaterThan(0);
    for (const e of env.RATE_LIMITER.instances.values()) expect(e.storage.map.size).toBe(0);
    expect((await ask(env, QUERY, { "CF-Connecting-IP": "198.51.100.2" })).status).toBe(200);
    clock.now += 60 * 60 * 1000 + 1;
    expect((await ask(env, QUERY, from)).status).toBe(200);
  });
});
