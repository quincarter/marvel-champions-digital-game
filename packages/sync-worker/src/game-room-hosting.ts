/**
 * Host succession, the pure part (#884, docs/host-migration.md sections 2.3, 2.5 and 2.6). The slot reducer, eligibility
 * and ranking live here so `game-room.ts` only wires them to storage and sockets. Nothing in this file reads a clock,
 * storage or a socket: every function takes plain data and returns plain data.
 */

import { FIRST_TABLE, HOST_GRACE_MS, ORGANIZER_SLOT, type HostSlotState, type LobbyMod } from "./room-protocol.js";

/** One hosted slot's row in the lobby (`LobbyRow.hosting[slot]`). */
export interface HostSlot {
  /** Bumped by every committed host change. */
  gen: number;
  /** The current host token's hash; absent means the original (meta or table) hash applies. */
  tokenHash?: string;
  /** The seat the current host holds (display and the co-host default). */
  hostSeat?: string;
  /** Successors, seat ids. */
  order?: string[];
  /** Ms; set when the host socket dropped on a live game, cleared when a host connects. */
  vacantAt?: number;
  /**
   * The one open offer, if any. `planned` marks the host's own `host-handoff` (the host is still connected and the log is
   * frozen until the offer ends); a vacancy's offer (P7) has none.
   */
  offer?: { seat: string; until: number; collect?: true; planned?: true };
  /**
   * Ms; set by a committed hand-over: until then the new host has to say `hello { token }`, and nobody else may claim the
   * slot (a claim is refused `claimed`). P7 clears it when the host connects and, when it runs out, makes the slot vacant.
   */
  reattachUntil?: number;
  /**
   * `@organizer` only, set with `reattachUntil` by a planned hand-off: who gave the role up and what it held, so a
   * successor that never arrives can be undone (the old organizer, still connected, gets the role back). `id` is its
   * participant id, `table` the table it kept as the organizer's own, `brought` the table the successor brought along.
   */
  prior?: { id: string; seat?: string; table?: string; brought?: string };
  /** Seats that refused or declined this vacancy. */
  tried?: { seat: string; why: string }[];
}

export type Hosting = Record<string, HostSlot>;

/** The slot the room's own host token opens: the organizer of an Epic room, otherwise the one table. */
export const rootSlotOf = (epic: boolean): string => (epic ? ORGANIZER_SLOT : FIRST_TABLE);

/**
 * Whether a presented token hash opens a slot. Once a slot has a token of its own only that one opens it: the original
 * is revoked by the hash change (section 2.4 point 6).
 */
export function tokenOpensSlot(
  row: HostSlot | undefined,
  originalHash: string | undefined,
  presented: string,
): boolean {
  if (row?.tokenHash !== undefined) return presented === row.tokenHash;
  return originalHash !== undefined && presented === originalHash;
}

/** A copy of the hosting map, for the lobby snapshot a failed save restores. */
export const cloneHosting = (hosting: Hosting | undefined): Hosting | undefined =>
  hosting === undefined ? undefined : structuredClone(hosting);

/**
 * The slot's row after the host sets its successor order. An empty order clears it. The row keeps everything else
 * (gen, token, vacancy). `hostSeat` is the seat the host holds now: `undefined` clears a stale one (a host with no seat
 * lists none). Returns the same map when nothing changes, so the caller can skip the save. The order's length and
 * distinctness are checked at the protocol edge (`isSuccessorOrder`).
 */
export function withOrder(
  hosting: Hosting | undefined,
  slot: string,
  order: readonly string[],
  hostSeat: string | undefined,
): Hosting | undefined {
  const row = hosting?.[slot];
  const same = (row?.order ?? []).join("\n") === order.join("\n");
  if (same && row?.hostSeat === hostSeat) return hosting;
  if (order.length === 0 && hostSeat === undefined && row === undefined) return hosting;
  const next: HostSlot = { gen: row?.gen ?? 0, ...row };
  if (order.length > 0) next.order = [...order];
  else delete next.order;
  if (hostSeat !== undefined) next.hostSeat = hostSeat;
  else delete next.hostSeat;
  return { ...hosting, [slot]: next };
}

