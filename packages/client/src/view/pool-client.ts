/**
 * The main-thread side of the pool worker (issue #1091). A screen reads an answer by asking for it with the state it is
 * showing: `read(slot, op, args)` returns the newest answer it has, and the answer for exactly these arguments if it has
 * that one (`fresh`). A question the worker has not answered is sent once; while it is out the screen keeps drawing the
 * last answer (a list never goes blank or flickers), and the screen is told when the new one lands (`onChange`). Only
 * the newest question of a slot is wanted: an older answer that arrives late is dropped.
 *
 * Where there is no worker (Vitest, a browser that refuses one, a worker that fails) the same `PoolHost` answers here,
 * before `read` returns, so `fresh` is always true and nothing is ever stale.
 */
import { PoolHost, type PoolSource } from "./pool-host.js";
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
  ): void;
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
  /** The newest answer, or null before the first one. */
  readonly value: T | null;
  /** The answer is for exactly the arguments asked. */
  readonly fresh: boolean;
}

interface Slot {
  key: string | null;
  value: unknown;
  inflight: string | null;
}

export class PoolClient {
  readonly #transport: PoolTransport;
  readonly #context: PoolContext;
  readonly #onChange: () => void;
  readonly #slots = new Map<string, Slot>();
  #local: PoolHost | null = null;
  readonly #blobValues = new Map<BlobName, unknown>();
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

  /** True while a worker answers (so an answer may arrive after `read`); false where the fallback answers at once. */
  get async(): boolean {
    return this.#transport.usesWorker;
  }

  readonly #blob: BlobFn = (name, value) => {
    if (value === null || value === undefined) return null;
    this.#blobValues.set(name, value);
    this.#local?.setBlob(name, value);
    return this.#transport.setBlob(name, value);
  };

  #localHost(): PoolHost {
    if (!this.#local) {
      this.#local = new PoolHost(this.#context.source());
      for (const [name, value] of this.#blobValues) this.#local.setBlob(name, value);
    }
    return this.#local;
  }

  #send<K extends PoolOpName>(op: K, args: PoolArgs<K>, done: (answer: PoolAnswer<K>) => void): void {
    this.#transport.setPoolSpec(this.#context.spec());
    this.#transport.askPool(
      op,
      args,
      () => this.#localHost().run(op, args),
      (answer) => {
        if (!this.#destroyed) done(answer);
      },
    );
  }

  /** One question, answered to `done` (here, before this returns, if there is no worker). */
  ask<K extends PoolOpName>(op: K, make: (blob: BlobFn) => PoolArgs<K>, done: (answer: PoolAnswer<K>) => void): void {
    if (!this.#destroyed) this.#send(op, make(this.#blob), done);
  }

  /** The newest answer to `op` in `slot`, asking for the one `make` describes if it is not the one held or on its way. */
  read<K extends PoolOpName>(slot: string, op: K, make: (blob: BlobFn) => PoolArgs<K>): Read<PoolAnswer<K>> {
    if (this.#destroyed) return { value: null, fresh: false };
    let held = this.#slots.get(slot);
    if (!held) this.#slots.set(slot, (held = { key: null, value: null, inflight: null }));
    const state = held;
    // The arguments name their blobs by id, so a new ranking is a new key.
    const args = make(this.#blob);
    // The pool the question is of is part of it: a pack loaded or a run changed is a new question.
    const key = `${this.#context.spec().key}|${op}:${JSON.stringify(args)}`;
    if (state.key !== key && state.inflight !== key) {
      state.inflight = key;
      let sync = true;
      this.#send(op, args, (answer) => {
        // Only the newest question of a slot is wanted.
        if (state.inflight !== key) return;
        state.key = key;
        state.value = answer;
        state.inflight = null;
        if (!sync) this.#onChange();
      });
      sync = false;
    }
    return { value: state.value as PoolAnswer<K> | null, fresh: state.key === key };
  }

  /** The screen is going away: nothing more is asked or delivered. */
  destroy(): void {
    this.#destroyed = true;
  }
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
