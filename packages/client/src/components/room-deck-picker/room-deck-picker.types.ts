/**
 * The room deck picker's contract: the one `mc-room-picker` event its elements raise and the models the scene hands the
 * page. Words arrive translated. Focus stops keep the names the specs and the pad route use: `back`, `search`,
 * `view:grid`, `view:list`, `build`, `import`, `import-field`, `import-go`, `deck:<id>` (a tile or a row), `pick:<id>`
 * (a row's Pick), `panel:use`, `panel:edit`, `panel:close`.
 */
import type { DeckDetailsModel, DeckGridModel, HintGlyph } from "@mc/ui";

/** The event the picker's elements raise (composed, bubbling); it is in `GUARDED_EVENTS`. */
export const ROOM_PICKER_EVENT = "mc-room-picker";

export type PickerViewMode = "grid" | "list";

export type RoomPickerEvent =
  /** The top bar's Back. */
  | { readonly type: "back" }
  /** The Grid / List toggle. */
  | { readonly type: "view"; readonly mode: PickerViewMode }
  | { readonly type: "build" }
  /** Opens or shuts the MarvelCDB link row. */
  | { readonly type: "import-toggle" }
  | { readonly type: "import-go" }
  /** A deck's tile or row: open its details. */
  | { readonly type: "open"; readonly id: string }
  /** A row's Pick; `disabled` when the deck cannot be seated (the scene says why). */
  | { readonly type: "pick"; readonly id: string; readonly disabled: boolean }
  /** The details panel's footer. */
  | { readonly type: "panel"; readonly action: "use" | "edit" | "close" };

export interface PickerControlsModel {
  /** The search text the picker has taken (never the field's live draft). */
  readonly search: string;
  readonly searchPlaceholder: string;
  readonly clearLabel: string;
  readonly view: PickerViewMode;
  readonly gridLabel: string;
  readonly listLabel: string;
  readonly buildLabel: string;
  readonly importLabel: string;
  readonly importOpen: boolean;
  readonly importText: string;
  readonly importPlaceholder: string;
  /** "Import", or "Importing..." while a fetch is under way (then it is dimmed and does nothing). */
  readonly importGoLabel: string;
  readonly importBusy: boolean;
}

export interface PickerBarModel {
  readonly title: string;
  readonly backLabel: string;
  readonly backGlyph: HintGlyph | null;
  /** The small label at the bar's right edge (the seat's name, or "Preset"). */
  readonly right: string;
}

export interface RoomDeckPickerPageModel {
  readonly bar: PickerBarModel;
  readonly controls: PickerControlsModel;
  /** Why the last press did nothing, or what the room refused; "" for none. */
  readonly note: string;
  readonly decks: DeckGridModel;
  /** The open deck's details, or null. */
  readonly details: DeckDetailsModel | null;
  /** The details panel's arrangement: beside the decks (`slide`), or a sheet over the whole screen. */
  readonly presentation: "slide" | "sheet";
  /** A phone's smaller bar and gutters. */
  readonly compact: boolean;
  /** Reduced motion: the panel does not slide in. */
  readonly still: boolean;
  /** "Sending your deck", while a deck is on its way; null otherwise. */
  readonly busy: string | null;
}

declare global {
  interface FeatureEvents {
    [ROOM_PICKER_EVENT]: RoomPickerEvent;
  }
}
