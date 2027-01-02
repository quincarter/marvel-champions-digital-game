import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { AbilityRegistry } from "@mc/engine";
import {
  canPlayFromHand,
  ENGINE_ONLY_DSL_EXAMPLES,
  heroAction,
  heroInterrupt,
  on,
  PLAYABLE_DEPS,
  playFromHandReducingCost,
  query,
  thwartAScheme,
} from "@mc/cards";
import type { AnyCard, PackIdentityPrinting } from "@mc/content";
import { assemblePack, loadPackSource } from "./build.js";
import {
  CARD_DATA_FEATURES,
  dslFeatures,
  RELEASED_KEYWORD_NAMES,
  EVENT_PATTERN_FIELDS,
  RELEASED_EVENT_PATTERN_FIELDS,
  RELEASED_TRIGGER_OPTION_FIELD_KEYS,
  SUPPORTED_DSL_FEATURES,
  QUERY_FIELDS_ADDED_AFTER_SDK_1_8_0,
  TARGET_QUERY_FIELDS,
} from "./features.js";
import { definePackAbilities } from "./define.js";
import tiny from "./fixtures/tiny-pack/abilities/index.js";
import { TINY_PACK_DIR } from "./fixtures/load.js";
import { validatePack } from "./validate.js";

describe("dslFeatures", () => {
  it("a triggered ability's `while` predicate is walked as an expression, its fields never trigger options", () => {
    const played = query(["event"], { anyOf: [{ classification: "basic" }, { classification: "aspect" }] });
    const registry = {
      "x.p.01.gated": heroInterrupt(
        on.encounterCardRevealed(query(["treachery"])),
        { while: canPlayFromHand(played, undefined, { kind: "const", value: 1 }) },
        playFromHandReducingCost(1, undefined, { filter: played }),
      ),
    } as unknown as AbilityRegistry;
    const features = dslFeatures(registry);
    expect(features.filter((f) => f.startsWith("trigger-option:while."))).toEqual([]);
    const supported = new Set(SUPPORTED_DSL_FEATURES);
    expect(features.filter((f) => !supported.has(f))).toEqual([]);
  });

  it("lists the features of a known registry, sorted", () => {
    const features = dslFeatures(tiny);
    expect(features).toEqual([...features].sort());
    expect(features).toContain("trigger:action");
    expect(features).toContain("effect:thwart");
    expect(features.every((f) => /^[a-z-]+:[A-Za-z0-9]+(.[A-Za-z0-9]+)?$/.test(f))).toBe(true);
  });

  it("is deterministic and independent of key order", () => {
    const a = definePackAbilities({
      "x.p.01.a": heroAction({ label: "thwart" }, thwartAScheme(2)),
      "x.p.01.b": heroAction({ label: "thwart" }, thwartAScheme(3)),
    });
    const b = definePackAbilities({ "x.p.01.b": a["x.p.01.b"], "x.p.01.a": a["x.p.01.a"] });
    expect(dslFeatures(a)).toEqual(dslFeatures(b));
  });

  it("an empty registry uses nothing", () => {
    expect(dslFeatures({})).toEqual([]);
  });

  it("the supported list covers the fixture and is non-trivial", () => {
    const supported = new Set(SUPPORTED_DSL_FEATURES);
    expect(dslFeatures(tiny).every((f) => supported.has(f))).toBe(true);
    expect(SUPPORTED_DSL_FEATURES.length).toBeGreaterThan(100);
    expect(SUPPORTED_DSL_FEATURES).toContain("effect:dealDamage");
  });

  const raw = (definition: object): AbilityRegistry => ({ "x.p.01.a": definition }) as unknown as AbilityRegistry;

  it("records a nested kind in generates, and its fields", () => {
    const features = dslFeatures(
      raw({ trigger: { kind: "resource" }, effects: [], generates: { kind: "wildFor", n: 1 } }),
    );
    expect(features).toContain("ability:generates");
    expect(features).toContain("expr:wildFor");
    expect(features).toContain("expr:wildFor.n");
  });

  it("records limit and label", () => {
    const features = dslFeatures(
      raw({ trigger: { kind: "action" }, effects: [], limit: { per: "round", count: 1 }, label: ["thwart"] }),
    );
    expect(features).toEqual(expect.arrayContaining(["ability:limit", "ability:limit.per", "ability:label"]));
  });

  it("records the parts of a cost's either branches and conditional branches", () => {
    const features = dslFeatures(
      raw({
        trigger: { kind: "action" },
        effects: [],
        cost: {
          either: [{ exhaustSelf: true }, { discardFromHand: { min: 1 } }],
          conditional: { then: { resources: 1 }, else: { healCharacter: { amount: 1 } } },
        },
      }),
    );
    expect(features).toEqual(
      expect.arrayContaining([
        "cost:either",
        "cost:exhaustSelf",
        "cost:discardFromHand",
        "cost:discardFromHand.min",
        "cost:resources",
        "cost:healCharacter",
      ]),
    );
  });

  it("records an effect inside a chooseOne option and inside an if", () => {
    const features = dslFeatures(
      raw({
        trigger: { kind: "action" },
        effects: [
          { kind: "chooseOne", options: [{ label: "a", effects: [{ kind: "drawCards", amount: 1 }] }] },
          {
            kind: "if",
            condition: { kind: "gameMode", is: "competitive" },
            then: [{ kind: "heal" }],
            otherwise: [{ kind: "stun" }],
          },
        ],
      }),
    );
    expect(features).toEqual(
      expect.arrayContaining([
        "effect:chooseOne",
        "effect:drawCards",
        "effect:drawCards.amount",
        "effect:heal",
        "effect:stun",
        "expr:gameMode",
        "expr:gameMode.is",
      ]),
    );
  });

  it("records an option's costEffects, which an older app would ignore (#1461)", () => {
    const chooseOne = (settings: object) =>
      dslFeatures(
        raw({
          trigger: { kind: "action" },
          effects: [{ kind: "chooseOne", options: [{ label: "a", effects: [{ kind: "ready" }], ...settings }] }],
        }),
      );
    const key = "effect:chooseOne.options.costEffects";
    expect(chooseOne({ costEffects: 1 })).toContain(key);
    expect(chooseOne({ tag: "t" })).toEqual(chooseOne({}));
    expect(chooseOne({})).not.toContain(key);
    expect(SUPPORTED_DSL_FEATURES).toContain(key);
  });

  it("tags effect: only for effect slots", () => {
    const features = dslFeatures(
      raw({
        trigger: { kind: "action" },
        effects: [
          { kind: "replaceTriggeringEvent", with: [{ kind: "heal" }] },
          {
            kind: "dealDamage",
            amount: { kind: "orElse", value: { kind: "const" }, otherwise: { kind: "const" } },
            to: { kind: "chosen" },
          },
          { kind: "findCard", with: { kind: "cardQuery" } },
        ],
      }),
    );
    expect(features).toContain("effect:heal");
    expect(features).toContain("expr:orElse");
    expect(features).toContain("expr:cardQuery");
    expect(features).not.toContain("effect:const");
    expect(features).not.toContain("effect:cardQuery");
  });

  it("reports the unlabeled-attack opt-out as a feature", () => {
    const features = dslFeatures(
      raw({ trigger: { kind: "action" }, effects: [], unlabeledAttack: { citation: "FAQ" } }),
    );
    expect(features).toContain("ability:unlabeledAttack");
  });

  it("records the fields of a TargetQuery wherever it sits, and keeps its other keys", () => {
    const features = dslFeatures(
      raw({
        trigger: {
          kind: "constant",
          rules: [
            {
              kind: "costModifier",
              delta: 2,
              appliesTo: { categories: ["upgrade"], hasTaggedAbility: "pinkBubble", controller: "you" },
            },
          ],
        },
        effects: [],
      }),
    );
    expect(features).toContain("query:categories");
    expect(features).toContain("query:hasTaggedAbility");
    expect(features).toContain("query:controller");
    expect(features).toContain("rule:costModifier.appliesTo");
  });

  it("a query without categories counts, and an object holding only shared field names does not", () => {
    const features = dslFeatures(
      raw({
        trigger: { kind: "action" },
        effects: [{ kind: "x", target: { hasCounter: "c", name: "A" }, keyword: { name: "guard" } }],
      }),
    );
    expect(features).toContain("query:hasCounter");
    expect(features).toContain("query:name");
    expect(features.filter((f) => f === "query:name")).toHaveLength(1);
    expect(
      dslFeatures(raw({ trigger: { kind: "action" }, effects: [{ kind: "x", keyword: { name: "guard" } }] })),
    ).not.toContain("query:name");
  });

  it("the supported list has the query fields the engine-only examples use, and a lasting flip lock", () => {
    expect(SUPPORTED_DSL_FEATURES).toContain("query:hasTaggedAbility");
    expect(SUPPORTED_DSL_FEATURES).toContain("query:categories");
    expect(SUPPORTED_DSL_FEATURES).toContain("expr:cannotFlip");
    expect(SUPPORTED_DSL_FEATURES).toContain("expr:cannotFlip.target");
    // A resource only for a card of one aspect ("for a 'Pool card", `punisher-msp`'s Avengers' Cache, #890 item 7).
    expect(SUPPORTED_DSL_FEATURES).toContain("ability:generatesFor.aspect");
    // Flipping another card you control as a cost (Sentinel's "destroy a Component →", #890 item 11).
    expect(SUPPORTED_DSL_FEATURES).toContain("cost:flipCards");
    // ...and its 2 damage, unpreventable ("take 2 unpreventable damage", #890 item 11 review).
    expect(SUPPORTED_DSL_FEATURES).toContain("cost:damageSelfUnpreventable");
    // "After a side scheme is overdefeated" (The Rose's Hero Resistance and Rose's Greenhouse, #890 item 8).
    expect(SUPPORTED_DSL_FEATURES).toContain("expr:defeatExcessThreat");
    // "If it already has steady or stalwart", not counting this card's own grant (Rose's Greenhouse, #890 item 9).
    expect(SUPPORTED_DSL_FEATURES).toContain("query:keywordNotFromSelf");
    // "After you ready your cards at the end of the player phase" (Web-Sling, #890 item 1).
    expect(SUPPORTED_DSL_FEATURES).toContain("event:endPhaseCardsReadied");
    // "After an identity-specific card is discarded by an ability" from a hand ("Don't Make Me Angry!", #922).
    expect(SUPPORTED_DSL_FEATURES).toContain("event:cardDiscardedFromHand");
    // "After you spend a [Superpower] card as a resource" (`mister-fantastic-dh` Flexibility, #1176).
    expect(SUPPORTED_DSL_FEATURES).toContain("event:cardSpentFromHand");
    // "After you pay for an event using a [energy] resource" (`namor-ody` Neptune's Trident, #1175).
    expect(SUPPORTED_DSL_FEATURES).toContain("event:cardPaidFor");
    // "The bottom-most 4 cards from your discard pile" (`namor-ody` Atlantis, #1176).
    expect(SUPPORTED_DSL_FEATURES).toContain("expr:zone.bottom");
    // "An ally you control uses a basic power ... no consequential damage for this use" (`alicia-masters-est` Clay, #1178).
    expect(SUPPORTED_DSL_FEATURES).toContain("effect:basicPowerBy.terms.character.query");
    expect(SUPPORTED_DSL_FEATURES).toContain("effect:basicPowerBy.terms.noConsequentialDamage");
    expect(SUPPORTED_DSL_FEATURES).toContain("expr:canUseBasicPower.terms.noConsequentialDamage");
    // "Choose another character in play to be the target of that attack", an enemy included (Change of Plans, #1179).
    expect(SUPPORTED_DSL_FEATURES).toContain("effect:retargetAttack");
    expect(SUPPORTED_DSL_FEATURES).toContain("query:canTakeEnemyAttackInProgress");
    // "This damage gains piercing", damage that is no attack's (`the-thing-dh` Yancy Street Gang, #1167).
    expect(SUPPORTED_DSL_FEATURES).toContain("effect:dealDamage.piercing");
    // "When an aspect or basic card would remove threat, deal damage or heal, increase that amount by 1"
    // (`powerhouse-dh` Empowerment, #1171).
    expect(SUPPORTED_DSL_FEATURES).toContain("effect:increaseAmount");
    expect(SUPPORTED_DSL_FEATURES).toContain("event:healDamage");
    // "After you play an event that damages an enemy … on that enemy" (Afterburn, #1202): `cardPlayed` with its
    // `damagedEnemies` result, each enemy walked with `forEachCard`. The result keys and slot names are literals,
    // which the walk does not record, so these are the features a pack using them needs.
    expect(SUPPORTED_DSL_FEATURES).toContain("event:cardPlayed");
    expect(SUPPORTED_DSL_FEATURES).toContain("effect:forEachCard");
    // "After you use this card to pay for an upgrade or event, place 1 all-purpose counter on each Tech upgrade you
    // control" once that card is played (`infamous-iron-man` Magic and Technology, #1208): its effects are walked.
    const tied = dslFeatures(
      raw({
        trigger: { kind: "action" },
        effects: [{ kind: "afterThatCardPlayed", card: { kind: "eventTarget" }, effects: [{ kind: "addCounters" }] }],
      }),
    );
    expect(tied).toEqual(expect.arrayContaining(["effect:afterThatCardPlayed", "effect:addCounters"]));
    expect(SUPPORTED_DSL_FEATURES).toEqual(expect.arrayContaining([...tied]));
    // "If you do" after an effect's play, and "if you changed" after a change of form (#1173).
    expect(SUPPORTED_DSL_FEATURES).toContain("effect:playFromHand.bind");
    expect(SUPPORTED_DSL_FEATURES).toContain("effect:changeForm.bind");
    // "Threat can only be removed from this scheme by Brainstorm's 'String Theory' ability" (`brainstorm-dh`, #1168).
    expect(SUPPORTED_DSL_FEATURES).toContain("rule:threatCannotBeRemoved.exceptAbility");
    // "After you exhaust Valeria Richards" (`brainstorm-dh` Brainstorm, #1166).
    expect(SUPPORTED_DSL_FEATURES).toContain("event:cardExhausted");
    // "When Namor is targeted by another friendly character's Action" (`namor-ody` Arrogance, #1177).
    expect(SUPPORTED_DSL_FEATURES).toContain("event:targetChosen");
    // "You cannot spend cards with a printed [wild] resource" (`powerhouse-dh` Restrained Wild Side, #1174) and
    // "Attached character cannot use basic powers" (`alicia-masters-est` Bound, #1174).
    expect(SUPPORTED_DSL_FEATURES).toContain("rule:cannotSpendCards");
    expect(SUPPORTED_DSL_FEATURES).toContain("rule:cannotSpendCards.cards");
    expect(SUPPORTED_DSL_FEATURES).toContain("rule:cannotThwart.basicOnly");
    expect(SUPPORTED_DSL_FEATURES).toContain("rule:cannotDefend.basicOnly");
    // The Focus keyword (`brainstorm-dh` Brainstorming and Strained Relationships, #1169): "cards in your hand ... gain
    // Focus", "if you paid using only Focus resources", "Spend 3 Focus resources →".
    for (const feature of [
      "query:inHandOf",
      "expr:paidWithOnlyKeyword",
      "expr:paidWithOnlyKeyword.keyword",
      "cost:resources",
      "cost:resourcesWithKeyword",
    ]) {
      expect(SUPPORTED_DSL_FEATURES).toContain(feature);
    }
    // DesignHacker's Fantastic Four campaign obligations (#1198): "put each into play in the villain's game area", and
    // "When Defeated: Flip this card" on an obligation whose last threat is removed.
    expect(SUPPORTED_DSL_FEATURES).toContain("effect:putIntoPlay.villainArea");
    expect(SUPPORTED_DSL_FEATURES).toContain("rule:defeatedWithoutThreat");
    // "This card cannot enter play unless it is revealed." (`ff-mole-man-dh` Giganto, #1214).
    expect(SUPPORTED_DSL_FEATURES).toContain("rule:cannotEnterPlay.exceptRevealed");
    // "Reduce the damage dealt by each minion engaged with that player by 1" (Enhanced Equipment, #1231): every damage
    // from a matching source, attack or ability.
    expect(SUPPORTED_DSL_FEATURES).toContain("rule:reduceDamageTaken.fromSource");
    expect(SUPPORTED_DSL_FEATURES).toContain("expr:reduceDamageTaken.fromSource");
    // "Generate a [wild] resource for an upgrade ability" (With Great Firepower, #890 item 3).
    expect(SUPPORTED_DSL_FEATURES).toContain("ability:generatesForAbility");
    // "Resolve an 'Action' ability on a card you control", out of turn and paying its cost (War Machine Armor, item 6).
    expect(SUPPORTED_DSL_FEATURES).toContain("effect:useActionAbility");
    // A resource ability in hand that pays for its own card (Enhanced Combat Sense, #890 item 2).
    expect(SUPPORTED_DSL_FEATURES).toContain("ability:activeIn");
    // Exposed as counters: attacks deal 1 additional damage per counter on the attacked character (item 10).
    expect(SUPPORTED_DSL_FEATURES).toContain("rule:attacksDealExtraDamage.perCounterOnTarget");
    // "Your attacks deal 1 additional damage until the end of the phase" (`the-thing-dh` Take That!, #1182): the rule
    // held by `applyRuleUntil`, scoped to your identity's attacks.
    for (const feature of [
      "expr:attacksDealExtraDamage",
      "expr:attacksDealExtraDamage.amount",
      "expr:attacksDealExtraDamage.target",
      "expr:attacksDealExtraDamage.attacker",
    ]) {
      expect(SUPPORTED_DSL_FEATURES).toContain(feature);
    }
    // Deep, "while there are 15 or fewer cards remaining in the encounter deck" (Namor, #1199), and "they may use their
    // ATK instead of their THW" on a basic thwart of this scheme (Insectoid Ambush, #1200).
    for (const feature of [
      "expr:encounterDeckCount",
      "expr:encounterDeckCount.of",
      "effect:modifyBasicPower.useStat",
      "event:thwart",
    ]) {
      expect(SUPPORTED_DSL_FEATURES).toContain(feature);
    }
    // "Discard the card with the fewest boost icons" (Stolen Proto Spectrolyzer, #1216) and "attacks with 3 or more boost
    // cards" (Neptune's Trident, #1219).
    for (const feature of ["effect:discardFacedownBoostCards.pick", "expr:boostCardCount", "expr:boostCardCount.of"]) {
      expect(SUPPORTED_DSL_FEATURES).toContain(feature);
    }
    // "Give your hero a tough status card. Then, stun and confuse your hero →" (Stolen Unstable Molecules, #1217) and
    // "Each hero discards 2 cards from hand →" (Atlantis, #1218).
    for (const feature of ["cost:giveStatuses", "cost:eachPlayer.discardFromHand", "cost:eachPlayer.heroesOnly"]) {
      expect(SUPPORTED_DSL_FEATURES).toContain(feature);
    }
    // "Heal 2 damage for each card remaining in the Stabilized Powers deck" (Super-Skrull, #1191).
    expect(SUPPORTED_DSL_FEATURES).toContain("expr:scenarioDeckCount");
    // Moving damage between characters, one option of That Shouldn't Be There (`gwenpool-ptt`, #1827).
    for (const feature of ["effect:moveDamage", "effect:moveDamage.amount", "effect:moveDamage.bind"]) {
      expect(SUPPORTED_DSL_FEATURES).toContain(feature);
    }
    // Costs with a chosen or variable size (#1172): "deal X damage to a character you control →" (`powerhouse-dh` Twice
    // the Genius), "reduce your REC by X →" (Franklin Richards), "discard any number of tough status cards from
    // characters you control →" (`invisible-woman-dh` Forceful).
    for (const feature of [
      "cost:chooseX",
      "cost:chooseX.bind",
      "cost:damageCards.amount",
      "cost:dealDamage.amount",
      "cost:reduceStat",
      "cost:reduceStat.stat",
      "cost:discardStatuses",
      "cost:discardStatuses.status",
      "cost:chooseTargets",
      "cost:chooseTargets.bind",
      "cost:chooseTargets.count",
      "cost:spendCounters.all",
    ]) {
      expect(SUPPORTED_DSL_FEATURES).toContain(feature);
    }
    // "When The Maker would take 3 or less damage from an attack, ... prevent all of that damage" (`brainstorm-dh`,
    // #1170) and "After Iron Man prevents any amount of damage" (`infamous-iron-man-aqt` The Iron Mage, #1180).
    for (const feature of [
      "rule:preventAttackDamageAtMost",
      "rule:preventAttackDamageAtMost.amount",
      "rule:preventAttackDamageAtMost.while",
      "event:damageTotalPrevented",
    ]) {
      expect(SUPPORTED_DSL_FEATURES).toContain(feature);
    }
    // "The villain attacks Vibranium Vault. (This attack can be defended against.)" (Doom (Vibranium Heist), #1201).
    expect(SUPPORTED_DSL_FEATURES).toContain("effect:enemyAttack.targetCard");
    // "If no ally was discarded this way" (community pack Namor, Incited Conflict): a discard's bind.
    expect(SUPPORTED_DSL_FEATURES).toContain("effect:discardFromPlay.bind");
    expect(SUPPORTED_DSL_FEATURES).toContain("effect:discardFromHand.bind");
    // "Hero Action (attack): Exhaust Human Torch → deal 1 damage to the villain" (ff-player-cards-dh, #1211).
    expect(SUPPORTED_DSL_FEATURES).toContain("effect:attack.attacker");
    // "… does not take consequential damage" on an ally's own attack (owner decision 2026-12-05, PR #1210).
    expect(SUPPORTED_DSL_FEATURES).toContain("effect:attack.noConsequentialDamage");
    // A tie for Red Room Programming's discard, read before it discards: the tied cards the player may choose.
    expect(SUPPORTED_DSL_FEATURES).toContain("query:choosableToDiscard");
  });

  it("TARGET_QUERY_FIELDS is every field of the engine's TargetQuery interface", () => {
    const source = readFileSync(fileURLToPath(new URL("../../engine/src/spec.ts", import.meta.url)), "utf8");
    const body = source.slice(source.indexOf("export interface TargetQuery {"));
    const declared = [...body.slice(0, body.indexOf("\n}")).matchAll(/^ {2}readonly (\w+)\??:/gm)].map((m) => m[1]);
    expect([...TARGET_QUERY_FIELDS].sort()).toEqual([...declared].sort());
  });

  it("EVENT_PATTERN_FIELDS is every field of the engine's EventPattern interface", () => {
    const source = readFileSync(fileURLToPath(new URL("../../engine/src/abilities.ts", import.meta.url)), "utf8");
    const body = source.slice(source.indexOf("export interface EventPattern {"));
    const declared = [...body.slice(0, body.indexOf("\n}")).matchAll(/^ {2}readonly (\w+)\??:/gm)].map((m) => m[1]);
    expect([...EVENT_PATTERN_FIELDS].sort()).toEqual([...declared].sort());
  });

  it("RELEASED_EVENT_PATTERN_FIELDS is the released EventPattern less this branch's fields", () => {
    const added = EVENT_PATTERN_FIELDS.filter((field) => !RELEASED_EVENT_PATTERN_FIELDS.has(field));
    expect(added.sort()).toEqual([
      "alreadyHasStatus",
      "discardedByYou",
      "fromPlayOf",
      "hostIs",
      "paidAmountOf",
      "paidUsing",
    ]);
  });

  it("records nothing for a pattern released apps already read", () => {
    // Released apps list no `pattern*:` key and refuse unknown ones (`loadPackRuntime`), so an existing pack rebuilt
    // with this SDK must not start needing one.
    const registry = {
      "x.p.01.a": {
        trigger: {
          kind: "response",
          on: {
            on: "cardDiscardedFromHand",
            selfIs: "target",
            playerIs: "controller",
            eventIs: { how: ["effect", "cost"], counterType: "fisk" },
            requireResults: { damage: 1, lastThreatRemoved: 1 },
            resultsAtMost: { damage: 0 },
            eventAtLeast: { amount: 1 },
            anyOf: [{ on: "removeThreat", fromAttack: true }],
          },
        },
        effects: [],
      },
    } as unknown as AbilityRegistry;
    expect(dslFeatures(registry).filter((f) => f.startsWith("pattern"))).toEqual([]);
  });

  it("records no query field added after SDK 1.8.0 from a pattern's result or event keys", () => {
    // Carnage 3.0.7, Mephisto 1.2.5 and Throg 0.2.4 wait on `requireResults: { defeated: 1 }` and do not list
    // `query:defeated`; once `defeated` became a query field (#1547) all three failed to load. The other four maps
    // hold the same key only so every open map is covered; no event field is named `defeated`.
    const registry = {
      "x.p.01.a": {
        trigger: {
          kind: "response",
          on: {
            on: "attack",
            requireResults: { defeated: 1 },
            resultsAtMost: { defeated: 0 },
            eventAtLeast: { defeated: 1 },
            eventAtMost: { defeated: 0 },
            eventIs: { defeated: "yes" },
            anyOf: [{ on: "thwart", requireResults: { defeated: 1 } }],
          },
        },
        effects: [],
      },
    } as unknown as AbilityRegistry;
    expect(dslFeatures(registry).filter((f) => f.startsWith("query:"))).toEqual([]);
  });

  it("still records the query keys SDK 1.8.0 read in a pattern's event keys, as published packs list them", () => {
    // Namor (`namor-ody` 0.1.3) lists `query:abilityTiming` for `eventIs: { abilityTiming: "action", ... }`.
    const registry = {
      "x.p.01.a": {
        trigger: {
          kind: "response",
          on: { on: "abilityUsed", eventIs: { abilityTiming: "action", performer: "other" } },
        },
        effects: [],
      },
    } as unknown as AbilityRegistry;
    expect(dslFeatures(registry).filter((f) => f.startsWith("query:"))).toEqual(["query:abilityTiming"]);
  });

  it("names every query field added after SDK 1.8.0, so a pattern's maps never record a new one", () => {
    const released = JSON.parse(
      readFileSync(
        fileURLToPath(new URL("./fixtures/released-packs/sdk-1.8.0-query-fields.json", import.meta.url)),
        "utf8",
      ),
    ) as { fields: readonly string[] };
    // A failure names a query field that is new since 1.8.0: add it to QUERY_FIELDS_ADDED_AFTER_SDK_1_8_0.
    expect(TARGET_QUERY_FIELDS.filter((field) => !QUERY_FIELDS_ADDED_AFTER_SDK_1_8_0.includes(field))).toEqual(
      released.fields,
    );
  });

  it("records the pattern fields, result keys, event fields and enum values added since", () => {
    const registry = {
      "x.p.01.a": {
        trigger: {
          kind: "response",
          on: {
            on: "cardDiscardedFromHand",
            playerIs: "controller",
            eventIs: { how: ["handSize", "cost"], discardedBy: "p1" },
            requireResults: { damagedEnemies: 1, damage: 1 },
            eventAtLeast: { prevented: 1 },
            anyOf: [
              { on: "removeThreat", requireResults: { threatRemovedFromSchemes: 1 } },
              { on: "cardLeavesPlay", discardedByYou: true },
            ],
          },
        },
        effects: [],
      },
    } as unknown as AbilityRegistry;
    expect(dslFeatures(registry).filter((f) => f.startsWith("pattern"))).toEqual([
      "pattern-is:discardedBy",
      "pattern-is:how.handSize",
      "pattern-number:prevented",
      "pattern-result:damagedEnemies",
      "pattern-result:threatRemovedFromSchemes",
      "pattern:discardedByYou",
    ]);
  });

  it("SUPPORTED_DSL_FEATURES lists the pattern fields this branch added", () => {
    for (const key of [
      "pattern:discardedByYou",
      "pattern:paidUsing",
      "pattern:fromPlayOf",
      "pattern-is:how.handSize",
      "pattern-result:damagedEnemies",
      "pattern-result:threatRemovedFromSchemes",
    ])
      expect(SUPPORTED_DSL_FEATURES, key).toContain(key);
    expect(SUPPORTED_DSL_FEATURES).not.toContain("pattern:playerIs");
  });

  it("SUPPORTED_DSL_FEATURES lists the bound modular set shuffle (#1193)", () => {
    expect(SUPPORTED_DSL_FEATURES).toContain("effect:shuffleInSetAsideModularSet.boundToSelf");
  });

  it("records weakened and empowered wherever a status is named, and nothing for the printed three (#1827)", () => {
    const on = { kind: "identityOf", player: { kind: "controller" } };
    const query = { categories: ["enemy"] };
    const statuses = (definition: object) =>
      dslFeatures(raw({ trigger: { kind: "action" }, effects: [], ...definition })).filter((f) =>
        f.startsWith("status:"),
      );
    const named: readonly object[] = [
      { effects: [{ kind: "giveStatus", target: on, status: "weakened" }] },
      { effects: [{ kind: "giveStatus", target: on, status: "tough", replacing: "weakened" }] },
      { effects: [{ kind: "divide", what: "weakened", amount: 2, query }] },
      { effects: [{ kind: "chooseTarget", slot: "t", query: { ...query, hasStatus: "weakened" } }] },
      { effects: [{ kind: "chooseTarget", slot: "t", query: { ...query, canTakeStatus: "weakened" } }] },
      { cost: { giveStatuses: [{ status: "weakened", to: on }] } },
      { cost: { either: [{ discardStatus: { status: "weakened", from: on } }] } },
      { trigger: { kind: "constant", rules: [{ kind: "cannotHaveStatus", target: query, statuses: ["weakened"] }] } },
      { trigger: { kind: "response", on: { on: "statusPlaced", eventIs: { status: "weakened" } } } },
      { trigger: { kind: "interrupt", on: { on: "statusBeingGiven", eventIs: { status: ["tough", "weakened"] } } } },
      { trigger: { kind: "action", while: { kind: "hasStatus", of: on, status: "weakened" } } },
    ];
    for (const definition of named)
      expect(statuses(definition), JSON.stringify(definition)).toEqual(["status:weakened"]);
    expect(statuses({ effects: [{ kind: "giveStatus", target: on, status: "stunned" }] })).toEqual([]);
    expect(statuses({ effects: [{ kind: "addCounters", target: on, counterType: "weakened" }] })).toEqual([]);
  });

  it("SUPPORTED_DSL_FEATURES lists the preview statuses and everything that reads their traits (#1827)", () => {
    for (const key of [
      "status:weakened",
      "status:empowered",
      "query:hasStatusTrait",
      "rule:statusCounter",
      "rule:statusCounter.counterType",
      "rule:statusCounter.name",
      "rule:statusCounter.trait",
      "expr:statusTraitCount",
      "expr:statusTraitCount.cards",
      "expr:statusTraitCount.of",
      "expr:statusTraitCount.trait",
      "effect:removeStatusWithTrait",
      "effect:removeStatusWithTrait.bind",
      "effect:removeStatusWithTrait.chooser",
      "effect:removeStatusWithTrait.each",
      "effect:removeStatusWithTrait.target",
      "effect:removeStatusWithTrait.trait",
    ])
      expect(SUPPORTED_DSL_FEATURES, key).toContain(key);
  });

  it("records a stat cap, and SUPPORTED_DSL_FEATURES lists it (#1229)", () => {
    const features = dslFeatures(
      raw({
        trigger: {
          kind: "constant",
          rules: [{ kind: "statCannotExceed", stat: "atk", max: 4, target: { self: true } }],
        },
      }),
    );
    expect(features).toContain("rule:statCannotExceed");
    for (const key of ["rule:statCannotExceed", "rule:statCannotExceed.max", "rule:statCannotExceed.stat"])
      expect(SUPPORTED_DSL_FEATURES).toContain(key);
  });

  it("records a lasting grant made while its card stays in play, and nothing for a released clock (#1213)", () => {
    const grant = (until: string) =>
      dslFeatures(
        raw({
          trigger: { kind: "whenRevealed" },
          effects: [{ kind: "modifyStatUntil", stat: "atk", amount: 1, target: { kind: "self" }, until }],
        }),
      );
    expect(grant("whileInPlay")).toContain("effect:modifyStatUntil.until.whileInPlay");
    expect(grant("endOfRound").filter((key) => key.includes(".until."))).toEqual([]);
    for (const kind of ["modifyStatUntil", "grantKeywordUntil", "grantTraitUntil"])
      expect(SUPPORTED_DSL_FEATURES).toContain(`effect:${kind}.until.whileInPlay`);
  });

  it("records the later values of putIntoPlayFacedown.from and moveCards.to, and nothing for released ones (#1552)", () => {
    const features = (effect: object) => dslFeatures(raw({ trigger: { kind: "action" }, effects: [effect] }));
    const as = { kind: "minion" };
    const player = { kind: "controller" };
    expect(features({ kind: "putIntoPlayFacedown", player, as, from: "encounterDiscard" })).toContain(
      "effect:putIntoPlayFacedown.from.encounterDiscard",
    );
    expect(
      features({ kind: "putIntoPlayFacedown", player, as, from: "discard" }).filter((k) => k.includes(".from.")),
    ).toEqual([]);
    const cards = { kind: "zone", zone: "deck", player };
    expect(features({ kind: "moveCards", cards, to: "encounterDiscardBottom" })).toContain(
      "effect:moveCards.to.encounterDiscardBottom",
    );
    expect(features({ kind: "moveCards", cards, to: "discard" }).filter((k) => k.includes(".to."))).toEqual([]);
    for (const key of [
      "effect:putIntoPlayFacedown.from.encounterDiscard",
      "effect:putIntoPlayFacedown.cards",
      "effect:moveCards.to.encounterDiscardBottom",
    ])
      expect(SUPPORTED_DSL_FEATURES).toContain(key);
  });

  it("records 'encounterDiscardBottom' on every destination that takes it, and nothing for a released one (#1552)", () => {
    const of = (definition: object) => dslFeatures(raw(definition));
    const onlyNew = (keys: readonly string[]) => keys.filter((k) => k.includes(".encounterDiscardBottom"));
    const minion = { categories: ["minion"] };
    const find = (to: string) => ({ trigger: { kind: "action" }, effects: [{ kind: "findCard", query: minion, to }] });
    const defeatTo = (to: string) => ({
      trigger: { kind: "whenDefeated" },
      effects: [{ kind: "setDefeatDestination", to }],
    });
    const rule = (to: string) => ({ kind: "defeatDestination", target: minion, to });
    const constantRule = (to: string) => ({ trigger: { kind: "constant", rules: [rule(to)] } });
    const ruleUntil = (to: string) => ({
      trigger: { kind: "action" },
      effects: [{ kind: "applyRuleUntil", rule: rule(to), until: "endOfRound" }],
    });
    const cases: readonly [(to: string) => object, string][] = [
      [find, "effect:findCard.to.encounterDiscardBottom"],
      [defeatTo, "effect:setDefeatDestination.to.encounterDiscardBottom"],
      [constantRule, "rule:defeatDestination.to.encounterDiscardBottom"],
      [ruleUntil, "expr:defeatDestination.to.encounterDiscardBottom"],
    ];
    for (const [build, key] of cases) {
      expect(of(build("encounterDiscardBottom")), key).toContain(key);
      expect(onlyNew(of(build("discard"))), key).toEqual([]);
      expect(SUPPORTED_DSL_FEATURES, key).toContain(key);
    }
  });

  it("records a ranking by remaining hit points and one per engaged player, and nothing for a released one (#1223)", () => {
    const ranked = (rankedBy: object) =>
      dslFeatures(
        raw({
          trigger: {
            kind: "constant",
            keywordGrants: [{ keyword: { name: "villainous" }, target: { categories: ["minion"], rankedBy } }],
          },
        }),
      ).filter((key) => key.startsWith("query:rankedBy."));
    expect(ranked({ order: "highest", stat: "remainingHp", per: "engagedPlayer" })).toEqual([
      "query:rankedBy.per",
      "query:rankedBy.stat.remainingHp",
    ]);
    expect(ranked({ order: "lowest", stat: "sch" })).toEqual([]);
    expect(SUPPORTED_DSL_FEATURES).toContain("query:rankedBy.per");
    expect(SUPPORTED_DSL_FEATURES).toContain("query:rankedBy.stat.remainingHp");
  });

  it("records a damage effect's replacement of the defeat it would cause, and walks its effects (#1221)", () => {
    const features = dslFeatures(
      raw({
        trigger: { kind: "whenRevealed" },
        effects: [
          {
            kind: "dealDamage",
            target: { kind: "self" },
            amount: { kind: "const", value: 3 },
            ifWouldDefeat: { effects: [{ kind: "exhaust", target: { kind: "self" } }], optional: true },
          },
        ],
      }),
    );
    expect(features).toEqual(expect.arrayContaining(["effect:dealDamage.ifWouldDefeat", "effect:exhaust"]));
    expect(SUPPORTED_DSL_FEATURES).toContain("effect:dealDamage.ifWouldDefeat");
  });
});

