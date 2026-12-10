/**
 * The server's version: the game release it was built from. The release build (`scripts/build.mjs`) bakes the root
 * package.json version in; `MC_ROOM_SERVER_VERSION` overrides it, and a run from source says "dev".
 */

declare const __MC_ROOM_SERVER_VERSION__: string | undefined;

const baked = typeof __MC_ROOM_SERVER_VERSION__ === "string" ? __MC_ROOM_SERVER_VERSION__ : undefined;

export const SERVER_VERSION: string = process.env.MC_ROOM_SERVER_VERSION?.trim() || baked || "dev";
