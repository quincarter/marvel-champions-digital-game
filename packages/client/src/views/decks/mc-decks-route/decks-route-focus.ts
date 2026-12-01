/**
 * The Decks & Collection page's focus: its stops (read off the page's own `data-stop` parts, in viewport pixels), the pool cards
 * made from the grid geometry (a card whose row is not drawn yet is still a stop: focusing it scrolls it in), the order
 * `decksFocusOrder` gives, and the handlers the old scene route carried (Back, the tab steps, LT / RT, the stats shortcut and
 * the paging), now the `FocusService`'s.
 */
import type { McDecksCards } from "../../../components/decks/mc-decks-cards/McDecksCards.js";
import type { McDecksList } from "../../../components/decks/mc-decks-list/McDecksList.js";
import { focusStopsOf } from "../../../dom/element-stops.js";
import type { DecksActions } from "../../../scenes/decks/decks-actions.js";
import type { PageBuild } from "../../../scenes/decks/decks-page-model.js";
import type { DecksState } from "../../../scenes/decks/decks-state.js";
import { SCENES } from "../../../scenes/keys.js";
import type { FocusHandlers, FocusStop } from "../../../services/focus/focus-service.js";
import { pageInputOwnedElsewhere } from "../../../services/input-owner.js";
import type { ScreenHost } from "../../../services/screen-host.js";
import { clipToView } from "../../../view/focus-list.js";
import type { DecksTab } from "../../../view/decks-layout.js";
import { decksFocusOrder } from "../../../view/screen-focus.js";
import type { McDecksPage } from "../mc-decks-page/McDecksPage.js";

type Box = { x: number; y: number; width: number; height: number };

const viewportBox = (el: Element): Box => {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, width: r.width, height: r.height };
};

export interface DecksStopsInput {
  readonly page: McDecksPage;
  readonly build: PageBuild;
  readonly st: DecksState;
  readonly actions: DecksActions;
}

export interface DecksStops {
  readonly stops: readonly FocusStop[];
  readonly order: readonly string[];
  /** Every stop's box in the viewport, by key (the e2e hook and the specs). */
  readonly boxes: () => ReadonlyMap<string, Box>;
}

export function decksStopsOf(input: DecksStopsInput): DecksStops {
  const { page, build, st, actions } = input;
  const found = focusStopsOf(page, viewportBox);
  const stops = new Map<string, FocusStop>();
  const box = new Map<string, () => Box>();
  for (const [id, stop] of found) {
    if (!stop.element) continue;
    const element = stop.element;
    const view = (): Box => {
      const v = typeof stop.view === "function" ? stop.view() : stop.view;
      return v ?? viewportBox(element);
    };
    // A pad or the keyboard only selects a deck (the tap also opens its Check): walking the list never leaves.
    const deckId = id.startsWith("deck:") ? id.slice("deck:".length) : null;
    stops.set(id, {
      id,
      element,
      activate:
        deckId !== null && build.deckIds.includes(deckId) ? () => actions.keyDeck(deckId) : () => stop.activate(),
      ...(stop.inspect ? { inspect: stop.inspect } : {}),
      ...(stop.ensureVisible ? { ensureVisible: stop.ensureVisible } : {}),
      view,
    });
    box.set(id, () => viewportBox(element));
  }
  const grid = page.section<McDecksCards>("mc-decks-cards")?.grid ?? null;
  if (grid) {
    build.cards.forEach((card, index) => {
      const id = `pool-card:${card.id as string}`;
      const view = (): Box => viewportBox(grid);
      // Clipped to the list, so the ring on a card scrolled half out of view never draws over the search or chips.
      const own = (): Box => clipToView(grid.cellRect(index), view());
      stops.set(id, {
        id,
        element: grid,
        box: own,
        view,
        activate: () => actions.showPaneCard(card, true),
        inspect: () => actions.inspectCard(card),
        ensureVisible: () => grid.scrollToIndex(index),
      });
      box.set(id, own);
    });
  }
  const own = build.page;
  const order = decksFocusOrder({
    showMarvelCdbImport: true,
    deckIds: build.deckIds,
    chipIds: own.list.chips.map((chip) => chip.id),
    poolCardIds: build.cards.map((card) => card.id as string),
    poolChipIds: build.selected
      ? [...(own.cards.foldable ? ["filters"] : []), ...own.cards.chips.map((chip) => chip.id)]
      : [],
    wide: build.wide,
    activeTab: st.activeTab,
    hasSelection: build.selected !== null,
    community: build.offer !== null,
    editable: build.selected !== null && build.offer === null && build.selected.deck.source.kind !== "precon",
    filtersExpanded: st.filtersExpanded,
    importOpen: st.importExportOpen,
  });
  return {
    stops: [...stops.values()],
    order,
    boxes: () => new Map([...box].map(([id, read]) => [id, read()] as const)),
  };
}

