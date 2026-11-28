/**
 * The room deck picker's page model (`RoomDeckPickerPageModel`) from what the scene holds: the bar with its title clearance,
 * the controls, the decks (searched with the shared fuzzy match) and the open deck's details. Pure of Phaser except the bar's
 * clearance, which asks the scene where the dark mode tab sits (`screen-bar.ts`).
 */
import type Phaser from "phaser";
import type { PictureLeases } from "../../dom/picture-leases.js";
import { hintGlyphOf } from "../../dom/hint-glyph.js";
import type { ControlGlyphs } from "../../dom/control-glyphs.js";
import { t } from "../../i18n/translate.js";
import type {
  PickerViewMode,
  RoomDeckPickerPageModel,
} from "../../components/room-deck-picker/room-deck-picker.types.js";
import type { DeckOption } from "../../view/deck-list-model.js";
import type { FormFactor } from "../../view/layout.js";
import type { DeckDetails } from "../../view/room-deck-details-model.js";
import { detailsPresentationOf } from "../../view/room-deck-picker-layout.js";
import { pickerRows, type PickerRow } from "../../view/room-deck-picker-model.js";
import type { RoomState } from "../../platform/room.js";
import { seatNameOf } from "../../view/room-lobby-model.js";
import { barClearanceOf } from "../screen-bar.js";
import { deckDetailsModelOf, deckGridModelOf } from "./room-picker-models.js";

export interface PickerPageInput {
  readonly scene: Phaser.Scene;
  readonly width: number;
  readonly phone: boolean;
  readonly formFactor: FormFactor;
  readonly state: RoomState;
  readonly seat: string;
  readonly preset: boolean;
  readonly options: readonly DeckOption[] | null;
  readonly query: string;
  readonly view: PickerViewMode;
  readonly selected: string | null;
  readonly importOpen: boolean;
  readonly importText: string;
  readonly importBusy: boolean;
  readonly note: string | null;
  readonly picking: boolean;
  readonly reducedMotion: boolean;
  readonly leases: PictureLeases;
  readonly glyphs: ControlGlyphs;
  /** The details already worked out for a deck (kept while the deck is unchanged). */
  readonly detailsFor: (row: PickerRow) => DeckDetails;
}

export function pickerPageModelOf(input: PickerPageInput): {
  readonly rows: readonly PickerRow[];
  readonly model: RoomDeckPickerPageModel;
  readonly open: PickerRow | null;
} {
  const { state, phone, options } = input;
  const seats = state.seats;
  const index = seats.findIndex((s) => s.id === input.seat);
  const seatName = index >= 0 && seats[index] ? seatNameOf(seats[index]!, index) : input.seat;
  const seatDeck = seats[index]?.deck;
  const current = seatDeck ? { hero: seatDeck.hero, name: seatDeck.name } : null;
  const rows = options === null ? [] : pickerRows(options, input.query, current);
  const open =
    input.selected !== null && options !== null
      ? (pickerRows(options, "", current).find((row) => row.id === input.selected) ?? null)
      : null;

  const back = phone ? "◂" : `◂ ${t("room.picker.back").toUpperCase()}`;
  const title = input.preset ? t("room.picker.titleFor", { seat: seatName }) : t("room.picker.title");
  const right = input.preset ? t("room.deck.preset") : seatName;
  const backGlyph = phone ? undefined : input.glyphs.glyph("back", ["cancel"], "ink", 44);
  const clearance = barClearanceOf(input.scene, {
    width: input.width,
    phone,
    back,
    title,
    endWidth: right.length * 7.5 + 16 + 12,
    backGlyph: backGlyph !== undefined,
  });
  return {
    open,
    rows,
    model: {
      bar: {
        title,
        backLabel: back,
        backGlyph: hintGlyphOf(backGlyph),
        right,
        titleDrop: clearance.drop,
        titleMaxRight: clearance.maxRight,
      },
      controls: {
        search: input.query,
        searchPlaceholder: t("room.picker.search"),
        clearLabel: t("deckPicker.searchClear"),
        view: input.view,
        gridLabel: t("room.picker.viewGrid"),
        listLabel: t("room.picker.viewList"),
        buildLabel: t("room.picker.build"),
        importLabel: t("room.picker.importToggle"),
        importOpen: input.importOpen,
        importText: input.importText,
        importPlaceholder: t("room.picker.importPlaceholder"),
        importGoLabel: input.importBusy ? t("room.picker.importing") : t("room.picker.importGo"),
        importBusy: input.importBusy,
      },
      note: input.note ?? "",
      decks: deckGridModelOf({
        rows,
        loading: options === null,
        none: options?.length === 0,
        mode: input.view,
        selected: input.selected,
        narrow: phone,
        leases: input.leases,
      }),
      details: open ? deckDetailsModelOf(input.detailsFor(open), input.leases) : null,
      presentation: detailsPresentationOf(input.formFactor),
      compact: phone,
      still: input.reducedMotion,
      busy: input.picking ? t("room.picker.sending") : null,
    },
  };
}
