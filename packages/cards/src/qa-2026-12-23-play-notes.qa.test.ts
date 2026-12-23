/**
 * Play notes of 2026-12-23 (issue #1655, bluefireF5ran), the cards that judged "the last threat" by what the scheme
 * holds afterwards, Power Stone's attacker and Professor X's options, on real cards at the Rhino table
 * (`testing/qa-bench.ts`).
 *
 * Sources:
 * - FFG rulings Oct 10, 2025 and Dec 4, 2026 (2): the last threat was removed when a removal took it, whatever threat
 *   the scheme (or the stage it advanced to) holds right after. The Search for Spiral (39016) puts its own back.
 * - RRG 1.8 "Ally" (p. 7), "You, Your" (p. 49): an ally's attack is the ally's, not its controller's hero's.
 * - RRG 1.8 "Choose (Option)" (p. 12), "Stalwart" (p. 40), "Status Cards" (p. 41): an option of a player card that
 *   cannot be at least partially resolved cannot be chosen.
 */
import { cardId, PLAYABLE_CARDS } from "@mc/content";
import { activeEncounterDeck, type Command, type GameState, type InstanceId } from "@mc/engine";
import { describe, expect, it } from "vitest";
import { endTurn, identityOf, inst, P1, patchInstance, payWith, play, playerOf, use } from "./testing/harness.js";
import { conjure, drive, intoPlay, type Picks, rhino } from "./testing/qa-bench.js";
import { encounterCardInVillainArea, withForm } from "./testing/staging.js";
import { PLAYABLE_DEPS } from "./playable/index.js";
import { withPlainMinion } from "./testing/wave10-engine-qa-bench.js";

const SPIRAL = "39016";
const villainOf = (s: GameState): InstanceId => s.villains[0]!.instanceId;
const handOf = (s: GameState): number => playerOf(s, P1).hand.length;

/** The top encounter card relabeled `code` and put into the villain area with `threat`. */
function scheme(state: GameState, code: string, threat: number): { state: GameState; id: InstanceId } {
  const top = activeEncounterDeck(state).deck[0]!;
  return encounterCardInVillainArea(patchInstance(state, top, { cardId: cardId(code) }), code, threat);
}

/** The top encounter card relabeled `code` and attached to `host`. */
function attach(state: GameState, code: string, host: InstanceId): { state: GameState; id: InstanceId } {
  const id = activeEncounterDeck(state).deck[0]!;
  const deckId = Object.keys(state.encounterDecks)[0]!;
  const pile = state.encounterDecks[deckId]!;
  const moved: GameState = {
    ...state,
    encounterDecks: { ...state.encounterDecks, [deckId]: { ...pile, deck: pile.deck.filter((i) => i !== id) } },
  };
  const attached = patchInstance(moved, id, { cardId: cardId(code), attachedTo: host, faceup: true });
  return { state: patchInstance(attached, host, { attachments: [...inst(attached, host).attachments, id] }), id };
}

interface Case {
  readonly code: string;
  readonly name: string;
  readonly deck?: string;
  readonly cost: number;
  readonly form?: "alterEgo";
  /** Threat the card's own thwart or removal takes. */
  readonly takes: number;
  readonly labels?: readonly string[];
  /** Whether the "last threat" part happened, read from the table before the card is played and after. */
  readonly happened: (before: GameState, after: GameState, minion: InstanceId) => boolean;
}
const EVENTS: readonly Case[] = [
  {
    code: "35011",
    name: "Track by Scent",
    cost: 2,
    takes: 3,
    happened: (before, after) => handOf(after) === handOf(before) - 3 + 2,
  },
  {
    code: "29005",
    name: "Fly Over",
    deck: "ironheart-leadership",
    cost: 2,
    takes: 3,
    happened: (before, after) => {
      const progress = (s: GameState) => inst(s, identityOf(s)).counters.progress ?? 0;
      return progress(after) === progress(before) + 2;
    },
  },
  {
    code: "37009",
    name: "Creole Charmer",
    deck: "gambit-justice",
    cost: 2,
    form: "alterEgo",
    takes: 3,
    happened: (_, after) => inst(after, villainOf(after)).statuses.confused === 1,
  },
  {
    code: "56009",
    name: "Feline Senses",
    deck: "tigra-aggression",
    cost: 2,
    takes: 3,
    happened: (_, after, minion) => inst(after, minion).statuses.stunned === 1,
  },
  {
    code: "56039",
    name: "Impersonation",
    deck: "hulkling-protection",
    cost: 2,
    takes: 4,
    labels: ["Change to alter-ego form"],
    happened: (_, after) => playerOf(after, P1).identity.form === "alterEgo",
  },
];

