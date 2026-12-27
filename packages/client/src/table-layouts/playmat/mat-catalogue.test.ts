import { describe, expect, it } from "vitest";
import { CARDS_BY_ID } from "../../content/pool.js";
import { Extras, NO_EXTRAS_PROGRESS, extrasProgressOf } from "../../progression/extras.js";
import { HERO_MATS, VILLAIN_MATS, isMatOpen, matLockOf } from "./mat-catalogue.js";

const who = (progress = NO_EXTRAS_PROGRESS, everything = false) => new Extras(progress, { everything });
const mat = (id: string) => HERO_MATS.find((entry) => entry.id === id)!;
const justiceWin = (n: number) => ({
  id: `g${n}`,
  status: "won",
  config: { scenarioId: "rhino", players: [{ identityCardId: "01029a", aspects: ["justice"] }] },
});

describe("what opens a mat", () => {
  it("locks only the three that are earned on a new device", () => {
    expect([...HERO_MATS, ...VILLAIN_MATS].filter((entry) => !isMatOpen(entry, who())).map((e) => e.id)).toEqual([
      "hex-plate",
      "gamma-green",
      "justice-pages",
    ]);
    expect(HERO_MATS.every((entry) => isMatOpen(entry, who(NO_EXTRAS_PROGRESS, true)))).toBe(true);
  });

  it("opens from the saved games: a win as that hero, and five with a Justice deck", () => {
    const four = who(extrasProgressOf([1, 2, 3, 4].map(justiceWin), []));
    expect(isMatOpen(mat("hex-plate"), four)).toBe(true);
    expect(isMatOpen(mat("gamma-green"), four)).toBe(false);
    expect(matLockOf(mat("justice-pages"), four)?.progress?.en).toBe("You have 4 so far");
    const five = who(extrasProgressOf([1, 2, 3, 4, 5].map(justiceWin), []));
    expect(matLockOf(mat("justice-pages"), five)).toBeNull();
  });

  it("names cards that exist", () => {
    for (const entry of [...HERO_MATS, ...VILLAIN_MATS]) {
      if (entry.art.kind === "character") expect(CARDS_BY_ID.get(entry.art.cardId), entry.id).toBeDefined();
      if (entry.unlock.kind === "heroWin") {
        expect(CARDS_BY_ID.get(entry.unlock.identityCardId)?.type, entry.id).toBe("hero_identity");
      }
    }
  });
});
