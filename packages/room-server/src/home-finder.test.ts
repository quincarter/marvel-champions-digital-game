import { createSocket, type Socket } from "node:dgram";
import {
  homeServerAnnouncement,
  LAN_PROBE,
  parseHomeServerAnnouncement,
  parseLanAnnouncement,
} from "@mc/sync-worker/lan-protocol";
import { HomeFinder } from "./home-finder.js";

const finders: HomeFinder[] = [];
const sockets: Socket[] = [];
afterEach(async () => {
  for (const finder of finders.splice(0)) await finder.set(false);
  for (const socket of sockets.splice(0)) socket.close();
});

function finder(over: Partial<ConstructorParameters<typeof HomeFinder>[0]> = {}) {
  const lines: string[] = [];
  const made = new HomeFinder({
    id: "basement-server",
    port: 8787,
    name: () => "Basement",
    addresses: () => ["192.168.1.6"],
    discoveryPort: 0,
    host: "127.0.0.1",
    log: (line) => void lines.push(line),
    ...over,
  });
  finders.push(made);
  return { made, lines };
}

/** The one answer to the question, or null when none comes. */
async function ask(port: number): Promise<string | null> {
  const socket = createSocket("udp4");
  try {
    return await new Promise((resolve) => {
      socket.once("message", (message) => resolve(message.toString("utf8")));
      socket.send(LAN_PROBE, port, "127.0.0.1");
      setTimeout(() => resolve(null), 200);
    });
  } finally {
    socket.close();
  }
}

describe("Find on home network", () => {
  it("answers with the server's port and the name it has now, and stops when it is turned off", async () => {
    let name = "Basement";
    const { made } = finder({ name: () => name });
    expect(made.port).toBeNull();
    await made.set(true);
    const port = made.port!;
    const first = parseHomeServerAnnouncement((await ask(port))!)!;
    expect(first).toMatchObject({ port: 8787, name: "Basement", addresses: ["192.168.1.6"] });
    name = "Attic";
    expect(parseHomeServerAnnouncement((await ask(port))!)).toEqual({ ...first, name: "Attic" });
    await made.set(false);
    expect(made.port).toBeNull();
    expect(await ask(port)).toBeNull();
  });

  it("goes on without an answer when the system won't name its addresses", async () => {
    let refused = true;
    const { made } = finder({
      addresses: () => {
        if (refused) throw new Error("uv_interface_addresses");
        return [];
      },
    });
    await made.set(true);
    expect(await ask(made.port!)).toBeNull();
    refused = false;
    expect(await ask(made.port!)).not.toBeNull();
  });

  it("ends as it was last told, however quickly that changes", async () => {
    const { made } = finder();
    await Promise.all([made.set(true), made.set(false), made.set(true)]);
    expect(made.port).not.toBeNull();
    await Promise.all([made.set(false), made.set(true), made.set(false)]);
    expect(made.port).toBeNull();
  });

  it("says when it can't have the port, once, and has it as soon as it is free", async () => {
    const holder = createSocket("udp4");
    sockets.push(holder);
    await new Promise<void>((done) => holder.bind(0, "127.0.0.1", done));
    const { made, lines } = finder({ discoveryPort: holder.address().port, retryMs: 20 });
    await made.set(true);
    await new Promise((done) => setTimeout(done, 100));
    expect([made.port, made.portTaken]).toEqual([null, true]);
    expect(lines).toEqual([expect.stringContaining("can't find the server by themselves")]);
    sockets.pop();
    await new Promise<void>((done) => holder.close(done));
    await vi.waitFor(() => expect(made.port).not.toBeNull());
    expect(made.portTaken).toBe(false);
  });

  it("stops trying for the port once it is turned off", async () => {
    const holder = createSocket("udp4");
    sockets.push(holder);
    await new Promise<void>((done) => holder.bind(0, "127.0.0.1", done));
    const { made } = finder({ discoveryPort: holder.address().port, retryMs: 20 });
    await made.set(true);
    await made.set(false);
    expect(made.portTaken).toBe(false);
    sockets.pop();
    await new Promise<void>((done) => holder.close(done));
    await new Promise((done) => setTimeout(done, 80));
    expect(made.port).toBeNull();
  });
});

describe("a home server's announcement", () => {
  const good = { id: "12345678-abcd", port: 8787, version: "1.11.0", name: "Basement", addresses: ["192.168.1.6"] };

  it("reads back what a server says, and is no LAN game to a game from before it", () => {
    const text = homeServerAnnouncement(good);
    expect(parseHomeServerAnnouncement(text)).toEqual({ ...good, protocol: 1 });
    expect(parseLanAnnouncement(text)).toBeNull();
  });

  it("holds a name to one short line of plain characters, whoever sent it", () => {
    const named = (name: unknown) =>
      parseHomeServerAnnouncement(JSON.stringify({ kind: "mc-home", ...good, protocol: 1, name }))?.name;
    expect(named("  Game\n\u202Enight ")).toBe("Game night");
    expect(named("🎲".repeat(60))).toBe("🎲".repeat(40));
    for (const name of ["", " \n", 5, undefined]) expect(named(name)).toBeUndefined();
  });
});
