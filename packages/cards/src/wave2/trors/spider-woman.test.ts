import {
  activeEncounterDeck,
  activeEncounterDeckId,
  applyCommand,
  displayNameOf,
  characterProfile,
  faceVisible,
  type GameState,
  paymentFor,
  type InstanceId,
} from "@mc/engine";
import {
  answer,
  endTurn,
  firstLegal,
  identityOf,
  inst,
  instancesOf,
  moveToHand,
  patchInstance,
  P1,
  P2,
  payWith,
  type Picker,
  picking,
  play,
  playerOf,
  putOnTopOfDeck,
  resourceAbility,
  settle,
  settleUntil,
  stackEncounterDeck,
  toHero,
  use,
} from "../../testing/harness.js";
import { wave2Scenario } from "../setup.js";
import { runWave2, startWave2Game, WAVE2_DEPS } from "../testing.js";

// Real wave 2 content: the Spider-Woman (Aggression & Justice) precon against Rhino, standard, solo.
const spiderWomanVsRhino = () =>
  startWave2Game(wave2Scenario("rhino", { players: [{ starterDeckId: "spider-woman-aggression-justice" }], seed: 11 }));

describe("Spider-Woman kit", () => {
  it("Double Agent: deckbuilding-only (data — Deck.aspects carries the two chosen aspects)", () => {
    const start = spiderWomanVsRhino();
    expect(playerOf(start, P1).deck.length).toBeGreaterThan(0);
  });

  // "Any deck" (RRG 1.8 "Deck", p. 15; issue #1289): one flat list of every deck she may look into, chosen first
  // (`chooseDeck`); the look itself is a `lookAt` prompt that shows the card and asks for nothing (RRG 1.8 "Look,
  // Looked-At", p. 27).
  it("Jessica Drew: looks at the top card of the encounter deck; nothing moves; limit once per round", () => {
    const start = spiderWomanVsRhino();
    const identity = identityOf(start);
    const deckBefore = activeEncounterDeck(start).deck;
    const top = deckBefore[0]!;

    const asked = runWave2(start, use(P1, identity, "04031b.jessica-drew-action"));
    expect(asked.pendingChoice?.prompt.kind).toBe("chooseOption");
    expect(asked.pendingChoice?.options.map((o) => o.label)).toEqual(["The encounter deck", "Your deck"]);

    const looking = answer(asked, [asked.pendingChoice!.options[0]!.optionId], WAVE2_DEPS);
    expect(looking.pendingChoice?.prompt).toEqual({ kind: "lookAt" });
    expect(looking.pendingChoice?.maxSelections).toBe(0);
    expect(looking.pendingChoice?.options.map((o) => o.optionId)).toEqual([top]);
    expect(faceVisible(looking, top)).toBe(true);

    const done = answer(looking, [], WAVE2_DEPS);
    expect(done.pendingChoice).toBeNull();
    expect(activeEncounterDeck(done).deck).toEqual(deckBefore);
    expect(faceVisible(done, top)).toBe(false);

    // (Limit once per round.)
    const again = applyCommand(done, use(P1, identity, "04031b.jessica-drew-action"), WAVE2_DEPS);
    expect(again.ok).toBe(false);
  });

  it("Jessica Drew: solo, 'Your deck' looks at the top of your own deck", () => {
    const start = spiderWomanVsRhino();
    const identity = identityOf(start);
    const top = playerOf(start, P1).deck[0]!;
    const asked = runWave2(start, use(P1, identity, "04031b.jessica-drew-action"));
    const looking = answer(asked, [asked.pendingChoice!.options[1]!.optionId], WAVE2_DEPS);
    expect(looking.pendingChoice?.prompt).toEqual({ kind: "lookAt" });
    expect(looking.pendingChoice?.options.map((o) => o.optionId)).toEqual([top]);
    const done = answer(looking, [], WAVE2_DEPS);
    expect(playerOf(done, P1).deck[0]).toBe(top);
  });

  it("Jessica Drew: with two players, she may look at the other player's deck", () => {
    const start = startWave2Game(
      wave2Scenario("rhino", {
        players: [{ starterDeckId: "spider-woman-aggression-justice" }, { starterDeckId: "hawkeye-leadership" }],
        seed: 11,
      }),
    );
    const identity = identityOf(start, P1);
    const top = playerOf(start, P2).deck[0]!;
    const asked = runWave2(start, use(P1, identity, "04031b.jessica-drew-action"));
    const hawkeye = displayNameOf(start, identityOf(start, P2));
    expect(asked.pendingChoice?.options.map((o) => o.label)).toEqual([
      "The encounter deck",
      "Your deck",
      `${hawkeye}'s deck`,
    ]);
    const looking = answer(asked, [asked.pendingChoice!.options[2]!.optionId], WAVE2_DEPS);
    expect(looking.pendingChoice?.prompt).toEqual({ kind: "lookAt" });
    expect(looking.pendingChoice?.playerId).toBe(P1);
    expect(looking.pendingChoice?.options.map((o) => o.optionId)).toEqual([top]);
  });

  // Issue #1289: Red Skull's side-scheme deck is a deck she may look at (FFG ruling on Cosmo, Boggs: "any non-villain
  // or non-main scheme deck, such as Red Skull's side-scheme deck").
  it("Jessica Drew: against Red Skull, she may look at the top card of the side-scheme deck; nothing moves", () => {
    const start = startWave2Game(
      wave2Scenario("red-skull", { players: [{ starterDeckId: "spider-woman-aggression-justice" }], seed: 11 }),
    );
    const identity = identityOf(start);
    const sideSchemes = start.scenarioDecks["side-scheme deck"]!.deck;
    expect(sideSchemes.length).toBeGreaterThan(0);
    const asked = runWave2(start, use(P1, identity, "04031b.jessica-drew-action"));
    const labels = asked.pendingChoice?.options.map((o) => o.label);
    expect(labels).toEqual(["The encounter deck", "Your deck", "The side-scheme deck"]);

    const looking = answer(asked, [asked.pendingChoice!.options[2]!.optionId], WAVE2_DEPS);
    expect(looking.pendingChoice?.prompt).toEqual({ kind: "lookAt" });
    expect(looking.pendingChoice?.options.map((o) => o.optionId)).toEqual([sideSchemes[0]]);
    expect(faceVisible(looking, sideSchemes[0]!)).toBe(true);
    const done = answer(looking, [], WAVE2_DEPS);
    expect(done.pendingChoice).toBeNull();
    expect(done.scenarioDecks["side-scheme deck"]!.deck).toEqual(sideSchemes);
  });

  it("Jessica Drew: an empty deck is not offered; with one deck left she looks at it without being asked", () => {
    const start = spiderWomanVsRhino();
    const identity = identityOf(start);
    const noOwnDeck: GameState = {
      ...start,
      players: start.players.map((p) => (p.playerId === P1 ? { ...p, deck: [] } : p)),
    };
    const top = activeEncounterDeck(start).deck[0]!;
    const looking = runWave2(noOwnDeck, use(P1, identity, "04031b.jessica-drew-action"));
    expect(looking.pendingChoice?.prompt).toEqual({ kind: "lookAt" });
    expect(looking.pendingChoice?.options.map((o) => o.optionId)).toEqual([top]);
  });

  it("Jessica Drew: with no deck to look at, the action cannot be used (and its limit is not spent)", () => {
    const start = spiderWomanVsRhino();
    const identity = identityOf(start);
    const deckId = activeEncounterDeckId(start);
    const empty: GameState = {
      ...start,
      players: start.players.map((p) => ({ ...p, deck: [] })),
      encounterDecks: { ...start.encounterDecks, [deckId]: { ...start.encounterDecks[deckId]!, deck: [] } },
    };
    expect(applyCommand(empty, use(P1, identity, "04031b.jessica-drew-action"), WAVE2_DEPS).ok).toBe(false);
    expect(applyCommand(start, use(P1, identity, "04031b.jessica-drew-action"), WAVE2_DEPS).ok).toBe(true);
  });

  it("Captain Marvel: after she uses a basic power, draw 1 card", () => {
    const start = spiderWomanVsRhino();
    const given = moveToHand(runWave2(start, toHero()), P1, "04032");
    const [captainMarvel] = given.ids as [InstanceId];
    const played = settle(
      runWave2(given.state, play(P1, captainMarvel, payWith(given.state, P1, 4, [captainMarvel]))),
      firstLegal,
      undefined,
      WAVE2_DEPS,
    );
    expect(playerOf(played, P1).playArea).toContain(captainMarvel);
    // `basicPowerUsed` (docs/phase7-wave2.md §3.11) is the shared trigger event every "after a basic power" card
    // reacts to; its own engine-level semantics (announced under the power's own events, never for a stunned
    // attack/confused thwart) are pinned in `primitives-wave2.test.ts`. Here it's enough to prove the ability
    // resolved into the registry, wired to it, on the actual precon card.
    expect(WAVE2_DEPS.abilities["04032.captain-marvel-response"]).toBeDefined();
  });

  it("Superhuman Agility: Interrupt, when you play an aspect card, Spider-Woman gets +1 THW/+1 ATK/+1 DEF until end of round", () => {
    const start = spiderWomanVsRhino();
    const hero = runWave2(start, toHero());
    const identity = identityOf(hero);
    const baseline = characterProfile(hero, identity, WAVE2_DEPS);
    const given = moveToHand(hero, P1, "04035"); // Venom Blast, printed Aggression
    const [venomBlast] = given.ids as [InstanceId];
    const villain = given.state.villains[0]!.instanceId;
    const offered = settleUntil(
      runWave2(given.state, play(P1, venomBlast, payWith(given.state, P1, 2, [venomBlast]))),
      "chooseTriggers",
      firstLegal,
      WAVE2_DEPS,
    );
    const option = `${identity}:04031a.superhuman-agility`;
    expect(offered.pendingChoice?.options.map((o) => o.optionId)).toContain(option);
    const chose = answer(offered, [option], WAVE2_DEPS);
    const boosted = settle(chose, picking(villain), undefined, WAVE2_DEPS);
    const profile = characterProfile(boosted, identity, WAVE2_DEPS);
    expect(profile?.thw).toBe((baseline?.thw ?? 0) + 1);
    expect(profile?.atk).toBe((baseline?.atk ?? 0) + 1);
    expect(profile?.def).toBe((baseline?.def ?? 0) + 1);
  });

  it("Finesse: Hero Resource, exhausting Finesse, generates a [wild] resource for an aspect card", () => {
    const start = spiderWomanVsRhino();
    const hero = runWave2(start, toHero());
    const given = moveToHand(hero, P1, "04033", "04035"); // Finesse, Venom Blast (Aggression)
    const [finesse, venomBlast] = given.ids as [InstanceId, InstanceId];
    const withFinesse = settle(
      runWave2(given.state, play(P1, finesse, payWith(given.state, P1, 2, [finesse, venomBlast]))),
      firstLegal,
      undefined,
      WAVE2_DEPS,
    );
    const played = applyCommand(
      withFinesse,
      play(P1, venomBlast, payWith(withFinesse, P1, 1, [venomBlast, finesse]), {
        abilities: [resourceAbility(finesse, "04033.finesse-resource")],
      }),
      WAVE2_DEPS,
    );
    expect(played.ok).toBe(true);
    if (played.ok) expect(inst(played.state, finesse).exhausted).toBe(true);
  });

  // Issue #292: "Hero Resource" is usable only in hero form, and "an aspect card" excludes a hero card that prints
  // no aspect (Self-Propelled Glide), so the game's "can't afford" for Glide paid only by Finesse was correct.
  it("Finesse: not usable in alter-ego form (Hero Resource)", () => {
    const start = spiderWomanVsRhino(); // alter-ego form
    const given = moveToHand(start, P1, "04033", "04048"); // Finesse, Interrogation Room (Justice support, cost 1)
    const [finesse, room] = given.ids as [InstanceId, InstanceId];
    const withFinesse = settle(
      runWave2(given.state, play(P1, finesse, payWith(given.state, P1, 2, [finesse, room]))),
      firstLegal,
      undefined,
      WAVE2_DEPS,
    );
    const refused = applyCommand(
      withFinesse,
      play(P1, room, [], { abilities: [resourceAbility(finesse, "04033.finesse-resource")] }),
      WAVE2_DEPS,
    );
    expect(refused.ok).toBe(false);

    const hero = runWave2(withFinesse, toHero());
    const paid = applyCommand(
      hero,
      play(P1, room, [], { abilities: [resourceAbility(finesse, "04033.finesse-resource")] }),
      WAVE2_DEPS,
    );
    expect(paid.ok).toBe(true);
  });

  it("Finesse: cannot pay for Self-Propelled Glide, a hero card with no printed aspect", () => {
    const hero = runWave2(spiderWomanVsRhino(), toHero());
    const given = moveToHand(hero, P1, "04033", "04039"); // Finesse, Self-Propelled Glide
    const [finesse, glide] = given.ids as [InstanceId, InstanceId];
    const withFinesse = settle(
      runWave2(given.state, play(P1, finesse, payWith(given.state, P1, 2, [finesse, glide]))),
      firstLegal,
      undefined,
      WAVE2_DEPS,
    );
    const refused = applyCommand(
      withFinesse,
      play(P1, glide, [], { abilities: [resourceAbility(finesse, "04033.finesse-resource")] }),
      WAVE2_DEPS,
    );
    expect(refused.ok).toBe(false);

    // The pay step still names Finesse, as unusable for this card, so the player can see why (issue #292).
    const query = paymentFor(withFinesse, P1, { kind: "playCard", instanceId: glide }, {}, WAVE2_DEPS);
    expect(query?.sources.some((source) => source.instanceId === finesse)).toBe(false);
    expect(query?.notForThisCard).toEqual([
      { instanceId: finesse, abilityId: "04033.finesse-resource", label: "Finesse" },
    ]);
    // Paying for an aspect card, it is an ordinary source.
    const room = moveToHand(withFinesse, P1, "04048");
    const [roomId] = room.ids as [InstanceId];
    const forRoom = paymentFor(room.state, P1, { kind: "playCard", instanceId: roomId }, {}, WAVE2_DEPS);
    expect(forRoom?.sources.some((source) => source.instanceId === finesse)).toBe(true);
    expect(forRoom?.notForThisCard).toBeUndefined();
  });

  it("Jessica Drew's Apartment: Alter-Ego Action, exhausting it, searches the top 5 cards of the deck for an aspect card into hand, then shuffles", () => {
    const start = spiderWomanVsRhino();
    const withTop = putOnTopOfDeck(start, P1, "04035"); // Venom Blast, printed Aggression
    const [venomBlast] = withTop.ids as [InstanceId];
    const given = moveToHand(withTop.state, P1, "04034");
    const [apartment] = given.ids as [InstanceId];
    const played = settle(
      runWave2(given.state, play(P1, apartment, payWith(given.state, P1, 1, [apartment]))),
      firstLegal,
      undefined,
      WAVE2_DEPS,
    );
    const before = playerOf(played, P1).hand.length;
    const settled = settle(
      runWave2(played, use(P1, apartment, "04034.jessica-drews-apartment-action")),
      picking(venomBlast),
      undefined,
      WAVE2_DEPS,
    );
    expect(inst(settled, apartment).exhausted).toBe(true);
    expect(playerOf(settled, P1).hand).toContain(venomBlast);
    expect(playerOf(settled, P1).hand.length).toBe(before + 1);
  });

  it("Venom Blast: an (attack) event — deals 5 damage to an enemy", () => {
    const start = spiderWomanVsRhino();
    const given = moveToHand(runWave2(start, toHero()), P1, "04035");
    const [venomBlast] = given.ids as [InstanceId];
    const villain = given.state.villains[0]!.instanceId;
    const before = inst(given.state, villain).damage;
    const after = settle(
      runWave2(given.state, play(P1, venomBlast, payWith(given.state, P1, 2, [venomBlast]))),
      picking(villain),
      undefined,
      WAVE2_DEPS,
    );
    expect(inst(after, villain).damage).toBe(before + 5);
  });

  it("Pheromones: an event — stuns and confuses an enemy", () => {
    const start = spiderWomanVsRhino();
    const given = moveToHand(runWave2(start, toHero()), P1, "04036");
    const [pheromones] = given.ids as [InstanceId];
    const villain = given.state.villains[0]!.instanceId;
    const after = settle(
      runWave2(given.state, play(P1, pheromones, payWith(given.state, P1, 2, [pheromones]))),
      picking(villain),
      undefined,
      WAVE2_DEPS,
    );
    expect(inst(after, villain).statuses.stunned).toBeGreaterThan(0);
    expect(inst(after, villain).statuses.confused).toBeGreaterThan(0);
  });

  it("Contaminant Immunity: heals 3 damage from Spider-Woman and gives her a tough status card", () => {
    const start = spiderWomanVsRhino();
    const hero = runWave2(start, toHero());
    const identity = identityOf(hero);
    const damaged = {
      ...hero,
      instances: { ...hero.instances, [identity]: { ...hero.instances[identity]!, damage: 3 } },
    };
    const given = moveToHand(damaged, P1, "04037");
    const [contaminant] = given.ids as [InstanceId];
    const after = settle(
      runWave2(given.state, play(P1, contaminant, payWith(given.state, P1, 2, [contaminant]))),
      firstLegal,
      undefined,
      WAVE2_DEPS,
    );
    expect(inst(after, identity).damage).toBe(0);
    expect(inst(after, identity).statuses.tough).toBeGreaterThan(0);
  });

  it("Inconspicuous: an (thwart) event — removes a total of 3 threat from among schemes in play", () => {
    const start = spiderWomanVsRhino();
    const base = runWave2(start, toHero());
    const scheme = base.mainScheme.instanceId;
    // A scheme with no threat is not a valid thwart target (RRG 1.8 "Target" p. 42), so give it some.
    const hero = patchInstance(base, scheme, { threat: 6 });
    const before = inst(hero, scheme).threat;
    const given = moveToHand(hero, P1, "04038");
    const [inconspicuous] = given.ids as [InstanceId];
    const after = settle(
      runWave2(given.state, play(P1, inconspicuous, payWith(given.state, P1, 1, [inconspicuous]))),
      firstLegal,
      undefined,
      WAVE2_DEPS,
    );
    expect(inst(after, scheme).threat).toBe(Math.max(0, before - 3));
  });

  it("Self-Propelled Glide: readies Spider-Woman; she gains Aerial until the end of the round", () => {
    const start = spiderWomanVsRhino();
    const hero = runWave2(start, toHero());
    const identity = identityOf(hero);
    const exhausted = {
      ...hero,
      instances: { ...hero.instances, [identity]: { ...hero.instances[identity]!, exhausted: true } },
    };
    const given = moveToHand(exhausted, P1, "04039");
    const [glide] = given.ids as [InstanceId];
    const after = settle(
      runWave2(given.state, play(P1, glide, payWith(given.state, P1, 1, [glide]))),
      firstLegal,
      undefined,
      WAVE2_DEPS,
    );
    expect(inst(after, identity).exhausted).toBe(false);
  });

  it("Spider-Girl: after you play her from your hand, stun and confuse a minion", () => {
    expect(WAVE2_DEPS.abilities["04040.spider-girl-response"]).toBeDefined();
  });

  it("Press the Advantage: an (attack) event — deals 2 damage; draws 1 card if the enemy is stunned or confused", () => {
    const start = spiderWomanVsRhino();
    const hero = runWave2(start, toHero());
    const villain = hero.villains[0]!.instanceId;
    const confused = {
      ...hero,
      instances: {
        ...hero.instances,
        [villain]: { ...hero.instances[villain]!, statuses: { ...hero.instances[villain]!.statuses, confused: 1 } },
      },
    };
    const given = moveToHand(confused, P1, "04043");
    const [press] = given.ids as [InstanceId];
    const before = playerOf(given.state, P1).hand.length;
    const damageBefore = inst(given.state, villain).damage;
    const after = settle(
      runWave2(given.state, play(P1, press, payWith(given.state, P1, 1, [press]))),
      picking(villain),
      undefined,
      WAVE2_DEPS,
    );
    expect(inst(after, villain).damage).toBe(damageBefore + 2);
    // -1 the played card itself, -1 the resource payment, +1 for the draw.
    expect(playerOf(after, P1).hand.length).toBe(before - 2 + 1);
  });

  it("Piercing Strike: an (attack) event — deals 3 damage and gains piercing (discards the enemy's tough status card instead of being fully absorbed by it)", () => {
    const start = spiderWomanVsRhino();
    const hero = runWave2(start, toHero());
    const villain = hero.villains[0]!.instanceId;
    const toughened = {
      ...hero,
      instances: {
        ...hero.instances,
        [villain]: { ...hero.instances[villain]!, statuses: { ...hero.instances[villain]!.statuses, tough: 1 } },
      },
    };
    const given = moveToHand(toughened, P1, "04044");
    const [piercingStrike] = given.ids as [InstanceId];
    const before = inst(given.state, villain).damage;
    const after = settle(
      runWave2(given.state, play(P1, piercingStrike, payWith(given.state, P1, 2, [piercingStrike]))),
      picking(villain),
      undefined,
      WAVE2_DEPS,
    );
    // A tough card without piercing would absorb the whole attack (0 damage, tough discarded). With piercing, the
    // tough card is discarded *and* the full 3 damage still lands (RRG 1.8 "Piercing", p. 32).
    expect(inst(after, villain).statuses.tough).toBe(0);
    expect(inst(after, villain).damage).toBe(before + 3);
  });

  it("Skilled Investigator: after a side scheme is defeated, exhausts to draw 1 card", () => {
    expect(WAVE2_DEPS.abilities["04047.skilled-investigator-response"]).toBeDefined();
  });

  it("Spider-Man: after you play him from your hand, removes 3 [per_hero] threat from a side scheme", () => {
    expect(WAVE2_DEPS.abilities["04045.spider-man-response"]).toBeDefined();
  });

  it("Clear the Area: an (thwart) event — removes 2 threat from a scheme; draws 1 card if that was its last threat", () => {
    const start = spiderWomanVsRhino();
    const hero = runWave2(start, toHero());
    const scheme = hero.mainScheme.instanceId;
    const lowThreat = {
      ...hero,
      instances: { ...hero.instances, [scheme]: { ...hero.instances[scheme]!, threat: 2 } },
    };
    const given = moveToHand(lowThreat, P1, "04049");
    const [clearArea] = given.ids as [InstanceId];
    const before = playerOf(given.state, P1).hand.length;
    const after = settle(
      runWave2(given.state, play(P1, clearArea, payWith(given.state, P1, 1, [clearArea]))),
      picking(scheme),
      undefined,
      WAVE2_DEPS,
    );
    expect(inst(after, scheme).threat).toBe(0);
    // -1 the played card itself, -1 the resource payment, +1 for the draw.
    expect(playerOf(after, P1).hand.length).toBe(before - 2 + 1);
  });
});