/** Dev-only hooks (never referenced by product code): the focus state and the stops' boxes the e2e specs read for a screen. */
export function installFocusHooks(
  sceneKey: string,
  probe: { focused(): string | null; routes(): { key: string; rect: Box }[] },
): void {
  const hooks = window as unknown as {
    __mcFocusState?: Record<string, () => { focus: string | null; ringShown: boolean }>;
    __mcFocusRoutes?: Record<string, () => { key: string; rect: Box }[]>;
  };
  hooks.__mcFocusState = {
    ...hooks.__mcFocusState,
    [sceneKey]: () => {
      const ring = document.querySelector<HTMLElement>(".mc-focus-ring");
      return { focus: probe.focused(), ringShown: ring !== null && ring.style.display !== "none" };
    },
  };
  hooks.__mcFocusRoutes = { ...hooks.__mcFocusRoutes, [sceneKey]: probe.routes };
}

export interface DecksFocusHooks {
  readonly host: ScreenHost;
  readonly page: () => McDecksPage | null;
  readonly st: () => DecksState;
  readonly build: () => PageBuild | null;
  readonly actions: () => DecksActions;
  readonly stops: () => ReadonlyMap<string, FocusStop>;
  readonly rebuild: () => void;
  /** The keys that can be pressed now (`back`, `player-stats`, `card-back`). */
  readonly activateKey: (key: string) => void;
  readonly hasStop: (key: string) => boolean;
}

/** The list the pad paging and the right stick scroll: the pool on the Cards tab, else the deck list. */
function pageScroller(hooks: DecksFocusHooks): HTMLElement | null {
  const page = hooks.page();
  if (!page) return null;
  return hooks.st().activeTab === "cards"
    ? (page.section<McDecksCards>("mc-decks-cards")?.grid ?? null)
    : (page.section<McDecksList>("mc-decks-list")?.scroller ?? null);
}

export function decksFocusHandlers(order: readonly string[], hooks: DecksFocusHooks): FocusHandlers {
  const stepTab = (direction: 1 | -1): void => {
    // On the three-pane layout there is no strip, so LB / RB page.
    if (hooks.build()?.wide !== false) {
      const scroller = pageScroller(hooks);
      scroller?.scrollBy({ top: direction * scroller.clientHeight * 0.85 });
      return;
    }
    const tabs: readonly DecksTab[] = ["decks", "cards", "stats"];
    const next = tabs[tabs.indexOf(hooks.st().activeTab) + direction];
    if (next) hooks.actions().setTab(next);
  };
  return {
    order,
    // B leaves for Title, as the Back button does. A card in the stats pane goes back to the deck stats first; an open
    // Paste / CDB link box closes first.
    onCancel: () => {
      const st = hooks.st();
      if (st.paneCard && hooks.hasStop("card-back")) hooks.actions().closePaneCard(true);
      else if (st.importExportOpen !== null) {
        st.importExportOpen = null;
        hooks.rebuild();
      } else hooks.activateKey("back");
    },
    // LB / RB step Decks, Cards and Stats on a narrow screen; on the three-pane layout there is no strip, so they page.
    onTab: stepTab,
    // LT / RT: the stats pane two tabs.
    onTrigger: (trigger) => hooks.actions().setPaneTab(trigger === "lt" ? "deck" : "games"),
    // X (G / H on the keyboard) opens Your stats.
    onToggle: () => hooks.activateKey("player-stats"),
    blocked: () =>
      pageInputOwnedElsewhere({
        runningKeys: hooks.host.runningKeys(),
        listHeld: (hooks.host.getScene(SCENES.achievementToast) as { listHeld?: boolean } | null)?.listHeld === true,
      }),
    onPage: (direction) => {
      const scroller = pageScroller(hooks);
      scroller?.scrollBy({ top: direction * scroller.clientHeight * 0.85 });
    },
    onScroll: (_dx, dy) => pageScroller(hooks)?.scrollBy({ top: dy }),
    onHomeEnd: (edge) => pageScroller(hooks)?.scrollTo({ top: edge === "home" ? 0 : Number.MAX_SAFE_INTEGER }),
  };
}
