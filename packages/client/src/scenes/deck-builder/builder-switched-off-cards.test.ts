/** The deck builder's pool leaves out a card a mod's checklist has switched off, unless the deck holds it (#1443). */
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { PackSetting } from "@mc/content";
import { POOL_CARDS, POOL_VERSION } from "../../content/pool.js";
import { setLoadedPacks } from "../../packs/pack-registry.js";
import type { PackRuntime } from "../../packs/pack-runtime.js";
import { identityOptions, newDeck } from "../../view/deck-builder-model.js";
import type { PoolCancel } from "../../view/pool-channel.js";
import type { PoolTransport } from "../../view/pool-client.js";
import type { PoolAnswer, PoolArgs, PoolOpName } from "../../view/pool-protocol.js";
import { BuilderState } from "./builder-state.js";

class ManualTransport implements PoolTransport {
  usesWorker = true;
  readonly done: ((answer: never) => void)[] = [];
  buildsDocuments = () => true;
  setPoolSpec(): void {}
  setBlob(): number {
    return 1;
  }
  askPool<K extends PoolOpName>(
    _op: K,
    _args: PoolArgs<K>,
    _local: () => PoolAnswer<K>,
    done: (answer: PoolAnswer<K>) => void,
  ): PoolCancel {
    this.done.push(done as never);
    return () => {};
  }
}

vi.mock("../../session.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../session.js")>()),
  appSession: () => ({ settings: { deckSignatureCards: "free", deckCopyLimits: false } }),
}));

const SETTING: PackSetting = {
  id: "cards",
  kind: "checklist",
  label: "Cards",
  effect: { kind: "houseRuleScope" },
  options: [
    { value: "one", label: "One", default: false, scope: { cards: ["x.hulk.01"] } },
    { value: "two", label: "Two", scope: { cards: ["x.hulk.02"] } },
  ],
};
const card = (id: string) => ({ id, name: id, type: "upgrade", aspect: "hero:01001a", setCode: "hulk" }) as never;
const pack: PackRuntime = {
  id: "hulk",
  version: "1.0.0",
  name: "Hulk",
  requires: [],
  cards: [card("x.hulk.01"), card("x.hulk.02")],
  abilities: {},
  decks: [],
  houseRule: { description: "x" },
  settings: [SETTING],
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  setLoadedPacks([]);
});

describe("browsable", () => {
  test("lists a card its option has switched off only when the deck already holds it", () => {
    setLoadedPacks([pack]);
    const hero = identityOptions(POOL_CARDS).find((c) => c.name === "Spider-Man")!;
    const state = new BuilderState();
    const transport = new ManualTransport();
    state.identity = hero;
    state.poolClient = state.makeClient(transport);
    const ids = ["x.hulk.01", "x.hulk.02"];
    const asked = (deck: ReturnType<typeof newDeck>) => {
      state.deck = deck;
      state.browsable(deck, hero);
      transport.done.at(-1)!({ ids, outside: [], fresh: true } as never);
      return state.browsable(deck, hero).map((c) => c.id as string);
    };
    const empty = newDeck(hero, POOL_CARDS, "d", POOL_VERSION, "2026-01-01");
    expect(asked(empty)).toEqual(["x.hulk.02"]);
    const holding = { ...empty, cards: [{ cardId: "x.hulk.01", quantity: 1 }] } as never;
    expect(asked(holding)).toEqual(["x.hulk.01", "x.hulk.02"]);
  });
});
