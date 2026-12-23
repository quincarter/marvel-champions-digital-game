/**
 * The admin port's JSON, shared by both ends: `@mc/room-server` (`src/admin/server.ts`, which lists the routes) answers
 * with these and the panel's worker reads them.
 */
import type { RoomBlockScope } from "@mc/sync-worker/room-access-protocol";
import type { RoomAdminPerson, RoomAdminView } from "@mc/sync-worker/room-admin-view";
import type { RoomBranding } from "@mc/sync-worker/room-branding";
import type { ServerPassVia, WhoCanJoin } from "@mc/sync-worker/server-pass-protocol";
import type { ChatLine } from "@mc/sync-worker/room-protocol";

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

/** Whoever is signed in, as they are told about themselves. */
export interface AdminMe extends AdminUser {
  /** An owner of a server nobody has set up yet: the panel opens on the setup. */
  readonly toSetUp: boolean;
}

/** Where the players are: anywhere, or on the server's own network. */
export type AdminReach = "internet" | "home";

/** What an owner can set. */
export interface AdminSettings {
  /** As the game shows it. */
  readonly name: string;
  readonly reach: AdminReach | null;
  /** What players type to reach the server, or "" while nobody has said. */
  readonly address: string;
  /** What players type to get in. */
  readonly password: string;
  /** What is asked of players besides the password. */
  readonly join: WhoCanJoin;
  /** The server knows the official service, which confirms codes and accounts. Without it only a name can be asked for. */
  readonly canConfirm: boolean;
  /** Set in the server's environment, by this variable: only changed there. */
  readonly locked: {
    readonly name?: string;
    readonly password?: string;
    readonly join?: string;
    readonly proxy?: string;
    readonly checkUpdates?: string;
    /** A limit in `roomLimits`, by its name there: the variable that sets it. */
    readonly maxRoomParticipants?: string;
    readonly roomsPerIpPerDay?: string;
    readonly roomLookupsPerIpPerHour?: string;
  };
  /** Hosts can list their rooms under Live now, for everyone using this server. */
  readonly liveList: boolean;
  /** Players' addresses are read from `X-Forwarded-For`: only right when the owner's own proxy is the one way in. */
  readonly proxy: boolean;
  /** Games on the same network find the server by themselves; never while `reach` is not "home". */
  readonly findable: boolean;
  /** A rule for new rooms (#1454): a host opens a room only with a password. Rooms already open keep theirs. */
  readonly roomsNeedPassword: boolean;
  /** Said once in the lobby chat to everyone who joins a room (#1454); "" for nothing. */
  readonly welcome: string;
  /** Which mods a host may turn on (#1454). A room keeps the ones it already has. */
  readonly modRule: AdminModRule;
  /** The ids of the mods an owner chose, for `chosen`; kept while another rule applies. */
  readonly chosenMods: readonly string[];
  /** The numbers in the rules for new rooms (#1454). A locked one (see `locked`) is the environment's and can't be saved. */
  readonly roomLimits: Readonly<Record<AdminRoomLimit, AdminRoomLimitSetting>>;
  /** The server looks for a newer release of itself (#1454), and tells its owners. */
  readonly checkUpdates: boolean;
  /** The version it runs, and whether that is a release: anything else never looks for a newer one. */
  readonly version: string;
  readonly isRelease: boolean;
  /** The web pages allowed to use the server, when its environment names them; null: the game's sites and apps. */
  readonly origins: string | null;
  /** The port players' connections come in on, as the server itself sees it. */
  readonly port: number;
  /** Addresses players on the same network can probably use. */
  readonly homeAddresses: readonly string[];
  /** The server can't see the network it is on, nor whether its port is open to it: that is set where it is started. */
  readonly inContainer: boolean;
  /** The server hears the games on its network: not in a container, nor when it is bound to one address. */
  readonly canBeFound: boolean;
  /** `findable` is on, but another program has the port the games ask on; the server keeps trying for it. */
  readonly findPortTaken: boolean;
}

/** Which mods rooms may use: any, only the ones an owner chose, or none. */
export type AdminModRule = "any" | "chosen" | "none";

export interface AdminModsChange {
  readonly add?: readonly string[];
  readonly remove?: readonly string[];
}

/** A mod in the mod store, as the panel lists it. */
export interface AdminStoreMod {
  readonly id: string;
  readonly name: string;
  readonly creator: string;
  /** The ids of the other mods in the store it can't be played without, and those they need in turn. */
  readonly needs: readonly string[];
}

/** The numbers an owner can set for rooms: people in one room, rooms one network may open per day, code lookups per hour. */
export type AdminRoomLimit = "maxRoomParticipants" | "roomsPerIpPerDay" | "roomLookupsPerIpPerHour";

/** One of those numbers: what applies now, what it is when nothing sets it, and the whole numbers an owner may save. */
export interface AdminRoomLimitSetting {
  readonly value: number;
  readonly default: number;
  readonly min: number;
  readonly max: number;
}

