/** The question before something that can't be undone: what will happen, and to whom else. Pure. */
import { clientKey } from "@mc/sync-worker/client-key";
import type { AdminPerson, AdminRestore, AdminRoom, AdminStoredRoom, AdminUser } from "../../api/admin-api.types.js";
import type { DialogView, Question } from "../../protocol/admin-protocol.js";
import type { Format } from "../format.js";
import { adminDialog } from "./admins-views.js";
import { restoreDialog } from "./storage-views.js";
import { awayFrom, peopleIn, roomName, seatOf } from "./room-rows.js";

/**
 * What the open dialog is about: the page's question, or what only the worker knows and nothing keeps: a one-time
 * password just made, or a backup the server has read and holds ready.
 */
export type Asked =
  | Question
  | { readonly kind: "secret"; readonly name: string; readonly password: string; readonly added: boolean }
  /**
   * `rooms`: every room there was when it was asked, which is what a yes is about. Asked again (`again` times), it starts
   * with the `opened` ones that were not in the list before.
   */
  | {
      readonly kind: "restore";
      readonly restore: AdminRestore;
      readonly rooms: readonly AdminStoredRoom[];
      readonly again?: number;
      readonly opened?: number;
    };

/** Null when the room, the person or the admin isn't there any more. */
export function dialogView(
  question: Asked,
  rooms: readonly AdminRoom[],
  format: Format,
  users: readonly AdminUser[] = [],
  now = 0,
): DialogView | null {
  if (question.kind === "restore") return restoreDialog(question, format, now);
  if (question.kind !== "close" && question.kind !== "remove") return adminDialog(question, users, format);
  const { dialog: t, people } = format.text;
  const room = rooms.find(({ id }) => id === question.room);
  if (!room) return null;
  if (question.kind === "close") {
    return { title: t.closeTitle(roomName(room, format)), body: t.closeBody, button: t.close, blocks: null };
  }
  const one = [...peopleIn([room]), ...awayFrom([room])].find(({ person: { id } }) => id === question.person);
  if (!one) return null;
  const { person } = one;
  const name = person.name || people.noName;
  const hosts = person.organizer === true;
  const seat = seatOf(one);
  const everyone = rooms.flatMap((one) => one.people);
  return {
    title: t.removeTitle(name),
    body: hosts
      ? t.removeHost(name)
      : person.role === "host"
        ? t.removeTableHost(name)
        : one.away
          ? t.removeAway(name, seat)
          : seat > 0
            ? t.removeSeated(name, seat)
            : t.removeWatching(name),
    button: t.remove(name),
    blocks:
      person.address === undefined
        ? null
        : {
            via: person.via ? (person.via === "code" ? t.viaCode(name) : t.viaAccount(name)) : "",
            // Nobody can come back to a room that is gone, and a block that stops somebody else's game is never the default.
            first:
              question.block === "room" && (hosts || hostsAt(person, room.people).length > 0 || hostIsAway(room))
                ? null
                : question.block,
            room: hosts ? null : { label: t.blockRoom(name), others: othersAt(person, room.people, format) },
            server: { label: t.blockServer(name), others: othersAt(person, everyone, format) },
          },
  };
}

/** The other people at this person's address who run a game for their room or table. */
const hostsAt = (person: AdminPerson, among: readonly AdminPerson[]): readonly AdminPerson[] =>
  among.filter(
    (other) =>
      other !== person &&
      other.role === "host" &&
      other.address !== undefined &&
      clientKey(other.address) === clientKey(person.address ?? ""),
  );

/** A host who dropped out has no address here, so nobody can tell whether a block would keep them from coming back. */
const hostIsAway = (room: AdminRoom): boolean =>
  !room.people.some(({ organizer }) => organizer) || awayFrom([room]).some(({ person }) => person.role === "host");

/**
 * Who else a block on this person's address keeps out, and whether a game stops with them. Everyone, when a proxy hides
 * the players' own addresses.
 */
function othersAt(person: AdminPerson, among: readonly AdminPerson[], format: Format): string {
  const { dialog: t, people } = format.text;
  const keys = among.flatMap(({ address }) => (address === undefined ? [] : [clientKey(address)]));
  const same = keys.filter((key) => key === clientKey(person.address ?? "")).length - 1;
  if (same < 1) return "";
  const hosts = hostsAt(person, among).map(({ name }) => name || people.noName);
  return [
    same === keys.length - 1 && same > 1 ? t.sharedByAll : t.shared(same),
    ...(hosts.length > 0 ? [t.sharedHosts(format.list(hosts), hosts.length)] : []),
  ].join(" ");
}
