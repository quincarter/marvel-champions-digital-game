import { PLAYABLE_DEPS } from "@mc/cards";
import {
  activeEncounterDeck,
  activeEncounterDeckId,
  applyCommand,
  characterProfile,
  createGame,
  keywordsOf,
  traitsOf,
  playerId,
  type CardInstance,
  type Command,
  type EngineDeps,
  type GameEvent,
  type GameState,
  type InstanceId,
} from "@mc/engine";
import { gameDepsWithPack, scenarioWithPacks } from "./game.js";
import { builtCommunityPack } from "./fixtures/community-pack.js";

/**
 * Rulings of the Mephisto pack (content-packs/community/mephisto-nep), staged on the real engine: each test sets up a
 * situation by state surgery (a card relabeled at the top of the encounter deck, damage on a character) and then runs
 * the card's own scripted ability. The pack is built from its source folder like any pack, so these run on what a client
 * installs.
 */
const P = "x.mephisto-nep.";
const P1 = playerId("p1");

// Built once for the run and shared with community-packs.test.ts (./fixtures/community-pack.ts).
const { pack } = await builtCommunityPack("mephisto-nep");
const deps: EngineDeps = gameDepsWithPack(PLAYABLE_DEPS, pack);

const patch = (state: GameState, id: InstanceId, change: Partial<CardInstance>): GameState => ({
  ...state,
  instances: { ...state.instances, [id]: { ...state.instances[id]!, ...change } },
});

/** Answers every prompt with the first legal option, and takes an option whose id contains one of `wanted` when offered. */
const takes =
  (...wanted: readonly string[]) =>
  (s: GameState): readonly string[] => {
    const c = s.pendingChoice!;
    if (c.prompt.kind === "declareDefender") return ["decline"];
    const hit = c.options.find((o) => wanted.some((w) => o.optionId.includes(w) || JSON.stringify(o).includes(w)));
    return hit ? [hit.optionId] : c.options.slice(0, c.minSelections).map((o) => o.optionId);
  };

/** Applies a command and answers every prompt with `pick`, collecting the events. */
function drive(
  state: GameState,
  command: Command | null,
  pick: (s: GameState) => readonly string[] = takes(),
  stop: (s: GameState) => boolean = () => false,
): { readonly state: GameState; readonly events: readonly GameEvent[] } {
  const events: GameEvent[] = [];
  let current = state;
  if (command) {
    const first = applyCommand(current, command, deps);
    if (!first.ok) throw new Error(`${command.type} rejected: ${first.error.message}`);
    events.push(...first.events);
    current = first.state;
  }
  for (let guard = 0; current.pendingChoice && !current.outcome && !stop(current); guard++) {
    if (guard > 300) throw new Error(`stuck on ${current.pendingChoice.prompt.kind}`);
    const choice = current.pendingChoice;
    const next = applyCommand(
      current,
      { type: "resolveChoice", playerId: choice.playerId, choiceId: choice.choiceId, selectedOptionIds: pick(current) },
      deps,
    );
    if (!next.ok) throw new Error(`answer rejected: ${next.error.message}`);
    events.push(...next.events);
    current = next.state;
  }
  return { state: current, events };
}

/**
 * A Mephisto game (standard unless `expert`), the seats' precons, past setup, at the start of the player phase, every
 * player in hero form.
 */
function open(
  opts: {
    readonly seed?: number;
    readonly expert?: boolean;
    readonly seats?: number;
    readonly modular?: readonly string[];
    /** Seat 1's precon, when it is not Spider-Man's. */
    readonly starter?: string;
  } = {},
): GameState {
  const decks = [
    opts.starter ?? "core-spider-man-justice",
    "core-iron-man-aggression",
    "core-black-panther-protection",
  ];
  const config = scenarioWithPacks(
    "mephisto-nep-mephisto",
    {
      players: decks.slice(0, opts.seats ?? 1).map((starterDeckId) => ({ starterDeckId })),
      seed: opts.seed ?? 1,
      difficulty: opts.expert ? "expert" : "standard",
      ...(opts.modular ? { modularSetIds: opts.modular } : {}),
    },
    [pack],
  );
  const created = createGame(config, deps);
  if (!created.ok) throw new Error(created.error.message);
  const settled = drive(created.state, null, takes(), (s) => s.step.phase === "player").state;
  return {
    ...settled,
    players: settled.players.map((p) => ({
      ...p,
      identity: { ...p.identity, form: "hero" as const, heroFormIndex: 0, changedFormThisRound: false },
    })),
  };
}

const identityOf = (s: GameState, n = 0): InstanceId => s.players[n]!.identity.instanceId;
const villainOf = (s: GameState): InstanceId => s.activeVillainId!;
const inPlay = (s: GameState, code: string): InstanceId[] =>
  Object.entries(s.instances)
    .filter(([, i]) => String(i.cardId) === `${P}${code}`)
    .map(([id]) => id as InstanceId);
const damnation = (s: GameState): readonly InstanceId[] => s.scenarioAreas?.Damnation ?? [];

/**
 * The top cards of the encounter deck relabeled as `codes`, in order, to be dealt in the villain phase. The villain's own
 * activation takes the first as its boost card (`04`, a Hell Lord with no boost icons, is the filler for it), so the card
 * to reveal is the second.
 */
function stackDeck(state: GameState, codes: readonly string[]): GameState {
  const top = activeEncounterDeck(state).deck.slice(0, codes.length);
  return top.reduce((acc, id, i) => patch(acc, id, { cardId: `${P}${codes[i]}` as never }), state);
}
/**
 * A card to be revealed by the next villain phase: after a boost-free boost card for the villain's activation, unless a
 * Bargain attachment keeps Mephisto from activating (Devil's Pacts), when no boost card is dealt. `minionBoosts` more
 * boost-free cards go between, for each villainous minion that activates first.
 */
const revealing = (state: GameState, code: string, minionBoosts = 0): GameState => {
  const controlsBargain = Object.values(state.instances).some(
    (i) =>
      i.attachedTo !== null &&
      String(i.cardId).startsWith(P) &&
      ["05", "06", "07", "08", "09", "10", "11", "24", "26", "27", "28", "29", "43"].some(
        (c) => String(i.cardId) === `${P}${c}`,
      ),
  );
  // Boost-free Hell Lords after it, so an activation the card causes (a refused Bargain's penalty) is not dealt a shuffled
  // boost card that reveals more cards.
  const boosts = Array.from({ length: minionBoosts }, () => "04");
  return stackDeck(state, controlsBargain ? [...boosts, code, "04", "04"] : ["04", ...boosts, code, "04", "04"]);
};

/**
 * A villain phase whose only reveal is Culling the Damned (13, a side scheme that does nothing by itself), so that a
 * round's counts (cards in Damnation, activations) read the effect under test and not whatever the shuffle dealt.
 */
const quiet = (state: GameState): GameState => revealing(state, "13");

/**
 * No threat on the main scheme, so the villain phase cannot complete a stage: the next stage's reveals (and its shuffle of
 * the encounter deck) would otherwise displace the cards a test stacked.
 */
const calm = (s: GameState): GameState => patch(s, s.mainScheme!.instanceId, { threat: 0 });

/** Ends the turn and plays the villain phase through to the start of the next round's player phase. */
function toNextRound(
  state: GameState,
  pick: (s: GameState) => readonly string[] = takes(),
): { readonly state: GameState; readonly events: readonly GameEvent[] } {
  const round = state.round;
  void round;
  return drive(state, { type: "endTurn", playerId: P1 }, pick);
}

describe("setup", () => {
  it("puts Gateway to Corruption into play, sets the Hell Lord aside and creates the empty Damnation area", () => {
    const state = open();
    expect(inPlay(state, "03a").length).toBe(1);
    const gateway = inPlay(state, "03a")[0]!;
    expect(state.encounterSetAside, "Hell Lord is set aside").toContain(inPlay(state, "04")[0]!);
    expect(activeEncounterDeck(state).deck).not.toContain(inPlay(state, "04")[0]!);
    expect(state.scenarioAreas?.Damnation, "Damnation area exists and is empty").toEqual([]);
    expect(state.instances[gateway]!.cardId).toBe(`${P}03a`);
    void activeEncounterDeckId;
  });
});

const hostedOn = (s: GameState, host: InstanceId, code: string): InstanceId | undefined =>
  Object.entries(s.instances).find(([, i]) => i.attachedTo === host && String(i.cardId) === `${P}${code}`)?.[0] as
    | InstanceId
    | undefined;
/** Enemy attacks resolved (a hero in hero form is attacked when the villain activates against them). */
const activations = (events: readonly GameEvent[]): number => events.filter((e) => e.type === "attackResolved").length;
const ACCEPT = takes("Attach this card");
const REFUSE = takes("Do not attach");

/** A game where P1's identity carries Bargain attachment `code`, accepted in the first villain phase; round 2, player phase. */
function withBargain(code: string, base: GameState = open()): GameState {
  const next = toNextRound(revealing(base, code), ACCEPT);
  expect(hostedOn(next.state, identityOf(next.state), code), `${code} attached`).toBeDefined();
  return next.state;
}

