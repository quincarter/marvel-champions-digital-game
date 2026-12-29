/**
 * The `?screen=board&fixture=play-area-full` dev jump (`scenes/boot-dev-jump.ts`): Iron Man with every upgrade of his,
 * his allies and a row of supports in play at once, as a player reported doing (#659). For checking that a full
 * play area stays readable and every card in it can be reached.
 *
 * A state edit made once before the game starts (`DevStateHost`): his deck's cards become the ones in play.
 * `&cards=25` puts the fixed table of 25 in `TWENTY_FIVE` down instead of the 30, and `&cards=campaign` the few of
 * `WITH_CAMPAIGN`, four of them won in a campaign (`&cards=campaign2`: two). `&cards=3`, `7` and `12` are ordinary
 * tables, to see how large the cards are drawn. `&enemies=1` adds four minions engaged
 * with him and three side schemes.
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

export const PLAY_AREA_FULL_CONFIG: SessionConfig = {
  scenarioId: "rhino",
  difficulty: "standard",
  players: [{ starterDeckId: "core-iron-man-aggression" }],
  seed: 7,
};

/** Arc Reactor, Mark V Armor, Mark V Helmet, and two each of Powered Gauntlets and Rocket Boots. */
const IRON_MAN_UPGRADES = ["01035", "01036", "01037", "01038", "01038", "01039", "01039"];

/** Four allies, fourteen upgrades and seven supports, by name: the design's very full table. */
export const TWENTY_FIVE: readonly string[] = [
  // War Machine, Hawkeye, Vision, Mockingbird
  ...["01030", "01066", "01068", "01083"],
  ...IRON_MAN_UPGRADES,
  // Endurance, three Tenacity, Enhanced Physique, Down Time, Deft Focus
  ...["05023", "01093", "01093", "01093", "06034", "05033", "16024"],
  // Pepper Potts, Stark Tower, The Triskelion, Avengers Tower, Avengers Mansion, Helicarrier, Quincarrier
  ...["01033", "01034", "01073", "03024", "01091", "01092", "08023"],
];

/** Hawkeye, four of his upgrades and two of his supports, and the four S.H.I.E.L.D. Tech upgrades Sinister Motives hands out. */
export const WITH_CAMPAIGN: readonly string[] = [
  ...["01066", "01035", "01036", "01037", "01038", "01033", "01034"],
  // Compact Darts, Impact-Dampening Suit, Laser Goggles, Shock Knuckles
  ...["27182a", "27183a", "27184a", "27187a"],
];

const NAMED_TABLES: Readonly<Record<string, readonly string[]>> = {
  "3": ["01030", "01035", "01033"],
  "7": ["01030", "01066", "01035", "01036", "01037", "01033", "01034"],
  // Three allies, six upgrades, two of them copies, and three supports.
  "12": ["01030", "01066", "01068", ...IRON_MAN_UPGRADES.slice(0, 6), "01033", "01034", "01091"],
  "25": TWENTY_FIVE,
  campaign: WITH_CAMPAIGN,
  campaign2: WITH_CAMPAIGN.slice(0, -2),
};

/** The first `count` cards of a type that any hero can put in a deck, one of each name. */
function anyDeckCards(type: AnyCard["type"], count: number): readonly string[] {
  const names = new Set<string>();
  const picked: string[] = [];
  for (const card of POOL_CARDS) {
    if (picked.length === count) break;
    if (card.type !== type || !("aspect" in card) || names.has(card.name)) continue;
    names.add(card.name);
    picked.push(card.id);
  }
  return picked;
}

/** What is in play, mixed as a long game leaves it: the types are not in order. */
export function fullPlayArea(): readonly string[] {
  const upgrades = [...IRON_MAN_UPGRADES, ...anyDeckCards("upgrade", 9)];
  const supports = anyDeckCards("support", 10);
  // As many as the ally limit lets him keep with these supports in play.
  const allies = anyDeckCards("ally", 4);
  return upgrades.flatMap((id, index) => [id, supports[index], allies[index]].filter((at) => at !== undefined));
}

/** The game before its first turn, with the cards already in play. */
export async function playAreaFullState(codes: readonly string[] = fullPlayArea()): Promise<GameState> {
  const probe = new SessionStore(new LocalEngineHost());
  await probe.start(PLAY_AREA_FULL_CONFIG);
  return putInPlay(probe.state.game!, codes);
}

/** `game` with the first seat's next deck cards made into `codes` and put in play. */
export function putInPlay(game: GameState, codes: readonly string[]): GameState {
  const cards = new Map(POOL_CARDS.map((card) => [card.id as string, card]));
  const seat = game.players[0]!;
  const played: readonly InstanceId[] = seat.deck.slice(0, codes.length);
  return {
    ...game,
    cardPool: { ...game.cardPool, ...Object.fromEntries(codes.map((code) => [code, cards.get(code)!])) },
    instances: {
      ...game.instances,
      ...Object.fromEntries(
        played.map((id, index) => [
          id,
          {
            ...game.instances[id]!,
            cardId: codes[index]! as AnyCard["id"],
            faceup: true,
            // Every third one has been used, so "ready" counts have something to count.
            exhausted: index % 3 === 2,
          },
        ]),
      ),
    },
    players: [
      { ...seat, deck: seat.deck.slice(codes.length), playArea: [...seat.playArea, ...played] },
      ...game.players.slice(1),
    ],
  };
}

/** `game` with the first four minions and three side schemes of the encounter deck out against him. */
export function withEnemies(game: GameState): GameState {
  const [deckId, pile] = Object.entries(game.encounterDecks)[0]!;
  const seat = game.players[0]!;
  const type = (id: InstanceId): string | undefined => game.cardPool[game.instances[id]!.cardId]?.type;
  const minions = pile.deck.filter((id) => type(id) === "minion").slice(0, 4);
  const schemes = pile.deck.filter((id) => type(id) === "side_scheme").slice(0, 3);
  const out = new Set<InstanceId>([...minions, ...schemes]);
  const faceup = (id: InstanceId, more: object) => [id, { ...game.instances[id]!, faceup: true, ...more }];
  return {
    ...game,
    encounterDecks: { ...game.encounterDecks, [deckId]: { ...pile, deck: pile.deck.filter((id) => !out.has(id)) } },
    villainArea: [...game.villainArea, ...schemes],
    players: [{ ...seat, playArea: [...seat.playArea, ...minions] }, ...game.players.slice(1)],
    instances: {
      ...game.instances,
      ...Object.fromEntries([
        ...minions.map((id) => faceup(id, {})),
        ...schemes.map((id) => faceup(id, { threat: 3 })),
      ]),
    },
  };
}

export async function startPlayAreaFullGame(cards?: string | null, enemies = false): Promise<void> {
  const game = await playAreaFullState(cards ? NAMED_TABLES[cards] : undefined);
  useDevHost(new DevStateHost(enemies ? withEnemies(game) : game, POOL_DEPS));
  const store = appSession().store;
  await store.start(PLAY_AREA_FULL_CONFIG);
  await nextTurn(store);
}
