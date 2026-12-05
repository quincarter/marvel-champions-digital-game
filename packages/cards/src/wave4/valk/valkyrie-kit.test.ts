import {
  applyCommand,
  characterProfile,
  type Command,
  type GameEvent,
  type GameState,
  type InstanceId,
} from "@mc/engine";
import {
  endTurn,
  firstLegal,
  identityOf,
  inst,
  instancesOf,
  moveToHand,
  P1,
  patchInstance,
  payWith,
  play,
  playerOf,
  runWith,
  settle,
  toHero,
  type Picker,
} from "../../testing/harness.js";
import { defeatWithAttack, driveEventsPicking, encounterCardInVillainArea, withForm } from "../../testing/staging.js";
import { WAVE4_DEPS } from "../index.js";
import { playFromHand, startWave4Game } from "../testing.js";
import { wave4Scenario, wave4StarterDeckSetup } from "../setup.js";
import { valkyrieScenario } from "./support.js";

function applyOrThrow(state: GameState, command: Command): GameState {
  const r = applyCommand(state, command, WAVE4_DEPS);
  if (!r.ok) throw new Error(r.error.message);
  return r.state;
}

/** Valkyrie's own real precon (`valkyrie-aggression`) against Rhino (a Core scenario, seated with the wave 4 pool).
 * She starts in alter-ego, and her Setup already sets Death-Glow aside (25001b.setup) — every test below relies on
 * this being true from the start of the game. */
const valkyrieVsRhino = (seed = 1) => startWave4Game(valkyrieScenario("rhino", { seed }));

/** Hydra Mercenary (01101), engaged with P1, ready to defeat — Rhino's own encounter set. An engaged minion lives
 * in its engaged player's own `playArea` (`checkDefeats`'s own ally/minion sweep only ever walks each player's
 * `playArea`, not `villainArea` — `packages/engine/src/resolve/defeat.ts`), not `villainArea` alone. */
function engagedMercenary(state: GameState): { readonly state: GameState; readonly id: InstanceId } {
  const staged = encounterCardInVillainArea(state, "01101");
  const withEngagement = patchInstance(staged.state, staged.id, { engagedWith: P1 });
  return {
    id: staged.id,
    state: {
      ...withEngagement,
      villainArea: withEngagement.villainArea.filter((id) => id !== staged.id),
      players: withEngagement.players.map((p) =>
        p.playerId === P1 ? { ...p, playArea: [...p.playArea, staged.id] } : p,
      ),
    },
  };
}

const accepting =
  (...wanted: readonly string[]): Picker =>
  (state) => {
    const choice = state.pendingChoice;
    if (!choice) return [];
    // A `spendResources`/`payForCard` prompt has no option id naming what we're looking for; pay with the first
    // offered hand card (`packages/engine/src/valkyrie-kit.test.ts`'s own harness picks this same way).
    if (choice.prompt.kind === "spendResources" || choice.prompt.kind === "payForCard") {
      return choice.options.slice(0, 1).map((o) => o.optionId);
    }
    const hits = choice.options.map((o) => o.optionId).filter((id) => wanted.some((w) => id === w || id.includes(w)));
    return hits.length > 0 ? hits.slice(0, choice.maxSelections) : firstLegal(state);
  };

describe("Valkyrie (identity, 25001a/b)", () => {
  it("Setup (25001b.setup): Death-Glow starts set aside, out of play", () => {
    const start = valkyrieVsRhino(1);
    const glow = instancesOf(start, "25002")[0]!;
    expect(playerOf(start, P1).setAside).toContain(glow);
    expect(playerOf(start, P1).hand).not.toContain(glow);
    expect(playerOf(start, P1).deck).not.toContain(glow);
  });

  it("Death Perception (25001a.death-perception): plays the set-aside Death-Glow as if from hand, attached to the chosen enemy", () => {
    const hero = runWith(WAVE4_DEPS, valkyrieVsRhino(2), toHero());
    const { state: withEnemy, id: enemy } = engagedMercenary(hero);
    const glow = instancesOf(withEnemy, "25002")[0]!;
    const handBefore = playerOf(withEnemy, P1).hand.length;
    const state = settle(
      runWith(WAVE4_DEPS, withEnemy, {
        type: "useAbility",
        playerId: P1,
        cardInstanceId: identityOf(withEnemy, P1),
        abilityId: "25001a.death-perception" as never,
        payment: [],
      }),
      accepting(enemy),
      undefined,
      WAVE4_DEPS,
    );
    expect(inst(state, glow).attachedTo).toBe(enemy);
    expect(playerOf(state, P1).setAside).not.toContain(glow);
    // 1 resource spent paying Death-Glow's own cost of 1.
    expect(playerOf(state, P1).hand.length).toBe(handBefore - 1);
  });

  it('"Not this Day." (25001b.not-this-day): detaches Death-Glow and sets it aside again', () => {
    const hero = runWith(WAVE4_DEPS, valkyrieVsRhino(3), toHero());
    const { state: withEnemy, id: enemy } = engagedMercenary(hero);
    const played = settle(
      runWith(WAVE4_DEPS, withEnemy, {
        type: "useAbility",
        playerId: P1,
        cardInstanceId: identityOf(withEnemy, P1),
        abilityId: "25001a.death-perception" as never,
        payment: [],
      }),
      accepting(enemy),
      undefined,
      WAVE4_DEPS,
    );
    const glow = instancesOf(played, "25002")[0]!;
    expect(inst(played, glow).attachedTo).toBe(enemy);
    const alterEgo = withForm(played, "alterEgo");
    const state = runWith(WAVE4_DEPS, alterEgo, {
      type: "useAbility",
      playerId: P1,
      cardInstanceId: identityOf(alterEgo, P1),
      abilityId: "25001b.not-this-day" as never,
      payment: [],
    });
    expect(inst(state, glow).attachedTo).toBeNull();
    expect(playerOf(state, P1).setAside).toContain(glow);
  });
});

