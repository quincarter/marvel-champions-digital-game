/** The content page's stored rooms and backups, and the question before a restore. Pure. */
import type { AdminBackups, AdminStorage, AdminStoredRoom } from "../../api/admin-api.types.js";
import type { BackupsView, ContentView, DialogView, StorageView, TableView } from "../../protocol/admin-protocol.js";
import type { Format } from "../format.js";
import type { Asked } from "./dialog-view.js";
import { roomCell, roomName } from "./room-rows.js";

/** The question names this many of the rooms that go; the rest are counted. */
const ROOMS_NAMED = 10;

function roomsTable(rooms: readonly AdminStoredRoom[], format: Format, now: number): TableView {
  const t = format.text.content.rooms;
  return {
    caption: t.heading,
    empty: t.none,
    columns: [
      { key: "room", label: format.text.rooms.room, narrow: "title" },
      { key: "used", label: t.lastUsed, narrow: "line" },
      { key: "size", label: t.size, narrow: "line" },
      { key: "actions", label: t.actions, narrow: "end" },
    ],
    rows: rooms.map((room) => {
      if (room.unreadable) {
        return {
          key: room.id,
          cells: [
            { text: t.unreadable, detail: t.unreadableHelp },
            { text: "" },
            { text: format.bytes(room.size) },
            { text: "" },
          ],
        };
      }
      // Its button opens it, so its name is no link here.
      const { href: _href, ...name } = roomCell(room, format);
      return {
        key: room.id,
        cells: [
          name,
          { text: room.people.length > 0 ? t.now : format.when(room.lastHostAt, now) },
          { text: format.bytes(room.size) },
          { text: "", actions: [{ key: "open", label: t.open, name: t.openNamed(roomName(room, format)) }] },
        ],
      };
    }),
  };
}

function backupsTable({ backups }: AdminBackups, format: Format, now: number): TableView {
  const t = format.text.content.backups;
  return {
    caption: t.heading,
    empty: t.none,
    columns: [
      { key: "saved", label: t.saved, narrow: "title" },
      { key: "size", label: format.text.content.rooms.size, narrow: "line" },
      { key: "actions", label: format.text.content.rooms.actions, narrow: "end" },
    ],
    rows: backups.map(({ id, at, size }) => {
      const when = format.when(at, now);
      return {
        key: id,
        cells: [
          { text: when },
          { text: format.bytes(size) },
          { text: "", actions: [{ key: "download", label: t.download, name: t.downloadNamed(when) }] },
        ],
      };
    }),
  };
}

function backupsView(
  backups: AdminBackups,
  rooms: readonly AdminStoredRoom[],
  format: Format,
  now: number,
): BackupsView {
  const { content } = format.text;
  const t = content.backups;
  const { daily, dailyAt, keep, failed, leftOut = [] } = backups;
  const missing = rooms.filter(({ id }) => leftOut.includes(id));
  return {
    daily: {
      key: "dailyBackup",
      label: t.daily,
      on: daily,
      detail: daily ? t.dailyOn(format.time(dailyAt), keep) : t.dailyOff,
      note: "",
      locked: "",
    },
    keep: { label: t.keep, detail: t.keepDetail, value: String(keep) },
    failed: failed ? t.failed(format.when(failed.at, now), content.problem[failed.reason]) : "",
    leftOut: missing.length > 0 ? t.leftOut(format.list(missing.map((room) => nameOf(room, format)))) : "",
    table: backupsTable(backups, format, now),
  };
}

export const storageView = ({ rooms, backups }: AdminStorage, format: Format, now: number): StorageView => ({
  rooms: roomsTable(rooms, format, now),
  total: rooms.length > 0 ? format.bytes(rooms.reduce((sum, { size }) => sum + size, 0)) : "",
  backups: backups && backupsView(backups, rooms, format, now),
});

export const contentView = (storage: AdminStorage, format: Format, now: number): ContentView => ({
  page: "content",
  title: format.text.content.title,
  subtitle: format.text.content.subtitle,
  storage: storageView(storage, format, now),
});

const nameOf = (room: AdminStoredRoom, format: Format): string =>
  room.unreadable ? format.text.content.restore.unreadable : roomName(room, format);

/** What a restore puts back, and by name what it erases: `rooms`, of which every one just opened is named. */
export function restoreDialog(
  { restore: { at, rooms: held }, rooms, opened = 0 }: Extract<Asked, { kind: "restore" }>,
  format: Format,
  now: number,
): DialogView {
  const t = format.text.content.restore;
  const names = rooms.slice(0, Math.max(ROOMS_NAMED, opened)).map((room) => nameOf(room, format));
  const more = rooms.length - names.length;
  return {
    title: t.title,
    body: [
      t.holds(format.when(at, now), held),
      rooms.length === 0
        ? t.erasesNone
        : t.erases(rooms.length, format.list(more > 0 ? [...names, t.more(more)] : names)),
      ...(rooms.length > 0 ? [t.cutOff] : []),
    ].join(" "),
    button: t.button,
    blocks: null,
  };
}
