/**
 * The table's host notice (#884), as the live game reads it: the one compact line drawn over the table while the room is
 * changing hands (vacant with its countdown and "Host this game", finding, handing over, an offer to this device with a
 * Decline, "[Name] is hosting now"). Pure: `RoomState` in, plain data and translated words out; the words and rules are
 * `view/host-handover-model.ts`, shared with the lobby's banner, so both say the same thing.
 */
import { t } from "../i18n/translate.js";
import type { RoomState } from "../live/room-state.js";
import {
  competitiveHostNotice,
  HOST_SLOT,
  hostBannerView,
  hostSlotOf,
  takingOverNotice,
  type HostBannerKind,
  type HostChangedNote,
} from "./host-handover-model.js";

/** What the element draws: every word translated, `claimsFrom` on this device's clock. */
export interface RoomHostNoticeModel {
  readonly kind: HostBannerKind;
  readonly heading: string;
  readonly detail: string | null;
  readonly claimsFrom: number | null;
  /** "Anyone seated can take over in {seconds} s." */
  readonly countdown: string;
  /** The "Host this game" button's label, when this device may claim; null otherwise. */
  readonly claim: string | null;
  /** The "Decline" button's label while an offer to this device is open; null otherwise. */
  readonly decline: string | null;
}

/** The notice and what its buttons send (the slot and generation they name). */
export interface RoomHostNotice {
  readonly model: RoomHostNoticeModel;
  readonly claim: { readonly slot: string; readonly gen: number } | null;
  readonly decline: { readonly slot: string; readonly gen: number } | null;
}

/** The notice for `room` at `now` (device clock, ms), or null while the room is not changing hands. */
export function hostNoticeOf(room: RoomState, note: HostChangedNote | null, now: number): RoomHostNotice | null {
  const view = hostBannerView(room, note, now);
  if (!view) return null;
  const slot = hostSlotOf(room);
  // Competitive rooms say which team is next in the one line ("The host left. [Team] is taking over..."); the detail then is that same phrase.
  const competitive = view.kind === "vacant" || view.kind === "finding" ? competitiveHostNotice(room) : null;
  const left = t("room.host.banner.left");
  const teamLine = competitive !== null && competitive !== left;
  const heading = competitive !== null ? competitive : view.heading;
  const detail = view.kind === "offer" ? (takingOverNotice(room) ?? view.detail) : teamLine ? null : view.detail;
  const claim = view.kind === "vacant" && view.mayClaim && slot ? { slot: HOST_SLOT, gen: slot.gen } : null;
  return {
    model: {
      kind: view.kind,
      heading,
      detail,
      claimsFrom: view.claimsFrom,
      countdown: t("room.host.banner.countdown"),
      claim: claim ? t("room.host.banner.claim") : null,
      decline: view.offer ? t("room.host.banner.decline") : null,
    },
    claim,
    decline: view.offer,
  };
}