export interface AdminSettingsChange {
  readonly name?: string;
  readonly reach?: AdminReach;
  readonly address?: string;
  readonly password?: string;
  readonly join?: WhoCanJoin;
  readonly liveList?: boolean;
  readonly proxy?: boolean;
  readonly findable?: boolean;
  readonly checkUpdates?: boolean;
  readonly roomsNeedPassword?: boolean;
  readonly welcome?: string;
  readonly modRule?: AdminModRule;
  /** What to add to the list and take off it, so two owners at once don't undo each other. */
  readonly chosenMods?: AdminModsChange;
  /** Whole numbers within `roomLimits`' min and max; applies to rooms opened (or limits taken) from now on. */
  readonly maxRoomParticipants?: number;
  readonly roomsPerIpPerDay?: number;
  readonly roomLookupsPerIpPerHour?: number;
  /** The setup is done, or was skipped. */
  readonly setUp?: true;
}

/**
 * Why a picture was refused. `bad-picture`: not a PNG, JPEG or WebP, whatever its name says, or an animated one. `too-large`: too many bytes,
 * or too long a side.
 */
export type AdminPictureProblem = "bad-picture" | "too-large";

/** Why a change to the settings was refused. */
export type AdminSettingsProblem =
  | "locked"
  | "name-empty"
  | "name-long"
  | "no-reach"
  | "bad-address"
  | "own-address"
  | "no-port"
  | "no-service"
  | "password-short"
  | "password-long"
  | "participants-range"
  | "rooms-per-day-range"
  | "lookups-per-hour-range"
  | "welcome-long"
  | "bad-mod"
  | "too-many-mods";

/**
 * One thing the address test looked at. `ok`: it works. `check`: it works, but something should change. `failed`: players
 * can't get in this way. `skipped`: not tried, since an earlier one failed.
 */
export type AdminAddressResult = "ok" | "check" | "failed" | "skipped";

/** The address test, in the order it is done and shown. Only `name` and `https` for an address over the internet. */
export type AdminAddressCheck =
  /** The address's name leads somewhere. `to`: the addresses it has, at most three. */
  | { readonly key: "name"; readonly result: AdminAddressResult; readonly to: readonly string[] }
  /** Its certificate is one browsers take. `until`: when it runs out; `check` when that is within two weeks. */
  | { readonly key: "https"; readonly result: AdminAddressResult; readonly until?: number }
  /** This server answers there. `other`: something else did. */
  | { readonly key: "server"; readonly result: AdminAddressResult; readonly other?: true }
  /** A WebSocket gets through to this server and stays open. */
  | { readonly key: "live"; readonly result: AdminAddressResult }
  /**
   * Whether "Behind a proxy" is set as the test's own connection came in: `turn` says which way to turn it. `header`: there
   * is a proxy, since the address has HTTPS, but it doesn't pass on who is connecting, so neither way is right yet.
   */
  | { readonly key: "proxy"; readonly result: AdminAddressResult; readonly turn?: "on" | "off" | "header" }
  /** Only there when the players' port also answers without HTTPS on the address's own name. */
  | { readonly key: "port"; readonly result: "check"; readonly port: number };

/**
 * The address test's answer. The server tries its own address from where it is, and some routers don't let a machine
 * reach itself through the outside address: a failure here is a reason to look, not a proof.
 */
export interface AdminAddressTest {
  readonly address: string;
  readonly at: number;
  readonly checks: readonly AdminAddressCheck[];
}

export type AdminAction =
  | "sign-in"
  | "change-password"
  | "add-user"
  | "change-role"
  | "turn-off-user"
  | "turn-on-user"
  | "reset-password"
  | "remove-user"
  | "rename-server"
  | "change-network"
  | "change-join-password"
  | "change-who-can-join"
  | "change-live-list"
  | "change-findable"
  | "change-proxy"
  | "change-update-check"
  | "set-logo"
  | "set-background"
  | "remove-logo"
  | "remove-background"
  | "remove-person"
  | "block-from-room"
  | "block-from-server"
  | "unblock"
  | "remove-chat-line"
  | "close-room"
  | "rename-room"
  | "set-room-password"
  | "remove-room-password"
  | "change-room-rules"
  | "back-up"
  | "download-backup"
  | "restore-backup"
  | "change-backups"
  | "change-welcome"
  | "remove-welcome"
  | "change-room-mods";

export interface AdminLogEntry {
  readonly id: number;
  readonly at: number;
  /** The user who did it, or "server" for the server's own command line. */
  readonly actor: string;
  readonly action: AdminAction;
  readonly target?: string;
}

