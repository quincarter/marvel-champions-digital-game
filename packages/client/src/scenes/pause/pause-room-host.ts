/**
 * Pause's Room section for the host (#884): the co-host picker and Hand over hosting, built from the room's state with the
 * rules and words of `view/host-handover-model.ts` (the same ones the lobby's settings use, so the two cannot disagree).
 * Pure: `RoomState` and what Pause remembers in, a `PauseRoomInput` out (null unless this device is the host of a room that
 * offers hand-over). Single player and offline never load this file: Pause `import()`s it only once the room advertises `succession`
 * (docs/host-migration.md section 0).
 */
import type { PauseRoomInput, PauseRoomReadyInput, PauseRoomRowInput } from "../../components/pause/pause.types.js";
import { t } from "../../i18n/translate.js";
import type { RoomState } from "../../live/room-state.js";
import { handOffHost, orderHosts, removeParticipant, startReadyCheck } from "../../platform/room.js";
import { removablePeople, removeConfirmOf, type RemoveConfirm } from "../../view/room-remove-model.js";
import { mayAskReadyCheck } from "../../view/ready-check-model.js";
import { isReadyAsker, readyCountWords, readyViewOf } from "../room-lobby/lobby-ready.js";
import {
  canArrangeHosts,
  coHostChange,
  type CoHostsSent,
  HOST_SLOT,
  hostCandidates,
  hostSlotOf,
  presentOrder,
  shownCoHostOrder,
} from "../../view/host-handover-model.js";

export { pauseRoomStops } from "./pause-room.js";

/** What Pause remembers between draws: the order just sent, and the player a hand-over is being confirmed for. */
export interface PauseRoomHostState {
  readonly coHostsSent: CoHostsSent | null;
  readonly handOverTo: string | null;
}

/** The Room button and section exist for the host of a room that offers hand-over, a Ready check or Remove. */
export const pauseRoomAvailable = (room: RoomState): boolean =>
  canArrangeHosts(room) || isReadyAsker(room) || removablePeople(room).length > 0;

/** The host's Remove rows (#1598): each person they may remove, a stop `remove-person:<id>` that asks to confirm. */
function peopleOf(room: RoomState): NonNullable<PauseRoomInput["people"]> | null {
  const rows = removablePeople(room).map((person): PauseRoomRowInput => ({
    stop: `remove-person:${person.id}`,
    title: t("room.remove.aria", { name: person.name }),
    detail: t(person.roleKey),
    selected: false,
    disabled: false,
    action: { type: "room-host", id: `remove:${person.id}` },
  }));
  return rows.length > 0 ? { heading: t("room.people"), rows } : null;
}

/** What a press on a Remove row asks (the words of the lobby's confirm), or null when that person can no longer be removed. */
export function pauseRemoveAskOf(
  room: RoomState,
  person: string,
): (RemoveConfirm & { readonly remove: () => void; readonly removeAndBlock: () => void }) | null {
  const who = removablePeople(room).find((candidate) => candidate.id === person);
  if (!who) return null;
  return {
    ...removeConfirmOf(who.name),
    remove: () => removeParticipant(person, false),
    removeAndBlock: () => removeParticipant(person, true),
  };
}

/** The Ready check row (#1490): asks the table, or asks again while a check runs; off, with why, when nobody else is seated. */
function readyOf(room: RoomState, now: number): PauseRoomReadyInput | null {
  if (!isReadyAsker(room)) return null;
  const running = readyViewOf(room, now)?.running === true;
  const may = mayAskReadyCheck(room);
  return {
    heading: t("room.ready.heading"),
    note: t("room.ready.noteGame"),
    row: {
      stop: "room:ready",
      title: t(running ? "room.ready.askAgain" : "room.ready.button"),
      detail: may ? (readyCountWords(room, now) ?? "") : t("room.ready.nobody"),
      selected: running,
      disabled: !may,
      action: { type: "room-host", id: "ready-check" },
    },
  };
}

export function pauseRoomHostOf(room: RoomState, st: PauseRoomHostState, now: number): PauseRoomInput | null {
  const hosting = canArrangeHosts(room);
  const ready = readyOf(room, now);
  const people = peopleOf(room);
  if (!hosting && !ready && !people) return null;
  const candidates = hosting ? hostCandidates(room) : [];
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
    hosting,
    ready,
    people,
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

/** The pieces of what the section shows that make Pause redraw when the room changes them (a string, for a cheap compare). */
export const pauseRoomKey = (room: RoomState, st: PauseRoomHostState, now: number): string =>
  JSON.stringify(pauseRoomHostOf(room, st, now));

/** A press in the Room section: a co-host toggled, a player picked for hand-over, or its confirm answered. Returns what Pause remembers next. */
export function pauseRoomHostPress(
  room: RoomState,
  st: PauseRoomHostState,
  id: string,
  now: number,
): PauseRoomHostState {
  if (id === "ready-check") {
    startReadyCheck();
    return { coHostsSent: st.coHostsSent, handOverTo: st.handOverTo };
  }
  const [kind, seat] = id.split(/:(.*)/s);
  if (kind === "cohost" && seat) {
    const change = coHostChange(room, st.coHostsSent, seat, now);
    if (!change) return { coHostsSent: st.coHostsSent, handOverTo: st.handOverTo };
    orderHosts(HOST_SLOT, change.order);
    return { coHostsSent: change.sent, handOverTo: st.handOverTo };
  }
  if (kind === "handover" && seat)
    return {
      coHostsSent: st.coHostsSent,
      handOverTo: hostCandidates(room).some((who) => who.seat === seat) ? seat : null,
    };
  if (id === "handover-yes" && st.handOverTo !== null) {
    handOffHost(HOST_SLOT, st.handOverTo);
    return { coHostsSent: st.coHostsSent, handOverTo: null };
  }
  if (id === "handover-cancel") return { coHostsSent: st.coHostsSent, handOverTo: null };
  return { coHostsSent: st.coHostsSent, handOverTo: st.handOverTo };
}
