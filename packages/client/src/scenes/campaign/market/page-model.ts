/**
 * The Market page model: everything `views/market/mc-market-page` shows, from the scene's state and the Market view model
 * (`view/campaign-market-model.ts`, which owns what the shelf holds and whether each card can be bought). The page and its elements
 * render this and decide nothing: a card's state is the model's own word for it.
 */
import type { HintGlyph } from "@mc/ui";
import type {
  MarketBarModel,
  MarketCellModel,
  MarketHeaderModel,
  MarketLayout,
  MarketReceiptModel,
  MarketStallModel,
} from "../../../components/market/market.types.js";
import { keeperGreetingOf, type KeeperLine } from "../../../view/market-keeper.js";
import type { MarketKeeperModel } from "../../../components/market/mc-market-keeper/mc-market-keeper.types.js";
import { storyFor } from "../../../campaign/story.js";
import { citationIn } from "../../../campaign/briefing-text.js";
import { campaignCardsById } from "../../../content/campaign-pool.js";
import type { PictureLeases } from "../../../dom/picture-leases.js";
import { t, tPlural } from "../../../i18n/translate.js";
import { cardDisplayName } from "../../../view/hero-names.js";
import { cardNameIn, marketCardWordsIn } from "../../../view/market-card-text.js";
import { appSession } from "../../../session.js";
import { artboardPicture, campaignCoverPicture, villainPicture } from "../../../ui/campaign-chrome.js";
import type { CampaignFrame } from "../../../view/campaign-frame.js";
import { CAMPAIGN_RECORDS } from "../../../campaign/campaign-service.js";
import {
  cartTotalOf,
  marketTiersOf,
  marketViewOf,
  type MarketCartItem,
  type MarketShelfCard,
  type MarketView,
} from "../../../view/campaign-market-model.js";
import type { MarketPageModel, MarketShelfModel } from "../../../views/market/mc-market-page/mc-market-page.types.js";
import { cardPicture, sourcePicture } from "../briefing/pictures.js";
import { cardOf, layoutOf, marketCatalog } from "./catalog.js";
import type { MarketState } from "./state.js";

/** MC16 issue 2: the visit after it is the one that follows the Collection taking cards. */
const MUSEUM_NODE_ID = "infiltrate-the-museum";

/** The seat whose cart this is: the runner's own pending ask names it. */
export const heroNameOf = (state: MarketState, seatNumber: number): string => {
  const seat = state.record?.seats.find((candidate) => candidate.seatNumber === seatNumber);
  const identity = seat ? campaignCardsById().get(seat.identityCardId as string) : undefined;
  return identity ? cardDisplayName(identity) : t("market.seatFallback", { number: seatNumber });
};

/** The shelf view for the inputs it is built from (not built again for a resize or a language change). */
export function viewOf(state: MarketState): MarketView | null {
  const { record, pending } = state;
  if (!record || !pending) return null;
  const key = [
    pending.seatNumber,
    pending.slot,
    state.answers.length,
    state.cart.map((item) => item.cardId).join(","),
    marketCatalog().cards.length,
  ].join("|");
  if (state.view?.key === key) return state.view.value;
  const value = marketViewOf(
    record.seats,
    pending,
    state.answers,
    state.cart,
    marketCatalog().cards,
    cardOf,
    (seatNumber) => heroNameOf(state, seatNumber),
    marketCatalog().cards.length,
  );
  state.view = { key, value };
  return value;
}

/** The issue whose victory paid for this visit: the Market is composed as the *next* issue's first setup instruction, so it is one behind. */
export function afterIssueOf(state: MarketState): { readonly number: number; readonly previousNodeId: string | null } {
  const composing = state.nodeIds.indexOf(state.record?.position.nextNodeId ?? "");
  const number = Math.max(1, composing);
  return { number, previousNodeId: state.nodeIds[number - 1] ?? null };
}

/** The Market's printed rule (MC16 p. 5) in the player's language; another box's own Market sentence stays as printed. */
const marketPromptIn = (text: string): string =>
  text === t("market.prompt.gmw", undefined, "en") ? t("market.prompt.gmw") : text;

