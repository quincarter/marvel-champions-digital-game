import { describe, expect, test } from "vitest";
import { WriteGate } from "./write-gate.js";

describe("Deck edit's write gate", () => {
  test("holds while a write is pending and releases with its own token", () => {
    const gate = new WriteGate();
    expect(gate.busy).toBe(false);
    const token = gate.hold();
    expect(gate.busy).toBe(true);
    gate.release(token);
    expect(gate.busy).toBe(false);
  });

  test("a committed edit that aborted its visit leaves the gate held; the reopened visit starts free (Back and Retry work)", () => {
    const gate = new WriteGate();
    gate.hold(); // the committed edit never released it: its visit ended with the hand-over
    expect(gate.busy).toBe(true);
    gate.reset(); // create() of the next visit
    expect(gate.busy, "a missing run, a frozen deck or an error path in the new visit takes input").toBe(false);
  });

  test("an old write finishing late cannot release a newer visit's hold", () => {
    const gate = new WriteGate();
    const old = gate.hold();
    gate.reset();
    const mine = gate.hold();
    gate.release(old);
    expect(gate.busy).toBe(true);
    gate.release(mine);
    expect(gate.busy).toBe(false);
  });
});
