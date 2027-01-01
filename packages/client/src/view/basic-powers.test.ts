import { describe, expect, it } from "vitest";
import type { InstanceId } from "@mc/engine";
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
    expect(powersShown(input({ stats: [], out: true }))).toEqual({ live: false, ally: null, powers: [] });
  });

  it("say how many could go when a press will ask which", () => {
    expect(powerWord("Attack", 1)).toBe("Attack");
    expect(powerWord("Attack", 2)).toBe("Attack ×2");
    expect(shortPowerWord("Intervenir", "THW")).toBe("THW");
    expect(shortPowerWord(powerWord("Attack ✕", 2), "ATK")).toBe("ATK ✕ ×2");
  });
});

describe("an exhausted identity's block (#1827)", () => {
  const ally = (id: string, over: { exhausted?: boolean } = {}) => ({
    instanceId: id as InstanceId,
    stats: ["THW", "ATK"].map(tile),
    exhausted: over.exhausted ?? false,
  });
  const allies = [ally("spent", { exhausted: true }), ally("mockingbird"), ally("vision")];
  const actors = new Set(["spent", "mockingbird", "vision"] as InstanceId[]);
  const shown = (over: Partial<PowersInput> = {}) =>
    powersShown(input({ identityExhausted: true, allies, actors, ...over }));

  it("goes to the first ready ally that can still act, with that ally's two powers", () => {
    expect(shown().ally?.instanceId).toBe("mockingbird");
    expect(shown().powers.map((power) => power.key)).toEqual(["thwart", "attack"]);
  });

  it("passes over an ally with no legal basic attack or thwart", () => {
    expect(shown({ actors: new Set(["vision"] as InstanceId[]) }).ally?.instanceId).toBe("vision");
  });

  it("comes back to the identity when it readies", () => {
    expect(shown({ identityExhausted: false }).ally).toBeNull();
  });

  it("stays with the identity when no ally can act", () => {
    expect(shown({ actors: new Set() }).ally).toBeNull();
    expect(shown({ actors: new Set() }).powers.map((power) => power.key)).toEqual(["thwart", "attack", "defend"]);
  });

  it("does the same for an exhausted alter-ego", () => {
    expect(shown({ stats: [tile("REC")] }).ally?.instanceId).toBe("mockingbird");
  });

  it.each(["replay", "held", "choicePending", "otherSeat", "out"] as const)(
    "stays with the identity when nothing can be pressed: %s",
    (state) => {
      expect(shown({ [state]: true }).ally).toBeNull();
    },
  );
});
