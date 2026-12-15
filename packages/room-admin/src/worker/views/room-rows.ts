/** What a room and the people in it say in a table, shared by every page that lists them. Pure. */
import type { DataAction, DataCell, DataColumn, DataRow } from "@mc/ui/panel";
import { pingQuality } from "@mc/sync-worker/room-protocol";
import type { AdminPerson, AdminRoom } from "../../api/admin-api.types.js";
import { SCENARIO_NAMES } from "../../i18n/scenario-names.js";
import type { TableView } from "../../protocol/admin-protocol.js";
import { roomPath } from "../../shared/route.js";
import type { Format } from "../format.js";

export const isOpen = (room: AdminRoom): boolean => room.state !== "ended";

/**
 * What a room shows as its name: the host's own, else "<host>'s room" from whoever hosts it (nothing is stored: every
 * viewer works it out), else null, and the code stands alone.
 */
function shownName(room: AdminRoom, { text }: Format): string | null {
  if (room.name) return room.name;
  const host = room.people.find((person) => person.role === "host")?.name;
  return host && room.code ? text.rooms.hostsRoom(host) : null;
}

/** What a room is called in a sentence or a heading: its name first, then its code. */
export function roomName(room: AdminRoom, format: Format): string {
  const name = shownName(room, format);
  return name && room.code ? `${name} (${room.code})` : (room.code ?? format.text.rooms.watchRoom);
}

/** A room's cell in a table: the name (or the code) on top, then the code and a lock mark for a locked room. */
export function roomCell(room: AdminRoom, format: Format, extra = ""): DataCell {
  const name = shownName(room, format);
  const lock = room.locked ? `\u{1F512} ${format.text.rooms.locked}` : "";
  const detail = [name && room.code ? room.code : "", lock, extra].filter(Boolean).join(" \u00b7 ");
  return {
    text: name ?? roomName(room, format),
    href: roomPath(room.id),
    mono: room.code !== undefined && !name,
    ...(detail ? { detail } : {}),
  };
}

/** Who can find it and what joining takes, in one phrase. */
export function accessOf({ listed, locked }: AdminRoom, { text }: Format): string {
  const t = text.rooms;
  return listed ? (locked ? t.listedLocked : t.listed) : locked ? t.codeAndPassword : t.codeOnly;
}

/**
 * The scenario in the panel's language. One from a community pack has only the name the host's game gave it, or its id
 * once the server has restarted.
 */
export function scenarioOf({ scenarioId = "", scenario, state }: AdminRoom, { text, language }: Format): string {
  const known = Object.hasOwn(SCENARIO_NAMES, scenarioId) ? SCENARIO_NAMES[scenarioId] : undefined;
  return (
    known?.[language] ??
    known?.en ??
    scenario ??
    (scenarioId || (state === "lobby" ? text.rooms.noScenario : text.rooms.scenarioUnknown))
  );
}

/** How many of its seats are filled, and while it waits to start, whether it still needs people. Null without seats. */
export function seatsOf(
  { seats, state }: AdminRoom,
  { text }: Format,
): { filled: string; wanted: string | null } | null {
  if (seats.length === 0) return null;
  const taken = seats.filter((seat) => seat.holder !== undefined).length;
  const open = seats.length - taken;
  const t = text.rooms;
  return {
    filled: t.seated(taken, seats.length),
    wanted: state !== "lobby" ? null : open > 0 ? t.lookingFor(open) : t.full,
  };
}

/** The host, who keeps their seat's name while they are away. */
function hostOf(room: AdminRoom, { text }: Format): string {
  const host = room.people.find((person) => person.role === "host");
  return host ? host.name || text.people.noName : text.rooms.noHost;
}

const STAMP = { playing: "heal", lobby: "caution", ended: "parchment" } as const;

/** `short` leaves out what the Overview has no room for. */
export function roomsTable(
  rooms: readonly AdminRoom[],
  format: Format,
  now: number,
  options: { readonly short?: boolean } = {},
): TableView {
  const t = format.text.rooms;
  const columns: DataColumn[] = [
    { key: "room", label: t.room, narrow: "title" },
    { key: "scenario", label: t.scenario, narrow: "line" },
    { key: "host", label: t.host, narrow: "line" },
    { key: "people", label: t.people, narrow: "line" },
    { key: "state", label: t.state, narrow: "end" },
  ];
  if (!options.short) {
    columns.push(
      { key: "openFor", label: t.openFor, narrow: "hide" },
      { key: "access", label: t.access, narrow: "hide" },
    );
  }
  const rowOf = (room: AdminRoom): DataRow => {
    const watching = peopleIn([room]).filter(isWatching).length;
    const seats = seatsOf(room, format);
    const cells: DataCell[] = [
      roomCell(room, format),
      { text: scenarioOf(room, format) },
      { text: hostOf(room, format) },
      seats
        ? {
            text: seats.filled,
            // A waiting room's watchers are worth a word only when there are any.
            detail: [seats.wanted, !seats.wanted || watching > 0 ? t.watching(watching) : null]
              .filter(Boolean)
              .join(", "),
          }
        : { text: t.watching(watching) },
      { text: t.states[room.state], stamp: STAMP[room.state] },
    ];
    if (!options.short) {
      cells.push({ text: format.duration(now - room.createdAt) }, { text: accessOf(room, format) });
    }
    return { key: room.id, cells };
  };
  return { caption: t.title, empty: t.none, columns, rows: rooms.map(rowOf) };
}

