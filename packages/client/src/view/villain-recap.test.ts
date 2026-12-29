import { cardName } from "./names.js";
import { beforeAll, describe, expect, test } from "vitest";
import { applyCommand, maxHitPoints, type Command, type GameState, type InstanceId, type PlayerId } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { playConcussiveBlastGame } from "../store/dev-concussive-blast-game.js";
import { SessionStore } from "../store/session-store.js";
import { villainRecapOf, type VillainRecap } from "./villain-recap.js";
import { appendWalkthrough, emptyWalkthrough, type Walkthrough, type WalkthroughBeat } from "./villain-walkthrough.js";

interface Played {
  readonly walkthrough: Walkthrough;
  readonly before: GameState;
  readonly after: GameState;
  readonly viewer: PlayerId;
}

/** Ends turns until one whole villain phase has been walked, keeping the state from before the command it began in. */
async function playOnePhase(starterDeckId = "core-spider-man-justice", asHero = false): Promise<Played> {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({
    scenarioId: "rhino",
    difficulty: "standard",
    players: [{ starterDeckId }],
    seed: 2026,
  });
  const viewer = store.state.game!.players[0]!.playerId;
  let walkthrough = emptyWalkthrough(1);
  let before: GameState = store.state.game!;
  let started: GameState | null = null;
  for (let i = 0; i < 80 && !store.state.game!.outcome; i++) {
    const legal = store.state.legal;
    if (!legal) break;
    const prev = store.state.game!;
    if (legal.actions.kind === "choice") {
      const { choice } = legal.actions;
      await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((o) => o.optionId));
    } else if (legal.actions.kind === "turn") {
      // `asHero`: the identity flips to hero form once, before its first turn ends.
      const flip = legal.actions.legal.find((entry) => entry.action.kind === "changeForm");
      if (asHero && flip) {
        asHero = false;
        await store.dispatch(flip.example);
        continue;
      }
      const end = legal.actions.legal.find((entry) => entry.action.kind === "endTurn");
      if (!end) break;
      await store.dispatch(end.example);
    } else break;
    walkthrough = appendWalkthrough(walkthrough, store.state.lastEvents, store.state.game!, viewer, POOL_DEPS);
    if (walkthrough.activeStep !== null && !started) started = prev;
    if (started && walkthrough.complete) break;
  }
  before = started ?? before;
  return { walkthrough, before, after: store.state.game!, viewer };
}