describe("'if this removes the last threat' is judged by the removal, not by the threat the scheme holds afterwards", () => {
  const stage = (c: Case, code: string, threat: number) => {
    const base = withPlainMinion(rhino(1, c.deck));
    const placed = scheme(c.form ? withForm(base.state, c.form) : base.state, code, threat);
    const given = conjure(placed.state, c.code);
    const command = play(P1, given.id, payWith(given.state, P1, c.cost, [given.id]));
    const played = drive(given.state, command, { target: placed.id, ...(c.labels ? { labels: c.labels } : {}) });
    expect(played.accepted).toBe(true);
    return { before: given.state, after: played.state, scheme: placed.id, minion: base.id };
  };
  describe.each(EVENTS)("$name ($code)", (c) => {
    it("The Search for Spiral refills after its last threat is removed: it still counts", () => {
      const r = stage(c, SPIRAL, c.takes);
      expect(inst(r.after, r.scheme).threat).toBeGreaterThan(0);
      expect(c.happened(r.before, r.after, r.minion)).toBe(true);
    });
    it("one threat more than it takes: nothing", () => {
      const r = stage(c, SPIRAL, c.takes + 1);
      expect(inst(r.after, r.scheme).threat).toBe(1);
      expect(c.happened(r.before, r.after, r.minion)).toBe(false);
    });
  });

  /**
   * Escape the Museum with The Missing Milano (16082a) holding `threat`: it advances when its last threat is removed.
   */
  const milano = (threat: number): GameState => {
    const base = rhino(1, "core-spider-man-justice", "escape-the-museum");
    return patchInstance(base, base.mainScheme.instanceId, { threat });
  };
  it.each([
    [0, 2],
    [1, 0],
  ])("Track by Scent (35011) on The Missing Milano, the reported case: %i threat left, %i drawn", (left, drawn) => {
    const given = conjure(milano(3 + left), "35011");
    const main = given.state.mainScheme.instanceId;
    const command = play(P1, given.id, payWith(given.state, P1, 2, [given.id]));
    const played = drive(given.state, command, { target: main });
    expect(played.accepted).toBe(true);
    expect(played.state.mainScheme.stageIndex).toBe(left === 0 ? 1 : 0);
    expect(inst(played.state, main).threat).toBeGreaterThan(0);
    expect(handOf(played.state)).toBe(handOf(given.state) - 3 + drawn);
  });

  it.each([
    [0, 0],
    [1, 1],
  ])("Electromagnetic Blast (49008): %i threat left, %i of the villain's Azazel's Swords kept", (left, kept) => {
    const base = rhino(1, "magneto-leadership");
    const sword = attach(base, "48029", villainOf(base)); // Azazel's Sword: Hero Response
    const placed = scheme(sword.state, SPIRAL, 3 + left);
    const given = conjure(placed.state, "49008");
    const command = play(P1, given.id, payWith(given.state, P1, 2, [given.id]));
    const played = drive(given.state, command, { target: placed.id, use: [sword.id] });
    expect(played.accepted).toBe(true);
    expect(inst(played.state, placed.id).threat).toBeGreaterThan(0);
    expect(inst(played.state, villainOf(base)).attachments.filter((id) => id === sword.id)).toHaveLength(kept);
  });

  describe("cards that answer the hero's thwart", () => {
    /**
     * The hero makes a basic thwart against The Search for Spiral, whose threat is what the thwart takes, plus `left`.
     */
    const thwart = (state: GameState, thw: number, left: number, picks: Picks) => {
      const placed = scheme(state, SPIRAL, thw + left);
      const command: Command = {
        type: "basicThwart",
        playerId: P1,
        thwarterInstanceId: identityOf(placed.state),
        schemeInstanceId: placed.id,
      };
      const played = drive(placed.state, command, picks);
      expect(played.accepted).toBe(true);
      expect(inst(played.state, placed.id).threat).toBeGreaterThan(0);
      return played.state;
    };

    it.each([
      [0, 2],
      [1, 4],
    ])("Making an Entrance (20013): %i threat left, the hero has %i damage", (left, damage) => {
      const base = rhino(1, "venom-justice");
      const given = conjure(patchInstance(base, identityOf(base), { damage: 4 }), "20013");
      const after = thwart(given.state, 3, left, { use: ["20013"], pay: 1 });
      expect(playerOf(after, P1).discard).toContain(given.id);
      expect(inst(after, identityOf(after)).damage).toBe(damage);
    });

    it.each([
      [0, false, 1],
      [1, true, 0],
    ])("Unleash Nova Force (28006): %i threat left, exhausted %s, %i drawn", (left, exhausted, drawn) => {
      const base = rhino(1, "nova-aggression");
      const given = conjure(base, "28006");
      const cast = drive(given.state, play(P1, given.id, payWith(given.state, P1, 1, [given.id]))).state;
      const after = thwart(cast, 1, left, {});
      expect(inst(after, identityOf(after)).exhausted).toBe(exhausted);
      expect(handOf(after)).toBe(handOf(cast) + drawn);
    });

    it.each([
      [0, false],
      [1, true],
    ])("Justice Served (22014) on a main scheme that advances: %i threat left, exhausted %s", (left, exhausted) => {
      const served = intoPlay(milano(1 + left), "22014");
      const main = served.state.mainScheme.instanceId;
      const command: Command = {
        type: "basicThwart",
        playerId: P1,
        thwarterInstanceId: identityOf(served.state),
        schemeInstanceId: main,
      };
      const after = drive(served.state, command, { target: main, use: ["22014"] }).state;
      expect(after.mainScheme.stageIndex).toBe(left === 0 ? 1 : 0);
      expect(inst(after, main).threat).toBeGreaterThan(0);
      expect(inst(after, identityOf(after)).exhausted).toBe(exhausted);
    });

    it.each([
      [0, false],
      [1, true],
    ])("Justice Served (22014): %i threat left, exhausted %s", (left, exhausted) => {
      const served = intoPlay(rhino(), "22014");
      const after = thwart(served.state, 1, left, { use: ["22014"] });
      expect(inst(after, identityOf(after)).exhausted).toBe(exhausted);
      expect(playerOf(after, P1).discard.includes(served.id)).toBe(!exhausted);
    });

    it.each([
      [0, 7],
      [1, 4],
    ])("Waylay (47014): %i threat left, %i damage", (left, damage) => {
      const given = conjure(rhino(1, "jubilee-justice"), "47014");
      const villain = villainOf(given.state);
      const thw = 1;
      const after = thwart(given.state, thw, left, { use: ["47014"], pay: 3 });
      expect(inst(after, villain).damage).toBe(damage);
    });
  });
});

