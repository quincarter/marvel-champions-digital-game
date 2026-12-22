/**
 * The server's last answers, kept in IndexedDB so the panel opens on something while it asks again. They are shown only
 * once the server has said the same person is still signed in, and deleted when they sign out or the session ends.
 * Addresses are left out: the panel promises they are kept only while someone is connected.
 *
 * It is only a head start, so a browser that refuses storage (a private window, a full disk) costs nothing else.
 */
import { type DBSchema, type IDBPDatabase, openDB } from "idb";
import type { AdminLogEntry, AdminOverview, AdminRoom, AdminUser } from "../api/admin-api.types.js";

export interface KeptAnswers {
  readonly user: Pick<AdminUser, "name" | "role">;
  /** Null where no page asking for them was opened. */
  readonly rooms: readonly AdminRoom[] | null;
  readonly overview: AdminOverview | null;
  readonly log: readonly AdminLogEntry[] | null;
  /** Owners only, as the log is. Missing in what an older panel kept. */
  readonly users?: readonly AdminUser[] | null;
}

export interface AnswerKeeper {
  read(): Promise<KeptAnswers | null>;
  write(answers: KeptAnswers): Promise<void>;
  clear(): Promise<void>;
}

interface Schema extends DBSchema {
  answers: { key: "last"; value: KeptAnswers };
}

export const DATABASE = "mc-room-admin";

const withoutAddresses = (rooms: readonly AdminRoom[]): readonly AdminRoom[] =>
  rooms.map((room) => ({ ...room, people: room.people.map(({ address: _address, ...person }) => person) }));

export function idbAnswers(): AnswerKeeper {
  let opening: Promise<IDBPDatabase<Schema>> | undefined;
  /** In the order asked: every call waits for the one opening, then queues its own transaction. */
  const use = async <T>(work: (database: IDBPDatabase<Schema>) => Promise<T>): Promise<T | null> => {
    try {
      opening ??= openDB<Schema>(DATABASE, 1, { upgrade: (database) => void database.createObjectStore("answers") });
      return await work(await opening);
    } catch {
      return null;
    }
  };
  return {
    read: async () => (await use((database) => database.get("answers", "last"))) ?? null,
    write: async (answers) => {
      const kept = { ...answers, rooms: answers.rooms && withoutAddresses(answers.rooms) };
      await use((database) => database.put("answers", kept, "last"));
    },
    clear: async () => {
      await use((database) => database.clear("answers"));
    },
  };
}
