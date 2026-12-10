import { t } from "../../i18n/translate.js";
import type { RoomState } from "../../platform/room.js";
import type { PickerRow } from "../../view/room-deck-picker-model.js";

/** What opens the room deck picker. */
export interface RoomDeckPickerData {
  /** The seat the deck goes to. */
  readonly seat: string;
  /** The host presetting a deck for the seat (it may hold another's); false: my own seat. */
  readonly preset: boolean;
  /** Dev only: a made-up room (`view/room-lobby-fixture.ts`) instead of the live one; nothing is sent. */
  readonly preview?: RoomState;
  /**
   * An online campaign's deck edit (`scenes/campaign-between/`): the deck chosen here is sent to the host as the seat's deck edit
   * (`deck`) or hero switch (`switch`, to the identity `hero`), not as the table deck, and Back returns to that page.
   */
  readonly campaignEdit?: { readonly edit: "deck" | "switch"; readonly hero?: string };
  /** Open on this deck's details: back from the deck builder, on the deck just edited. */
  readonly focusDeckId?: string;
}

/** `data` for the scene as the deck builder hands back to it (the seat, and in a dev preview the made-up room). */
export type RoomDeckPickerReturn = Pick<
  RoomDeckPickerData,
  "seat" | "preset" | "preview" | "focusDeckId" | "campaignEdit"
>;

/** Dev e2e hook: the card the hover popover shows, how many cards it could show right now, and the focus stops. */
export function installPickerDebug(hook: {
  readonly hoverKey: () => string | null;
  readonly hoverCards: () => number;
  readonly actions: () => string[];
}): void {
  if (__MC_TEST_HOOKS__) (window as unknown as { __mcDeckPickerDebug?: unknown }).__mcDeckPickerDebug = hook;
}

/**
 * The one hero the picker lists decks for in an online campaign edit: the offered identity for a switch, the seat's own current
 * hero for a plain deck edit (a campaign hero cannot change, MC10 p. 3). null for the table deck, which lists everything.
 */
export function campaignHeroFilter(
  campaignEdit: RoomDeckPickerData["campaignEdit"],
  state: RoomState,
  seatId: string,
): string | null {
  if (!campaignEdit) return null;
  if (campaignEdit.edit === "switch") return campaignEdit.hero ?? null;
  return state.campaignBetween?.seats.find((seat) => seat.seat === seatId)?.hero ?? null;
}

/** The seat cannot take a deck from this device now (taken back, released, or the room ended). */
export function seatGone(state: RoomState, seatId: string, preset: boolean): boolean {
  if (state.role === "none" || state.connection === "ended") return true;
  const seat = state.seats.find((s) => s.id === seatId);
  if (!seat) return true;
  return preset ? state.role !== "host" : !seat.mine;
}

/** Why Pick does nothing for a deck: still being checked (try again), or the deck's own reason. */
export const notUsableNote = (row: PickerRow): string =>
  row.checking ? t("room.picker.stillChecking") : t("room.picker.notReady", { reason: row.blockedReason ?? "" });
