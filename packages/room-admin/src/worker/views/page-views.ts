/** Turns what the server said into each page's finished view. Pure. */
import { prepareDocuments, rankDocuments } from "@mc/ui/text-search";
import type {
  AdminBlock,
  AdminChatLine,
  AdminLogEntry,
  AdminOverview,
  AdminRoom,
  AdminSettings,
} from "../../api/admin-api.types.js";
import {
  ROOM_LIMIT_KEYS,
  type ChatLineView,
  type OverviewView,
  type PeopleFilter,
  type PeopleView,
  type RoomsView,
  type RoomView,
  type TableView,
  type UpdateView,
} from "../../protocol/admin-protocol.js";
import type { Format } from "../format.js";
import {
  accessOf,
  isOpen,
  isWatching,
  awayFrom,
  peopleIn,
  peopleTable,
  personKey,
  roomName,
  roomsTable,
  scenarioOf,
  seatsOf,
} from "./room-rows.js";

const ACTIVITY_SHOWN = 6;

/** The admin log, newest first: on the overview its last few, and on the admins page more of them. */
export function activityTable(
  entries: readonly AdminLogEntry[],
  format: Format,
  now: number,
  { caption = format.text.overview.activity, shown = ACTIVITY_SHOWN } = {},
): TableView {
  const { activity, action, overview } = format.text;
  return {
    caption,
    empty: overview.noActivity,
    columns: [
      { key: "what", label: activity.what, narrow: "title" },
      { key: "who", label: activity.who, narrow: "line" },
      { key: "when", label: activity.when, narrow: "line" },
    ],
    rows: entries.slice(0, shown).map((entry) => ({
      key: String(entry.id),
      cells: [
        // A newer server may log what this page has no words for.
        { text: action[entry.action]?.(entry.target ?? "") ?? entry.action },
        { text: entry.actor },
        { text: format.when(entry.at, now) },
      ],
    })),
  };
}

/** One command to a line: the shells an owner may have don't agree on how to join two. */
const UPDATE_COMMAND = "docker compose pull\ndocker compose up -d";

function updateView({ newer, version }: AdminOverview, format: Format): UpdateView | null {
  if (!newer) return null;
  const t = format.text.updates;
  return {
    heading: t.out(newer.version),
    detail: t.runs(version),
    command: newer.inContainer ? UPDATE_COMMAND : "",
    commandLabel: t.command,
    help: newer.inContainer ? t.commandHelp : newer.fromDownload ? t.download : t.noCommand,
    notes: { label: t.notes(newer.version), url: newer.url },
  };
}

export function overviewView(
  overview: AdminOverview,
  rooms: readonly AdminRoom[],
  log: readonly AdminLogEntry[] | null,
  format: Format,
  now: number,
): OverviewView {
  const t = format.text.overview;
  const people = peopleIn(rooms);
  const watching = people.filter(isWatching).length;
  const open = rooms.filter(isOpen);
  const playing = open.filter((room) => room.state === "playing").length;
  return {
    page: "overview",
    title: t.title,
    subtitle: t.subtitle,
    update: updateView(overview, format),
    tiles: [
      {
        id: "people",
        label: t.people,
        value: String(people.length),
        detail: t.peopleDetail(people.length - watching, watching),
      },
      {
        id: "rooms",
        label: t.rooms,
        value: String(open.length),
        detail: t.roomsDetail(playing, open.length - playing),
      },
      {
        id: "uptime",
        label: t.uptime,
        value: format.duration(now - overview.startedAt),
        detail: format.text.since(format.moment(overview.startedAt, now)),
      },
      { id: "version", label: t.version, value: overview.version, detail: t.connections(overview.sockets) },
    ],
    rooms: roomsTable(open, format, now, { short: true }),
    activity: log && activityTable(log, format, now),
  };
}

/** `settings`: an owner's, who can change the rules for new rooms; null for anyone else, who doesn't see them. */
export function roomsView(
  rooms: readonly AdminRoom[],
  format: Format,
  now: number,
  settings: Pick<AdminSettings, "roomsNeedPassword" | "roomLimits" | "locked"> | null = null,
): RoomsView {
  const t = format.text.rooms;
  return {
    page: "rooms",
    title: t.title,
    subtitle: t.subtitle(rooms.filter(isOpen).length),
    rooms: roomsTable(rooms, format, now),
    rules: settings && {
      heading: t.rules.heading,
      note: t.rules.note,
      label: t.rules.needPassword,
      detail: t.rules.needPasswordDetail,
      on: settings.roomsNeedPassword,
      limits: ROOM_LIMIT_KEYS.map((key) => {
        const { value, default: standard, min, max } = settings.roomLimits[key];
        const variable = settings.locked[key];
        return {
          key,
          label: t.rules.limits[key].label,
          detail: t.rules.limits[key].detail(format.number(standard), format.number(min), format.number(max)),
          value: String(value),
          locked: variable === undefined ? "" : format.text.settings.locked(variable),
        };
      }),
      save: t.rules.save,
    },
  };
}

