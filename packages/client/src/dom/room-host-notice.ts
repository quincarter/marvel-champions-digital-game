/**
 * The live table's host notice (#884): `mc-room-host-notice` drawn in the UI layer over the Phaser table while the room is
 * changing hands (the host left, a hand-over, an offer to this device, "[Name] is hosting now"). Loaded lazily, only once a
 * room that offers `succession` is up (`scenes/room-notice-watch.ts`), so single player and offline play never import it or
 * `view/host-handover-model.ts`. It reads the room's state and host events, shows only while an in-game screen is up (the
 * lobby draws its own banner), and sends the two buttons back to the room.
 */
import type Phaser from "phaser";
import "@mc/ui";
import "../components/room-host/mc-room-host-notice/mc-room-host-notice.js";
import type { McRoomHostNotice } from "../components/room-host/mc-room-host-notice/McRoomHostNotice.js";
import {
  ROOM_HOST_NOTICE_EVENT,
  type RoomHostNoticeDetail,
} from "../components/room-host/mc-room-host-notice/mc-room-host-notice.types.js";
import { onLanguageChange } from "../language-change.js";
import { claimHost, declineHost, onRoomHostEvent, onRoomState, roomState } from "../platform/room.js";
import { HOST_CHANGED_MS, hostChangedText, type HostChangedNote } from "../view/host-handover-model.js";
import { hostNoticeOf, type RoomHostNotice } from "../view/host-notice-model.js";
import { IN_GAME_SCENES } from "../view/room-notices.js";
import { uiLayer } from "./ui-layer.js";

/** How often a shown notice looks at the scenes and its "hosting now" note's end. */
const WATCH_MS = 1000;

let mounted: (() => void) | null = null;

/** Mounts the notice in the UI layer, once. Returns what takes it down. */
export function mountRoomHostNotice(game: Phaser.Game): () => void {
  if (mounted) return mounted;
  const element = document.createElement("mc-room-host-notice") as McRoomHostNotice;
  element.hidden = true;
  let note: HostChangedNote | null = null;
  let shown: RoomHostNotice | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;

  const inGame = (): boolean => game.scene.getScenes(true).some((scene) => IN_GAME_SCENES.has(scene.scene.key));
  const stopWatch = (): void => {
    if (timer !== null) clearInterval(timer);
    timer = null;
  };
  const draw = (): void => {
    const now = Date.now();
    const room = roomState();
    shown = room.role !== "none" && inGame() ? hostNoticeOf(room, note, now) : null;
    element.model = shown?.model ?? null;
    if (shown && timer === null) timer = setInterval(draw, WATCH_MS);
    else if (!shown) stopWatch();
  };

  element.addEventListener(ROOM_HOST_NOTICE_EVENT, (event) => {
    const { action } = (event as CustomEvent<RoomHostNoticeDetail>).detail;
    if (action === "claim" && shown?.claim) claimHost(shown.claim.slot, shown.claim.gen);
    if (action === "decline" && shown?.decline) declineHost(shown.decline.slot, shown.decline.gen, "declined");
  });
  const stops = [
    onRoomState(draw),
    onLanguageChange(draw),
    onRoomHostEvent((event) => {
      if (event.kind !== "room-host-changed") return;
      note = { text: hostChangedText(roomState(), event), until: Date.now() + HOST_CHANGED_MS };
      draw();
    }),
  ];
  uiLayer(game).append(element);
  draw();
  mounted = () => {
    mounted = null;
    stopWatch();
    for (const stop of stops) stop();
    element.remove();
  };
  return mounted;
}
