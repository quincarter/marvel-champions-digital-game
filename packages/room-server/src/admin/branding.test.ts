/** The admin port's logo and background routes: who may change them, what is refused, and what is logged. */
import { createHash } from "node:crypto";
import { request as httpRequest } from "node:http";
import type { AdminLogEntry } from "@mc/room-admin/api";
import { ROOM_PICTURE_BYTES, ROOM_PICTURE_SIDE, roomPicturePath } from "@mc/sync-worker/room-branding";
import { createRoomServer, type RoomServer } from "../server.js";
import { ACCESS, newSettings, pictureBytes } from "../test-access.js";
import { ensureFirstAdmin } from "./first-admin.js";
import { type AdminServer, createAdminServer } from "./server.js";
import { AdminStore } from "./store.js";

const PASSWORD = "four random words here";
const idOf = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex").slice(0, 32);

let store: AdminStore;
let rooms: RoomServer;
let admin: AdminServer;
let base: string;
let firstPassword: string;
let removeSettings: () => void;

beforeEach(async () => {
  store = new AdminStore(":memory:");
  firstPassword = (await ensureFirstAdmin(store, Date.now()))!;
  const { settings, remove } = newSettings();
  removeSettings = remove;
  rooms = createRoomServer({ access: ACCESS, database: ":memory:", name: "Game night", log: () => {} });
  admin = createAdminServer({ store, rooms, settings, log: () => {} });
  base = `http://127.0.0.1:${await admin.listen(0)}`;
});

afterEach(async () => {
  await admin.close();
  store.close();
  await rooms.close();
  removeSettings();
});

async function send(cookie: string, method: string, path: string, type: string, body?: Uint8Array, more = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { "Content-Type": type, ...(cookie ? { Cookie: cookie } : {}), ...more },
    ...(body ? { body: new Uint8Array(body) } : {}),
  });
  const text = await res.text();
  return { status: res.status, headers: res.headers, body: text ? JSON.parse(text) : undefined };
}

/** The session cookie of a user who has set their own password. */
async function signedIn(name = "admin", password = firstPassword): Promise<string> {
  const res = await send(
    "",
    "POST",
    "/api/sign-in",
    "application/json",
    Buffer.from(JSON.stringify({ name, password })),
  );
  expect(res.status).toBe(200);
  let cookie = res.headers.getSetCookie()[0]!.split(";")[0]!;
  const changed = await send(
    cookie,
    "POST",
    "/api/password",
    "application/json",
    Buffer.from(JSON.stringify({ next: PASSWORD })),
  );
  expect(changed.status).toBe(200);
  cookie = changed.headers.getSetCookie()[0]!.split(";")[0]!;
  return cookie;
}

const put = (cookie: string, picture: string, bytes: Uint8Array, type = "image/png", more = {}) =>
  send(cookie, "PUT", `/api/branding/${picture}`, type, bytes, more);
/** A refusal that comes while the picture is still being sent may reach the client as a reset connection. */
const putTooLarge = (cookie: string, picture: string, bytes: Uint8Array) =>
  put(cookie, picture, bytes).catch(() => ({ status: 413 }));
const json = (cookie: string, method: string, path: string, body?: object) =>
  send(cookie, method, path, "application/json", body ? Buffer.from(JSON.stringify(body)) : undefined);
const logged = async (cookie: string): Promise<AdminLogEntry[]> => (await json(cookie, "GET", "/api/log")).body.entries;

