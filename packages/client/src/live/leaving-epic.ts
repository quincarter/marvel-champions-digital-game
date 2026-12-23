/**
 * What an Epic room (issue #882) has to give up to become a one-table room again (#1651), as pure functions. The room
 * refuses the new mode on its own: a seat at any table but the first (`bad-message`) and a table somebody else hosts
 * (`bad-table-host`) have no place in a one-table room, so the change has to say what becomes of both.
 */
import {
  FIRST_TABLE,
  MAX_LOBBY_SEATS,
  type LobbySeatSpec,
  type LobbyState,
  type LobbyTableSpec,
} from "@mc/sync-worker/room-protocol";

/** The open seats a room keeps when nobody sits in it: what a new lobby opens with. */
const SEATS_WHEN_EMPTY = 2;

/**
 * The seats of the one table: the ones in use (held, or given a deck) come along under their own ids, which is how the
 * room knows whose they are. Held seats go first when more than one table's worth are in use; open ones fill up to two.
 */
export function seatsLeavingEpic(seats: LobbyState["seats"]): LobbySeatSpec[] {
  const held = seats.filter((seat) => seat.holder !== undefined);
  const decked = seats.filter((seat) => seat.holder === undefined && seat.deck !== undefined);
  const open = seats.filter((seat) => seat.holder === undefined && seat.deck === undefined);
  const used = [...held, ...decked].slice(0, MAX_LOBBY_SEATS);
  const kept = new Set([...used, ...open.slice(0, Math.max(0, SEATS_WHEN_EMPTY - used.length))]);
  return seats
    .filter((seat) => kept.has(seat))
    .map(({ id, label }) => ({ id, table: FIRST_TABLE, ...(label ? { label } : {}) }));
}

/** The same tables with nobody hosting them, or null when nobody but the organizer does (whose own table is no obstacle). */
export function tablesWithoutHosts(
  tables: LobbyState["tables"],
  organizer: string | undefined,
): LobbyTableSpec[] | null {
  if (!tables?.some((table) => table.host !== undefined && table.host !== organizer)) return null;
  return tables.map(({ id, name, pod, difficulty }) => ({
    id,
    name,
    pod,
    ...(difficulty === undefined ? {} : { difficulty }),
    host: null,
  }));
}