describe("Bargain attachments", () => {
  it("accepted: it attaches to your identity (+2 hand size for Endless Greed) and Mephisto does not activate for it", () => {
    const first = toNextRound(revealing(open(), "05"), ACCEPT);
    expect(hostedOn(first.state, identityOf(first.state), "05"), "attached to the identity").toBeDefined();
    expect(activations(first.events), "only the villain phase's own activation").toBe(1);
    const second = toNextRound(first.state, takes("Do not"));
    const refills = second.events.flatMap((e) => (e.type === "handRefilled" ? [e.handSize] : []));
    expect(refills).toContain(7);
  });

  it("refused: it is discarded and Mephisto activates against you", () => {
    const next = toNextRound(revealing(open(), "05"), REFUSE);
    expect(hostedOn(next.state, identityOf(next.state), "05")).toBeUndefined();
    expect(activations(next.events), "the villain phase's activation and the penalty's").toBe(2);
  });
});

describe("Hidden Clause and Devil's Pacts", () => {
  it("stage 1B: at the end of your turn, 1[per_hero] card from the top of your deck goes facedown into Damnation", () => {
    const state = withBargain("05");
    const next = toNextRound(quiet(state));
    expect(damnation(next.state).length).toBe(1);
    const card = damnation(next.state)[0]!;
    expect(next.state.players[0]!.deck).not.toContain(card);
    expect(next.state.instances[card]!.faceup).toBe(false);
  });

  it("two Bargain attachments resolve it twice", () => {
    const two = withBargain("06", withBargain("05"));
    expect(damnation(toNextRound(two).state).length - damnation(two).length, "each Bargain resolves it once").toBe(2);
  });

  it("Devil's Pacts: while you control a Bargain, Mephisto does not activate against you and heals 1[per_hero] instead", () => {
    const state = withBargain("05");
    const hurt = patch(state, villainOf(state), { damage: 3 });
    const next = toNextRound(hurt);
    expect(activations(next.events), "Mephisto did not activate").toBe(0);
    expect(next.state.instances[villainOf(next.state)]!.damage, "healed 1").toBe(2);
  });

  it("Devil's Pacts: with no damage to heal it places 1 threat on the main scheme for each Bargain attachment in play", () => {
    const state = withBargain("05");
    const next = toNextRound(state);
    const placed = next.events.flatMap((e) => (e.type === "threatPlaced" ? [e.amount] : []));
    expect(placed).toContain(1);
  });
});

describe("Damnation", () => {
  /** `n` cards of P1's deck moved into Damnation by surgery. */
  const fill = (state: GameState, n: number): GameState => {
    const player = state.players[0]!;
    const moved = player.deck.slice(0, n);
    return {
      ...state,
      players: state.players.map((p) => (p.playerId === P1 ? { ...p, deck: p.deck.slice(n) } : p)),
      scenarioAreas: { ...state.scenarioAreas, Damnation: [...damnation(state), ...moved] },
    };
  };

  it("10[per_hero] cards in Damnation lose the game: the 10th card from Hidden Clause does, the 9th does not", () => {
    const state = fill(withBargain("05"), 8);
    const nine = toNextRound(quiet(state));
    expect(damnation(nine.state).length).toBe(9);
    expect(nine.state.outcome, "9 cards in Damnation for 1 hero").toBeNull();
    const ten = toNextRound(quiet(nine.state));
    expect(damnation(ten.state).length).toBe(10);
    expect(ten.state.outcome?.result).toBe("loss");
  });

  it("with 2 heroes the line is 20 cards", () => {
    const base = open({ seats: 2 });
    const fillBoth = (state: GameState, n: number): GameState =>
      state.players.reduce((acc, p) => {
        const moved = p.deck.slice(0, n);
        return {
          ...acc,
          players: acc.players.map((q) => (q.playerId === p.playerId ? { ...q, deck: q.deck.slice(n) } : q)),
          scenarioAreas: { ...acc.scenarioAreas, Damnation: [...(acc.scenarioAreas?.Damnation ?? []), ...moved] },
        };
      }, state);
    const eighteen = fillBoth(base, 9);
    expect(damnation(eighteen).length).toBe(18);
    expect(toNextRound(eighteen).state.outcome).toBeNull();
    const twenty = fillBoth(base, 10);
    expect(damnation(twenty).length).toBe(20);
    expect(toNextRound(twenty).state.outcome?.result).toBe("loss");
  });

  it("Gateway to Corruption: a card set aside from a player's deck goes facedown into Damnation instead", () => {
    // Soul Gambling (30) sets aside X[per_hero] cards for X corrupt counters on the player's Bargain attachments.
    const state = withBargain("26");
    const bargain = hostedOn(state, identityOf(state), "26")!;
    const counted = patch(state, bargain, { counters: { corrupt: 2 } });
    const next = toNextRound(revealing(calm(counted), "30"));
    expect(
      damnation(next.state).length,
      "Hidden Clause (1) and 2 corrupt counters: 2 cards set aside into Damnation",
    ).toBe(3);
    expect(next.state.players[0]!.setAside.length, "nothing stayed in the set-aside area").toBe(
      counted.players[0]!.setAside.length,
    );
  });
});

/** A minion (relabeled from the top of the encounter deck) put into play engaged with P1 (surgery: no reveal). */
function conjure(
  state: GameState,
  code: string,
  stats: { readonly atk?: number; readonly hp?: number } = {},
): { readonly state: GameState; readonly id: InstanceId } {
  const pile = activeEncounterDeck(state);
  const spare = pile.deck[0]!;
  const full = code.length > 5 ? code : `${P}${code}`;
  const patched: GameState = {
    ...state,
    encounterDecks: {
      ...state.encounterDecks,
      [activeEncounterDeckId(state)]: { deck: pile.deck.slice(1), discard: pile.discard },
    },
    players: state.players.map((p) => (p.playerId === P1 ? { ...p, playArea: [...p.playArea, spare] } : p)),
    cardPool: {
      ...state.cardPool,
      [full]: {
        ...state.cardPool[full]!,
        ...(stats.atk !== undefined ? { atk: stats.atk } : {}),
        ...(stats.hp !== undefined ? { hp: stats.hp } : {}),
      } as never,
    },
    instances: {
      ...state.instances,
      [spare]: { ...state.instances[spare]!, cardId: full as never, faceup: true, engagedWith: P1 },
    },
  };
  return { state: patched, id: spare };
}

const damageTo = (events: readonly GameEvent[], target: InstanceId): number[] =>
  events.flatMap((e) => (e.type === "damageDealt" && e.targetInstanceId === target ? [e.amount] : []));
const damageFrom = (events: readonly GameEvent[], source: InstanceId, target: InstanceId): number[] =>
  events.flatMap((e) =>
    e.type === "damageDealt" && e.sourceInstanceId === source && e.targetInstanceId === target ? [e.amount] : [],
  );

describe("Slothful Endurance (10)", () => {
  /** A Demon Soldier with `atk` ATK engaged with P1 while Slothful Endurance (or nothing) is on P1's identity. */
  function attackedBy(withSlothful: boolean, defend: boolean, atk = 1) {
    const base = withSlothful ? withBargain("10") : open();
    const minion = conjure(base, "33", { atk });
    const staged = stackDeck(minion.state, ["04"]);
    const pick = (s: GameState): readonly string[] => {
      const c = s.pendingChoice!;
      if (c.prompt.kind === "declareDefender") return [defend ? identityOf(s) : "decline"];
      return takes()(s);
    };
    return { id: identityOf(staged), run: toNextRound(staged, pick), minion: minion.id };
  }

  // Author ruling, 2026-11-13 (Neptune): attacks that would deal less than the doubled DEF deal no damage (all
  // prevented), where 1.0.x/1.1.0 raised them up to the DEF.
  it("an attack that would deal less than your doubled DEF (6) deals no damage at all: ATK 1 and ATK 5 are prevented", () => {
    for (const atk of [1, 5]) {
      const plain = attackedBy(false, false, atk);
      expect(
        damageFrom(plain.run.events, plain.minion, plain.id).filter((n) => n > 0),
        "without it",
      ).toEqual([atk]);
      const slothful = attackedBy(true, false, atk);
      expect(
        damageFrom(slothful.run.events, slothful.minion, slothful.id).filter((n) => n > 0),
        `ATK ${atk}`,
      ).toEqual([]);
      expect(
        slothful.run.events.flatMap((e) => (e.type === "damagePrevented" ? [e.amount] : [])),
        "all of it prevented",
      ).toEqual([atk]);
    }
  });

  it("an attack of at least your doubled DEF deals its damage as it is (not raised, not prevented)", () => {
    const slothful = attackedBy(true, false, 7);
    expect(damageFrom(slothful.run.events, slothful.minion, slothful.id).filter((n) => n > 0)).toEqual([7]);
  });

  it("a defended attack deals no damage either", () => {
    const defended = attackedBy(true, true);
    expect(damageFrom(defended.run.events, defended.minion, defended.id).filter((n) => n > 0)).toEqual([]);
  });
});

