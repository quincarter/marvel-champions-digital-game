import { beforeAll, describe, expect, test } from "vitest";
import type { GameState, PlayerId } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { playConcussiveBlastGame } from "../store/dev-concussive-blast-game.js";
import { SessionStore } from "../store/session-store.js";
import { villainRecapOf, type VillainRecap } from "./villain-recap.js";
import { appendWalkthrough, emptyWalkthrough, type Walkthrough } from "./villain-walkthrough.js";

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

  test("a null before-state reads as no change", () => {
    const flat = villainRecapOf(played.walkthrough, null, played.after, played.viewer, POOL_DEPS);
    for (const tile of flat.changes.filter((c) => c.kind !== "firstPlayer")) expect(tile.from).toBe(tile.to);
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
  }, 60_000);
});

describe("villainRecapOf: a boost card that hurts allies (#1712)", () => {
  /** Rhino attacks with Concussive Blast as his boost card, Tigra and Mockingbird in play; `edit` stages the table first. */
  async function playBlast(edit: (game: GameState) => GameState = (game) => game) {
    const store = new SessionStore(new LocalEngineHost());
    await playConcussiveBlastGame(store);
    const before = store.state.game!;
    const viewer = before.players[0]!.playerId;
    let walkthrough = emptyWalkthrough(1);
    await store.dispatch({ type: "endTurn", playerId: viewer });
    for (let i = 0; i < 40; i++) {
      walkthrough = appendWalkthrough(walkthrough, store.state.lastEvents, store.state.game!, viewer, POOL_DEPS);
      const actions = store.state.legal?.actions;
      if (walkthrough.complete || actions?.kind !== "choice") break;
      const { options, minSelections } = actions.choice;
      await store.resolveChoice(options.slice(0, minSelections).map((o) => o.optionId));
    }
    expect(walkthrough.complete).toBe(true);
    return villainRecapOf(walkthrough, before, edit(store.state.game!), viewer, POOL_DEPS);
  }

  test("the attack's row says who the boost card hurt, and a tile holds the allies' hit points", async () => {
    const recap = await playBlast();
    const attack = recap.columns[1]!.entries.find((entry) => entry.headline === "Rhino attacks you")!;
    // Not the attack's own damage, which its sum already says.
    expect(attack.effects).toEqual([
      "Iron Man took 1 damage from Concussive Blast.",
      "Tigra took 1 damage from Concussive Blast.",
      "Mockingbird took 1 damage from Concussive Blast.",
    ]);
    expect(recap.changes.map((c) => c.kind)).toEqual(["threat", "hp", "allyHp", "encounterDeck", "firstPlayer"]);
    expect(recap.changes[2]).toMatchObject({ label: "2 ALLIES", from: 6, to: 4, note: null, text: null });
  }, 60_000);

  /** The game after, with `code` gone from the play area to its owner's discard pile. */
  const without =
    (...codes: string[]) =>
    (game: GameState): GameState => {
      const player = game.players[0]!;
      const gone = player.playArea.filter((id) => codes.includes(game.instances[id]!.cardId as string));
      return {
        ...game,
        players: [
          {
            ...player,
            playArea: player.playArea.filter((id) => !gone.includes(id)),
            discard: [...player.discard, ...gone],
          },
        ],
      };
    };

  test("an ally who left play is counted on the tile", async () => {
    const recap = await playBlast(without("01051"));
    expect(recap.changes[2]).toMatchObject({ label: "2 ALLIES", from: 6, to: 2, note: "1 LEFT PLAY" });
  }, 60_000);

  test("a lone ally is named, with their own hit points or that they left play", async () => {
    const heal =
      (code: string) =>
      (game: GameState): GameState => {
        const id = game.players[0]!.playArea.find((card) => (game.instances[card]!.cardId as string) === code)!;
        return { ...game, instances: { ...game.instances, [id]: { ...game.instances[id]!, damage: 0 } } };
      };
    const hurt = await playBlast(heal("01083"));
    expect(hurt.changes[2]).toMatchObject({ kind: "allyHp", label: "TIGRA", from: 3, to: 2, max: 3, text: null });
    const gone = await playBlast((game) => without("01051")(heal("01083")(game)));
    expect(gone.changes[2]).toMatchObject({ kind: "allyHp", label: "TIGRA", text: "LEFT PLAY" });
  }, 60_000);
});
