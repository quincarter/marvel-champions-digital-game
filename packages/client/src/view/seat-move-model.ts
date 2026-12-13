/**
 * What the screens say about moving the player's own seat between their devices (#886, docs/seat-moves.md), as plain words
 * and rules over `RoomState.seatMove`: the lobby's banner and settings group, Pause's button, the board's sheet
 * (`scenes/seat-move.ts`) and Play online's "You have a seat in room ABC123". Nothing here decides who holds a seat.
 */
import type { MessageKey } from "../i18n/translate.js";
import { t } from "../i18n/translate.js";
import { heroesOfSeats } from "../live/seat-heroes.js";
import type { RoomState, SeatMoveProblem } from "../live/room-state.js";
import { deviceText } from "./room-lobby-model.js";

/** What `scenes/seat-move.ts` opens as: the code this device shows, what happened to the player's seat, or (`lan`) the room code and a QR code of a LAN room's link (#956). */
export type SeatMoveSheet = "code" | "notice" | "lan";

type MoveRoom = Pick<RoomState, "roomId" | "role" | "mySeats" | "seatMove">;

const CLAIM_PROBLEMS: Partial<Record<SeatMoveProblem["reason"], MessageKey>> = {
  "bad-code": "seatMove.problem.code",
  claimed: "seatMove.problem.claimed",
  none: "seatMove.problem.none",
  mods: "seatMove.problem.mods",
  unsupported: "seatMove.problem.unsupported",
  "build-mismatch": "seatMove.problem.build",
  "multi-seat": "seatMove.problem.multi",
  "other-table": "seatMove.problem.otherTable",
  "other-team": "seatMove.problem.otherTeam",
  "handing-over": "seatMove.problem.handing",
  "rate-limited": "seatMove.problem.rate",
  "not-saved": "seatMove.problem.notSaved",
  "not-kept": "seatMove.problem.notKept",
};

/** Why the seat did not move, or no code came, in the player's words. */
export function seatMoveProblemText(problem: SeatMoveProblem): string {
  if (problem.what === "code")
    return t(problem.reason === "rate-limited" ? "seatMove.problem.rate" : "seatMove.problem.noCode");
  return t(CLAIM_PROBLEMS[problem.reason] ?? "seatMove.problem.failed");
}

/** This device holds a seat it can hand to another one: "Move to another device" is offered. */
export const canMoveSeat = (room: MoveRoom): boolean =>
  room.role !== "none" && room.seatMove.available && room.mySeats.length > 0;

/** The player's seat is on another of their devices and this one could take it: "Continue here" is offered. */
export const canContinueSeat = (room: MoveRoom): boolean =>
  room.role !== "none" && room.mySeats.length === 0 && room.seatMove.elsewhere !== null;

export interface SeatMoveNotice {
  readonly kind: "moving" | "problem" | "moved" | "elsewhere";
  readonly heading: string;
  readonly detail: string | null;
  /** "Continue here" or "Take it back": `claimSeats()`. Null when only the other device's code could do it. */
  readonly claim: string | null;
}

/** What to tell this device about the player's seat on another one, or null when there is nothing to say. */
export function seatMoveNotice(room: MoveRoom): SeatMoveNotice | null {
  const { seatMove } = room;
  if (room.role === "none") return null;
  if (seatMove.claiming) return { kind: "moving", heading: t("seatMove.claiming"), detail: null, claim: null };
  const { problem, moved, elsewhere } = seatMove;
  if (problem?.what === "claim") {
    const again = elsewhere !== null && problem.reason !== "mods" && problem.reason !== "build-mismatch";
    return {
      kind: "problem",
      heading: seatMoveProblemText(problem),
      detail: null,
      claim: again ? t("seatMove.continue") : null,
    };
  }
  if (moved) {
    const device = deviceText(moved.device);
    return {
      kind: "moved",
      heading: device ? t("seatMove.moved", { device }) : t("seatMove.movedNoDevice"),
      // A host's own hero can move while the game stays hosted here (#884's Hand over moves that).
      detail: t(
        room.role === "host" ? "seatMove.movedHost" : elsewhere ? "seatMove.movedDetail" : "seatMove.movedByCode",
      ),
      claim: elsewhere ? t("seatMove.takeBack") : null,
    };
  }
  if (seatMove.lost && !elsewhere) {
    return {
      kind: "moved",
      heading: t("seatMove.lost"),
      detail: t(room.role === "host" ? "seatMove.movedHost" : "seatMove.lostDetail"),
      claim: null,
    };
  }
  if (elsewhere) {
    const device = deviceText(elsewhere.device);
    return {
      kind: "elsewhere",
      heading: device ? t("seatMove.elsewhere", { device }) : t("seatMove.elsewhereNoDevice"),
      detail: t("seatMove.elsewhereDetail"),
      claim: t("seatMove.continue"),
    };
  }
  return null;
}

/**
 * Names the notice a sheet was opened for, so the board opens one once and not on every room message; null while there is
 * none. A claim under way has none of its own: the sheet that asked is still up.
 */
export function seatMoveNoticeKey(room: MoveRoom): string | null {
  const { seatMove, roomId } = room;
  if (room.role === "none" || seatMove.claiming) return null;
  if (seatMove.problem?.what === "claim") return `${roomId}:problem:${seatMove.problem.seq}`;
  if (seatMove.moved) return `${roomId}:moved:${seatMove.moved.seats.join()}`;
  if (seatMove.elsewhere) return `${roomId}:elsewhere:${seatMove.elsewhere.seats.join()}`;
  if (seatMove.lost) return `${roomId}:lost:${seatMove.lost.join()}`;
  return null;
}

/**
 * Whether the board opens its sheet for the notice `key` after `shown`. Not for what stands behind a refusal the player
 * has just closed: that is in Pause, not in a second sheet.
 */
export const seatNoticeOpens = (shown: string | null, key: string | null): boolean =>
  key !== null && (shown?.includes(":problem:") !== true || key.includes(":problem:"));

/**
 * Whether a guest's board shows the wrong view of the room's game: a watch while the device now has a hero to play (its
 * seat came here, or the host gave it one), or a seat's view after another device took that seat.
 */
export function boardMustFollowSeat(
  room: Pick<RoomState, "role" | "started" | "gameOver" | "seats" | "mySeats" | "seatMove">,
  view: "seat" | "watch",
): boolean {
  if (room.role !== "guest" || !room.started || room.gameOver) return false;
  return view === "watch"
    ? heroesOfSeats(room).length > 0
    : room.mySeats.length === 0 &&
        room.seats.length > 0 &&
        // (`elsewhere` or `lost` alone: this device was off the air when its seat went, and never got the word itself.)
        (room.seatMove.moved !== null || room.seatMove.elsewhere !== null || room.seatMove.lost !== null);
}

/** What `SCENES.seatMove` is launched with. */
export interface SeatMoveSheetData {
  readonly sheet: SeatMoveSheet;
}
