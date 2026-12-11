/**
 * Host hand-over (#884), as the screens read it: who may be a co-host or be handed the game, what the vacant / handing-over /
 * offer line says and when its buttons show. Pure: it reads `RoomState` (never the network) and returns plain data and
 * translated words, so the lobby, the pause overlay and the table's notice all say the same thing. Only the standard table's
 * slot (`t1`) is read here; Epic's per-table slots and the organizer role come with their own pieces.
 */
import { FIRST_TABLE } from "@mc/sync-worker/room-protocol";
import { t } from "../i18n/translate.js";
import type { MessageKey } from "../i18n/translate.js";
import type { HostSlotView, RoomState } from "../live/room-state.js";

export const HOST_SLOT: string = FIRST_TABLE;
/** The longest co-host order the room accepts (`MAX_SUCCESSORS`). */
export const MAX_CO_HOSTS = 3;
/** How long "[Name] is hosting now" stays up, in ms. */
export const HOST_CHANGED_MS = 8000;

/** What the last `room-host-changed` said, kept by the screen for `HOST_CHANGED_MS`. */
export interface HostChangedNote {
  readonly text: string;
  readonly until: number;
}

export interface HostCandidate {
  readonly seat: string;
  readonly name: string;
}

/** The name a seat goes by: its holder's name, the host's label for it, or its id. */
export function seatName(room: RoomState, seat: string): string {
  const found = room.seats.find((each) => each.id === seat);
  return found?.holderName || found?.label || seat;
}

/**
 * The team a seat is on, in words, for a Competitive room (both teams already see every seat's team in the roster, so this
 * shows nothing new); null in any other room, for a seat on no team or one that is not seated.
 */
export function seatTeamWords(room: RoomState, seat: string | undefined): string | null {
  if (room.mode !== "competitive" || seat === undefined) return null;
  const team = room.seats.find((each) => each.id === seat)?.team;
  return team ? t(team === "registration" ? "comp.side.registration" : "comp.side.resistance") : null;
}

/** The seat a participant holds in a Competitive room (the first one on a team), for naming its team. */
const seatOfHolder = (room: RoomState, holder: string): string | undefined =>
  room.seats.find((each) => each.holder === holder && each.team)?.id;

/**
 * Competitive rooms: "[Team] is taking over..." while that seat's team is being asked (answer 2A), or
 * null when no single seat is next (collect mode, nobody pending, a seat on no team), so the plain "Anyone seated can take over" line stands.
 */
function takingOverTeam(room: RoomState, slot: HostSlotView | undefined): string | null {
  if (!slot || (slot.state === "vacant" && slot.successorsPending !== true)) return null;
  // The team of the seat the slot is offered to (or next to be): an explicit order may point at the other team, and collect
  // mode has no single seat, so with no `nextSeat` the plain line stands.
  const team = seatTeamWords(room, slot.nextSeat);
  return team === null ? null : t("room.host.banner.takingOverTeam", { team });
}

/**
 * The Competitive vacancy line for the Phaser table's header: "The host left. [Team] is taking over...", or null in any
 * other room or when the room is not changing hands. Pure: the table only draws what this returns.
 */
export function competitiveHostNotice(room: RoomState): string | null {
  if (!room.succession || room.mode !== "competitive") return null;
  const slot = room.hostSlots[HOST_SLOT];
  if (slot?.state !== "vacant" && slot?.state !== "offered") return null;
  const taking = takingOverTeam(room, slot);
  return taking === null ? t("room.host.banner.left") : `${t("room.host.banner.left")} ${taking}`;
}

/** Whether the room offers host hand-over and this device is its host: the only case the co-host picker and Hand over show. */
export const canArrangeHosts = (room: RoomState): boolean =>
  room.succession && room.epic === null && room.role === "host" && room.connection === "connected";

/** The other seated players who are here now (a co-host or a hand-over target), in seat order. */
export function hostCandidates(room: RoomState): readonly HostCandidate[] {
  // Epic's per-table hosts and the organizer role come with their own pieces (P13/P14).
  if (room.epic) return [];
  return room.seats
    .filter((seat) => seat.holder !== null && !seat.mine && seat.holderConnected)
    .map((seat) => ({ seat: seat.id, name: seatName(room, seat.id) }));
}

