/**
 * Which card record a card hover popover shows, and whether the player wants a popover for it at all. Shared by the
 * canvas popover (`ui/card-hover-preview.ts`) and the DOM one the panels over a routed page use
 * (`services/install-services.ts`, #1149), so the two never disagree on a custom pack's card or a setting.
 */
import type { AnyCard } from "@mc/content";
import { gameCardsById } from "./game-deps.js";
import { currentCardsById } from "./pool.js";
import { appSession } from "../session.js";
import { tableGame } from "../view/table-game.js";

/**
 * A card named by id: the game on the table's own pool while a game is on, else what is installed now (the Mod Store's
 * gallery, the hero select), with the other as the fallback.
 */
export function hoverCardOf(cardId: string): AnyCard | undefined {
  const inGame = tableGame(appSession().store.state.game) !== null;
  return inGame
    ? (gameCardsById().get(cardId) ?? currentCardsById().get(cardId))
    : (currentCardsById().get(cardId) ?? gameCardsById().get(cardId));
}

const MERGED = new WeakMap<object, WeakMap<object, ReadonlyMap<string, AnyCard>>>();

/** Every card `hoverCardOf` can name, by id, in its order: one map for each pair of pools, so an index of it is kept. */
export function hoverCardsById(): ReadonlyMap<string, AnyCard> {
  const inGame = tableGame(appSession().store.state.game) !== null;
  const first = inGame ? gameCardsById() : currentCardsById();
  const second = inGame ? currentCardsById() : gameCardsById();
  if (first === second) return first;
  let bySecond = MERGED.get(first);
  if (!bySecond) MERGED.set(first, (bySecond = new WeakMap()));
  let merged = bySecond.get(second);
  if (!merged) bySecond.set(second, (merged = new Map([...second, ...first])));
  return merged;
}

/** The Hero card popover and Villain card popover settings turn those two kinds off; every other card shows. */
export function hoverKindShown(
  card: Pick<AnyCard, "type"> | undefined,
  settings: { readonly hoverHeroCard: boolean; readonly hoverVillainCard: boolean },
): boolean {
  if (card?.type === "hero_identity") return settings.hoverHeroCard;
  if (card?.type === "villain") return settings.hoverVillainCard;
  return true;
}
