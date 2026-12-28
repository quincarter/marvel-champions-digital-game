/**
 * `attackResolved.atkParts` and `schemeResolved.schParts`: what an enemy's ATK or SCH was made of, for the log that adds
 * an attack up ("Rhino attack 2, Charge +3", #659). It is told only when the base and the modifiers add up to the ATK
 * the attack used, so a log never shows a sum that is wrong. The attack itself reads none of it.
 */
import { flat } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityDefinition, StatModifierSpec } from "./abilities.js";
import type { Command } from "./commands.js";
import type { GameEvent } from "./events.js";
import type { InstanceId } from "./ids.js";
import { startSession } from "./engine.js";
import { mustPlayer } from "./query.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubSupport, stubTreachery, stubVillain } from "./testing/fixtures.js";
import { runWith } from "./testing/scenario.js";
import { copiesOf, gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

const theVillain = { categories: ["villain"] } as const;
const constant = (trigger: Omit<Extract<AbilityDefinition["trigger"], { kind: "constant" }>, "kind">) =>
  ({ trigger: { kind: "constant", ...trigger }, effects: [] }) satisfies AbilityDefinition;
const modifies = (modifier: Omit<StatModifierSpec, "target">) =>
  constant({ modifiers: [{ target: theVillain, ...modifier }] });

const ABILITIES = {
  up3: stubAbility("up3.constant", modifies({ stat: "atk", amount: 3 })),
  up1: stubAbility("up1.constant", modifies({ stat: "atk", amount: 1 })),
  down3: stubAbility("down3.constant", modifies({ stat: "atk", amount: -3 })),
  base4: stubAbility("base4.constant", modifies({ stat: "atk", amount: 4, setBase: true })),
  // Its SCH is 3, the same as ATK 2 with `up1`: only the rule tells the two apart.
  sch3: stubAbility("sch3.constant", modifies({ stat: "sch", amount: 2 })),
  usesSch: stubAbility(
    "uses-sch.constant",
    constant({ rules: [{ kind: "statInPlaceOf", target: theVillain, stats: ["atk"], use: "sch" }] }),
  ),
  threatInstead: stubAbility("threat-instead.forced-interrupt", {
    trigger: {
      kind: "interrupt",
      forced: true,
      on: { on: "enemyAttack", playerIs: "controller", usesAttackedPlayer: true },
    },
    effects: [{ kind: "modifyAttack", removesThreatFrom: { scheme: { kind: "mainScheme" } } }],
  }),
  attack: stubAbility("attack.action", {
    trigger: { kind: "action" },
    effects: [{ kind: "enemyAttack", enemies: { kind: "villain" }, against: { kind: "controller" } }],
  }),
  schemePlus2: stubAbility("scheme-plus-2.action", {
    trigger: { kind: "action" },
    effects: [
      {
        kind: "enemyScheme",
        enemies: { kind: "villain" },
        against: { kind: "controller" },
        schBonus: { kind: "const", value: 2 },
      },
    ],
  }),
  attackPlus2: stubAbility("attack-plus-2.action", {
    trigger: { kind: "action" },
    effects: [
      {
        kind: "enemyAttack",
        enemies: { kind: "villain" },
        against: { kind: "controller" },
        atkBonus: { kind: "const", value: 2 },
      },
    ],
  }),
} as const;
type Key = keyof typeof ABILITIES;
const CARDS = Object.fromEntries(
  Object.entries(ABILITIES).map(([key, ability]) => [
    key,
    stubSupport({ id: key.toLowerCase(), cost: 0, abilities: [ability.ref] }),
  ]),
) as Record<Key, ReturnType<typeof stubSupport>>;
const NO_ICONS = stubTreachery({ id: "no-icons", boostIcons: 0 });
const deps = depsOf(...Object.values(ABILITIES));

/** The villain (ATK 2, SCH 1) attacks by `attack` with `inPlay` on the table: its report, and each card's id. */
function attacked(attack: "attack" | "attackPlus2", ...inPlay: readonly Key[]) {
  const { events, ids } = activated(attack, ...inPlay);
  const report = events.find(
    (event): event is Extract<GameEvent, { type: "attackResolved" }> => event.type === "attackResolved",
  );
  if (!report) throw new Error("the villain did not attack");
  return { report, ids };
}

function activated(attack: "attack" | "attackPlus2" | "schemePlus2", ...inPlay: readonly Key[]) {
  let state = gameAtFirstTurn({
    cards: [...Object.values(CARDS), NO_ICONS],
    deps,
    villain: stubVillain({ id: "villain", stages: [{ hp: flat(30), atk: 2, sch: 1 }] }),
    deck: [attack, ...inPlay].map((key) => CARDS[key].id),
    encounter: copiesOf(NO_ICONS.id, 30),
  });
  const ids: Partial<Record<Key, InstanceId>> = {};
  for (const key of [attack, ...inPlay]) {
    const placed = playerCardIntoPlay(state, CARDS[key].id);
    state = placed.state;
    ids[key] = placed.id;
  }
  if (mustPlayer(state, P1).identity.form !== "hero")
    state = runWith(deps, state, { type: "changeForm", playerId: P1 });
  const { events } = driveSession(startSession(state), deps, [
    {
      type: "useAbility",
      playerId: P1,
      cardInstanceId: ids[attack]!,
      abilityId: ABILITIES[attack].ref.id as Extract<Command, { type: "useAbility" }>["abilityId"],
      payment: [],
    },
  ]);
  return { events, ids };
}

describe("attackResolved.atkParts", () => {
  it("names each modifier's card, and has none for a bonus to this attack", () => {
    const { report, ids } = attacked("attackPlus2", "up3");
    expect(report.baseAtk).toBe(7);
    expect(report.atkParts).toEqual({
      base: 2,
      modifiers: [
        { sourceInstanceId: ids.up3, amount: 3 },
        { sourceInstanceId: null, amount: 2 },
      ],
    });
  });

  it("counts from the base a card set, not the printed one, and doesn't list that card as a modifier", () => {
    const { report, ids } = attacked("attack", "base4", "up1");
    expect(report.baseAtk).toBe(5);
    expect(report.atkParts).toEqual({ base: 4, modifiers: [{ sourceInstanceId: ids.up1, amount: 1 }] });
  });

  it("is left out when the parts don't add up: an ATK that stopped at 0", () => {
    const { report } = attacked("attack", "down3");
    expect(report.baseAtk).toBe(0);
    expect(report).not.toHaveProperty("atkParts");
  });

  it("is left out when another stat was used, even where the ATK's own parts happen to add up to it", () => {
    const { report } = attacked("attack", "sch3", "up1", "usesSch");
    expect(report.baseAtk).toBe(3);
    expect(report).not.toHaveProperty("atkParts");
  });

  it("is told for an attack that removed threat instead of dealing damage", () => {
    const { report, ids } = attacked("attack", "up3", "threatInstead");
    expect(report.removesThreatFrom).toBeDefined();
    expect(report.atkParts).toEqual({ base: 2, modifiers: [{ sourceInstanceId: ids.up3, amount: 3 }] });
  });
});

describe("schemeResolved.schParts", () => {
  it("names each card that raised the SCH, and has none for a bonus to this scheme", () => {
    const { events, ids } = activated("schemePlus2", "sch3", "up3");
    const report = events.find((event) => event.type === "schemeResolved");
    expect(report).toMatchObject({
      baseSch: 5,
      threatPlaced: 5,
      schParts: {
        base: 1,
        modifiers: [
          { sourceInstanceId: ids.sch3, amount: 2 },
          { sourceInstanceId: null, amount: 2 },
        ],
      },
    });
  });

  it("is followed by the threat it placed, with what the scheme then holds", () => {
    const { events } = activated("schemePlus2");
    const placed = events.filter((event) => event.type === "threatPlaced").at(-1);
    expect(placed).toMatchObject({ amount: 3, total: 3 });
    expect(placed?.target).toBeGreaterThan(0);
  });
});