describe("Famished Power (27) and Shackled Wrath (09)", () => {
  /** A basic attack by P1 on a 9-hit-point minion, taking Famished Power's interrupt when it is offered. */
  function attackDamage(state: GameState): { readonly damage: number; readonly state: GameState } {
    const minion = conjure(state, "33", { hp: 9 });
    const pick = takes("27.interrupt", "Add your THW");
    const attacked = drive(
      minion.state,
      { type: "basicAttack", playerId: P1, attackerInstanceId: identityOf(minion.state), targetInstanceId: minion.id },
      pick,
    );
    return { damage: damageTo(attacked.events, minion.id).reduce((a, b) => a + b, 0), state: attacked.state };
  }

  it("combines two basic powers for one use (ATK + THW) for a corrupt counter", () => {
    const plain = attackDamage(open());
    const famished = withBargain("27");
    const combined = attackDamage(famished);
    // Core Spider-Man: ATK 2, THW 1, so the combined attack deals 3.
    expect(combined.damage).toBe(plain.damage + 1);
    const bargain = hostedOn(combined.state, identityOf(combined.state), "27")!;
    expect(combined.state.instances[bargain]!.counters.corrupt, "a corrupt counter paid for it").toBe(1);
  });

  it("with Shackled Wrath, the doubling comes after the sum: (ATK + THW) x 2 (RRG Modifiers order)", () => {
    const plain = attackDamage(open());
    const both = withBargain("27", withBargain("09"));
    const shackledOnly = attackDamage(withBargain("09"));
    expect(shackledOnly.damage, "Shackled Wrath doubles the ATK").toBe(plain.damage * 2);
    expect(attackDamage(both).damage, "(2 + 1) x 2").toBe((plain.damage + 1) * 2);
  });
});

describe("Main scheme stage 3B", () => {
  const atStage3 = (state: GameState, threat: number): GameState => {
    const { faceupSide: _faceup, ...scheme } = state.mainScheme!;
    void _faceup;
    return patch({ ...state, mainScheme: { ...scheme, stageIndex: 2 } }, state.mainScheme!.instanceId, { threat });
  };

  it("the players win the game when there is no threat on it", () => {
    const state = atStage3(open(), 1);
    const thwarted = drive(state, {
      type: "basicThwart",
      playerId: P1,
      thwarterInstanceId: identityOf(state),
      schemeInstanceId: state.mainScheme!.instanceId,
    });
    expect(thwarted.state.outcome?.result).toBe("win");
  });

  it("the players lose the game when the stage is completed", () => {
    const state = atStage3(open(), 17);
    const next = toNextRound(state);
    expect(next.state.outcome).toEqual({ result: "loss", reason: "mainSchemeCompleted" });
  });
});

describe("Gateway to Corruption flips to Hell on stage 3A", () => {
  it("completing 2B reveals Hellbound Obsession, which flips the environment; Hell then places an acceleration token", () => {
    const state = open();
    const { faceupSide: _faceup, ...scheme } = state.mainScheme!;
    void _faceup;
    const gateway = inPlay(state, "03a")[0]!;
    // Stage 2B one threat short of its target: step one of the villain phase completes it and advances to 3A.
    const staged = patch({ ...state, mainScheme: { ...scheme, stageIndex: 1 } }, state.mainScheme!.instanceId, {
      threat: 8,
    });
    const next = toNextRound(staged);
    expect(next.state.mainScheme!.stageIndex, "stage 3").toBe(2);
    expect(next.state.instances[gateway]!.flipped, "the Gateway flipped to Hell").toBe(true);
    expect(next.state.instances[gateway]!.counters.acceleration, "Hell's token at the end of the round").toBe(1);
  });
});

describe("every encounter card can be revealed", () => {
  const CODES = [
    "12",
    "13",
    "14",
    "15",
    "16",
    "17",
    "18",
    "19",
    "20",
    "21",
    "22",
    "23",
    "24",
    "25",
    "26",
    "27",
    "28",
    "29",
    "30",
    "31",
    "32",
    "33",
    "34",
    "35",
    "36",
    "37",
    "38",
    "39",
    "40",
    "41",
    "42",
    "43",
    "44",
    "05",
    "06",
    "07",
    "08",
    "09",
    "10",
    "11",
  ];
  const alterEgo = (s: GameState): GameState => ({
    ...s,
    players: s.players.map((p) => ({ ...p, identity: { ...p.identity, form: "alterEgo" as const, heroFormIndex: 0 } })),
  });
  for (const code of CODES) {
    for (const [label, stage] of [
      ["hero form", (s: GameState) => s],
      ["alter-ego form", alterEgo],
    ] as const) {
      it(`${code} in ${label}: reveals and the round plays on, with and without a Bargain attachment`, () => {
        const bare = stage(open());
        const withOne = stage(withBargain("05"));
        for (const state of [bare, withOne]) {
          const next = toNextRound(revealing(state, code));
          expect(next.state.pendingChoice).toBeNull();
        }
      });
    }
  }
});

describe("Hell Lord (04)", () => {
  /** Spider-Man (ATK 2) attacks the expert-game Mephisto II, which carries the Hell Lord from the start. */
  const hit = (state: GameState) =>
    drive(state, {
      type: "basicAttack",
      playerId: P1,
      attackerInstanceId: identityOf(state),
      targetInstanceId: villainOf(state),
    });

  it("Mephisto II finds it in the set-aside area and attaches it to himself", () => {
    const state = open({ expert: true });
    expect(inPlay(state, "04").some((id) => state.instances[id]!.attachedTo === villainOf(state))).toBe(true);
  });

  it("reduces the damage Mephisto takes from an identity by 1 for each Bargain attachment it controls", () => {
    const plain = open({ expert: true });
    expect(damageTo(hit(plain).events, villainOf(plain))).toEqual([2]);
    const bargained = withBargain("05", plain);
    expect(damageTo(hit(bargained).events, villainOf(bargained))).toEqual([1]);
  });

  it("after the attack, for each Bargain attachment, a card in Damnation goes back into its owner's deck", () => {
    const bargained = withBargain("05", open({ expert: true }));
    const card = bargained.players[0]!.deck[0]!;
    const staged: GameState = {
      ...bargained,
      players: bargained.players.map((p) => ({ ...p, deck: p.deck.slice(1) })),
      scenarioAreas: { ...bargained.scenarioAreas, Damnation: [card] },
    };
    const after = hit(staged).state;
    expect(damnation(after)).toEqual([]);
    expect(after.players[0]!.deck).toContain(card);
  });
});

/** `n` cards of P1's deck moved into Damnation by surgery. */
const fillDamnation = (state: GameState, n: number): GameState => {
  const moved = state.players[0]!.deck.slice(0, n);
  return {
    ...state,
    players: state.players.map((p) => (p.playerId === P1 ? { ...p, deck: p.deck.slice(n) } : p)),
    scenarioAreas: { ...state.scenarioAreas, Damnation: [...damnation(state), ...moved] },
  };
};
const threatPlacedOn = (events: readonly GameEvent[], scheme: InstanceId): number[] =>
  events.flatMap((e) => (e.type === "threatPlaced" && e.schemeInstanceId === scheme ? [e.amount] : []));

describe("Treacheries and side schemes", () => {
  it("Alter the Deal: shuffles your Bargain into the encounter deck, resolves Hidden Clause for it, attaches the next one found", () => {
    const state = withBargain("05");
    const before = damnation(state).length;
    // The Bargain shuffled into the deck may be the one found again: either way one Bargain ends up attached.
    const staged = stackDeck(state, ["16", "12", "06"]);
    const next = toNextRound(staged);
    const attached = bargainsOn(next.state);
    expect(attached.length, "one Bargain attachment was found in the encounter deck and attached").toBe(1);
    // The turn's Hidden Clause (1 Bargain) and Alter the Deal's (1 Bargain shuffled).
    expect(damnation(next.state).length - before).toBe(2);
  });

  it("Alter the Deal with no Bargain attachment you control: it just shuffles itself back into the encounter deck (author ruling, 2026-11-13)", () => {
    const state = open();
    const before = damnation(state).length;
    const staged = stackDeck(state, ["04", "16", "05"]);
    const next = toNextRound(staged);
    expect(bargainsOn(next.state), "no Bargain was searched for or attached").toEqual([]);
    const cards = activeEncounterDeck(next.state);
    const alter = activeEncounterDeck(staged).deck[1]!;
    expect(cards.deck, "the treachery is back in the deck").toContain(alter);
    expect(cards.discard, "not discarded").not.toContain(alter);
    expect(damnation(next.state).length, "no Hidden Clause for it").toBe(before);
  });

  it("Dark Compulsions: a player with a Bargain resolves Hidden Clause; with none, cards in Damnation can go back", () => {
    const state = withBargain("05");
    const before = damnation(state).length;
    const next = toNextRound(revealing(state, "17"));
    expect(damnation(next.state).length - before, "turn-end clause and the treachery's").toBe(2);
    const bare = fillDamnation(open(), 3);
    const back = toNextRound(revealing(bare, "17"));
    expect(damnation(back.state).length, "1[per_hero] card looked at and shuffled back").toBe(2);
  });

  it("Hotel Inferno: places 6 threat on the main scheme for every 6 cards in Damnation (9 cards: 6)", () => {
    const state = fillDamnation(open(), 9);
    const next = toNextRound(revealing(state, "15"));
    expect(threatPlacedOn(next.events, state.mainScheme!.instanceId)).toContain(6);
  });

  it("Culling the Damned: a Mystic minion defeated puts a scorned counter on it", () => {
    const withScheme = toNextRound(revealing(open(), "13")).state;
    const scheme = inPlay(withScheme, "13")[0]!;
    const minion = conjure(withScheme, "33", { hp: 1 });
    const hit = drive(minion.state, {
      type: "basicAttack",
      playerId: P1,
      attackerInstanceId: identityOf(minion.state),
      targetInstanceId: minion.id,
    });
    expect(hit.state.instances[scheme]!.counters.scorned).toBe(1);
  });

  it("Exposing Intentions: a card put into Damnation from your deck puts 1 additional card there", () => {
    const state = toNextRound(revealing(withBargain("05"), "14")).state;
    const before = damnation(state).length;
    const next = toNextRound(state);
    expect(damnation(next.state).length - before, "Hidden Clause's card and 1 additional").toBe(2);
  });
});

