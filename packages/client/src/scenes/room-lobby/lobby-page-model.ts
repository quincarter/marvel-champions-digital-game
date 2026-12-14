/** Assembles the page's model from the room's state: which layout, which panels, and each section's model. */
import type { ControlGlyph, LobbyPageModel, LobbyPanelId } from "../../components/room-lobby/room-lobby.types.js";
import { backdropUrl } from "../../ui/art-backdrop.js";
import { chatOn } from "../../view/room-lobby-model.js";
import { modeOf } from "../../view/room-lobby-layout.js";
import { chatModel, pillModel, unreadOf } from "./lobby-chat-model.js";
import { hostBannerModel } from "./lobby-hosting-model.js";
import { seatBannerModel } from "./lobby-seat-move-model.js";
import { brandingModel } from "./lobby-branding-model.js";
import { footerModel, headerModel, LISTED_HEADER_MIN_WIDTH, tabsModel } from "./lobby-chrome-model.js";
import type { ModelCtx } from "./lobby-buttons.js";
import { competitiveModel } from "./lobby-competitive-model.js";
import { epicModel } from "./lobby-epic-model.js";
import { seatsModel } from "./lobby-seats-model.js";
import { settingsModel } from "./lobby-settings-model.js";
import type { LobbyTable } from "./lobby-table.js";

export interface PageView {
  readonly width: number;
  readonly height: number;
  readonly now: number;
  /** The Back button's glyph while a keyboard or pad is in use. */
  readonly backGlyph: ControlGlyph | null;
}

export function buildPage(ctx: ModelCtx, table: LobbyTable, view: PageView): LobbyPageModel {
  const { st } = ctx;
  const room = st.room;
  const mode = modeOf(view.width, view.height);
  const tabbed = mode === "tabs" || mode === "stack";
  if (st.tab === "chat" && !chatOn(room)) st.tab = "seats";
  // The stacked layout always shows seats above its tabs, so its tab strip chooses between settings and chat.
  const active: LobbyPanelId = mode === "stack" && st.tab === "seats" ? "settings" : st.tab;
  // The keyboard is up over the Chat tab of a narrow layout: the chat gets every pixel above it.
  const compact = st.covered > 0 && tabbed && st.tab === "chat" && chatOn(room);
  const floatOpen = mode === "float" && st.chatOpen && !st.popped;
  const showChat = tabbed ? active === "chat" : mode === "float" ? floatOpen : true;
  const pill = mode === "float" && chatOn(room) && !floatOpen;
  const unread = unreadOf(ctx, showChat || st.popped);
  const titled = mode !== "tabs";
  const listedInHeader =
    st.isHost() && room.settings !== null && view.width - ctx.gutter * 2 >= LISTED_HEADER_MIN_WIDTH;
  const branding = brandingModel(ctx, view);
  const tabIds: readonly LobbyPanelId[] = mode === "tabs" ? ["seats", "settings", "chat"] : ["settings", "chat"];
  return {
    backdrop: backdropUrl(view.width, view.height),
    background: branding.background,
    still: branding.still,
    mode,
    phone: ctx.phone,
    active,
    header: { ...headerModel(ctx, view.backGlyph, listedInHeader, compact), branding: branding.header },
    hostBanner: hostBannerModel(ctx),
    seatBanner: seatBannerModel(ctx),
    tabs: tabbed ? tabsModel(ctx, tabIds, active, unread) : null,
    seats: room.epic
      ? epicModel(ctx, titled)
      : room.competitive
        ? competitiveModel(ctx, titled)
        : seatsModel(ctx, titled),
    settings: settingsModel(ctx, titled, listedInHeader, branding.settingsItem),
    chat: showChat ? chatModel(ctx, mode, titled) : null,
    pill: pill ? pillModel(ctx, unread) : null,
    footer: footerModel(ctx, table, view.now, compact),
    compact,
    chatOpen: floatOpen,
  };
}
