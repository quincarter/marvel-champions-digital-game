/**
 * The main-thread side of the pool worker (issue #1091). A screen reads an answer by asking for it with the state it is
 * showing: `read(slot, op, make, contextOf)` returns what it knows, and says how much to trust it.
 *
 * Each slot keeps three things apart. The DESIRED request is the newest question asked (its key names the pool, the op
 * and every argument). The ANSWER is the last result accepted, with the key and the context it was worked out for. The
 * IN-FLIGHT request is the one on its way, tagged with the generation of the desire that sent it. Every change of desire
 * is a new generation and cancels what was in flight, so an answer that arrives late (A, then B, then A again: B's reply)
 * can never replace what the screen now wants; an answer for exactly the desire is `fresh`.
 *
 * What a screen may show while the answer is not fresh is its choice, by context: `contextOf` names what an answer is
 * ABOUT (a hero, a search, a villain). An answer for another context is never returned (previous matches and previous
 * recommendations are invalidated, not retained); one for the same context is returned, `fresh: false`, for the screen to
 * keep (a list re-sorting) or to replace with "checking" (a verdict).
 *
 * Each request is made against an immutable snapshot of the pool, deps and blobs it was asked with, and the local
 * fallback (no worker, a crash, a message that cannot be sent) computes against that same snapshot, so an answer is
 * always an answer to the question that was asked, whenever and wherever it is worked out. Every request settles: an
 * answer, or `failed` (the slot says so until its question changes), never silence. A question that reads the Spanish
 * tables, which only the worker had loaded, is answered here once this thread has them (or cannot get them).
 */
import type { PoolCancel } from "./pool-channel.js";
import { PoolHost, type PoolSource } from "./pool-host.js";
import { tablesNeededBy } from "./pool-tables.js";
import { loadSpanishSearch } from "./spanish-search.js";
import type { BlobName, BlobRef, PoolAnswer, PoolArgs, PoolOpName, PoolSpec } from "./pool-protocol.js";

/** The part of `DeckSearchClient` the pool client uses, so a test can stand in for it. */
export interface PoolTransport {
  /** True while a worker (not the fallback) is alive. */
  readonly usesWorker: boolean;
  /** Starts the worker if there is one; false where there is none. */
  buildsDocuments(): boolean;
  setPoolSpec(spec: PoolSpec): void;
  setBlob(name: BlobName, value: unknown): number;
  askPool<K extends PoolOpName>(
    op: K,
    args: PoolArgs<K>,
    local: () => PoolAnswer<K>,
    done: (answer: PoolAnswer<K>) => void,
    fail: (error: unknown) => void,
  ): PoolCancel;
}

/** What a screen tells the client about the pool it builds against. */
export interface PoolContext {
  /** The packs the worker builds its pool from (the key says whether they changed). */
  spec(): PoolSpec;
  /** The same pool as cards, for the fallback. */
  source(): PoolSource;
}

/** Puts a value in the worker under `name` and gives back what a request refers to it by; null for no value. */
export type BlobFn = (name: BlobName, value: unknown) => BlobRef;

export interface Read<T> {
  /** The answer for this slot's context: fresh, or the last one for the same context; null when there is none to show. */
  readonly value: T | null;
  /** The answer is for exactly the arguments asked (and the pool as it is now). */
  readonly fresh: boolean;
  /** The question could not be answered, by the worker or here; it stays failed until the question changes. */
  readonly failed: boolean;
}

interface Slot {
  desired: string | null;
  gen: number;
  answer: { readonly key: string; readonly context: string; readonly value: unknown } | null;
  inflight: { readonly key: string; readonly gen: number; cancel: PoolCancel } | null;
  failedKey: string | null;
}

/** What a request was made against, kept so the fallback answers the same question. */
interface Snapshot {
  readonly source: PoolSource;
  readonly blobs: ReadonlyMap<BlobName, { readonly id: number; readonly value: unknown }>;
}

export class PoolClient {
  readonly #transport: PoolTransport;
  readonly #context: PoolContext;
  readonly #onChange: () => void;
  readonly #slots = new Map<string, Slot>();
  #destroyed = false;

  constructor(transport: PoolTransport, context: PoolContext, onChange: () => void) {
    this.#transport = transport;
    this.#context = context;
    this.#onChange = onChange;
  }

  /** Starts the worker now, so the first list is asked of a worker that is already loading the pool. A screen that asks once does not. */
  start(): void {
    this.#transport.buildsDocuments();
  }

  /**
   * True while a worker answers (so an answer may arrive after `read`); false where the fallback answers at once
   * (but for a filter that has to load the Spanish tables first).
   */
  get async(): boolean {
    return this.#transport.usesWorker;
  }

  /** The pool revision a question made now is of: what an answer kept across a pack change must not outlive. */
  revision(): string {
    return this.#context.spec().key;
  }

