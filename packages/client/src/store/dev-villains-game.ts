/**
 * `?screen=board&fixture=villains&scenario=<id>&heroes=N&minions=N` (#659): a game with several villains where all of
 * them are hurt, the encounter deck's attachments are shared out among them, and the last one is stunned and tough.
 * `&fixture=wideawake&under=N` puts N cards of the player's deck under the scheme that loses the game with them.
 */
import type { AnyCard } from "@mc/content";
import { cardOf, undefeatedVillains, type GameState, type InstanceId } from "@mc/engine";
import { startEdited, WIDEAWAKE_CONFIG } from "./dev-crowded-tables.js";

/** Operation Zero Tolerance. */
const PRISON = "32104";

/** `game` with the top `count` cards of the first player's deck facedown under the prison. */
export function underPrison(game: GameState, count: number): GameState {
  const [seat, ...others] = game.players;
  const prison = Object.values(game.instances).find((each) => each.cardId === PRISON)!;
  const taken = seat!.deck.slice(0, count);
  return {
    ...game,
    players: [{ ...seat!, deck: seat!.deck.slice(count) }, ...others],
    instances: {
      ...game.instances,
      ...Object.fromEntries(taken.map((id) => [id, { ...game.instances[id]!, faceup: false }])),
      [prison.instanceId]: { ...prison, tucked: [...prison.tucked, ...taken] },
    },
  } as GameState;
}

export const startPrisonGame = (under: number): Promise<void> =>
  startEdited(WIDEAWAKE_CONFIG, (game) => underPrison(game, under));

const HEROES = [
  "core-spider-man-justice",
  "core-captain-marvel-leadership",
  "core-she-hulk-aggression",
  "core-iron-man-aggression",
];

/** `game` with its villains hurt and holding attachments, and `minions` minions on the first hero. */
export function busyVillains(game: GameState, minions: number): GameState {
  const pile = Object.values(game.encounterDecks).flatMap(({ deck }) => deck);
  const ofType = (type: AnyCard["type"], count: number): readonly InstanceId[] =>
    pile.filter((id) => cardOf(game, id)?.type === type).slice(0, count);
  const villains = undefeatedVillains(game).map((each) => each.instanceId);
  const attached = ofType("attachment", villains.length);
  const engaged = ofType("minion", minions);
  const taken = new Set([...attached, ...engaged]);
  const [seat, ...others] = game.players;
  const instances = { ...game.instances };
  attached.forEach((id, index) => {
    instances[id] = { ...instances[id]!, faceup: true, attachedTo: villains[index % villains.length]! };
  });
  for (const id of engaged) instances[id] = { ...instances[id]!, faceup: true, engagedWith: seat!.playerId };
  villains.forEach((id, index) => {
    const villain = instances[id]!;
    const last = index > 0 && index === villains.length - 1;
    instances[id] = {
      ...villain,
      damage: index + 2,
      attachments: [...villain.attachments, ...attached.filter((_id, at) => at % villains.length === index)],
      ...(last ? { statuses: { ...villain.statuses, stunned: 1, tough: 1 } } : {}),
    };
  });
  return {
    ...game,
    encounterDecks: Object.fromEntries(
      Object.entries(game.encounterDecks).map(([key, each]) => [
        key,
        { ...each, deck: each.deck.filter((id) => !taken.has(id)) },
      ]),
    ),
    players: [{ ...seat!, playArea: [...seat!.playArea, ...engaged] }, ...others],
    instances,
  };
}

export const startVillainsGame = (scenarioId: string, heroes: number, minions: number): Promise<void> =>
  startEdited(
    {
      scenarioId,
      difficulty: "standard",
      players: HEROES.slice(0, heroes).map((starterDeckId) => ({ starterDeckId })),
      seed: 7,
    },
    (game) => busyVillains(game, minions),
  );
