/**
 * Dev e2e hook (never referenced by product code): the decks the list offers (as imported decks, with the status chip words and
 * the card total), the community decks, the status line, and every control current rect by focus key. The specs read it through
 * `window.__mcDecksDebug`; it exists only in a dev build.
 */
import { deckStatusOf } from "../../view/deck-status.js";
import { communityStatusText } from "../../view/community-decks-model.js";
import type { PageBuild } from "./decks-page-model.js";
import type { DecksStatus } from "./decks-state.js";

export interface DecksDebugSource {
  /** Every control's current box by focus key, in viewport pixels. */
  readonly boxes: () => ReadonlyMap<string, { x: number; y: number; width: number; height: number }>;
  readonly build: () => PageBuild | null;
  readonly status: () => DecksStatus | null;
  readonly hoverShown: () => string | null;
  readonly selectedId: () => string | null;
}

export function installDecksDebug(source: DecksDebugSource): void {
  if (!__MC_TEST_HOOKS__) return;
  (window as unknown as { __mcDecksDebug?: unknown }).__mcDecksDebug = {
    stops: () => [...source.boxes()].map(([key, box]) => ({ key, ...box })),
    community: () =>
      (source.build()?.offers ?? []).map((offer) => ({
        id: offer.option.deck.id as string,
        marvelcdbId: offer.entry.marvelcdbId,
        name: offer.entry.name,
        hero: offer.entry.heroName,
        author: offer.entry.author,
        url: offer.entry.url,
        status: communityStatusText(offer),
        lock: offer.lock,
        added: offer.added,
        selected: (offer.option.deck.id as string) === source.selectedId(),
      })),
    decks: () =>
      (source.build()?.ownOptions ?? []).map((o) => ({
        id: o.deck.id as string,
        name: o.deck.name,
        source: o.deck.source.kind,
        /** The deck's chosen identity printing (issue #1186); null: the main printing. */
        identityPrinting: (o.deck.identityPrinting as string | undefined) ?? null,
        selected: (o.deck.id as string) === source.selectedId(),
        status: deckStatusOf(o).text,
        legal: o.legal,
        problems: o.problems.map((p) => p.message),
        warning: o.warning,
        cardCount: o.deck.cards.reduce((sum, entry) => sum + entry.quantity, 0),
      })),
    status: () => source.status(),
    /** The card the hover popover is showing, or null (a mouse over a deck row thumbnail or a pool card). */
    hoverShown: () => source.hoverShown(),
    /** The tab shown on a phone or tablet; null on desktop, where every pane is up. */
    tab: () => {
      const build = source.build();
      return build && !build.wide ? build.page.tab : null;
    },
    /** True while any listed deck status is still on its way from the worker. */
    checking: () => {
      const build = source.build();
      return [...(build?.ownOptions ?? []), ...(build?.offers.map((o) => o.option) ?? [])].some(
        (o) => o.checking === true,
      );
    },
  };
}
