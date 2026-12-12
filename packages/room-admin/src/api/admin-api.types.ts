/**
 * The admin port's JSON, shared by both ends: `@mc/room-server` (`src/admin/server.ts`, which lists the routes) answers
 * with these and the panel's worker reads them.
 */
import type { RoomAdminPerson, RoomAdminView } from "@mc/sync-worker/room-admin-view";

/**
 * Sent with a question the panel asks by itself, to stay up to date. It does not count as using the session, so a panel
 * left open signs out like a closed one.
 */
export const UNATTENDED_HEADER = "x-admin-unattended";

/** `owner` can do everything; `moderator` looks after rooms and the people in them. */
export type AdminRole = "owner" | "moderator";

export interface AdminUser {
  readonly name: string;
  readonly role: AdminRole;
  /** Turned off: the user is kept, but cannot sign in. */
  readonly disabled: boolean;
  /** The password is a one-time one: nothing opens until they choose their own. */
  readonly mustChange: boolean;
  readonly createdAt: number;
  readonly lastSignInAt?: number;
}

export type AdminAction =
  | "sign-in"
  | "change-password"
  | "add-user"
  | "change-role"
  | "turn-off-user"
  | "turn-on-user"
  | "reset-password"
  | "remove-user";

export interface AdminLogEntry {
  readonly id: number;
  readonly at: number;
  /** The user who did it, or "server" for the server's own command line. */
  readonly actor: string;
  readonly action: AdminAction;
  readonly target?: string;
}

export interface AdminOverview {
  readonly name: string;
  readonly version: string;
  readonly startedAt: number;
  readonly rooms: number;
  /** People in rooms; someone in two rooms, or on two devices, counts twice. */
  readonly people: number;
  /** Every open connection: people in rooms, plus those with the Live now list open. */
  readonly sockets: number;
}

/** Someone in a room, with the address they came from. */
export interface AdminPerson extends RoomAdminPerson {
  readonly address?: string;
}

/** A room as the admin port reports it: the room's own view, its id, and the address each person came from. */
export interface AdminRoom extends Omit<RoomAdminView, "people"> {
  readonly id: string;
  readonly people: readonly AdminPerson[];
}

/** What anyone who can open the admin port may know before signing in: the name the game already shows. */
export interface AdminServerName {
  readonly name: string;
}
