/**
 * What Play online shows, as the page element's model: the bar (with the dark mode tab's clearance), the name row, the
 * Host and Join blocks, the message line and the "Live now" rows. Pure of the scene's state: the scene passes in what is
 * typed, what is busy and the public rooms last fetched.
 */
import type { LiveRoomEntry } from "@mc/sync-worker/room-protocol";
import type { ControlGlyphs } from "../../dom/control-glyphs.js";
import { hintGlyphOf } from "../../dom/hint-glyph.js";
import { t } from "../../i18n/translate.js";
import { onlineName } from "../../platform/room.js";
import { recentRooms } from "../../platform/recent-rooms.js";
import { backdropUrl } from "../../ui/art-backdrop.js";
import { campaignFrameOf } from "../../ui/campaign-chrome.js";
import { seatOfferRoom } from "./online-seat-offer.js";
import { liveRowKey, liveRowsOf, type LiveRow } from "../../view/online-model.js";
import { livePingText } from "../../view/connection-ping.js";
import type { OnlineSeatModel } from "../../components/online/mc-online-seat/mc-online-seat.types.js";
import type { OnlineLiveRowModel } from "../../components/online/mc-online-live/mc-online-live.types.js";
import type { OnlinePageModel } from "../../views/online/mc-online-page/mc-online-page.types.js";

export type OnlineBusy = null | "host" | "join";

export interface OnlineModelInput {
  /** The page's box in pixels. */
  readonly size: { readonly width: number; readonly height: number };
  readonly glyphs: ControlGlyphs;
  readonly busy: OnlineBusy;
  /** The code field's accepted text. */
  readonly code: string;
  /** Why the last try did not open a room, or null. */
  readonly message: string | null;
  readonly live: readonly LiveRoomEntry[];
  /** The Live now socket's ping to the service (#1419), or null while it is down. */
  readonly ping?: number | null;
}

/** A public row's second line: the host, how many seats are taken, and whether the game is on. */
export function liveDetailOf(row: LiveRow): string {
  return [
    row.host ?? "",
    t("online.liveSeats", { taken: row.players ?? 0, total: row.seatsTotal ?? 0 }),
    row.started ? t("online.liveStarted") : "",
  ]
    .filter((part) => part !== "")
    .join(" · ");
}

function liveRowModel(row: LiveRow, busy: boolean): OnlineLiveRowModel {
  const isLive = row.kind === "live";
  return {
    key: liveRowKey(row),
    badge: isLive
      ? ([...(row.host ?? "")][0] ?? "?").toUpperCase()
      : t(row.kind === "hosted" ? "online.liveBadgeHosted" : "online.liveBadgeJoined"),
    title: isLive ? (row.scenario ?? t("online.livePublic", { host: row.host ?? "" })) : row.title,
    detail: isLive ? liveDetailOf(row) : t(row.kind === "hosted" ? "online.liveHosted" : "online.liveJoined"),
    actionLabel: t(
      row.action === "watch" ? "online.liveWatch" : row.action === "join" ? "online.liveJoin" : "online.liveRejoin",
    ),
    target: row.target,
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
  const name = onlineName();
  const recent = recentRooms();
  const seat = seatOfferRoom(recent);
  const back = phone ? "◂" : `◂ ${t("online.back")}`;
  const title = t("online.title");
  const backGlyph = phone ? null : hintGlyphOf(glyphs.glyph("back", ["cancel"], "ink", 44));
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
    host: { detail: t("online.hostDetail"), label: busyKind === "host" ? t("online.connecting") : t("online.host") },
    join: {
      detail: t("online.joinDetail"),
      code,
      placeholder: t("online.codePlaceholder"),
      goLabel: busyKind === "join" ? "…" : t("online.joinGo"),
    },
    busy,
    message: busy ? t("online.connecting") : input.message,
    live: {
      heading: t("online.live").toUpperCase(),
      rows: liveRowsOf(
        recent.filter((room) => room.code !== seat),
        live.filter((room) => room.code !== seat),
      ).map((row) => liveRowModel(row, busy)),
      emptyTitle: t("online.liveEmpty"),
      emptyBody: t("online.liveEmptyBody"),
      ping: input.ping == null ? null : livePingText(input.ping),
    },
  };
}