/**
 * The map after the host's own seat moved to another of the player's devices (#886): the host holds none now, so the seat
 * is an ordinary one its new device may host from. In a Competitive room `hostSeat` also says whose teammates are asked
 * first, so the order takes that over: the host's explicit order, the moved seat, then its team. `fromHost`: the device it
 * moved from runs the slot, which the row says itself only once the host set an order or left.
 */
export function withHostSeatMoved(
  hosting: Hosting | undefined,
  slot: string,
  seat: string,
  seats: readonly SeatFacts[],
  fromHost = false,
): Hosting | undefined {
  const row = hosting?.[slot];
  if (row?.hostSeat !== seat && !fromHost) return hosting;
  const team = seats.find((s) => s.id === seat)?.team;
  if (!row && team === undefined) return hosting;
  const { hostSeat: kept, ...rest } = row ?? { gen: 0 };
  if (team === undefined) return kept === seat ? { ...hosting, [slot]: rest } : hosting;
  const mates = seats.filter((s) => s.team === team && s.id !== seat).map((s) => s.id);
  const order = [...new Set([...(row?.order ?? []), seat, ...mates])];
  return { ...hosting, [slot]: { ...rest, order } };
}

/** The map after a seat moved to the slot's own host: its own seat is never one of its successors. */
export function withSeatAtHost(hosting: Hosting | undefined, slot: string, seat: string): Hosting | undefined {
  const row = hosting?.[slot];
  if (!row?.order?.includes(seat)) return hosting;
  const { order, ...rest } = row;
  const left = order.filter((id) => id !== seat);
  return { ...hosting, [slot]: left.length > 0 ? { ...rest, order: left } : rest };
}

/** What `host-state` says about a slot, derived from its row. No row: the host is present at generation 0. */
export function hostStateView(
  slot: string,
  row: HostSlot | undefined,
  /**
   * What only the room knows: its clock, whether a host socket is connected (a stale `vacantAt` is not written away when
   * the host returns, so a connected host overrides it) and whether an eligible successor in the order is still to be
   * offered the slot.
   */
  live?: { now: number; hostConnected: boolean; successorsPending: boolean; nextSeat?: string },
): {
  slot: string;
  gen: number;
  state: HostSlotState;
  hostSeat?: string;
  tried?: { seat: string; why: string }[];
  offerUntil?: number;
  claimsIn?: number;
  successorsPending?: boolean;
  nextSeat?: string;
  order?: string[];
} {
  const vacant = row?.vacantAt !== undefined && live?.hostConnected !== true;
  const state: HostSlotState = row?.offer
    ? row.offer.planned
      ? "handing-over"
      : "offered"
    : vacant
      ? "vacant"
      : "present";
  return {
    slot,
    gen: row?.gen ?? 0,
    state,
    ...(row?.hostSeat !== undefined ? { hostSeat: row.hostSeat } : {}),
    ...(row?.tried && row.tried.length > 0 ? { tried: row.tried.map((t) => ({ ...t })) } : {}),
    ...(row?.offer ? { offerUntil: row.offer.until } : {}),
    // The seat the slot is offered to now, or the next one to be offered (public in the roster); never the collect marker.
    ...(live?.nextSeat !== undefined ? { nextSeat: live.nextSeat } : {}),
    // The order as stored, absent co-hosts included: `successorsOf` skips them only when offering.
    ...(row?.order && row.order.length > 0 ? { order: [...row.order] } : {}),
    // When claims open, as ms from now (a duration, so a device's clock skew does not matter), for a vacancy.
    ...(live && vacant && row?.vacantAt !== undefined
      ? { claimsIn: Math.max(0, row.vacantAt + HOST_GRACE_MS - live.now), successorsPending: live.successorsPending }
      : {}),
  };
}

/** What eligibility needs to know about a seat; the room fills it from the lobby and the roster. */
export interface SeatFacts {
  id: string;
  /** The table the seat plays at. */
  table: string;
  /** Its holder has a live socket. */
  connected: boolean;
  /** Its holder is an anonymous watcher, or the seat is left. */
  watchOnly?: boolean;
  left?: boolean;
  /** Its holder already hosts a slot (an Epic table, or the organizer): one device hosts one slot (`bad-table-host`). */
  hosts?: boolean;
  /**
   * Competitive rooms: the seat's team (`LobbySeat.team`, already public in the lobby). Absent in any other room, and for a
   * seat not on a team yet.
   */
  team?: string;
}

