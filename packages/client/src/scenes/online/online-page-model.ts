/**
 * What Play online shows, as the page element's model: the bar (with the dark mode tab's clearance), the name row, the
 * Host and Join blocks, the message line and the "Live now" rows. Pure of the scene's state: the scene passes in what is
 * typed, what is busy and the public rooms last fetched.
 */
import type { ControlGlyphs } from "../../dom/control-glyphs.js";
import { hintGlyphOf } from "../../dom/hint-glyph.js";
import { t } from "../../i18n/translate.js";
import { canFindLan, canHostLan } from "../../platform/lan-support.js";
import type { LanRoom } from "../../platform/lan.js";
import { onlineName } from "../../platform/room.js";
import { canMixLiveServers, mixesLiveServers } from "../../platform/live-servers.js";
import { recentRooms, recentRoomsOfBoth } from "../../platform/recent-rooms.js";
import { roomServerSetting } from "../../platform/room-server.js";
import { roomServerHostOf } from "../../view/settings-rows.js";
import { backdropUrl } from "../../ui/art-backdrop.js";
import { campaignFrameOf } from "../../ui/campaign-chrome.js";
import { seatOfferRoom } from "./online-seat-offer.js";
import {
  liveActionFor,
  liveRowKey,
  liveRowsOf,
  type LiveListEntry,
  type LivePing,
  type LiveRow,
  type RecentListEntry,
} from "../../view/online-model.js";
import type { OnlineSeatModel } from "../../components/online/mc-online-seat/mc-online-seat.types.js";
import type { OnlineLiveRowModel } from "../../components/online/mc-online-live/mc-online-live.types.js";
import type { OnlinePageModel } from "../../views/online/mc-online-page/mc-online-page.types.js";
import { liveDetailOf, livePingsText, liveServerWord } from "./live-detail.js";

export type OnlineBusy = null | "host" | "host-lan" | "join";

export interface OnlineModelInput {
  /** The page's box in pixels. */
  readonly size: { readonly width: number; readonly height: number };
  readonly glyphs: ControlGlyphs;
  readonly busy: OnlineBusy;
  /** The code field's accepted text. */
  readonly code: string;
  /** Why the last try did not open a room, or null. */
  readonly message: string | null;
  /** The last code was not found: offer another server. */
  readonly elsewhere?: boolean;
  readonly live: readonly LiveListEntry[];
  /** Each listed server's ping on its Live now socket (#1419). */
  readonly pings?: readonly LivePing[];
  /** The rooms found on this network (#956), listed where this device can look for them. */
  readonly lan?: readonly LanRoom[];
  /** The player has not let the app use their network: the LAN list offers to look instead. */
  readonly lanAsk?: boolean;
  /** The self-hosted server wants its password: its rooms can't be listed. */
  readonly locked?: boolean;
}

function liveRowModel(row: LiveRow, busy: boolean): OnlineLiveRowModel {
  const isLive = row.kind === "live";
  return {
    key: liveRowKey(row),
    badge: isLive
      ? ([...(row.host ?? "")][0] ?? "?").toUpperCase()
      : t(row.kind === "hosted" ? "online.liveBadgeHosted" : "online.liveBadgeJoined"),
    title: isLive ? (row.name ?? row.scenario ?? t("online.livePublic", { host: row.host ?? "" })) : row.title,
    detail: isLive
      ? // The lock is the stamp, unless the server's badge has it: then the word goes in the line.
        [liveDetailOf(row), row.locked && row.server ? t("room.lock.badge") : ""].filter(Boolean).join(" · ")
      : t(row.kind === "hosted" ? "online.liveHosted" : "online.liveJoined"),
    ...(row.locked ? { lock: t("room.lock.badge") } : {}),
    actionLabel: t(
      row.action === "watch" ? "online.liveWatch" : row.action === "join" ? "online.liveJoin" : "online.liveRejoin",
    ),
    target: row.target,
    server: row.server && { id: row.server, label: liveServerWord(row.server) },
    disabled: busy,
  };
}