describe("Power Stone (16149): only a hero or a villain takes it by dealing 3 damage with an attack", () => {
  const stoneOn = (state: GameState, host: InstanceId) => attach(state, "16149", host);
  const attackBy = (s: GameState, attacker: InstanceId): Command => ({
    type: "basicAttack",
    playerId: P1,
    attackerInstanceId: attacker,
    targetInstanceId: villainOf(s),
  });

  it("an ally that deals the villain 3 damage leaves it where it is; a hero that does takes it", () => {
    const hulk = intoPlay(rhino(), "01050"); // Hulk: 3 ATK
    const stone = stoneOn(hulk.state, villainOf(hulk.state));
    const byAlly = drive(stone.state, attackBy(stone.state, hulk.id));
    expect(inst(byAlly.state, villainOf(byAlly.state)).damage).toBeGreaterThanOrEqual(3);
    expect(inst(byAlly.state, stone.id).attachedTo).toBe(villainOf(stone.state));

    const swing = conjure(stone.state, "01005"); // Swinging Web Kick: 8 damage
    const command = play(P1, swing.id, payWith(swing.state, P1, 3, [swing.id]));
    const byHero = drive(swing.state, command, { target: villainOf(swing.state) });
    expect(inst(byHero.state, stone.id).attachedTo).toBe(identityOf(stone.state));
  });

  it("a minion that deals the hero 3 damage leaves it on the hero", () => {
    const base = withPlainMinion(rhino());
    const sandman = patchInstance(base.state, base.id, { cardId: cardId("01102") }); // Sandman: 3 ATK
    const quiet = patchInstance(sandman, villainOf(sandman), {
      statuses: { ...inst(sandman, villainOf(sandman)).statuses, stunned: 1 },
    });
    const calm = patchInstance(quiet, quiet.mainScheme.instanceId, { threat: 0 });
    const stone = stoneOn(calm, identityOf(calm));
    const after = drive(stone.state, endTurn(), { defend: "decline" });
    expect(after.accepted).toBe(true);
    expect(inst(after.state, identityOf(after.state)).damage).toBeGreaterThanOrEqual(3);
    expect(inst(after.state, stone.id).attachedTo).toBe(identityOf(after.state));
  });
});