describe("the logo and the background", () => {
  it("are set by an owner, said in /api/server and /health at once, and served with and without a session", async () => {
    const cookie = await signedIn();
    const logo = pictureBytes(64, 64, 50);
    const done = await put(cookie, "logo", logo);
    expect(done).toMatchObject({ status: 200, body: { branding: { logo: idOf(logo) } } });
    expect((await json("", "GET", "/api/server")).body).toEqual({ name: "Game night", branding: { logo: idOf(logo) } });
    expect(rooms.health().branding).toEqual({ logo: idOf(logo) });

    const served = await fetch(base + `/api${roomPicturePath("logo", idOf(logo))}`);
    expect(served.status).toBe(200);
    expect(Buffer.from(await served.arrayBuffer()).equals(logo)).toBe(true);
    expect(Object.fromEntries(served.headers)).toMatchObject({
      "content-type": "image/png",
      "x-content-type-options": "nosniff",
      "cache-control": "public, max-age=31536000, immutable",
    });
    const other = await fetch(base + `/api${roomPicturePath("background", idOf(logo))}`);
    expect(other.status).toBe(404);
    await other.arrayBuffer();
  });

  it("are changed and removed, each taking the one before off at once", async () => {
    const cookie = await signedIn();
    const first = pictureBytes(64, 64);
    const second = pictureBytes(32, 32);
    await put(cookie, "background", first);
    await put(cookie, "background", second);
    expect((await fetch(base + `/api${roomPicturePath("background", idOf(first))}`)).status).toBe(404);
    expect(await json(cookie, "DELETE", "/api/branding/background")).toMatchObject({
      status: 200,
      body: { branding: {} },
    });
    expect((await fetch(base + `/api${roomPicturePath("background", idOf(second))}`)).status).toBe(404);
    expect(rooms.health().branding).toEqual({});
  });

  it("go in the log, by the names the panel words", async () => {
    const cookie = await signedIn();
    await put(cookie, "logo", pictureBytes(64, 64));
    await put(cookie, "background", pictureBytes(64, 64));
    await json(cookie, "DELETE", "/api/branding/logo");
    await json(cookie, "DELETE", "/api/branding/background");
    const entries = await logged(cookie);
    expect(entries.map(({ action }) => action).slice(0, 4)).toEqual([
      "remove-background",
      "remove-logo",
      "set-background",
      "set-logo",
    ]);
    expect(entries[0]).toMatchObject({ actor: "admin" });
  });

  it("are refused as 400 bad-picture or 413 too-large, and what was there stays", async () => {
    const cookie = await signedIn();
    const logo = pictureBytes(64, 64);
    await put(cookie, "logo", logo);
    expect(await put(cookie, "logo", Buffer.from("<svg/>"))).toMatchObject({
      status: 400,
      body: { reason: "bad-picture" },
    });
    expect(await put(cookie, "logo", Buffer.alloc(0))).toMatchObject({ status: 400, body: { reason: "bad-picture" } });
    expect(await put(cookie, "logo", pictureBytes(ROOM_PICTURE_SIDE + 1, 8))).toMatchObject({
      status: 413,
      body: { reason: "too-large" },
    });
    const long = await putTooLarge(cookie, "logo", pictureBytes(64, 64, ROOM_PICTURE_BYTES.logo));
    expect(long.status).toBe(413);
    expect(rooms.health().branding).toEqual({ logo: idOf(logo) });
    expect((await logged(cookie)).filter(({ action }) => action === "set-logo")).toHaveLength(1);
  });

  it("stop being read at their limit, however much is sent, and the limit is each picture's own", async () => {
    const cookie = await signedIn();
    const big = pictureBytes(64, 64, ROOM_PICTURE_BYTES.logo + 10);
    expect((await putTooLarge(cookie, "logo", big)).status).toBe(413);
    expect((await put(cookie, "background", big)).status).toBe(200);
    const result = await new Promise<{ status: number; closed: boolean }>((resolve) => {
      const req = httpRequest(`${base}/api/branding/background`, {
        method: "PUT",
        headers: { "Content-Type": "image/png", Cookie: cookie },
      });
      let status = 0;
      req.on("response", (res) => {
        status = res.statusCode ?? 0;
        res.resume();
      });
      req.on("close", () => resolve({ status, closed: true }));
      req.on("error", () => resolve({ status, closed: true }));
      // Chunked, with no length: more than the limit, sent until the server hangs up.
      const chunk = Buffer.alloc(1024 * 1024);
      let sent = 0;
      const push = () => {
        if (req.destroyed || sent > 12) return;
        sent += 1;
        if (req.write(chunk)) setImmediate(push);
        else req.once("drain", push);
      };
      push();
    });
    // The server hangs up on it: the client sees the 413, or its connection reset while it was still sending.
    expect([0, 413]).toContain(result.status);
    expect(rooms.health().branding).toEqual({ background: idOf(big) });
  });

  it("are refused before the body is read to anyone who is not an owner", async () => {
    const owner = await signedIn();
    const made = await json(owner, "POST", "/api/users", { name: "mara", role: "moderator" });
    const mara = await signedIn("mara", made.body.password);
    const answers = new Map<string, number>();
    for (const [who, cookie] of [
      ["nobody", ""],
      ["moderator", mara],
    ] as const) {
      answers.set(
        who,
        await new Promise<number>((resolve) => {
          const req = httpRequest(`${base}/api/branding/logo`, {
            method: "PUT",
            headers: {
              "Content-Type": "image/png",
              "Content-Length": String(ROOM_PICTURE_BYTES.logo),
              ...(cookie ? { Cookie: cookie } : {}),
            },
          });
          req.on("response", (res) => {
            res.resume();
            req.destroy();
            resolve(res.statusCode ?? 0);
          });
          req.on("error", () => undefined);
          // Nothing more is sent: an answer at all means the body was not waited for.
          req.write(Buffer.alloc(16));
        }),
      );
    }
    expect(Object.fromEntries(answers)).toEqual({ nobody: 401, moderator: 403 });
    expect(await json(mara, "DELETE", "/api/branding/logo")).toMatchObject({
      status: 403,
      body: { reason: "owners-only" },
    });
    expect(rooms.health().branding).toEqual({});
  });

  it("are refused when the owner signed out, or lost the role, while the body was on its way", async () => {
    const owner = await signedIn();
    const made = await json(owner, "POST", "/api/users", { name: "mara", role: "owner" });
    const mara = await signedIn("mara", made.body.password);
    const bytes = pictureBytes(64, 64);
    const slow = (cookie: string) =>
      new Promise<{ status: number; finish: () => Promise<number> }>((resolve) => {
        const req = httpRequest(`${base}/api/branding/logo`, {
          method: "PUT",
          headers: { "Content-Type": "image/png", Cookie: cookie, "Content-Length": String(bytes.length) },
        });
        const status = new Promise<number>((done) =>
          req.on("response", (res) => (res.resume(), done(res.statusCode ?? 0))),
        );
        req.write(bytes.subarray(0, 10), () =>
          resolve({ status: 0, finish: () => (req.end(bytes.subarray(10)), status) }),
        );
      });

    const signingOut = await slow(mara);
    await json(mara, "POST", "/api/sign-out");
    expect(await signingOut.finish()).toBe(401);

    const made2 = await json(owner, "POST", "/api/users", { name: "ivy", role: "owner" });
    const ivy = await signedIn("ivy", made2.body.password);
    const demoted = await slow(ivy);
    await json(owner, "PATCH", "/api/users/ivy", { role: "moderator" });
    expect(await demoted.finish()).toBe(403);
    expect(rooms.health().branding).toEqual({});
  });

  it("can be asked for by no other site, and no other way than an image", async () => {
    const cookie = await signedIn();
    const bytes = pictureBytes(64, 64);
    expect(await put(cookie, "logo", bytes, "image/png", { Origin: "https://evil.example" })).toMatchObject({
      status: 403,
      body: { reason: "other-site" },
    });
    for (const type of [
      "text/plain",
      "application/x-www-form-urlencoded",
      "multipart/form-data",
      "application/json",
      "image/svg+xml",
    ]) {
      expect(await put(cookie, "logo", bytes, type), type).toMatchObject({
        status: 415,
        body: { reason: "image-only" },
      });
    }
    expect(await json(cookie, "DELETE", "/api/branding/logo", undefined)).toMatchObject({ status: 200 });
    expect(await send(cookie, "DELETE", "/api/branding/logo", "text/plain")).toMatchObject({ status: 415 });
    expect(await put(cookie, "logo", bytes, "image/jpeg")).toMatchObject({ status: 200 });
    expect(rooms.health().branding).toEqual({ logo: idOf(bytes) });
  });

  it("answer 404 for a picture that is not one, and 405 for another way to ask", async () => {
    const cookie = await signedIn();
    expect(await put(cookie, "banner", pictureBytes(64, 64))).toMatchObject({ status: 404 });
    expect(await json(cookie, "DELETE", "/api/branding/banner")).toMatchObject({ status: 404 });
    expect(await json(cookie, "PATCH", "/api/branding/logo", {})).toMatchObject({ status: 405 });
  });
});
