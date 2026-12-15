import { describe, expect, it } from "vitest";
import { readRoomPasswordRule, roomPasswordsDecision } from "./room-health.js";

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
  const asked = (body: unknown) => {
    const urls: string[] = [];
    const fetchFn = (async (url: string) => {
      urls.push(url);
      return new Response(JSON.stringify(body));
    }) as unknown as typeof fetch;
    return { fetchFn, urls };
  };

  it("is not sent, and nothing is read, when the main thread asked for nothing (the official server)", async () => {
    const d = asked({ roomPasswords: true });
    expect(await roomPasswordsDecision(undefined, "https://official.example", d.fetchFn)).toEqual({ cap: false });
    expect(d.urls).toEqual([]);
  });

  it("is not sent to a LAN game or a server built before room passwords, which say nothing of them", async () => {
    expect(await roomPasswordsDecision("ask", "http://192.168.1.2:8787", asked({ ok: true }).fetchFn)).toEqual({
      cap: false,
      learned: "no",
    });
    expect(
      await roomPasswordsDecision("ask", "https://old.example", asked({ ok: true, password: false }).fetchFn),
    ).toEqual({ cap: false, learned: "no" });
  });

  it("is sent to a server that says it knows them, with or without the every-room rule, and the answer is learned", async () => {
    const d = asked({ ok: true, roomPasswords: true });
    expect(await roomPasswordsDecision("ask", "https://new.example", d.fetchFn)).toEqual({ cap: true, learned: "yes" });
    expect(d.urls).toEqual(["https://new.example/health"]);
    expect(
      await roomPasswordsDecision("ask", "https://rule.example", asked({ roomPassword: "required" }).fetchFn),
    ).toEqual({ cap: true, learned: "yes" });
  });

  it("uses an answer passed in from the opening's earlier try, without reading the server again", async () => {
    const d = asked({ ok: true, roomPasswords: true });
    expect(await roomPasswordsDecision("yes", "https://new.example", d.fetchFn)).toEqual({ cap: true });
    expect(await roomPasswordsDecision("no", "https://new.example", d.fetchFn)).toEqual({ cap: false });
    expect(d.urls).toEqual([]);
  });

  it("is sent when the server's health cannot be read, so a locked room asks rather than saying it is full, and nothing is learned", async () => {
    const down = (async () => Promise.reject(new Error("down"))) as typeof fetch;
    expect(await roomPasswordsDecision("ask", "https://new.example", down)).toEqual({ cap: true });
  });

  it("is sent when a proxy in front of the server answers with an error, and nothing is learned from it", async () => {
    const proxy = (async () => new Response("Bad gateway", { status: 502 })) as unknown as typeof fetch;
    expect(await roomPasswordsDecision("ask", "https://behind.example", proxy)).toEqual({ cap: true });
  });
});
