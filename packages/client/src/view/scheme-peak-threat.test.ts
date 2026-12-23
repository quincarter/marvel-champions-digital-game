import type { CardId } from "@mc/content";
import {
  cardOf,
  getInstance,
  type Command,
  type GameEvent,
  type GameState,
  type InstanceId,
  type ZoneId,
} from "@mc/engine";
import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { MemoryGameStorage } from "../engine/game-storage.js";
import type { SessionConfig } from "../engine/host.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { EngineSessionCore } from "../engine/session-core.js";
import { ReplayCore } from "../replay/replay-core.js";
import { LocalReplayBackend, ReplayHost } from "../replay/replay-host.js";
import { startCrowdedGame } from "../store/dev-crowded-game.js";
import { SessionStore } from "../store/session-store.js";
import { carrySchemePeaks, recordSchemePeaks, sideSchemeMeterMax } from "./scheme-peak-threat.js";

const ID = "scheme-1" as InstanceId;
/** Only its identity and what the scheme holds matter: the peaks are kept against the table object. */
const table = (threat?: number): GameState =>
  ({ instances: threat === undefined ? {} : { [ID]: { threat } } }) as unknown as GameState;
const placed = (amount: number): GameEvent => ({
  type: "threatPlaced",
  schemeInstanceId: ID,
  amount,
  sourceInstanceId: null,
});
const removed = (amount: number): GameEvent => ({
  type: "threatRemoved",
  schemeInstanceId: ID,
  amount,
  sourceInstanceId: null,
});
const moved = (from: ZoneId, to: ZoneId): GameEvent => ({
  type: "cardMoved",
  instanceId: ID,
  cardId: "01107" as CardId,
  from,
  to,
});
const maxAfter = (events: readonly GameEvent[], printed: number, threat: number): number => {
  const after = table(threat);
  recordSchemePeaks([{ events, after }]);
  return sideSchemeMeterMax(after, ID, printed, threat);
};