function cellOf(card: MarketShelfCard, leases: PictureLeases, stop: string): MarketCellModel {
  const { state } = card;
  const words = marketCardWordsIn(cardOf(card.cardId as string), {
    name: card.name,
    detail: card.detail,
    kindLabel: card.kindLabel,
  });
  const tag =
    state.kind === "inCart"
      ? t("market.tag.inCart")
      : state.kind === "taken"
        ? t("market.tag.taken", { hero: state.heroName })
        : state.kind === "capped"
          ? t("market.tag.capped")
          : state.kind === "unaffordable"
            ? t("market.tag.need", { need: state.need })
            : null;
  return {
    cardId: card.cardId as string,
    stop,
    picture: cardPicture(leases, card.cardId as string, t("inspect.noScan")),
    price: card.price,
    priceLabel: `${card.price}U`,
    kind: words.kindLabel,
    name: words.name,
    detail: words.detail,
    tag,
    state: state.kind === "live" ? "live" : state.kind === "inCart" ? "inCart" : "dim",
  };
}

function stallOf(
  view: MarketView,
  state: MarketState,
  leases: PictureLeases,
  layout: MarketLayout,
  legend: MarketStallModel["legend"],
): MarketStallModel {
  const tiers = marketTiersOf(view.shelf, state.onlyAffordable);
  return {
    legend,
    tiers: tiers.map((tier) => ({
      price: tier.price,
      heading: tPlural("market.units", tier.price).toLocaleUpperCase(),
      count: tPlural("market.cards", tier.cards.length).toLocaleUpperCase(),
      cards: tier.cards.map((card) => cellOf(card, leases, `cart:${card.cardId as string}`)),
    })),
    empty: tiers.length === 0 ? t("market.nothingAffordable") : null,
    end: {
      title: t("market.end", { count: view.shelf.length }).toLocaleUpperCase(),
      // Where no column has it, the carry-over line rides here.
      note: layout === "wide" ? null : t("market.carryOver"),
    },
  };
}

function headerOf(view: MarketView, state: MarketState, layout: MarketLayout, still: boolean): MarketHeaderModel {
  const tiers = marketTiersOf(view.shelf, state.onlyAffordable);
  return {
    wallets: view.wallets.map((wallet) => ({
      name: wallet.heroName,
      before: wallet.before,
      after: wallet.after,
      active: wallet.active,
      still,
    })),
    chips: marketCatalog().prices.map((price) => ({
      price,
      label: `${price}U`,
      stop: `price:${price}`,
      enabled: tiers.some((tier) => tier.price === price),
      active: false,
    })),
    afford: { label: t("market.afford"), checked: state.onlyAffordable },
    lead: layout === "phone" ? t("market.price") : t("market.onShelf"),
    hint: t("market.scrollHint"),
    jumpLabel: t("market.jump"),
  };
}

function receiptOf(view: MarketView): MarketReceiptModel {
  return {
    heading: t("market.thisVisit"),
    title: t("market.receipt"),
    none: view.receipt.length === 0 ? t("market.nothingInCart") : null,
    lines: view.receipt.map((line) => ({
      text: `${line.heroName} · ${cardNameIn(line.cardId, line.cardName)}`,
      amount: `−${line.price}U`,
      inCart: line.inCart ? t("market.inCartParen") : null,
    })),
    keptLabel: t("market.kept"),
    kept: view.leftoverBySeat.map((seat) => `${seat.units}U`).join(" · "),
  };
}

function barOf(view: MarketView, state: MarketState, layout: MarketLayout, glyph: HintGlyph | null): MarketBarModel {
  const cart: readonly MarketCartItem[] = state.cart;
  const total = cartTotalOf(cart);
  const small = layout === "phone" || layout === "phoneLandscape";
  const activeName = view.wallets.find((wallet) => wallet.active)?.heroName ?? "";
  const kept = view.leftoverBySeat.map((seat) => `${seat.units}U`).join(" · ");
  return {
    cartLabel: small ? t("market.cart") : t("market.cartOf", { hero: activeName }).toLocaleUpperCase(),
    summary: (cart.length === 0
      ? t("market.empty")
      : tPlural("market.cartSummary", cart.length, { total })
    ).toLocaleUpperCase(),
    spelled:
      layout === "tabletPortrait"
        ? {
            lines:
              cart.length === 0
                ? t("market.nothingYet")
                : cart
                    .map(
                      (item) => `${cardNameIn(item.cardId, cardOf(item.cardId)?.name ?? item.cardId)} −${item.price}U`,
                    )
                    .join(" · "),
            keptLabel: t("market.keptForLater"),
            kept,
          }
        : null,
    done: t("market.done"),
    receipt: t("market.receiptButton"),
    busy: state.busy,
    glyph,
  };
}

