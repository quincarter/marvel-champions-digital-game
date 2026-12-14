/**
 * The admin port with a panel: which files it serves, and the panel's own worker host run against a real port, so the
 * two packages can't drift apart on what a route answers.
 */
import { accessSubprotocols } from "@mc/sync-worker/room-access-protocol";
import type { RoomCreated } from "@mc/sync-worker/room-protocol";
import type { AdminSettingsChange } from "@mc/room-admin/api";
import { AdminHost } from "@mc/room-admin/host";
import type { AdminSnapshot } from "@mc/room-admin/protocol";
import { WebSocket } from "ws";
import { testAddress } from "../address-test.js";
import { createRoomServer, type RoomServer } from "../server.js";
import { ACCESS, newSettings } from "../test-access.js";
import { ensureFirstAdmin } from "./first-admin.js";
import type { PanelFiles } from "./panel.js";
import { type AdminServer, createAdminServer } from "./server.js";
import { AdminStore } from "./store.js";

const GAME = "https://marvel.champions-digital-game.com";
const PASSWORD = "four random words here";
const JOIN_PASSWORD = "friday night";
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
let removeSettings: () => void;
/** Where the rooms really answer: no address an owner can save leads to this machine, so a test that tries one goes here. */
let roomsAt: string | null;

beforeEach(async () => {
  store = new AdminStore(":memory:");
  firstPassword = (await ensureFirstAdmin(store, Date.now()))!;
  const { settings, remove } = newSettings();
  removeSettings = remove;
  rooms = createRoomServer({
    access: ACCESS,
    database: ":memory:",
    name: "Game night",
    log: () => {},
  });
  roomsAt = null;
  admin = createAdminServer({
    store,
    rooms,
    settings,
    panel: PANEL,
    testAddress: (input) => testAddress({ ...input, address: roomsAt ?? input.address }),
    log: () => {},
  });
  base = `http://127.0.0.1:${await admin.listen(0)}`;
});

afterEach(async () => {
  await admin.close();
  store.close();
  await rooms.close();
  removeSettings();
});

describe("the panel's files", () => {
  it("serves the page at each of its addresses, always fresh and never framed", async () => {
    for (const path of ["/", "/people", "/network", "/rooms/abc?x=1", "/constructor"]) {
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

  it("leaves the API alone, which tells a stranger the server's name and its pictures, and nothing else", async () => {
    const name = await fetch(`${base}/api/server`);
    expect([name.status, await name.json()]).toEqual([200, { name: "Game night", branding: {} }]);
    const refused = await fetch(`${base}/api/rooms`);
    expect([refused.status, refused.headers.get("content-type")]).toEqual([401, expect.stringContaining("json")]);
  });
});

/** Someone hosting a room, so there is something to show. */
async function host(): Promise<{ readonly made: RoomCreated; readonly leave: () => Promise<void> }> {
  const port = await rooms.listen(0, "127.0.0.1");
  const entered = await fetch(`http://127.0.0.1:${port}/access`, {
    method: "POST",
    body: JSON.stringify({ password: JOIN_PASSWORD }),
  });
  const { token } = (await entered.json()) as { token: string };
  const answer = await fetch(`http://127.0.0.1:${port}/room`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, Origin: GAME, "Content-Type": "application/json" },
    body: JSON.stringify({ lobby: true }),
  });
  const made = (await answer.json()) as RoomCreated;
  const ws = new WebSocket(`ws://127.0.0.1:${port}/room/${made.roomId}/ws`, accessSubprotocols(token), {
    headers: { Origin: GAME },
  });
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
      if (ws.readyState === WebSocket.CLOSED) return;
      const closed = new Promise((done) => ws.once("close", done));
      ws.close();
      await closed;
    },
  };
}

const personOf = async ({ roomId }: RoomCreated): Promise<string> =>
  (await rooms.admin.rooms()).find(({ id }) => id === roomId)!.people[0]!.id;

