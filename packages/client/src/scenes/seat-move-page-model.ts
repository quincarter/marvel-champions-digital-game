/**
 * What the seat-move sheet (`scenes/seat-move.ts`, #886) shows for a room, as plain data: the code this device shows, or
 * the notice about the player's seat. Pure: the scene supplies the room, the clock and what the device knows of itself,
 * and sets the glyphs. The words and rules are `view/seat-move-model.ts`'s.
 */
import { encode } from "uqr";
import type { PopupButton } from "@mc/ui";
import { t } from "../i18n/translate.js";
import { isLanRoom } from "../view/lan-room.js";
import { shareableJoinLink } from "../live/join-link.js";
import type { RoomState } from "../live/room-state.js";
import type {
  SeatMoveCodeView,
  SeatMoveDialogModel,
} from "../views/online/mc-seat-move-dialog/mc-seat-move-dialog.types.js";
import { canMoveSeat, seatMoveNotice, seatMoveProblemText, type SeatMoveSheet } from "../view/seat-move-model.js";

/** How the last "Copy link" went. */
export type CopyState = "idle" | "copied" | "failed";

export interface SeatMovePageInput {
  readonly sheet: SeatMoveSheet;
  readonly room: RoomState;
  readonly now: number;
  /** This device is on a sync identity and the room is on the sync service, so the other device can just continue. */
  readonly synced: boolean;
  /** The official room server: the link says which server the room is on (#1456). */
  readonly official: string | null;
  readonly copy: CopyState;
  /** A code was shown on this sheet before: none now means it ran out. */
  readonly hadCode: boolean;
}

export type SeatMovePage =
  | { readonly kind: "close" }
  | {
      readonly kind: "page";
      readonly sheet: SeatMoveSheet;
      /** The sheet has no live code and none is on its way: ask the room for one. */
      readonly needsCode: boolean;
      /** The notice is a refused claim: leaving the sheet dismisses it. */
      readonly dismissOnLeave: boolean;
      readonly model: Omit<SeatMoveDialogModel, "glyphs">;
    };

/** The link's QR modules, one string of "1" (dark) and "0" per row (`mc-qr-code`). */
export const qrRowsOf = (link: string): string[] =>
  encode(link, { ecc: "M", border: 0 }).data.map((row) => row.map((dark) => (dark ? "1" : "0")).join(""));

const button = (key: string, label: string, kind: PopupButton["kind"]): PopupButton => ({ key, label, kind });

const COPY_LABEL: Record<CopyState, "seatMove.code.copy" | "seatMove.code.copied" | "seatMove.code.copyFailed"> = {
  idle: "seatMove.code.copy",
  copied: "seatMove.code.copied",
  failed: "seatMove.code.copyFailed",
};

/** The link that brings the seat to the other device, or null while there is no code. */
export const seatMoveLinkOf = (room: RoomState, official: string | null): string | null =>
  room.seatMove.code && shareableJoinLink(room.seatMove.code.link, room.server, official);

function codeView(room: RoomState, link: string, code: string, until: number): SeatMoveCodeView | null {
  return {
    text: room.code ? `${room.code}-${code}` : code,
    qr: room.roomId === null ? null : qrRowsOf(link),
    qrLabel: t("seatMove.code.qr"),
    until,
    left: (time) => t("seatMove.code.left", { time }),
    expired: t("seatMove.code.expired"),
  };
}

function codePage(input: SeatMovePageInput): SeatMovePage {
  const { room, now } = input;
  const { code, problem } = room.seatMove;
  const live = code !== null && code.until > now;
  const codeProblem = problem?.what === "code" ? problem : null;
  const link = seatMoveLinkOf(room, input.official);
  const view = code && link ? codeView(room, link, code.code, code.until) : null;
  const gone = !live && (code !== null || input.hadCode);
  const status = codeProblem
    ? { text: seatMoveProblemText(codeProblem), problem: true }
    : view === null
      ? gone
        ? { text: t("seatMove.code.expired"), problem: true }
        : { text: t("seatMove.code.asking"), problem: false }
      : null;
  const buttons: PopupButton[] = [];
  if (view && live) buttons.push(button("copy", t(COPY_LABEL[input.copy]), "primary"));
  if (view || gone || codeProblem)
    buttons.push(button("again", t("seatMove.code.again"), live ? "secondary" : "primary"));
  buttons.push(button("close", t("seatMove.close"), "secondary"));
  return {
    kind: "page",
    sheet: "code",
    needsCode: !live && !gone && !codeProblem,
    dismissOnLeave: codeProblem !== null,
    model: {
      title: t("seatMove.code.title"),
      headline: null,
      lines: [t("seatMove.code.body")],
      code: view,
      status,
      privateNote: view ? t("seatMove.code.private") : null,
      syncedNote: view && input.synced ? t("seatMove.code.synced") : null,
      buttons,
    },
  };
}

function noticePage(input: SeatMovePageInput): SeatMovePage {
  const notice = seatMoveNotice(input.room);
  if (!notice) return { kind: "close" };
  const buttons: PopupButton[] = [];
  if (notice.claim) buttons.push(button("claim", notice.claim, "primary"));
  const watch = notice.kind === "moved" || notice.kind === "elsewhere";
  buttons.push(button(watch ? "watch" : "close", t(watch ? "seatMove.watch" : "seatMove.close"), "secondary"));
  return {
    kind: "page",
    sheet: "notice",
    needsCode: false,
    dismissOnLeave: notice.kind === "problem",
    model: {
      title: t("seatMove.heading"),
      headline: notice.heading,
      lines: notice.detail ? [notice.detail] : [],
      code: null,
      status: null,
      privateNote: null,
      syncedNote: null,
      buttons,
    },
  };
}

/** A LAN room's sheet: its code and a QR code of the link Copy link copies; it closes with the room (#956). */
function lanPage(input: SeatMovePageInput): SeatMovePage {
  const { room } = input;
  if (!isLanRoom(room) || room.connection === "ended" || room.link === null || room.code === null)
    return { kind: "close" };
  const link = shareableJoinLink(room.link, room.server, input.official);
  return {
    kind: "page",
    sheet: "lan",
    needsCode: false,
    dismissOnLeave: false,
    model: {
      title: t("room.lanQr.title"),
      headline: null,
      lines: [t("room.lanQr.body")],
      code: {
        text: room.code,
        qr: qrRowsOf(link),
        qrLabel: t("room.lanQr.alt"),
        until: null,
        left: () => "",
        expired: "",
      },
      status: null,
      privateNote: null,
      syncedNote: null,
      buttons: [button("close", t("seatMove.close"), "secondary")],
    },
  };
}

/**
 * The sheet for the room now. A code sheet whose seat has moved becomes the notice, or closes when there is none; a notice
 * with nothing left to say closes. A reconnect is no move: the code stays up until the room has shown where the seat is.
 */
export function seatMovePageOf(input: SeatMovePageInput): SeatMovePage {
  if (input.sheet === "lan") return lanPage(input);
  if (input.sheet === "code" && (canMoveSeat(input.room) || input.room.seatMove.settling.length > 0))
    return codePage(input);
  return noticePage(input);
}
