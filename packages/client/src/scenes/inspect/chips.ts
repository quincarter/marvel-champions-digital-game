/** The chips that lead from one card to another: its linked cards (#1135) and the cards its text names (#1679). */
import type { AnyCard } from "@mc/content";
import { cardsInPlay, faceVisible } from "@mc/engine";
import { artLanguageNow } from "../../art/art-source.js";
import { hoverCardOf, installedNamePool, tableNamePool } from "../../content/hover-card.js";
import { currentCardsById } from "../../content/pool.js";
import { appSession } from "../../session.js";
import { localizedLabelOf } from "../../view/card-text.js";
import { cardInspectModel } from "../../view/inspect-model.js";
import { linkedCardsOf } from "../../view/linked-cards.js";
import { faceOf } from "../../view/board-model.js";
import { localizedFaceTextOf } from "../../view/localized-face.js";
import { nameIndexClient } from "../../view/named-cards-client.js";
import { namedCardsOf, visibleTextsOf, type NamedCard } from "../../view/named-cards.js";
import { tableGame } from "../../view/table-game.js";
import type { LinkedChips, NamedChip } from "./context.js";
import { lookupOf, readableCardOf, readsGame, type modelOf, type Subject } from "./subject.js";
import { villainInPlay } from "./villain.js";

/** The linked cards of `card` in what is installed (the deck builder's sheet), one chip each (a name once). */
export function linkedChipsOf(card: AnyCard): LinkedChips | null {
  const { brings, broughtBy } = linkedCardsOf(card, currentCardsById().values());
  const named = (cards: readonly AnyCard[]) => {
    const seen = new Set<string>();
    return cards
      .map((c) => ({ cardId: c.id as string, name: localizedLabelOf(c, artLanguageNow()) }))
      .filter((c) => !seen.has(c.name) && seen.add(c.name));
  };
  return brings.length === 0 && broughtBy.length === 0 ? null : { brings: named(brings), broughtBy: named(broughtBy) };
}

/** The game under the sheet, or null for a card with no game behind it. */
function gameUnder(subject: Subject): ReturnType<typeof tableGame> {
  return readsGame(subject) ? tableGame(appSession().store.state.game) : null;
}

/**
 * The card ids a player can see on the table, for a sheet over a game: a name then means the printing being played
 * with. A facedown card (a Drone) is left out: nobody may look at it (RRG 1.8 p. 27, FFG ruling January 11, 2026).
 */
function cardIdsInPlay(subject: Subject): ReadonlySet<string> {
  const game = gameUnder(subject);
  if (!game) return new Set();
  const seen = cardsInPlay(game).filter((id) => faceVisible(game, id));
  return new Set(seen.flatMap((id) => game.instances[id]?.cardId ?? []));
}

/** The one villain side that goes by `name` (Typhoid Mary, Green Goblin), or null where no side or several do. */
export function villainSideNamed(card: AnyCard, name: string): number | null {
  if (card.type !== "villain" || card.sides.length < 2) return null;
  const sides = card.sides.flatMap((side, index) => (side.name === name ? [index] : []));
  return sides.length === 1 ? sides[0]! : null;
}

/**
 * A named card's chip: the side the text names, under the name the text uses. A villain in play is the card on the
 * table, and its chip's hover shows the side and stage that pressing it opens.
 */
export function namedChipOf(
  { card: named, back, name }: NamedCard,
  game: ReturnType<typeof tableGame> = null,
): NamedChip {
  const lang = artLanguageNow();
  if (back)
    return { cardId: named.id as string, face: "flipSide", name: cardInspectModel(named, { kind: "flipSide" }).name };
  const instanceId = game ? villainInPlay(game, named) : null;
  const live = game && instanceId ? faceOf(game, instanceId) : null;
  const card = (game && instanceId ? hoverCardOf(game.instances[instanceId]!.cardId as string) : undefined) ?? named;
  const cardId = card.id as string;
  const side = villainSideNamed(card, name);
  const shows =
    live?.kind === "villainStage" ? { sideIndex: side ?? live.sideIndex, stageIndex: live.stageIndex } : undefined;
  const chip = {
    cardId,
    ...(shows ? { shows } : {}),
    ...(live?.kind === "villainStage" ? { stands: live.sideIndex } : {}),
  };
  if (side === null) return { ...chip, name: localizedLabelOf(card, lang) };
  const face = { kind: "villainStage", sideIndex: side, stageIndex: 0 } as const;
  const local = lang === "en" ? undefined : localizedFaceTextOf(card, face, lang)?.named.n;
  return { ...chip, side, name: local ?? name };
}

/** The cards the sheet's readable text names, one chip each; none until the names are in, when `onReady` runs. */
export function namedChipsOf(
  subject: Subject,
  model: NonNullable<ReturnType<typeof modelOf>>,
  onReady?: () => void,
): readonly NamedChip[] {
  const read = readableCardOf(subject, model);
  const pool = readsGame(subject) ? tableNamePool() : installedNamePool();
  if (!read || !nameIndexClient().ready(pool, onReady)) return [];
  const texts = visibleTextsOf(read.card, read.face, read.allSides, lookupOf(subject));
  const game = gameUnder(subject);
  return namedCardsOf(read.card, pool.cards, texts, cardIdsInPlay(subject)).map((card) => namedChipOf(card, game));
}