describe("Blackheart (22)", () => {
  /** Blackheart in play, engaged with P1, who carries Endless Greed; `damage` on him. */
  const staged = (damage: number) => {
    const bargained = withBargain("05");
    const minion = conjure(bargained, "22");
    return { ...minion, state: patch(minion.state, minion.id, { damage }) };
  };
  const useAction = (s: GameState, id: InstanceId) =>
    drive(s, {
      type: "useAbility",
      playerId: P1,
      cardInstanceId: id,
      abilityId: `${P}22.action` as never,
      payment: [],
      costChoices: { sacrifice: [hostedOn(s, identityOf(s), "05")!] },
    });

  it("Action: discard a Bargain attachment to heal 3 damage from him", () => {
    const { state, id } = staged(5);
    const used = useAction(state, id);
    expect(used.state.instances[id]!.damage).toBe(2);
    expect(hostedOn(used.state, identityOf(used.state), "05"), "the Bargain was discarded").toBeUndefined();
  });

  it("Action: with no damage to heal, he is given a tough status card", () => {
    const { state, id } = staged(0);
    const used = useAction(state, id);
    expect(used.state.instances[id]!.statuses.tough).toBe(1);
  });

  /** Lilith (villainous, so dealt a boost card) engaged with P1, who carries Endless Greed; Blackheart on top of the deck. */
  const boosting = (form: "hero" | "alterEgo") => {
    const bargained = withBargain("05");
    const minion = conjure(bargained, "41", { atk: 1 });
    const formed: GameState = {
      ...minion.state,
      players: minion.state.players.map((p) => ({ ...p, identity: { ...p.identity, form, heroFormIndex: 0 } })),
    };
    return { lilith: minion.id, state: stackDeck(formed, ["22", "13"]) };
  };

  it("Boost: discard a Bargain to cancel the attack and put him into play engaged with you", () => {
    const { lilith, state } = boosting("hero");
    const next = toNextRound(state, takes("Discard a Bargain"));
    expect(hostedOn(next.state, identityOf(next.state), "05"), "the Bargain was discarded").toBeUndefined();
    const blackheart = inPlay(next.state, "22").find((id) => next.state.instances[id]!.engagedWith === P1);
    expect(blackheart, "Blackheart is engaged with you").toBeDefined();
    const cancelled = next.events.find((e) => e.type === "activationCancelled" && e.enemyInstanceId === lilith);
    expect(cancelled, "the attack was cancelled").toMatchObject({ activation: "attack", byInstanceId: blackheart });
    expect(damageFrom(next.events, lilith, identityOf(next.state)), "Lilith dealt no damage").toEqual([]);
    expect(
      next.events.some((e) => e.type === "damagePrevented"),
      "cancelled, not prevented",
    ).toBe(false);
    expect(next.events.some((e) => e.type === "attackResolved" && e.enemyInstanceId === lilith)).toBe(false);
  });

  it("Boost: discard a Bargain to cancel a scheme activation (no threat placed)", () => {
    const { lilith, state } = boosting("alterEgo");
    const bargain = hostedOn(state, identityOf(state), "05")!;
    const next = toNextRound(state, takes("Discard a Bargain"));
    // Blackheart then schemes in his own right and can complete stage 1, whose stage 2 finds the Bargain again: read the
    // discard from the log.
    expect(next.events.some((e) => e.type === "cardDiscardedFromPlay" && e.instanceId === bargain)).toBe(true);
    expect(inPlay(next.state, "22").some((id) => next.state.instances[id]!.engagedWith === P1)).toBe(true);
    expect(next.events.find((e) => e.type === "activationCancelled" && e.enemyInstanceId === lilith)).toMatchObject({
      activation: "scheme",
    });
    expect(next.events.some((e) => e.type === "schemeResolved" && e.enemyInstanceId === lilith)).toBe(false);
  });

  it("Boost: declining leaves the attack to resolve, and Blackheart is discarded as a boost card", () => {
    const { lilith, state } = boosting("hero");
    const next = toNextRound(state, takes("Do not discard"));
    expect(hostedOn(next.state, identityOf(next.state), "05"), "the Bargain stays").toBeDefined();
    expect(inPlay(next.state, "22").some((id) => next.state.instances[id]!.engagedWith === P1)).toBe(false);
    expect(next.events.some((e) => e.type === "activationCancelled")).toBe(false);
    expect(next.events.some((e) => e.type === "attackResolved" && e.enemyInstanceId === lilith)).toBe(true);
  });
});

describe("Mother of Demons", () => {
  /** Lilith's attacks against P1 over the two rounds after she is revealed. */
  const lilithAttacks = (state: GameState): number => {
    const revealed = toNextRound(revealing(state, "41"));
    const lilith = inPlay(revealed.state, "41")[0]!;
    const later = toNextRound(toNextRound(revealed.state).state);
    const all = [...revealed.events, ...later.events];
    return all.filter((e) => e.type === "attackResolved" && e.enemyInstanceId === lilith).length;
  };

  // Pack 1.2.6 (issue #1552) drops "You cannot attack Lilith and she cannot activate against you" from Lilin Remaking.
  it("Lilin Remaking (43): Lilith may activate against you, as she does against a player with another Bargain", () => {
    expect(lilithAttacks(withBargain("05")), "control: Lilith attacks").toBeGreaterThan(0);
    expect(lilithAttacks(withBargain("43")), "with Lilin Remaking").toBeGreaterThan(0);
  });
});

/** The Bargain attachments on P1's identity, by card id. */
function bargainsOn(s: GameState): string[] {
  const identity = identityOf(s);
  return Object.values(s.instances)
    .filter(
      (i) =>
        i.attachedTo === identity &&
        (s.cardPool[String(i.cardId)] as { traits?: readonly string[] } | undefined)?.traits?.includes("BARGAIN"),
    )
    .map((i) => String(i.cardId));
}

describe("Bargain responses at the start of your turn", () => {
  it("After your turn begins, discard a sin: Mephisto activates against you and its boost icons are applied as a boost card", () => {
    const next = toNextRound(revealing(open(), "05"), takes("Attach this card", "05.response"));
    expect(bargainsOn(next.state), "the sin was discarded").toEqual([]);
    const attacks = next.events.flatMap((e) => (e.type === "attackResolved" ? [e.boostIcons] : []));
    // Mephisto's own attack of the villain phase, then the one from the response with Endless Greed's 3 boost icons.
    expect(attacks.length).toBe(2);
    expect(Math.max(...attacks)).toBeGreaterThanOrEqual(3);
  });

  it("a Corruptive Offers attachment sets aside X[per_hero] cards for its corrupt counters when discarded (into Damnation)", () => {
    const state = withBargain("26");
    const bargain = hostedOn(state, identityOf(state), "26")!;
    const counted = patch(state, bargain, { counters: { corrupt: 2 } });
    const next = toNextRound(quiet(counted), takes("26.response"));
    expect(bargainsOn(next.state)).not.toContain(`${P}26`);
    // The turn-end Hidden Clause and the 2 cards set aside.
    expect(damnation(next.state).length).toBe(3);
  });
});

