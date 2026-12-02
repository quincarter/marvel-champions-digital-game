import { afterEach, describe, expect, test, vi } from "vitest";
import type { Deck } from "@mc/content";
import { POOL_CARDS, POOL_DEPS, POOL_VERSION } from "../content/pool.js";
import { setLoadedPacks } from "../packs/pack-registry.js";
import type { PackRuntime } from "../packs/pack-runtime.js";
import { preconDecks, verdictOf } from "./deck-list-model.js";
import type { PoolCancel } from "./pool-channel.js";
import type { PoolTransport } from "./pool-client.js";
import type { PoolAnswer, PoolArgs, PoolOpName } from "./pool-protocol.js";
import { SeatableStatuses } from "./seatable-statuses.js";

interface Sent {
  readonly args: { decks: readonly Deck[] };
  readonly done: (answer: never) => void;
  readonly fail: (error: unknown) => void;
  cancelled: boolean;
}

class ManualTransport implements PoolTransport {
  usesWorker = true;
  readonly sent: Sent[] = [];
  destroyed = false;
  buildsDocuments = () => true;
  setPoolSpec(): void {}
  setBlob = () => 1;
  destroy(): void {
    this.destroyed = true;
  }
  askPool<K extends PoolOpName>(
    _op: K,
    args: PoolArgs<K>,
    _local: () => PoolAnswer<K>,
    done: (answer: PoolAnswer<K>) => void,
    fail: (error: unknown) => void,
  ): PoolCancel {
    const entry: Sent = { args: args as never, done: done as never, fail, cancelled: false };
    this.sent.push(entry);
    return () => {
      entry.cancelled = true;
    };
  }
}

const stubPack = {
  id: "stub",
  version: "1",
  name: "stub",
  requires: [],
  cards: [],
  abilities: {},
  decks: [],
} as unknown as PackRuntime;

let made = 0;
/** A saved deck no earlier test has judged (statuses are remembered per deck object). */
const savedDeck = (): Deck => {
  made += 1;
  const precon = preconDecks(POOL_VERSION)[0]!;
  return { ...precon, id: `saved-${made}`, source: { kind: "userBuilt", createdAt: "2026-01-01" } } as Deck;
};
const verdictsFor = (decks: readonly Deck[]) =>
  decks.map((deck) => verdictOf(deck, POOL_CARDS, POOL_VERSION, POOL_DEPS));
const optionOf = (options: readonly { deck: Deck; checking?: boolean }[], id: string) =>
  options.find((option) => (option.deck.id as string) === id);

