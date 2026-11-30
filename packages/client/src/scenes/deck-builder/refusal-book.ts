/**
 * The rule settings' verdicts on each card (issue #531: signature cards, copy limits), asked of the pool worker. A draw
 * asks about every visible "+" and "-", one card at a time, so a miss is queued and every card missed in the same turn
 * goes out as one request. What a verdict is about is the pool revision, the hero, the deck and the rules: any of them
 * changing makes a new question. While a new deck's answer is out, the last deck's verdicts stand in (a "+" never flashes
 * off and on), but never across a pool revision (a pack installed, updated or removed makes every old verdict suspect: they
 * are dropped). A card whose verdict is already on its way is not asked for again however often the page is drawn. A card
 * nothing is known about is not refused here; the press that acts on a refusal checks it on the spot. With no worker the
 * verdict is worked out at once, as it was before the worker existed.
 */
import type { CardId } from "@mc/content";
import type { DeckBuildingRules } from "../../view/deck-builder-model.js";
import type { RefusalsAnswer, RefusalsArgs } from "../../view/pool-protocol.js";

export interface RefusalAsker {
  /** True while a worker answers (so an answer may come later); false where it comes back before `ask` returns. */
  readonly async: boolean;
  ask(args: RefusalsArgs, done: (answer: RefusalsAnswer) => void, fail: () => void): void;
}

type Verdict = readonly [string | null, string | null];
type Base = Omit<RefusalsArgs, "ids">;

export class RefusalBook {
  readonly #asker: () => RefusalAsker;
  readonly #onChange: () => void;
  /** What the held verdicts are about: the pool revision, hero, deck and rules. */
  #key = "";
  #revision = "";
  #known = new Map<string, Verdict>();
  /** The previous deck's verdicts (same pool revision): shown until this deck's own arrive. */
  #stale = new Map<string, Verdict>();
  #wanted = new Set<string>();
  /** Ids asked for under the current key whose answer has not come back. */
  #inflight = new Set<string>();
  #queued = false;
  #latest: Base | null = null;

  constructor(asker: () => RefusalAsker, onChange: () => void) {
    this.#asker = asker;
    this.#onChange = onChange;
  }

  /** Why the rules refuse `step` (1 adds, -1 removes) one `cardId` in `deck`, or null (also while it is not known yet). */
  lookup(base: Base, revision: string, cardId: CardId, step: 1 | -1): string | null {
    const key = JSON.stringify([revision, base.identityId, base.deck.cards, base.deck.aspects, base.rules]);
    if (key !== this.#key) {
      // A new pool revision drops every verdict; a new deck keeps the last one's to show meanwhile.
      this.#stale = revision === this.#revision ? new Map([...this.#stale, ...this.#known]) : new Map();
      this.#revision = revision;
      this.#known = new Map();
      this.#wanted.clear();
      this.#inflight.clear();
      this.#key = key;
    }
    const id = cardId as string;
    const at = step === 1 ? 0 : 1;
    const hit = this.#known.get(id);
    if (hit) return hit[at];
    const asker = this.#asker();
    if (!asker.async) {
      this.#ask(asker, key, base, [id]);
      return this.#known.get(id)?.[at] ?? null;
    }
    if (!this.#inflight.has(id)) {
      this.#wanted.add(id);
      this.#latest = base;
      if (!this.#queued) {
        this.#queued = true;
        queueMicrotask(() => this.#flush());
      }
    }
    return this.#stale.get(id)?.[at] ?? null;
  }

  /** Asks for whatever is wanted of the deck that is current now (it may be another deck than the one that queued this). */
  #flush(): void {
    this.#queued = false;
    const base = this.#latest;
    if (!base || this.#wanted.size === 0) return;
    const ids = [...this.#wanted];
    this.#wanted.clear();
    this.#ask(this.#asker(), this.#key, base, ids);
  }

  #ask(asker: RefusalAsker, key: string, base: Base, ids: readonly string[]): void {
    for (const id of ids) this.#inflight.add(id);
    asker.ask(
      { ...base, ids },
      (answer) => {
        // An answer for another deck, rules or pool revision is dropped; the question for the current one was asked already.
        if (key !== this.#key) return;
        for (const id of ids) this.#inflight.delete(id);
        for (const [id, verdict] of Object.entries(answer)) this.#known.set(id, verdict);
        if (asker.async) this.#onChange();
      },
      () => {
        // It could not be answered: not asked again until the deck, the rules or the pool change (the press checks itself).
        if (key !== this.#key) return;
      },
    );
  }
}

/** The rules as the request carries them. */
export const rulesArgOf = (rules: DeckBuildingRules): DeckBuildingRules => ({
  signature: rules.signature,
  copyLimits: rules.copyLimits,
});