describe("X resources of one type spent on another card (#1230)", () => {
  it("records `paidAmountOf` and `eventPaidAmount`, and SUPPORTED_DSL_FEATURES lists them", () => {
    const features = dslFeatures({
      "x.p.01.a": {
        trigger: {
          kind: "response",
          on: { on: "cardPaidFor", targetIs: { categories: ["upgrade"] }, paidAmountOf: "mental" },
        },
        effects: [
          {
            kind: "addCounters",
            target: { kind: "self" },
            counterType: "item",
            amount: { kind: "eventPaidAmount", type: "mental" },
          },
        ],
      },
    } as unknown as AbilityRegistry);
    expect(features).toEqual(
      expect.arrayContaining(["pattern:paidAmountOf", "expr:eventPaidAmount", "expr:eventPaidAmount.type"]),
    );
    for (const key of ["pattern:paidAmountOf", "expr:eventPaidAmount", "expr:eventPaidAmount.type"])
      expect(SUPPORTED_DSL_FEATURES, key).toContain(key);
  });
});

describe("card data features", () => {
  const identity = (deckbuilding: object, extra: object = {}): unknown => ({
    id: "x.p.01a",
    type: "hero_identity",
    deckbuilding,
    ...extra,
  });
  const scheme = (stage: object): unknown => ({
    id: "x.p.10a",
    type: "main_scheme",
    stages: [{ stageNumber: 1 }, stage],
  });
  const keysOf = (cards: readonly unknown[], printings: readonly unknown[] = []): readonly string[] =>
    dslFeatures({}, [], { cards, printings });

  it("records each later card field the pack uses", () => {
    expect(keysOf([scheme({ stageNumber: 2, completionToCardText: true })])).toEqual(["card:completionToCardText"]);
    expect(keysOf([identity({ copyLimits: [{ filter: { anyAspect: true }, max: 1 }] })])).toEqual([
      "identity:copyLimits",
    ]);
    expect(keysOf([identity({ alliesShareTrait: {} })])).toEqual(["identity:alliesShareTrait"]);
    expect(keysOf([identity({ offAspectAllowance: { maxCardsPerAspect: 2 } })])).toEqual([
      "identity:offAspectAllowance.maxCardsPerAspect",
    ]);
    expect(keysOf([identity({}, { alternatePrintings: [{ id: "x.p.01c", name: "Guardian" }] })])).toEqual([
      "identity:alternatePrintings",
    ]);
    expect(keysOf([], [{ id: "x.p.90", identityCardId: "01001a", name: "Future Foundation" }])).toEqual([
      "pack:printings",
    ]);
    // A paired printing's alter-ego face (The Thing's 01c/01d), on an identity or in the pack's printings.
    const paired = { id: "x.p.01c", name: "Guardian", alterEgo: { id: "x.p.01d" } };
    expect(keysOf([identity({}, { alternatePrintings: [paired] })])).toEqual([
      "identity:alternatePrintings",
      "identity:alternatePrintings.alterEgo",
    ]);
    expect(keysOf([], [{ ...paired, id: "x.p.90", identityCardId: "01001a" }])).toEqual([
      "identity:alternatePrintings.alterEgo",
      "pack:printings",
    ]);
  });

  it("records a keyword released apps do not know, on a card, a face or a printing (Focus, #1169)", () => {
    const focus = { name: "focus" };
    expect(keysOf([{ id: "x.p.03", type: "event", keywords: [focus] }])).toEqual(["keyword:focus"]);
    expect(keysOf([identity({}, { hero: { keywords: [focus] } })])).toEqual(["keyword:focus"]);
    expect(keysOf([], [{ id: "x.p.90", identityCardId: "01001a", name: "FF", hero: { keywords: [focus] } }])).toEqual([
      "keyword:focus",
      "pack:printings",
    ]);
    expect(
      keysOf([{ id: "x.p.04", type: "ally", keywords: [{ name: "guard" }, { name: "retaliate", value: 1 }] }]),
    ).toEqual([]);
  });

  it("every keyword name this build knows is released or listed as a card data feature", async () => {
    const { KNOWN_KEYWORD_NAMES } = await import("@mc/content");
    for (const name of KNOWN_KEYWORD_NAMES)
      if (!RELEASED_KEYWORD_NAMES.has(name)) expect(CARD_DATA_FEATURES, name).toContain(`keyword:${name}`);
  });

  it("records nothing for card data every released app reads", () => {
    expect(
      keysOf([
        scheme({ stageNumber: 2, completionLoses: true }),
        identity({ offAspectAllowance: { cardType: "event", maxCards: 6 }, maxCopiesPerTitle: 1 }),
        { id: "x.p.02", type: "event", deckbuilding: { copyLimits: [] } },
      ]),
    ).toEqual([]);
    expect(dslFeatures(tiny)).toEqual(dslFeatures(tiny, [], { cards: [], printings: [] }));
  });

  it("SUPPORTED_DSL_FEATURES lists every card data key, so this app accepts what older apps refuse", () => {
    for (const key of CARD_DATA_FEATURES) expect(SUPPORTED_DSL_FEATURES, key).toContain(key);
    expect(SUPPORTED_DSL_FEATURES).toEqual([...new Set(SUPPORTED_DSL_FEATURES)].sort());
  });

  it("the build writes the keys into the manifest, and the built pack validates", async () => {
    const source = await loadPackSource(TINY_PACK_DIR);
    const cards = source.cards.map((card) =>
      card.type === "hero_identity"
        ? ({ ...card, deckbuilding: { ...card.deckbuilding, alliesShareTrait: {} } } as AnyCard)
        : card,
    );
    const printing = {
      id: "x.tiny-pack.90",
      identityCardId: "01001a",
      name: "Future Foundation",
      hero: { traits: ["AVENGER"] },
    } as unknown as PackIdentityPrinting;
    const plain = assemblePack(source);
    expect(plain.manifest.requires.dslFeatures.filter((key) => CARD_DATA_FEATURES.includes(key))).toEqual([]);
    const built = assemblePack({ ...source, cards, printings: [printing] });
    expect(built.manifest.requires.dslFeatures).toEqual(
      [...plain.manifest.requires.dslFeatures, "identity:alliesShareTrait", "pack:printings"].sort(),
    );
    expect(validatePack(built)).toEqual([]);
  });
});