describe("more card rulings", () => {
  it("Gluttonous Restoration (06): a basic recovery restores your alter-ego to its printed hit points", () => {
    const bargained = withBargain("06");
    const alter: GameState = {
      ...bargained,
      players: bargained.players.map((p) => ({
        ...p,
        identity: { ...p.identity, form: "alterEgo" as const, heroFormIndex: 0 },
      })),
    };
    const hurt = patch(alter, identityOf(alter), { damage: 8 });
    const recovered = drive(
      hurt,
      { type: "basicRecover", playerId: P1, healerInstanceId: identityOf(hurt) } as never,
      takes("06.alter-ego-interrupt"),
    );
    expect(recovered.state.instances[identityOf(recovered.state)]!.damage).toBe(0);
  });

  it("Demon Amalgam (31): enters with a damned counter for each Mystic minion in the encounter discard pile, +1 hit point each", () => {
    const state = open();
    const deckId = activeEncounterDeckId(state);
    const pile = activeEncounterDeck(state);
    const [a, b] = pile.deck;
    const staged: GameState = {
      ...patch(patch(state, a!, { cardId: `${P}33` as never }), b!, { cardId: `${P}33` as never }),
      encounterDecks: {
        ...state.encounterDecks,
        [deckId]: { deck: pile.deck.slice(2), discard: [a!, b!, ...pile.discard] },
      },
    };
    const next = toNextRound(revealing(staged, "31"));
    // The pack has two copies: the one dealt is engaged with you, the other still in the deck.
    const amalgam = inPlay(next.state, "31").find((id) => next.state.instances[id]!.engagedWith === P1)!;
    expect(next.state.instances[amalgam]!.counters.damned).toBe(2);
    const without = patch(next.state, amalgam, { counters: {} });
    expect(
      characterProfile(next.state, amalgam, deps)!.maxHp - characterProfile(without, amalgam, deps)!.maxHp,
      "+1 hit point for each damned counter",
    ).toBe(2);
  });

  it("Demonized (37): the top ally of your deck is discarded and put into play engaged with you as a Mystic minion", () => {
    const state = open();
    const allyCard = Object.values(state.cardPool).find((c) => c.type === "ally" && String(c.id).length === 5)!;
    const top = state.players[0]!.deck[0]!;
    const staged = patch(state, top, { cardId: allyCard.id as never });
    const next = toNextRound(revealing(staged, "37"));
    expect(next.state.instances[top]!.engagedWith, "the ally is engaged with you").toBe(P1);
    expect(hostedOn(next.state, top, "37"), "Demonized is attached to it").toBeDefined();
    expect(characterProfile(next.state, top, deps)!.kind).toBe("minion");
  });

  it("Deathless Persistence (26): when your character would be defeated, a corrupt counter heals 1 damage instead", () => {
    const bargained = withBargain("26");
    const minion = conjure(bargained, "41", { atk: 1 });
    const hp = characterProfile(minion.state, identityOf(minion.state), deps)!.maxHp;
    const staged = stackDeck(patch(minion.state, identityOf(minion.state), { damage: hp - 1 }), ["04"]);
    const next = toNextRound(staged, takes("26.interrupt"));
    expect(next.state.outcome, "not defeated").toBeNull();
    const bargain = hostedOn(next.state, identityOf(next.state), "26")!;
    expect(next.state.instances[bargain]!.counters.corrupt).toBeGreaterThanOrEqual(1);
  });
});

describe("main scheme stages", () => {
  const atStage = (state: GameState, stageIndex: number, threat: number): GameState => {
    const { faceupSide: _faceup, ...scheme } = state.mainScheme!;
    void _faceup;
    return patch({ ...state, mainScheme: { ...scheme, stageIndex } }, state.mainScheme!.instanceId, { threat });
  };

  it("completing 1B reveals Fiendish Investment: each player searches the encounter deck for a Bargain attachment and reveals it", () => {
    const state = atStage(open(), 0, 5);
    const next = toNextRound(state);
    expect(next.state.mainScheme!.stageIndex, "stage 2").toBe(1);
    expect(bargainsOn(next.state).length, "a Bargain was found, revealed and accepted").toBeGreaterThanOrEqual(1);
  });

  it("Hidden Clause scales with the stage: 3[per_hero] cards on stage 3B", () => {
    const bargained = withBargain("05");
    const staged = atStage(bargained, 2, 3);
    const before = damnation(staged).length;
    const next = toNextRound(quiet(staged));
    expect(damnation(next.state).length - before).toBe(3);
  });
});

describe("Lusting Existence (07)", () => {
  it("Action: exhaust an identity-specific card you control to ready your identity", () => {
    const state = withBargain("07");
    const hand = state.players[0]!.hand;
    const tracer = hand.find((id) => String(state.instances[id]!.cardId) === "01007");
    expect(tracer, "Spider-Tracer (identity-specific) in hand").toBeDefined();
    const staged: GameState = {
      ...patch(patch(state, tracer!, { faceup: true, controllerId: P1 }), identityOf(state), { exhausted: true }),
      players: state.players.map((p) => ({
        ...p,
        hand: p.hand.filter((id) => id !== tracer),
        playArea: [...p.playArea, tracer!],
      })),
    };
    const bargain = hostedOn(staged, identityOf(staged), "07")!;
    const used = drive(staged, {
      type: "useAbility",
      playerId: P1,
      cardInstanceId: bargain,
      abilityId: `${P}07.action` as never,
      payment: [],
      costChoices: { exhausted: [tracer!] },
    });
    expect(used.state.instances[identityOf(used.state)]!.exhausted).toBe(false);
    expect(used.state.instances[tracer!]!.exhausted).toBe(true);
  });
});