/** The greeting's facts, off the run as it stood before this visit: nothing bought today counts as "before". */
function greetingOf(state: MarketState, view: MarketView): KeeperLine | null {
  const record = state.record;
  if (!record) return null;
  const { number, previousNodeId } = afterIssueOf(state);
  const lastBoughtOf = (seatNumber: number): string | null => {
    const bought = record.seats.find((seat) => seat.seatNumber === seatNumber)?.fields.marketCards;
    return bought?.kind === "cardList" ? ((bought.cardIds.at(-1) as string | undefined) ?? null) : null;
  };
  const seats = view.wallets.map((wallet) => ({
    seatNumber: wallet.seatNumber,
    hero: wallet.heroName,
    units: wallet.before,
    lastBought: lastBoughtOf(wallet.seatNumber),
  }));
  const collection = record.shared.collection;
  const unsold = view.shelf.filter((card) => card.state.kind !== "taken").map((card) => card.price);
  return keeperGreetingOf({
    seats,
    activeSeatNumber: view.activeSeatNumber,
    firstVisit: number === 1 && seats.every((seat) => seat.lastBought === null),
    lostAtMuseum: previousNodeId === MUSEUM_NODE_ID && collection?.kind === "cardList" ? collection.cardIds : [],
    cheapest: unsold.length > 0 ? Math.min(...unsold) : null,
  });
}

function keeperTextOf(line: KeeperLine, shopper: string): string {
  return t(`market.keeper.${line.kind}`, {
    hero: "hero" in line ? line.hero : shopper,
    other: "other" in line ? line.other : "",
    card: "cardId" in line ? cardNameIn(line.cardId, cardOf(line.cardId)?.name ?? line.cardId) : "",
  });
}

/** What the stall keeper says now: the word on the cart while it holds, else the shopper's greeting. */
function keeperOf(
  state: MarketState,
  view: MarketView,
  reducedMotion: boolean,
  stallArt: string | null,
): MarketKeeperModel | null {
  if (!state.record) return null;
  const story = storyFor(state.record.campaignId as string);
  const who = story?.stallKeeper;
  if (!who) return null;
  const keeper = state.keeper;
  if (keeper.greeting?.seatNumber !== view.activeSeatNumber)
    keeper.greeting = { seatNumber: view.activeSeatNumber, line: greetingOf(state, view) };
  const inCart = new Set(state.cart.map((item) => item.cardId));
  const reaction = keeper.reaction?.cart.every((cardId) => inCart.has(cardId)) ? keeper.reaction.line : null;
  const line = reaction ?? keeper.greeting.line;
  if (!line) return null;
  return {
    name: t("market.keeper.name"),
    face: stallArt
      ? {
          src: stallArt,
          crop: {
            file: story.marketArt?.name ?? "",
            width: who.width,
            height: who.height,
            rect: who.face,
            beats: [who.face],
          },
        }
      : null,
    text: keeperTextOf(line, view.wallets.find((wallet) => wallet.active)?.heroName ?? ""),
    seq: `${view.activeSeatNumber}:${line.kind}:${"cardId" in line ? line.cardId : ""}`,
    pop: reaction !== null && !reducedMotion,
  };
}