describe("villainRecapOf", () => {
  let played: Played;
  let recap: VillainRecap;

  beforeAll(async () => {
    played = await playOnePhase();
    recap = villainRecapOf(played.walkthrough, played.before, played.after, played.viewer, POOL_DEPS);
  }, 60_000);

  test("reports the round and all five columns in order", () => {
    expect(recap.round).toBe(1);
    expect(recap.columns.map((c) => c.number)).toEqual([1, 2, 3, 4, 5]);
  });

  test("no NO DAMAGE for a hero who took damage and healed all of it", () => {
    const { walkthrough, before, after, viewer } = played;
    const identity = after.players.find((p) => p.playerId === viewer)!.identity.instanceId;
    const same = (hurt: Partial<WalkthroughBeat>) =>
      villainRecapOf(
        {
          ...walkthrough,
          steps: walkthrough.steps.map((step) => ({
            ...step,
            beats: step.beats.map(({ hurt: _, ...beat }, at) => (at === 0 ? { ...beat, ...hurt } : beat)),
          })),
        },
        after,
        after,
        viewer,
        POOL_DEPS,
      ).changes.find((c) => c.kind === "hp")!;
    expect(before).not.toBeNull();
    expect(same({}).note).toBe("NO DAMAGE");
    expect(same({ hurt: identity })).toMatchObject({ note: null, from: same({}).to });
  });

  test("tiles: scheme threat, the viewer's HP first, the encounter deck, then the highlighted first player", () => {
    expect(recap.changes.map((c) => c.kind)).toEqual(["threat", "hp", "encounterDeck", "firstPlayer"]);
    const [threat, hp, deck, first] = recap.changes;
    expect(threat!.label).toBe(threat!.label.toUpperCase());
    expect(threat!.to!).toBeGreaterThan(threat!.from!);
    expect(threat!.max).not.toBeNull();
    expect(hp!.label).toMatch(/ · YOU$/);
    expect(hp!.max).not.toBeNull();
    if (hp!.from === hp!.to) expect(hp!.note).toBe("NO DAMAGE");
    expect(deck!.to!).toBeLessThan(deck!.from!);
    expect(first).toMatchObject({ label: "FIRST PLAYER", text: "NOW YOU", highlight: true });
  });

  test("with no state from before the phase, nothing is said about what changed", () => {
    const flat = villainRecapOf(played.walkthrough, null, played.after, played.viewer, POOL_DEPS);
    const tiles = flat.changes.filter((c) => c.kind !== "firstPlayer");
    expect(tiles.map((c) => [c.kind, c.from, c.to, c.note])).toEqual(
      recap.changes.filter((c) => c.kind !== "firstPlayer").map((c) => [c.kind, null, c.to, null]),
    );
    expect(flat.columns[4]!.entries[0]!.headline).toBe("First player: you");
  });

  test("step 1 holds the threat placed; step 2 one entry per activation with its numbers", () => {
    expect(recap.columns[0]!.entries[0]!.headline).toMatch(/threat/i);
    const activations = recap.columns[1]!.entries;
    expect(activations.length).toBeGreaterThan(0);
    expect(activations[0]!.headline).toMatch(/^Rhino (attacks|schemes against) /);
    expect(activations[0]!.cardInstanceId).not.toBeNull();
    expect(activations[0]!.detail).toMatch(/^(ATK|SCH) \d/);
  });

  test("step 3 says how many each were dealt, with the owners; step 4 has one entry per revealed card", () => {
    const deal = recap.columns[2]!.entries[0]!;
    expect(deal.headline).toBe("1 card each, facedown");
    expect(deal.dealt.map((d) => d.playerId)).toEqual(
      played.walkthrough.encounter.dealt.filter((d) => !d.duringReveal).map((d) => d.playerId),
    );
    const reveals = recap.columns[3]!.entries;
    expect(reveals.map((r) => r.cardInstanceId)).toEqual(
      played.walkthrough.encounter.revealed.map((r) => r.instanceId),
    );
    for (const entry of reveals) {
      expect(entry.headline.length).toBeGreaterThan(0);
      expect(entry.seatIsViewer).toBe(true);
      expect(entry.cardType).not.toBeNull();
    }
  });

  test("step 5 words the token pass as old to new", () => {
    expect(recap.columns[4]!.entries[0]).toMatchObject({ headline: "Token passes: you → you", detail: null });
  });
});

describe("villainRecapOf: retaliate (#444)", () => {
  test("Black Panther's Retaliate 1 is listed on Rhino's attack row, in the log's words", async () => {
    const played = await playOnePhase("core-black-panther-protection", true);
    const recap = villainRecapOf(played.walkthrough, played.before, played.after, played.viewer, POOL_DEPS);
    const attack = recap.columns[1]!.entries.find((entry) => entry.headline === "Rhino attacks you")!;
    expect(attack.effects).toEqual(["Retaliate: Rhino took 1 damage from Black Panther (T'Challa)."]);
    expect(played.after.instances[played.after.activeVillainId!]!.damage).toBe(1);
    // Each hit's beat says who took it, which is how the tiles know a hero was hurt.
    const hurt = played.walkthrough.steps.flatMap((step) => step.beats.flatMap((beat) => beat.hurt ?? []));
    expect(hurt).toContain(played.after.activeVillainId);
    expect(hurt).toContain(played.after.players[0]!.identity.instanceId);
  }, 60_000);
});

