import { describe, expect, it } from "vitest";
import { readRoomPasswordRule } from "./room-health.js";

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