/**
 * Whether a seat could host a slot now: held and connected, not a watcher, not left, its holder not already hosting a
 * slot, at that table (any, for the organizer).
 */
export function isEligible(seat: SeatFacts, slot: string): boolean {
  return (
    seat.connected &&
    seat.watchOnly !== true &&
    seat.left !== true &&
    seat.hosts !== true &&
    (slot === ORGANIZER_SLOT || seat.table === slot)
  );
}

/**
 * Competitive rooms (docs/host-migration.md 2.12, owner answer 2A): the seats on the departing host's team, other than the
 * host's own seat, eligible and in seat order. Empty in any other room, and when the host held no seat (a referee) or its
 * seat is on no team: then any seated player is the next choice. Reads only the seat ids and teams the lobby already shows.
 */
export function teammatesOf(row: HostSlot | undefined, slot: string, seats: readonly SeatFacts[]): string[] {
  const team = seats.find((s) => s.id === row?.hostSeat)?.team;
  if (team === undefined) return [];
  return seats.filter((s) => s.id !== row?.hostSeat && s.team === team && isEligible(s, slot)).map((s) => s.id);
}

/**
 * The seats to offer, in order (section 2.6 point 1): the slot's `order`, skipping seats not eligible (an absent co-host
 * is not waited for), seats already in `tried` and the departing host's own seat. In a Competitive room the departing
 * host's teammates follow the explicit order (the default order when the host named none), so the offer reaches a teammate
 * before the take-over opens to the other team; any seated player comes only when these are used up (`claimableSeats`).
 */
export function successorsOf(row: HostSlot | undefined, slot: string, seats: readonly SeatFacts[]): string[] {
  const tried = new Set((row?.tried ?? []).map((t) => t.seat));
  const out: string[] = [];
  for (const id of row?.order ?? []) {
    if (id === row?.hostSeat || tried.has(id) || out.includes(id)) continue;
    const seat = seats.find((s) => s.id === id);
    if (seat && isEligible(seat, slot)) out.push(id);
  }
  for (const id of teammatesOf(row, slot, seats)) if (!tried.has(id) && !out.includes(id)) out.push(id);
  return out;
}

/**
 * Every eligible seat not yet tried, the seats that may `host-claim` once the order is exhausted (point 3). Offer order:
 * the explicit successors, then (Competitive) the departing host's teammates, then everyone else in seat order.
 */
export function claimableSeats(row: HostSlot | undefined, slot: string, seats: readonly SeatFacts[]): string[] {
  const tried = new Set((row?.tried ?? []).map((t) => t.seat));
  const open = seats.filter((s) => s.id !== row?.hostSeat && !tried.has(s.id) && isEligible(s, slot)).map((s) => s.id);
  const first = successorsOf(row, slot, seats).filter((id) => open.includes(id));
  return [...first, ...open.filter((id) => !first.includes(id))];
}

/**
 * The whole preference order for ranking a collect-mode tie (`rankClaims`'s `order`): the explicit order, then the
 * Competitive teammates, then every other eligible seat. The room should pass this rather than the bare `order`.
 */
export function offerOrderOf(row: HostSlot | undefined, slot: string, seats: readonly SeatFacts[]): string[] {
  const named = row?.order ?? [];
  return [...named, ...claimableSeats(row, slot, seats).filter((id) => !named.includes(id))];
}

/** A claim in collect mode: the seat and the log stamp it claimed with. */
export interface RankedClaim {
  seat: string;
  count: number;
  sum: string;
  /** The claimant's checksum at an earlier checkpoint `at` (the room's last), when its own checkpoint is past it. */
  proof?: { at: number; sum: string };
}

/**
 * A checksum is taken every this many commands. Repeated from `packages/client/src/live/log-stamp.ts`
 * (`LOG_CHECKSUM_EVERY`, `checkpointOf`, `compareLogStamps`): the room does not import client code (docs/host-migration.md
 * 2.15), so this is the same rule on integers and strings, and the two must change together.
 */
export const LOG_CHECKSUM_EVERY = 10;

/** The last checkpoint count at or below `count`. */
export const checkpointOf = (count: number, every: number = LOG_CHECKSUM_EVERY): number =>
  Math.floor(count / every) * every;

