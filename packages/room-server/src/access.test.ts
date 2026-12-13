import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { choosePassword, RoomAccess, serverPassword } from "./access.js";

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
    expect(own).toMatchObject({ password: "friday night", made: false });
    expect(new RoomAccess(own).admits(tokenOf(own))).not.toBeNull();
    expect(new RoomAccess(own).admits(tokenOf(made))).toBeNull();
    expect(serverPassword(file, undefined)).toMatchObject({ password: made.password, made: true });
  });

  it("keeps everyone in after a restart with the same password, however it is typed", () => {
    const token = tokenOf(serverPassword(file, "caf\u00e9 night"));
    for (const same of ["caf\u00e9 night", " cafe\u0301 night "])
      expect(new RoomAccess(serverPassword(file, same)).admits(token)).not.toBeNull();
  });

  it.each([
    ["one of the owner's own", "friday night"],
    ["the one the server made", undefined],
  ])("does not let old tokens in again when it goes back to %s", (_what, first) => {
    const before = serverPassword(file, first);
    const token = tokenOf(before);
    const between = tokenOf(serverPassword(file, "saturday night"));
    const back = serverPassword(file, first);
    expect(back.password).toBe(before.password);
    const access = new RoomAccess(back);
    expect(access.admits(token)).toBeNull();
    expect(access.admits(between)).toBeNull();
    expect(access.admits(tokenOf(back))).not.toBeNull();
  });

  it("can be chosen in the panel, under one the environment sets, and the same one again keeps everyone in", () => {
    const made = serverPassword(file, undefined);
    expect(choosePassword(file, ` ${made.password} `), "the one it has").toEqual(made);
    const own = choosePassword(file, "friday night");
    expect(own).toMatchObject({ password: "friday night", made: false });
    expect(new RoomAccess(own).admits(tokenOf(made))).toBeNull();
    expect(serverPassword(file, undefined), "after a restart").toEqual(own);
    expect(choosePassword(file, "friday night ")).toEqual(own);
    expect(serverPassword(file, "saturday night").password).toBe("saturday night");
    expect(serverPassword(file, undefined).password, "with SERVER_PASSWORD taken out again").toBe("friday night");
  });

  it("refuses a short one instead of starting without a password", () => {
    expect(() => serverPassword(file, "short")).toThrow("8 to 128");
  });

  it.each(['{"key":""}', '{"key":"ab', ""])("a damaged file (%j) stops only a server that needs it", (damaged) => {
    const old = tokenOf(serverPassword(file, "friday night"));
    writeFileSync(file, damaged);
    expect(() => serverPassword(file, undefined), "the password it made is lost, and its owner must know").toThrow(
      "damaged",
    );
    const own = serverPassword(file, "friday night");
    expect(new RoomAccess(own).admits(old)).toBeNull();
    expect(serverPassword(file, "friday night"), "repaired: the next start keeps everyone in").toEqual(own);
    expect(serverPassword(file, undefined).password).toMatch(/^[2-9A-Z]{5}(-[2-9A-Z]{5}){3}$/);
  });

  it("another server's token is no use, and neither is none", () => {
    const access = new RoomAccess({ password: "friday night", key: "one" });
    for (const token of [tokenOf({ password: "friday night", key: "two" }), "", null, undefined])
      expect(access.admits(token)).toBeNull();
  });
});