describe("what a side scheme's bar is measured against (issue #1655)", () => {
  test("a scheme printed with 4 that has 2 left is at half", () => {
    expect(maxAfter([placed(4), removed(2)], 4, 2)).toBe(4);
  });

  test("threat placed on top of the printed value stays in the measure as it comes off", () => {
    expect(maxAfter([placed(2), placed(3), removed(3)], 2, 2)).toBe(5);
  });

  test("threat added after some came off only counts when it goes past the most it held", () => {
    expect(maxAfter([placed(5), removed(3), placed(1)], 2, 3)).toBe(5);
    expect(maxAfter([placed(5), removed(1), placed(4)], 2, 8)).toBe(8);
  });

  test("a scheme that left play and came back starts over", () => {
    const out = moved({ kind: "villainArea" }, { kind: "victoryDisplay" });
    const back = moved({ kind: "victoryDisplay" }, { kind: "villainArea" });
    expect(maxAfter([placed(9), out, back, placed(3)], 3, 3)).toBe(3);
  });

  test("a scheme whose tokens are discarded while it stays in play starts over", () => {
    const discarded: GameEvent = { type: "tokensDiscarded", instanceId: ID, damage: 0, threat: 5 };
    expect(maxAfter([placed(5), discarded, placed(3)], 0, 3)).toBe(3);
  });

  test("a table from the middle of a command does not count threat placed after it", () => {
    const [middle, after] = [table(2), table(8)];
    recordSchemePeaks([{ events: [placed(3), removed(1), placed(6)], states: [{ at: 1, state: middle }], after }]);
    expect(sideSchemeMeterMax(middle, ID, 2, 2)).toBe(3);
    expect(sideSchemeMeterMax(after, ID, 2, 8)).toBe(8);
  });

  test("a table drawn from another keeps its peaks", () => {
    const [from, to] = [table(1), table(1)];
    recordSchemePeaks([{ events: [placed(7), removed(6)], after: from }]);
    expect(sideSchemeMeterMax(carrySchemePeaks(from, to), ID, 2, 1)).toBe(7);
  });

  test("a log joined part way reads what the scheme holds then, and drains from there", () => {
    const [joined, later] = [table(8), table(5)];
    recordSchemePeaks([{ events: [], after: joined }]);
    recordSchemePeaks([{ events: [removed(3)], after: later }], joined);
    expect(sideSchemeMeterMax(later, ID, 4, 5)).toBe(8);
  });

  test("a side scheme that flips to another one starts over from the threat it keeps", () => {
    const flip: GameEvent = {
      type: "cardFlippedToOtherFace",
      instanceId: ID,
      from: "27102a" as CardId,
      to: "27102b" as CardId,
      typeChanged: false,
    };
    expect(maxAfter([placed(20), removed(20), flip, placed(15)], 5, 15)).toBe(15);
    expect(maxAfter([placed(20), removed(14), flip, placed(5)], 5, 11)).toBe(11);
  });

  test("with nothing recorded it is the printed or the current threat, whichever is more", () => {
    expect(sideSchemeMeterMax(table(), ID, 4, 2)).toBe(4);
    expect(sideSchemeMeterMax(table(), ID, 4, 6)).toBe(6);
  });

  test("the session store records it: a scheme that took more than its printed threat reads full, then drains", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await startCrowdedGame(store);
    const game = store.state.game!;
    // Breakin' & Takin': 2 printed, and its When Revealed places 1 more for each of the three players.
    const id = game.villainArea.find((candidate) => cardOf(game, candidate)?.name === "Breakin' & Takin'")!;
    expect(getInstance(game, id)!.threat).toBe(5);
    expect(sideSchemeMeterMax(game, id, 2, 2)).toBe(5);
  }, 120_000);

  test("a replay's bars read as they did in the game, stepped through or jumped to", async () => {
    const { config, commands } = JSON.parse(
      readFileSync(new URL("./fixtures/issue-678-replay.json", import.meta.url), "utf8"),
    ) as { config: SessionConfig; commands: { command: Command }[] };
    /** Every scheme's measure, with nothing printed or held to hide a missing one. */
    const measures = (store: SessionStore): Record<string, number> => {
      const game = store.state.game!;
      return Object.fromEntries(game.villainArea.map((id) => [id, sideSchemeMeterMax(game, id, 0, 0)]));
    };

    const storage = new MemoryGameStorage();
    const core = new EngineSessionCore({ storage });
    await core.start(config);
    const played = new SessionStore(new LocalEngineHost());
    await played.start(config);
    const inPlay = [measures(played)];
    for (const { command } of commands) {
      expect(core.dispatch(command).ok).toBe(true);
      await played.dispatch(command);
      inPlay.push(measures(played));
    }
    await core.flushed();
    // Some scheme has lost threat, or a bar that only reads what is there now would pass too.
    const end = played.state.game!;
    expect(end.villainArea.some((id) => sideSchemeMeterMax(end, id, 0, 0) > (getInstance(end, id)?.threat ?? 0))).toBe(
      true,
    );

    const host = new ReplayHost(
      new LocalReplayBackend(new ReplayCore({ appVersion: "1.0.0", contentVersion: "pool-a" }, storage)),
    );
    await host.open({ kind: "stored", gameId: (await storage.list())[0]!.id });
    const replayed = new SessionStore(host);
    await replayed.resume("replay");
    await host.seek(0);
    expect(measures(replayed)).toEqual(inPlay[0]);
    for (let n = 1; n <= commands.length; n++) {
      await host.step();
      expect(measures(replayed), `stepped to ${n}`).toEqual(inPlay[n]);
    }
    for (const n of [12, 3, commands.length]) {
      await host.seek(n);
      expect(measures(replayed), `jumped to ${n}`).toEqual(inPlay[n]);
    }
  }, 120_000);
});
