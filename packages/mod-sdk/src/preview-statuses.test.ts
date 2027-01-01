/**
 * The Core 2 preview statuses in a pack, as docs/custom-content-packs.md "The Core 2 preview statuses" shows them
 * (issue #1827): the tiny pack's hero given the documented abilities and played on the real engine against Rhino.
 */
import {
  action,
  chosen,
  constant,
  eventTarget,
  heroAction,
  heroInterrupt,
  anEnemy,
  modifyStat,
  on,
  setVar,
  statusCounter,
  statusTraitCount,
  varOf,
  weaken,
  yourIdentity,
  YOUR_HERO,
  discardDebuff,
} from "@mc/cards";
import type { AbilityDefinition } from "@mc/engine";
import { abilityTest, type AbilityTest } from "./ability-test.js";
import { dslFeatures, SUPPORTED_DSL_FEATURES } from "./features.js";
import { tinyPack } from "./fixtures/load.js";
import type { PackInput } from "./validate.js";

const RALLY = "x.tiny-pack.02.test-rally-action";
const base = await tinyPack();

/** The tiny pack with its event's text replaced, and these abilities printed on its hero's face. */
function packWith(event: AbilityDefinition, onHero: Readonly<Record<string, AbilityDefinition>> = {}): PackInput {
  const refs = Object.keys(onHero).map((id) => ({ id }));
  const cards = base.cards.map((card) =>
    card.type === "hero_identity"
      ? { ...card, hero: { ...card.hero, abilities: [...card.hero.abilities, ...refs] } }
      : card,
  ) as PackInput["cards"];
  return { ...base, cards, abilities: { ...base.abilities, [RALLY]: event, ...onHero } };
}
function playRally(t: AbilityTest): void {
  t.giveResources(1);
  t.play(t.hand("02")).answerAll();
}

describe("the Core 2 preview statuses in a pack (#1827)", () => {
  it("a Weakened villain's next attack deals 1 less, then the card is gone", () => {
    const taken = (pack: PackInput, weakened: boolean): number => {
      const t = abilityTest(pack);
      if (weakened) playRally(t);
      expect(t.statuses(t.villain).weakened ?? 0).toBe(weakened ? 1 : 0);
      for (let i = 0; i < 5; i += 1) t.encounterTop("01104");
      t.endTurn().answerAll();
      expect(t.statuses(t.villain).weakened ?? 0).toBe(0);
      return t.damage(t.identity);
    };
    const pack = packWith(heroAction(anEnemy("enemy"), weaken(chosen("enemy"))));
    expect(taken(pack, true)).toBe(taken(pack, false) - 1);
  });

  it("+1 ATK for each different Debuff on the target counts a pack's own status declared as a Debuff", () => {
    const pack = packWith(action(discardDebuff(yourIdentity)), {
      "x.tiny-pack.01.exposed": constant(statusCounter("exposed", "debuff")),
      "x.tiny-pack.01.widow": heroInterrupt(
        on.attacks(YOUR_HERO, { basic: true }),
        setVar("debuffs", statusTraitCount("debuff", eventTarget)),
        modifyStat("atk", varOf("debuffs"), yourIdentity, "endOfAttack"),
      ),
    });
    const dealt = (set: (t: AbilityTest) => void): number => {
      const t = abilityTest(pack);
      set(t);
      t.basicAttack(t.identity, t.villain);
      t.answer(/Test Hero/).answerAll();
      return t.damage(t.villain);
    };
    const plain = dealt(() => {});
    expect(dealt((t) => t.setStatus(t.villain, "weakened"))).toBe(plain + 1);
    const both = (t: AbilityTest) => void t.setStatus(t.villain, "weakened").setCounter(t.villain, "exposed", 2);
    expect(dealt(both), "two Exposed are one different status").toBe(plain + 2);
  });

  it("a pack using them lists them, so an app without them says what is missing", () => {
    const used = dslFeatures(packWith(heroAction(anEnemy("enemy"), weaken(chosen("enemy")))).abilities);
    expect(used).toContain("status:weakened");
    expect(used.filter((feature) => !SUPPORTED_DSL_FEATURES.includes(feature))).toEqual([]);
  });
});
