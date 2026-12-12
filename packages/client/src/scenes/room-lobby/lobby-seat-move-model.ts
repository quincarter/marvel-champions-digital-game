/**
 * The lobby's seat move (#886, docs/seat-moves.md): the banner every device reads about the player's own seat on another
 * device, and the settings group that opens the claim code sheet. Words and rules are `view/seat-move-model.ts`.
 */
import type { LobbySeatBannerModel, LobbySettingsGroup } from "../../components/room-lobby/room-lobby.types.js";
import { t } from "../../i18n/translate.js";
import { canMoveSeat, seatMoveNotice } from "../../view/seat-move-model.js";
import { keyed, type ModelCtx } from "./lobby-buttons.js";

export const SEAT_CLAIM_KEY = "seatmove:claim";
export const SEAT_CLOSE_KEY = "seatmove:close";
export const SEAT_OPEN_KEY = "seatmove:open";

/** The seat line under the header, or null when there is nothing to say about the player's seat. */
export function seatBannerModel(ctx: ModelCtx): LobbySeatBannerModel | null {
  const { st, api } = ctx;
  const notice = seatMoveNotice(st.room);
  if (!notice) return null;
  const claim = notice.claim
    ? keyed(ctx, "setting", SEAT_CLAIM_KEY, notice.claim, "primary", () => {
        void api.claimSeats();
      })
    : null;
  const close =
    notice.kind === "problem"
      ? keyed(ctx, "setting", SEAT_CLOSE_KEY, t("seatMove.close"), "secondary", () => api.dismissSeatMove())
      : null;
  return { kind: notice.kind, heading: notice.heading, detail: notice.detail, claim, close };
}

/** "Your seat": the note and Move to another device, for a host or guest holding a seat in a room that can move it. */
export function seatMoveGroups(ctx: ModelCtx): LobbySettingsGroup[] {
  const { st, ops } = ctx;
  if (!canMoveSeat(st.room)) return [];
  return [
    {
      id: "seat-move",
      heading: t("seatMove.heading"),
      items: [
        { kind: "text", text: t("seatMove.openNote") },
        {
          kind: "action",
          button: keyed(ctx, "setting", SEAT_OPEN_KEY, t("seatMove.open"), "secondary", () => ops.openSeatMove()),
        },
      ],
    },
  ];
}