describe("Professor X (32019): an option that would only give a status card with no room is not offered", () => {
  const offered = (change: (s: GameState, minion: InstanceId) => GameState): readonly string[] => {
    const base = withPlainMinion(rhino(1, "colossus-protection"));
    const tired = patchInstance(base.state, identityOf(base.state), { exhausted: true });
    const given = conjure(change(tired, base.id), "32019");
    const played = drive(given.state, play(P1, given.id, payWith(given.state, P1, 3, [given.id])));
    expect(played.accepted).toBe(true);
    return played.events.flatMap((e) =>
      e.type === "choiceRequested" && e.choice.prompt.kind === "chooseOption"
        ? e.choice.options.map((o) => o.label)
        : [],
    );
  };
  const status = (s: GameState, id: InstanceId, name: "confused" | "stunned") =>
    patchInstance(s, id, { statuses: { ...inst(s, id).statuses, [name]: 1 } });
  /** The villain card behind `id` printed with one more keyword in this game's pool. */
  const withKeyword = (s: GameState, id: InstanceId, name: "stalwart" | "steady"): GameState => {
    const code = inst(s, id).cardId;
    const card = s.cardPool[code]!;
    if (card.type !== "villain") throw new Error("not a villain");
    const sides = card.sides.map((side) => ({
      ...side,
      stages: side.stages.map((printed) => ({ ...printed, keywords: [...printed.keywords, { name }] })),
    })) as unknown as typeof card.sides;
    return { ...s, cardPool: { ...s.cardPool, [code]: { ...card, sides } } };
  };
  const CONFUSE = "Confuse the villain";
  const STUN = "Stun a minion";
  const READY = "Ready an X-MEN character";

  it("all three with room for each", () => {
    expect(offered((s) => s)).toEqual([CONFUSE, STUN, READY]);
  });
  it("a confused villain, or one with stalwart, cannot be chosen to be confused", () => {
    expect(offered((s) => status(s, villainOf(s), "confused"))).toEqual([STUN, READY]);
    expect(offered((s) => withKeyword(s, villainOf(s), "stalwart"))).toEqual([STUN, READY]);
  });
  it("the sheet is told why: the villain, already confused or stalwart, or the only minion, already stunned", () => {
    const why = (change: (s: GameState, minion: InstanceId) => GameState) => {
      const plainMinion = withPlainMinion(rhino(1, "colossus-protection"));
      const base = change(plainMinion.state, plainMinion.id);
      const given = conjure(patchInstance(base, identityOf(base), { exhausted: true }), "32019");
      const played = drive(given.state, play(P1, given.id, payWith(given.state, P1, 3, [given.id])));
      return played.events.flatMap((e) =>
        e.type === "choiceRequested" && e.choice.prompt.kind === "chooseOption"
          ? (e.choice.prompt.unavailable?.options ?? []).map((o) => o.missing?.blocked)
          : [],
      );
    };
    const blocked = (s: GameState, cause: string) => ({ instanceId: villainOf(s), status: "confused", cause });
    const plain = rhino(1, "colossus-protection");
    expect(why((s) => status(s, villainOf(s), "confused"))).toEqual([blocked(plain, "statusHeld")]);
    expect(why((s) => withKeyword(s, villainOf(s), "stalwart"))).toEqual([blocked(plain, "stalwart")]);
    const only = withPlainMinion(plain).id;
    expect(why((s, minion) => status(s, minion, "stunned"))).toEqual([
      { instanceId: only, status: "stunned", cause: "statusHeld" },
    ]);
  });
  it("stunning a minion offers only the one with room for the card", () => {
    const first = withPlainMinion(rhino(1, "colossus-protection"));
    const second = withPlainMinion(status(first.state, first.id, "stunned"));
    const given = conjure(second.state, "32019");
    const played = drive(given.state, play(P1, given.id, payWith(given.state, P1, 3, [given.id])), {
      labels: [STUN],
      target: first.id,
    });
    expect(second.id).not.toBe(first.id);
    expect(inst(played.state, second.id).statuses.stunned).toBe(1);
  });
  it("a steady villain with one confused card who then cannot be confused is not called already confused", () => {
    const base = withPlainMinion(rhino(1, "colossus-protection")).state;
    const villain = villainOf(base);
    const steady = withKeyword(status(base, villain, "confused"), villain, "steady");
    const helmet = attach(steady, "32147", villain); // Magneto's Helmet: "Magneto cannot be … confused."
    const given = conjure(patchInstance(helmet.state, identityOf(base), { exhausted: true }), "32019");
    const played = drive(given.state, play(P1, given.id, payWith(given.state, P1, 3, [given.id])));
    const causes = played.events.flatMap((e) =>
      e.type === "choiceRequested" && e.choice.prompt.kind === "chooseOption"
        ? (e.choice.prompt.unavailable?.options ?? []).map((o) => o.missing?.blocked?.cause)
        : [],
    );
    expect(causes).toEqual(["cannotHave"]);
  });
  it("no option at all: nothing is chosen, and the reasons for all three are reported", () => {
    const base = rhino(1, "colossus-protection");
    const given = conjure(status(base, villainOf(base), "confused"), "32019");
    const played = drive(given.state, play(P1, given.id, payWith(given.state, P1, 3, [given.id])));
    expect(played.accepted).toBe(true);
    expect(played.events.filter((e) => e.type === "optionChosen")).toEqual([]);
    const none = played.events.flatMap((e) => (e.type === "noOptionAvailable" ? [e.unavailable] : []));
    expect(none.flatMap((u) => u.options.map((o) => o.reason))).toEqual(["noTarget", "noTarget", "noTarget"]);
    expect(none.map((u) => [u.sourceInstanceId, u.options.map((o) => o.label)])).toEqual([
      [given.id, [CONFUSE, STUN, READY]],
    ]);
  });
  it("a tough status card with no room says why too: New and Improved (29007) with Ironheart already tough", () => {
    const base = rhino(1, "ironheart-leadership");
    const me = identityOf(base);
    const tough = { exhausted: true, statuses: { stunned: 0, confused: 0, tough: 1 } };
    const given = conjure(patchInstance(base, me, tough), "29007");
    const played = drive(given.state, play(P1, given.id, payWith(given.state, P1, 3, [given.id])));
    const barred = played.events.flatMap((e) =>
      e.type === "choiceRequested" && e.choice.prompt.kind === "chooseOption"
        ? (e.choice.prompt.unavailable?.options ?? [])
        : [],
    );
    expect(barred.map((o) => o.missing?.blocked)).toContainEqual({
      instanceId: me,
      status: "tough",
      cause: "statusHeld",
    });
  });
  it("a villain with steady that is confused once has room for a second", () => {
    expect(offered((s) => withKeyword(status(s, villainOf(s), "confused"), villainOf(s), "steady"))).toEqual([
      CONFUSE,
      STUN,
      READY,
    ]);
  });
  it("the only minion is already stunned: Stun a minion is not offered", () => {
    expect(offered((s, minion) => status(s, minion, "stunned"))).toEqual([CONFUSE, READY]);
  });
  it("no exhausted X-MEN character: Ready is not offered", () => {
    expect(offered((s) => patchInstance(s, identityOf(s), { exhausted: false }))).toEqual([CONFUSE, STUN]);
  });
});

