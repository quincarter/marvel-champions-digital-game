import type { PlayerId } from "@mc/engine";
import { describe, expect, test } from "vitest";
import { playedHere } from "./mission-card-model.js";

const [me, guest] = ["p1", "p2"] as PlayerId[];
const after = (version: number, ...by: PlayerId[]) => ({ version, commandTrail: by.map((playerId) => ({ playerId })) });

describe("playedHere", () => {
  // The store adds one's own command to the trail only after its state has gone out, another device's before.
  test("this device's own command, whoever played the one before it", () => {
    expect(playedHere(after(2, guest!), [me!])).toBe(true);
    expect(playedHere(after(2, me!), [me!])).toBe(true);
  });

  test("not another device's, whoever played the one before it", () => {
    expect(playedHere(after(2, me!, guest!), [me!])).toBe(false);
    expect(playedHere(after(2, guest!, guest!), [me!])).toBe(false);
  });

  test("nothing has been played yet", () => {
    expect(playedHere(after(0), [me!])).toBe(false);
  });
});