function shelfOf(
  state: MarketState,
  view: MarketView,
  leases: PictureLeases,
  layout: MarketLayout,
  glyph: HintGlyph | null,
  legend: MarketStallModel["legend"],
  reducedMotion: boolean,
  stallArt: string | null,
): MarketShelfModel {
  return {
    keeper: keeperOf(state, view, reducedMotion, stallArt),
    header: headerOf(view, state, layout, reducedMotion),
    stall: stallOf(view, state, leases, layout, legend),
    prompt: {
      citation: `${t("market.theMarket")} · ${citationIn(view.citation)}`,
      text: marketPromptIn(view.promptText),
    },
    receipt: receiptOf(view),
    notes: [
      { icon: "✓", tone: "heal", title: t("market.note.recorded"), detail: t("market.note.recordedDetail") },
      { icon: "→", tone: "cost", title: t("market.note.carry"), detail: t("market.note.carryDetail") },
    ],
    bar: barOf(view, state, layout, glyph),
    notice: state.notice,
    sheet: state.receiptOpen
      ? { label: t("market.thisVisit"), receipt: receiptOf(view), close: t("market.close") }
      : null,
  };
}

export interface MarketPageInput {
  readonly frame: CampaignFrame;
  readonly state: MarketState;
  readonly leases: PictureLeases;
  readonly glyphs: {
    readonly back: HintGlyph | null;
    readonly done: HintGlyph | null;
    readonly add: HintGlyph | null;
    readonly inspect: HintGlyph | null;
    readonly cancel: HintGlyph | null;
  };
}

export function marketPageModelOf(input: MarketPageInput): MarketPageModel {
  const { frame, state, leases, glyphs } = input;
  const layout = layoutOf(frame.formFactor);
  const desktop = frame.formFactor === "desktop";
  const { number } = afterIssueOf(state);
  const record = state.record;
  const view = viewOf(state);
  const art = record ? storyFor(record.campaignId as string)?.marketArt : undefined;
  const finale = record
    ? (CAMPAIGN_RECORDS[record.campaignId as string]?.scenarioIds.at(-1) as string | undefined)
    : undefined;
  // The stall's card columns by what room the list has.
  const inner = frame.width - frame.gutter * 2 - 64;
  const columns = layout === "phone" ? 1 : layout === "wide" && desktop && inner * 0.53 >= 640 ? 3 : 2;
  const error = state.status === "error";
  const reducedMotion = appSession().settings.reducedMotion;
  const stallArt =
    record && art
      ? sourcePicture(leases, artboardPicture(record.campaignId as string, art.name), {
          x: 0.5,
          y: 0.2,
          centered: true,
        })
      : null;
  return {
    reducedMotion,
    layout,
    desktop,
    columns,
    topBar: {
      backLabel: frame.phone ? "◂" : t("market.back", { number }),
      backName: t("market.back", { number }).replace(/^◂\s*/, ""),
      title: t("market.title"),
      right: layout === "phoneLandscape" ? "" : t("market.after", { number }),
      backGlyph: glyphs.back,
    },
    art:
      record && appSession().settings.fadedCampaignArt
        ? sourcePicture(
            leases,
            campaignCoverPicture(record.campaignId as string) ?? (finale ? villainPicture(finale) : null),
            { x: 0.5, y: 0.2 },
          )
        : null,
    stallArt,
    stallArtNote: t("market.panelArt"),
    stamp: { label: t("market.won", { number }) },
    status: view && !error ? null : error ? t("market.error") : t("market.composing"),
    retry: error ? t("market.retry") : null,
    shelf:
      view && !error
        ? shelfOf(
            state,
            view,
            leases,
            layout,
            glyphs.done,
            legendOf(state, glyphs),
            reducedMotion,
            stallArt?.src ?? null,
          )
        : null,
  };
}

/** What A, Y and B do over a focused card, while a keyboard or pad is in use (no glyph: touch only, nothing is drawn). */
function legendOf(state: MarketState, glyphs: MarketPageInput["glyphs"]): MarketStallModel["legend"] {
  if (!glyphs.add || !glyphs.inspect || !glyphs.cancel) return null;
  return {
    items: [
      { glyph: glyphs.add, text: t("market.legend.add") },
      { glyph: glyphs.inspect, text: t("market.legend.inspect") },
      { glyph: glyphs.cancel, text: state.cart.length > 0 ? t("market.legend.clear") : t("market.legend.back") },
    ],
  };
}