describe("villainRecapOf: a boost card that hurts allies (#1712)", () => {
  const TIGRA = "01051";
  const MOCKINGBIRD = "01083";
  let table: GameState;

  beforeAll(async () => {
    const store = new SessionStore(new LocalEngineHost());
    await playConcussiveBlastGame(store);
    table = store.state.game!;
  }, 60_000);

  const idOf = (game: GameState, code: string): InstanceId =>
    game.players[0]!.playArea.find((id) => (game.instances[id]!.cardId as string) === code)!;
  const patch = (game: GameState, code: string, change: Partial<GameState["instances"][InstanceId]>): GameState => {
    const id = idOf(game, code);
    return { ...game, instances: { ...game.instances, [id]: { ...game.instances[id]!, ...change } } };
  };

  /** Rhino's whole villain phase from `before`, Concussive Blast his boost card and no one defending. */
  function recapFrom(
    before: GameState,
    edit: (after: GameState) => GameState = (after) => after,
    /** Who defends the attack the revealed card starts. */
    defender?: InstanceId,
    /** When to play Backflip, offered as an interrupt. */
    backflipWhen: (walkthrough: Walkthrough) => boolean = () => false,
  ): VillainRecap {
    const viewer = before.players[0]!.playerId;
    let game = before;
    let walkthrough = emptyWalkthrough(1);
    let command: Command = { type: "endTurn", playerId: viewer };
    for (let i = 0; i < 40; i++) {
      const result = applyCommand(game, command, POOL_DEPS);
      if (!result.ok) throw new Error(result.error.message);
      game = result.state;
      walkthrough = appendWalkthrough(walkthrough, result.events, game, viewer, POOL_DEPS);
      const choice = game.pendingChoice;
      if (walkthrough.complete || !choice) break;
      const defends =
        walkthrough.activeStep === 4 && choice.prompt.kind === "declareDefender"
          ? choice.options.filter((option) => option.optionId.includes(defender ?? "none"))
          : [];
      const backflip = choice.options.filter(({ optionId }) => optionId.includes(`:${BACKFLIP}.`));
      if (backflipWhen(walkthrough)) defends.push(...backflip);
      const picked = defends.length > 0 ? defends : choice.options.slice(0, choice.minSelections);
      command = {
        type: "resolveChoice",
        playerId: choice.playerId,
        choiceId: choice.choiceId,
        selectedOptionIds: picked.map((option) => option.optionId),
      };
    }
    expect(walkthrough.complete).toBe(true);
    return villainRecapOf(walkthrough, before, edit(game), viewer, POOL_DEPS);
  }
  const attackRow = (recap: VillainRecap) =>
    recap.columns[1]!.entries.find((entry) => entry.headline === "Rhino attacks you")!;
  const allyTiles = (recap: VillainRecap) => recap.changes.filter((change) => change.kind === "allyHp");
  const allyTile = (recap: VillainRecap) => allyTiles(recap)[0];

  test("the attack's row says who the boost card hurt, and a tile holds the allies' hit points", () => {
    const recap = recapFrom(table);
    // Not the attack's own damage, which its sum already says.
    expect(attackRow(recap).effects).toEqual([
      "Iron Man took 1 damage from Concussive Blast.",
      "Tigra took 1 damage from Concussive Blast.",
      "Mockingbird took 1 damage from Concussive Blast.",
    ]);
    expect(recap.changes.map((c) => c.kind)).toEqual(["threat", "hp", "allyHp", "encounterDeck", "firstPlayer"]);
    expect(allyTile(recap)).toMatchObject({ label: "2 ALLIES", from: 6, to: 4, note: null, text: null });
  });

  test("an ally it defeats is named on the row, and has a tile apart from the one it hurt", () => {
    const recap = recapFrom(patch(table, TIGRA, { damage: 2 }));
    expect(attackRow(recap).effects).toEqual([
      "Iron Man took 1 damage from Concussive Blast.",
      "Tigra took 1 damage from Concussive Blast.",
      "Mockingbird took 1 damage from Concussive Blast.",
      "Tigra was defeated.",
    ]);
    expect(allyTiles(recap)).toMatchObject([
      { label: "MOCKINGBIRD", from: 3, to: 2, max: 3, text: null },
      { label: "TIGRA", text: "LEFT PLAY" },
    ]);
  });

  test("an ally defeated by an attack a revealed card started is on that attack's row, not the card's", () => {
    // The card dealt in step 3, second on the deck behind the boost card, becomes Assault: "The villain attacks you."
    const dealt = Object.values(table.encounterDecks)[0]!.deck[1]!;
    const withAssault: GameState = {
      ...patch(table, TIGRA, { damage: 1 }),
      instances: {
        ...patch(table, TIGRA, { damage: 1 }).instances,
        [dealt]: { ...table.instances[dealt]!, cardId: "01187" as never },
      },
    };
    const recap = recapFrom(withAssault, undefined, idOf(table, TIGRA));
    const [card, attack] = recap.columns[3]!.entries;
    expect(card!.headline).toBe("Assault");
    expect(card!.effects).not.toContain("Tigra was defeated.");
    expect(attack!.kind).toBe("activation");
    expect(attack!.effects).toEqual(["Tigra was defeated."]);
  });

  test("a minion controlled as an ally counts as one on the row and the tile", () => {
    const hydra = Object.values(table.encounterDecks)[0]!.deck.find(
      (id) => table.cardPool[table.instances[id]!.cardId]!.type === "minion",
    )!;
    const [deckId, pile] = Object.entries(table.encounterDecks)[0]!;
    const player = table.players[0]!;
    const maxHp = 3;
    const held: GameState = {
      ...table,
      encounterDecks: { ...table.encounterDecks, [deckId]: { ...pile, deck: pile.deck.filter((id) => id !== hydra) } },
      players: [{ ...player, playArea: [...player.playArea, hydra] }],
      instances: {
        ...table.instances,
        [hydra]: {
          ...table.instances[hydra]!,
          faceup: true,
          controllerId: player.playerId,
          treatedAs: {
            kind: "ally",
            traits: [],
            thwFromSch: true,
            consequential: 1,
            source: player.identity.instanceId,
            controller: player.playerId,
            engagedBefore: null,
          },
        },
      },
    };
    expect(maxHitPoints(held, hydra, POOL_DEPS)).toBe(maxHp);
    const hurt = { ...held.instances[hydra]!, damage: maxHp - 1 };
    const recap = recapFrom({ ...held, instances: { ...held.instances, [hydra]: hurt } });
    expect(attackRow(recap).effects).toContain(`${table.cardPool[hurt.cardId]!.name} was defeated.`);
    expect(allyTiles(recap)).toMatchObject([
      { label: "2 ALLIES", text: null },
      { label: "HYDRA MERCENARY", text: "LEFT PLAY" },
    ]);
  });

  test("a lone ally is named, with their own hit points or that they left play", () => {
    const alone = (tigra: number): GameState => {
      const mockingbird = idOf(table, MOCKINGBIRD);
      const player = table.players[0]!;
      const playArea = player.playArea.filter((id) => id !== mockingbird);
      const discard = [...player.discard, mockingbird];
      return patch({ ...table, players: [{ ...player, playArea, discard }] }, TIGRA, { damage: tigra });
    };
    expect(allyTile(recapFrom(alone(0)))).toMatchObject({ label: "TIGRA", from: 3, to: 2, max: 3, text: null });
    expect(allyTile(recapFrom(alone(2)))).toMatchObject({ label: "TIGRA", text: "LEFT PLAY" });
  });

  test("an ally turned into a minion is still in play, not gone", () => {
    const recap = recapFrom(table, (after) =>
      patch(after, TIGRA, {
        treatedAs: { ...after.instances[idOf(after, TIGRA)]!.treatedAs, kind: "minion" } as never,
      }),
    );
    expect(allyTiles(recap)).toMatchObject([{ label: "2 ALLIES", text: null }]);
  });

  const BACKFLIP = "01003";
  /** The deck's top card in hand as Backflip: "When you would take any amount of damage from an attack, prevent [it]." */
  const withBackflip = (game: GameState): GameState => {
    const player = game.players[0]!;
    const [top, ...deck] = player.deck;
    return {
      ...game,
      players: [{ ...player, deck, hand: [...player.hand, top!] }],
      instances: { ...game.instances, [top!]: { ...game.instances[top!]!, cardId: BACKFLIP as never } },
    };
  };

  test("a card played before a revealed card's attack lands answers the attack, not the card", () => {
    const dealt = Object.values(table.encounterDecks)[0]!.deck[1]!;
    const assault = { ...table.instances, [dealt]: { ...table.instances[dealt]!, cardId: "01187" as never } };
    const recap = recapFrom(
      withBackflip({ ...table, instances: assault }),
      undefined,
      undefined,
      (w) => w.activeStep === 4,
    );
    const [card, attack] = recap.columns[3]!.entries;
    expect(card!.headline).toBe("Assault");
    const said = (entry: typeof card) => entry!.responses.map((response) => response.text).join(" ");
    expect(said(card)).not.toContain("Backflip");
    expect(said(attack)).toContain("Backflip");
  });

  /** With Radioactive Man engaged: "After [he] activates against you, deal 1 damage to each character you control." */
  const withRadioactiveMan = (cardId = "21027"): GameState => {
    const [deckId, pile] = Object.entries(table.encounterDecks)[0]!;
    const minion = pile.deck.at(-1)!;
    const player = table.players[0]!;
    return {
      ...table,
      encounterDecks: { ...table.encounterDecks, [deckId]: { ...pile, deck: pile.deck.slice(0, -1) } },
      players: [{ ...player, playArea: [...player.playArea, minion] }],
      instances: {
        ...table.instances,
        [minion]: {
          ...table.instances[minion]!,
          cardId: cardId as never,
          faceup: true,
          engagedWith: player.playerId,
        },
      },
    };
  };

  test("a minion's own ability that hurts every character is spelled out, and its attack's own hit is not", () => {
    const recap = recapFrom(withRadioactiveMan());
    const row = recap.columns[1]!.entries.find((entry) => entry.headline.startsWith("Radioactive Man"))!;
    expect(row.effects).toEqual([
      "Iron Man took 1 damage from Radioactive Man.",
      "Tigra took 1 damage from Radioactive Man.",
      "Mockingbird took 1 damage from Radioactive Man.",
    ]);
  });

  test("an attack dealt as indirect damage says who took each share, the attacked hero included", () => {
    const recap = recapFrom(withRadioactiveMan("16137"));
    const row = recap.columns[1]!.entries.find((entry) => entry.headline.startsWith("Starshark"))!;
    expect(row.effects.filter((line) => line.startsWith("Iron Man took"))).toHaveLength(1);
  });

  test("a divided attack names every share", () => {
    const recap = recapFrom(withRadioactiveMan("31031"));
    const row = recap.columns[1]!.entries.find((entry) => entry.headline.startsWith("Bombshell"))!;
    for (const name of ["Iron Man", "Tigra", "Mockingbird"]) {
      expect(row.effects.filter((line) => line.startsWith(`${name} took`))).toHaveLength(1);
    }
  });

  test("allies whose healing and damage cancel out are named apart", () => {
    const recap = recapFrom(patch(table, TIGRA, { damage: 1 }), (after) => patch(after, TIGRA, { damage: 0 }));
    expect(allyTiles(recap)).toMatchObject([
      { label: "TIGRA", from: 2, to: 3 },
      { label: "MOCKINGBIRD", from: 3, to: 2 },
    ]);
  });

  test("an ally no player controls keeps a tile of its own", () => {
    const tigra = idOf(table, TIGRA);
    const host = table.activeVillainId!;
    const player = table.players[0]!;
    const loose = patch(table, TIGRA, { controllerId: null, attachedTo: host });
    const captive: GameState = {
      ...loose,
      players: [{ ...player, playArea: player.playArea.filter((id) => id !== tigra) }],
      instances: { ...loose.instances, [host]: { ...loose.instances[host]!, attachments: [tigra] } },
    };
    const recap = recapFrom(captive, (after) => ({
      ...after,
      instances: { ...after.instances, [tigra]: { ...after.instances[tigra]!, damage: 1 } },
    }));
    expect(allyTiles(recap).map((tile) => tile.label)).toEqual(["TIGRA", "MOCKINGBIRD"]);
  });

  test("when the attack's own hit is prevented, the hero's line from that ability stays", () => {
    const before = withBackflip(withRadioactiveMan());
    const backflipWhen = (w: Walkthrough) => w.activation?.enemyInstanceId !== before.activeVillainId;
    const recap = recapFrom(before, undefined, undefined, backflipWhen);
    const row = recap.columns[1]!.entries.find((entry) => entry.headline.startsWith("Radioactive Man"))!;
    expect(row.responses.map((response) => response.text).join(" ")).toContain("Backflip");
    expect(row.effects).toEqual([
      "Iron Man took 1 damage from Radioactive Man.",
      "Tigra took 1 damage from Radioactive Man.",
      "Mockingbird took 1 damage from Radioactive Man.",
    ]);
  });

  test("a boost ability that waits for a revealed card's attack to deal damage is on that attack's row", () => {
    const [, dealt, boost] = Object.values(table.encounterDecks)[0]!.deck as InstanceId[];
    const recap = recapFrom({
      ...table,
      instances: {
        ...table.instances,
        [dealt!]: { ...table.instances[dealt!]!, cardId: "01187" as never },
        // Sonic Boom: "Boost: If this activation deals damage to you, exhaust your hero."
        [boost!]: { ...table.instances[boost!]!, cardId: "01123" as never },
      },
    });
    const [card, attack] = recap.columns[3]!.entries;
    expect(card!.headline).toBe("Assault");
    expect(card!.effects).not.toContain("Sonic Boom exhausts Iron Man.");
    expect(attack!.effects).toEqual(["Sonic Boom exhausts Iron Man."]);
  });
});

