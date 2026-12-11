/**
 * Fills the board's host prompt slot (#884, `view/room-host-prompt.ts`) from the room: the host left (with the claim
 * countdown and "Host this game"), a hand-over, an offer to this device with Decline, "[Name] is hosting now". Loaded
 * lazily, only once a room that offers `succession` is up (`scenes/room-notice-watch.ts`), so single player and offline
 * play never import it or `view/host-handover-model.ts`. It runs from the moment the room is known, not from the board's,
 * so a reload during the grace shows the notice the moment the board is up. It ticks once a second while a notice shows
 * (the countdown, the "hosting now" note's end).
 */
import { onLanguageChange } from "../language-change.js";
import { onRoomHostEvent, onRoomState, roomState } from "../platform/room.js";
import { HOST_CHANGED_MS, hostChangedText, type HostChangedNote } from "../view/host-handover-model.js";
import { onHandBack } from "../view/campaign-handback.js";
import { t } from "../i18n/translate.js";
import { hostNoticeOf } from "../view/host-notice-model.js";
import { setHostPromptEntry, type HostPromptEntry } from "../view/room-host-prompt.js";

const TICK_MS = 1000;

/** The prompt entry for the room's state at `now` (device clock, ms), or null. */
export function hostPromptEntryOf(
  room: ReturnType<typeof roomState>,
  note: HostChangedNote | null,
  now: number,
): HostPromptEntry | null {
  if (room.role === "none") return null;
  const notice = hostNoticeOf(room, note, now);
  if (!notice) return null;
  const { model } = notice;
  const seconds = model.claimsFrom === null ? 0 : Math.max(0, Math.ceil((model.claimsFrom - now) / 1000));
  const counting = seconds > 0;
  return {
    kind: model.kind,
    text: model.heading,
    detail: counting ? model.countdown.replace("{seconds}", String(seconds)) : model.detail,
    // The claim opens when the countdown ends.
    claim: model.claimsFrom !== null && !counting ? notice.claim : null,
    decline: notice.decline,
  };
}

/** Starts the feed; returns what stops it and empties the slot. */
export function startRoomHostFeed(): () => void {
  let note: HostChangedNote | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;
  const draw = (): void => {
    const entry = hostPromptEntryOf(roomState(), note, Date.now());
    setHostPromptEntry(entry);
    if (entry && timer === null) timer = setInterval(draw, TICK_MS);
    else if (!entry && timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  };
  const stops = [
    onRoomState(draw),
    onLanguageChange(draw),
    // A campaign host whose run could not be promoted handed the table on, or has nobody to hand it to (#1445).
    onHandBack((kind) => {
      if (kind === "clear") {
        // No longer stranded (promoted, or the table moved on): the lasting note goes.
        if (note?.until === Infinity) note = null;
      } else {
        // "Stay": the device is left hosting what it cannot promote, so its note stays up until that changes.
        note = {
          text: t(kind === "offered" ? "room.host.banner.handedBack" : "room.host.banner.cannotHandBack"),
          until: kind === "offered" ? Date.now() + HOST_CHANGED_MS * 2 : Infinity,
        };
      }
      draw();
    }),
    onRoomHostEvent((event) => {
      if (event.kind !== "room-host-changed") return;
      note = { text: hostChangedText(roomState(), event), until: Date.now() + HOST_CHANGED_MS };
      draw();
    }),
  ];
  draw();
  return () => {
    if (timer !== null) clearInterval(timer);
    timer = null;
    for (const stop of stops) stop();
    setHostPromptEntry(null);
  };
}
