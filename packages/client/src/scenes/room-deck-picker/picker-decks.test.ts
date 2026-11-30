import { afterEach, describe, expect, test, vi } from "vitest";
import type { Deck } from "@mc/content";
import { POOL_CARDS, POOL_DEPS, POOL_VERSION } from "../../content/pool.js";
import { setLoadedPacks } from "../../packs/pack-registry.js";
import type { PackRuntime } from "../../packs/pack-runtime.js";
import { deckStorage } from "../../session.js";
import { verdictOf, preconDecks } from "../../view/deck-list-model.js";
import type { PoolCancel } from "../../view/pool-channel.js";
import type { PoolTransport } from "../../view/pool-client.js";
import type { PoolAnswer, PoolArgs, PoolOpName } from "../../view/pool-protocol.js";
import { PickerDecks } from "./picker-decks.js";

interface Sent {
  readonly args: { decks: readonly Deck[] };
  readonly done: (answer: never) => void;
  cancelled: boolean;
}
class ManualTransport implements PoolTransport {
  usesWorker = true;
  readonly sent: Sent[] = [];
  buildsDocuments = () => true;
  setPoolSpec(): void {}
  setBlob = () => 1;
  destroy(): void {}
  askPool<K extends PoolOpName>(
    _op: K,
    args: PoolArgs<K>,
    _local: () => PoolAnswer<K>,
    done: (answer: PoolAnswer<K>) => void,
  ): PoolCancel {
    const entry: Sent = { args: args as never, done: done as never, cancelled: false };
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

async function openPicker() {
  const transport = new ManualTransport();
  const changed = vi.fn();
  const picker = new PickerDecks(() => true, changed, transport);
  const precon = preconDecks(POOL_VERSION)[0]!;
  await deckStorage().put({ ...precon, id: "saved-1", source: { kind: "userBuilt", createdAt: "2026-01-01" } } as Deck);
  await picker.reload();
  return { transport, changed, picker };
}
const verdictsFor = (decks: readonly Deck[]) =>
  decks.map((deck) => verdictOf(deck, POOL_CARDS, POOL_VERSION, POOL_DEPS));

describe("the room deck picker only publishes eligibility from a current verdict", () => {
  afterEach(() => setLoadedPacks([]));

  test("a verdict that arrives after the decks were read again is dropped, and the newer one is published", async () => {
    const { transport, changed, picker } = await openPicker();
    picker.askStatuses();
    expect(transport.sent).toHaveLength(1);
    await picker.reload();
    expect(transport.sent[0]!.cancelled).toBe(true);
    picker.askStatuses();
    expect(transport.sent).toHaveLength(2);
    // The old request answers late: nothing is published or primed from it.
    transport.sent[0]!.done(verdictsFor(transport.sent[0]!.args.decks) as never);
    expect(changed).not.toHaveBeenCalled();
    transport.sent[1]!.done(verdictsFor(transport.sent[1]!.args.decks) as never);
    expect(changed).toHaveBeenCalledTimes(1);
  });

  test("a verdict for a pool that changed while it was out is not published, and the question is asked again", async () => {
    const { transport, changed, picker } = await openPicker();
    picker.askStatuses();
    // A pack is installed (or removed) while the question is out.
    setLoadedPacks([stubPack]);
    transport.sent[0]!.done(verdictsFor(transport.sent[0]!.args.decks) as never);
    expect(changed).not.toHaveBeenCalled();
    expect(transport.sent).toHaveLength(2);
    transport.sent[1]!.done(verdictsFor(transport.sent[1]!.args.decks) as never);
    expect(changed).toHaveBeenCalledTimes(1);
  });

  test("repeated refreshes do not ask about a deck that is already being judged", async () => {
    const { transport, picker } = await openPicker();
    picker.askStatuses();
    picker.askStatuses();
    picker.askStatuses();
    expect(transport.sent).toHaveLength(1);
  });
});