describe("scenario data features", () => {
  const scenario = (extra: object = {}): unknown => ({ id: "x.p.rhino", name: "Rhino", ...extra });
  const keysOf = (scenarios: readonly unknown[]): readonly string[] => dslFeatures({}, [], { scenarios });
  const variants = { setupVariants: [{ id: "doom", name: "Doom Mode", description: "d", villainStages: {} }] };
  const bound = { mainSchemeModularSets: [{ mainSchemeCardId: "x.p.10a", always: ["x.p.set"] }] };

  it("records each later scenario field a pack scenario uses", () => {
    expect(keysOf([scenario(variants)])).toEqual(["scenario:setupVariants"]);
    expect(keysOf([scenario(bound)])).toEqual(["scenario:mainSchemeModularSets"]);
    expect(keysOf([scenario(variants), scenario(bound)])).toEqual([
      "scenario:mainSchemeModularSets",
      "scenario:setupVariants",
    ]);
  });

  it("records nothing new for a scenario every released app reads", () => {
    expect(keysOf([scenario({ modularSetCount: 1, villainStages: { standard: {}, expert: {} } })])).toEqual([]);
    expect(dslFeatures(tiny)).toEqual(dslFeatures(tiny, [], { scenarios: [] }));
  });

  it("SUPPORTED_DSL_FEATURES lists both keys", () => {
    expect(SUPPORTED_DSL_FEATURES).toContain("scenario:setupVariants");
    expect(SUPPORTED_DSL_FEATURES).toContain("scenario:mainSchemeModularSets");
  });

  it("the build writes the key; an older app refuses the pack, and a manifest without the key is reported", async () => {
    const source = await loadPackSource(TINY_PACK_DIR);
    const plain = assemblePack(source);
    for (const [field, key] of [
      [variants, "scenario:setupVariants"],
      [bound, "scenario:mainSchemeModularSets"],
    ] as const) {
      const scenarios = [scenario(field)] as unknown as typeof source.scenarios;
      const built = assemblePack({ ...source, scenarios });
      expect(built.manifest.requires.dslFeatures).toEqual([...plain.manifest.requires.dslFeatures, key].sort());
      // The features an app from before this field supports: everything but the key.
      const older = SUPPORTED_DSL_FEATURES.filter((feature) => !feature.startsWith("scenario:"));
      const refused = validatePack(built, { supportedFeatures: older }).map((issue) => issue.message);
      expect(refused).toContain(`uses DSL feature "${key}", which this game version lacks`);
      // A manifest written before the key existed no longer lists exactly what the pack uses.
      const stale = {
        ...built,
        manifest: {
          ...built.manifest,
          requires: { ...built.manifest.requires, dslFeatures: plain.manifest.requires.dslFeatures },
        },
      };
      expect(validatePack(stale).map((issue) => issue.path)).toContain("pack.json requires.dslFeatures");
    }
  });
});

