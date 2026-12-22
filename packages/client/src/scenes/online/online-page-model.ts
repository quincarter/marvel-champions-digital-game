/**
 * What Play online shows, as the page element's model: the bar (with the dark mode tab's clearance), the name row, the
 * Host and Join blocks, the message line and the "Live now" rows. Pure of the scene's state: the scene passes in what is
 * typed, what is busy and the public rooms last fetched.
 */
import type { ControlGlyphs } from "../../dom/control-glyphs.js";
import { hintGlyphOf } from "../../dom/hint-glyph.js";
import { t } from "../../i18n/translate.js";
import { canFindLan, canHostLan } from "../../platform/lan-support.js";
import type { HomeServer, LanRoom } from "../../platform/lan.js";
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
import type { RoomBuild } from "@mc/sync-worker/room-protocol";
import {
  DEFAULT_LIVE_FILTERS,
  activeLiveFilters,
  filterLive,
  liveLanguagesOf,
  type LiveFilters,
} from "../../view/live-filters.js";
import {
  hiddenRoomPlace,
  isLiveHidden,
  NOTHING_HIDDEN,
  onSelfHostedServer,
  type LiveHidden,
} from "../../platform/live-hidden.js";
import type {
  OnlineLiveChipGroup,
  OnlineLiveFiltersModel,
  OnlineLiveMenuItem,
} from "../../components/online/mc-online-live/mc-online-live.types.js";
import { DEFAULT_QUICK_PICKS, type QuickPicks } from "./quick-match.js";
import { quickModelOf } from "./online-quick-model.js";
import { CARD_LANGUAGE_NAMES } from "../../art/card-language.js";
import type { MessageKey } from "../../i18n/translate.js";

export type OnlineBusy = null | "host" | "host-lan" | "join" | "quick";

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
  /** The self-hosted room servers found on this network (#1454), listed with them. */
  readonly homeServers?: readonly HomeServer[];
  /** The player has not let the app use their network: the LAN list offers to look instead. */
  readonly lanAsk?: boolean;
  /** The self-hosted server wants its password: its rooms can't be listed. */
  readonly locked?: boolean;
  /** Live now's search and filters (#1598); the defaults when absent. */
  readonly filters?: LiveFilters;
  /** The filter chips are open. */
  readonly filtersOpen?: boolean;
  /** The rooms and hosts the player hid (#1598). */
  readonly hidden?: LiveHidden;
  /** The key of the row whose "⋯" menu is open (#1598). */
  readonly menu?: string | null;
  /** This device's build, for "Same build" (#1598). */
  readonly build?: RoomBuild;
  /** Quick match (#1599): the panel is open, its picks and the scenario search. */
  readonly quickOpen?: boolean;
  readonly quick?: QuickPicks;
  readonly quickQuery?: string;
}

/**
 * A public row's menu (#1598): hide or show the room, hide or show its host's rooms, report it. Report is for the
 * official service's rooms: a self-hosted server's rooms are its own host's to look after, and its `hostId` is untrusted,
 * so it gets no host items.
 */
function liveMenuOf(row: LiveRow, key: string, hidden: LiveHidden): OnlineLiveMenuItem[] {
  const { serverHost } = hidden;
  const selfHosted = onSelfHostedServer(row.server, serverHost);
  const hostId = selfHosted ? undefined : row.hostId;
  const place = hiddenRoomPlace({ code: row.target, server: row.server }, serverHost);
  const base = { type: "live-menu" as const, target: row.target, place, ...(row.server ? { server: row.server } : {}) };
  const item = (id: OnlineLiveMenuItem["id"], label: string): OnlineLiveMenuItem => ({
    id,
    key: `${key}:menu:${id}`,
    label,
    action: { ...base, action: id, ...(hostId ? { hostId } : {}) },
  });
  if (row.hidden) {
    // Show only what is hidden: a room can be hidden by itself, by its host, or both.
    return [
      ...(hidden.rooms.has(place) ? [item("show-room", t("online.liveMenu.show"))] : []),
      ...(hostId && hidden.hosts.has(hostId)
        ? [item("show-host", t("online.liveMenu.showHost", { host: row.host ?? "" }))]
        : []),
    ];
  }
  return [
    item("hide-room", t("online.liveMenu.hide")),
    ...(hostId ? [item("hide-host", t("online.liveMenu.hideHost", { host: row.host ?? "" }))] : []),
    ...(selfHosted ? [] : [item("report", t("online.liveMenu.report"))]),
  ];
}

const KIND_WORDS: Record<NonNullable<LiveRow["roomKind"]>, MessageKey> = {
  campaign: "room.modes.campaign.title",
  epic: "epic.mode.epic",
  competitive: "comp.mode.competitive",
};

