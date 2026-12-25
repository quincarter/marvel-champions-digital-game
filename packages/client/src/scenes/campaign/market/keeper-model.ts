/**
 * The stall keeper's part of the Market page model (#1682): the run's facts for `view/market-keeper.ts`, its line in words and
 * the face it is said with.
 */
import { storyFor } from "../../../campaign/story.js";
import type { MarketKeeperModel } from "../../../components/market/mc-market-keeper/mc-market-keeper.types.js";
import { t } from "../../../i18n/translate.js";
import type { MarketView } from "../../../view/campaign-market-model.js";
import { cardNameIn } from "../../../view/market-card-text.js";
import { keeperGreetingOf, type KeeperLine } from "../../../view/market-keeper.js";
import { cardOf } from "./catalog.js";
import { greetedFaces, type MarketState } from "./state.js";

/** MC16 issue 2: the visit after it is the one that follows the Collection taking cards. */
const MUSEUM_NODE_ID = "infiltrate-the-museum";

export interface KeeperInput {
  /** The issue whose victory paid for this visit. */
  readonly issue: { readonly number: number; readonly previousNodeId: string | null };
  readonly reducedMotion: boolean;
  /** The stall picture's URL; null without it. */
  readonly stallArt: string | null;
}

/** The greeting's facts: what was bought before this visit, and what each wallet holds after what was bought during it. */
function greetingOf(state: MarketState, view: MarketView, issue: KeeperInput["issue"]): KeeperLine | null {
  const record = state.record;
  if (!record) return null;
  const seats = view.wallets.map((wallet) => {
    const seat = record.seats.find((candidate) => candidate.seatNumber === wallet.seatNumber);
    const bought = seat?.fields.marketCards;
    return {
      seatNumber: wallet.seatNumber,
      hero: wallet.heroName,
      unitsBefore: wallet.before,
      units: wallet.after,
      lastBought: bought?.kind === "cardList" ? ((bought.cardIds.at(-1) as string | undefined) ?? null) : null,
      holds: [
        ...(seat?.deck?.cards ?? []).map((entry) => entry.cardId as string),
        ...(seat?.grants ?? []).map((grant) => grant.cardId as string),
      ],
    };
  });
  const collection = record.shared?.collection;
  const face = `${record.id}:${view.activeSeatNumber}`;
  const line = keeperGreetingOf({
    seats,
    activeSeatNumber: view.activeSeatNumber,
    firstVisit: issue.number === 1 && !greetedFaces.has(face) && seats.every((seat) => seat.lastBought === null),
    lostAtMuseum: issue.previousNodeId === MUSEUM_NODE_ID && collection?.kind === "cardList" ? collection.cardIds : [],
  });
  if (line?.kind === "first") greetedFaces.add(face);
  return line;
}

function textOf(line: KeeperLine, shopper: string): string {
  const key = line.kind === "lost" && line.hero === null ? "lostNobody" : line.kind;
  return t(`market.keeper.${key}`, {
    hero: ("hero" in line ? line.hero : null) ?? shopper,
    other: "other" in line ? line.other : "",
    card: "cardId" in line ? cardNameIn(line.cardId, cardOf(line.cardId)?.name ?? line.cardId) : "",
  });
}

/**
 * What the stall keeper says now: the word on the cart while it holds, else the shopper's greeting; null for a box whose stall
 * has no keeper. While Done works through the cart the line stands as it was.
 */
export function keeperModelOf(state: MarketState, view: MarketView, input: KeeperInput): MarketKeeperModel | null {
  if (!state.record) return null;
  const story = storyFor(state.record.campaignId as string);
  const who = story?.stallKeeper;
  if (!who) return null;
  const keeper = state.keeper;
  if ((state.busy || state.checkingOut) && keeper.shown) return keeper.shown;
  if (keeper.greeting?.seatNumber !== view.activeSeatNumber)
    keeper.greeting = { seatNumber: view.activeSeatNumber, line: greetingOf(state, view, input.issue) };
  const inCart = new Set(state.cart.map((item) => item.cardId));
  const reaction = keeper.reaction?.cart.every((cardId) => inCart.has(cardId)) ? keeper.reaction.line : null;
  const greeting = keeper.greeting.line;
  const line = reaction ?? greeting;
  if (!line) return null;
  const shopper = view.wallets.find((wallet) => wallet.active)?.heroName ?? "";
  keeper.shown = {
    name: t("market.keeper.name"),
    face: input.stallArt
      ? {
          src: input.stallArt,
          crop: {
            file: story.marketArt?.name ?? "",
            width: who.width,
            height: who.height,
            rect: who.face,
            beats: [who.face],
          },
        }
      : null,
    text: textOf(line, shopper),
    greeting: greeting ? textOf(greeting, shopper) : "",
    seq: `${view.activeSeatNumber}:${line.kind}:${"cardId" in line ? line.cardId : ""}`,
    pop: reaction !== null && !input.reducedMotion,
  };
  return keeper.shown;
}
