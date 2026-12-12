import { IDBFactory } from "fake-indexeddb";
import "fake-indexeddb/auto";
import type { AdminRoom } from "../api/admin-api.types.js";
import { idbAnswers, type KeptAnswers } from "./kept-answers.js";

const ANSWERS: KeptAnswers = {
  user: { name: "admin", role: "owner" },
  rooms: [
    { id: "r1", people: [{ id: "p1", name: "Mara", role: "host", address: "192.168.1.20" }] } as unknown as AdminRoom,
  ],
  overview: null,
  log: null,
};

beforeEach(() => void vi.stubGlobal("indexedDB", new IDBFactory()));
afterEach(() => void vi.unstubAllGlobals());

describe("idbAnswers", () => {
  it("keeps the last answers for the next visit, without anyone's address", async () => {
    await idbAnswers().write(ANSWERS);
    const kept = await idbAnswers().read();
    expect(kept).toMatchObject({ user: { name: "admin" }, rooms: [{ people: [{ name: "Mara" }] }] });
    expect(JSON.stringify(kept)).not.toContain("192.168");
  });

  it("has nothing left once cleared, even by a write asked for just before", async () => {
    const keeper = idbAnswers();
    void keeper.write(ANSWERS);
    await keeper.clear();
    expect(await idbAnswers().read()).toBeNull();
  });

  it("does without where the browser refuses storage", async () => {
    vi.stubGlobal("indexedDB", {
      open: () => {
        throw new DOMException("refused", "SecurityError");
      },
    });
    const keeper = idbAnswers();
    await keeper.write(ANSWERS);
    await keeper.clear();
    expect(await keeper.read()).toBeNull();
  });
});
