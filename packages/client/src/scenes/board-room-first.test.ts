/**
 * The Board reads the room before it subscribes to the store. `store.subscribe` calls back at once, and that first
 * `#onState` gates the table (`#applyGate`: who may act) on `this.#room`. The instance's own `#room` is the room as it was
 * when the scene object was made, and the idle preload (`scenes/scene-loader.ts`, started on the first screen up,
 * `first-screen.ts`) can make the Board on Play online, before a reloaded guest has its seat back (`mySeats` empty). A
 * gate taken on that left the guest's own turn read-only: End turn and the hand stayed off, because the room listener
 * re-gates only when the room changes after `create` (`live-play-reload.spec.ts`).
 *
 * The Board scene needs a running Phaser game, so this reads the shipped `create` instead.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const source = readFileSync(fileURLToPath(new URL("./board.ts", import.meta.url)), "utf8");

function createBody(): string {
  const start = source.indexOf("\n  create(): void {");
  if (start < 0) throw new Error("board.ts has no create()");
  // The next method at class level ends it.
  const end = source.indexOf("\n  }\n", start);
  return source.slice(start, end);
}

describe("the Board's create", () => {
  it("reads the room before the store subscription's first gate", () => {
    const body = createBody();
    const room = body.indexOf("this.#room = roomState();");
    const subscribe = body.indexOf("store.subscribe(");
    expect(room).toBeGreaterThan(-1);
    expect(subscribe).toBeGreaterThan(-1);
    expect(room).toBeLessThan(subscribe);
  });

  it("logs what it missed while the setup screen held the table (#1827), taken once from its start data", () => {
    expect(createBody()).toContain("this.#logFrom = handOver?.logFrom ?? null;");
    expect(createBody()).toContain("delete handOver?.logFrom;");
    expect(source).toContain("commandsMissed(state.commandTrail, this.#logFrom, state.version)");
    expect(source).toContain("splitResumedHistory(history, seed)");
    // Each undo point keeps the cards' history as it stood there, and the hero's side is told when an ally has his row.
    expect(source).toContain("const then = resumed ? cardHistory : missedHistory[version - missedFrom]!;");
    expect(source).toContain("statsElsewhere: heroStatsElsewhere(ctx, model, layout, this.#asking()),");
  });
});
