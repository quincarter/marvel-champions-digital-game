/**
 * The Epic organizer's planned hand-off, the wire half (#884, docs/host-migration.md 2.11, owner answer 3A). The pod
 * coordinator's saved record (`EpicLogRecord`: setup, log, epoch) lives only on the organizer's device, so a planned
 * hand-off carries it to the successor as `pod:log-handoff` parts through the room, which relays them to the offered seat
 * and keeps nothing. Plain data in, plain data out: no socket, no store, no timer.
 */
import { MAX_LOG_HANDOFF_CHARS, MAX_LOG_HANDOFF_PARTS } from "@mc/sync-worker/room-protocol";
import type { EpicLogRecord } from "./epic-coordinator.js";

/** One part as it goes on the wire (the message minus its envelope). */
export interface LogHandoffPart {
  readonly gen: number;
  /** Names the snapshot the part was cut from, so parts of two snapshots are never joined. */
  readonly snap: string;
  readonly part: number;
  readonly parts: number;
  readonly data: string;
}

/** A short digest of a snapshot's JSON (FNV-1a with its length): equal records share it, a changed one does not. */
export function snapshotId(json: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < json.length; i++) h = Math.imul(h ^ json.charCodeAt(i), 0x01000193) >>> 0;
  return `${h.toString(16)}-${json.length.toString(36)}`;
}

/** How many parts a record takes (what `host-handoff.parts` says, so the room can refuse an oversized one up front). */
export function logRecordParts(record: EpicLogRecord | null): number {
  return Math.max(1, Math.ceil(JSON.stringify(record).length / MAX_LOG_HANDOFF_CHARS));
}

/**
 * The record as parts, each at most `MAX_LOG_HANDOFF_CHARS` characters. `null` (the coordinator holds nothing yet) is a
 * record too: one part saying so, so the successor knows it was told. Null when the record is too large for
 * `MAX_LOG_HANDOFF_PARTS` (the hand-off is then not offered: the organizer keeps the role).
 */
export function splitLogRecord(record: EpicLogRecord | null, gen: number): LogHandoffPart[] | null {
  const json = JSON.stringify(record);
  const parts = Math.max(1, Math.ceil(json.length / MAX_LOG_HANDOFF_CHARS));
  if (parts > MAX_LOG_HANDOFF_PARTS) return null;
  const snap = snapshotId(json);
  return Array.from({ length: parts }, (_, part) => ({
    gen,
    snap,
    part,
    parts,
    data: json.slice(part * MAX_LOG_HANDOFF_CHARS, (part + 1) * MAX_LOG_HANDOFF_CHARS),
  }));
}

const isRecordShape = (v: unknown): v is EpicLogRecord => {
  if (typeof v !== "object" || v === null) return false;
  const r = v as Record<string, unknown>;
  const setup = r.setup as { groups?: unknown } | undefined;
  return (
    typeof r.roomId === "string" &&
    typeof r.savedAt === "number" &&
    Array.isArray(r.log) &&
    typeof setup === "object" &&
    setup !== null &&
    Array.isArray(setup.groups)
  );
};

/** What a completed hand-off held: the coordinator's record, or nothing (it had not started). */
export type LogHandoffResult = { readonly gen: number; readonly snap: string; readonly record: EpicLogRecord | null };

/**
 * Collects the parts of one hand-off. A part of a newer generation, or of another snapshot of the record (the organizer
 * reloaded and cut it again), starts over; one of an older generation, or one that contradicts the total already seen for
 * its snapshot, is dropped. Parts may arrive in any order and twice.
 */
export class LogHandoffReceiver {
  #gen = -1;
  #snap = "";
  #parts = 0;
  #data = new Map<number, string>();
  #done: LogHandoffResult | null = null;

  /** The result when this part completes the record (or it was already complete), `null` while parts are missing or the data is bad. */
  add(part: LogHandoffPart): LogHandoffResult | null {
    if (part.gen < this.#gen) return null;
    if (part.parts < 1 || part.parts > MAX_LOG_HANDOFF_PARTS || part.part < 0 || part.part >= part.parts) return null;
    if (typeof part.data !== "string" || part.data.length > MAX_LOG_HANDOFF_CHARS) return null;
    if (typeof part.snap !== "string" || part.snap.length === 0) return null;
    if (part.gen > this.#gen || part.snap !== this.#snap) {
      this.#gen = part.gen;
      this.#snap = part.snap;
      this.#parts = part.parts;
      this.#data = new Map();
      this.#done = null;
    } else if (part.parts !== this.#parts) return null;
    this.#data.set(part.part, part.data);
    if (this.#done) return this.#done;
    if (this.#data.size < this.#parts) return null;
    let text = "";
    for (let i = 0; i < this.#parts; i++) text += this.#data.get(i) ?? "";
    let value: unknown;
    try {
      value = JSON.parse(text);
    } catch {
      return null;
    }
    if (value !== null && !isRecordShape(value)) return null;
    this.#done = { gen: this.#gen, snap: this.#snap, record: value };
    return this.#done;
  }

  /** The snapshot the parts held now were cut from ("" before the first part). */
  get snap(): string {
    return this.#snap;
  }

  /** The generation whose record is complete, or null. */
  get completeGen(): number | null {
    return this.#done?.gen ?? null;
  }

  clear(): void {
    this.#gen = -1;
    this.#snap = "";
    this.#parts = 0;
    this.#data = new Map();
    this.#done = null;
  }
}