describe("the setup screens' seat options are judged in the pool worker", () => {
  afterEach(() => setLoadedPacks([]));

  test("an unjudged deck is Checking until the worker answers, then the screen redraws once with its verdict", () => {
    const transport = new ManualTransport();
    const changed = vi.fn();
    const statuses = new SeatableStatuses(() => true, changed, transport);
    const deck = savedDeck();
    const first = statuses.optionsOf([deck]);
    expect(optionOf(first, deck.id as string)?.checking).toBe(true);
    const asked = transport.sent.find((sent) => sent.args.decks.includes(deck))!;
    asked.done(verdictsFor(asked.args.decks) as never);
    expect(changed).toHaveBeenCalledTimes(1);
    expect(optionOf(statuses.optionsOf([deck]), deck.id as string)?.checking).toBeFalsy();
  });

  test("a rejected verdict request is judged here and redraws once, with no other redraw, and is not asked again", () => {
    const transport = new ManualTransport();
    const changed = vi.fn();
    const statuses = new SeatableStatuses(() => true, changed, transport);
    const deck = savedDeck();
    expect(optionOf(statuses.optionsOf([deck]), deck.id as string)?.checking).toBe(true);
    const asked = transport.sent.find((sent) => sent.args.decks.includes(deck))!;
    asked.fail(new Error("worker crashed"));
    expect(changed).toHaveBeenCalledTimes(1);
    expect(optionOf(statuses.optionsOf([deck]), deck.id as string)?.checking).toBeFalsy();
    expect(transport.sent.filter((sent) => sent.args.decks.includes(deck))).toHaveLength(1);
  });

  test("a deck whose check throws is not seatable and says so, and the other decks are still judged", () => {
    const transport = new ManualTransport();
    const changed = vi.fn();
    const statuses = new SeatableStatuses(() => true, changed, transport);
    const good = savedDeck();
    let broken = false;
    const bad = savedDeck();
    const contents = bad.cards;
    Object.defineProperty(bad, "cards", {
      get: () => {
        if (broken) throw new Error("corrupt deck");
        return contents;
      },
    });
    statuses.optionsOf([bad, good]);
    const asked = transport.sent.find((sent) => sent.args.decks.includes(bad))!;
    broken = true;
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    asked.fail(new Error("the batch check threw"));
    errors.mockRestore();
    broken = false;
    expect(changed).toHaveBeenCalledTimes(1);
    const after = statuses.optionsOf([bad, good]);
    expect(optionOf(after, bad.id as string)).toMatchObject({ seatable: false, legal: false });
    expect(optionOf(after, bad.id as string)?.checking).toBeFalsy();
    expect(optionOf(after, good.id as string)?.checking).toBeFalsy();
    expect(optionOf(after, good.id as string)).toMatchObject({ seatable: true });
  });

  test("a seated deck whose check throws is not seatable, and the screen's options still build with the other seat", () => {
    const transport = new ManualTransport();
    const statuses = new SeatableStatuses(() => true, vi.fn(), transport);
    const good = savedDeck();
    const bad = savedDeck();
    const contents = bad.cards;
    let broken = true;
    Object.defineProperty(bad, "cards", {
      get: () => {
        if (broken) throw new Error("corrupt deck");
        return contents;
      },
    });
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const options = statuses.optionsOf([bad, good], new Set([bad.id as string, good.id as string]));
    errors.mockRestore();
    broken = false;
    expect(optionOf(options, bad.id as string)).toMatchObject({ seatable: false, legal: false });
    expect(optionOf(options, bad.id as string)?.checking).toBeFalsy();
    expect(optionOf(options, good.id as string)).toMatchObject({ seatable: true });
    expect(optionOf(options, good.id as string)?.checking).toBeFalsy();
  });

  test("a rejected request for a pool that changed is asked again, and that answer redraws", () => {
    const transport = new ManualTransport();
    const changed = vi.fn();
    const statuses = new SeatableStatuses(() => true, changed, transport);
    const deck = savedDeck();
    statuses.optionsOf([deck]);
    const first = transport.sent.find((sent) => sent.args.decks.includes(deck))!;
    setLoadedPacks([stubPack]);
    first.fail(new Error("worker crashed"));
    expect(changed).not.toHaveBeenCalled();
    const again = transport.sent.filter((sent) => sent.args.decks.includes(deck))[1]!;
    again.done(verdictsFor(again.args.decks) as never);
    expect(changed).toHaveBeenCalledTimes(1);
  });

  test("a seated deck is judged at once, never shown as Checking", () => {
    const transport = new ManualTransport();
    const statuses = new SeatableStatuses(() => true, vi.fn(), transport);
    const deck = savedDeck();
    const options = statuses.optionsOf([deck], new Set([deck.id as string]));
    expect(optionOf(options, deck.id as string)?.checking).toBeFalsy();
    expect(transport.sent.some((sent) => sent.args.decks.includes(deck))).toBe(false);
  });

  test("redraws do not ask about a deck that is already being judged", () => {
    const transport = new ManualTransport();
    const statuses = new SeatableStatuses(() => true, vi.fn(), transport);
    const deck = savedDeck();
    statuses.optionsOf([deck]);
    statuses.optionsOf([deck]);
    statuses.optionsOf([deck]);
    expect(transport.sent.filter((sent) => sent.args.decks.includes(deck))).toHaveLength(1);
  });

  test("a verdict for a pool that changed while it was out is dropped, and the next read asks again", () => {
    const transport = new ManualTransport();
    const changed = vi.fn();
    const statuses = new SeatableStatuses(() => true, changed, transport);
    const deck = savedDeck();
    statuses.optionsOf([deck]);
    const asked = transport.sent.find((sent) => sent.args.decks.includes(deck))!;
    setLoadedPacks([stubPack]);
    asked.done(verdictsFor(asked.args.decks) as never);
    expect(changed).not.toHaveBeenCalled();
    statuses.optionsOf([deck]);
    expect(transport.sent.filter((sent) => sent.args.decks.includes(deck))).toHaveLength(2);
  });

  test("a redraw for a new pool asks at once while the old answer is out, and that answer redraws the screen", () => {
    const transport = new ManualTransport();
    const changed = vi.fn();
    const statuses = new SeatableStatuses(() => true, changed, transport);
    const deck = savedDeck();
    const forDeck = () => transport.sent.filter((sent) => sent.args.decks.includes(deck));
    statuses.optionsOf([deck]);
    const forA = forDeck()[0]!;
    setLoadedPacks([stubPack]);
    statuses.optionsOf([deck]);
    expect(forDeck()).toHaveLength(2);
    const forB = forDeck()[1]!;
    forA.done(verdictsFor(forA.args.decks) as never);
    expect(changed).not.toHaveBeenCalled();
    expect(forDeck()).toHaveLength(2);
    forB.done(verdictsFor(forB.args.decks) as never);
    expect(changed).toHaveBeenCalledTimes(1);
    expect(optionOf(statuses.optionsOf([deck]), deck.id as string)?.checking).toBeFalsy();
  });

  test("an outdated answer with no redraw since asks again of the new pool, whose answer redraws the screen", () => {
    const transport = new ManualTransport();
    const changed = vi.fn();
    const statuses = new SeatableStatuses(() => true, changed, transport);
    const deck = savedDeck();
    const forDeck = () => transport.sent.filter((sent) => sent.args.decks.includes(deck));
    statuses.optionsOf([deck]);
    const forA = forDeck()[0]!;
    setLoadedPacks([stubPack]);
    forA.done(verdictsFor(forA.args.decks) as never);
    expect(forDeck()).toHaveLength(2);
    const again = forDeck()[1]!;
    again.done(verdictsFor(again.args.decks) as never);
    expect(changed).toHaveBeenCalledTimes(1);
    expect(optionOf(statuses.optionsOf([deck]), deck.id as string)?.checking).toBeFalsy();
  });

  test("after the screen is left nothing is redrawn, and destroy cancels what is out", () => {
    const transport = new ManualTransport();
    const changed = vi.fn();
    let alive = true;
    const statuses = new SeatableStatuses(() => alive, changed, transport);
    const deck = savedDeck();
    statuses.optionsOf([deck]);
    const asked = transport.sent.find((sent) => sent.args.decks.includes(deck))!;
    alive = false;
    statuses.destroy();
    expect(asked.cancelled).toBe(true);
    expect(transport.destroyed).toBe(true);
    asked.done(verdictsFor(asked.args.decks) as never);
    expect(changed).not.toHaveBeenCalled();
  });
});
