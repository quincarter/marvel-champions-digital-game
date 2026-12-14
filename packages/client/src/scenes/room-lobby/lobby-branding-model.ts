/** A self-hosted room server's own logo, name and background in the lobby (#1454), and the button that hides them. */
import type { LobbyBrandingModel, LobbySettingsItem } from "../../components/room-lobby/room-lobby.types.js";
import { LOBBY_STOP } from "../../components/room-lobby/room-lobby.stops.js";
import { t } from "../../i18n/translate.js";
import { roomBranding } from "../../platform/room-branding.js";
import { roomServiceUrl } from "../../platform/room-server.js";
import { syncServiceUrl } from "../../save-data/transfer-config.js";
import { appSession } from "../../session.js";
import { brandingChoice } from "../../view/room-branding.js";
import { button, type ModelCtx } from "./lobby-buttons.js";

/** A phone held sideways: the header keeps its one row, whatever the server brings. */
export const SHORT_LOBBY_HEIGHT = 480;
/** The lone Show button (branding turned off) goes in the strip's existing row only where it fits beside the code and buttons. */
export const SHOW_IN_HEADER_MIN_WIDTH = 900;

export interface LobbyBranding {
  readonly header: LobbyBrandingModel | null;
  readonly background: string | null;
  /** The settings panel's own row for the choice, where the header has no room for its button. */
  readonly settingsItem: LobbySettingsItem | null;
  /** Reduced motion: nothing fades in. */
  readonly still: boolean;
}

/**
 * Nothing shows while nothing is known: the setting on and no pictures (still being read, a server with none, a read that
 * failed) is today's plain lobby. Turned off, a button brings it back.
 */
export function brandingModel(ctx: ModelCtx, view: { readonly width: number; readonly height: number }): LobbyBranding {
  const { settings } = appSession();
  const choice = brandingChoice({
    room: ctx.st.room,
    official: syncServiceUrl(),
    chosen: roomServiceUrl(),
    on: settings.serverBranding,
    current: roomBranding(),
  });
  const still = settings.reducedMotion;
  if (choice.kind === "none") return { header: null, background: null, settingsItem: null, still };
  const shown = choice.kind === "shown";
  const short = view.height <= SHORT_LOBBY_HEIGHT;
  const press = (): void => ctx.api.setServerBranding(!shown);
  ctx.actions.set(LOBBY_STOP.branding, press);
  const toggle = button(LOBBY_STOP.branding, t(shown ? "room.branding.hide" : "room.branding.show"), "onInk", {
    type: "setting",
    key: LOBBY_STOP.branding,
  });
  // The button: in the strip where it fits, else in the settings panel (the same stop, never both).
  const inHeader = shown ? !short : !short && view.width >= SHOW_IN_HEADER_MIN_WIDTH;
  const settingsItem: LobbySettingsItem | null = inHeader
    ? null
    : {
        kind: "toggle",
        stop: LOBBY_STOP.branding,
        title: t("online.serverBranding"),
        detail: t("online.serverBrandingDetail"),
        on: shown,
        onLabel: t("room.on"),
        offLabel: t("room.off"),
        pressable: true,
        command: { type: "setting", key: LOBBY_STOP.branding },
      };
  const mark = shown ? choice.branding : null;
  const header: LobbyBrandingModel = {
    name: mark?.name ?? "",
    logo: mark?.logo ?? null,
    toggle: inHeader ? toggle : null,
    still,
    short,
  };
  const empty = header.name === "" && header.logo === null && header.toggle === null;
  return { header: empty ? null : header, background: mark?.background ?? null, settingsItem, still };
}
