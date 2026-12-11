/**
 * Pause's Room section for the host (#884): the co-host picker and Hand over hosting, built from the room's state with the
 * rules and words of `view/host-handover-model.ts` (the same ones the lobby's settings use, so the two cannot disagree).
 * Pure: `RoomState` and what Pause remembers in, a `PauseRoomInput` out (null unless this device is the host of a room that
 * offers hand-over). Pause itself is a lazily loaded scene, so nothing offline reaches this file.
 */
import type { PauseRoomInput, PauseRoomRowInput } from "../../components/pause/pause.types.js";
import { t } from "../../i18n/translate.js";
import type { RoomState } from "../../live/room-state.js";
import {
  canArrangeHosts,
  type CoHostsSent,
  hostCandidates,
  hostSlotOf,
  presentOrder,
  shownCoHostOrder,
} from "../../view/host-handover-model.js";

/** What Pause remembers between draws: the order just sent, and the player a hand-over is being confirmed for. */
export interface PauseRoomHostState {
  readonly coHostsSent: CoHostsSent | null;
  readonly handOverTo: string | null;
}

/** The Room button and section exist only for the host of a room that offers hand-over. */
export const pauseRoomAvailable = (room: RoomState): boolean => canArrangeHosts(room);

export function pauseRoomHostOf(room: RoomState, st: PauseRoomHostState, now: number): PauseRoomInput | null {
  if (!canArrangeHosts(room)) return null;
  const candidates = hostCandidates(room);
  const present = presentOrder(shownCoHostOrder(room, st.coHostsSent, now), candidates);
  const handing = hostSlotOf(room)?.state === "handing-over";
  const picked = candidates.find((who) => who.seat === st.handOverTo) ?? null;

  const coHostRows = candidates.map((who): PauseRoomRowInput => {
    const at = present.indexOf(who.seat);
    return {
      stop: `room:cohost:${who.seat}`,
      title: who.name,
      detail: at >= 0 ? t("room.host.coHosts.slot", { n: at + 1 }) : t("room.host.coHosts.not"),
      selected: at >= 0,
      disabled: false,
      action: { type: "room-host", id: `cohost:${who.seat}` },
    };
  });
  const handOverRows = candidates.map((who): PauseRoomRowInput => ({
    stop: `room:handover:${who.seat}`,
    title: who.name,
    detail: t("room.host.handOver.detail"),
    selected: who.seat === picked?.seat,
    disabled: handing,
    action: { type: "room-host", id: `handover:${who.seat}` },
  }));
  return {
    heading: t("pause.room"),
    coHosts: {
      heading: t("room.host.coHosts.heading"),
      note: candidates.length === 0 ? t("room.host.coHosts.none") : t("room.host.coHosts.note"),
      rows: coHostRows,
    },
    handOver: {
      heading: t("room.host.handOver.heading"),
      note:
        candidates.length === 0
          ? t("room.host.handOver.none")
          : handing
            ? t("room.host.handingOver")
            : t("room.host.handOver.note"),
      busy: handing && candidates.length > 0,
      rows: handOverRows,
      confirm:
        picked && !handing
          ? {
              title: t("room.host.handOver.confirmTitle"),
              body: t("room.host.handOver.confirmBody", { name: picked.name }),
              yes: {
                stop: "room:handover-yes",
                label: t("room.host.handOver.confirm"),
                action: { type: "room-host", id: "handover-yes" },
              },
              cancel: {
                stop: "room:handover-cancel",
                label: t("pause.cancel"),
                action: { type: "room-host", id: "handover-cancel" },
              },
            }
          : null,
    },
  };
}

/** The stops the section draws, in order (the focus route's). */
export function pauseRoomStops(input: PauseRoomInput): readonly string[] {
  return [
    ...input.coHosts.rows.map((row) => row.stop),
    ...input.handOver.rows.map((row) => row.stop),
    ...(input.handOver.confirm ? [input.handOver.confirm.yes.stop, input.handOver.confirm.cancel.stop] : []),
  ];
}

/** The pieces of what the section shows that make Pause redraw when the room changes them (a string, for a cheap compare). */
export const pauseRoomKey = (room: RoomState, st: PauseRoomHostState, now: number): string =>
  JSON.stringify(pauseRoomHostOf(room, st, now));
