/**
 * Dev e2e hook (never referenced by product code): the screen's facts and every control's current rect, by focus key.
 * The specs read it through `window.__mcSeatsDebug`; it exists only in a dev build.
 */
import type { PageHoverPopover } from "../../services/hover/hover-service.js";
import type { SeatInsights } from "../../view/seat-recommendations.js";
import type { SetupDraft } from "../../view/setup-draft.js";
import type { ShelfDrillState } from "../../view/shelf-drill.js";
import type { SeatsBook } from "./seats-book.js";

export interface SeatsDebugSource {
  readonly draft: () => SetupDraft;
  readonly book: SeatsBook;
  readonly drill: () => ShelfDrillState;
  readonly folded: () => ReadonlySet<string>;
  /** Every stop's box in viewport pixels, by key. */
  readonly boxes: () => ReadonlyMap<string, { x: number; y: number; width: number; height: number }>;
  readonly roster: () => HTMLElement | null;
  readonly insights: () => SeatInsights;
  readonly hover: (deckId: string | null) => void;
  readonly decksOpen: () => boolean;
  /** The Tinkerer's roll its sheet shows (#1558), or null while it is shut. */
  readonly tinkerer: () => {
    readonly identityCardId: string;
    readonly aspects: readonly string[];
    readonly kind: string;
    readonly deckId?: string;
  } | null;
  /** The page's card hover popover (`HoverService.debugPopover`), or null while none shows. */
  readonly hoverPopover: () => PageHoverPopover | null;
}

/** Every hero tile's picture box (an `mc-picture-tile`), through the open shadow roots under `root`. */
function pictureTiles(root: ParentNode): HTMLElement[] {
  const found: HTMLElement[] = [];
  if (root instanceof HTMLElement && root.shadowRoot) found.push(...pictureTiles(root.shadowRoot));
  for (const node of root.querySelectorAll<HTMLElement>("*")) {
    if (node.localName === "mc-picture-tile") found.push(node);
    if (node.shadowRoot) found.push(...pictureTiles(node.shadowRoot));
  }
  return found;
}

export function installSeatsDebug(source: SeatsDebugSource): void {
  if (!__MC_TEST_HOOKS__) return;
  (window as unknown as { __mcSeatsDebug?: unknown }).__mcSeatsDebug = {
    folded: () => [...source.folded()],
    seats: () => [...source.draft().seats],
    unseatable: () =>
      source.book
        .deckOptions()
        // Judged not seatable; a deck the pool worker is still judging is not counted (it is judged on a press).
        .filter((o) => !o.seatable && !o.checking)
        .map((o) => o.deck.id as string),
    // Decks the pool worker is still judging; Random draws among them and judges its pick on the press.
    judging: () => source.book.deckOptions().filter((o) => o.checking).length,
    deckCount: () => source.book.deckOptions().length,
    activeSeat: () => source.draft().activeSeatIndex,
    decksOpen: () => source.decksOpen(),
    tinkerer: () => {
      const roll = source.tinkerer();
      return roll
        ? {
            identityCardId: roll.identityCardId,
            aspects: [...roll.aspects],
            kind: roll.kind,
            deckId: roll.deckId ?? null,
          }
        : null;
    },
    hoverPopover: () => source.hoverPopover(),
    drilledPack: () => source.drill().packId,
    listRect: () => {
      const rect = source.roster()?.getBoundingClientRect();
      return rect ? { x: rect.x, y: rect.y, width: rect.width, height: rect.height } : null;
    },
    recommended: () => source.insights().recommended.map((r) => ({ deckId: r.deckId, reason: r.reason })),
    pairs: () => source.insights().pairs.map((p) => p.label),
    hover: (deckId: string | null) => source.hover(deckId),
    stops: () => [...source.boxes()].map(([key, box]) => ({ key, ...box })),
    hoverCards: () => pictureTiles(source.roster() ?? document.body).length,
    heroPictures: () => {
      const root = source.roster();
      return (root ? pictureTiles(root) : []).map((tile) => {
        const img = tile.shadowRoot?.querySelector("img") ?? null;
        return {
          src: img?.getAttribute("src") ?? null,
          loaded: img ? img.complete && img.naturalWidth > 0 : false,
          width: img?.naturalWidth ?? 0,
        };
      });
    },
  };
}