describe("Tic-Tac-Toe (44057) with only Robert Kelly (32066) damaged, whom player cards cannot heal", () => {
  it("cannot be used, so no resource is spent; with the hero damaged too it can", () => {
    const base = rhino(1, "core-spider-man-justice", "sabretooth");
    const card = intoPlay(base, "44057");
    const kelly = Object.keys(card.state.instances).find((id) => card.state.instances[id]!.cardId === "32066")!;
    const hurt = patchInstance(card.state, kelly as InstanceId, { damage: 1 });
    const action = use(P1, card.id, "44057.tic-tac-toe-action");
    expect(drive(hurt, action).accepted).toBe(false);
    expect(drive(patchInstance(hurt, identityOf(hurt), { damage: 1 }), action).accepted).toBe(true);
  });
});

describe("Tic-Tac-Toe (44057) and Blackout (44053): a resource that was never generated pays for nothing", () => {
  // Grim Resolve (43010): "Resource: Exhaust Grim Resolve and take 1 damage → generate a [wild] resource." Wiggle Room
  // (05005) prevents that damage, so its cost is not paid (RRG 1.8 "Cost", p. 14; #1235) and nothing covers the spend.
  it.each([
    ["44053", "44053.blackout-action", { tokens: 1, damage: 4, threat: 7 }],
    ["44057", "44057.tic-tac-toe-action", { tokens: 1, damage: 3, threat: 8 }],
  ])("%s: with Grim Resolve's damage prevented nothing moves and no token is placed", (code, ability, paid) => {
    const run = (...interrupts: readonly string[]) => {
      const card = intoPlay(rhino(), code);
      const grim = intoPlay(card.state, "43010", {}, 3);
      const me = identityOf(grim.state);
      const empty = { ...grim.state, players: grim.state.players.map((p) => ({ ...p, hand: [] })) };
      const given = conjure(patchInstance(empty, me, { damage: 3 }), "05005");
      const picks = { target: me, use: ["43010", ...interrupts] };
      const { state, accepted } = drive(given.state, use(P1, card.id, ability), picks);
      expect(accepted).toBe(true);
      expect(inst(state, grim.id).exhausted).toBe(true);
      const tokens = Object.values(inst(state, card.id).counters).reduce((sum, n) => sum + n, 0);
      return { tokens, damage: inst(state, me).damage, threat: inst(state, state.mainScheme.instanceId).threat };
    };
    // Paid: 1 damage taken for the resource, then 1 threat leaves the scheme, or 1 damage the hero.
    expect(run()).toEqual(paid);
    expect(run("05005")).toEqual({ tokens: 0, damage: 3, threat: 8 });
  });
});