describe("packs built with a released SDK still load (#1259)", () => {
  it("SUPPORTED_DSL_FEATURES keeps every trigger option field key SDK 1.3.0 supported", () => {
    expect(RELEASED_TRIGGER_OPTION_FIELD_KEYS).toHaveLength(45);
    const supported = new Set(SUPPORTED_DSL_FEATURES);
    expect(RELEASED_TRIGGER_OPTION_FIELD_KEYS.filter((key) => !supported.has(key))).toEqual([]);
  });

  it("a pack whose manifest also lists them validates; any other extra key still fails", async () => {
    const built = assemblePack(await loadPackSource(TINY_PACK_DIR));
    const withKeys = (extra: readonly string[]) => ({
      ...built,
      manifest: {
        ...built.manifest,
        requires: {
          ...built.manifest.requires,
          dslFeatures: [...built.manifest.requires.dslFeatures, ...extra].sort(),
        },
      },
    });
    expect(validatePack(withKeys(["trigger-option:while.left", "trigger-option:when.op"]))).toEqual([]);
    expect(validatePack(withKeys(["trigger-option:while.unheardOf"])).map((issue) => issue.path)).toEqual([
      "pack.json requires.dslFeatures",
    ]);
  });

  it("an app loading a pack needs only every listed feature supported; a build still needs the exact list (#1581)", async () => {
    const built = assemblePack(await loadPackSource(TINY_PACK_DIR));
    const declared = built.manifest.requires.dslFeatures;
    const listing = (dslFeatures: readonly string[]) => ({
      ...built,
      manifest: { ...built.manifest, requires: { ...built.manifest.requires, dslFeatures: [...dslFeatures] } },
    });
    const extra = SUPPORTED_DSL_FEATURES.find((key) => !declared.includes(key))!;
    for (const stale of [declared.slice(1), [...declared, extra].sort()]) {
      expect(validatePack(listing(stale), { declaredFeatures: "supported" })).toEqual([]);
      expect(validatePack(listing(stale)).map((issue) => issue.path)).toEqual(["pack.json requires.dslFeatures"]);
    }
    expect(
      validatePack(listing([...declared, "effect:fromTheFuture"]), { declaredFeatures: "supported" }).map(
        (issue) => issue.message,
      ),
    ).toEqual(['needs DSL feature "effect:fromTheFuture", which this game version lacks']);
    // A feature the walk finds and this build lacks is refused too, even when the list leaves it out.
    expect(
      validatePack(listing(declared.slice(1)), {
        declaredFeatures: "supported",
        supportedFeatures: declared.slice(1),
      }),
    ).toEqual([
      {
        path: "abilities",
        message: `uses DSL feature "${declared[0]}", which this game version lacks`,
        category: "unsupported-feature",
      },
    ]);
  });

  it("new builds still record none of them, so rebuilding a kept pack changes nothing", () => {
    const features = dslFeatures({ ...PLAYABLE_DEPS.abilities, ...ENGINE_ONLY_DSL_EXAMPLES });
    expect(features.filter((key) => RELEASED_TRIGGER_OPTION_FIELD_KEYS.includes(key))).toEqual([]);
  });

  it("this app accepts the registry packs published before SDK 1.4.0 that use `while` or `when`", () => {
    const fixture = JSON.parse(
      readFileSync(
        fileURLToPath(new URL("./fixtures/released-packs/pre-1.4.0-requires.json", import.meta.url)),
        "utf8",
      ),
    ) as { packs: Record<string, readonly string[]> };
    const supported = new Set(SUPPORTED_DSL_FEATURES);
    const refused = Object.fromEntries(
      Object.entries(fixture.packs).map(([pack, keys]) => [pack, keys.filter((key) => !supported.has(key))]),
    );
    expect(Object.keys(refused)).toHaveLength(7);
    for (const keys of Object.values(refused)) expect(keys).toEqual([]);
  });
});