/**
 * Ranks collect-mode claims (section 2.6 point 5): highest `count` first among the claims the room can prove, then the
 * slot's order, then seat id.
 *
 * A stamp's `sum` is the claimant's checksum at its own last checkpoint, `checkpointOf(count)`, so the room can prove a
 * claim exactly where it holds a checksum for that checkpoint (`sumAt(checkpoint)`, undefined when it has none). A claim
 * longer than the room's log has its own checkpoint past the room's, so it carries a `proof`: its checksum at the room's
 * last checkpoint (`roomCheckpoint`, from the `host-offer`). That proves the whole prefix up to the room's checkpoint, and
 * the claim then ranks by its full count (`count >= proof.at`). Its tail past the room's checkpoint is trusted only as that
 * claimant's log; the arbiter takes the room's log from the winner afterwards (section 2.8). A claim neither proven by its
 * stamp nor by a proof at the room's checkpoint is dropped: the room never trusts a prefix it cannot check.
 */
export function rankClaims(
  claims: readonly RankedClaim[],
  order: readonly string[],
  sumAt: (checkpoint: number) => string | undefined,
  roomCheckpoint?: number,
): RankedClaim[] {
  const place = (seat: string): number => {
    const i = order.indexOf(seat);
    return i < 0 ? Number.MAX_SAFE_INTEGER : i;
  };
  const proven = (c: RankedClaim): boolean => {
    const own = sumAt(checkpointOf(c.count));
    if (own !== undefined && own === c.sum) return true;
    const p = c.proof;
    if (!p || roomCheckpoint === undefined || p.at !== roomCheckpoint || c.count < p.at) return false;
    const held = sumAt(p.at);
    return held !== undefined && held === p.sum;
  };
  return claims
    .filter(proven)
    .sort(
      (a, b) => b.count - a.count || place(a.seat) - place(b.seat) || (a.seat < b.seat ? -1 : a.seat > b.seat ? 1 : 0),
    );
}

// ---------------------------------------------------------------------------------------------------------------
// The arbiter (P5, docs/host-migration.md sections 2.4, 2.5 and 2.8): pure checks and row changes. The room runs them in
// one lobby turn, so they read no clock (the caller passes `now`) and no storage.

/** The slot's offer if it is still open at `now` (an expired one is as good as none; the alarm clears it, P7). */
export const openOffer = (row: HostSlot | undefined, now: number): HostSlot["offer"] | undefined =>
  row?.offer !== undefined && row.offer.until > now ? row.offer : undefined;

/** Whether a planned hand-over is in flight: proposals and the host's own batches are refused `handing-over`. */
export const isHandingOver = (row: HostSlot | undefined, now: number): boolean => openOffer(row, now)?.planned === true;

/**
 * Who may claim now, and as which of their seats. `claimSeats` are the claimant's own eligible seats at the slot. A claim
 * is accepted on an open offer for one of them (a collect-mode offer takes any), or when the slot has no connected host.
 * A vacancy (`vacantAt`) first waits out `HOST_GRACE_MS` (the old host may come back), then honours the successor order:
 * while `successorsLeft` (an eligible, untried seat in `order`) an ordinary seat holder may not take over; once the order
 * is exhausted any eligible seat may. A slot with no connected host and no `vacantAt` (never marked) is claimable.
 */
export function claimBasis(
  row: HostSlot | undefined,
  hostConnected: boolean,
  claimSeats: readonly string[],
  now: number,
  successorsLeft = false,
  /**
   * `successorsOf(...)`, in offer order. While successors are left, the claimant holding the first of them may claim as soon
   * as the grace ends (a Competitive teammate before the other team, matching the offer order); every other seat waits.
   */
  pending: readonly string[] = [],
): { ok: true; seat: string } | { ok: false; reason: "host-present" | "not-eligible" | "claimed" } {
  const first = claimSeats[0];
  if (first === undefined) return { ok: false, reason: "not-eligible" };
  const offer = openOffer(row, now);
  if (offer) {
    if (claimSeats.includes(offer.seat)) return { ok: true, seat: offer.seat };
    return offer.collect ? { ok: true, seat: first } : { ok: false, reason: "not-eligible" };
  }
  if (hostConnected) return { ok: false, reason: "host-present" };
  // A hand-over just committed: its host has not connected yet and has the reattach window to do so.
  if (row?.reattachUntil !== undefined && row.reattachUntil > now) return { ok: false, reason: "claimed" };
  if (row?.vacantAt !== undefined) {
    if (now < row.vacantAt + HOST_GRACE_MS) return { ok: false, reason: "host-present" };
    if (successorsLeft) {
      const next = pending[0];
      if (next !== undefined && claimSeats.includes(next)) return { ok: true, seat: next };
      return { ok: false, reason: "not-eligible" };
    }
  }
  return { ok: true, seat: first };
}

