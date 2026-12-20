/** The header's, the tabs' and the footer's models. */
import type {
  LobbyFooterModel,
  LobbyHeaderModel,
  LobbyPanelId,
  LobbyTabsModel,
  ControlGlyph,
} from "../../components/room-lobby/room-lobby.types.js";
import { LOBBY_STOP } from "../../components/room-lobby/room-lobby.stops.js";
import { t } from "../../i18n/translate.js";
import { activityDots, hostActivityWords } from "../../view/room-host-activity.js";
import {
  codeShown,
  connectionWords,
  myPingText,
  participantRows,
  roomTitleOf,
  wordsText,
  chatOn,
} from "../../view/room-lobby-model.js";
import { appSession } from "../../session.js";
import { isLanRoom, lanRoomReachable } from "../../view/lan-room.js";
import { setListed } from "./lobby-listing.js";
import { button, keyed, type ModelCtx } from "./lobby-buttons.js";
import { readyButtonModel, readyFooterWords } from "./lobby-ready.js";
import type { LobbyTable } from "./lobby-table.js";

/** The narrowest lobby header that fits the host's Live now toggle beside the code and Copy link. */
export const LISTED_HEADER_MIN_WIDTH = 600;

export function headerModel(
  ctx: ModelCtx,
  back: ControlGlyph | null,
  listedInHeader: boolean,
  hidden: boolean,
): LobbyHeaderModel {
  const { st } = ctx;
  const room = st.room;
  const settings = room.settings;
  const connection = connectionWords(room);
  // A server that does not list rooms (#1454) shows the switch off and fixed, whatever the room's own setting says.
  const serverOff = room.liveListOff;
  const on = settings?.listed === true && !serverOff;
  const lan = isLanRoom(room);
  return {
    title: t("room.title"),
    backLabel: ctx.phone ? "◂" : `◂ ${t("room.leave").toUpperCase()}`,
    backName: t("room.leave"),
    backGlyph: back,
    role: t(participantRows(room).find((p) => p.me)?.roleKey ?? "room.role.watcher"),
    eyebrow: t("room.title").toUpperCase(),
    code: codeShown(room.code),
    ...(roomTitleOf(room) ? { roomName: roomTitleOf(room)! } : {}),
    ...(room.roomHasPassword ? { lock: t("room.lock.badge") } : {}),
    copy: button(
      LOBBY_STOP.copy,
      st.linkCopied ? t("room.linkCopied") : t("room.copyLink"),
      "onInk",
      { type: "copy-link" },
      { enabled: room.link !== null && room.connection !== "ended" },
    ),
    // The host's "List this room in Live now", up top beside Copy link where it is seen (Quin, 2026-11-23).
    listed:
      listedInHeader && settings && !lan
        ? keyed(
            ctx,
            "setting",
            LOBBY_STOP.listed,
            t(on ? "room.listed.headerOn" : "room.listed.headerOff"),
            "onInk",
            () => setListed(ctx, !on),
            {
              selected: on,
              enabled: room.connection !== "ended" && !serverOff,
              ...(serverOff ? { reason: t("room.listed.serverOff") } : {}),
            },
          )
        : null,
    // A LAN room's server lists every room to the network whatever Live now says, so there is no toggle; the QR code is how others join (#956).
    lanQr:
      lan && lanRoomReachable(room)
        ? keyed(ctx, "setting", LOBBY_STOP.lanQr, t("room.lanQr"), "onInk", () => ctx.ops.openLanQr(), {
            enabled: room.link !== null && room.connection !== "ended",
          })
        : null,
    connection: connection ? wordsText(connection) : null,
    ping: myPingText(room),
    hidden,
  };
}

/** The tab strip: a Chat tab only while chat is on, a count on it when there is news. */
export function tabsModel(
  ctx: ModelCtx,
  ids: readonly LobbyPanelId[],
  active: LobbyPanelId,
  unread: number,
): LobbyTabsModel {
  const room = ctx.st.room;
  return {
    selected: active,
    tabs: ids
      .filter((id) => id !== "chat" || chatOn(room))
      .map((id) => ({
        id,
        label:
          id === "seats" && room.epic
            ? t("epic.tab.tables")
            : id === "seats" && room.competitive
              ? t("comp.tab.teams")
              : t(`room.tab.${id}` as const),
        ...(id === "chat" && unread > 0 ? { badge: unread } : {}),
      })),
  };
}

/** Whether the footer has a button to show (a guest's is one line of words). */
export function footerHasButton(ctx: ModelCtx): boolean {
  const { st } = ctx;
  return st.isHost() || st.room.connection === "ended" || st.room.locked || st.confirmLeave;
}

export function footerModel(ctx: ModelCtx, table: LobbyTable, now: number, hidden: boolean): LobbyFooterModel {
  const { st } = ctx;
  const room = st.room;
  const base = { hidden };
  if (st.confirmLeave) {
    return {
      ...base,
      words: t("room.closeSure"),
      bold: true,
      buttons: [
        button(LOBBY_STOP.stay, t("room.stay"), "onInk", { type: "footer", action: "stay" }),
        button(LOBBY_STOP.close, t("room.closeRoom"), "primary", { type: "footer", action: "close-room" }),
      ],
    };
  }
  if (room.connection === "ended" || room.locked) {
    const words = connectionWords(room);
    return {
      ...base,
      words: words ? wordsText(words) : "",
      bold: true,
      buttons: [
        room.locked
          ? button(LOBBY_STOP.enterPassword, t("room.enterPassword"), "primary", {
              type: "footer",
              action: "enter-password",
            })
          : button(LOBBY_STOP.backTitle, t("room.backToTitle"), "primary", { type: "footer", action: "back-title" }),
      ],
    };
  }
  const note = st.note && now < st.note.until ? st.note.text : null;
  if (!st.isHost()) {
    // While the host is in a setup screen, the status bar says which, with a moving ellipsis (`view/room-host-activity.ts`).
    const activity = note === null && room.connection === "connected" ? hostActivityWords(room.hostActivity) : null;
    if (activity) {
      const words = wordsText(activity);
      const dots =
        st.activity?.words === words ? st.activity.dots : activityDots(now, appSession().settings.reducedMotion);
      st.activity = { words, dots };
      return { ...base, words: words + dots, bold: true, buttons: [] };
    }
    st.activity = null;
    return {
      ...base,
      words: note ?? t(room.settings?.campaign ? "room.campaign.guestWait" : "room.start.guestWait"),
      bold: note !== null,
      buttons: [],
    };
  }
  st.activity = null;
  const block = table.startWords();
  const resultNote = st.startResult ? wordsText(st.startResult.headline) : null;
  // The ready check's count (or, idle in Competitive, its note) goes before why Start is off; it is advice and never blocks Start.
  const ready = readyFooterWords(room);
  const readyButton = readyButtonModel(room);
  return {
    ...base,
    words: note ?? resultNote ?? [ready ?? "", block ? wordsText(block) : ""].filter((part) => part !== "").join(" · "),
    bold: note !== null || resultNote !== null,
    buttons: [
      ...(readyButton ? [readyButton] : []),
      button(
        LOBBY_STOP.start,
        st.starting ? t("room.starting") : t(room.settings?.campaign ? "room.campaign.open" : "room.start"),
        "primary",
        { type: "footer", action: "start" },
        { enabled: block === null && !st.starting, ...(block ? { reason: wordsText(block) } : {}), display: true },
      ),
    ],
  };
}