/** The co-host order the room holds for the standard table (seat ids, absent seats included; the room skips them). */
export const roomCoHostOrder = (room: RoomState): readonly string[] => room.hostSlots[HOST_SLOT]?.order ?? [];

/** The seats of `order` that are candidates now, for numbering what the picker shows (the order itself is never pruned). */
export function presentOrder(order: readonly string[], candidates: readonly HostCandidate[]): readonly string[] {
  const here = new Set(candidates.map((each) => each.seat));
  return order.filter((seat) => here.has(seat));
}

/** A seat pressed in the picker: added at the end (up to `MAX_CO_HOSTS`), or taken out when it is already in. */
export function toggleCoHost(order: readonly string[], seat: string): readonly string[] {
  if (order.includes(seat)) return order.filter((each) => each !== seat);
  return order.length >= MAX_CO_HOSTS ? order : [...order, seat];
}

const WHY: Readonly<Record<string, MessageKey>> = {
  timeout: "room.host.why.timeout",
  "no-show": "room.host.why.noShow",
  "no-claim": "room.host.why.noClaim",
  declined: "room.host.why.declined",
  unsupported: "room.host.why.unsupported",
  ended: "room.host.why.ended",
  build: "room.host.why.build",
  "build-mismatch": "room.host.why.build",
  mods: "room.host.why.mods",
  "mods-mismatch": "room.host.why.mods",
  unreadable: "room.host.why.unreadable",
  unverified: "room.host.why.unverified",
  "stale-log": "room.host.why.stale",
};

/** A `tried` reason code in words (an unknown code reads as a plain "could not take over"). */
export const whyWords = (why: string): string => t(WHY[why] ?? "room.host.why.other");

/** One `tried` entry as a line: "Ana: is missing a pack". The departed host's own no-show names no one. */
export function triedLine(room: RoomState, entry: { readonly seat: string; readonly why: string }): string {
  return entry.why === "no-show"
    ? t("room.host.why.noShow")
    : t("room.host.banner.tried", { name: seatName(room, entry.seat), reason: whyWords(entry.why) });
}

/** The slot the lobby reads (`t1`), or null when the room has none or does not offer hand-over. */
export const hostSlotOf = (room: RoomState): HostSlotView | null =>
  room.succession ? (room.hostSlots[HOST_SLOT] ?? null) : null;

/** Whether this device sits at the table: only a seat holder may claim a vacant host slot. */
const seated = (room: RoomState): boolean => room.seats.some((seat) => seat.mine);

/** Claims on a vacant slot may be made by this device: it holds a seat and no earlier successor is still to be offered. */
export function mayClaim(room: RoomState): boolean {
  const slot = hostSlotOf(room);
  if (!slot || slot.state !== "vacant" || room.role === "host" || !seated(room)) return false;
  return slot.successorsPending !== true || room.hostOffer?.slot === HOST_SLOT;
}

export type HostBannerKind = "vacant" | "finding" | "handing-over" | "offer" | "changed";

/** What the hand-over line says now, before it is dressed in buttons; null when the room is not changing hands. */
export interface HostBannerView {
  readonly kind: HostBannerKind;
  readonly heading: string;
  readonly detail: string | null;
  readonly reasons: readonly string[];
  /** Vacant: when claims open on this device's clock. */
  readonly claimsFrom: number | null;
  readonly mayClaim: boolean;
  /** The open offer's slot and generation (Decline names them). */
  readonly offer: { readonly slot: string; readonly gen: number } | null;
}

/**
 * The line for `room` at `now` (the device clock, ms), or null. Priority: an offer aimed at this device, then the slot's own
 * state (handing over, vacant or being offered), then the notice of a change the screen kept (`note`).
 */
