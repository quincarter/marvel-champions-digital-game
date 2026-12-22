import { createSocket } from "node:dgram";
import { createServer, type Server } from "node:http";
import { WebSocket } from "ws";
import { LAN_PROBE, lanAnnouncement, parseLanAnnouncement } from "@mc/sync-worker/lan-protocol";
import type { RoomCreated } from "@mc/sync-worker/room-protocol";
import { startLanServer, type LanServer } from "./lan-server.js";

const ORIGIN = "http://tauri.localhost";
const BUILD = { appVersion: "1.8.0", contentVersion: "c1" };
const running: LanServer[] = [];
const others: Server[] = [];

afterEach(async () => {
  for (const server of running.splice(0)) await server.close();
  for (const server of others.splice(0)) await new Promise((done) => server.close(done));
});

async function start(options: Parameters<typeof startLanServer>[0] = {}): Promise<LanServer> {
  const server = await startLanServer({ port: 0, discoveryPort: 0, host: "127.0.0.1", ...options });
  running.push(server);
  return server;
}

/** Everything that comes back for `text` within `ms`. */
async function ask(port: number, text: string, ms = 150): Promise<string[]> {
  const socket = createSocket("udp4");
  const answers: string[] = [];
  socket.on("message", (message) => answers.push(message.toString("utf8")));
  await new Promise<void>((done) => socket.send(text, port, "127.0.0.1", () => done()));
  await new Promise((done) => setTimeout(done, ms));
  socket.close();
  return answers;
}

const nextMessage = (ws: WebSocket, wanted: (message: Record<string, unknown>) => boolean) =>
  new Promise<Record<string, unknown>>((resolve) => {
    const listener = (data: unknown): void => {
      const message = JSON.parse(String(data)) as Record<string, unknown>;
      if (!wanted(message)) return;
      ws.off("message", listener);
      resolve(message);
    };
    ws.on("message", listener);
  });

describe("a LAN game's server", () => {
  it("takes players without a password and says so", async () => {
    const { port } = await start();
    const base = `http://127.0.0.1:${port}`;
    const health = await (await fetch(`${base}/health`, { headers: { Origin: ORIGIN } })).json();
    expect(health).toMatchObject({ server: "mc-room-server", password: false });
    // A LAN game's rooms have no passwords, so a watch hello goes to it as it always did.
    expect(health.roomPasswords).toBeUndefined();
    const created = await fetch(`${base}/room`, {
      method: "POST",
      headers: { Origin: ORIGIN },
      body: '{"lobby":true}',
    });
    expect(created.status).toBe(201);
  });

  it("still refuses another site's page", async () => {
    const { port } = await start();
    const ws = new WebSocket(`ws://127.0.0.1:${port}/rooms/live/ws`, { headers: { Origin: "https://example.com" } });
    const status = await new Promise((resolve) => {
      ws.once("unexpected-response", (_request, response) => resolve(response.statusCode));
      ws.once("open", () => resolve("open"));
      ws.once("error", () => undefined);
    });
    expect(status).toBe(403);
  });

  it("lists a room as soon as it has a host, without the host opting in, and drops it when the host closes it", async () => {
    const { port } = await start();
    const base = `http://127.0.0.1:${port}`;
    const headers = { Origin: ORIGIN };
    const list = new WebSocket(`${base.replace("http", "ws")}/rooms/live/ws`, { headers });
    const rooms = (message: Record<string, unknown>) => (message.rooms as { code: string; host: string }[]) ?? [];
    await nextMessage(list, (message) => rooms(message).length === 0);
    const made = await fetch(`${base}/room`, { method: "POST", headers, body: '{"lobby":true}' });
    const room = (await made.json()) as RoomCreated;
    const host = new WebSocket(`${base.replace("http", "ws")}/room/${room.roomId}/ws`, { headers });
    await new Promise((done) => host.once("open", done));
    const say = (message: object) => host.send(JSON.stringify({ v: 1, ch: "room", ...message }));
    const listed = nextMessage(list, (message) => rooms(message).length === 1);
    say({ kind: "hello", token: room.hostToken, name: "Ana", build: BUILD, caps: ["watch", "chat", "seats"] });
    expect(rooms(await listed)[0]).toMatchObject({ code: room.code, host: "Ana" });
    const gone = nextMessage(list, (message) => rooms(message).length === 0);
    say({ kind: "room-close" });
    await gone;
    host.close();
    list.close();
  });

  it("answers the probe with where it is, and nothing else that arrives", async () => {
    const server = await start();
    const [answer, ...more] = await ask(server.discoveryPort!, LAN_PROBE);
    expect(more).toEqual([]);
    expect(parseLanAnnouncement(answer!)).toMatchObject({ port: server.port, protocol: 1 });
    expect(await ask(server.discoveryPort!, "hello")).toEqual([]);
  });

  it("takes another port when its own is taken, and runs without discovery when that port is", async () => {
    const other = createServer();
    others.push(other);
    const taken = await new Promise<number>((resolve) =>
      other.listen(0, "127.0.0.1", () => resolve((other.address() as { port: number }).port)),
    );
    const holder = createSocket("udp4");
    await new Promise<void>((done) => holder.bind(0, "127.0.0.1", done));
    const server = await start({ port: taken, discoveryPort: holder.address().port });
    holder.close();
    expect(server.port).not.toBe(taken);
    expect(server.discoveryPort).toBeNull();
    expect((await fetch(`http://127.0.0.1:${server.port}/health`)).status).toBe(200);
  });

  it("shares the discovery port with a room server on the same computer", async () => {
    const first = await start();
    const second = await start({ discoveryPort: first.discoveryPort! });
    expect(second.discoveryPort).toBe(first.discoveryPort);
  });
});

describe("a LAN announcement", () => {
  const good = { id: "12345678-abcd", port: 8790, version: "1.8.0" };
  it("reads back what a server says", () => {
    expect(parseLanAnnouncement(lanAnnouncement(good))).toEqual({ ...good, protocol: 1 });
  });

  it("is null for anything else a machine on the network sends", () => {
    for (const text of [
      "",
      "null",
      "[]",
      JSON.stringify(good),
      lanAnnouncement({ ...good, port: 0 }),
      lanAnnouncement({ ...good, port: 70_000 }),
      lanAnnouncement({ ...good, id: "<b>" }),
      lanAnnouncement({ ...good, version: "x".repeat(600) }),
    ])
      expect(parseLanAnnouncement(text)).toBeNull();
  });
});
