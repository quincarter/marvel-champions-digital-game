/**
 * The room's ready check toast (#1490): a chrome `mc-toast` at the top right of every room screen (a phone's runs full
 * width less the gutters), under any "joined" / "left" toasts. A seated guest sees "Ready / Not yet" with the time left
 * and the current answer; the host sees the count, each person's answer and Cancel, then the outcome with "Ask again".
 * It is advice and shows nothing in a game: no log line, no Undo. The scene runs only while the toast shows and stops
 * itself; `startReadyCheckFeed` (this module, loaded by `scenes/room-notice-watch.ts` only once a room that offers ready
 * checks is up, so single player and offline play never fetch it) starts it and plays its sound.
 *
 * Input, picked to collide with nothing on the lobby, the deck picker or the board while a check shows (no letter is free
 * under both keyboard hands, so each hand has its pair, `READY_KEYS`): left hand Y / N, right hand R / T, for the first
 * and second button (Ready / Not yet; Cancel; Ask again / Close). A pad's R3 and X do the same (R3 is Expand on a
 * decision popup and X the guide's focus toggle, both rare beside a ready check). Typing in a text field never answers
 * (`bindExtraInput` skips it).
 */
import Phaser from "phaser";
import type { ReadyToast } from "@mc/ui";
import { t } from "../i18n/translate.js";
import { onRoomState, roomState, answerReadyCheck, cancelReadyCheck, startReadyCheck } from "../platform/room.js";
import { inputDevice } from "../platform/input-device.js";
import { appSession } from "../session.js";
import { setToasts } from "../ui/toast-state.js";
import { GAMEPAD_BUTTON } from "../view/gamepad.js";
import { currentKeyboardHand } from "./board/input.js";
import { glyphSetOf } from "../view/input-mode.js";
import { padGlyphOf, resolvePadFamily } from "../view/pad-family.js";
import { readyCheckView, type ReadyCheckView } from "../view/ready-check-model.js";
import {
  READY_KEYS,
  READY_TOAST_KEY,
  ReadyCheckSoundGate,
  ReadyToastTracker,
  readyKeySlot,
  readyToastBox,
  readyToastContent,
  readyToastFrame,
  type ReadyAction,
  type ReadyGlyphs,
  type ReadyToastContent,
} from "../view/ready-toast-model.js";
import { roomToasts } from "../view/room-toast.js";
import { bindExtraInput } from "./extra-input.js";
import { SCENES } from "./keys.js";
import { sceneLoader } from "./scene-loader.js";

const SOURCE = "room-ready-toast";

/** What this device has done with the toast on screen; shared by the feed (to start the scene) and the scene. */
const tracker = new ReadyToastTracker();

/** The glyphs for the first and second button in the input in use now (a key, a pad button, or none on touch). */
function glyphsNow(): ReadyGlyphs {
  const settings = appSession().settings;
  const device = inputDevice();
  const set = glyphSetOf(device, settings.inputGlyphs, settings.glyphSource);
  if (set === "keyboard") {
    const [first, second] = READY_KEYS[currentKeyboardHand()];
    return { first: first.toUpperCase(), second: second.toUpperCase() };
  }
  if (set === "pad") {
    const family = resolvePadFamily(settings.padGlyphFamily, device.pad);
    return {
      first: padGlyphOf(family, GAMEPAD_BUTTON.r3)?.label ?? null,
      second: padGlyphOf(family, GAMEPAD_BUTTON.x)?.label ?? null,
    };
  }
  return { first: null, second: null };
}

function perform(action: ReadyAction, view: ReadyCheckView): void {
  switch (action) {
    case "ready":
    case "not-yet":
      answerReadyCheck(view.id, action);
      return;
    case "cancel":
      cancelReadyCheck(view.id);
      return;
    case "ask-again":
      startReadyCheck();
      return;
    case "close":
      tracker.close();
      return;
  }
}