/** A LAN room, worded like a public Live now row. Its key holds the server: the same code can be on two. */
function lanRowModel(room: LanRoom, busy: boolean): OnlineLiveRowModel {
  const action = liveActionFor(room);
  return {
    key: `lan:${room.code}:${action}:${room.url}`,
    badge: ([...room.host][0] ?? "?").toUpperCase(),
    title: room.name ?? room.scenario ?? t("online.livePublic", { host: room.host }),
    ...(room.locked ? { lock: t("room.lock.badge") } : {}),
    detail: liveDetailOf({
      host: room.host,
      players: room.seatsTaken,
      seatsTotal: room.seatsTotal,
      started: room.started,
      action,
    }),
    actionLabel: t(action === "watch" ? "online.liveWatch" : "online.liveJoin"),
    target: room.code,
    url: room.url,
    disabled: busy,
  };
}

function seatModel(code: string | null): OnlineSeatModel | null {
  return code
    ? {
        heading: t("seatMove.online.title", { code }),
        detail: t("seatMove.online.detail"),
        label: t("seatMove.continue"),
        target: code,
      }
    : null;
}

export function buildOnlineModel(input: OnlineModelInput): OnlinePageModel {
  const { size, glyphs, busy: busyKind, code, live } = input;
  const frame = campaignFrameOf(size);
  const { width, height, phone, formFactor } = frame;
  const busy = busyKind !== null;
  const mixed = mixesLiveServers();
  const name = onlineName();
  const recent = mixed ? recentRoomsOfBoth() : recentRooms();
  const seat = seatOfferRoom(recent);
  // The card stands for its room's row. It is an official room: the same code on a self-hosted server is another one.
  const notTheSeat = (room: RecentListEntry | LiveListEntry) => room.code !== seat || room.server === "custom";
  const back = phone ? "◂" : `◂ ${t("online.back")}`;
  const title = t("online.title");
  const backGlyph = phone ? null : hintGlyphOf(glyphs.glyph("back", ["cancel"], "ink", 44));
  const rows = liveRowsOf(recent.filter(notTheSeat), live.filter(notTheSeat)).map((row) => liveRowModel(row, busy));
  // With nothing listed, Live now says it in its own place.
  const locked = input.locked && rows.length > 0 ? `${t("room.locked")} ${t("online.liveLockedBody")}` : null;
  return {
    layout: formFactor === "desktop" || formFactor === "tabletLandscape" ? "split" : "stacked",
    phone,
    backdrop: backdropUrl(width, height),
    bar: { title, backLabel: back, backGlyph },
    seat: seatModel(seat),
    name: {
      label: name ? t("online.playingAs", { name }) : t("online.nameTitle"),
      changeLabel: name ? t("online.change") : t("online.nameSettingNone"),
    },
    server: {
      label: t("online.roomServerLine", {
        server: roomServerHostOf(roomServerSetting()) || t("online.roomServerOfficial"),
      }),
      changeLabel: t("online.roomServerChange"),
    },
    host: {
      detail: t("online.hostDetail"),
      label: busyKind === "host" ? t("online.connecting") : t("online.host"),
      lan: canHostLan()
        ? {
            detail: t("online.lanHostDetail"),
            label: busyKind === "host-lan" ? t("online.connecting") : t("online.lanHost"),
          }
        : null,
    },
    join: {
      detail: t("online.joinDetail"),
      code,
      placeholder: t("online.codePlaceholder"),
      goLabel: busyKind === "join" ? "…" : t("online.joinGo"),
    },
    lanSupport: t("online.lanSupport"),
    busy,
    message: busy ? t("online.connecting") : (input.message ?? locked),
    elsewhere: !busy && input.elsewhere ? t("online.roomServerElsewhere") : null,
    lan: canFindLan()
      ? {
          heading: t("online.lan").toUpperCase(),
          rows: input.lanAsk ? [] : (input.lan ?? []).map((room) => lanRowModel(room, busy)),
          emptyTitle: t("online.lanEmpty"),
          emptyBody: t("online.lanEmptyBody"),
          ping: null,
          both: null,
          look: input.lanAsk ? { body: t("online.lanLookBody"), label: t("online.lanLook"), disabled: busy } : null,
        }
      : null,
    live: {
      heading: t("online.live").toUpperCase(),
      rows,
      emptyTitle: t(input.locked ? "room.locked" : "online.liveEmpty"),
      emptyBody: t(input.locked ? "online.liveLockedBody" : "online.liveEmptyBody"),
      ping: livePingsText(input.pings ?? []),
      both: canMixLiveServers()
        ? { label: `${mixed ? "✓ " : ""}${t("online.liveBoth")}`, on: mixed, disabled: busy }
        : null,
    },
  };
}