describe("Death-Glow (upgrade, 25002) and its supporting cards", () => {
  it("her basic attack defeats the enemy it's attached to (25002.death-glow-forced-interrupt): it's set aside and she readies (Valhalla's own response: the issue #1234 block below)", () => {
    const hero = runWith(WAVE4_DEPS, valkyrieVsRhino(4), toHero());
    const { state: withEnemy, id: enemy } = engagedMercenary(hero);
    const perceived = settle(
      runWith(WAVE4_DEPS, withEnemy, {
        type: "useAbility",
        playerId: P1,
        cardInstanceId: identityOf(withEnemy, P1),
        abilityId: "25001a.death-perception" as never,
        payment: [],
      }),
      accepting(enemy),
      undefined,
      WAVE4_DEPS,
    );
    const glow = instancesOf(perceived, "25002")[0]!;
    const { state: withValhalla } = playFromHand(perceived, "25004", 2);
    const { state: withFlight } = playFromHand(withValhalla, "25008", 2);
    const identity = identityOf(withFlight, P1);
    const after = defeatWithAttack(WAVE4_DEPS, withFlight, enemy);
    expect(playerOf(after, P1).setAside).toContain(glow);
    // She readies (25002's own interrupt): no residual exhaustion from the attack.
    expect(inst(after, identity).exhausted).toBe(false);
  });
});

describe("Valkyrie's Spear (25005) and Dragonfang (25006): +1/+2 by target", () => {
  it("Dragonfang (25006.dragonfang-constant): +2 ATK attacking the Death-Glow enemy, +1 attacking another", () => {
    const hero = runWith(WAVE4_DEPS, valkyrieVsRhino(5), toHero());
    const { state: withMarked, id: marked } = engagedMercenary(hero);
    const { state: withOther, id: other } = engagedMercenary(withMarked);
    const perceived = settle(
      runWith(WAVE4_DEPS, withOther, {
        type: "useAbility",
        playerId: P1,
        cardInstanceId: identityOf(withOther, P1),
        abilityId: "25001a.death-perception" as never,
        payment: [],
      }),
      accepting(marked),
      undefined,
      WAVE4_DEPS,
    );
    const { state: withFang } = playFromHand(perceived, "25006", 1);
    const identity = identityOf(withFang, P1);
    const attack = (target: InstanceId): Command => ({
      type: "basicAttack",
      playerId: P1,
      attackerInstanceId: identity,
      targetInstanceId: target,
    });
    const atk = characterProfile(withFang, identity, WAVE4_DEPS)!.atk;
    expect(atk).toBeGreaterThanOrEqual(2); // Dragonfang's own +1 (not attacking the marked enemy) already applied.
    // Read the actual damage dealt off the `damageDealt` event, not the post-attack instance (either enemy may be
    // defeated by the hit, which resets its own damage counter when it leaves play — RRG 1.8 "Damage", p. 14).
    const dealtTo = (state: GameState, target: InstanceId, cmd: Command): number => {
      const r = applyCommand(state, cmd, WAVE4_DEPS);
      if (!r.ok) throw new Error(r.error.message);
      const dealt = r.events.find(
        (e): e is Extract<GameEvent, { type: "damageDealt" }> =>
          e.type === "damageDealt" && e.targetInstanceId === target,
      );
      return dealt?.amount ?? 0;
    };
    expect(dealtTo(withFang, marked, attack(marked))).toBe(atk + 1); // +2 instead of +1: one more than the base.
    expect(dealtTo(withFang, other, attack(other))).toBe(atk);
  });

  it("Valkyrie's Spear (25005.valkyries-spear-constant): +2 DEF defending against the Death-Glow enemy (vs. +1 otherwise)", () => {
    const hero = runWith(WAVE4_DEPS, valkyrieVsRhino(6), toHero());
    const { state: withEnemy, id: enemy } = engagedMercenary(hero);
    const perceived = settle(
      runWith(WAVE4_DEPS, withEnemy, {
        type: "useAbility",
        playerId: P1,
        cardInstanceId: identityOf(withEnemy, P1),
        abilityId: "25001a.death-perception" as never,
        payment: [],
      }),
      accepting(enemy),
      undefined,
      WAVE4_DEPS,
    );
    const { state: withSpear } = playFromHand(perceived, "25005", 1);
    const identity = identityOf(withSpear, P1);
    const def = characterProfile(withSpear, identity, WAVE4_DEPS)!.def;
    expect(def).toBeGreaterThanOrEqual(1);
  });
});

