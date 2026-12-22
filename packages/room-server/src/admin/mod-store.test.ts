import { createModStore, modsOf } from "./mod-store.js";

const pack = (id: string, more: object = {}) => ({
  id,
  name: `Pack ${id}`,
  creator: "Ava",
  latest: "1.0.0",
  versions: {},
  ...more,
});
const A = { id: "a", name: "Pack a", creator: "Ava", needs: [] };
const needing = (...packs: unknown[]) => ({
  versions: { "1.0.0": { requires: { packs } }, "0.9.0": { requires: { packs: ["old"] } } },
});

describe("the mods in a catalog", () => {
  it("are the ones on offer, by name, without entries that are not as expected", () => {
    const packs = [
      pack("z", { name: "Alpha" }),
      pack("a"),
      pack("gone", { withdrawn: true }),
      pack("../up"),
      null,
      pack("bare", { name: 7, creator: undefined }),
    ];
    expect(modsOf({ packs })).toEqual([
      { id: "z", name: "Alpha", creator: "Ava", needs: [] },
      { id: "bare", name: "bare", creator: "", needs: [] },
      A,
    ]);
    expect([modsOf(null), modsOf([]), modsOf({ packs: "x" })]).toEqual([null, null, null]);
  });
});

describe("what a mod needs", () => {
  it("is what its newest version asks for and those ask for in turn, as far as the store has them", () => {
    const packs = [
      pack("campaign", needing("villain", "gone", "nowhere", 7)),
      pack("villain", needing("cards", "campaign")),
      pack("cards"),
      pack("old"),
      pack("gone", { withdrawn: true }),
    ];
    const needs = Object.fromEntries(modsOf({ packs })!.map((mod) => [mod.id, mod.needs]));
    expect(needs).toEqual({ campaign: ["villain", "cards"], villain: ["cards", "campaign"], cards: [], old: [] });
  });
});

describe("the mod store, read by the server", () => {
  function store() {
    const state = {
      now: 0,
      asked: 0,
      answer: (): Response | Promise<Response> => Response.json({ packs: [pack("a")] }),
    };
    const made = createModStore({
      now: () => state.now,
      fetch: async () => ((state.asked += 1), state.answer()),
    });
    return { state, list: () => made.list() };
  }

  it("is asked once for everyone who looks at the same time, and again after ten minutes", async () => {
    const { state, list } = store();
    expect(await Promise.all([list(), list()])).toEqual([[A], [A]]);
    state.now = 10 * 60_000 - 1;
    await list();
    expect(state.asked).toBe(1);
    state.now += 1;
    await list();
    expect(state.asked).toBe(2);
  });

  it("is null while it can't be read, is left alone for a while, and keeps what it said last", async () => {
    const { state, list } = store();
    const good = state.answer;
    state.answer = () => new Response("down", { status: 503 });
    expect(await list()).toBeNull();
    state.answer = good;
    expect(await list(), "not asked again at once").toBeNull();
    expect(state.asked).toBe(1);
    state.now += 30_000;
    expect(await list()).toEqual([A]);
    state.answer = () => Promise.reject(new TypeError("fetch failed"));
    state.now += 10 * 60_000;
    expect(await list()).toEqual([A]);
    expect(state.asked).toBe(3);
  });
});
