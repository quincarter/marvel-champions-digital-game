/**
 * The Resume section of a campaign room's banner (docs/online-campaigns.md 6.4 and 6.5): the host's per-seat standing of
 * every holder's copy against the table's, why Start is blocked and how to clear it, who should host instead; a guest's
 * line for what its own copy is doing, the "no copy is kept" line and the conflict prompt. Read off `RoomState` with the
 * static, pure comparison (`live/campaign-resume-room.ts`); the copy keeper's reports (`LobbyState.keep`) come from the
 * lazy campaign room.
 */
import type {
  LobbyResumeModel,
  LobbyResumeOwnModel,
  LobbyResumeRowModel,
  LobbyResumeTone,
} from "../../components/room-lobby/room-lobby.types.js";
import { LOBBY_STOP } from "../../components/room-lobby/room-lobby.stops.js";
import { t } from "../../i18n/translate.js";
import { hostStampOf } from "../../live/campaign-host-stamp.js";
import type { CopyStanding, ResumeStatus } from "../../live/campaign-resume.js";
import { campaignSeatNumberOf } from "../../live/campaign-between-room.js";
import { resumeOfRoom } from "../../live/campaign-resume-room.js";
import type { RoomState } from "../../live/room-state.js";
import { button, type ModelCtx } from "./lobby-buttons.js";

const TONE: Record<CopyStanding, LobbyResumeTone> = {
  current: "ok",
  "catching-up": "wait",
  newer: "warn",
  diverged: "warn",
  none: "none",
  unknown: "none",
};

/** The Start-blocking keeper outcomes that mean "no copy is kept on this device" (`copyNotKept`), with their words. */
const NOT_KEPT = ["cap", "diverged", "newer", "own-run", "too-big", "failed"] as const;
type NotKept = (typeof NOT_KEPT)[number];
const isNotKept = (outcome: string): outcome is NotKept => (NOT_KEPT as readonly string[]).includes(outcome);

const nameOf = (room: Pick<RoomState, "participants">, id: string): string =>
  room.participants.find((p) => p.id === id)?.name ?? "";

const list = (names: readonly string[]): string => names.join(", ");

/** The hero a campaign seat plays: its label, else its number. */
function heroOf(room: Pick<RoomState, "seats">, seatId: string): string {
  const label = room.seats.find((seat) => seat.id === seatId)?.label;
  if (label) return label;
  const number = campaignSeatNumberOf(seatId);
  return number === null ? seatId : t("briefing.seatFallback", { number });
}

function rowsOf(room: RoomState, status: ResumeStatus): LobbyResumeRowModel[] {
  return status.seats.flatMap((seat): LobbyResumeRowModel[] => {
    if (seat.holder === null || seat.standing === null) return [];
    return [
      {
        seat: seat.seat,
        hero: heroOf(room, seat.seat),
        holder: nameOf(room, seat.holder),
        standing: t(`room.resume.standing.${seat.standing}`),
        tone: TONE[seat.standing],
        hint: seat.seatHint ? t("room.resume.seatHint", { hero: heroOf(room, seat.seatHint) }) : null,
      },
    ];
  });
}

function hostModel(room: RoomState, status: ResumeStatus): LobbyResumeModel | null {
  const rows = rowsOf(room, status);
  const newest = status.handTo.map((id) => nameOf(room, id)).filter((name) => name !== "");
  const diverged = status.blocks.filter((block) => block.reason === "diverged").map((b) => nameOf(room, b.holder));
  const blocked = status.blocked
    ? {
        heading: t("room.resume.blocked.heading"),
        reasons: status.blocks.map((block) =>
          t(`room.resume.blocked.${block.reason}`, { name: nameOf(room, block.holder) }),
        ),
        how: diverged.length > 0 ? [t("room.resume.how.diverged", { names: list(diverged) })] : [],
      }
    : null;
  // The newest holder hosts instead (6.5): the host's panel says who, whether or not Start is blocked yet. A blocked newer
  // copy that the table's own `handTo` does not name (a holder without the newest line) still names its holder.
  const handNames =
    newest.length > 0
      ? newest
      : status.blocks.filter((block) => block.reason === "newer").map((block) => nameOf(room, block.holder));
  const handTo = handNames.length > 0 ? t("room.resume.handTo", { names: list(handNames) }) : null;
  const hostBehind =
    status.hostBehind && newest.length > 0 ? t("room.resume.hostBehind", { names: list(newest) }) : null;
  if (rows.length === 0 && !blocked && !hostBehind && !handTo) return null;
  return {
    heading: t("room.resume.heading").toUpperCase(),
    rows,
    blocked,
    hostBehind,
    handTo,
    own: null,
    prompt: null,
  };
}

function ownOf(ctx: Pick<ModelCtx, "st">, standing: CopyStanding): LobbyResumeOwnModel | null {
  const { keep, notKept } = ctx.st;
  if (standing === "unknown" && notKept === null) return null;
  const kept = keep !== null && (keep.outcome === "stored" || keep.outcome === "equal");
  const text =
    standing === "current"
      ? t(kept ? "room.resume.own.kept" : "room.resume.own.current")
      : standing === "unknown"
        ? null
        : t(`room.resume.own.${standing}`);
  const why = notKept && isNotKept(notKept.outcome) ? t(`room.resume.notKept.${notKept.outcome}`) : null;
  if (text === null && why === null) return null;
  return { text: text ?? why!, tone: TONE[standing], notKept: text === null ? null : why };
}

function guestModel(ctx: ModelCtx, room: RoomState, status: ResumeStatus): LobbyResumeModel | null {
  // A watcher keeps and plays nothing: no line for it.
  if (room.mySeats.length === 0 || !room.me) return null;
  const standing = status.standingOf(room.me.id);
  const own = ownOf(ctx, standing);
  // The copy the player agrees to discard is the one this device announced; with none announced there is nothing to
  // replace, so the prompt is not offered.
  const have = room.campaignHaves.find((h) => h.from === room.me?.id)?.stamp ?? null;
  const prompt =
    // This device's row is its own run (`own-run`): the table's copy cannot replace it, so the prompt is not offered.
    standing === "diverged" && have !== null && ctx.st.notKept?.outcome !== "own-run"
      ? {
          title: t("room.resume.prompt.title"),
          body: t("room.resume.prompt.body"),
          replace: button(LOBBY_STOP.campaignReplace, t("room.resume.prompt.replace"), "primary", {
            type: "campaign",
            what: "replace",
            stamp: have,
          }),
          keep: button(LOBBY_STOP.campaignKeep, t("room.resume.prompt.keep"), "secondary", {
            type: "campaign",
            what: "keep",
          }),
        }
      : null;
  if (!own && !prompt) return null;
  return {
    heading: t("room.resume.heading").toUpperCase(),
    rows: [],
    blocked: null,
    hostBehind: null,
    handTo: null,
    own,
    prompt,
  };
}

/** The Resume section for the room's bound run, or null when there is nothing to say (no run, no other holders yet). */
export function resumeModel(ctx: ModelCtx): LobbyResumeModel | null {
  const { room } = ctx.st;
  const runId = room.settings?.campaign?.runId;
  if (runId === undefined) return null;
  const host = ctx.st.isHost();
  // The host's own newest stamp (as the hard gate reads it), once the campaign room module has registered it.
  const status = resumeOfRoom(room, host ? hostStampOf(runId) : undefined);
  if (!status) return null;
  return host ? hostModel(room, status) : guestModel(ctx, room, status);
}
