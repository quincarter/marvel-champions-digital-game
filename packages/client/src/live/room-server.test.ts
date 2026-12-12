import { describe, expect, it } from "vitest";
import { checkRoomServer, normalizeRoomServer, roomServiceUrlOf, sameVersion } from "./room-server.js";

const health =
  (body: unknown, status = 200) =>
  async () =>
    new Response(JSON.stringify(body), { status });
const GOOD = { ok: true, server: "mc-room-server", name: "Basement", version: "1.7.0", protocol: 1, rooms: 0 };

describe("normalizeRoomServer", () => {
  it("adds https, keeps a path, drops trailing slashes", () => {
    expect(normalizeRoomServer(" rooms.example.com ")).toBe("https://rooms.example.com");
    expect(normalizeRoomServer("https://rooms.example.com/mc/")).toBe("https://rooms.example.com/mc");
    expect(normalizeRoomServer("http://192.168.1.20:8787")).toBe("http://192.168.1.20:8787");
  });

  it("refuses what is not a server address", () => {
    for (const bad of [
      "",
      "   ",
      "ftp://x.com",
      "https://a b.com",
      "https://u:p@x.com",
      "https://x.com/?a=1",
      "https://x.com/#h",
      "javascript:alert(1)",
    ]) {
      expect(normalizeRoomServer(bad), bad).toBeNull();
    }
  });
});

describe("roomServiceUrlOf", () => {
  it("uses the saved server, else the official one", () => {
    expect(roomServiceUrlOf("", "https://official")).toBe("https://official");
    expect(roomServiceUrlOf("rooms.example.com", "https://official")).toBe("https://rooms.example.com");
    expect(roomServiceUrlOf("rooms.example.com", null)).toBe("https://rooms.example.com");
    expect(roomServiceUrlOf("not an address", "https://official")).toBe("https://official");
  });
});

describe("checkRoomServer", () => {
  const deps = (fetch: () => Promise<Response>, pageProtocol = "https:") => ({ fetch, pageProtocol, timeoutMs: 50 });

  it("blames a refused local network only when the server doesn't answer", async () => {
    const refused = { allowed: async () => false };
    const down = () => Promise.reject(new TypeError("Failed to fetch"));
    expect(await checkRoomServer("rooms.example.com", { ...deps(down), ...refused })).toEqual({
      ok: false,
      reason: "local-network",
    });
    // Reached through a VPN, which needs no permission: a proxy's error page, then the server itself.
    const proxy = { ...deps(down), ...refused, answers: async () => true };
    expect(await checkRoomServer("rooms.example.com", proxy)).toEqual({ ok: false, reason: "unreachable" });
    expect((await checkRoomServer("rooms.example.com", { ...deps(health(GOOD)), ...refused })).ok).toBe(true);
  });

  it("does not count the player's answer to the question as part of the time-out", async () => {
    const fetch = async (_url: string, { signal }: { signal: AbortSignal }) => {
      signal.throwIfAborted();
      return new Response(JSON.stringify(GOOD));
    };
    const allowed = () => new Promise<boolean>((done) => setTimeout(() => done(true), 80));
    const result = await checkRoomServer("rooms.example.com", {
      fetch,
      pageProtocol: "https:",
      timeoutMs: 50,
      allowed,
    });
    expect(result.ok).toBe(true);
  });

  it("reads the server's name and version from /health", async () => {
    let asked = "";
    const result = await checkRoomServer("rooms.example.com", {
      ...deps(health(GOOD)),
      fetch: async (url) => {
        asked = url;
        return new Response(JSON.stringify(GOOD));
      },
    });
    expect(asked).toBe("https://rooms.example.com/health");
    expect(result).toEqual({
      ok: true,
      url: "https://rooms.example.com",
      info: { name: "Basement", version: "1.7.0" },
    });
  });

  it("tells a bad address, a blocked http server, no answer, another kind of server and another protocol apart", async () => {
    expect(await checkRoomServer("::", deps(health(GOOD)))).toEqual({ ok: false, reason: "address" });
    expect(await checkRoomServer("http://192.168.1.20:8787", deps(health(GOOD)))).toEqual({
      ok: false,
      reason: "insecure",
    });
    expect((await checkRoomServer("http://localhost:8787", deps(health(GOOD)))).ok).toBe(true);
    expect((await checkRoomServer("http://192.168.1.20:8787", deps(health(GOOD), "http:"))).ok).toBe(true);
    const down = async () => {
      throw new TypeError("Failed to fetch");
    };
    expect(await checkRoomServer("rooms.example.com", deps(down))).toEqual({ ok: false, reason: "unreachable" });
    expect(
      await checkRoomServer("rooms.example.com", {
        pageProtocol: "https:",
        timeoutMs: 10,
        fetch: (_url, init) =>
          new Promise((_resolve, reject) => init.signal.addEventListener("abort", () => reject(new Error("aborted")))),
      }),
    ).toEqual({ ok: false, reason: "unreachable" });
    expect(
      await checkRoomServer(
        "example.com",
        deps(async () => new Response("<html>")),
      ),
    ).toEqual({
      ok: false,
      reason: "not-room-server",
    });
    expect(await checkRoomServer("example.com", deps(health({ ok: true }, 200)))).toEqual({
      ok: false,
      reason: "not-room-server",
    });
    expect(await checkRoomServer("example.com", deps(health(GOOD, 404)))).toEqual({
      ok: false,
      reason: "not-room-server",
    });
    expect(await checkRoomServer("example.com", deps(health({ ...GOOD, protocol: 2 })))).toEqual({
      ok: false,
      reason: "protocol",
    });
  });
});

describe("sameVersion", () => {
  it("compares the release, ignoring a beta build's suffix", () => {
    expect(sameVersion("1.7.0", "1.7.0")).toBe(true);
    expect(sameVersion("1.7.0", "1.7.0-abc123")).toBe(true);
    expect(sameVersion("1.6.0", "1.7.0")).toBe(false);
  });
});