/** The difficulty, mode and language a public listing says, for its detail line (#1598). */
function liveTagsOf(row: LiveRow): string[] {
  return [
    row.roomKind ? t(KIND_WORDS[row.roomKind]) : "",
    row.difficulty ? t(`room.table.difficulty.${row.difficulty}`) : "",
    row.lang ? languageName(row.lang) : "",
  ].filter(Boolean);
}

const languageName = (lang: string): string =>
  (CARD_LANGUAGE_NAMES as Readonly<Record<string, string>>)[lang] ?? lang.toUpperCase();

function liveRowModel(row: LiveRow, busy: boolean, hidden: LiveHidden, menu: string | null): OnlineLiveRowModel {
  const isLive = row.kind === "live";
  const key = liveRowKey(row);
  return {
    key: liveRowKey(row),
    badge: isLive
      ? ([...(row.host ?? "")][0] ?? "?").toUpperCase()
      : t(row.kind === "hosted" ? "online.liveBadgeHosted" : "online.liveBadgeJoined"),
    title: isLive ? (row.name ?? row.scenario ?? t("online.livePublic", { host: row.host ?? "" })) : row.title,
    detail: isLive
      ? // The lock is the stamp, unless the server's badge has it: then the word goes in the line.
        [liveDetailOf(row), ...liveTagsOf(row), row.locked && row.server ? t("room.lock.badge") : ""]
          .filter(Boolean)
          .join(" · ")
      : t(row.kind === "hosted" ? "online.liveHosted" : "online.liveJoined"),
    ...(row.locked ? { lock: t("room.lock.badge") } : {}),
    actionLabel: t(
      row.action === "watch" ? "online.liveWatch" : row.action === "join" ? "online.liveJoin" : "online.liveRejoin",
    ),
    target: row.target,
    server: row.server && { id: row.server, label: liveServerWord(row.server) },
    disabled: busy,
    ...(isLive
      ? {
          menu: liveMenuOf(row, key, hidden),
          ...(menu === key ? { open: true } : {}),
          ...(row.hidden ? { hidden: true } : {}),
        }
      : {}),
  };
}

/** One pick-one chip group: "Any" first, then each value; the picked one is selected. */
function pickGroup<K extends "difficulty" | "kind" | "lang">(
  id: K,
  label: string,
  current: string | null,
  values: readonly { readonly value: string; readonly label: string }[],
): OnlineLiveChipGroup {
  const chip = (value: string | null, word: string) => ({
    key: `live-filter:${id}:${value ?? "any"}`,
    label: word,
    selected: current === value,
    action: { type: "live-filter" as const, patch: { [id]: value } },
  });
  return { id, label, chips: [chip(null, t("online.liveFilter.any")), ...values.map((v) => chip(v.value, v.label))] };
}

