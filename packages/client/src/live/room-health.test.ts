import { beforeEach, describe, expect, it } from "vitest";
import { readRoomPasswordRule } from "./room-health.js";
import { forgetKnownServers, serverKnowsRoomPasswords } from "./watch-open.js";

const answering = (body: unknown, status = 200): typeof fetch =>
  (async () => new Response(JSON.stringify(body), { status })) as typeof fetch;

describe("a server's rule that every room has a password (#1454)", () => {
  it("is on when /health says required", async () => {
    expect(await readRoomPasswordRule(answering({ ok: true, roomPassword: "required" }), "https://s.example")).toBe(
      true,
    );
  });

  it("is off when /health leaves it out, says anything else, fails or is not JSON", async () => {
    expect(await readRoomPasswordRule(answering({ ok: true }), "https://s.example")).toBe(false);
    expect(await readRoomPasswordRule(answering({ roomPassword: "yes" }), "https://s.example")).toBe(false);
    expect(await readRoomPasswordRule(answering({}, 500), "https://s.example")).toBe(false);
    expect(await readRoomPasswordRule((async () => new Response("<html>")) as typeof fetch, "https://s.example")).toBe(
      false,
    );
    expect(
      await readRoomPasswordRule((async () => Promise.reject(new Error("down"))) as typeof fetch, "https://s.example"),
    ).toBe(false);
  });
});

describe("whether a watch hello may carry the room-password cap (#1454)", () => {
  const OFFICIAL = "https://official.example";
  beforeEach(forgetKnownServers);
  const asked = (body: unknown) => {
    const urls: string[] = [];
    const fetchFn = (async (url: string) => {
      urls.push(url);
      return new Response(JSON.stringify(body));
    }) as unknown as typeof fetch;
    return { fetchFn, urls };
  };

  it("is not sent to the official server, which is not asked", async () => {
    const d = asked({ roomPasswords: true });
    expect(await serverKnowsRoomPasswords(OFFICIAL, OFFICIAL, d.fetchFn)).toBe(false);
    expect(d.urls).toEqual([]);
  });

  it("is not sent to a LAN game or a server built before room passwords, which say nothing of them", async () => {
    expect(await serverKnowsRoomPasswords("http://192.168.1.2:8787", OFFICIAL, asked({ ok: true }).fetchFn)).toBe(
      false,
    );
    expect(
      await serverKnowsRoomPasswords("https://old.example", OFFICIAL, asked({ ok: true, password: false }).fetchFn),
    ).toBe(false);
  });

  it("is sent to a server that says it knows them, with or without the every-room rule", async () => {
    const d = asked({ ok: true, roomPasswords: true });
    expect(await serverKnowsRoomPasswords("https://new.example", OFFICIAL, d.fetchFn)).toBe(true);
    expect(d.urls).toEqual(["https://new.example/health"]);
    expect(
      await serverKnowsRoomPasswords("https://rule.example", OFFICIAL, asked({ roomPassword: "required" }).fetchFn),
    ).toBe(true);
  });

  it("is read once for a link's opening and its password retries, and again after a minute", async () => {
    const d = asked({ ok: true, roomPasswords: true });
    let clock = 0;
    const now = () => clock;
    await serverKnowsRoomPasswords("https://new.example", OFFICIAL, d.fetchFn, now);
    clock = 30_000;
    await serverKnowsRoomPasswords("https://new.example", OFFICIAL, d.fetchFn, now);
    expect(d.urls).toHaveLength(1);
    clock = 61_000;
    await serverKnowsRoomPasswords("https://new.example", OFFICIAL, d.fetchFn, now);
    expect(d.urls).toHaveLength(2);
  });

  it("is sent when the server's health cannot be read, so a locked room asks rather than saying it is full", async () => {
    const down = (async () => Promise.reject(new Error("down"))) as typeof fetch;
    expect(await serverKnowsRoomPasswords("https://new.example", OFFICIAL, down)).toBe(true);
    // Nothing is kept from a failed read: the next one asks again.
    const d = asked({ ok: true });
    expect(await serverKnowsRoomPasswords("https://new.example", OFFICIAL, d.fetchFn)).toBe(false);
    expect(d.urls).toHaveLength(1);
  });

  it("is sent when a proxy in front of the server answers with an error, and nothing is kept from it", async () => {
    const urls: string[] = [];
    const proxy = (async (url: string) => {
      urls.push(url);
      return new Response("Bad gateway", { status: 502 });
    }) as unknown as typeof fetch;
    expect(await serverKnowsRoomPasswords("https://behind.example", OFFICIAL, proxy)).toBe(true);
    expect(await serverKnowsRoomPasswords("https://behind.example", OFFICIAL, proxy)).toBe(true);
    expect(urls).toHaveLength(2);
  });
});