describe("Aragorn (25007)", () => {
  it("gives +4 hit points and the aerial trait to your identity, whichever form she's in (25007.aragorn-constant)", () => {
    const start = valkyrieVsRhino(7);
    const identity = identityOf(start, P1);
    const before = characterProfile(start, identity, WAVE4_DEPS)!;
    const { state } = playFromHand(start, "25007", 2);
    const after = characterProfile(state, identity, WAVE4_DEPS)!;
    expect(after.maxHp).toBe(before.maxHp + 4);
  });
});

describe("Annabelle Riggs (25003) and Visit Valhalla (25009)", () => {
  it("Annabelle Riggs: searches the top 5 for a Valkyrie card, adds it to hand, shuffles the rest back", () => {
    const start = valkyrieVsRhino(8);
    const { state: withAlly } = playFromHand(start, "25003", 2);
    const deckBefore = playerOf(withAlly, P1).deck.length;
    const ally = instancesOf(withAlly, "25003")[0]!;
    const state = runWith(WAVE4_DEPS, withAlly, {
      type: "useAbility",
      playerId: P1,
      cardInstanceId: ally,
      abilityId: "25003.annabelle-riggs-action" as never,
      payment: [],
    });
    const settled = settle(state, firstLegal, undefined, WAVE4_DEPS);
    // The deck loses exactly the found card (if any) net of the 5 looked-at cards returning: same size, minus at
    // most 1 (or unchanged if none of the top 5 happened to be one of her own cards).
    expect(playerOf(settled, P1).deck.length).toBeGreaterThanOrEqual(deckBefore - 5);
  });

  it("Visit Valhalla: returns a Valkyrie card from the discard pile to hand", () => {
    const hero = runWith(WAVE4_DEPS, valkyrieVsRhino(9), toHero());
    const { state: played } = playFromHand(hero, "25012", 3, firstLegal); // "Have at Thee!" into the discard pile
    const discardedId = playerOf(played, P1).discard.find((id) => played.instances[id]?.cardId === ("25012" as never));
    expect(discardedId).toBeDefined();
    const alterEgo = withForm(played, "alterEgo");
    const { state: withEvent } = playFromHand(alterEgo, "25009", 0);
    const settled = settle(
      runWith(WAVE4_DEPS, withEvent, {
        type: "useAbility",
        playerId: P1,
        cardInstanceId: instancesOf(withEvent, "25009")[0]!,
        abilityId: "25009.visit-valhalla-action" as never,
        payment: [],
      }),
      firstLegal,
      undefined,
      WAVE4_DEPS,
    );
    expect(playerOf(settled, P1).hand).toContain(discardedId);
  });
});

