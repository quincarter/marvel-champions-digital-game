/**
 * What a table scenery (#1682) has shown and what is now to move, for whatever it draws one of per key (a Stone's
 * socket, a hero's flower). Only one move played on a table already on screen animates: an undo, a reload, a room
 * guest's catch-up and a replay all show where things stand, and so does everything under reduced motion. Pure.
 */
import { oneCommandOn } from "./step.js";

export interface Moving<Change> {
  readonly change: Change;
  /** Null until the table is in sight. */
  startedAt: number | null;
}

export class Arrivals<Key, Value, Change> {
  readonly #change: (before: Value | undefined, now: Value) => Change | null;
  readonly #replay: boolean;
  readonly #moving = new Map<Key, Moving<Change>>();
  /** As last drawn; null where the next draw takes the table as it stands. */
  #shown: ReadonlyMap<Key, Value> | null = null;
  #version = -1;

  constructor(change: (before: Value | undefined, now: Value) => Change | null, replay: boolean) {
    this.#change = change;
    this.#replay = replay;
  }

  /** Each new state; `first` is true when the Board had none before it. */
  observe(update: { readonly version: number; readonly resumedHistory: readonly unknown[] }, first: boolean): void {
    const forward = !this.#replay && !first && oneCommandOn(this.#version, update);
    this.#version = update.version;
    if (forward) return;
    this.#shown = null;
    this.#moving.clear();
  }

  /**
   * Each draw, with what it shows. `liveVersion` is the store's: a draw ahead of `observe` for it decides nothing.
   * `still` is the reduced motion setting.
   */
  drawn(items: ReadonlyMap<Key, Value>, liveVersion: number, still: boolean): void {
    if (still) this.#moving.clear();
    if (liveVersion !== this.#version) return;
    if (this.#shown && !still)
      for (const [key, value] of items) {
        const change = this.#change(this.#shown.get(key), value);
        if (change !== null) this.#moving.set(key, { change, startedAt: null });
      }
    this.keep((key) => items.has(key));
    this.#shown = items;
  }

  /** Starts whatever waits, once the table is in sight; true when something did, and a redraw is due. */
  start(now: number, covered: () => boolean): boolean {
    if (this.#moving.size === 0) return false;
    const waiting = [...this.#moving.values()].filter((move) => move.startedAt === null);
    if (waiting.length === 0 || covered()) return false;
    for (const move of waiting) move.startedAt = now;
    return true;
  }

  get(key: Key): Moving<Change> | null {
    return this.#moving.get(key) ?? null;
  }

  get keys(): Key[] {
    return [...this.#moving.keys()];
  }

  done(key: Key): void {
    this.#moving.delete(key);
  }

  /** Forgets every move `wanted` refuses: what left the table, or is not drawn. */
  keep(wanted: (key: Key) => boolean): void {
    for (const key of this.#moving.keys()) if (!wanted(key)) this.#moving.delete(key);
  }
}
