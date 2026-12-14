import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOM_PICTURE_BYTES, ROOM_PICTURE_SIDE, roomPicturePath } from "@mc/sync-worker/room-branding";
import { Branding } from "./branding.js";
import { createRoomServer, type RoomServer } from "./server.js";
import { ACCESS, dataFolder, ENTERED, pictureBytes } from "./test-access.js";

const ORIGIN = "https://marvel.champions-digital-game.com";
const idOf = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex").slice(0, 32);

let folder: ReturnType<typeof dataFolder>;
const servers: RoomServer[] = [];

beforeEach(() => {
  folder = dataFolder();
});
afterEach(async () => {
  for (const server of servers.splice(0)) await server.close();
  folder.remove();
});

describe("the kept pictures", () => {
  it("name each picture by the first 32 hex characters of the SHA-256 of its bytes", () => {
    const logo = pictureBytes(64, 64);
    const branding = new Branding(folder.dir);
    expect(branding.set("logo", logo)).toBeNull();
    expect(branding.ids).toEqual({ logo: idOf(logo) });
    expect(branding.ids.logo).toMatch(/^[0-9a-f]{32}$/);
  });

  it("are the same after a restart, and a change or a removal is too", () => {
    const first = new Branding(folder.dir);
    first.set("logo", pictureBytes(64, 64));
    first.set("background", pictureBytes(1920, 1080));
    expect(new Branding(folder.dir).ids).toEqual(first.ids);
    first.set("logo", pictureBytes(32, 32));
    first.remove("background");
    const again = new Branding(folder.dir);
    expect(again.ids).toEqual({ logo: idOf(pictureBytes(32, 32)) });
    expect(again.get("logo", idOf(pictureBytes(32, 32)))?.bytes.equals(pictureBytes(32, 32))).toBe(true);
    expect(readdirSync(folder.dir).sort(), "no temporary file is left").toEqual(["branding-logo"]);
  });

  it("serve only the picture they have now", () => {
    const branding = new Branding(folder.dir);
    const before = pictureBytes(64, 64);
    branding.set("logo", before);
    branding.set("logo", pictureBytes(32, 32));
    expect(branding.get("logo", idOf(before))).toBeNull();
    expect(branding.get("background", idOf(pictureBytes(32, 32)))).toBeNull();
  });

  it("start without a picture that is missing, damaged, foreign, too large or not a file, and keep the other", () => {
    const background = pictureBytes(1920, 1080);
    writeFileSync(join(folder.dir, "branding-background"), background);
    for (const bad of [
      Buffer.from("<svg onload=alert(1)>"),
      pictureBytes(64, 64).subarray(0, 10),
      pictureBytes(ROOM_PICTURE_SIDE + 1, 10),
      pictureBytes(64, 64, ROOM_PICTURE_BYTES.logo),
      Buffer.alloc(0),
    ]) {
      writeFileSync(join(folder.dir, "branding-logo"), bad);
      expect(new Branding(folder.dir).ids).toEqual({ background: idOf(background) });
    }
    rmSync(join(folder.dir, "branding-logo"));
    mkdirSync(join(folder.dir, "branding-logo"));
    expect(new Branding(folder.dir).ids).toEqual({ background: idOf(background) });
  });

  it("refuse what is not a picture, or is too large, and keep what they had", () => {
    const logo = pictureBytes(64, 64);
    const branding = new Branding(folder.dir);
    branding.set("logo", logo);
    expect(branding.set("logo", Buffer.from("GIF89a"))).toBe("bad-picture");
    expect(branding.set("logo", Buffer.alloc(0))).toBe("bad-picture");
    expect(branding.set("logo", pictureBytes(64, 64, ROOM_PICTURE_BYTES.logo))).toBe("too-large");
    expect(branding.set("logo", pictureBytes(ROOM_PICTURE_SIDE + 1, 1))).toBe("too-large");
    expect(branding.set("background", pictureBytes(64, 64, ROOM_PICTURE_BYTES.logo))).toBeNull();
    expect(branding.ids.logo).toBe(idOf(logo));
    expect(readFileSync(join(folder.dir, "branding-logo")).equals(logo)).toBe(true);
  });

  it("are kept only while it runs without a folder", () => {
    const branding = new Branding();
    expect(branding.set("logo", pictureBytes(64, 64))).toBeNull();
    expect(branding.ids.logo).toBeDefined();
    expect(new Branding().ids).toEqual({});
  });
});