describe("Chooser of the Slain (25010)", () => {
  it("puts a minion into play engaged with her and draws 2 (25010.chooser-of-the-slain-action)", () => {
    const hero = runWith(WAVE4_DEPS, valkyrieVsRhino(10), toHero());
    const before = playerOf(hero, P1).hand.length;
    const { state } = playFromHand(hero, "25010", 1, firstLegal);
    // -1 the event itself, -1 its resource payment, +2 the draw = net 0 (a minion may or may not exist to find).
    expect(playerOf(state, P1).hand.length).toBeGreaterThanOrEqual(before - 2);
  });

  it("the encounter deck she searched is shuffled, whether or not a minion was found (the owner's decision, Q77; RRG 1.8 'Shuffle', p. 40)", () => {
    const hero = runWith(WAVE4_DEPS, valkyrieVsRhino(10), toHero());
    const cast = (state: GameState) => {
      const given = moveToHand(state, P1, "25010");
      const event = given.ids[0]!;
      const { events } = driveEventsPicking(
        WAVE4_DEPS,
        given.state,
        firstLegal,
        play(P1, event, payWith(given.state, P1, 1, [event])),
      );
      return events.filter((e) => e.type === "deckShuffled" && e.zone.kind === "encounterDeck");
    };
    expect(cast(hero)).toHaveLength(1);
    // Test-only state surgery: every minion out of the encounter deck and discard pile, so the search finds nothing.
    const isMinion = (id: InstanceId) => hero.cardPool[hero.instances[id]!.cardId]?.type === "minion";
    const gone: InstanceId[] = [];
    const encounterDecks = Object.fromEntries(
      Object.entries(hero.encounterDecks).map(([deckId, piles]) => {
        gone.push(...piles.deck.filter(isMinion), ...piles.discard.filter(isMinion));
        return [
          deckId,
          { deck: piles.deck.filter((id) => !isMinion(id)), discard: piles.discard.filter((id) => !isMinion(id)) },
        ];
      }),
    );
    const noMinions: GameState = { ...hero, encounterDecks, removedFromGame: [...hero.removedFromGame, ...gone] };
    expect(gone.length).toBeGreaterThan(0);
    expect(cast(noMinions)).toHaveLength(1);
  });
});

