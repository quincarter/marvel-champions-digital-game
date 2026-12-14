/**
 * The room server's branding as the page has it (#1454): the live-room worker reads the pictures once per room and posts
 * them as Blobs; this turns them into object URLs for the lobby and revokes the ones it replaces. Nothing here asks a server
 * for anything.
 */
import type { RoomBrandingOut } from "../live/room-branding-feed.js";

export interface RoomBrandingNow {
  /** The server the pictures came from, as the room state names it. */
  readonly server: string;
  readonly name: string;
  readonly logo: string | null;
  readonly background: string | null;
}

let current: RoomBrandingNow | null = null;
const listeners = new Set<() => void>();

export const roomBranding = (): RoomBrandingNow | null => current;

/** Calls `listener` when the branding appears, changes or goes. Returns the unsubscribe. */
export function onRoomBranding(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function revoke(branding: RoomBrandingNow | null): void {
  for (const url of [branding?.logo, branding?.background]) if (url) URL.revokeObjectURL(url);
}

function set(next: RoomBrandingNow | null): void {
  const old = current;
  current = next;
  revoke(old);
  notifyRoomBranding();
}

/** Tells the listeners to look again (the player's choice changed what the lobby shows, though no picture did). */
export function notifyRoomBranding(): void {
  for (const listener of [...listeners]) listener();
}

/** The worker's answer. */
export function receiveRoomBranding({ server, pictures }: RoomBrandingOut): void {
  if (server === null || pictures === null) {
    if (current !== null) set(null);
    return;
  }
  set({
    server,
    name: pictures.name,
    logo: pictures.logo ? URL.createObjectURL(pictures.logo) : null,
    background: pictures.background ? URL.createObjectURL(pictures.background) : null,
  });
}

/** The player turned the branding off, or the room is over: whatever was kept goes. */
export function clearRoomBranding(): void {
  if (current !== null) set(null);
}