describe('Nerve Strike (63019): stun or confuse "that enemy" is asked only while it is in play', () => {
  const strike = (damage: number) => {
    const base = withPlainMinion(rhino());
    const hp = inst(patchInstance(base.state, base.id, { cardId: cardId("01102") }), base.id); // Sandman: 4 hit points
    const given = conjure(patchInstance(base.state, base.id, { ...hp, damage }), "63019");
    return drive(given.state, play(P1, given.id, payWith(given.state, P1, 3, [given.id])), { target: base.id });
  };
  const asked = (events: ReturnType<typeof strike>["events"]) =>
    events.filter((e) => e.type === "choiceRequested" && e.choice.prompt.kind === "chooseOption").length;

  it("an enemy that survives: asked", () => {
    expect(asked(strike(0).events)).toBe(1);
  });
  it("an enemy the attack defeats: nothing is asked, and no choice is reported as lost", () => {
    const { accepted, events } = strike(2);
    expect(accepted).toBe(true);
    expect(asked(events)).toBe(0);
    expect(events.filter((e) => e.type === "noOptionAvailable")).toEqual([]);
  });
});

describe("Athletic Conditioning (13034): not played for nothing", () => {
  it("is refused with neither status card, and playable with one", () => {
    const { state, id } = conjure(rhino(), "13034");
    const cast = (s: GameState) => drive(s, play(P1, id, payWith(s, P1, 1, [id])));
    expect(cast(state).accepted).toBe(false);
    const stunned = patchInstance(state, identityOf(state), { statuses: { stunned: 1, confused: 0, tough: 0 } });
    const after = cast(stunned);
    expect(after.accepted).toBe(true);
    expect(inst(after.state, identityOf(after.state)).statuses.stunned).toBe(0);
  });
});