async function start(branding?: Branding) {
  const server = createRoomServer({
    access: ACCESS,
    database: ":memory:",
    name: "Test server",
    ...(branding ? { branding } : {}),
    log: () => {},
  });
  servers.push(server);
  const base = `http://127.0.0.1:${await server.listen(0, "127.0.0.1")}`;
  return { server, base };
}

describe("the players' port", () => {
  it("says the ids in /health, and nothing before there are any", async () => {
    const { server, base } = await start();
    expect(((await (await fetch(`${base}/health`)).json()) as { branding: object }).branding).toEqual({});
    server.branding.set("logo", pictureBytes(64, 64));
    const health = (await (await fetch(`${base}/health`)).json()) as { branding: object };
    expect(health.branding).toEqual({ logo: idOf(pictureBytes(64, 64)) });
  });

  it("serves a picture to anyone, with the headers that make it safe and keepable for good", async () => {
    const bytes = pictureBytes(64, 64, 100);
    const branding = new Branding();
    branding.set("background", bytes);
    const { base } = await start(branding);
    const res = await fetch(base + roomPicturePath("background", idOf(bytes)), { headers: { Origin: ORIGIN } });
    expect(res.status).toBe(200);
    expect(Buffer.from(await res.arrayBuffer()).equals(bytes)).toBe(true);
    expect(Object.fromEntries(res.headers)).toMatchObject({
      "content-type": "image/png",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'",
      "cache-control": "public, max-age=31536000, immutable",
      "access-control-allow-origin": ORIGIN,
      vary: "Origin",
      "content-length": String(bytes.length),
    });
    const other = await fetch(base + roomPicturePath("background", idOf(bytes)), {
      headers: { Origin: "https://evil.example" },
    });
    expect(other.headers.get("access-control-allow-origin")).toBeNull();
    expect(other.headers.get("vary")).toBe("Origin");
    await other.arrayBuffer();
  });

  it("answers HEAD without the bytes, and a cache's question with 304", async () => {
    const bytes = pictureBytes(64, 64, 100);
    const branding = new Branding();
    branding.set("logo", bytes);
    const { base } = await start(branding);
    const path = base + roomPicturePath("logo", idOf(bytes));
    const head = await fetch(path, { method: "HEAD" });
    expect(head.status).toBe(200);
    expect(head.headers.get("content-length")).toBe(String(bytes.length));
    expect((await head.arrayBuffer()).byteLength).toBe(0);
    const again = await fetch(path, { headers: { "If-None-Match": `"${idOf(bytes)}"` } });
    expect(again.status).toBe(304);
  });

  it("answers 404, never kept, for another id and for a picture there is not", async () => {
    const bytes = pictureBytes(64, 64);
    const branding = new Branding();
    branding.set("logo", bytes);
    const { base } = await start(branding);
    for (const path of [roomPicturePath("logo", "0".repeat(32)), roomPicturePath("background", idOf(bytes))]) {
      const res = await fetch(base + path);
      expect(res.status, path).toBe(404);
      expect(res.headers.get("cache-control")).toBe("no-store");
      await res.arrayBuffer();
    }
  });

  it("stops serving a picture the moment it is removed or changed", async () => {
    const bytes = pictureBytes(64, 64);
    const { server, base } = await start();
    server.branding.set("logo", bytes);
    expect((await fetch(base + roomPicturePath("logo", idOf(bytes)))).status).toBe(200);
    server.branding.set("logo", pictureBytes(32, 32));
    expect((await fetch(base + roomPicturePath("logo", idOf(bytes)))).status).toBe(404);
    server.branding.remove("logo");
    expect(((await (await fetch(`${base}/health`)).json()) as { branding: object }).branding).toEqual({});
  });

  it("does not open the rest of the server to someone without the password", async () => {
    const { base } = await start();
    expect((await fetch(`${base}/rooms/live`)).status).toBe(401);
    expect((await fetch(`${base}/rooms/live`, { headers: ENTERED })).status).not.toBe(401);
  });
});
