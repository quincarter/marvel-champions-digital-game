import type { GameEvent, PlayerId } from "@mc/engine";
import { describe, expect, test } from "vitest";
import { playedHere, playedSinceSetup } from "./mission-card-model.js";

const [me, guest] = ["p1", "p2"] as PlayerId[];
const after = (version: number, ...by: PlayerId[]) => ({ version, commandTrail: by.map((playerId) => ({ playerId })) });

describe("playedHere", () => {
  // The store adds one's own command to the trail only after its state has gone out, another device's before.
  test("this device's own command, whoever played the one before it", () => {
    expect(playedHere(after(2, guest!), 1, [me!])).toBe(true);
    expect(playedHere(after(2, me!), 1, [me!])).toBe(true);
  });

  test("not another device's, whoever played the one before it", () => {
    expect(playedHere(after(2, me!, guest!), 1, [me!])).toBe(false);
    expect(playedHere(after(2, guest!, guest!), 1, [me!])).toBe(false);
  });

  test("one of several that arrive together, whoever played last", () => {
    expect(playedHere(after(3, guest!, me!, guest!), 1, [me!])).toBe(true);
    expect(playedHere(after(3, me!, guest!, guest!), 1, [me!])).toBe(false);
  });
});

test("playedSinceSetup: a guest's own moves count, their mulligan and the host's moves do not", () => {
  const begins = { type: "stepChanged", from: { phase: "setup" }, to: { phase: "player" } } as unknown as GameEvent;
  const entry = (playerId: PlayerId, ...events: GameEvent[]) => ({ playerId, events });
  const started = [entry(me!), entry(guest!, begins)];
  expect(playedSinceSetup([entry(guest!)], [guest!])).toBe(false);
  expect(playedSinceSetup([...started, entry(me!)], [guest!])).toBe(false);
  expect(playedSinceSetup([...started, entry(me!), entry(guest!)], [guest!])).toBe(true);
});
