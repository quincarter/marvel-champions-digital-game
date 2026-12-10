/**
 * The host's legacy line seed (docs/online-campaigns.md 6.2), decided apart from the room and storage so it is tested with
 * fakes. A bound run with no portable `line` is stamped by this device's local `revision`, which means nothing next to
 * copies stamped on another device the run moved from. When a stamp the room knows (a guest's `campaign-have`, the room's
 * kept copy) is ahead of it, the host writes the line first, seeded from that stamp (`legacyLineSeed`), so the table sits
 * above every copy the room knows. The seed is marked (`line.seeded`) until a real write follows, and while it is only a
 * seed a guest that joins later with a still higher stamp seeds it again upward.
 *
 * It looks at storage only when its inputs changed: a room state arrives many times a second, and the room nearly always
 * holds a copy, so the early outs are what keep the whole-session cost at nothing. Nothing here touches the DOM.
 */
import { legacyLineSeed, type CampaignStamp } from "../campaign/campaign-stamp.js";
import type { CampaignRecord, PutOutcome } from "../engine/campaign-storage.js";

/** What the seed decision reads of the room. */
export interface LegacySeedInput {
  readonly host: boolean;
  /** The run the room is bound to, or null. */
  readonly runId: string | null;
  /** Every guest stamp the room knows for the run. */
  readonly known: readonly CampaignStamp[];
  /** The revision of the room's kept copy of this run, when it has one. */
  readonly copyRev: number | undefined;
}

export interface LegacySeedDeps {
  readonly load: (runId: string) => Promise<CampaignRecord | null>;
  readonly putIfUnchanged: (base: CampaignRecord, next: CampaignRecord) => Promise<PutOutcome>;
  /** A record this device already holds in memory (the one it last published), to skip a load; optional. */
  readonly peek?: (runId: string) => CampaignRecord | null;
}

/**
 * What `observe` came to:
 *  - `skipped`: not the host, no bound run, nothing known, a write already under way, or the same inputs as the last look;
 *  - `settled`: looked, nothing to write (a run with a real line or an online mark, or no known stamp disagrees);
 *  - `seeded`: wrote the seeded line;
 *  - `conflict`: the run changed under the write, nothing was written, and the next room state looks again;
 *  - `failed`: the run is gone or unreadable, looked at again on the next change.
 */
export type LegacySeedOutcome = "skipped" | "settled" | "seeded" | "conflict" | "failed";

export interface LegacySeeder {
  observe(input: LegacySeedInput): Promise<LegacySeedOutcome>;
}

/** A line the seed never touches again: a real write, or an online mark. */
const lineIsReal = (record: Pick<CampaignRecord, "line" | "online"> | null): boolean =>
  record !== null && (record.online !== undefined || (record.line !== undefined && record.line.seeded !== true));

export function createLegacySeeder(deps: LegacySeedDeps): LegacySeeder {
  const inFlight = new Set<string>();
  /** Runs whose line is real (or marked): never looked at again. */
  const real = new Set<string>();
  /** The inputs each run was last looked at with and found nothing to write for. */
  const looked = new Map<string, string>();

  return {
    async observe(input) {
      const { runId } = input;
      if (!input.host || runId === null || inFlight.has(runId) || real.has(runId)) return "skipped";
      if (input.known.length === 0 && input.copyRev === undefined) return "skipped";
      const key = JSON.stringify([input.known, input.copyRev ?? null]);
      if (looked.get(runId) === key) return "skipped";
      if (lineIsReal(deps.peek?.(runId) ?? null)) {
        real.add(runId);
        return "skipped";
      }
      inFlight.add(runId);
      try {
        const record = await deps.load(runId);
        if (!record) return "failed";
        if (lineIsReal(record)) {
          real.add(runId);
          return "settled";
        }
        const source = { id: record.id as string, revision: record.revision ?? 0, writeId: record.writeId ?? "" };
        const seed = legacyLineSeed(
          { ...source, ...(record.line ? { line: record.line } : {}) },
          input.known,
          input.copyRev,
        );
        if (seed === null) {
          looked.set(runId, key);
          return "settled";
        }
        const written = await deps.putIfUnchanged(record, {
          ...record,
          line: { rev: seed, writeId: record.writeId ?? "legacy", seeded: true },
        });
        if (written.status === "conflict") return "conflict";
        // The write is observed like any other: it publishes the run (and says the host's new stamp) on its own. The seed
        // sits above these inputs, so there is nothing to look at again until they change.
        looked.set(runId, key);
        return "seeded";
      } catch {
        // The run is read-only or gone: the next change looks again.
        return "failed";
      } finally {
        inFlight.delete(runId);
      }
    },
  };
}
