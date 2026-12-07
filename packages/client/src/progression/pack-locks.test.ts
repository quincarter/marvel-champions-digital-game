import { describe, expect, it } from "vitest";
import { CARDS_BY_ID, POOL_HERO_SHELF_PACKS, POOL_SCENARIOS } from "../content/pool.js";
import { lockedPackCodes } from "./pack-locks.js";
import { DEFAULT_UNLOCK_PREFS, NO_PROGRESS, Unlocks, unlockByHand, withWin, type UnlockPrefs } from "./unlocks.js";

const HEROES = [...CARDS_BY_ID.values()].filter((card) => card.type === "hero_identity");
const locked = (unlocks: Unlocks): readonly string[] =>
  lockedPackCodes(unlocks, POOL_HERO_SHELF_PACKS, HEROES, POOL_SCENARIOS);
const fresh = (prefs: Partial<UnlockPrefs> = {}, progress = NO_PROGRESS): Unlocks =>
  new Unlocks({ progress, prefs: { ...DEFAULT_UNLOCK_PREFS, ...prefs } });

describe("lockedPackCodes (issue #1302)", () => {
  it("leaves only the Core Set open on a fresh profile", () => {
    const codes = locked(fresh());
    expect(codes).not.toContain("core");
    // A hero pack (Captain America), a scenario pack (Green Goblin) and a campaign box (The Rise of Red Skull).
    expect(codes).toEqual(expect.arrayContaining(["cap", "gob", "trors"]));
  });

  it("opens a scenario pack with its wave and a hero pack with its hero", () => {
    const codes = locked(fresh({}, withWin(NO_PROGRESS, "rhino", "standard")));
    // Beating Rhino opens Wave 1 (Green Goblin's scenarios) and The Rise of Red Skull, and pays out Captain America.
    expect(codes).not.toContain("gob");
    expect(codes).not.toContain("trors");
    expect(codes).not.toContain("cap");
    // Ms. Marvel is Klaw's reward: her pack stays locked until then.
    expect(codes).toContain("msm");
  });

  it("opens a hero pack picked by hand, for free with Free picks", () => {
    const prefs = unlockByHand(fresh({ freePicks: true }), { kind: "hero", identityCardId: "05001a" });
    expect(prefs.charges).toEqual([]);
    expect(prefs.heroIds).toEqual(["05001a"]);
    const codes = locked(fresh(prefs));
    expect(codes).not.toContain("msm");
    expect(codes).toContain("cap");
  });

  it("locks nothing with Unlock everything on", () => {
    expect(locked(fresh({ unlockAll: true }))).toEqual([]);
  });
});