describe("Condemned Soul Portal (40)", () => {
  it("a printed non-Elite Mystic minion that is defeated is shuffled into the encounter deck instead of discarded", () => {
    const withPortal = toNextRound(revealing(open(), "40")).state;
    expect(
      inPlay(withPortal, "40").some((id) => withPortal.instances[id]!.faceup),
      "the portal is in play",
    ).toBe(true);
    const minion = conjure(withPortal, "33", { hp: 1 });
    const hit = drive(minion.state, {
      type: "basicAttack",
      playerId: P1,
      attackerInstanceId: identityOf(minion.state),
      targetInstanceId: minion.id,
    });
    const pile = activeEncounterDeck(hit.state);
    expect(pile.deck, "back in the encounter deck").toContain(minion.id);
    expect(pile.discard).not.toContain(minion.id);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// Pack 1.2.6 (issue #1552): Neptune's new version. Each test cites the printed text of the card it proves.
// ---------------------------------------------------------------------------------------------------------------------

/** The cards revealed (dealt or found) in a run, by pack code. */
const revealedCodes = (events: readonly GameEvent[]): string[] =>
  events.flatMap((e) => (e.type === "encounterCardRevealed" ? [String(e.cardId).replace(P, "")] : []));
const isLilin = (s: GameState, id: string): boolean =>
  ((s.instances[id]?.facedownAs as { traits?: readonly string[] } | null | undefined)?.traits ?? []).includes("LILIN");
/** The facedown Lilin minions in play (engaged with a player). */
const lilinMinions = (s: GameState): InstanceId[] =>
  Object.keys(s.instances).filter((id) => isLilin(s, id) && s.instances[id]!.engagedWith !== null) as InstanceId[];
/** The revealed copy of a card: faceup and in no encounter pile (the pack has several copies of some). */
const live = (s: GameState, code: string): InstanceId | undefined => {
  const pile = activeEncounterDeck(s);
  return inPlay(s, code).find(
    (id) =>
      s.instances[id]!.faceup &&
      !pile.deck.includes(id) &&
      !pile.discard.includes(id) &&
      !s.encounterSetAside.includes(id),
  );
};
/** The top `n` cards of the encounter deck relabeled `code` and moved to the top of the encounter discard pile. */
function intoEncounterDiscard(state: GameState, code: string, n: number): GameState {
  const deckId = activeEncounterDeckId(state);
  const pile = activeEncounterDeck(state);
  const moved = pile.deck.slice(0, n);
  const relabeled = moved.reduce<GameState>(
    (acc, id) => patch(acc, id, { cardId: `${P}${code}` as never, faceup: true }),
    state,
  );
  return {
    ...relabeled,
    encounterDecks: {
      ...relabeled.encounterDecks,
      [deckId]: { deck: pile.deck.slice(n), discard: [...moved, ...pile.discard] },
    },
  };
}
/** A facedown Lilin minion engaged with P1, by surgery. */
function lilinByHand(state: GameState): { readonly state: GameState; readonly id: InstanceId } {
  const made = conjure(state, "33");
  return {
    id: made.id,
    state: patch(made.state, made.id, { faceup: false, facedownAs: { kind: "minion", traits: ["LILIN"] } as never }),
  };
}
/** Lilin Army revealed in the villain phase: the state is at the next round's player phase with it in play. */
function withArmy(base: GameState = open()): GameState {
  const next = toNextRound(revealing(calm(base), "46")).state;
  expect(live(next, "46"), "Lilin Army is in play").toBeDefined();
  return next;
}
const profileOf = (s: GameState, id: InstanceId) => {
  const p = characterProfile(s, id, deps)!;
  return [p.atk, p.sch, p.maxHp];
};
const blackheartIn = (s: GameState): InstanceId | undefined =>
  inPlay(s, "22").find((id) => s.instances[id]!.engagedWith === P1 && s.instances[id]!.faceup);
const lilithIn = (s: GameState): InstanceId | undefined =>
  inPlay(s, "41").find((id) => s.instances[id]!.engagedWith === P1 && s.instances[id]!.faceup);
const attackedEnemy = (events: readonly GameEvent[]) =>
  events.flatMap((e) => (e.type === "enemyAttackedEnemy" ? [e] : []));
const P2 = playerId("p2");

describe("Prince's Offer (23), When Defeated", () => {
  /** Prince's Offer revealed, P1 (Spider-Man, THW 1) at 1 threat on it and ready to thwart it. */
  const defeatable = (): { readonly state: GameState; readonly scheme: InstanceId } => {
    const revealed = toNextRound(revealing(open(), "23")).state;
    const scheme = live(revealed, "23")!;
    expect(scheme, "Prince's Offer is in play").toBeDefined();
    return { state: patch(revealed, scheme, { threat: 1 }), scheme };
  };
  const thwart = (s: GameState, scheme: InstanceId, pick: (s: GameState) => readonly string[]) =>
    drive(s, { type: "basicThwart", playerId: P1, thwarterInstanceId: identityOf(s), schemeInstanceId: scheme }, pick);

  it("the defeating player may choose to find Black-Hearted and attach it to their identity, with no accept prompt", () => {
    const { state, scheme } = defeatable();
    const done = thwart(state, scheme, takes("Find the Black-Hearted"));
    expect(hostedOn(done.state, identityOf(done.state), "24"), "Black-Hearted is on your identity").toBeDefined();
    expect(JSON.stringify(done.events), "no 'You may attach this card' prompt").not.toContain("Attach this card");
    expect(blackheartIn(done.state), "Blackheart was not revealed").toBeUndefined();
  });

  it("or to find Blackheart and reveal him: he is in play engaged with them, and Black-Hearted is not attached", () => {
    const { state, scheme } = defeatable();
    const done = thwart(state, scheme, takes("Find Blackheart"));
    expect(blackheartIn(done.state), "Blackheart is engaged with you").toBeDefined();
    expect(hostedOn(done.state, identityOf(done.state), "24")).toBeUndefined();
  });

  it("with two players it is the player who defeated the scheme who chooses, and the attachment goes on their identity", () => {
    const staged = stackDeck(open({ seats: 2 }), ["04", "04", "23", "13", "13"]);
    const first = drive(staged, { type: "endTurn", playerId: P1 });
    const second = drive(first.state, { type: "endTurn", playerId: P2 });
    const scheme = live(second.state, "23")!;
    expect(scheme, "Prince's Offer is in play").toBeDefined();
    const thwarted = drive(
      patch(second.state, scheme, { threat: 1 }),
      {
        type: "basicThwart",
        playerId: P2,
        thwarterInstanceId: identityOf(second.state, 1),
        schemeInstanceId: scheme,
      },
      takes("Find the Black-Hearted"),
    );
    expect(
      hostedOn(thwarted.state, identityOf(thwarted.state, 1), "24"),
      "on the defeating player's identity",
    ).toBeDefined();
    expect(hostedOn(thwarted.state, identityOf(thwarted.state, 0), "24"), "not on the other's").toBeUndefined();
  });
});

describe("Black-Hearted (24), Forced Interrupt at the start of the villain phase", () => {
  /** Black-Hearted on P1's identity; the top cards of the encounter deck are the cards `codes`. */
  const staged = (codes: readonly string[], damageOnBlackheart?: number) => {
    const base = withBargain("24");
    const made = damageOnBlackheart === undefined ? undefined : conjure(base, "22");
    const state = made ? patch(made.state, made.id, { damage: damageOnBlackheart! }) : base;
    const stacked = stackDeck(state, codes);
    return { state: stacked, blackheart: made?.id, ids: activeEncounterDeck(stacked).deck.slice(0, codes.length) };
  };

  it("orders the top 3 and discards N from the top (N chosen); the rest stays in that order", () => {
    const { state, ids } = staged(["12", "13", "14", "15"]);
    const [a, b, c, d] = ids as [InstanceId, InstanceId, InstanceId, InstanceId];
    // New order of the 3 looked at: c, a, b. Discard 1 from the top: c. The villain phase then deals a (no Bargain activation).
    const pick = (s: GameState): readonly string[] => {
      const kind = s.pendingChoice!.prompt.kind;
      if (kind === "rearrange") return [c, a, b];
      if (kind === "chooseNumber") return ["1"];
      return takes()(s);
    };
    const next = toNextRound(state, pick);
    const pile = activeEncounterDeck(next.state);
    expect(pile.discard[0], "the card on top was discarded").toBe(c);
    expect(
      next.events.some((e) => e.type === "encounterCardRevealed" && e.instanceId === a),
      "a is dealt next",
    ).toBe(true);
    expect(pile.deck.slice(0, 2), "b then the untouched fourth card").toEqual([b, d]);
  });

  it("N can be 0 (nothing discarded) or 3 (all of them)", () => {
    const { state, ids } = staged(["12", "13", "14", "15"]);
    const run = (n: string) =>
      toNextRound(state, (s) => (s.pendingChoice!.prompt.kind === "chooseNumber" ? [n] : takes()(s)));
    const none = activeEncounterDeck(run("0").state);
    expect(
      ids.slice(0, 3).some((id) => none.discard.includes(id)),
      "0: none of the three is discarded",
    ).toBe(false);
    const all = activeEncounterDeck(run("3").state);
    expect(
      ids.slice(0, 3).every((id) => all.discard.includes(id)),
      "3: all of them are",
    ).toBe(true);
  });

  it("if Blackheart is in play, heals all damage from him", () => {
    const { state, blackheart } = staged(["04", "13", "14", "15"], 6);
    expect(state.instances[blackheart!]!.damage).toBe(6);
    const next = toNextRound(state);
    expect(next.state.instances[blackheart!]!.damage).toBe(0);
  });
});

describe("Treacherous Heir (45)", () => {
  /** Blackheart engaged with P1 (who carries `bargain`), Treacherous Heir revealed in the villain phase and attached. */
  function withHeir(bargain: string) {
    const base = conjure(withBargain(bargain), "22");
    const next = toNextRound(revealing(base.state, "45", 1));
    return { state: next.state, blackheart: base.id, events: next.events };
  }

  it("attaches to Blackheart, who gets +1 SCH from it", () => {
    const { state, blackheart } = withHeir("05");
    const heir = hostedOn(state, blackheart, "45");
    expect(heir, "attached to Blackheart").toBeDefined();
    const without = patch(patch(state, heir!, { attachedTo: null }), blackheart, {
      attachments: state.instances[blackheart]!.attachments.filter((id) => id !== heir),
    });
    expect(
      characterProfile(state, blackheart, deps)!.sch - characterProfile(without, blackheart, deps)!.sch,
      "+1 SCH",
    ).toBe(1);
  });

  it("gains surge when Blackheart is not in play", () => {
    const staged = stackDeck(open(), ["04", "45", "13"]);
    const next = toNextRound(staged);
    expect(revealedCodes(next.events), "the card after it is revealed too").toEqual(["45", "13"]);
  });

  it("Blackheart's attacks gain piercing: his damage is dealt although you have a tough status card", () => {
    const hit = (heir: boolean): { readonly dealt: number[]; readonly tough: number } => {
      const base = heir ? withHeir("05").state : conjure(withBargain("05"), "22").state;
      const toughened = patch(base, identityOf(base), { statuses: { stunned: 0, confused: 0, tough: 1 } });
      const next = toNextRound(stackDeck(toughened, ["04", "13", "04"]));
      const bh = blackheartIn(next.state)!;
      return {
        dealt: damageFrom(next.events, bh, identityOf(next.state)).filter((n) => n > 0),
        tough: next.state.instances[identityOf(next.state)]!.statuses.tough,
      };
    };
    const plain = hit(false);
    // RRG 1.8 "Piercing" (p. 32): the attack discards the tough status card before damage is dealt, so nothing is prevented.
    expect(plain.dealt, "control: without it the tough status card prevents the damage").toEqual([]);
    expect(plain.tough, "and is discarded").toBe(0);
    const pierced = hit(true);
    expect(pierced.dealt.length, "with it the damage is dealt").toBe(1);
    expect(pierced.tough, "the tough status card is discarded before it").toBe(0);
  });

  it("when Blackheart activates against a player with Black-Hearted, he attacks the villain instead with +1 ATK, then Treacherous Heir is discarded and the villain attacks Blackheart with a boost card", () => {
    const { state, blackheart } = withHeir("24");
    const heir = hostedOn(state, blackheart, "45")!;
    const villain = villainOf(state);
    const next = toNextRound(stackDeck(state, ["04", "13", "04", "04"]));
    const [first, second] = attackedEnemy(next.events);
    expect(first, "Blackheart attacks the villain with ATK 2 + 1").toMatchObject({
      attackerInstanceId: blackheart,
      targetInstanceId: villain,
      damageDealt: 3,
    });
    expect(second, "then the villain attacks Blackheart").toMatchObject({
      attackerInstanceId: villain,
      targetInstanceId: blackheart,
    });
    expect(
      next.events.some((e) => e.type === "boostCardDealt" && e.enemyInstanceId === villain),
      "with a boost card",
    ).toBe(true);
    expect(next.state.instances[heir]!.attachedTo, "Treacherous Heir is discarded").toBeNull();
    expect(
      next.events.some((e) => e.type === "attackResolved" && e.enemyInstanceId === blackheart),
      "no attack on you",
    ).toBe(false);
    expect(damageFrom(next.events, blackheart, identityOf(next.state))).toEqual([]);
  });

  it("without Black-Hearted his activation is normal: he attacks you and the Heir stays", () => {
    const { state, blackheart } = withHeir("05");
    const next = toNextRound(stackDeck(state, ["04", "13", "04", "04"]));
    expect(next.events.some((e) => e.type === "attackResolved" && e.enemyInstanceId === blackheart)).toBe(true);
    expect(attackedEnemy(next.events)).toEqual([]);
    expect(hostedOn(next.state, blackheart, "45")).toBeDefined();
  });

  /** Hero Action on Treacherous Heir, paying by `branch` (0: discard a Bargain you control, 1: exhaust your identity). */
  const useHeir = (branch: 0 | 1) => {
    const { state, blackheart } = withHeir("05");
    const heir = hostedOn(state, blackheart, "45")!;
    const bargain = hostedOn(state, identityOf(state), "05")!;
    const used = drive(state, {
      type: "useAbility",
      playerId: P1,
      cardInstanceId: heir,
      abilityId: `${P}45.hero-action` as never,
      payment: [],
      costChoices: branch === 0 ? { sacrifice: [bargain] } : {},
      costSelection: { branch },
    });
    return { used, heir, bargain };
  };

  it("Hero Action: discard a Bargain attachment you control -> discard Treacherous Heir", () => {
    const { used, heir, bargain } = useHeir(0);
    expect(used.state.instances[heir]!.attachedTo, "Heir discarded").toBeNull();
    expect(used.state.instances[bargain]!.attachedTo, "Bargain discarded").toBeNull();
    expect(used.state.instances[identityOf(used.state)]!.exhausted, "identity not exhausted").toBe(false);
  });

  it("Hero Action: or exhaust your identity -> discard Treacherous Heir (the Bargain stays)", () => {
    const { used, heir, bargain } = useHeir(1);
    expect(used.state.instances[heir]!.attachedTo, "Heir discarded").toBeNull();
    expect(used.state.instances[identityOf(used.state)]!.exhausted, "identity exhausted").toBe(true);
    expect(used.state.instances[bargain]!.attachedTo, "Bargain stays").not.toBeNull();
  });
});

describe("Sinful Ambitions (25), When Revealed", () => {
  const ACCEPT_SHUFFLE = takes("Shuffle a Bargain");
  const toughOf = (s: GameState, id: InstanceId) => s.instances[id]!.statuses.tough;

  it("with Blackheart out of play, it gains surge", () => {
    const next = toNextRound(stackDeck(open(), ["04", "25", "13"]));
    expect(revealedCodes(next.events)).toEqual(["25", "13"]);
  });

  it("with Blackheart in play and the offer declined, it gains surge and he gets no tough status card", () => {
    const base = conjure(withBargain("05"), "22");
    const next = toNextRound(revealing(calm(base.state), "25", 1), takes("Decline"));
    expect(revealedCodes(next.events)).toEqual(["25", "04"]);
    expect(toughOf(next.state, base.id)).toBe(0);
    expect(hostedOn(next.state, identityOf(next.state), "05"), "the Bargain stays").toBeDefined();
  });

  it("accepted with a Bargain: the Bargain is shuffled into the encounter deck and Blackheart gets a tough status card, no surge", () => {
    const base = conjure(withBargain("05"), "22");
    const next = toNextRound(revealing(calm(base.state), "25", 1), ACCEPT_SHUFFLE);
    expect(revealedCodes(next.events), "no surge").toEqual(["25"]);
    expect(toughOf(next.state, base.id)).toBe(1);
    expect(hostedOn(next.state, identityOf(next.state), "05"), "the Bargain left your identity").toBeUndefined();
    const bargain = Object.values(next.state.instances).find((i) => String(i.cardId) === `${P}05`)!;
    expect(activeEncounterDeck(next.state).deck, "and is in the encounter deck").toContain(bargain.instanceId);
  });

  it("accepted with no Bargain: he still gets the tough status card, and there is no surge (RRG 'And': resolve as much as possible)", () => {
    const base = conjure(open(), "22");
    const next = toNextRound(revealing(calm(base.state), "25", 1), ACCEPT_SHUFFLE);
    expect(revealedCodes(next.events), "no surge").toEqual(["25"]);
    expect(toughOf(next.state, base.id)).toBe(1);
  });
});

describe("Lilith (41)", () => {
  /** Lilith (7 hit points) with 6 damage on her, P1's Spider-Man ready to attack her for 2. */
  const wounded = (state: GameState): { readonly state: GameState; readonly id: InstanceId } => {
    const made = conjure(state, "41");
    return { id: made.id, state: patch(made.state, made.id, { damage: 6 }) };
  };
  const attackHer = (s: GameState, id: InstanceId) =>
    drive(s, { type: "basicAttack", playerId: P1, attackerInstanceId: identityOf(s), targetInstanceId: id });
  const defeated = (s: GameState, id: InstanceId): boolean => activeEncounterDeck(s).discard.includes(id);

  it("cannot be defeated while a facedown Lilin minion is in play, and can once none is", () => {
    const army = withArmy();
    const her = wounded(army);
    const lilin = lilinByHand(her.state);
    const blocked = attackHer(lilin.state, her.id);
    expect(defeated(blocked.state, her.id), "a Lilin minion is in play").toBe(false);
    expect(blocked.state.instances[her.id]!.engagedWith, "she is still in play").toBe(P1);
    expect(lilinMinions(lilin.state)).toEqual([lilin.id]);
    const free = attackHer(her.state, her.id);
    expect(defeated(free.state, her.id), "no Lilin character in play").toBe(true);
  });

  it("cannot be defeated while an identity with Lilin Remaking is in play", () => {
    const remade = withBargain("43");
    const her = wounded(remade);
    expect(traitsOf(her.state, identityOf(her.state), deps)).toContain("LILIN");
    const blocked = attackHer(her.state, her.id);
    expect(defeated(blocked.state, her.id)).toBe(false);
    expect(blocked.state.instances[her.id]!.engagedWith).toBe(P1);
  });

  it("when she would activate against you with Lilin Army in play, the activation is cancelled and the top card of the encounter discard pile enters facedown, engaged with you, as a Lilin minion (1 ATK, 1 SCH, 1 hit point)", () => {
    const army = withArmy(withBargain("05"));
    const her = conjure(intoEncounterDiscard(army, "33", 1), "41", { atk: 1 });
    const top = activeEncounterDeck(her.state).discard[0]!;
    const next = toNextRound(stackDeck(calm(her.state), ["04", "13", "04"]));
    expect(
      next.events.some((e) => e.type === "attackResolved" && e.enemyInstanceId === her.id),
      "Lilith did not attack",
    ).toBe(false);
    expect(next.events.some((e) => e.type === "cardPutIntoPlayFacedown" && e.instanceId === top)).toBe(true);
    expect(isLilin(next.state, top), "the card is a Lilin minion").toBe(true);
    expect(next.state.instances[top]!.engagedWith).toBe(P1);
    expect(next.state.instances[top]!.faceup).toBe(false);
    expect(profileOf(next.state, top)).toEqual([1, 1, 1]);
    expect(activeEncounterDeck(next.state).discard).not.toContain(top);
  });

  it("without Lilin Army she activates normally", () => {
    const her = conjure(withBargain("05"), "41", { atk: 1 });
    const next = toNextRound(stackDeck(her.state, ["04", "13", "04"]));
    expect(next.events.some((e) => e.type === "attackResolved" && e.enemyInstanceId === her.id)).toBe(true);
    expect(lilinMinions(next.state)).toEqual([]);
  });
});

describe("Call of the Demoness (42)", () => {
  it("reveals Lilith (she engages you), puts Lilin Army into play, and her activation becomes a Lilin minion", () => {
    const next = toNextRound(stackDeck(open(), ["04", "42", "04", "04", "04", "04"]));
    const lilith = lilithIn(next.state);
    expect(lilith, "Lilith is in play engaged with you").toBeDefined();
    expect(live(next.state, "46"), "Lilin Army is in play").toBeDefined();
    expect(
      next.events.some((e) => e.type === "attackResolved" && e.enemyInstanceId === lilith),
      "her activation was cancelled",
    ).toBe(false);
    expect(lilinMinions(next.state).length, "a Lilin minion engaged with you instead").toBeGreaterThanOrEqual(1);
    expect(lilinMinions(next.state).map((id) => profileOf(next.state, id))).toContainEqual([1, 1, 1]);
  });
});

describe("Lilin Army (46)", () => {
  const WONDER_MAN = "wonder-man-justice";

  it("a card discarded from the top of the encounter deck by a player card (Scarlet Witch, 58014) becomes a facedown Lilin minion engaged with that player", () => {
    const army = withArmy(open({ starter: WONDER_MAN }));
    const seat = army.players[0]!;
    const witch = seat.deck.find((id) => String(army.instances[id]!.cardId) === "58014")!;
    expect(witch, "Scarlet Witch is in the deck").toBeDefined();
    const others = seat.hand.slice(0, 2);
    const inHand: GameState = {
      ...army,
      players: army.players.map((p) =>
        p.playerId === P1 ? { ...p, deck: p.deck.filter((id) => id !== witch), hand: [...p.hand, witch] } : p,
      ),
    };
    const top = activeEncounterDeck(inHand).deck[0]!;
    const played = drive(inHand, {
      type: "playCard",
      playerId: P1,
      cardInstanceId: witch,
      payment: others.map((fromHand) => ({ fromHand })),
      attachToInstanceId: null,
    });
    expect(
      played.events.some((e) => e.type === "cardPutIntoPlayFacedown" && e.instanceId === top),
      "put in facedown",
    ).toBe(true);
    expect(isLilin(played.state, top)).toBe(true);
    expect(played.state.instances[top]!.engagedWith).toBe(P1);
    expect(activeEncounterDeck(played.state).discard).not.toContain(top);
  });

  it("a card discarded by a treachery (Meager Request's boost, 20) becomes one too, and only once per player per round: the next discards stay in the discard pile", () => {
    const army = withArmy();
    // The villain's boost card is Meager Request: after the activation, cards are discarded until a Bargain attachment is.
    const staged = stackDeck(calm(army), ["20", "13", "12", "06", "13", "13"]);
    const [, first, second] = activeEncounterDeck(staged).deck.slice(0, 3) as [InstanceId, InstanceId, InstanceId];
    const next = toNextRound(staged);
    expect(isLilin(next.state, first), "the first card discarded is a Lilin minion").toBe(true);
    expect(next.state.instances[first]!.engagedWith).toBe(P1);
    expect(isLilin(next.state, second), "the second is not (once per player per round)").toBe(false);
    expect(activeEncounterDeck(next.state).discard, "it stays in the discard pile").toContain(second);
  });

  it("a Bargain attachment Lilin Army takes is never discarded, so Meager Request's boost keeps searching and reveals the next one (#1552, reading A)", () => {
    const army = withArmy();
    // Meager Request (20) is the villain's boost card; its search hits Gluttonous Restoration (06, a Bargain) first.
    const staged = stackDeck(calm(army), ["20", "06", "13", "07", "04", "04"]);
    const [, taken, passed, next] = activeEncounterDeck(staged).deck.slice(0, 4) as [
      InstanceId,
      InstanceId,
      InstanceId,
      InstanceId,
    ];
    const round = toNextRound(staged);
    expect(isLilin(round.state, taken), "the first Bargain is a Lilin minion").toBe(true);
    expect(
      round.events.some((e) => e.type === "cardDiscardedFromEncounterDeck" && e.instanceId === taken),
      "and was never discarded",
    ).toBe(false);
    expect(activeEncounterDeck(round.state).discard, "nor is it in the discard pile").not.toContain(taken);
    expect(activeEncounterDeck(round.state).discard, "the search went on").toContain(passed);
    expect(
      round.events.some((e) => e.type === "encounterCardRevealed" && e.instanceId === next),
      "and revealed the next Bargain (Lusting Existence, 07)",
    ).toBe(true);
  });

  it("the limit is once per round: in each round one discarded card (Black-Hearted's, 24) becomes a Lilin minion", () => {
    const army = withArmy(withBargain("24"));
    const discardOne = (s: GameState) => (s.pendingChoice!.prompt.kind === "chooseNumber" ? ["1"] : takes()(s));
    const roundOf = (s: GameState) => {
      const staged = stackDeck(calm(s), ["13", "12", "14", "15", "13", "13"]);
      const [first] = activeEncounterDeck(staged).deck;
      return { first: first!, next: toNextRound(staged, discardOne) };
    };
    const one = roundOf(army);
    const two = roundOf(one.next.state);
    expect(isLilin(one.next.state, one.first)).toBe(true);
    expect(isLilin(two.next.state, two.first), "again the next round").toBe(true);
    expect(lilinMinions(two.next.state).length).toBeGreaterThanOrEqual(2);
  });

  it("a defeated facedown Lilin minion ends at the bottom of the encounter discard pile", () => {
    const army = withArmy();
    const staged = intoEncounterDiscard(army, "12", 3);
    const lilin = lilinByHand(staged);
    expect(profileOf(lilin.state, lilin.id)).toEqual([1, 1, 1]);
    const hit = drive(lilin.state, {
      type: "basicAttack",
      playerId: P1,
      attackerInstanceId: identityOf(lilin.state),
      targetInstanceId: lilin.id,
    });
    const pile = activeEncounterDeck(hit.state).discard;
    expect(pile[pile.length - 1], "at the bottom").toBe(lilin.id);
    expect(pile.length).toBeGreaterThan(3);
    expect(isLilin(hit.state, lilin.id), "and no longer a minion").toBe(false);
  });
});

describe("Lilin Remaking (43)", () => {
  it("gives your identity the Mystic and Lilin traits, retaliate 2 and villainous", () => {
    const state = withBargain("43");
    const id = identityOf(state);
    const traits = traitsOf(state, id, deps);
    expect(traits).toContain("MYSTIC");
    expect(traits).toContain("LILIN");
    const keywords = keywordsOf(state, id, deps);
    expect(keywords.find((k) => k.name === "retaliate")).toMatchObject({ value: 2 });
    expect(keywords.some((k) => k.name === "villainous")).toBe(true);
  });
});

describe("Spawn Magic (44), When Revealed", () => {
  it("with Lilin Army in play, the top 2 cards of the encounter discard pile enter facedown, engaged with you, as Lilin minions", () => {
    const army = withArmy(withBargain("05"));
    const staged = intoEncounterDiscard(army, "13", 2);
    const [a, b] = activeEncounterDeck(staged).discard.slice(0, 2) as [InstanceId, InstanceId];
    const next = toNextRound(revealing(calm(staged), "44"));
    for (const id of [a, b]) {
      expect(isLilin(next.state, id), `${id} is a Lilin minion`).toBe(true);
      expect(next.state.instances[id]!.engagedWith).toBe(P1);
      expect(profileOf(next.state, id)).toEqual([1, 1, 1]);
    }
  });

  it("without Lilin Army, you are dealt 1 facedown encounter card", () => {
    const next = toNextRound(revealing(open(), "44"));
    const dealt = next.events.filter((e) => e.type === "encounterCardDealt");
    // The villain phase's own deal, then Spawn Magic's.
    expect(dealt.length).toBe(2);
    expect(lilinMinions(next.state)).toEqual([]);
  });
});

describe("Exposing Intentions (14), Forced Interrupt", () => {
  /** Exposing Intentions in play from the villain phase before: the state is a round 3 player phase, Deathless Persistence on P1. */
  const exposing = (): GameState => toNextRound(revealing(calm(withBargain("26")), "14")).state;
  const atTurnStart = (s: GameState): boolean =>
    s.pendingChoice?.prompt.kind === "chooseTriggers" && JSON.stringify(s.pendingChoice.prompt).includes("turnStarted");

  it("puts 1 additional card into Damnation for a batch of cards, not one for each card", () => {
    const state = exposing();
    expect(live(state, "14"), "Exposing Intentions is in play").toBeDefined();
    const bargain = hostedOn(state, identityOf(state), "26")!;
    const counted = patch(state, bargain, { counters: { corrupt: 3 } });
    // Round 3 ends (its limit is used by the turn-end Hidden Clause); round 4 begins with Deathless Persistence's
    // Response setting aside 3 cards at once.
    const paused = drive(quiet(counted), { type: "endTurn", playerId: P1 }, takes(), atTurnStart);
    const before = damnation(paused.state).length;
    const done = drive(paused.state, null, takes("26.response"));
    expect(damnation(done.state).length - before, "3 cards and 1 additional").toBe(4);
  });

  it("only once per round per player: a second batch in the same round adds none", () => {
    const state = exposing();
    const bargain = hostedOn(state, identityOf(state), "26")!;
    const counted = patch(state, bargain, { counters: { corrupt: 3 } });
    const before = damnation(counted).length;
    // The turn-end Hidden Clause (1 card, +1 additional), then Soul Gambling's 3 cards in the same round (+0).
    const next = toNextRound(revealing(counted, "30"));
    expect(damnation(next.state).length - before).toBe(1 + 1 + 3);
  });

  it("another player's batch does: each player gets their own additional card in a round", () => {
    // Every player ends their turn, in the order the first player token gives; the villain phase plays on.
    const endRound = (s: GameState, pick: (s: GameState) => readonly string[] = takes()) => {
      let current = s;
      for (let turn = 0; turn < s.players.length; turn++) {
        const active = (current.step as { activePlayerId?: string }).activePlayerId as typeof P1;
        current = drive(current, { type: "endTurn", playerId: active }, pick).state;
      }
      return { state: current };
    };
    // Round 1: Mephisto activates against each player (two boost cards), then P1 reveals and accepts Endless Greed.
    const base = endRound(stackDeck(open({ seats: 2 }), ["04", "04", "05", "13", "04", "04"]), ACCEPT).state;
    expect(hostedOn(base, identityOf(base, 0), "05"), "P1 carries a Bargain").toBeDefined();
    // A Bargain on the second player's identity too, by surgery.
    const second = base.players[1]!.identity.instanceId;
    const spare = activeEncounterDeck(base).deck[0]!;
    const deckId = activeEncounterDeckId(base);
    const both: GameState = {
      ...patch(patch(base, spare, { cardId: `${P}06` as never, faceup: true, attachedTo: second }), second, {
        attachments: [...base.instances[second]!.attachments, spare],
      }),
      encounterDecks: {
        ...base.encounterDecks,
        [deckId]: { deck: activeEncounterDeck(base).deck.slice(1), discard: activeEncounterDeck(base).discard },
      },
    };
    // Round 2: Exposing Intentions is revealed (the Bargains keep Mephisto from activating).
    const withScheme = endRound(stackDeck(calm(both), ["14", "13", "04", "04"])).state;
    expect(live(withScheme, "14"), "Exposing Intentions is in play").toBeDefined();
    const before = damnation(withScheme).length;
    const next = endRound(stackDeck(calm(withScheme), ["13", "13", "13"]));
    const added = damnation(next.state).slice(before);
    const byOwner = (owner: string) => added.filter((id) => next.state.instances[id]!.ownerId === owner).length;
    // Hidden Clause puts 1[per_hero] = 2 cards with two heroes, and the card adds 1 for the batch, once per player.
    expect(byOwner("p1"), "P1: Hidden Clause's 2 cards and 1 additional").toBe(3);
    expect(byOwner("p2"), "P2: Hidden Clause's 2 cards and 1 additional (not shared with P1's limit)").toBe(3);
  });
});