export class RoomReadyToastScene extends Phaser.Scene {
  #alive = false;
  #buttons: ReadyToastContent["buttons"] = [];
  #debug: unknown = null;

  constructor() {
    super(SCENES.roomReadyToast);
  }

  create(): void {
    this.#alive = true;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.#alive = false;
      this.#buttons = [];
      setToasts(SOURCE, []);
    });
    const press = (slot: 0 | 1): void => {
      const view = readyCheckView(roomState(), Date.now());
      const action = this.#buttons[slot]?.action as ReadyAction | undefined;
      if (view && action) perform(action, view);
    };
    const keys: Record<string, () => void> = {};
    for (const hand of ["left", "right"] as const) {
      for (const key of READY_KEYS[hand]) {
        // Each hand answers with its own pair only: the other hand's letters are the board's.
        keys[key] = () => {
          const slot = readyKeySlot(key, currentKeyboardHand());
          if (slot !== null) press(slot);
        };
      }
    }
    bindExtraInput(this, {
      keys,
      keysOncePerPress: true,
      intents: { expand: () => press(0), toggleGuide: () => press(1) },
    });
  }

  override update(): void {
    if (!this.#alive) return;
    const now = performance.now();
    const state = roomState();
    const view = readyCheckView(state, Date.now());
    tracker.update(view, now);
    const say = t;
    if (!view || !tracker.shows(view, now, say)) {
      this.scene.stop();
      return;
    }
    const content = readyToastContent(view, say, glyphsNow());
    if (!content) {
      this.scene.stop();
      return;
    }
    this.#buttons = content.buttons;
    const { width, height } = this.scale.gameSize;
    const phone = width < 600;
    const box = readyToastBox(width, height, roomToasts.toasts.length, content);
    const frame = readyToastFrame(
      tracker.shownMs(now),
      tracker.lingerLeft(view, now),
      appSession().settings.reducedMotion,
    );
    const model: ReadyToast = {
      key: READY_TOAST_KEY,
      variant: "ready",
      box,
      alpha: frame.alpha,
      dx: phone ? 0 : frame.slide * (box.width + 24),
      dy: phone ? -frame.slide * (box.y + box.height) : 0,
      shield: true,
      ...content,
    };
    this.#debug = { heading: content.heading, detail: content.detail, time: content.time, rows: content.rows, box };
    setToasts(SOURCE, [model], (_key, action) => {
      const now2 = readyCheckView(roomState(), Date.now());
      if (!now2) return;
      if (action === "dismiss") tracker.close();
      else perform(action as ReadyAction, now2);
    });
  }

  /** Where it is and what it says, for e2e. */
  debugState(): Record<string, unknown> {
    return { toast: this.#debug };
  }
}

/**
 * Starts the toast scene whenever the room has a ready check to show, and plays its sound once per check (a guest asked,
 * or the host's check ends with everyone ready). Returns the stop function. Loaded by `room-notice-watch` only for a
 * room that offers ready checks.
 */
export function startReadyCheckFeed(game: Phaser.Game): () => void {
  const gate = new ReadyCheckSoundGate();
  const start = (): void => {
    if (!game.scene.isActive(SCENES.roomReadyToast)) game.scene.start(SCENES.roomReadyToast);
  };
  const react = (): void => {
    const state = roomState();
    if (gate.take(state, Date.now())) appSession().music?.playEffect("room-enter");
    const view = readyCheckView(state, Date.now());
    tracker.update(view, performance.now());
    if (!tracker.shows(view, performance.now(), t) || game.scene.isActive(SCENES.roomReadyToast)) return;
    const loader = sceneLoader();
    if (loader) void loader.load(SCENES.roomReadyToast).then(start);
    else start();
  };
  const off = onRoomState(react);
  return () => {
    off();
    tracker.update(null, performance.now());
    if (game.scene.isActive(SCENES.roomReadyToast)) game.scene.stop(SCENES.roomReadyToast);
  };
}