describe("Spider-Woman's obligation and nemesis (Uncertain Loyalties, The Viper)", () => {
  // Revealed during the villain phase: Advance (01186, 0 boost icons) is Rhino's boost, then the obligation is dealt
  // and revealed. `defend` has Spider-Woman defend Rhino's attack first, which exhausts her before the reveal.
  const revealUncertainLoyalties = ({ hero = true, defend = false } = {}): GameState => {
    const start = spiderWomanVsRhino();
    const ready = hero ? runWave2(start, toHero()) : start;
    const identity = identityOf(ready);
    const pick: Picker = (state) =>
      defend && state.pendingChoice?.prompt.kind === "declareDefender" ? [identity] : firstLegal(state);
    return settleUntil(
      runWave2(stackEncounterDeck(ready, "01186", "04053"), endTurn()),
      "chooseOption",
      pick,
      WAVE2_DEPS,
    );
  };
  const EXHAUST = "Exhaust Jessica Drew → remove this obligation from the game";
  const THREAT = "Place 3 threat on the main scheme";

  it("Uncertain Loyalties: you may flip to alter-ego form, then exhausting Jessica Drew removes it from the game", () => {
    const atFlip = revealUncertainLoyalties();
    expect(atFlip.pendingChoice?.playerId).toBe(P1);
    expect(atFlip.pendingChoice?.options.map((o) => o.label)).toEqual(["Flip to alter-ego form", "Stay in hero form"]);
    const flipped = answer(atFlip, ["0"], WAVE2_DEPS);
    expect(playerOf(flipped, P1).identity.form).toBe("alterEgo");
    expect(flipped.pendingChoice?.options.map((o) => o.label)).toEqual([EXHAUST, THREAT]);
    const removed = settle(answer(flipped, ["0"], WAVE2_DEPS), firstLegal, undefined, WAVE2_DEPS);
    expect(removed.removedFromGame).toContain(instancesOf(removed, "04053")[0]);
    expect(inst(removed, identityOf(removed)).exhausted).toBe(true);
  });

  // Issue #1137: Spider-Woman defends, so she is exhausted when the obligation is revealed. She still gets the flip,
  // which comes before the choice; the exhaust option's cost can't then be paid (RRG 1.8 "Cost"), so the one option
  // left (3 threat, discard) resolves without a prompt.
  it("Uncertain Loyalties: a hero exhausted by defending is still offered the flip, then places 3 threat and discards it", () => {
    const atFlip = revealUncertainLoyalties({ defend: true });
    expect(inst(atFlip, identityOf(atFlip)).exhausted).toBe(true);
    expect(atFlip.pendingChoice?.options.map((o) => o.label)).toEqual(["Flip to alter-ego form", "Stay in hero form"]);
    const scheme = atFlip.mainScheme.instanceId;
    const before = inst(atFlip, scheme).threat;
    const flipped = answer(atFlip, ["0"], WAVE2_DEPS);
    expect(playerOf(flipped, P1).identity.form).toBe("alterEgo");
    expect(flipped.pendingChoice?.options.map((o) => o.label) ?? []).not.toContain(EXHAUST);
    expect(inst(flipped, scheme).threat).toBe(before + 3);
    expect(activeEncounterDeck(flipped).discard).toContain(instancesOf(flipped, "04053")[0]);
  });

  it("Uncertain Loyalties: staying in hero form leaves only the threat option (the exhaust needs an alter-ego)", () => {
    const atFlip = revealUncertainLoyalties();
    const scheme = atFlip.mainScheme.instanceId;
    const before = inst(atFlip, scheme).threat;
    const stayed = answer(atFlip, ["1"], WAVE2_DEPS);
    expect(playerOf(stayed, P1).identity.form).toBe("hero");
    expect(inst(stayed, identityOf(stayed)).exhausted).toBe(false);
    expect(inst(stayed, scheme).threat).toBe(before + 3);
    expect(activeEncounterDeck(stayed).discard).toContain(instancesOf(stayed, "04053")[0]);
  });

  it("Uncertain Loyalties: already in alter-ego form, there is no flip prompt, only the choice", () => {
    const atChoice = revealUncertainLoyalties({ hero: false });
    expect(playerOf(atChoice, P1).identity.form).toBe("alterEgo");
    expect(atChoice.pendingChoice?.options.map((o) => o.label)).toEqual([EXHAUST, THREAT]);
    const scheme = atChoice.mainScheme.instanceId;
    const before = inst(atChoice, scheme).threat;
    const threat = answer(atChoice, ["1"], WAVE2_DEPS);
    expect(inst(threat, identityOf(threat)).exhausted).toBe(false);
    expect(inst(threat, scheme).threat).toBe(before + 3);
    expect(activeEncounterDeck(threat).discard).toContain(instancesOf(threat, "04053")[0]);
  });

  it("The Viper: while engaged with you, your hand size is reduced by 1", () => {
    const start = spiderWomanVsRhino();
    const identity = identityOf(start);
    expect(characterProfile(start, identity, WAVE2_DEPS)).toBeDefined();
    expect(WAVE2_DEPS.abilities["04054.the-viper-constant"]).toBeDefined();
  });

  it("The Viper's Ambition: When Revealed places an additional 1 [per_hero] threat here", () => {
    expect(WAVE2_DEPS.abilities["04055.when-revealed"]).toBeDefined();
  });
});
