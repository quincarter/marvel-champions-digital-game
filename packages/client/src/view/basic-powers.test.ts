import { describe, expect, it } from "vitest";
import type { StatTile } from "./board-model.js";
import { powersShown, powerWord, shortPowerWord, type PowersInput } from "./basic-powers.js";

const tile = (label: string): StatTile => ({ label, value: "2" }) as StatTile;
const hero = ["THW", "ATK", "DEF"].map(tile);
const input = (over: Partial<PowersInput> = {}): PowersInput => ({
  stats: hero,
  replay: false,
  held: false,
  choicePending: false,
  otherSeat: false,
  out: false,
  ...over,
});
const keys = (over: Partial<PowersInput>): string[] => powersShown(input(over)).powers.map((power) => power.key);

describe("the basic powers in a rect of their own", () => {
  it("can be pressed on this seat's own turn", () => {
    expect(powersShown(input()).live).toBe(true);
  });

  // The villain phase and "who defends?" are when a player needs DEF most.
  it.each(["replay", "held", "choicePending", "otherSeat"] as const)(
    "keep every number, unpressable, in %s",
    (state) => {
      expect(powersShown(input({ [state]: true })).live).toBe(false);
      expect(keys({ [state]: true })).toEqual(["thwart", "attack", "defend"]);
    },
  );

  it("offer Attack to an alter-ego whose ally can use it, and only then", () => {
    const stats = [tile("REC")];
    const basics = [
      { action: "attack", enabled: true },
      { action: "thwart", enabled: false },
    ];
    expect(keys({ stats, basics })).toEqual(["attack", "recover"]);
    expect(keys({ stats, basics, held: true })).toEqual(["recover"]);
    expect(keys({ stats, basics: [{ action: "thwart", enabled: false, loading: true }] })).toEqual([
      "thwart",
      "recover",
    ]);
  });

  it("show nothing for a seat that is out, which has no numbers left", () => {
    expect(powersShown(input({ stats: [], out: true }))).toEqual({ live: false, powers: [] });
  });

  it("say how many could go when a press will ask which", () => {
    expect(powerWord("Attack", 1)).toBe("Attack");
    expect(powerWord("Attack", 2)).toBe("Attack ×2");
    expect(shortPowerWord("Intervenir", "THW")).toBe("THW");
    expect(shortPowerWord(powerWord("Attack ✕", 2), "ATK")).toBe("ATK ✕ ×2");
  });
});
