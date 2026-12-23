/** The state digest a replay file keeps: what is in it decides whether an older file still matches (#1655). */
import type { GameState } from "@mc/engine";
import { expect, test } from "vitest";
import { replayChecksum } from "./replay-file.js";

const withFrame = (frame: object) => replayChecksum({ round: 1, stack: [frame] } as unknown as GameState);

test("the card kept only for the log to name leaves the digest as files written before it have it", () => {
  const old = { kind: "event", preventAllTargets: ["i1"] };
  expect(withFrame({ ...old, preventAllBy: ["i2"] })).toBe(withFrame(old));
  expect(withFrame({ ...old, preventAllTargets: ["i3"] })).not.toBe(withFrame(old));
});
