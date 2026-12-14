/**
 * What a self-hosted room server shows in its rooms' lobby (#1454): its name, logo and background, read once from the
 * server in the live-room worker. The server is not trusted: every read is capped and timed, each picture is checked
 * from its own bytes before the page ever decodes it, and any failure is a missing part, never an error.
 */
import {
  fitsRoomPicture,
  readRoomPicture,
  roomBrandingOf,
  roomPicturePath,
  ROOM_PICTURE_BYTES,
  type RoomPicture,
} from "@mc/sync-worker/room-branding";
import { readCapped } from "./capped-body.js";
import type { CappedFetch } from "./page-fetch.js";
import { MAX_SERVER_NAME_LENGTH } from "@mc/sync-worker/room-server-address";

/** What the page gets: the name as text, and each picture as a Blob typed from its bytes. */
export interface RoomBrandingPictures {
  readonly name: string;
  readonly logo: Blob | null;
  readonly background: Blob | null;
}

export interface RoomBrandingDeps {
  /** Plain `fetch` ignores `maxBytes`; the page-side fetch for a home server stops reading there. */
  readonly fetch: CappedFetch;
  /** A signal that aborts after `ms`. */
  readonly timeout: (ms: number) => AbortSignal;
}

/** `/health` is a few lines of JSON. */
export const HEALTH_BYTES = 16 * 1024;
/** The whole read of one server, health and pictures, stops here. */
export const ROOM_BRANDING_MS = 10_000;

const get = (deps: RoomBrandingDeps, url: string, signal: AbortSignal, maxBytes: number): Promise<Response> =>
  deps.fetch(url, { signal, credentials: "omit", redirect: "error", maxBytes });

async function loadPicture(
  deps: RoomBrandingDeps,
  server: string,
  picture: RoomPicture,
  id: string,
  signal: AbortSignal,
): Promise<Blob | null> {
  try {
    const response = await get(deps, `${server}${roomPicturePath(picture, id)}`, signal, ROOM_PICTURE_BYTES[picture]);
    if (!response.ok) return null;
    const bytes = await readCapped(response, ROOM_PICTURE_BYTES[picture]);
    const facts = bytes && readRoomPicture(bytes);
    if (!bytes || !facts || !fitsRoomPicture(picture, facts, bytes.byteLength)) return null;
    return new Blob([bytes], { type: facts.type });
  } catch {
    return null;
  }
}

const isControl = (char: string): boolean => {
  const code = char.charCodeAt(0);
  return code < 32 || (code >= 127 && code < 160);
};

/** A name as one clipped line: control characters become spaces. */
const clip = (value: unknown): string =>
  typeof value === "string"
    ? [
        ...[...value]
          .map((char) => (isControl(char) ? " " : char))
          .join("")
          .trim(),
      ]
        .slice(0, MAX_SERVER_NAME_LENGTH)
        .join("")
    : "";

/** The server's branding, or null when it has none the game can use or could not be read. `server` has no trailing slash. */
export async function loadRoomBranding(server: string, deps: RoomBrandingDeps): Promise<RoomBrandingPictures | null> {
  try {
    const signal = deps.timeout(ROOM_BRANDING_MS);
    const response = await get(deps, `${server}/health`, signal, HEALTH_BYTES);
    if (!response.ok) return null;
    const bytes = await readCapped(response, HEALTH_BYTES);
    if (!bytes) return null;
    const health = JSON.parse(new TextDecoder().decode(bytes)) as {
      readonly name?: unknown;
      readonly branding?: unknown;
    };
    const ids = roomBrandingOf(health.branding);
    if (!ids.logo && !ids.background) return null;
    const [logo, background] = await Promise.all([
      ids.logo ? loadPicture(deps, server, "logo", ids.logo, signal) : null,
      ids.background ? loadPicture(deps, server, "background", ids.background, signal) : null,
    ]);
    return logo || background ? { name: clip(health.name), logo, background } : null;
  } catch {
    return null;
  }
}