/** The `offer.seat` of a collect-mode offer: it is made to every eligible seat, so it names none. */
export const COLLECT_SEAT = "*";

/** Every mod the lobby lists is installed, at the listed version. The room cannot read packs: it compares id and version. */
export const modsCovered = (required: readonly LobbyMod[], have: readonly LobbyMod[]): boolean =>
  required.every((r) => have.some((h) => h.id === r.id && h.version === r.version));

/** What the room holds of a table's log, as integers and strings (it never reads a game). */
export interface RoomLogFacts {
  gid: string | undefined;
  /** Commands held. */
  count: number;
  /** The log's epoch (a cut or a hand-over bumps it): a stamp from another epoch is another log. */
  epoch: number;
  /**
   * The room's tail is not confirmed in this lifetime (a woken room, sections 2.6 point 5 and 2.8 point 5): commands may
   * have been lost with it, so a claimant's longer log can be the truth. A confirmed tail is the truth, and a longer log
   * would only be commands the room cut back (an undo) coming back.
   */
  unverified: boolean;
  checksums: Readonly<Record<string, string>>;
}

/**
 * Whether a claimant's log stamp is a log the room can check against its own (sections 2.5 and 2.8 point 5): the same game
 * and epoch (an older epoch is a log the room has since cut or replaced: undone commands must not come back), exactly the
 * room's length, or longer only when the room's tail is unverified. Its checksum must agree where the room holds one. A
 * longer log has its own checkpoint past the room's, so it must carry a `proof`: its checksum at the room's last
 * checkpoint. A prefix the room cannot check is refused.
 */
export function judgeStamp(
  stamp: { gid: string; epoch: number; count: number; sum: string },
  proof: { at: number; sum: string } | undefined,
  room: RoomLogFacts,
): boolean {
  if (room.gid === undefined || stamp.gid !== room.gid || stamp.epoch !== room.epoch) return false;
  if (stamp.count < room.count || (stamp.count > room.count && !room.unverified)) return false;
  const own = room.checksums[String(checkpointOf(stamp.count))];
  if (own !== undefined) return own === stamp.sum;
  let last = -1;
  for (const key of Object.keys(room.checksums)) {
    const at = Number(key);
    if (at <= room.count && at > last) last = at;
  }
  if (last < 0 || !proof || proof.at !== last || stamp.count < last) return false;
  return room.checksums[String(last)] === proof.sum;
}

/** The hosting map with an open offer on the slot (a row made if there is none). */
export function withOffer(
  hosting: Hosting | undefined,
  slot: string,
  offer: NonNullable<HostSlot["offer"]>,
  hostSeat?: string,
): Hosting {
  const row = hosting?.[slot];
  const next: HostSlot = { gen: row?.gen ?? 0, ...row, offer };
  if (next.hostSeat === undefined && hostSeat !== undefined) next.hostSeat = hostSeat;
  return { ...hosting, [slot]: next };
}

/** The hosting map without the slot's offer; a refused or declined seat of a vacancy's offer is recorded in `tried`. */
export function withoutOffer(
  hosting: Hosting | undefined,
  slot: string,
  tried?: { seat: string; why: string },
): Hosting {
  const row = hosting?.[slot];
  if (!row || (row.offer === undefined && tried === undefined)) return hosting ?? {};
  const { offer: _offer, ...rest } = row;
  const next: HostSlot = { ...rest };
  if (tried && !(next.tried ?? []).some((t) => t.seat === tried.seat)) next.tried = [...(next.tried ?? []), tried];
  return { ...hosting, [slot]: next };
}

/**
 * The slot's row after a committed hand-over (section 2.4 step 2): the generation up by one, the new token's hash and seat,
 * and the vacancy, offer and tried list cleared. The successor order stays.
 */