describe("Steel Fist (32008): the tough card is asked for only while that enemy is in play", () => {
  it("defeats a minion: nothing more is asked, and the tough card stays", () => {
    const base = withPlainMinion(rhino(1, "colossus-protection"));
    const hero = identityOf(base.state);
    const weak = patchInstance(base.state, base.id, { cardId: cardId("01102") }); // Sandman: 4 hit points
    const tough = patchInstance(weak, hero, { statuses: { stunned: 0, confused: 0, tough: 1 } });
    const given = conjure(tough, "32008");
    const after = drive(given.state, play(P1, given.id, payWith(given.state, P1, 2, [given.id])), {
      target: base.id,
      labels: ["stun and confuse"],
    });
    expect(after.accepted).toBe(true);
    expect(playerOf(after.state, P1).playArea).not.toContain(base.id);
    expect(inst(after.state, hero).statuses.tough).toBe(1);
  });
});

describe("a player card's choice of which status card to give asks for a character with room for it", () => {
  interface Node {
    readonly kind?: string;
    readonly slot?: string;
    readonly query?: {
      readonly canTakeStatus?: string;
      readonly anyOf?: readonly { readonly canTakeStatus?: string }[];
    };
    readonly target?: { readonly kind?: string; readonly slot?: string };
    readonly replacing?: string;
    readonly then?: readonly Node[];
    readonly options?: readonly { readonly effects: readonly Node[] }[];
  }
  const asksForRoom = (choice: Node): boolean =>
    choice.query?.canTakeStatus !== undefined || (choice.query?.anyOf ?? []).some((q) => q.canTakeStatus !== undefined);
  const givesTo = (effect: Node, slot: string | undefined): boolean =>
    effect.kind === "giveStatus" && effect.replacing === undefined && effect.target?.slot === slot;
  /** The target choices that only pick who gets a status card, and do not ask for room for it. */
  const careless = (value: unknown): readonly Node[] => {
    if (value === null || typeof value !== "object") return [];
    if (!Array.isArray(value)) return Object.values(value).flatMap(careless);
    const list = value as readonly Node[];
    const found = list.filter((choice, i) => {
      if (choice?.kind !== "chooseTarget" || asksForRoom(choice)) return false;
      // The status choice, or a check that somebody was chosen around it (The Pericles, Hex Bolt).
      const after = list[i + 1];
      const next = after?.kind === "if" ? after.then?.[0] : after;
      if (next?.kind !== "chooseOne") return false;
      return next.options!.every((o) => o.effects.length > 0 && o.effects.every((e) => givesTo(e, choice.slot)));
    });
    return [...found, ...list.flatMap(careless)];
  };
  /** The same for an option that chooses its own character: "Stun a minion". */
  const carelessOptions = (value: unknown): readonly Node[] => {
    if (value === null || typeof value !== "object") return [];
    const node = value as Node;
    const own = (node.kind === "chooseOne" ? node.options! : []).flatMap(({ effects }) => {
      const [choice, ...rest] = effects;
      const only = choice?.kind === "chooseTarget" && rest.length > 0 && rest.every((e) => givesTo(e, choice.slot));
      return only && !asksForRoom(choice) ? [choice] : [];
    });
    return [...own, ...Object.values(value).flatMap(carelessOptions)];
  };
  const PLAYER_TYPES = ["hero_identity", "ally", "event", "support", "upgrade", "resource", "player_side_scheme"];

  it("every playable player card", () => {
    const types = new Map(PLAYABLE_CARDS.map((card) => [String(card.id), card.type as string]));
    // An identity's alter-ego side ("32001b") is part of its hero card ("32001a").
    const typeOf = (ref: string): string => {
      const code = ref.split(".")[0]!;
      return types.get(code) ?? types.get(code.replace(/b$/, "a")) ?? "";
    };
    const player = Object.entries(PLAYABLE_DEPS.abilities).filter(([ref]) => PLAYER_TYPES.includes(typeOf(ref)));
    const read = new Set(player.map(([ref]) => typeOf(ref)));
    expect([...read].sort()).toEqual([...PLAYER_TYPES].sort());
    expect(player.some(([ref]) => /^\d+b\./.test(ref))).toBe(true);
    const bad = player.filter(([, d]) => careless(d.effects).length + carelessOptions(d.effects).length > 0);
    expect(bad.map(([ref]) => ref)).toEqual([]);
  });
});