export function hostBannerView(room: RoomState, note: HostChangedNote | null, now: number): HostBannerView | null {
  if (!room.succession) return null;
  const slot = room.hostSlots[HOST_SLOT];
  const reasons = (slot?.tried ?? []).map((entry) => triedLine(room, entry));
  const offer = room.hostOffer;
  if (offer && offer.slot === HOST_SLOT && room.role !== "host") {
    return {
      kind: "offer",
      heading: t("room.host.banner.offerTitle"),
      detail: t("room.host.banner.offerBody"),
      reasons: [],
      claimsFrom: null,
      mayClaim: false,
      offer: { slot: offer.slot, gen: offer.gen },
    };
  }
  if (slot?.state === "handing-over") {
    return {
      kind: "handing-over",
      heading: t("room.host.banner.handingOver"),
      detail: null,
      reasons: [],
      claimsFrom: null,
      mayClaim: false,
      offer: null,
    };
  }
  if (slot?.state === "vacant") {
    return {
      kind: "vacant",
      heading: t("room.host.banner.left"),
      detail:
        takingOverTeam(room, slot) ??
        (slot.claimsFrom !== undefined && slot.claimsFrom > now ? null : t("room.host.banner.claimOpen")),
      reasons,
      claimsFrom: slot.claimsFrom ?? null,
      mayClaim: mayClaim(room),
      offer: null,
    };
  }
  if (slot?.state === "offered") {
    return {
      kind: "finding",
      heading: t("room.host.banner.left"),
      detail: takingOverTeam(room, slot) ?? t("room.host.banner.finding"),
      reasons,
      claimsFrom: null,
      mayClaim: false,
      offer: null,
    };
  }
  if (note && note.until > now) {
    return {
      kind: "changed",
      heading: note.text,
      detail: null,
      reasons: [],
      claimsFrom: null,
      mayClaim: false,
      offer: null,
    };
  }
  return null;
}

/** "[Name] is hosting now" or "You're hosting now", for the note kept after `room-host-changed`. */
export function hostChangedText(
  room: RoomState,
  event: { readonly host: string; readonly hostSeat?: string; readonly mine: boolean },
): string {
  if (event.mine) return t("room.host.banner.changedMe");
  const name =
    room.participants.find((each) => each.id === event.host)?.name ??
    (event.hostSeat === undefined ? "" : seatName(room, event.hostSeat));
  // Competitive: both teams see which team the new host plays for.
  const team = seatTeamWords(room, event.hostSeat ?? seatOfHolder(room, event.host));
  return team === null
    ? t("room.host.banner.changedName", { name })
    : t("room.host.banner.changedNameTeam", { name, team });
}

/** The table's own small notice while this device is taking over: set while an offer to it is open, else null. */
export function takingOverNotice(room: RoomState): string | null {
  return room.succession && room.role !== "host" && room.hostOffer ? t("room.host.banner.takingOver") : null;
}

/** Whether two co-host orders list the same seats in the same places. */
export const sameOrder = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((seat, at) => seat === b[at]);

/** How long a sent order is shown before the room has answered. */
export const CO_HOST_PENDING_MS = 4000;

/** A co-host order this device just sent: what the room held then, what was sent, and when to stop showing it (device clock, ms). */
export interface CoHostsSent {
  readonly from: readonly string[];
  readonly order: readonly string[];
  readonly until: number;
}

/** The order the picker shows: the room's, or the one just sent while the room has not answered yet. */
export function shownCoHostOrder(room: RoomState, sent: CoHostsSent | null, now: number): readonly string[] {
  const held = roomCoHostOrder(room);
  return sent && sameOrder(sent.from, held) && sent.until > now ? sent.order : held;
}

/**
 * Pressing `seat` in the picker: the order to send and the pending note to keep, or null when nothing would change. Built
 * from what the room holds (or just got from us), never from a pruned copy, so absent co-hosts keep their place.
 */
export function coHostChange(
  room: RoomState,
  sent: CoHostsSent | null,
  seat: string,
  now: number,
): { readonly order: readonly string[]; readonly sent: CoHostsSent } | null {
  const base = shownCoHostOrder(room, sent, now);
  const order = toggleCoHost(base, seat);
  if (sameOrder(order, base)) return null;
  return { order, sent: { from: roomCoHostOrder(room), order, until: now + CO_HOST_PENDING_MS } };
}
