/**
 * The rule settings' verdicts on each card (issue #531: signature cards, copy limits), asked of the pool worker. A draw
 * asks about every visible "+" and "-", one card at a time, so a miss is queued and every card missed in the same turn
 * goes out as one request; the answer is kept for as long as the deck and the rules are the ones asked about, and the
 * screen is drawn again when it lands. While a new deck's answer is out, the last deck's verdicts stand in (a "+" never
 * flashes off and on), and a card nothing is known about is not refused. With no worker the verdict is worked out at
 * once, as it was before the worker existed.
 */
import type { CardId } from "@mc/content";
import type { DeckBuildingRules } from "../../view/deck-builder-model.js";
import type { RefusalsAnswer, RefusalsArgs } from "../../view/pool-protocol.js";

export interface RefusalAsker {
  /** True while a worker answers (so an answer may come later); false where it comes back before `ask` returns. */
  readonly async: boolean;
  ask(args: RefusalsArgs, done: (answer: RefusalsAnswer) => void): void;
}

type Verdict = readonly [string | null, string | null];

export class RefusalBook {
  readonly #asker: () => RefusalAsker;
  readonly #onChange: () => void;
  #key = "";
  #known = new Map<string, Verdict>();
  #stale = new Map<string, Verdict>();
  #wanted = new Set<string>();
  #queued = false;
  #latest: Omit<RefusalsArgs, "ids"> | null = null;

  constructor(asker: () => RefusalAsker, onChange: () => void) {
    this.#asker = asker;
    this.#onChange = onChange;
  }

  /** Why the rules refuse `step` (1 adds, -1 removes) one `cardId` in `deck`, or null (also while it is not known yet). */
  lookup(base: Omit<RefusalsArgs, "ids">, cardId: CardId, step: 1 | -1): string | null {
    const key = JSON.stringify([base.identityId, base.deck.cards, base.deck.aspects, base.rules]);
    if (key !== this.#key) {
      this.#stale = new Map([...this.#stale, ...this.#known]);
      this.#known = new Map();
      this.#wanted.clear();
      this.#key = key;
    }
    const id = cardId as string;
    const at = step === 1 ? 0 : 1;
    const hit = this.#known.get(id);
    if (hit) return hit[at];
    const asker = this.#asker();
    if (!asker.async) {
      asker.ask({ ...base, ids: [id] }, (answer) => this.#take(key, answer));
      return this.#known.get(id)?.[at] ?? null;
    }
    this.#wanted.add(id);
    this.#latest = base;
    if (!this.#queued) {
      this.#queued = true;
      queueMicrotask(() => this.#flush());
    }
    return this.#stale.get(id)?.[at] ?? null;
  }

  /** Asks for whatever is wanted of the deck that is current now (it may be another deck than the one that queued this). */
  #flush(): void {
    this.#queued = false;
    const base = this.#latest;
    const key = this.#key;
    if (!base || this.#wanted.size === 0) return;
    const ids = [...this.#wanted];
    this.#wanted.clear();
    this.#asker().ask({ ...base, ids }, (answer) => {
      if (this.#take(key, answer)) this.#onChange();
    });
  }

  #take(key: string, answer: RefusalsAnswer): boolean {
    // An answer for a deck that has changed since is dropped; the newer question is on its way.
    if (key !== this.#key) return false;
    for (const [id, verdict] of Object.entries(answer)) this.#known.set(id, verdict);
    return true;
  }
}

/** The rules as the request carries them. */
export const rulesArgOf = (rules: DeckBuildingRules): DeckBuildingRules => ({
  signature: rules.signature,
  copyLimits: rules.copyLimits,
});
