/**
 * Sends the deck the player picked to the room, and says in words what the room refused. In a dev preview nothing is sent:
 * the call is recorded (`__mcRoomCalls`, which the e2e specs read), after an optional held answer (`__mcPickHold`) that
 * stands in for a slow send so the veil's input gate can be checked.
 */
import type { DeckOption } from "../../view/deck-list-model.js";
import { t } from "../../i18n/translate.js";
import { chooseDeck, presetDeck, sendCampaignDeck, type RoomState } from "../../platform/room.js";
import { outcomeWords } from "../campaign-between/outcome-words.js";
import type { RoomDeckPickerData } from "./picker-data.js";

export interface SendArgs {
  readonly seat: string;
  readonly preset: boolean;
  /** A campaign deck edit or switch: the deck is sent to the host as that request, not as the table deck. */
  readonly campaignEdit?: RoomDeckPickerData["campaignEdit"];
  readonly preview: boolean;
  readonly deckId: string;
  readonly option: DeckOption;
  readonly state: RoomState;
  /** The veil goes up (true) or comes down (false). */
  readonly busy: (on: boolean) => void;
  /** False once the scene left or another pick began: an answer for an older one is dropped. */
  readonly current: () => boolean;
}

/** `ok` once the deck is sent (or recorded), `note` with the room's refusal in words, `stale` when the answer is for an older pick. */
export type SendResult =
  | { readonly kind: "ok" }
  | { readonly kind: "refused"; readonly note: string }
  | { readonly kind: "stale" };

export async function sendDeck(args: SendArgs): Promise<SendResult> {
  const { seat, preset, option, state } = args;
  // The dev preview (a `?screen=` jump, `__MC_TEST_HOOKS__` only) records the call instead; a shipped build has none.
  if (__MC_TEST_HOOKS__ && args.preview) {
    const hold = (globalThis as { __mcPickHold?: Promise<void> }).__mcPickHold;
    if (hold) {
      args.busy(true);
      await hold;
      if (!args.current()) return { kind: "stale" };
      args.busy(false);
    }
    const calls = ((globalThis as { __mcRoomCalls?: string[] }).__mcRoomCalls ??= []);
    calls.push(
      args.campaignEdit
        ? `campaign-${args.campaignEdit.edit}(${seat},${args.deckId})`
        : `${preset ? "presetDeck" : "chooseDeck"}(${seat},${args.deckId})`,
    );
    return { kind: "ok" };
  }
  // At once, before anything is built: the press is seen even where the deck takes a while to send.
  args.busy(true);
  const result = args.campaignEdit
    ? await sendCampaignDeck(seat, option, args.campaignEdit.edit)
    : await (preset ? presetDeck : chooseDeck)(seat, option);
  if (!args.current()) return { kind: "stale" };
  args.busy(false);
  // The host's own words for what it refused (a campaign hero cannot change, a deck over the limit).
  if (!result.ok && result.reason === "campaign")
    return { kind: "refused", note: outcomeWords(result.outcome) ?? t("room.picker.gone") };
  if (result.ok) return { kind: "ok" };
  const held = state.seats.find((s) => s.id === seat);
  const heldDeck = preset && held?.holder != null && held.deck != null && held.deck.preset !== true;
  return {
    kind: "refused",
    note: t(
      result.reason === "too-large"
        ? "room.picker.tooLarge"
        : result.reason === "not-seatable"
          ? "room.picker.refused"
          : result.reason === "no-worker"
            ? "room.picker.noWorker"
            : result.reason === "not-allowed" && heldDeck
              ? "room.deck.takeBackFirst"
              : "room.picker.gone",
    ),
  };
}