describe("The Pericles (50020) with no ally or minion in play", () => {
  it("gives the villain its card, and no choice is reported as lost for the other half", () => {
    const base = intoPlay(rhino(), "50020");
    const pericles = patchInstance(base.state, base.id, { counters: { supply: 2 } });
    const villain = villainOf(pericles);
    const after = drive(pericles, use(P1, base.id, "50020.the-pericles-action"), {
      target: villain,
      labels: ["Stunned"],
    });
    expect(after.accepted).toBe(true);
    expect(inst(after.state, villain).statuses.stunned).toBe(1);
    expect(after.events.filter((e) => e.type === "noOptionAvailable")).toEqual([]);
  });
});

describe("Steel Fist (32008) and an enemy that is already stunned and confused", () => {
  it("does not ask for the tough card", () => {
    const base = rhino(1, "colossus-protection");
    const statuses = { stunned: 0, confused: 0, tough: 1 };
    const tough = patchInstance(base, identityOf(base), { statuses });
    const full = patchInstance(tough, villainOf(base), { statuses: { stunned: 1, confused: 1, tough: 0 } });
    const given = conjure(full, "32008");
    const after = drive(given.state, play(P1, given.id, payWith(given.state, P1, 2, [given.id])), {
      labels: ["stun and confuse"],
    });
    expect(inst(after.state, villainOf(base)).damage).toBe(5);
    expect(inst(after.state, identityOf(base)).statuses.tough).toBe(1);
  });
});

describe("a response whose every option has nothing to do is not offered", () => {
  it("Kid Omega (49013): only with an energy or a mental resource to spend", () => {
    const offered = (resource: string) => {
      const kid = conjure(rhino(), "49013");
      const spare = conjure(kid.state, resource);
      const paid = payWith(spare.state, P1, 2, [kid.id, spare.id]);
      const keep = new Set([kid.id, spare.id, ...paid]);
      const only: GameState = {
        ...spare.state,
        players: spare.state.players.map((p) => ({
          ...p,
          hand: p.hand.filter((id) => keep.has(id)),
          discard: [...p.discard, ...p.hand.filter((id) => !keep.has(id))],
        })),
      };
      const after = drive(only, play(P1, kid.id, paid));
      expect(after.accepted).toBe(true);
      return after.events.some(
        (e) => e.type === "choiceRequested" && e.choice.options.some((o) => o.optionId.includes("kid-omega")),
      );
    };
    expect(offered("01090")).toBe(false); // Strength: physical
    expect(offered("01088")).toBe(true); // Energy
  });
  it("Sister Maggie (60016): only after a recovery with a status card to discard", () => {
    const recover = (stunned: number) => {
      const maggie = intoPlay(withForm(rhino(), "alterEgo"), "60016");
      const me = identityOf(maggie.state);
      const hurt = patchInstance(maggie.state, me, { damage: 3, statuses: { stunned, confused: 0, tough: 0 } });
      const after = drive(hurt, { type: "basicRecover", playerId: P1 }, { use: ["60016"] });
      expect(after.accepted).toBe(true);
      return after.events.some(
        (e) => e.type === "choiceRequested" && e.choice.options.some((o) => o.optionId.includes("sister-maggie")),
      );
    };
    expect(recover(0)).toBe(false);
    expect(recover(1)).toBe(true);
  });
});
