// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import {
  find,
  findAll,
  hidden,
  ladder,
  mount,
  pool,
  seatCard,
  still,
  wallets,
  wordsOf,
  world,
} from "../../test-support.js";
import type { DossierOverviewModel } from "../../dossier.types.js";
import "../mc-dossier-overview.js";

afterEach(() => document.body.replaceChildren());

const base: DossierOverviewModel = {
  hidden: null,
  seats: [],
  wallets: null,
  pool: null,
  ladder: null,
  reputation: null,
  sideSchemes: null,
  missions: null,
  still: null,
  world: null,
};

describe("mc-dossier-overview", () => {
  it("shows the locked hero cards where the box has no wallets or pool", async () => {
    const el = await mount("mc-dossier-overview", { model: { ...base, seats: [seatCard], world } });
    expect(findAll(el, "mc-dossier-seat-card")).toHaveLength(1);
    expect(find(el, "mc-dossier-pool")).toBeNull();
    expect(wordsOf(el)).toContain("The world");
  });

  it("shows the wallets in place of the hero cards, and the pool in place of both, never two together", async () => {
    const withWallets = await mount("mc-dossier-overview", {
      model: { ...base, seats: [seatCard], wallets, pool },
    });
    expect(find(withWallets, "mc-dossier-wallets")).not.toBeNull();
    expect(find(withWallets, "mc-dossier-seat-card")).toBeNull();
    expect(find(withWallets, "mc-dossier-pool")).toBeNull();
    document.body.replaceChildren();
    const withPool = await mount("mc-dossier-overview", { model: { ...base, pool, still, ladder, hidden } });
    expect(find(withPool, "mc-dossier-pool")).not.toBeNull();
    expect(wordsOf(withPool)).toContain("Still in play for");
    expect(wordsOf(withPool)).toContain("A.I.M.");
    expect(wordsOf(withPool)).toContain("The bounty ladder");
  });
});