export interface PersonIn {
  readonly person: AdminPerson;
  readonly room: AdminRoom;
  /** Not connected: only their seat is here. */
  readonly away?: true;
}

export const peopleIn = (rooms: readonly AdminRoom[]): readonly PersonIn[] =>
  rooms.flatMap((room) => room.people.map((person) => ({ person, room })));

/** Who dropped out and still holds a seat: it lets them back in, so an admin can open it for someone else. */
export const awayFrom = (rooms: readonly AdminRoom[]): readonly PersonIn[] =>
  rooms.flatMap((room) => {
    const here = new Set(room.people.map(({ id }) => id));
    const away = new Map<string, PersonIn>();
    for (const { holder, holderName, hosts } of room.seats) {
      if (holder === undefined || here.has(holder)) continue;
      const person: AdminPerson = {
        id: holder,
        role: hosts ? "host" : "watcher",
        ...(hosts === "room" ? { organizer: true } : {}),
        ...(holderName === undefined ? {} : { name: holderName }),
      };
      away.set(holder, { person, room, away: true });
    }
    return [...away.values()];
  });

export const seatOf = ({ person, room }: Pick<PersonIn, "person" | "room">): number =>
  room.seats.findIndex((seat) => seat.holder === person.id) + 1;

/** Everyone but the host who holds no seat. A room calls its seated guests watchers too, so the role can't say. */
export const isWatching = (one: PersonIn): boolean => one.person.role !== "host" && seatOf(one) === 0;

/** Stable while they are connected; a person's id is only unique within their room. */
export const personKey = ({ person, room }: PersonIn): string => `${room.id}:${person.id}`;

/** Where they sit, for whoever asks who they are. */
function placeOf(one: PersonIn, { text }: Format): string {
  const t = text.people;
  const seat = seatOf(one);
  if (one.person.role === "host") return seat > 0 ? t.seatHost(seat) : t.hostOnly;
  return seat > 0 ? t.seat(seat) : t.watching;
}

/** `inRoom`: the one room's page, where the room needs no column of its own. */
export function peopleTable(
  people: readonly PersonIn[],
  format: Format,
  options: { readonly empty: string; readonly inRoom?: boolean },
): TableView {
  const { text } = format;
  const t = text.people;
  const columns: DataColumn[] = [
    { key: "name", label: t.name, narrow: "title" },
    ...(options.inRoom ? [] : [{ key: "room", label: t.room, narrow: "line" } as const]),
    { key: "device", label: t.device, narrow: "line" },
    { key: "game", label: t.game, narrow: "line" },
    { key: "ping", label: t.ping, narrow: "line" },
    { key: "address", label: t.address, narrow: "line" },
    { key: "actions", label: t.actions, narrow: "foot" },
  ];
  const rowOf = (one: PersonIn): DataRow => {
    const { person, room } = one;
    const name = person.name || t.noName;
    const place = placeOf(one, format);
    const remove: DataAction = { key: "remove", label: t.remove, name: t.removeName(name) };
    const block: DataAction = { key: "block", label: t.block, name: t.blockName(name) };
    const cells: DataCell[] = [
      options.inRoom ? { text: name, detail: place } : { text: name },
      ...(options.inRoom ? [] : [roomCell(room, format, place)]),
      {
        text: one.away
          ? t.away
          : person.device
            ? `${text.platform[person.device.platform]}, ${text.form[person.device.form]}`
            : t.unknown,
      },
      { text: person.build?.appVersion ?? t.unknown },
      person.ping === undefined
        ? { text: t.unknown }
        : pingQuality(person.ping) === "poor"
          ? { text: t.slow(Math.round(person.ping)), alert: true }
          : { text: t.ms(Math.round(person.ping)) },
      {
        text: person.address ?? t.unknown,
        mono: person.address !== undefined,
        ...(person.via ? { detail: t.via[person.via] } : {}),
      },
      { text: "", actions: options.inRoom || one.away ? [remove] : [remove, block] },
    ];
    return { key: personKey(one), cells };
  };
  return { caption: t.title, empty: options.empty, columns, rows: people.map(rowOf) };
}
