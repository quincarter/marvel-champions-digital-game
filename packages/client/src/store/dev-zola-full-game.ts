/**
 * `?screen=board&fixture=zola-full` (#659): round 6 of a Zola game with every group of cards crowded, for checking how
 * the table lays, thumbs through and opens them. Four side schemes, six minions (one with two attachments, one with
 * one), three allies, seven upgrades and five supports on Spider-Man. `&heroes=2` (or 3) seats others beside him, with
 * a minion each.
 */
import type { AnyCard } from "@mc/content";
import type { GameState, InstanceId } from "@mc/engine";
import { POOL_CARDS, POOL_DEPS } from "../content/pool.js";
import { DevStateHost } from "../engine/dev-state-host.js";
import type { SessionConfig } from "../engine/host.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { appSession, useDevHost } from "../session.js";
import { nextTurn } from "./dev-game-steps.js";
import { SessionStore } from "./session-store.js";

const DECKS = ["core-spider-man-justice", "core-she-hulk-aggression", "core-captain-marvel-leadership"];

export const zolaFullConfig = (heroes: number): SessionConfig => ({
  scenarioId: "zola",
  difficulty: "standard",
  players: DECKS.slice(0, Math.max(1, Math.min(DECKS.length, heroes))).map((starterDeckId) => ({ starterDeckId })),
  seed: 7,
});

interface Staged {
  readonly code: string;
  readonly more?: { damage?: number; threat?: number; exhausted?: boolean; counters?: Record<string, number> };
  /** Attached to it. */
  readonly on?: readonly string[];
}

/** Beside the Hydra Prison his setup puts out. */
const SCHEMES: readonly Staged[] = [
  { code: "04123", more: { threat: 2 } },
  { code: "04123", more: { threat: 2 } },
  { code: "04124", more: { threat: 3 } },
];
/** Two of Zola's Mutates, two Berserk Mutates and Titania, beside the Ultimate Bio-Servant of his setup. */
const MINIONS: readonly Staged[] = [
  { code: "04115", on: ["04117", "04118"] },
  { code: "04115", more: { damage: 2 }, on: ["04119"] },
  { code: "04116" },
  { code: "04116", more: { damage: 1 } },
  { code: "01162" },
];
const IN_PLAY: readonly Staged[] = [
  // Black Cat, Jessica Jones, Daredevil
  { code: "01002" },
  { code: "01059", more: { damage: 1 } },
  { code: "01058" },
  { code: "01008", more: { counters: { web: 3 } } },
  { code: "01008", more: { counters: { web: 2 } } },
  ...["01065", "01057", "01081", "01093", "01093"].map((code) => ({ code })),
  ...["01006", "01091"].map((code) => ({ code })),
  { code: "01064", more: { counters: { surveillance: 2 } } },
  { code: "01092", more: { exhausted: true } },
  { code: "01063" },
];

/** `game` after setup, as it stands in round 6. */
export function zolaFull(game: GameState): GameState {
  const cards = new Map(POOL_CARDS.map((card) => [card.id as string, card]));
  const instances: Record<InstanceId, GameState["instances"][InstanceId]> = { ...game.instances };
  const cardPool = { ...game.cardPool };
  /** Turns the next card of `deck` into each of `staged`, and gives back the ids. */
  const stage = (deck: InstanceId[], staged: readonly Staged[]): InstanceId[] =>
    staged.map(({ code, more, on }) => {
      const id = deck.shift()!;
      const attachments = on
        ? stage(
            deck,
            on.map((each) => ({ code: each })),
          )
        : [];
      for (const each of attachments) instances[each] = { ...instances[each]!, attachedTo: id };
      cardPool[code as AnyCard["id"]] = cards.get(code)!;
      const was = instances[id]!;
      instances[id] = { ...was, cardId: code as AnyCard["id"], faceup: true, attachments, ...more };
      return id;
    });
  const [deckId, pile] = Object.entries(game.encounterDecks)[0]!;
  const encounter = [...pile.deck];
  const schemes = stage(encounter, SCHEMES);
  const [first, ...others] = game.players;
  const own = [...first!.deck];
  const minions = stage(encounter, MINIONS);
  const played = stage(own, IN_PLAY);
  const engage = (seat: GameState["players"][number], ids: readonly InstanceId[]): readonly InstanceId[] => {
    for (const id of ids) instances[id] = { ...instances[id]!, engagedWith: seat.playerId };
    return ids;
  };
  engage(first!, minions);
  const engaged = others.map((seat) => ({
    ...seat,
    playArea: [...seat.playArea, ...engage(seat, stage(encounter, [MINIONS[2]!]))],
  }));
  const villain = game.villains[0]!.instanceId;
  instances[villain] = { ...instances[villain]!, damage: 3 };
  instances[game.mainScheme.instanceId] = { ...instances[game.mainScheme.instanceId]!, threat: 3 };
  instances[first!.identity.instanceId] = { ...instances[first!.identity.instanceId]!, damage: 3 };
  const identity = { ...first!.identity, form: "hero" as const, heroFormIndex: 0 };
  return {
    ...game,
    round: 6,
    cardPool,
    instances,
    encounterDecks: { ...game.encounterDecks, [deckId]: { ...pile, deck: encounter } },
    villainArea: [...game.villainArea, ...schemes],
    players: [{ ...first!, identity, deck: own, playArea: [...first!.playArea, ...played, ...minions] }, ...engaged],
  };
}

export async function zolaFullState(heroes = 1): Promise<GameState> {
  const probe = new SessionStore(new LocalEngineHost());
  await probe.start(zolaFullConfig(heroes));
  return zolaFull(probe.state.game!);
}

export async function startZolaFullGame(heroes = 1): Promise<void> {
  useDevHost(new DevStateHost(await zolaFullState(heroes), POOL_DEPS));
  const store = appSession().store;
  await store.start(zolaFullConfig(heroes));
  await nextTurn(store);
}