/** Live now's search box and filter chips (#1598). `shown`/`all`: rooms after and before the filters. */
export function liveFiltersModel(
  f: LiveFilters,
  open: boolean,
  live: readonly LiveListEntry[],
  hiddenCount: number,
  narrowedOut: number,
): OnlineLiveFiltersModel {
  const active = activeLiveFilters(f);
  const toggle = (key: "seatsFree" | "notStarted" | "sameBuild" | "showHidden", word: string) => ({
    key: `live-filter:toggles:${key}`,
    label: word,
    selected: f[key],
    action: { type: "live-filter" as const, patch: { [key]: !f[key] } },
  });
  const langs = liveLanguagesOf(live);
  if (f.lang && !langs.includes(f.lang)) langs.push(f.lang);
  return {
    query: f.query,
    placeholder: t("online.liveFilter.search"),
    toggle: {
      label: active > 0 ? t("online.liveFilter.buttonCount", { count: active }) : t("online.liveFilter.button"),
      open,
      action: { type: "live-filters-open" },
    },
    groups: open
      ? [
          {
            id: "toggles",
            label: null,
            chips: [
              toggle("seatsFree", t("online.liveFilter.seatsFree")),
              toggle("notStarted", t("online.liveFilter.notStarted")),
              toggle("sameBuild", t("online.liveFilter.sameBuild")),
              ...(hiddenCount > 0 || f.showHidden
                ? [toggle("showHidden", t("online.liveFilter.showHidden", { count: hiddenCount }))]
                : []),
            ],
          },
          pickGroup("difficulty", t("online.liveFilter.difficulty"), f.difficulty, [
            { value: "standard", label: t("room.table.difficulty.standard") },
            { value: "expert", label: t("room.table.difficulty.expert") },
            { value: "extreme", label: t("room.table.difficulty.extreme") },
          ]),
          pickGroup("kind", t("online.liveFilter.mode"), f.kind, [
            { value: "standard", label: t("online.liveFilter.standard") },
            { value: "campaign", label: t("room.modes.campaign.title") },
            { value: "epic", label: t("epic.mode.epic") },
            { value: "competitive", label: t("comp.mode.competitive") },
          ]),
          ...(langs.length > 0
            ? [
                pickGroup(
                  "lang",
                  t("online.liveFilter.language"),
                  f.lang,
                  langs.map((lang) => ({ value: lang, label: languageName(lang) })),
                ),
              ]
            : []),
        ]
      : [],
    clear: active > 0 ? { label: t("online.liveFilter.clear"), action: { type: "live-clear" } } : null,
    note:
      narrowedOut > 0
        ? t(narrowedOut === 1 ? "online.liveFilter.noteOne" : "online.liveFilter.note", { count: narrowedOut })
        : null,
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

/** A self-hosted room server on this network (#1454): no room, but where rooms can be once the player uses it. */
function homeServerRowModel({ name, url }: HomeServer, busy: boolean): OnlineLiveRowModel {
  return {
    key: `lan-server:${url}`,
    badge: ([...name][0] ?? "?").toUpperCase(),
    title: name,
    detail: t("online.homeServer"),
    actionLabel: t("online.homeServerUse"),
    target: url,
    action: { type: "lan-server", url },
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
  const filters = input.filters ?? DEFAULT_LIVE_FILTERS;
  const hidden = input.hidden ?? NOTHING_HIDDEN;
  const publicRooms = live.filter(notTheSeat);
  const shown = filterLive(publicRooms, filters, { build: input.build, hidden });
  const hiddenCount = publicRooms.filter((entry) => isLiveHidden(entry, hidden)).length;
  // Rooms the filters (not the player's hiding) keep out of the list, for the note over it.
  const narrowedOut = filters.showHidden
    ? publicRooms.length - shown.length
    : publicRooms.length - hiddenCount - shown.length;
  const rows = liveRowsOf(recent.filter(notTheSeat), shown, (entry) => isLiveHidden(entry, hidden)).map((row) =>
    liveRowModel(row, busy, hidden, input.menu ?? null),
  );
  // Everything public was hidden by the player: say so, and offer to show it.
  const allHidden = rows.length === 0 && !input.locked && !filters.showHidden && hiddenCount > 0 && narrowedOut === 0;
  // The server in use already has its rooms in Live now. One saved by a host name can't be told from its addresses.
  const homeServers = (input.homeServers ?? []).filter(({ urls }) => !urls.includes(roomServerSetting()));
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
    quick: quickModelOf({
      open: input.quickOpen === true,
      busy,
      looking: busyKind === "quick",
      picks: input.quick ?? DEFAULT_QUICK_PICKS,
      query: input.quickQuery ?? "",
    }),
    lanSupport: t("online.lanSupport"),
    busy,
    // Quick match says what it is doing in its own block.
    message: busy ? (busyKind === "quick" ? null : t("online.connecting")) : (input.message ?? locked),
    elsewhere: !busy && input.elsewhere ? t("online.roomServerElsewhere") : null,
    lan: canFindLan()
      ? {
          heading: t("online.lan").toUpperCase(),
          rows: input.lanAsk
            ? []
            : [
                ...(input.lan ?? []).map((room) => lanRowModel(room, busy)),
                ...homeServers.map((server) => homeServerRowModel(server, busy)),
              ],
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
      emptyTitle: t(input.locked ? "room.locked" : allHidden ? "online.liveFilter.emptyHidden" : "online.liveEmpty"),
      emptyBody: t(
        input.locked
          ? "online.liveLockedBody"
          : allHidden
            ? "online.liveFilter.emptyHiddenBody"
            : "online.liveEmptyBody",
      ),
      ...(allHidden
        ? {
            emptyAction: {
              label: t("online.liveFilter.showHidden", { count: hiddenCount }),
              action: { type: "live-filter" as const, patch: { showHidden: true } },
            },
          }
        : {}),
      ping: livePingsText(input.pings ?? []),
      moreLabel: t("online.liveMenu.open"),
      // Over the public rooms only: a server that wants its password lists none to filter.
      filters: input.locked
        ? null
        : liveFiltersModel(filters, input.filtersOpen === true, publicRooms, hiddenCount, narrowedOut),
      both: canMixLiveServers()
        ? { label: `${mixed ? "✓ " : ""}${t("online.liveBoth")}`, on: mixed, disabled: busy }
        : null,
    },
  };
}