/** The start of a PNG: all the server reads of a picture is what it is and how large. */
function png(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(33);
  const view = new DataView(bytes.buffer);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  view.setUint32(8, 13);
  bytes.set([0x49, 0x48, 0x44, 0x52], 12);
  view.setUint32(16, width);
  view.setUint32(20, height);
  return bytes;
}

/** Draws nothing: the picture comes out as a small PNG, whatever went in. */
const drawing = {
  open: async () => ({
    width: 800,
    height: 600,
    transparent: () => true,
    encode: async () => new Blob([png(512, 384) as BlobPart], { type: "image/png" }),
    close: () => {},
  }),
};

/** The panel's worker against the admin port, keeping its cookie as a browser does, and what it shows now. */
function openPanel() {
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
    drawing,
  });
  return { panel, shown: () => shown, cookie: () => cookie };
}

describe("the panel's worker against a real admin port", () => {
  it("tests the address with a connection that comes back to this server, and turns the two switches", async () => {
    const { panel, shown } = openPanel();
    const network = () => {
      const { view } = shown();
      if (view?.page !== "network") throw new Error("not on the network page");
      return view;
    };
    const results = () => network().test.checks.map(({ key, result }) => `${key} ${result}`);
    const save = (change: AdminSettingsChange) => panel.handle({ type: "save-settings", change });
    try {
      await panel.handle({ type: "start", language: "en", route: { page: "network" }, visible: true });
      await panel.handle({ type: "sign-in", name: "admin", password: firstPassword });
      await panel.handle({ type: "choose-password", next: PASSWORD, again: PASSWORD });
      await panel.handle({ type: "finish-setup" });
      await panel.handle({ type: "route", route: { page: "network" } });
      expect(network()).toMatchObject({ test: { canTest: false }, liveList: { on: true }, proxy: { on: false } });

      await save({ reach: "home", address: "http://192.168.1.20:8787" });
      roomsAt = `http://127.0.0.1:${await rooms.listen(0, "127.0.0.1")}`;
      await panel.handle({ type: "test-address" });
      expect(network().test.error).toBe("");
      expect(results()).toEqual(["server ok", "live ok", "proxy ok"]);

      await save({ proxy: true });
      await save({ liveList: false });
      expect(network()).toMatchObject({ liveList: { on: false }, proxy: { on: true } });
      await panel.handle({ type: "test-address" });
      expect(results(), "no proxy passed this one on").toEqual(["server ok", "live ok", "proxy check"]);
    } finally {
      panel.dispose();
    }
  });

  it("signs in, sets the server up, shows a room and signs out", async () => {
    let made = {} as RoomCreated;
    let leave = async (): Promise<void> => {};
    const { panel, shown, cookie } = openPanel();
    try {
      await panel.handle({ type: "start", language: "en", route: { page: "overview" }, visible: true });
      expect(shown()).toMatchObject({ gate: "sign-in", serverName: "Game night" });
      await panel.handle({ type: "sign-in", name: "admin", password: "not this one" });
      expect(shown().form).toMatchObject({ field: "password", error: "That name and password don't match." });
      await panel.handle({ type: "sign-in", name: "admin", password: firstPassword });
      expect(shown().gate).toBe("choose-password");
      await panel.handle({ type: "choose-password", next: firstPassword, again: firstPassword });
      expect(shown().form.field).toBe("password");
      await panel.handle({ type: "choose-password", next: PASSWORD, again: PASSWORD });
      expect(shown()).toMatchObject({ gate: "setup", setup: { step: "name", settings: { name: "Room server" } } });

      const save = (change: AdminSettingsChange) => panel.handle({ type: "save-settings", change });
      await save({ name: " " });
      expect(shown()).toMatchObject({ setup: { step: "name" }, form: { field: "name" } });
      await save({ name: "Attic" });
      expect(shown()).toMatchObject({ serverName: "Attic", setup: { step: "network" } });
      await save({ reach: "internet", address: "http://192.168.1.20" });
      expect(shown()).toMatchObject({ setup: { step: "network" }, form: { field: "address" } });
      await save({ reach: "internet", address: "rooms.example.com" });
      await panel.handle({ type: "setup-back" });
      expect(shown().setup?.step).toBe("network");
      await save({ reach: "internet", address: "https://rooms.example.com" });
      await save({ password: JOIN_PASSWORD });
      expect(shown().setup?.step).toBe("join");
      await save({ join: "code" });
      expect(shown(), "this one knows no official service").toMatchObject({
        setup: { step: "join" },
        form: { field: "join" },
      });
      await save({ join: "name" });
      expect(shown().setup?.step).toBe("branding");
      await save({});
      expect(shown().setup?.step).toBe("invite");
      for (const part of ["Attic", "Address: https://rooms.example.com", `Password: ${JOIN_PASSWORD}`]) {
        expect(shown().setup?.invitation.message).toContain(part);
      }
      await panel.handle({ type: "finish-setup" });
      expect(shown()).toMatchObject({ gate: "open", setup: null, view: { page: "overview" } });

      await panel.handle({ type: "route", route: { page: "settings" } });
      expect(shown().view).toMatchObject({ page: "settings", settings: { name: "Attic" } });
      expect(shown().branding ?? {}).toEqual({});
      const file = new Blob([png(800, 600) as BlobPart], { type: "image/png" });
      await panel.handle({ type: "set-picture", picture: "logo", file });
      expect(shown()).toMatchObject({ picturing: null, pictured: { picture: "logo", done: "Logo saved.", error: "" } });
      const id = shown().branding.logo!;
      expect(id).toMatch(/^[0-9a-f]{32}$/);
      const served = await fetch(`${base}/api/branding/logo/${id}`);
      expect([served.status, served.headers.get("content-type")]).toEqual([200, "image/png"]);
      await panel.handle({ type: "set-picture", picture: "background", file: new Blob(["not a picture"]) });
      expect(shown().pictured).toMatchObject({
        picture: "background",
        error: "That is not a PNG, JPEG or WebP picture.",
      });
      await panel.handle({ type: "remove-picture", picture: "logo" });
      expect(shown()).toMatchObject({ branding: {}, pictured: { picture: "logo", done: "Logo removed." } });
      await save({ name: "Attic", password: "short" });
      expect(shown().form).toMatchObject({ field: "password", done: "" });
      await save({ name: "Cellar" });
      expect(shown()).toMatchObject({ serverName: "Cellar", form: { field: null, done: "Saved." } });

      ({ made, leave } = await host());
      // The server answers with the same rooms for a moment (`ROOMS_FRESH_MS`).
      await vi.waitFor(async () => {
        await panel.handle({ type: "route", route: { page: "room", id: made.roomId } });
        const { view } = shown();
        // An unnamed room goes by its host's name, with its code.
        expect(view?.title).toBe(`Mara's room (${made.code})`);
        expect(view?.page === "room" && view.people?.rows[0]?.cells[0]).toEqual({ text: "Mara", detail: "Host" });
      }, 3_000);
      const mara = { room: made.roomId, person: await personOf(made), block: "server" } as const;
      await panel.handle({ type: "ask", question: { kind: "remove", ...mara } });
      expect(shown().dialog).toMatchObject({ title: "Remove Mara?", blocks: { first: "server", room: null } });
      await panel.handle({ type: "confirm", block: "server" });
      expect(shown()).toMatchObject({ dialog: null, form: { error: "" }, view: { people: null, chat: null } });
      await panel.handle({ type: "route", route: { page: "people" } });
      const blockedNow = () => {
        const { view } = shown();
        return view?.page === "people" ? view.blocked!.rows.map(({ key }) => key) : null;
      };
      expect(blockedNow()).toHaveLength(1);
      await panel.handle({ type: "unblock", id: Number(blockedNow()![0]) });
      expect(blockedNow()).toEqual([]);
      await panel.handle({ type: "sign-out" });
      expect(shown()).toMatchObject({ gate: "sign-in", view: null });
      expect((await fetch(`${base}/api/rooms`, { headers: { Cookie: cookie() } })).status).toBe(401);
    } finally {
      panel.dispose();
      await leave();
    }
  });
});
