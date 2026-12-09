import type { GameState } from "./state.js";

/**
 * Per-state memos for the hot selectors (#1365): which cards are in play, which abilities are live on a card, which
 * rules are in force, what modifies a stat. A `GameState` is immutable plain data, so a selector that reads nothing
 * but the state, the registry (`EngineDeps`) and its own arguments gives the same answer for the same state object,
 * and `legalActions` asks the same questions of one state thousands of times while it probes each basic attack and
 * thwart. The memo is keyed by the state object (a `WeakMap`, so it goes when the state does), then by a scope object
 * (the registry), then by a key the selector builds from its other arguments.
 *
 * **Re-entrancy guards pause every memo.** Some reads cut a loop by answering differently while another read is in
 * progress: `keywords.ts`'s scan flags (a granted keyword is read as printed while grants are being worked out),
 * `hitPointFloor`'s `readingFloorOf`, `rankedFirst`'s `rankingWithout`, `highestStatAmong`'s `highestStatReaders`,
 * and `gainedAbilities` while its answer for a state is being built (a card's abilities are its printed ones then). An
 * answer worked out under such a guard is not the answer for the state, and an answer for the state is not what the
 * guarded read expects, so while any guard is up (`holdStateMemos`) a memo neither reads nor stores (unless it is
 * `structural`): the selector runs as it would with no memo at all. A new module-level guard of that kind must call
 * `holdStateMemos` and `releaseStateMemos` too.
 *
 * A memoized value is shared by every caller that asks: callers must not mutate it. The selectors return readonly
 * types, and the arrays they build are frozen (a card's printed ability list is passed through as it is). Keys join
 * instance ids with `|`, which no instance id contains. Each memo also keeps the last state it read, for the next
 * read of the same state: one state per memo stays reachable until another is read.
 */

let guards = 0;
/** Off only for the tests and benchmarks that compare against the engine with no memo at all (`setStateMemosEnabled`). */
let enabled = true;

/**
 * Turn every state memo, structural ones too, off or back on. For tests and benchmarks only: a whole game played with
 * them off is the engine as it was before them, to compare a game played with them on against.
 */
export function setStateMemosEnabled(on: boolean): void {
  enabled = on;
}

/**
 * Pause every state memo for a re-entrancy guard's whole extent (see above): call it where the guard goes up, and
 * `releaseStateMemos` in the same `finally` that takes the guard down.
 */
export function holdStateMemos(): void {
  guards++;
}

/** The other half of `holdStateMemos`. */
export function releaseStateMemos(): void {
  guards--;
}

/** Whether a re-entrancy guard is up, so no memo is read or filled. */
export const stateMemosPaused = (): boolean => guards > 0;

/** One selector's memo: `read` answers from the memo, or runs `compute` and keeps its answer. */
export interface StateMemo<K, V> {
  read(state: GameState, scope: object, key: K, compute: () => V): V;
}

export interface StateMemoOptions {
  /**
   * The selector reads only the state's own data (zones, instances, faces), never a rule, a keyword or a stat, so no
   * re-entrancy guard can change its answer, and its memo stays on while one is up.
   */
  readonly structural?: boolean;
}

export function stateMemo<K, V>(options: StateMemoOptions = {}): StateMemo<K, V> {
  const byState = new WeakMap<GameState, Map<object, Map<K, V>>>();
  const pausable = options.structural !== true;
  // The last state and scope asked about: one flow asks many questions of one state in a row.
  let lastState: GameState | null = null;
  let lastScope: object | null = null;
  let lastByKey: Map<K, V> | null = null;
  return {
    read(state, scope, key, compute) {
      if (!enabled || (pausable && guards > 0)) return compute();
      let byKey: Map<K, V> | undefined;
      if (state === lastState && scope === lastScope) byKey = lastByKey!;
      else {
        let byScope = byState.get(state);
        if (!byScope) {
          byScope = new Map();
          byState.set(state, byScope);
        }
        byKey = byScope.get(scope);
        if (!byKey) {
          byKey = new Map();
          byScope.set(scope, byKey);
        }
        lastState = state;
        lastScope = scope;
        lastByKey = byKey;
      }
      const cached = byKey.get(key);
      if (cached !== undefined || byKey.has(key)) return cached as V;
      const value = compute();
      byKey.set(key, value);
      return value;
    },
  };
}
