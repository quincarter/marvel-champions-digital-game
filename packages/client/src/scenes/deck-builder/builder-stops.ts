/**
 * The builder's focus stops and their order. The stops are the page's `data-stop` parts, read through the collected stops
 * map (`dom/element-stops.ts`), in viewport pixels for the page focus service; a pool card that is not built (the list is
 * windowed) has no part, so its stop is made here from where the list lays it out, and scrolls the list to it when focus
 * lands on it. The order is the old route's (`deckBuilderFocusOrder`, `deckBuilderNarrowFocusOrder`): every key is kept.
 */
import type { AnyCard } from "@mc/content";
import { SELECTABLE_ASPECTS } from "../../view/deck-builder-model.js";
import { DECK_BUILDER_TABS, deckBuilderNarrowFocusOrder } from "../../view/deck-builder-tabs.js";
import { deckBuilderFocusOrder } from "../../view/screen-focus.js";
import { clipToView } from "../../view/focus-list.js";
import type { McDeckBuilderPage } from "../../views/deck-builder/mc-deck-builder-page/mc-deck-builder-page.js";
import { focusStopsOf } from "../../dom/element-stops.js";
import type { FocusStop } from "../../services/focus/focus-service.js";
import { viewportBox, type Box } from "../../services/focus/focus-hooks.js";
import type { BuilderState } from "./builder-state.js";
import { QUICK_FILTERS, SHOW_TOGGLE_IDS, TYPE_FILTERS } from "./filters-data.js";

export interface StopsResult {
  readonly stops: readonly FocusStop[];
  readonly order: readonly string[];
  /** Every stop's box in the viewport, by key (the e2e hook and the specs). */
  readonly boxes: () => ReadonlyMap<string, Box>;
}

/** What a stop does: the pool card's press and Inspect are the builder's. */
export interface StopsHost {
  readonly add: (cardId: string) => void;
  readonly open: (cardId: string) => void;
}

const NONE: Box = { x: 0, y: 0, width: 0, height: 0 };

/** The keys of every part of the page whose key starts with a prefix, in the order drawn. */
const keysWith = (stops: ReadonlyMap<string, unknown>, ...prefixes: string[]): string[] =>
  [...stops.keys()].filter((key) => prefixes.some((prefix) => key.startsWith(prefix)));

/** `order` with Cameo's stops after the deck list's own controls; unchanged on a tab that does not draw them. */
function withCameo(order: readonly string[], cameo: readonly string[]): readonly string[] {
  if (cameo.length === 0) return order;
  const at = Math.max(order.lastIndexOf("deck-sort"), order.lastIndexOf("deck-review"));
  const insert = at < 0 ? order.length : at + 1;
  return [...order.slice(0, insert), ...cameo, ...order.slice(insert)];
}