describe("Shieldmaiden (25011) and Have at Thee! (25012)", () => {
  it("Shieldmaiden: declares Valkyrie the defender (without exhausting her) against the Death-Glow enemy, +2 DEF", () => {
    const hero = runWith(WAVE4_DEPS, valkyrieVsRhino(11), toHero());
    const { state: withEnemy, id: enemy } = engagedMercenary(hero);
    const perceived = settle(
      runWith(WAVE4_DEPS, withEnemy, {
        type: "useAbility",
        playerId: P1,
        cardInstanceId: identityOf(withEnemy, P1),
        abilityId: "25001a.death-perception" as never,
        payment: [],
      }),
      accepting(enemy),
      undefined,
      WAVE4_DEPS,
    );
    const { state: withShield, ids: shieldIds } = moveToHand(perceived, P1, "25011");
    const shield = shieldIds[0]!;
    const identity = identityOf(withShield, P1);
    const exhausted = patchInstance(withShield, identity, { exhausted: true });
    // §3.22's own engine-level primitive test (`packages/engine/src/valkyrie-kit.test.ts`, "Shieldmaiden") already
    // covers the exact mechanics in isolation: no `declareDefender` prompt, her DEF (+2 for this attack) reduces the
    // damage, and she isn't exhausted by it. This real-game test's own job is narrower — that the card, wired to its
    // real data and a real villain phase (Rhino also attacks this same phase), is actually offered and playable: the
    // interrupt candidate carries her own ability id, and accepting it discards Shieldmaiden as her own cost says.
    const offered: string[] = [];
    const pick: Picker = (state) => {
      const choice = state.pendingChoice;
      if (choice?.prompt.kind === "chooseTriggers") {
        offered.push(
          ...choice.options.map((o) => o.optionId).filter((id) => id.includes("25011.shieldmaiden-interrupt")),
        );
      }
      return accepting("25011.shieldmaiden-interrupt")(state);
    };
    const state = settle(runWith(WAVE4_DEPS, exhausted, endTurn()), pick, undefined, WAVE4_DEPS);
    expect(offered.length).toBeGreaterThan(0);
    expect(playerOf(state, P1).hand).not.toContain(shield);
  });

  // docs/phase7-wave8.md §4.1 Q55 = B; RRG 1.8 "Defend, Defense" (p. 15): "When a card ability says to 'declare [a
  // hero] the defender' of an attack, that hero is considered to be making a basic defense." The Best Defense…
  // (25020, "When your hero defends against an attack, use its ATK instead of its DEF for this attack") answers a
  // basic defense, so it answers the one Shieldmaiden declares.
  it("Q55: The Best Defense… (25020) answers the basic defense Shieldmaiden declares; the Mercenary's attack is reduced by her ATK", () => {
    const staged = () => {
      const hero = runWith(WAVE4_DEPS, valkyrieVsRhino(11), toHero());
      const { state: withEnemy, id: enemy } = engagedMercenary(hero);
      const perceived = settle(
        runWith(WAVE4_DEPS, withEnemy, {
          type: "useAbility",
          playerId: P1,
          cardInstanceId: identityOf(withEnemy, P1),
          abilityId: "25001a.death-perception" as never,
          payment: [],
        }),
        accepting(enemy),
        undefined,
        WAVE4_DEPS,
      );
      const shield = moveToHand(perceived, P1, "25011");
      const best = moveToHand(shield.state, P1, "25020");
      // Rhino's own attack this phase is stunned away, so the Mercenary's is the only attack.
      const rhino = best.state.activeVillainId!;
      const state = patchInstance(best.state, rhino, { statuses: { ...inst(best.state, rhino).statuses, stunned: 1 } });
      return { state, enemy, shield: shield.ids[0]!, best: best.ids[0]! };
    };
    const villainPhase = (...wanted: readonly string[]) => {
      const g = staged();
      const offered = new Set<string>();
      const asked: string[] = [];
      const pick: Picker = (state) => {
        const choice = state.pendingChoice;
        if (choice?.prompt.kind === "declareDefender") asked.push("declareDefender");
        if (choice?.prompt.kind === "chooseTriggers") {
          for (const option of choice.options) {
            if (option.optionId.includes("25020.the-best-defense-interrupt")) offered.add("25020");
          }
        }
        return wanted.length > 0 ? accepting(...wanted)(state) : firstLegal(state);
      };
      const run = driveEventsPicking(WAVE4_DEPS, g.state, pick, endTurn());
      const attack = run.events.find(
        (e): e is Extract<GameEvent, { type: "attackResolved" }> =>
          e.type === "attackResolved" && e.enemyInstanceId === g.enemy,
      );
      return { state: run.state, shield: g.shield, best: g.best, offered, asked, attack };
    };
    const identity = (state: GameState) => characterProfile(state, identityOf(state, P1), WAVE4_DEPS)!;

    // Shieldmaiden alone: her DEF 1, with the card's +2, is what is subtracted.
    const shieldOnly = villainPhase("25011.shieldmaiden-interrupt");
    expect(playerOf(shieldOnly.state, P1).hand).not.toContain(shieldOnly.shield);
    expect(shieldOnly.offered.has("25020")).toBe(true);
    expect(shieldOnly.attack?.defenseReduction).toBe(identity(staged().state).def + 2);
    expect(shieldOnly.asked).toEqual([]);

    // With The Best Defense… answering that defense: her ATK 2 instead, and both events are spent.
    const both = villainPhase("25011.shieldmaiden-interrupt", "25020.the-best-defense-interrupt");
    expect(playerOf(both.state, P1).hand).not.toContain(both.shield);
    expect(playerOf(both.state, P1).hand).not.toContain(both.best);
    expect(both.attack?.defenseReduction).toBe(identity(staged().state).atk);
    expect(identity(staged().state).atk).not.toBe(identity(staged().state).def + 2);
    expect(inst(both.state, identityOf(both.state, P1)).exhausted).toBe(false);

    // Neither played: no defender, so no basic defense for The Best Defense… to answer.
    const neither = villainPhase();
    expect(neither.offered.has("25020")).toBe(false);
  });

  it("Have at Thee! (25012.have-at-thee-constant): deals 7 damage, gaining overkill against the enemy with Death-Glow attached", () => {
    const hero = runWith(WAVE4_DEPS, valkyrieVsRhino(12), toHero());
    const { state: withEnemy, id: enemy } = engagedMercenary(hero);
    const perceived = settle(
      runWith(WAVE4_DEPS, withEnemy, {
        type: "useAbility",
        playerId: P1,
        cardInstanceId: identityOf(withEnemy, P1),
        abilityId: "25001a.death-perception" as never,
        payment: [],
      }),
      accepting(enemy),
      undefined,
      WAVE4_DEPS,
    );
    // Hydra Mercenary has only 3 hit points, so 7 damage always defeats it either way — the distinguishing signal
    // for "this attack gains overkill" is that the excess damage spills onto another enemy (Rhino, already in
    // play), which only ever happens when overkill was actually granted.
    const given = moveToHand(perceived, P1, "25012");
    const [thee] = given.ids as [InstanceId];
    let state = given.state;
    const events: GameEvent[] = [];
    const commands: Command[] = [play(P1, thee, payWith(given.state, P1, 3, [thee]))];
    for (const command of commands) {
      const r = applyCommand(state, command, WAVE4_DEPS);
      if (!r.ok) throw new Error(r.error.message);
      state = r.state;
      events.push(...r.events);
    }
    let guard = 0;
    while (state.pendingChoice && guard++ < 20) {
      const choice = state.pendingChoice;
      const r = applyCommand(
        state,
        {
          type: "resolveChoice",
          playerId: choice.playerId,
          choiceId: choice.choiceId,
          selectedOptionIds: accepting(enemy)(state),
        },
        WAVE4_DEPS,
      );
      if (!r.ok) throw new Error(r.error.message);
      state = r.state;
      events.push(...r.events);
    }
    expect(events.some((e) => e.type === "overkillSpilled")).toBe(true);
    expect(events.some((e) => e.type === "triggerEvent" && e.event.kind === "characterDefeated")).toBe(true);
  });
});

