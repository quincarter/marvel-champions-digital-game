/**
 * The `?screen=board&fixture=weapon-cost` dev jump (`scenes/boot-dev-jump.ts`, issue #1655): a solo Groot (Protection)
 * game against Ronan the Accuser in hero form, with Universal Weapon (16109: "take 2 damage and deal yourself 1 facedown
 * encounter card → shuffle this card into the encounter deck") on Ronan and Armor Plating (16162) in play. Using the
 * weapon with Armor Plating preventing the damage leaves its cost unpaid; using it again pays it. Both read wrong in the
 * log before: the first said nothing of the cost, and the second called the weapon "a facedown card". State surgery only
 * stages Armor Plating; the game is played with the engine's own commands. `view/log-lines-1655-played.test.ts` proves it.
 */
import { type GameState, type InstanceId } from "@mc/engine";
import { PLAYABLE_CARDS, cardId } from "@mc/content";
import { POOL_DEPS } from "../content/pool.js";
import { DevStateHost } from "../engine/dev-state-host.js";
import type { SessionConfig } from "../engine/host.js";
import { appSession, useDevHost } from "../session.js";
import { playToHeroForm } from "./dev-amplify-withheld-game.js";

export const UNIVERSAL_WEAPON = "16109";
export const ARMOR_PLATING = "16162";

export const WEAPON_COST_CONFIG: SessionConfig = {
  scenarioId: "ronan-the-accuser",
  difficulty: "standard",
  players: [{ starterDeckId: "groot-protection" }],
  seed: 2026,
};

/** The top card of the first player's deck re-carded as `code`, faceup in `zone`. */
export function recardFromDeck(
  game: GameState,
  code: string,
  zone: "hand" | "playArea" | "villainArea",
  threat = 0,
): { readonly state: GameState; readonly id: InstanceId } {
  const seat = game.players[0]!;
  const id = seat.deck[0]!;
  const card = PLAYABLE_CARDS.find((c) => c.id === cardId(code));
  if (!card) throw new Error(`no card ${code}`);
  const state: GameState = {
    ...game,
    cardPool: { ...game.cardPool, [card.id]: card },
    players: game.players.map((player, index) =>
      index === 0
        ? {
            ...player,
            deck: player.deck.slice(1),
            hand: zone === "hand" ? [...player.hand, id] : player.hand,
            playArea: zone === "playArea" ? [...player.playArea, id] : player.playArea,
          }
        : player,
    ),
    villainArea: zone === "villainArea" ? [...game.villainArea, id] : game.villainArea,
    instances: {
      ...game.instances,
      [id]: { ...game.instances[id]!, cardId: card.id, faceup: true, controllerId: seat.playerId, threat },
    },
  };
  return { state, id };
}

/** Starts the game in hero form, puts Armor Plating into play, and opens it on a `DevStateHost`. */
export async function startWeaponCostGame(): Promise<void> {
  const store = appSession().store;
  await store.start(WEAPON_COST_CONFIG);
  await playToHeroForm(store);
  if (!store.state.game) throw new Error("the weapon-cost fixture could not be staged");
  useDevHost(new DevStateHost(recardFromDeck(store.state.game, ARMOR_PLATING, "playArea").state, POOL_DEPS));
  await appSession().store.start(WEAPON_COST_CONFIG);
}
