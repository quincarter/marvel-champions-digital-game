/**
 * The admin port with a panel: which files it serves, and the panel's own worker host run against a real port, so the
 * two packages can't drift apart on what a route answers.
 */
import type { RoomCreated } from "@mc/sync-worker/room-protocol";
import { AdminHost } from "@mc/room-admin/host";
import type { AdminSnapshot } from "@mc/room-admin/protocol";
import { WebSocket } from "ws";
import { createRoomServer, type RoomServer } from "../server.js";
import { ACCESS, ENTERED, PROTOCOLS } from "../test-access.js";
import { ensureFirstAdmin } from "./first-admin.js";
import type { PanelFiles } from "./panel.js";
import { type AdminServer, createAdminServer } from "./server.js";
import { AdminStore } from "./store.js";

const GAME = "https://marvel.champions-digital-game.com";
const PASSWORD = "four random words here";
const file = (type: string, content: string) => ({ type, base64: Buffer.from(content).toString("base64") });
const PANEL: PanelFiles = {
  "/index.html": file("text/html; charset=utf-8", "<!doctype html><title>Panel</title>"),
  "/assets/index-abc.js": file("text/javascript; charset=utf-8", "run()"),
};

let store: AdminStore;
let rooms: RoomServer;
let admin: AdminServer;
let base: string;
let firstPassword: string;

beforeEach(async () => {
  store = new AdminStore(":memory:");
  firstPassword = (await ensureFirstAdmin(store, Date.now()))!;
  rooms = createRoomServer({
    access: ACCESS,
    database: ":memory:",
    name: "Game night",
    log: () => {},
  });
  admin = createAdminServer({ store, rooms, panel: PANEL, log: () => {} });
  base = `http://127.0.0.1:${await admin.listen(0)}`;
});

afterEach(async () => {
  await admin.close();
  store.close();
  await rooms.close();
});

describe("the panel's files", () => {
  it("serves the page at each of its addresses, always fresh and never framed", async () => {
    for (const path of ["/", "/people", "/rooms/abc?x=1", "/constructor"]) {
      const res = await fetch(base + path);
      expect(res.status, path).toBe(200);
      expect(await res.text()).toContain("<title>Panel</title>");
      expect(res.headers.get("cache-control")).toBe("no-cache");
      const policy = res.headers.get("content-security-policy")!;
      expect(policy).toContain("frame-ancestors 'none'");
      expect(policy).not.toContain("unsafe");
    }
  });

  it("serves a built file for good, and an old build's missing one as a 404", async () => {
    const script = await fetch(`${base}/assets/index-abc.js`);
    expect(await script.text()).toBe("run()");
    expect(script.headers.get("content-type")).toContain("text/javascript");
    expect(script.headers.get("cache-control")).toContain("immutable");
    expect((await fetch(`${base}/assets/index-old.js`)).status).toBe(404);
    const head = await fetch(base, { method: "HEAD" });
    expect([head.status, await head.text()]).toEqual([200, ""]);
  });

  it("leaves the API alone, which tells a stranger the server's name and nothing else", async () => {
    const name = await fetch(`${base}/api/server`);
    expect([name.status, await name.json()]).toEqual([200, { name: "Game night" }]);
    const refused = await fetch(`${base}/api/rooms`);
    expect([refused.status, refused.headers.get("content-type")]).toEqual([401, expect.stringContaining("json")]);
  });
});

/** Someone hosting a room, so there is something to show. */
async function host(): Promise<{ readonly made: RoomCreated; readonly leave: () => Promise<void> }> {
  const port = await rooms.listen(0, "127.0.0.1");
  const answer = await fetch(`http://127.0.0.1:${port}/room`, {
    method: "POST",
    headers: { ...ENTERED, Origin: GAME, "Content-Type": "application/json" },
    body: JSON.stringify({ lobby: true }),
  });
  const made = (await answer.json()) as RoomCreated;
  const ws = new WebSocket(`ws://127.0.0.1:${port}/room/${made.roomId}/ws`, PROTOCOLS, { headers: { Origin: GAME } });
  await new Promise((open) => ws.once("open", open));
  const hello = {
    token: made.hostToken,
    name: "Mara",
    build: { appVersion: "1.7.0", contentVersion: "c1" },
    caps: ["watch", "chat", "seats"],
  };
  ws.send(JSON.stringify({ v: 1, ch: "room", kind: "hello", ...hello }));
  return {
    made,
    leave: async () => {
      const closed = new Promise((done) => ws.once("close", done));
      ws.close();
      await closed;
    },
  };
}

describe("the panel's worker against a real admin port", () => {
  it("signs in, replaces the one-time password, shows a room and signs out", async () => {
    const { made, leave } = await host();
    let cookie = "";
    let shown = {} as AdminSnapshot;
    const panel = new AdminHost({
      fetch: async (path, init) => {
        const headers = { ...(init.headers as Record<string, string>), ...(cookie ? { Cookie: cookie } : {}) };
        const res = await fetch(base + path, { ...init, headers });
        cookie = res.headers.get("set-cookie")?.split(";")[0] ?? cookie;
        return res;
      },
      post: ({ patch }) => void (shown = { ...shown, ...patch }),
    });
    try {
      await panel.handle({ type: "start", language: "en", route: { page: "overview" }, visible: true });
      expect(shown).toMatchObject({ gate: "sign-in", serverName: "Game night" });
      await panel.handle({ type: "sign-in", name: "admin", password: "not this one" });
      expect(shown.form).toMatchObject({ field: "password", error: "That name and password don't match." });
      await panel.handle({ type: "sign-in", name: "admin", password: firstPassword });
      expect(shown.gate).toBe("choose-password");
      await panel.handle({ type: "choose-password", next: firstPassword, again: firstPassword });
      expect(shown.form.field).toBe("password");
      await panel.handle({ type: "choose-password", next: PASSWORD, again: PASSWORD });
      expect(shown).toMatchObject({ gate: "open", view: { page: "overview", activity: { rows: [{}, {}] } } });
      await vi.waitFor(async () => {
        await panel.handle({ type: "route", route: { page: "room", id: made.roomId } });
        const { view } = shown;
        expect(view?.title).toBe(made.code);
        expect(view?.page === "room" && view.people?.rows[0]?.cells[0]).toEqual({ text: "Mara", detail: "Host" });
      });
      await panel.handle({ type: "sign-out" });
      expect(shown).toMatchObject({ gate: "sign-in", view: null });
      expect((await fetch(`${base}/api/rooms`, { headers: { Cookie: cookie } })).status).toBe(401);
    } finally {
      panel.dispose();
      await leave();
    }
  });
});
