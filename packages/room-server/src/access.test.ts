import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { RoomAccess, serverPassword } from "./access.js";

let dir: string;
let file: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "mc-access-"));
  file = join(dir, "access.json");
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const tokenOf = (given: { password: string; key: string }): string => {
  const answer = new RoomAccess(given).signIn(given.password, "a", 0);
  if (!answer.ok) throw new Error("refused its own password");
  return answer.token;
};

describe("the server's password", () => {
  it("is made at the first start when the owner set none, and stays the same after a restart", () => {
    const first = serverPassword(file, undefined);
    expect(first.made).toBe(true);
    expect(first.password).toMatch(/^[2-9A-Z]{5}(-[2-9A-Z]{5}){3}$/);
    expect(serverPassword(file, "  ")).toEqual(first);
  });

  it("is the owner's own when set, and changing it turns away everyone who had the old one", () => {
    const made = serverPassword(file, undefined);
    const own = serverPassword(file, "friday night");
    expect(own).toEqual({ password: "friday night", key: made.key, made: false });
    expect(new RoomAccess(own).admits(tokenOf(own))).toBe(true);
    expect(new RoomAccess(own).admits(tokenOf(made))).toBe(false);
    expect(serverPassword(file, undefined)).toEqual(made);
  });

  it("refuses a short one and a damaged file instead of starting without a password", () => {
    expect(() => serverPassword(file, "short")).toThrow("8 to 128");
    for (const damaged of ['{"key":""}', '{"key":"ab']) {
      writeFileSync(file, damaged);
      expect(() => serverPassword(file, "friday night")).toThrow("damaged");
    }
  });

  it("another server's token is no use, and neither is none", () => {
    const access = new RoomAccess({ password: "friday night", key: "one" });
    for (const token of [tokenOf({ password: "friday night", key: "two" }), "", null, undefined])
      expect(access.admits(token)).toBe(false);
  });
});