describe("appendWalkthrough: what a boost card did (#1712)", () => {
  test("a hand discard names its card inside `why`, and still counts as the boost card's doing", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await playConcussiveBlastGame(store);
    const game = store.state.game!;
    const player = game.players[0]!;
    const [boost, other] = Object.values(game.encounterDecks)[0]!.deck as [InstanceId, InstanceId];
    const discardBy = (sourceInstanceId: InstanceId) => ({
      type: "cardDiscardedFromHand" as const,
      playerId: player.playerId,
      instanceId: player.hand[0]!,
      why: { kind: "effect" as const, sourceInstanceId },
    });
    const walkthrough = appendWalkthrough(
      {
        ...emptyWalkthrough(1),
        activeStep: 2,
        activation: {
          id: 1,
          kind: "attack",
          enemyInstanceId: game.activeVillainId!,
          attackedPlayerId: player.playerId,
          boosts: [{ instanceId: boost, boostIcons: 0, cancelled: null }],
          defender: null,
          resolved: null,
        },
      },
      [discardBy(boost), discardBy(other)],
      game,
      player.playerId,
      POOL_DEPS,
    );
    expect(walkthrough.steps[1]!.beats.map((beat) => beat.boostEffect)).toEqual([true, undefined]);
  }, 60_000);

  test("cards it discards from the encounter deck are one line on the row, with their count and names", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await playConcussiveBlastGame(store);
    const game = store.state.game!;
    const player = game.players[0]!;
    const [deckId, pile] = Object.entries(game.encounterDecks)[0]!;
    const [boost, ...rest] = pile.deck;
    // The table as the discards left it: the seven are face up in the pile, so their names are public.
    const after: GameState = {
      ...game,
      encounterDecks: {
        ...game.encounterDecks,
        [deckId]: { ...pile, deck: [boost!, ...rest.slice(7)], discard: [...pile.discard, ...rest.slice(0, 7)] },
      },
    };
    const walkthrough = appendWalkthrough(
      {
        ...emptyWalkthrough(1),
        activeStep: 2,
        activation: {
          id: 1,
          kind: "attack",
          enemyInstanceId: game.activeVillainId!,
          attackedPlayerId: player.playerId,
          boosts: [{ instanceId: boost!, boostIcons: 0, cancelled: null }],
          defender: null,
          resolved: null,
        },
      },
      rest.slice(0, 7).map((instanceId) => ({
        type: "cardDiscardedFromEncounterDeck" as const,
        deckId: deckId as never,
        instanceId,
        by: boost!,
        how: "effect" as const,
        at: "discard" as const,
      })),
      after,
      player.playerId,
      POOL_DEPS,
    );
    const recap = villainRecapOf(walkthrough, game, after, player.playerId, POOL_DEPS);
    const lines = recap.columns[1]!.entries[0]!.effects;
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^7 cards were discarded from the encounter deck: /);
    for (const instanceId of rest.slice(0, 7)) expect(lines[0]).toContain(cardName(after, instanceId));
  }, 60_000);
});
