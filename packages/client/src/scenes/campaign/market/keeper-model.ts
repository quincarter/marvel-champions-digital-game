/**
 * The stall keeper's part of the Market page model (#1682): the run's facts for `view/market-keeper.ts`, its line in words and
 * the face it is said with. What changes the state (`greetKeeper`, `holdKeeper`) is called when the visit changes;
 * `keeperModelOf` only reads it.
 */
import { storyFor } from "../../../campaign/story.js";
import type { MarketKeeperModel } from "../../../components/market/mc-market-keeper/mc-market-keeper.types.js";
import { t } from "../../../i18n/translate.js";
import type { MarketView } from "../../../view/campaign-market-model.js";
import { cardNameIn } from "../../../view/market-card-text.js";
import { keeperGreetingOf, type KeeperLine } from "../../../view/market-keeper.js";
import { cardOf } from "./catalog.js";
import { greetedFaces, type KeeperSpoken, type MarketState } from "./state.js";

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
    const lost = seat?.fields.collectionOwned;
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
      lost: lost?.kind === "cardList" ? (lost.cardIds as readonly string[]) : null,
    };
  });
  const collection = record.shared?.collection;
  const face = faceOf(record.id, view.activeSeatNumber);
  const line = keeperGreetingOf({
    seats,
    activeSeatNumber: view.activeSeatNumber,
    firstVisit: issue.number === 1 && !greetedFaces.has(face) && seats.every((seat) => seat.lastBought === null),
    lostAtMuseum: issue.previousNodeId === MUSEUM_NODE_ID && collection?.kind === "cardList" ? collection.cardIds : [],
  });
  return line;
}

const faceOf = (runId: string, seatNumber: number): string => `${runId}:${seatNumber}`;

const keeperOf = (state: MarketState) =>
  state.record ? (storyFor(state.record.campaignId as string)?.stallKeeper ?? null) : null;

/**
 * Chooses the greeting for a new shopper, once per seat, and counts them as welcomed. Not while Done works through the cart:
 * the line said stands until it is over.
 */
export function greetKeeper(state: MarketState, view: MarketView, issue: KeeperInput["issue"]): void {
  if (!keeperOf(state) || state.busy || state.checkingOut) return;
  if (state.keeper.greeting?.seatNumber === view.activeSeatNumber) return;
  const line = greetingOf(state, view, issue);
  state.keeper.greeting = { seatNumber: view.activeSeatNumber, line };
  if (line?.kind === "first") greetedFaces.add(faceOf(state.record!.id, view.activeSeatNumber));
}

/** The lines standing for a shopper: the greeting, and the word on the cart while every card it was said over is still in it. */
function spokenFor(state: MarketState, seatNumber: number): KeeperSpoken {
  const { greeting, reaction } = state.keeper;
  const inCart = new Set(state.cart.map((item) => item.cardId));
  return {
    seatNumber,
    greeting: greeting?.seatNumber === seatNumber ? greeting.line : null,
    reaction: reaction?.cart.every((cardId) => inCart.has(cardId)) ? reaction.line : null,
  };
}

/** Keeps what is being said up while Done empties the cart; `checkout` calls it before the first ask. */
export function holdKeeper(state: MarketState): void {
  const seatNumber = state.pending?.seatNumber ?? state.keeper.greeting?.seatNumber;
  state.keeper.held = seatNumber === undefined || seatNumber === null ? null : spokenFor(state, seatNumber);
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
 * has no keeper. While Done works through the cart the line stands as it was. Pure.
 */
export function keeperModelOf(state: MarketState, view: MarketView, input: KeeperInput): MarketKeeperModel | null {
  const who = keeperOf(state);
  if (!who) return null;
  const story = storyFor(state.record!.campaignId as string);
  const held = state.busy || state.checkingOut ? state.keeper.held : null;
  const spoken = held ?? spokenFor(state, view.activeSeatNumber);
  const line = spoken.reaction ?? spoken.greeting;
  if (!line) return null;
  const shopper = view.wallets.find((wallet) => wallet.seatNumber === spoken.seatNumber)?.heroName ?? "";
  return {
    name: t("market.keeper.name"),
    face: input.stallArt
      ? {
          src: input.stallArt,
          crop: {
            file: story?.marketArt?.name ?? "",
            width: who.width,
            height: who.height,
            rect: who.face,
            beats: [who.face],
          },
        }
      : null,
    text: textOf(line, shopper),
    greeting: spoken.greeting ? textOf(spoken.greeting, shopper) : "",
    seq: `${spoken.seatNumber}:${line.kind}:${"cardId" in line ? line.cardId : ""}`,
    pop: spoken.reaction !== null && !input.reducedMotion,
  };
}
