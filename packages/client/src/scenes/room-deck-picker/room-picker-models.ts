/**
 * The room deck picker's decks and details as typed models for `@mc/ui`'s `mc-deck-grid` and `mc-deck-details`: a tile or a
 * row a deck, and one deck's details. Plain data in, plain data out (the scene hands them to the page); nothing here draws and
 * nothing is measured (the grid and the panel lay themselves out in CSS). Words come already translated, in the card
 * language: a deck's title and hero are `PickerRow`'s, made through `view/deck-names.ts`, and a blocked reason is
 * `deckReasonText`'s.
 */
import type { CoreAspect } from "@mc/content";
import type {
  BarChartBar,
  DeckDetailsModel,
  DeckGridItem,
  DeckGridModel,
  McDeckRowModel,
  PictureSource,
  TextLine,
} from "@mc/ui";
import type { PackLeases } from "../../art/pack-art.js";
import { currentCardsById } from "../../content/pool.js";
import { heroPictureOf } from "../../dom/hero-picture.js";
import { t, tPlural } from "../../i18n/translate.js";
import { aspectStampsOf } from "../../view/aspect-stamp.js";
import type { DeckDetails } from "../../view/room-deck-details-model.js";
import { tileTitleOf } from "../../view/room-deck-picker-layout.js";
import type { PickerRow } from "../../view/room-deck-picker-model.js";
import type { PickerViewMode } from "../../components/room-deck-picker/room-deck-picker.types.js";

const hex6 = (hex: number): string => `#${hex.toString(16).padStart(6, "0")}`;

/** The narrowest a tile gets: a phone fits two to a row (375 wide: 2), a tablet or desktop packs more. */
export const MIN_TILE = { narrow: 140, wide: 176 } as const;

const CORE_ASPECTS: readonly string[] = ["aggression", "justice", "leadership", "protection", "basic", "pool"];

/** A hero's face as the picture the elements draw: the hero's own picture, or the identity's scan, on the plain ground. */
export function heroPictureSource(cardId: string, leases: PackLeases, printing?: string): PictureSource {
  const picture = heroPictureOf(currentCardsById().get(cardId), leases, "tile", undefined, printing);
  return {
    src: picture.src,
    fill: "var(--mc-fill-spent)",
    cover: picture.cover,
    ...(picture.retry !== undefined ? { retry: picture.retry } : {}),
  };
}

/** The words under a deck's name: why it cannot be picked, that it is in the seat, or how many cards it has. Words, never a colour. */
export function deckStatusOf(
  row: PickerRow,
  plain: string | null,
): { readonly text: string | null; readonly bold: boolean } {
  if (row.checking) return { text: t("room.picker.checking"), bold: false };
  if (!row.seatable) return { text: t("room.picker.notReady", { reason: row.blockedReason ?? "" }), bold: true };
  if (row.current) return { text: t("room.picker.current"), bold: true };
  return { text: plain, bold: false };
}

const line = (text: string, size: number, height: number, extra: Partial<TextLine> = {}): TextLine => ({
  text,
  size,
  height,
  ...extra,
});

const coreAspectsOf = (row: PickerRow): CoreAspect[] =>
  row.option.deck.aspects.filter((a): a is CoreAspect => CORE_ASPECTS.includes(a as string));

/** One deck as a row of the list: the whole row opens it, and Pick (dimmed with the reason when it cannot be seated) chooses it. */
function listRowOf(row: PickerRow, picture: PictureSource): McDeckRowModel {
  const status = deckStatusOf(row, null);
  return {
    deckId: row.id,
    name: tileTitleOf(row.name),
    source: [row.heroName, tPlural("room.deck.cards", row.cards)].filter((p) => p !== "").join(" · "),
    stamps: aspectStampsOf(coreAspectsOf(row)).map((stamp) => ({
      label: stamp.label,
      fill: hex6(stamp.fill),
      ink: hex6(stamp.ink),
    })),
    verdict: status.text ?? "",
    legal: row.seatable,
    status: row.checking ? "warning" : row.seatable ? "ok" : "blocked",
    ...(row.checking ? { mark: "…" } : {}),
    picture,
    cardId: row.cardId,
    ...(row.identityPrinting !== undefined ? { identityPrinting: row.identityPrinting } : {}),
    ...(row.current ? { heavy: true } : {}),
    seatLabel: t("room.picker.choose"),
    disabled: row.seatable ? null : (row.blockedReason ?? t("room.picker.stillChecking")),
    pickWhenDisabled: true,
    openStop: `deck:${row.id}`,
    pickStop: `pick:${row.id}`,
  };
}

