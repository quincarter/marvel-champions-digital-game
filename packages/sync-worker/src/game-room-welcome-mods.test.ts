/** What a self-hosted server's owner says about its rooms (#1454): the welcome message, and the mods a host may allow. */
import { describe, expect, it } from "vitest";
import { GameRoomLogic, sha256Hex, type GameRoomLimits, type RoomSocket } from "./game-room.js";
import { cleanWelcome } from "./room-content-protocol.js";
import type { Participant } from "./room-protocol.js";
import { MemoryStorage } from "./test-support.js";

const TOKEN = "T".repeat(32);

class FakeSocket implements RoomSocket {
  attachment: Participant | null = null;
  sent: Record<string, any>[] = [];
  send(data: string) {
    this.sent.push(JSON.parse(data));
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
  of(kind: string) {
    return this.sent.filter((m) => m.kind === kind);
  }
}

async function setup(owner: { welcome?: string; allowedMods?: readonly string[] | null }) {
  // The room server passes getters: a change counts for rooms that are open.
  const limits = {
    maxParticipants: 25,
    maxMessageBytes: 64 * 1024,
    maxLogBytes: 8 * 1024 * 1024,
    get welcome() {
      return owner.welcome;
    },
    get allowedMods() {
      return owner.allowedMods;
    },
  } as GameRoomLimits;
  const room = new GameRoomLogic(new MemoryStorage(), limits, () => 5_000);
  await room.create(await sha256Hex(TOKEN), 1_000, { code: "K7M2PQ", roomId: "AAAAAAAAAAAA" });
  const send = (s: RoomSocket, m: object) => room.message(s, JSON.stringify({ v: 1, ch: "room", ...m }));
  const join = async (hello: object = {}) => {
    const s = new FakeSocket();
    const build = { appVersion: "1.2.3", contentVersion: "c9" };
    await send(s, { kind: "hello", caps: ["watch", "chat", "seats"], build, name: "Pat", ...hello });
    return s;
  };
  const host = await join({ token: TOKEN, name: "Hosty" });
  /** The host asks for these mods; what the room then has, and what it refused. */
  const allow = async (...ids: string[]) => {
    host.sent = [];
    await send(host, { kind: "lobby-set", settings: { mods: ids.map((id) => ({ id, version: "1.0.0" })) } });
    const mods = host
      .of("lobby")
      .at(-1)
      ?.settings.mods.map((mod: { id: string }) => mod.id);
    return { mods, refused: host.of("refused").map(({ reason }) => reason) };
  };
  return { owner, host, join, allow, send };
}

describe("the welcome message", () => {
  it("goes to each person as they join, host included, after what was said, and never into the room's own chat", async () => {
    const { host, join, send } = await setup({ welcome: "Be kind." });
    const line = { v: 1, ch: "chat", kind: "server-welcome", text: "Be kind.", at: 5_000 };
    expect(host.of("server-welcome")).toEqual([line]);
    await send(host, { ch: "chat", kind: "say", text: "hello" });
    const guest = await join();
    expect(guest.of("server-welcome")).toEqual([line]);
    expect(host.of("server-welcome"), "nobody else sees it again").toHaveLength(1);
    const kinds = guest.sent.map(({ kind }) => kind);
    expect(kinds.indexOf("backlog")).toBeGreaterThan(-1);
    expect(kinds.indexOf("backlog")).toBeLessThan(kinds.indexOf("server-welcome"));
    expect(guest.of("backlog")[0]!.lines.map(({ text }: { text: string }) => text)).toEqual(["hello"]);
  });

  it("is what the owner has now, and nothing when there is none", async () => {
    const { owner, host, join } = await setup({});
    expect(host.of("server-welcome")).toEqual([]);
    owner.welcome = "Open until ten.";
    expect((await join()).of("server-welcome")).toMatchObject([{ text: "Open until ten." }]);
    owner.welcome = "";
    expect((await join()).of("server-welcome")).toEqual([]);
  });

  it("is kept as one line without what can't be seen", () => {
    expect(cleanWelcome("  Hi\u202e there\n\n\tall\u0007 ")).toBe("Hi there all");
    expect(cleanWelcome(" \u200b\n")).toBe("");
  });
});

describe("the mods a host may allow", () => {
  it("are any where the owner has no rule, and the lobby says nothing of it", async () => {
    const { host, allow } = await setup({ allowedMods: null });
    expect(host.of("lobby")[0]).not.toHaveProperty("modsAllowed");
    expect(await allow("a", "b")).toEqual({ mods: ["a", "b"], refused: [] });
  });

  it("are only the owner's, which the lobby lists, and another is refused with the whole change", async () => {
    const { host, allow, join } = await setup({ allowedMods: ["a"] });
    expect(host.of("lobby")[0]).toMatchObject({ modsAllowed: ["a"] });
    expect(await allow("a", "b")).toEqual({ mods: undefined, refused: ["server-mods"] });
    expect(await allow("a")).toEqual({ mods: ["a"], refused: [] });
    expect((await join()).of("lobby")[0]).toMatchObject({ modsAllowed: ["a"], settings: { mods: [{ id: "a" }] } });
  });

  it("are none when the owner says so", async () => {
    const { host, allow } = await setup({ allowedMods: [] });
    expect(host.of("lobby")[0]).toMatchObject({ modsAllowed: [] });
    expect((await allow("a")).refused).toEqual(["server-mods"]);
  });

  it("stay in a room that had them before the rule, until the host turns them off", async () => {
    const { owner, host, allow, send } = await setup({ allowedMods: null });
    await allow("a", "b");
    owner.allowedMods = [];
    await send(host, { kind: "lobby-set", settings: { chat: false } });
    expect(host.of("lobby").at(-1)).toMatchObject({ modsAllowed: [], settings: { chat: false } });
    expect(await allow("a")).toEqual({ mods: ["a"], refused: [] });
    expect((await allow("a", "b")).refused).toEqual(["server-mods"]);
  });
});