/** Best match first; the search is the game's own, so a typo or a missing accent still finds someone. */
export function peopleView(
  rooms: readonly AdminRoom[],
  query: string,
  filter: PeopleFilter,
  blocks: readonly AdminBlock[] | null,
  format: Format,
  now: number,
): PeopleView {
  const t = format.text.people;
  const here = peopleIn(rooms);
  const everyone = [...here, ...awayFrom(rooms)];
  const byKey = new Map(everyone.map((one) => [personKey(one), one]));
  const documents = prepareDocuments(
    everyone.map((one) => ({
      id: personKey(one),
      primary: [one.person.name ?? ""],
      secondary: [
        roomName(one.room, format),
        ...(one.person.device ? [format.text.platform[one.person.device.platform]] : []),
      ],
      // Never matched with a typo forgiven: an address one digit off is someone else. Part of one finds it.
      notes: [one.person.address ?? ""],
    })),
  );
  const found = rankDocuments(documents, query).flatMap(({ id }) => byKey.get(id) ?? []);
  const watching = found.filter(isWatching);
  const seated = found.filter((one) => !isWatching(one));
  const shown = { all: found, seated, watching }[filter];
  return {
    page: "people",
    title: t.title,
    subtitle: t.subtitle(here.length, new Set(here.map(({ room }) => room.id)).size),
    query,
    filter,
    filters: [
      { key: "all", label: t.filter.all(found.length) },
      { key: "seated", label: t.filter.seated(seated.length) },
      { key: "watching", label: t.filter.watching(watching.length) },
    ],
    people: peopleTable(shown, format, { empty: everyone.length === 0 ? t.none : t.noMatch }),
    blocked: blocks && blockedTable(blocks, format, now),
  };
}

function blockedTable(blocks: readonly AdminBlock[], format: Format, now: number): TableView {
  const { blocked: t, people } = format.text;
  return {
    caption: t.title,
    empty: t.none,
    columns: [
      { key: "name", label: t.name, narrow: "title" },
      { key: "what", label: t.what, narrow: "line" },
      { key: "by", label: t.by, narrow: "line" },
      { key: "when", label: t.when, narrow: "line" },
      { key: "actions", label: people.actions, narrow: "foot" },
    ],
    rows: blocks.map((block) => {
      const name = block.name || people.noName;
      return {
        key: String(block.id),
        cells: [
          // An IPv6 network is kept by its first half.
          {
            text: name,
            detail: [block.address.replace(/^v6:(.*)$/, "$1::/64"), block.via && t.via[block.via]]
              .filter(Boolean)
              .join(", "),
          },
          { text: block.room ? t.room(block.room.code ?? format.text.rooms.watchRoom) : t.server },
          { text: block.by },
          { text: format.moment(block.at, now) },
          { text: "", actions: [{ key: "unblock", label: t.unblock, name: t.unblockName(name) }] },
        ],
      };
    }),
  };
}

/** Two lines alike, from one person in the same moment, are told apart by which came first. */
function chatOf(lines: readonly AdminChatLine[], format: Format, now: number): readonly ChatLineView[] {
  const { chat: t, people } = format.text;
  const seen = new Map<string, number>();
  return lines.map(({ from, name = people.noName, text, at, removedBy }) => {
    const key = `${from}:${at}:${text}`;
    const before = seen.get(key) ?? 0;
    seen.set(key, before + 1);
    return {
      key: `${key}:${before}`,
      name,
      text: removedBy === undefined ? text : t.removedBy(removedBy),
      time: format.moment(at, now),
      remove: t.remove(name),
      line: removedBy === undefined ? { from, at, text } : null,
    };
  });
}

export function roomView(
  id: string,
  room: AdminRoom | undefined,
  lines: readonly AdminChatLine[] | null,
  format: Format,
  now: number,
): RoomView {
  const { room: t, rooms } = format.text;
  if (!room) {
    return {
      page: "room",
      id,
      title: rooms.room,
      subtitle: t.closed,
      people: null,
      peopleNote: "",
      facts: [],
      chat: null,
      access: null,
    };
  }
  const here = peopleIn([room]);
  const watching = here.filter(isWatching).length;
  const seats = seatsOf(room, format);
  const quiet = now - room.lastHostAt;
  const host = room.people.find((person) => person.role === "host")?.name;
  return {
    page: "room",
    id,
    title: roomName(room, format),
    subtitle: rooms.states[room.state],
    people: peopleTable([...here, ...awayFrom([room])], format, { empty: t.noPeople, inRoom: true }),
    peopleNote: format.text.overview.peopleDetail(here.length - watching, watching),
    facts: [
      { label: rooms.scenario, value: scenarioOf(room, format) },
      ...(room.mode ? [{ label: t.mode, value: t.modes[room.mode] }] : []),
      ...(room.playMode ? [{ label: t.rules, value: t.playModes[room.playMode] }] : []),
      { label: rooms.openFor, value: format.duration(now - room.createdAt) },
      { label: t.hostActive, value: quiet < 60_000 ? t.justNow : t.ago(format.duration(quiet)) },
      { label: rooms.access, value: accessOf(room, format) },
      ...(seats ? [{ label: rooms.people, value: [seats.filled, seats.wanted].filter(Boolean).join(". ") }] : []),
    ],
    chat: lines && chatOf(lines, format, now),
    access:
      room.code === undefined
        ? null
        : { name: room.name ?? "", locked: room.locked, fallback: host ? rooms.hostsRoom(host) : "" },
  };
}
