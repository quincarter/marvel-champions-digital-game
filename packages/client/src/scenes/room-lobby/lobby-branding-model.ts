/** A self-hosted room server's own logo, name and background in the lobby (#1454), and the button that hides them. */
import type { LobbyBrandingModel } from "../../components/room-lobby/room-lobby.types.js";
import { LOBBY_STOP } from "../../components/room-lobby/room-lobby.stops.js";
import { t } from "../../i18n/translate.js";
import { roomBranding } from "../../platform/room-branding.js";
import { roomServiceUrl } from "../../platform/room-server.js";
import { syncServiceUrl } from "../../save-data/transfer-config.js";
import { appSession } from "../../session.js";
import { brandingChoice } from "../../view/room-branding.js";
import { keyed, type ModelCtx } from "./lobby-buttons.js";

export interface LobbyBranding {
  readonly header: LobbyBrandingModel | null;
  readonly background: string | null;
  /** Reduced motion: nothing fades in. */
  readonly still: boolean;
}

export function brandingModel(ctx: ModelCtx): LobbyBranding {
  const { settings } = appSession();
  const choice = brandingChoice({
    room: ctx.st.room,
    official: syncServiceUrl(),
    chosen: roomServiceUrl(),
    on: settings.serverBranding,
    current: roomBranding(),
  });
  const still = settings.reducedMotion;
  if (choice.kind === "none") return { header: null, background: null, still };
  const on = choice.kind === "shown";
  const toggle = keyed(
    ctx,
    "setting",
    LOBBY_STOP.branding,
    t(on ? "room.branding.hide" : "room.branding.show"),
    "onInk",
    // Hidden, the button becomes "Show server branding": that is how it comes back.
    () => ctx.api.setServerBranding(!on),
  );
  if (choice.kind === "off") return { header: { name: "", logo: null, toggle, still }, background: null, still };
  const { name, logo, background } = choice.branding;
  return { header: { name, logo, toggle, still }, background, still };
}
