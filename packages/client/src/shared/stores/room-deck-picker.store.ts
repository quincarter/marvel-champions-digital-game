/**
 * The room deck picker's screen state as a store: the choices the player has made (the search, the view, the open deck, the
 * import row, a deck on its way) with one revision signal, so the routed page draws again when any of it changed. The decks
 * themselves live in `PickerDecks` (the device's storage and the pool worker's verdicts, untouched) and the room's state
 * comes from `platform/room.ts`; the store only says "something changed".
 */
import type { PickerViewMode } from "../../components/room-deck-picker/room-deck-picker.types.js";
import { roomState, type RoomState } from "../../platform/room.js";
import type { PickerDecks } from "../../scenes/room-deck-picker/picker-decks.js";
import type { RoomDeckPickerData } from "../../scenes/room-deck-picker/picker-data.js";
import { PickerImport } from "../../scenes/room-deck-picker/picker-import.js";
import type { DeckDetails } from "../../view/room-deck-details-model.js";
import { readPickerView } from "../../view/room-deck-picker-layout.js";
import type { PickerRow } from "../../view/room-deck-picker-model.js";
import { state } from "./signals.js";

export class RoomDeckPickerStore {
  /** The seat the deck goes to. */
  readonly seat: string;
  /** The host presetting a deck for the seat (it may hold another's); false: my own seat. */
  readonly preset: boolean;
  /** An online campaign's deck edit or hero switch: the deck goes to the host as that request (`RoomDeckPickerData.campaignEdit`). */
  readonly campaignEdit: RoomDeckPickerData["campaignEdit"];
  /** Dev only: a made-up room is drawn and nothing is sent. */
  readonly preview: boolean;
  /** The room's state, kept current from `onRoomState` (the dev preview's stays as made up). */
  room: RoomState;
  query = "";
  readonly imp = new PickerImport();
  decks: PickerDecks | null = null;
  /** The rows the page drew last: an event names a row by id. */
  rows: readonly PickerRow[] = [];
  /** A deck is on its way to the room: every control is inert until the answer. */
  picking = false;
  /** Bumped on every visit and every pick: an answer that arrives for an older one is ignored. */
  pickGen = 0;
  leaving = false;
  note: { readonly text: string; readonly until: number } | null = null;
  /** Grid (the default) or list, remembered between visits. */
  view: PickerViewMode;
  /** The deck whose details are open, by deck id. */
  selected: string | null = null;
  focusDeckId: string | null;
  details: { readonly id: string; readonly details: DeckDetails } | null = null;
  /** Which deck the details last showed, so a new one reads from its top. */
  shown: string | null = null;
  listFromTop = false;
  readonly #revision = state(0);

  constructor(data: RoomDeckPickerData) {
    this.seat = data.seat;
    this.preset = data.preset;
    this.campaignEdit = data.campaignEdit;
    this.preview = __MC_TEST_HOOKS__ && data.preview !== undefined;
    this.room = this.preview ? data.preview! : roomState();
    this.view = readPickerView();
    this.focusDeckId = data.focusDeckId ?? null;
  }

  /** Read inside a page's render: tracked, so the page draws again after `changed()`. */
  get revision(): number {
    return this.#revision.get();
  }

  changed(): void {
    this.#revision.set(this.#revision.get() + 1);
  }
}