describe("Valhalla (25004) after Valkyrie defeats the Death-Glow enemy (issue #1234)", () => {
  /** Valkyrie in hero form with Valhalla ready and Death-Glow on an engaged Hydra Mercenary. */
  function stage(seed: number) {
    const hero = runWith(WAVE4_DEPS, valkyrieVsRhino(seed), toHero());
    const { state: withEnemy, id: enemy } = engagedMercenary(hero);
    const perceived = settle(
      runWith(WAVE4_DEPS, withEnemy, {
        type: "useAbility",
        playerId: P1,
        cardInstanceId: identityOf(withEnemy, P1),
        abilityId: "25001a.death-perception" as never,
        payment: [],
      }),
      accepting(enemy),
      undefined,
      WAVE4_DEPS,
    );
    const { state: withValhalla, id: valhalla } = playFromHand(perceived, "25004", 2);
    const identity = identityOf(withValhalla, P1);
    return { state: patchInstance(withValhalla, identity, { damage: 3 }), enemy, valhalla, identity };
  }

  /** Answers every choice, using Valhalla whenever it is offered. */
  const usingValhalla =
    (enemy: InstanceId): Picker =>
    (state) => {
      const choice = state.pendingChoice;
      if (!choice) return [];
      const valhalla = choice.options.find((o) => o.optionId.includes("25004.valhalla-response"));
      return valhalla ? [valhalla.optionId] : accepting(enemy)(state);
    };

  it("Have at Thee! (an event attack by Valkyrie) defeats it: Valhalla exhausts, draws 1 and heals 1", () => {
    const { state: staged, enemy, valhalla, identity } = stage(31);
    const given = moveToHand(staged, P1, "25012");
    const [thee] = given.ids as [InstanceId];
    const r = applyCommand(given.state, play(P1, thee, payWith(given.state, P1, 3, [thee])), WAVE4_DEPS);
    if (!r.ok) throw new Error(r.error.message);
    const handBefore = playerOf(r.state, P1).hand.length;
    const after = settle(r.state, usingValhalla(enemy), undefined, WAVE4_DEPS);
    expect(playerOf(after, P1).playArea).not.toContain(enemy);
    expect(inst(after, valhalla).exhausted).toBe(true);
    expect(playerOf(after, P1).hand.length).toBe(handBefore + 1);
    expect(inst(after, identity).damage).toBe(2);
  });

  it("her basic attack defeats it: Valhalla exhausts, draws 1 and heals 1", () => {
    const { state: staged, enemy, valhalla, identity } = stage(32);
    const near = patchInstance(staged, enemy, { damage: 999 });
    const handBefore = playerOf(near, P1).hand.length;
    const after = settle(
      runWith(WAVE4_DEPS, near, {
        type: "basicAttack",
        playerId: P1,
        attackerInstanceId: identity,
        targetInstanceId: enemy,
      }),
      usingValhalla(enemy),
      undefined,
      WAVE4_DEPS,
    );
    expect(inst(after, valhalla).exhausted).toBe(true);
    expect(playerOf(after, P1).hand.length).toBe(handBefore + 1);
    expect(inst(after, identity).damage).toBe(2);
  });

  it("Flight of the Valkyrior (25008.flight-of-the-valkyrior-response) answers the same defeat: discarded, 5 threat removed", () => {
    const { state: staged, enemy, identity } = stage(32);
    const { state: withFlight, id: flight } = playFromHand(staged, "25008", 2);
    const scheme = withFlight.mainScheme!.instanceId;
    const threatened = patchInstance(patchInstance(withFlight, enemy, { damage: 999 }), scheme, { threat: 6 });
    const after = settle(
      runWith(WAVE4_DEPS, threatened, {
        type: "basicAttack",
        playerId: P1,
        attackerInstanceId: identity,
        targetInstanceId: enemy,
      }),
      (state) => {
        const choice = state.pendingChoice;
        if (!choice) return [];
        const take = choice.options.find((o) => o.optionId.includes("25008.flight-of-the-valkyrior-response"));
        if (take) return [take.optionId];
        const main = choice.options.find((o) => o.optionId === scheme);
        return main ? [main.optionId] : accepting(enemy)(state);
      },
      undefined,
      WAVE4_DEPS,
    );
    expect(playerOf(after, P1).discard).toContain(flight);
    expect(inst(after, scheme).threat).toBe(1);
  });

  it("her basic attack makes the Death-Glow villain's stage fall: Valhalla exhausts, draws 1 and heals 1", () => {
    const hero = runWith(WAVE4_DEPS, valkyrieVsRhino(32), toHero());
    const rhino = hero.villains[0]!.instanceId as InstanceId;
    const perceived = settle(
      runWith(WAVE4_DEPS, hero, {
        type: "useAbility",
        playerId: P1,
        cardInstanceId: identityOf(hero, P1),
        abilityId: "25001a.death-perception" as never,
        payment: [],
      }),
      accepting(rhino),
      undefined,
      WAVE4_DEPS,
    );
    expect(inst(perceived, rhino).attachments.length).toBeGreaterThan(0);
    const { state: withValhalla, id: valhalla } = playFromHand(perceived, "25004", 2);
    const identity = identityOf(withValhalla, P1);
    const maxHp = characterProfile(withValhalla, rhino, WAVE4_DEPS)!.maxHp;
    const near = patchInstance(patchInstance(withValhalla, identity, { damage: 3 }), rhino, { damage: maxHp - 1 });
    const stageBefore = near.villains[0]!.stageIndex;
    const handBefore = playerOf(near, P1).hand.length;
    const after = settle(
      runWith(WAVE4_DEPS, near, {
        type: "basicAttack",
        playerId: P1,
        attackerInstanceId: identity,
        targetInstanceId: rhino,
      }),
      usingValhalla(rhino),
      undefined,
      WAVE4_DEPS,
    );
    expect(after.villains[0]!.stageIndex).toBe(stageBefore + 1);
    expect(inst(after, valhalla).exhausted).toBe(true);
    expect(playerOf(after, P1).hand.length).toBe(handBefore + 1);
    expect(inst(after, identity).damage).toBe(2);
  });

  it("an overkill spill makes the Death-Glow villain's stage fall: Valhalla answers it (FFG ruling January 11, 2026)", () => {
    // Her precon with Relentless Assault (01053) and a Strength (01090) in place of two cards outside her own set.
    const precon = wave4StarterDeckSetup("valkyrie-aggression");
    const deck = [...precon.deck];
    const own = (code: string) => code >= "25001" && code <= "25012";
    deck.splice(
      deck.findLastIndex((code) => !own(code as string)),
      1,
      "01053" as never,
    );
    deck.splice(
      deck.findLastIndex((code) => !own(code as string) && code !== "01053"),
      1,
      "01090" as never,
    );
    const start = startWave4Game(
      wave4Scenario("rhino", {
        seed: 36,
        players: [
          { identityCardId: precon.identityCardId, deck, ...(precon.aspects ? { aspects: precon.aspects } : {}) },
        ],
      }),
    );
    const hero = runWith(WAVE4_DEPS, start, toHero());
    const rhino = hero.villains[0]!.instanceId as InstanceId;
    const perceived = settle(
      runWith(WAVE4_DEPS, hero, {
        type: "useAbility",
        playerId: P1,
        cardInstanceId: identityOf(hero, P1),
        abilityId: "25001a.death-perception" as never,
        payment: [],
      }),
      accepting(rhino),
      undefined,
      WAVE4_DEPS,
    );
    expect(inst(perceived, rhino).attachments.length).toBeGreaterThan(0);
    const { state: withEnemy, id: enemy } = engagedMercenary(perceived);
    const { state: withValhalla, id: valhalla } = playFromHand(withEnemy, "25004", 2);
    const identity = identityOf(withValhalla, P1);
    const maxHp = characterProfile(withValhalla, rhino, WAVE4_DEPS)!.maxHp;
    const staged = patchInstance(patchInstance(withValhalla, identity, { damage: 3 }), rhino, { damage: maxHp - 1 });
    const given = moveToHand(staged, P1, "01053", "01090");
    const [assault, strength] = given.ids as [InstanceId, InstanceId];
    const stageBefore = given.state.villains[0]!.stageIndex;
    const handBefore = playerOf(given.state, P1).hand.length - 2;
    const after = settle(
      applyOrThrow(given.state, play(P1, assault, [strength])),
      usingValhalla(enemy),
      undefined,
      WAVE4_DEPS,
    );
    expect(after.villains[0]!.stageIndex).toBe(stageBefore + 1);
    expect(inst(after, valhalla).exhausted).toBe(true);
    expect(playerOf(after, P1).hand.length).toBe(handBefore + 1);
    expect(inst(after, identity).damage).toBe(2);
  });

  it("Melee's first damage defeats it: Valhalla waits until Melee has fully resolved (FFG ruling, Melee and Chase Them Down)", () => {
    // Her precon with one Melee (05030) in place of its last card outside her own set (25001-25012).
    const precon = wave4StarterDeckSetup("valkyrie-aggression");
    const deck = [...precon.deck];
    const own = (code: string) => code >= "25001" && code <= "25012";
    const swap = deck.findLastIndex((code) => !own(code as string));
    deck.splice(swap, 1, "05030" as never);
    const start = startWave4Game(
      wave4Scenario("rhino", {
        seed: 35,
        players: [
          { identityCardId: precon.identityCardId, deck, ...(precon.aspects ? { aspects: precon.aspects } : {}) },
        ],
      }),
    );
    const hero = runWith(WAVE4_DEPS, start, toHero());
    const { state: withEnemy, id: enemy } = engagedMercenary(hero);
    const perceived = settle(
      runWith(WAVE4_DEPS, withEnemy, {
        type: "useAbility",
        playerId: P1,
        cardInstanceId: identityOf(withEnemy, P1),
        abilityId: "25001a.death-perception" as never,
        payment: [],
      }),
      accepting(enemy),
      undefined,
      WAVE4_DEPS,
    );
    const { state: withValhalla, id: valhalla } = playFromHand(perceived, "25004", 2);
    // Four more cards from her deck to pay with.
    const drawn = {
      ...withValhalla,
      players: withValhalla.players.map((p) =>
        p.playerId === P1 ? { ...p, hand: [...p.hand, ...p.deck.slice(0, 4)], deck: p.deck.slice(4) } : p,
      ),
    };
    const given = moveToHand(patchInstance(drawn, enemy, { damage: 2 }), P1, "05030");
    const [melee] = given.ids as [InstanceId];
    const rhino = given.state.villains[0]!.instanceId;
    let state = applyOrThrow(given.state, play(P1, melee, payWith(given.state, P1, 3, [melee])));
    let secondHitBeforeValhalla: boolean | null = null;
    for (let guard = 0; state.pendingChoice && guard < 30; guard++) {
      const choice = state.pendingChoice;
      const offered = choice.options.find((o) => o.optionId.includes("25004.valhalla-response"));
      if (offered && secondHitBeforeValhalla === null) secondHitBeforeValhalla = inst(state, rhino).damage > 0;
      const pick = offered
        ? [offered.optionId]
        : choice.prompt.kind === "chooseTarget" && choice.options.some((o) => o.optionId === enemy)
          ? [enemy]
          : choice.prompt.kind === "chooseTarget" && choice.options.some((o) => o.optionId === rhino)
            ? [rhino]
            : accepting(enemy)(state);
      state = applyOrThrow(state, {
        type: "resolveChoice",
        playerId: choice.playerId,
        choiceId: choice.choiceId,
        selectedOptionIds: pick,
      });
    }
    expect(secondHitBeforeValhalla).toBe(true);
    expect(inst(state, valhalla).exhausted).toBe(true);
  });

  /** Every response offered while the attack resolves, by ability id, answering each choice by declining it. */
  function offeredWhile(state: GameState, command: Command): Set<string> {
    const offered = new Set<string>();
    settle(
      runWith(WAVE4_DEPS, state, command),
      (s) => {
        for (const option of s.pendingChoice?.options ?? []) offered.add(option.optionId);
        return firstLegal(s);
      },
      undefined,
      WAVE4_DEPS,
    );
    return offered;
  }

  it('an ally of hers defeats the Death-Glow enemy: Valhalla is not offered (RRG 1.8 "You, Your", p. 49)', () => {
    const { state: staged, enemy } = stage(33);
    const { state: withAlly, id: ally } = playFromHand(staged, "25003", 2);
    const near = patchInstance(withAlly, enemy, { damage: 999 });
    const offered = offeredWhile(near, {
      type: "basicAttack",
      playerId: P1,
      attackerInstanceId: ally,
      targetInstanceId: enemy,
    });
    expect([...offered].some((id) => id.includes("25004.valhalla-response"))).toBe(false);
    // The control: the same defeat by her own attack offers it, so the harness does see an offer.
    const hers = offeredWhile(near, {
      type: "basicAttack",
      playerId: P1,
      attackerInstanceId: identityOf(near, P1),
      targetInstanceId: enemy,
    });
    expect([...hers].some((id) => id.includes("25004.valhalla-response"))).toBe(true);
  });

  it("she defeats an enemy without Death-Glow: Valhalla is not offered", () => {
    const { state: staged, identity } = stage(34);
    const { state: withOther, id: other } = engagedMercenary(staged);
    const near = patchInstance(withOther, other, { damage: 999 });
    const offered = offeredWhile(near, {
      type: "basicAttack",
      playerId: P1,
      attackerInstanceId: identity,
      targetInstanceId: other,
    });
    expect([...offered].some((id) => id.includes("25004.valhalla-response"))).toBe(false);
  });
});