/** A release newer than the one the server runs, and its page with the release notes. */
export interface AdminNewerVersion {
  readonly version: string;
  readonly url: string;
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
  /** Owners only, while there is one. `inContainer`: it is updated by pulling the new image; `fromDownload`: with a new download. */
  readonly newer?: AdminNewerVersion & { readonly inContainer: boolean; readonly fromDownload?: boolean };
}

/** Someone in a room, with the address they came from. */
export interface AdminPerson extends RoomAdminPerson {
  readonly address?: string;
  /** What the official service confirmed when they came in, on a server that asked. */
  readonly via?: ServerPassVia;
}

/** A room as the admin port reports it: the room's own view, its id, and the address each person came from. */
export interface AdminRoom extends Omit<RoomAdminView, "people"> {
  readonly id: string;
  readonly people: readonly AdminPerson[];
}

/** A room with the bytes it takes up on the server. */
export interface AdminStoredRoom extends AdminRoom {
  readonly size: number;
  /** Its data is damaged: only its id and size are known, and the rest is empty. A restore erases it like any other. */
  readonly unreadable?: true;
}

/** A backup of the rooms the server keeps. `id` is also in its address, `/api/backups/<id>`. */
export interface AdminBackup {
  readonly id: string;
  readonly at: number;
  readonly size: number;
}

/** Why no backup was made. `no-rooms`: none is open. `all-damaged`: none of those open can be read. `no-space`: the server's disk is full. */
export type AdminBackupProblem = "no-rooms" | "all-damaged" | "no-space" | "failed";

export interface AdminBackups {
  /** One is made every day, when a room is open. */
  readonly daily: boolean;
  /** How many are kept, the newest, whoever made them; and what an owner may choose. */
  readonly keep: number;
  readonly minKeep: number;
  readonly maxKeep: number;
  /** When the next daily one is made, or would be: always the same time by the server's own clock. */
  readonly dailyAt: number;
  /** The newest first. */
  readonly backups: readonly AdminBackup[];
  /** The last daily one failed, and none has been made since. */
  readonly failed?: { readonly at: number; readonly reason: AdminBackupProblem };
  /** The ids of the rooms the last backup was made without, as their data is damaged. Not known after a restart. */
  readonly leftOut?: readonly string[];
}

/** `PATCH /api/backups`: what is left out stays as it is. */
export interface AdminBackupsChange {
  readonly daily?: boolean;
  readonly keep?: number;
}

/** `GET /api/storage`: what the server stores. */
export interface AdminStorage {
  readonly rooms: readonly AdminStoredRoom[];
  /** Null when the server can't use its backups folder: its log says why. */
  readonly backups: AdminBackups | null;
}

/** `PUT /api/restore`: an uploaded backup, read and ready. Nothing changes until `POST /api/restore/<id>`. */
export interface AdminRestore {
  readonly id: string;
  /** When it was made, and how many rooms it holds. */
  readonly at: number;
  readonly rooms: number;
  /** It was made by another server, or by this one before it lost its settings. */
  readonly elsewhere: boolean;
}

/** `POST /api/restore/<id>`: the yes. It names the rooms the owner was told would be erased. */
export interface AdminRestoreYes {
  readonly rooms: readonly string[];
}

/** A line of a room's chat. One an admin took out is here without its words, until the server restarts. */
export interface AdminChatLine extends Pick<ChatLine, "from" | "name" | "text" | "at"> {
  readonly removedBy?: string;
}

/**
 * `PATCH /api/rooms/<id>` (#1454): a new name or password for a room with a code. A field left out stays as it is; null
 * takes the name or the password away. A name is cleaned as `cleanRoomName` does, and one with nothing visible is null.
 */
export interface AdminRoomChange {
  readonly name?: string | null;
  readonly password?: string | null;
}

/** Which line to take out: the room has no number for it. */
export type AdminChatLineRef = Pick<ChatLine, "from" | "at" | "text">;

/** Who to put out of a room, and what to keep their network address (and code or account, when known) out of. */
export interface AdminRemoval {
  readonly person: string;
  readonly block: RoomBlockScope | null;
}

/** `closed`: they hosted the room, so it closed. */
export interface AdminRemoved {
  readonly closed: boolean;
}

export interface AdminBlock {
  readonly id: number;
  /** As every limit counts it: an IPv4 address, or the network an IPv6 one is in (`v6:` and its first half). */
  readonly address: string;
  /** Only this room is blocked; absent: the whole server. */
  readonly room?: { readonly id: string; readonly code?: string };
  /** Who it was for. */
  readonly name?: string;
  /** The player's recovery code or account is blocked with the address, so they stay out from another one. */
  readonly via?: ServerPassVia;
  readonly by: string;
  readonly at: number;
}

/** What anyone who can open the admin port may know before signing in: what the game shows of the server. */
export interface AdminServerName {
  readonly name: string;
  /** The pictures are at `roomPicturePath`, under `/api`, also before signing in. */
  readonly branding: RoomBranding;
}