/** One deck as a tile or a row. */
function itemOf(row: PickerRow, mode: PickerViewMode, selected: string | null, leases: PackLeases): DeckGridItem {
  const picture = heroPictureSource(row.cardId, leases, row.identityPrinting);
  const heavy = row.current || row.id === selected;
  const base = {
    id: row.id,
    cardId: row.cardId,
    ...(row.identityPrinting !== undefined ? { identityPrinting: row.identityPrinting } : {}),
    picture,
    heavy,
  };
  if (mode === "list") return { ...base, lines: [], stripe: [], row: { ...listRowOf(row, picture), heavy } };
  const status = deckStatusOf(row, tPlural("room.deck.cards", row.cards));
  const who = [row.heroName, row.aspects].filter((p) => p !== "").join(" · ");
  return {
    ...base,
    stripe: aspectStampsOf(coreAspectsOf(row)).map((stamp) => hex6(stamp.fill)),
    lines: [
      line(tileTitleOf(row.name), 14, 19, { weight: 800, floor: 10 }),
      line(who, 12, 16, { opacity: 0.85, floor: 10 }),
      line(status.text ?? "", 12, 16, {
        opacity: status.bold ? 1 : 0.85,
        weight: status.bold ? 700 : 400,
        floor: 10,
      }),
    ],
  };
}

/** The decks list: tiles or rows for `rows`, or the words that stand in for them. */
export function deckGridModelOf(args: {
  readonly rows: readonly PickerRow[];
  /** The decks are not known yet. */
  readonly loading: boolean;
  /** There are no decks at all (as against none matching the search). */
  readonly none: boolean;
  readonly mode: PickerViewMode;
  readonly selected: string | null;
  readonly narrow: boolean;
  readonly leases: PackLeases;
}): DeckGridModel {
  const { rows, loading, none, mode, selected, narrow, leases } = args;
  const emptyText = loading
    ? t("room.state.connecting")
    : rows.length === 0
      ? t(none ? "room.picker.noDecks" : "room.picker.empty")
      : null;
  return {
    mode,
    minTile: narrow ? MIN_TILE.narrow : MIN_TILE.wide,
    items: emptyText === null ? rows.map((row) => itemOf(row, mode, selected, leases)) : [],
    emptyText,
    loading,
  };
}

/** A deck's details panel. */
export function deckDetailsModelOf(details: DeckDetails, leases: PackLeases): DeckDetailsModel {
  const topCounts = new Set(
    [...new Set(details.curve.map((bar) => bar.count))]
      .filter((count) => count > 0)
      .sort((a, b) => b - a)
      .slice(0, 2),
  );
  const bars: BarChartBar[] = details.curve.map((bar) => ({
    label: bar.label,
    count: bar.count,
    highlight: topCounts.has(bar.count),
  }));
  const status = details.checking
    ? t("room.picker.checking")
    : !details.seatable
      ? t("room.picker.notReady", { reason: details.blockedReason ?? "" })
      : details.current
        ? t("room.picker.current")
        : null;
  return {
    cardId: details.cardId,
    ...(details.identityPrinting !== undefined ? { identityPrinting: details.identityPrinting } : {}),
    picture: heroPictureSource(details.cardId, leases, details.identityPrinting),
    title: details.title,
    who: [details.heroName, details.aspects].filter((p) => p !== "").join(" · "),
    counts: [details.countText, details.averageCostText].filter((p): p is string => p !== null).join(" · "),
    status,
    missing: details.missing > 0 ? tPlural("room.picker.missing", details.missing) : null,
    statsHeading: t("room.picker.statsHeading"),
    cardsHeading: t("room.picker.cardsHeading"),
    bars,
    tiles: details.tiles.map((tile) => ({ id: tile.id, text: `${tile.label} ${tile.count}` })),
    groups: details.groups
      .filter((group) => group.entries.length > 0)
      .map((group) => ({
        label: `${group.label} · ${group.count}`,
        entries: group.entries.map((entry) => ({
          name: entry.name,
          quantity: entry.quantity,
          hover: entry.cardId as string,
        })),
      })),
    use: {
      label: t("room.picker.use"),
      look: details.seatable ? "primary" : "secondary",
      ...(details.seatable ? {} : { disabled: details.blockedReason ?? true }),
    },
    edit: details.edit
      ? { label: t(details.edit.copy ? "room.picker.editCopy" : "room.picker.edit"), look: "secondary" }
      : null,
    close: { label: t("room.picker.close"), look: "secondary" },
  };
}