export function buildStops(
  page: McDeckBuilderPage,
  state: BuilderState,
  pool: readonly AnyCard[],
  wide: boolean,
  host: StopsHost,
): StopsResult {
  const found = focusStopsOf(page, viewportBox);
  const stops = new Map<string, FocusStop>();
  const box = new Map<string, () => Box>();
  for (const [id, stop] of found) {
    if (!stop.element) continue;
    const element = stop.element;
    stops.set(id, {
      id,
      element,
      activate: () => stop.activate(),
      ...(stop.inspect ? { inspect: stop.inspect } : {}),
      ...(stop.ensureVisible ? { ensureVisible: stop.ensureVisible } : {}),
      view: () => {
        const v = typeof stop.view === "function" ? stop.view() : stop.view;
        return v ?? viewportBox(element);
      },
    });
    box.set(id, () => viewportBox(element));
  }
  const list = page.poolList;
  // A card's stop: its part where it is built, else the cell the list would draw there.
  pool.forEach((card, index) => {
    const id = `card:${card.id as string}`;
    const scroller = list?.scroller ?? null;
    if (stops.has(id) || !list || !scroller) return;
    const view = (): Box => viewportBox(scroller);
    // Clipped to the list, so the ring on a card scrolled half out of view never draws over the search or chips.
    const own = (): Box => {
      const cell = list.rectOfIndex(index);
      return cell ? clipToView(cell, view()) : NONE;
    };
    stops.set(id, {
      id,
      element: scroller,
      box: own,
      view,
      activate: () => host.add(card.id as string),
      inspect: () => host.open(card.id as string),
      ensureVisible: () => list.scrollToIndex(index),
    });
    box.set(id, own);
  });
  const boxes = (): ReadonlyMap<string, Box> => new Map([...box].map(([id, read]) => [id, read()] as const));
  const out = (order: readonly string[]): StopsResult => ({ stops: [...stops.values()], order, boxes });

  const aspectIds = [...SELECTABLE_ASPECTS];
  const printingIds = keysWith(stops, "printing:").map((key) => key.slice("printing:".length));
  const typeFilterIds = [...SHOW_TOGGLE_IDS, ...TYPE_FILTERS.map((f) => f.id)];
  const quickFilterIds = QUICK_FILTERS.map((f) => f.id);
  const poolCardIds = pool.map((card) => card.id as string);
  const rewardIds = (state.campaignModel?.rewards ?? []).map((reward, at) => `${at}:${reward.cardId as string}`);
  // Cameo's ally (issue #1655) tops the deck list's lines, under Sort and Review, when the deck holds Cameo.
  const cameoIds = keysWith(stops, "cameo-");
  const folded = stops.has("filters-toggle");
  // An open aspect tip's "Aspects" link is the first stop.
  const tipLink = stops.has("aspect-tip-link") ? ["aspect-tip-link"] : [];

  if (!state.identity || state.loadOpen) {
    const order =
      state.startFor || state.loadOpen
        ? deckBuilderFocusOrder({
            identityChosen: false,
            identityIds: [],
            identityExtraIds: keysWith(stops, "start:"),
            aspectIds: [],
            typeFilterIds: [],
            poolCardIds: [],
          })
        : deckBuilderFocusOrder({
            identityChosen: false,
            identityExtraIds: ["identity-search", "identity-locked"],
            identityIds: keysWith(stops, "identity:").map((key) => key.slice("identity:".length)),
            aspectIds: [],
            typeFilterIds: [],
            poolCardIds: [],
          });
    return out(order);
  }

  const order = wide
    ? deckBuilderFocusOrder({
        identityChosen: true,
        identityIds: [],
        printingIds,
        aspectIds,
        typeFilterIds,
        quickFilterIds,
        chartIds: keysWith(stops, "chart:", "odds:"),
        poolCardIds,
        deckListIds: ["deck-sort", "deck-review", ...cameoIds],
        showName: !state.campaign,
        showKeepRecord: stops.has("keep-record"),
        showLoad: stops.has("load-deck"),
        showPreconClear: !state.campaign,
        showDelete: !state.campaign && state.savedDeck !== null,
        railIds: keysWith(stops, "rail:", "games:"),
        filterExtraIds: [
          ...(state.filterText ? ["filter-clear"] : []),
          "filter-help",
          "pool-view",
          ...(folded ? ["filters-toggle"] : []),
        ],
        filtersFolded: folded,
        filtersOpen: state.filtersOpen,
        rewardIds,
      })
    : deckBuilderNarrowFocusOrder({
        tab: state.tab,
        tabs: DECK_BUILDER_TABS,
        campaign: state.campaign !== null,
        filtersFolded: folded,
        filtersOpen: state.filtersOpen,
        filterTextEntered: state.filterText !== "",
        printingIds,
        aspectIds,
        typeFilterIds,
        quickFilterIds,
        oddsIds: keysWith(stops, "odds:"),
        poolCardIds,
        rewardIds,
        showDelete: !state.campaign && state.savedDeck !== null,
        showFreeze: state.campaign?.optionalFreeze?.eligible === true,
        showKeepRecord: stops.has("keep-record"),
        showLoad: stops.has("load-deck"),
        gamesIds: keysWith(stops, "games:"),
      });
  // The narrow Deck tab draws it in the same place.
  return out([...tipLink, ...(wide ? order : withCameo(order, cameoIds))]);
}