export function withHandOver(
  hosting: Hosting | undefined,
  slot: string,
  tokenHash: string,
  hostSeat: string,
  reattachUntil: number,
  prior?: HostSlot["prior"],
): Hosting {
  const row = hosting?.[slot];
  const { vacantAt: _vacant, offer: _offer, tried: _tried, prior: _prior, ...rest } = row ?? { gen: 0 };
  // A seat that never showed up stays marked for the rest of this vacancy (until a host connects), or two seats could
  // take the slot and no-show in turn for ever.
  const noShows = (row?.tried ?? []).filter((t) => t.why === "no-show");
  return {
    ...hosting,
    [slot]: {
      ...rest,
      gen: (row?.gen ?? 0) + 1,
      tokenHash,
      hostSeat,
      reattachUntil,
      ...(prior ? { prior } : {}),
      ...(noShows.length > 0 ? { tried: noShows } : {}),
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Vacancy (P7, sections 2.5 and 2.6): when the room's alarm next has something to do for a slot.

/**
 * The next time the slot needs the room's alarm, or undefined when nothing is pending: an open offer's deadline, the
 * reattach window, or the end of the grace of a vacancy that has not started offering. A grace already over with no offer
 * (nobody to offer to) needs no alarm: the take-over is open.
 */
export function hostingDueAt(row: HostSlot | undefined, now: number): number | undefined {
  if (!row) return undefined;
  const dues: number[] = [];
  if (row.offer) dues.push(row.offer.until);
  if (row.reattachUntil !== undefined) dues.push(row.reattachUntil);
  if (row.vacantAt !== undefined && !row.offer && row.vacantAt + HOST_GRACE_MS > now) {
    dues.push(row.vacantAt + HOST_GRACE_MS);
  }
  return dues.length === 0 ? undefined : Math.min(...dues);
}

/** A vacancy's offer: for one seat, or (`collect`) for every eligible one, ranked when it ends. */
export const vacancyOffer = (
  seat: string,
  now: number,
  ms: number,
  collect = false,
): NonNullable<HostSlot["offer"]> => ({ seat, until: now + ms, ...(collect ? { collect: true as const } : {}) });

/** The map with `entry` added to the slot's `tried` (once per seat). */
export function withTried(hosting: Hosting | undefined, slot: string, entry: { seat: string; why: string }): Hosting {
  const row = hosting?.[slot] ?? { gen: 0 };
  if ((row.tried ?? []).some((t) => t.seat === entry.seat)) return { ...hosting, [slot]: row };
  return { ...hosting, [slot]: { ...row, tried: [...(row.tried ?? []), entry] } };
}

/** The slot's row once its host is connected again: vacancy, reattach window, vacancy offer and `tried` are cleared. */
export function withHostPresent(hosting: Hosting | undefined, slot: string): Hosting | undefined {
  const row = hosting?.[slot];
  if (!row) return hosting;
  // A stale `vacantAt` alone is left: a connected host overrides it (`claimBasis`, `advanceVacancy`), the next drop
  // overwrites it, and clearing it would cost a write for every flap of the host's connection.
  const stale =
    row.reattachUntil !== undefined || row.tried !== undefined || (row.offer !== undefined && !row.offer.planned);
  if (!stale) return hosting;
  const { vacantAt: _v, reattachUntil: _r, prior: _p, tried: _t, ...rest } = row;
  const next: HostSlot = { ...rest };
  if (next.offer && !next.offer.planned) delete next.offer;
  return { ...hosting, [slot]: next };
}

/** The slot's row marked vacant at `now` (the host dropped, or a new host never arrived). Keeps everything else. */
export function withVacant(hosting: Hosting | undefined, slot: string, now: number): Hosting {
  const row = hosting?.[slot] ?? { gen: 0 };
  const { reattachUntil: _r, ...rest } = row;
  return { ...hosting, [slot]: { ...rest, vacantAt: now } };
}

/** The last checkpoint the room holds a checksum for at or below `count` (`host-offer.room.checkpoint`). */
export function lastCheckpointOf(checksums: Readonly<Record<string, string>>, count: number): number {
  let last = 0;
  for (const key of Object.keys(checksums)) {
    const at = Number(key);
    if (at <= count && at > last) last = at;
  }
  return last;
}
