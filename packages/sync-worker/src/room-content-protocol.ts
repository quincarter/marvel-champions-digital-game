/**
 * What a self-hosted server's owner says about every room on it (issue #1454): a welcome message in the lobby chat, and
 * which mods a host may allow. Shared by the room, the room server, its admin panel and the game, so they read both the
 * same way. The official server and a LAN game set neither.
 */

/** The longest welcome message, in code points: a chat line's length. */
export const MAX_WELCOME_LENGTH = 280;

/** The most mods an owner can choose; a lobby holds at most 64 of them. */
export const MAX_CHOSEN_MODS = 100;

/** A pack id, as `@mc/content`'s `isPackId` reads one. */
const MOD_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const isModId = (value: unknown): value is string =>
  typeof value === "string" && value.length <= 64 && MOD_ID.test(value);

/** The welcome message as it is kept and shown: one line, trimmed; "" for none. Not cut: see `MAX_WELCOME_LENGTH`. */
export const cleanWelcome = (text: string): string =>
  text
    .normalize("NFC")
    // As in a chat line: format characters (zero-width, bidi overrides) vanish, line breaks and controls are spaces.
    .replace(/\p{Cf}/gu, "")
    .replace(/[\s\p{Cc}]+/gu, " ")
    .trim();

/** The mods a server's rooms may use, by id and whatever the version. Null: any mod. Empty: none. */
export type AllowedMods = readonly string[] | null;

export const modAllowed = (allowed: AllowedMods, id: string): boolean => allowed === null || allowed.includes(id);
