/**
 * The builders for the Core 2 preview statuses and the Buff / Debuff traits (issue #1827), played in a real game:
 * `weaken`, `empower`, `giveDebuff`, `discardDebuff`, `statusTraitCount`, `withStatusTrait` and `statusCounter`.
 */
import { describe, expect, it } from "vitest";
import { STATUS_NAMES } from "@mc/engine";
import { action, constant, statusCounter } from "./abilities.js";
import {
  addCounters,
  discardBuff,
  discardDebuff,
  discardStatusesTokensAndAttachments,
  empower,
  giveBuff,
  giveDebuff,
  ifThen,
  removeStatusWithTrait,
  weaken,
} from "./effects.js";
import { validateDefinition } from "./validate.js";
import { canTakeAnyStatus, self, statusTraitCount, varAtLeast, withStatusTrait, yourIdentity } from "./values.js";

describe("the preview statuses' builders (#1827)", () => {
  it("weaken and empower give the card; a Buff or Debuff is a choice of the ones with room", () => {
    expect(weaken(self)).toEqual({ kind: "giveStatus", target: self, status: "weakened" });
    expect(empower(self, { bind: "b" })).toEqual({ kind: "giveStatus", target: self, status: "empowered", bind: "b" });
    const labels = (effect: ReturnType<typeof giveBuff>) =>
      effect.kind === "chooseOne" ? effect.options.map((o) => [o.label, o.condition]) : [];
    const room = (status: string) => [
      `Give it the ${status} status`,
      { kind: "refMatches", ref: self, query: { canTakeStatus: status } },
    ];
    expect(labels(giveDebuff(self))).toEqual(["confused", "stunned", "weakened"].map(room));
    expect(labels(giveBuff(self))).toEqual(["tough", "empowered"].map(room));
  });

  it("the trait readers name the trait, and a count of cards says so", () => {
    expect(withStatusTrait("debuff")).toEqual({ hasStatusTrait: "debuff" });
    expect(statusTraitCount("debuff", self)).toEqual({ kind: "statusTraitCount", of: self, trait: "debuff" });
    expect(statusTraitCount("buff", self, { cards: true })).toMatchObject({ cards: true });
    expect(discardBuff(self)).toEqual({ kind: "removeStatusWithTrait", target: self, trait: "buff" });
  });

  it("a discard's bind is a name later effects may read", () => {
    const reads = (bind?: string) =>
      validateDefinition(
        action(
          discardDebuff(yourIdentity, bind === undefined ? {} : { bind }),
          ifThen(varAtLeast("gone.amount", 1), addCounters("allPurpose", 1, self)),
        ),
      );
    expect(reads("gone")).toEqual([]);
    expect(reads().join()).toMatch(/gone/);
  });

  it("the validator refuses a chooser with each, and a pack status named as a status card", () => {
    const you = { kind: "controller" } as const;
    expect(
      validateDefinition(action(removeStatusWithTrait(self, "buff", { each: true, chooser: you }))).join(),
    ).toMatch(/nobody chooses/);
    expect(validateDefinition(constant(statusCounter("exposed", "debuff")))).toEqual([]);
    for (const name of ["weakened", "stunned", " "])
      expect(validateDefinition(constant(statusCounter(name, "debuff"))).join()).toMatch(/of the pack's own/);
  });

  it("'each status card' covers every type; 'a status card of your choice' stays the three printed ones", () => {
    const removed = discardStatusesTokensAndAttachments(self).flatMap((e) =>
      e.kind === "removeStatus" ? [e.status] : [],
    );
    expect([...removed].sort()).toEqual([...STATUS_NAMES].sort());
    expect(canTakeAnyStatus().anyOf).toEqual(["stunned", "confused", "tough"].map((s) => ({ canTakeStatus: s })));
  });
});
