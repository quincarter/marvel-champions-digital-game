/**
 * What a room's lobby shows of its server's own branding (#1454): the pictures once read, a way to bring them back when the
 * player turned them off, or nothing. Only a self-hosted server has any: never the official one, a LAN game's, or no room.
 */
import type { RoomBrandingNow } from "../platform/room-branding.js";
import type { RoomState } from "../live/room-state.js";
import { isLanRoom } from "./lan-room.js";

export type BrandingChoice =
  | { readonly kind: "none" }
  /** Turned off: the lobby is as it was, with a button to turn it on. */
  | { readonly kind: "off" }
  | { readonly kind: "shown"; readonly branding: RoomBrandingNow };

const bare = (url: string | null): string => (url ?? "").replace(/\/+$/, "");

export interface BrandingInput {
  readonly room: Pick<RoomState, "role" | "server">;
  /** `syncServiceUrl()`: the build's own server. */
  readonly official: string | null;
  /** `roomServiceUrl()`: the server the player chose. */
  readonly chosen: string | null;
  readonly on: boolean;
  readonly current: RoomBrandingNow | null;
}

export function brandingChoice({ room, official, chosen, on, current }: BrandingInput): BrandingChoice {
  const server = room.server ?? null;
  if (room.role === "none" || server === null || bare(server) === bare(official) || isLanRoom(room, chosen))
    return { kind: "none" };
  if (!on) return { kind: "off" };
  return current !== null && bare(current.server) === bare(server)
    ? { kind: "shown", branding: current }
    : { kind: "none" };
}
