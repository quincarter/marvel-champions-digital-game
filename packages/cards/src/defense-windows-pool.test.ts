/**
 * What the pool's defense interrupts do to the attack they answer, against what the defend prompt's look-ahead reads
 * (`attackChangesAhead`, `@mc/engine` defense-windows.ts). An interrupt that changes the attack in a way the look-ahead does
 * not know would silently leave a "take no damage" or "exactly defend" card out of the reminders. So every kind of effect
 * one has is sorted here; a card with a new kind fails the test until someone decides which side it belongs on.
 */
import { describe, expect, it } from "vitest";
import { DEPS } from "./testing/qa-bench.js";

type Node = Readonly<Record<string, unknown>>;

/** Each effect (or value, query) node's kind, with what a stat or attack change is about. */
function signatures(node: unknown, found = new Set<string>()): ReadonlySet<string> {
  if (Array.isArray(node)) for (const child of node) signatures(child, found);
  else if (typeof node === "object" && node !== null) {
    const { kind, stat, ...rest } = node as Node;
    if (kind === "modifyAttack") for (const field of Object.keys(rest)) found.add(`modifyAttack.${field}`);
    else if (kind === "modifyStatUntil") found.add(`modifyStatUntil.${String(stat)}`);
    else if (kind === "modifyBasicPower") found.add(`modifyBasicPower.${String(stat ?? "any")}`);
    else if (typeof kind === "string") found.add(kind);
    for (const child of Object.values(node)) signatures(child, found);
  }
  return found;
}

/** Read by the look-ahead. */
const READ = new Set([
  "changeForm",
  "modifyStatUntil.def",
  "modifyStatUntil.atk",
  "modifyBasicPower.any",
  "modifyAttack.defenseUsesAtk",
  "modifyAttack.preventAllDamage",
  "modifyAttack.preventDamage",
]);

/** Leaves the attack's damage and the defense alone, or is a value, a query or a branch. */
const APART = new Set([
  "atEndOfAttack",
  "atMost",
  "attach",
  "attackingEnemy",
  "basicPowerIs",
  "changeAdditionalForm",
  "chooseCards",
  "chooseOne",
  "chooseTarget",
  "compare",
  "conditional",
  "const",
  "controller",
  "count",
  "counters",
  "dealDamage",
  "discardFromPlay",
  "each",
  "encounter",
  "eventDamageTakenAtLeast",
  "eventResultAtLeast",
  "eventSource",
  "eventTarget",
  "exhaust",
  "exists",
  "flipCard",
  "giveStatus",
  "grantKeywordUntil",
  "identityOf",
  "if",
  "inAdditionalForm",
  "mainScheme",
  "modifyAttack.removesThreatFrom",
  "moveCards",
  "not",
  "raiseMoment",
  "ready",
  "ref",
  "refCount",
  "refMatches",
  "removeFromCampaign",
  "removeThreat",
  "repeatTimes",
  "selectCards",
  "self",
  "setAside",
  "slot",
  "sum",
  "totalPrintedResources",
  "tuckCards",
  "tuckedUnder",
  "var",
]);

describe("the pool's interrupts to a hero's basic defense", () => {
  it("change the attack only in ways the look-ahead reads", () => {
    const unknown = new Map<string, string[]>();
    for (const [id, ability] of Object.entries(DEPS.abilities)) {
      if (!ability || ability.trigger.kind !== "interrupt") continue;
      const on = JSON.stringify(ability.trigger.on);
      const defense =
        on.includes('"defended"') ||
        (on.includes('"basicPowerUsing"') && (!on.includes('"power"') || on.includes('"defense"')));
      // An ally's own ("when Iron Fist defends") is never a hero's.
      if (!defense || on.includes('"self":true') || on.includes('"selfIs"')) continue;
      for (const signature of signatures(ability.effects))
        if (!READ.has(signature) && !APART.has(signature))
          unknown.set(signature, [...(unknown.get(signature) ?? []), id]);
    }
    expect(Object.fromEntries(unknown)).toEqual({});
  });
});