  #collect(): { readonly blob: BlobFn; readonly used: Map<BlobName, { id: number; value: unknown }> } {
    const used = new Map<BlobName, { id: number; value: unknown }>();
    const blob: BlobFn = (name, value) => {
      if (value === null || value === undefined) return null;
      const id = this.#transport.setBlob(name, value);
      used.set(name, { id, value });
      return id;
    };
    return { blob, used };
  }

  /** Sends one request made against a snapshot of the pool and blobs as they are now. */
  #send<K extends PoolOpName>(
    op: K,
    args: PoolArgs<K>,
    spec: PoolSpec,
    used: ReadonlyMap<BlobName, { readonly id: number; readonly value: unknown }>,
    done: (answer: PoolAnswer<K>) => void,
    fail: (error: unknown) => void,
  ): PoolCancel {
    const live = this.#context.source();
    const snapshot: Snapshot = {
      source: { cards: constant(live.cards()), deps: constant(live.deps()), offer: constant(spec.offer) },
      blobs: used,
    };
    this.#transport.setPoolSpec(spec);
    let cancelled = false;
    const wanted = (): boolean => !this.#destroyed && !cancelled;
    const cancel = this.#transport.askPool(
      op,
      args,
      () => {
        if (tablesNeededBy(args)) throw NEEDS_TABLES;
        return localAnswer(snapshot, op, args);
      },
      (answer) => {
        if (wanted()) done(answer);
      },
      (error) => {
        if (!wanted()) return;
        const lang = error === NEEDS_TABLES ? tablesNeededBy(args) : null;
        if (!lang) return fail(error);
        void loadSpanishSearch(lang).then(() => {
          if (!wanted()) return;
          let answer: PoolAnswer<K>;
          try {
            answer = localAnswer(snapshot, op, args);
          } catch (inner) {
            return fail(inner);
          }
          done(answer);
        });
      },
    );
    return () => {
      cancelled = true;
      cancel();
    };
  }

  /**
   * One question, answered to `done`; `fail` if it cannot be answered. With no worker it is answered here, before this
   * returns, unless its filter has to load the Spanish tables first.
   */
  ask<K extends PoolOpName>(
    op: K,
    make: (blob: BlobFn) => PoolArgs<K>,
    done: (answer: PoolAnswer<K>) => void,
    fail: (error: unknown) => void = () => undefined,
  ): PoolCancel {
    if (this.#destroyed) return () => undefined;
    const { blob, used } = this.#collect();
    return this.#send(op, make(blob), this.#context.spec(), used, done, fail);
  }

  /**
   * The answer to `op` in `slot` for what `make` describes, asking for it if it is neither held nor on its way. `contextOf`
   * names what an answer is about; an answer for another context is not returned.
   */
  read<K extends PoolOpName>(
    slot: string,
    op: K,
    make: (blob: BlobFn) => PoolArgs<K>,
    contextOf?: (args: PoolArgs<K>) => string,
  ): Read<PoolAnswer<K>> {
    if (this.#destroyed) return { value: null, fresh: false, failed: false };
    let held = this.#slots.get(slot);
    if (!held) this.#slots.set(slot, (held = { desired: null, gen: 0, answer: null, inflight: null, failedKey: null }));
    const state = held;
    const { blob, used } = this.#collect();
    const args = make(blob);
    const spec = this.#context.spec();
    // The pool the question is of is part of it: a pack loaded or a run changed is a new question, and a new context.
    const key = `${spec.key}|${op}:${JSON.stringify(args)}`;
    const context = `${spec.key}|${contextOf?.(args) ?? ""}`;
    if (state.desired !== key) {
      // A new desire is a new generation: whatever was on its way is for a question no longer asked, even if the screen
      // is now back to one it already has the answer to (A, B, A).
      state.desired = key;
      state.gen += 1;
      state.inflight?.cancel();
      state.inflight = null;
      state.failedKey = null;
    }
    if (state.answer?.key !== key && state.inflight === null && state.failedKey !== key) {
      const gen = state.gen;
      const pending = { key, gen, cancel: (() => undefined) as PoolCancel };
      state.inflight = pending;
      let sync = true;
      const current = (): boolean => state.gen === gen && state.desired === key && state.inflight === pending;
      const cancel = this.#send(
        op,
        args,
        spec,
        used,
        (answer) => {
          if (!current()) return;
          state.answer = { key, context, value: answer };
          state.inflight = null;
          if (!sync) this.#onChange();
        },
        () => {
          if (!current()) return;
          state.failedKey = key;
          state.inflight = null;
          if (!sync) this.#onChange();
        },
      );
      pending.cancel = cancel;
      sync = false;
    }
    const answer = state.answer;
    return {
      value: answer && answer.context === context ? (answer.value as PoolAnswer<K>) : null,
      fresh: answer?.key === key,
      failed: state.failedKey === key,
    };
  }

  /** Stops asking for `slot`: what is in flight is cancelled, and nothing it was for is delivered. */
  cancel(slot: string): void {
    const state = this.#slots.get(slot);
    if (!state) return;
    state.gen += 1;
    state.desired = null;
    state.inflight?.cancel();
    state.inflight = null;
  }

  /** The screen is going away: nothing more is asked or delivered. */
  destroy(): void {
    this.#destroyed = true;
    for (const state of this.#slots.values()) state.inflight?.cancel();
  }
}

/** The local computation cannot answer yet: the tables its filter reads are not on this thread. */
const NEEDS_TABLES = new Error("pool: the language tables are not loaded");

/** The value itself: the pool and deps are never mutated, so holding them is the snapshot. */
const constant = <T>(value: T): (() => T) => {
  return () => value;
};

/** The fallback: the question answered by a host holding the pool, deps and blobs the request was made with. */
function localAnswer<K extends PoolOpName>(snapshot: Snapshot, op: K, args: PoolArgs<K>): PoolAnswer<K> {
  const host = new PoolHost(snapshot.source);
  for (const [name, { id, value }] of snapshot.blobs) host.setBlob(name, value, id);
  return host.run(op, args);
}

const RANKINGS = new WeakMap<ReadonlyMap<string, number>, readonly (readonly [string, number])[]>();

/** A search ranking as the blob the worker keeps: the same array for the same map, so it is sent once. */
export function rankingBlob(
  ranking: ReadonlyMap<string, number> | null,
): readonly (readonly [string, number])[] | null {
  if (!ranking) return null;
  let entries = RANKINGS.get(ranking);
  if (!entries) RANKINGS.set(ranking, (entries = [...ranking]));
  return entries;
}
