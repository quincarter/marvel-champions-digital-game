/**
 * What a table scenery (#1682) has shown and what is now to move, for whatever it draws one of per key (a Stone's
 * socket, a hero's flower). Only one move played on a table already on screen animates: an undo, a reload, a room
 * guest's catch-up and a replay all show where things stand, and so does everything under reduced motion. Pure.
 * A move still waiting when the player leaves the Board is dropped with it, on purpose: the mark still shows lit.
 */
import { oneCommandOn } from "./step.js";

export interface Moving<Change> {
  readonly change: Change;
  /** Null while it waits to be seen. */
  startedAt: number | null;
}

/** How long what it plays on must stand clear before a move starts: a bubble or a strip comes a beat after the table. */
export const CLEAR_MS = 400;

interface Waiting<Change> extends Moving<Change> {
  /** How long what it plays on has stood clear. */
  clearFor: number;
}

export class Arrivals<Key, Value, Change> {
  readonly #change: (before: Value | undefined, now: Value) => Change | null;
  readonly #replay: boolean;
  readonly #moving = new Map<Key, Waiting<Change>>();
  /** As last drawn; null where the next draw takes the table as it stands. */
  #shown: ReadonlyMap<Key, Value> | null = null;
  #version = -1;
  /** How long it has stood clear. */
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
        if (change !== null) this.#moving.set(key, { change, startedAt: null, clearFor: 0 });
      }
    this.keep((key) => items.has(key));
    this.#shown = items;
  }

  /**
   * Each frame. A move starts once what it plays on has been `clear` for `CLEAR_MS`, and is played over again from the
   * start when something comes to cover it before it is done. `drawn` says which keys the last draw showed: the others
   * wait. True when a redraw is due.
   */
  step(now: number, deltaMs: number, clear: () => boolean, drawn: (key: Key) => boolean = () => true): boolean {
    if (this.#moving.size === 0 || !clear()) {
      for (const move of this.#moving.values()) move.clearFor = 0;
      return this.#hold(() => true);
    }
    const held = this.#hold((key) => !drawn(key));
    let started = false;
    for (const [key, move] of this.#moving) {
      if (!drawn(key)) move.clearFor = 0;
      else if (move.startedAt === null && (move.clearFor += deltaMs) >= CLEAR_MS) {
        move.startedAt = now;
        started = true;
      }
    }
    return held || started;
  }

  #hold(wanted: (key: Key) => boolean): boolean {
    let held = false;
    for (const [key, move] of this.#moving)
      if (move.startedAt !== null && wanted(key)) {
        move.startedAt = null;
        held = true;
      }
    return held;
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

  /** Forgets every move of what `wanted` refuses: what left the table. A move merely not drawn waits. */
  keep(wanted: (key: Key) => boolean): void {
    for (const key of this.#moving.keys()) if (!wanted(key)) this.#moving.delete(key);
  }
}
