/**
 * The room's ready check toast (#1490): a chrome `mc-toast`. Outside a game (the lobby, the deck picker) it stands at the
 * top right of the screen, as tall as its words, under any "joined" / "left" toasts (a phone's runs full width less the
 * gutters). A seated guest sees "Ready / Not yet" with the time left and the current answer; the host sees the count,
 * each person's answer and Cancel, then the outcome with "Ask again".
 *
 * During a game it is one line over the Board's own chrome, never a card or a control (`view/ready-bar-slot.ts`: the
 * whose-turn row's free band, clear of Chat): the heading, the time and the buttons, with the host's answers told in
 * words in its detail (the count, who said Not yet, who did not answer). A guest who has answered, and the host while
 * the check runs, can put it away with its x (the check keeps running; a new check brings the bar back). It gives way
 * to Pause, whose Room section already shows the count and Ask again. It is advice and shows nothing in the log, no Undo.
 * The scene runs only while the toast shows and stops itself; `startReadyCheckFeed` (this module, loaded by
 * `scenes/room-notice-watch.ts` only once a room that offers ready checks is up, so single player and offline play never
 * fetch it) starts it and plays its sound.
 *
 * Input, picked to collide with nothing on the lobby, the deck picker or the board while a check shows (no letter is free
 * under both keyboard hands, so each hand has its pair, `READY_KEYS`): left hand Y / N, right hand R / T, for the first
 * and second button (Ready / Not yet; Cancel; Ask again / Close), and H / X for the bar's x. A pad answers with X
 * (Ready) and R3 (Not yet, Close),
 * the guide's focus toggle and a decision popup's Expand, which are rare beside a ready check; while the toast shows it
 * claims both buttons (`view/pad-claim.ts`), so a press answers here and never also does what it means on the screen
 * under it (a host's R3 never cancels the check by expanding a popup). Cancel and Ask again act on everyone and have no
 * pad button: a tap or their key. Typing in a text field never answers (`bindExtraInput` skips it).
 */
import Phaser from "phaser";
import type { ReadyToast } from "@mc/ui";
import { t } from "../i18n/translate.js";
import { onRoomState, roomState, answerReadyCheck, cancelReadyCheck, startReadyCheck } from "../platform/room.js";
import { inputDevice } from "../platform/input-device.js";
import { appSession } from "../session.js";
import { setToasts } from "../ui/toast-state.js";
import { currentKeyboardHand } from "./board/input.js";
import { glyphSetOf } from "../view/input-mode.js";
import { claimPadButtons, releasePadButtons } from "../view/pad-claim.js";
import { padGlyphOf, resolvePadFamily } from "../view/pad-family.js";
import { readyCheckView, type ReadyCheckView } from "../view/ready-check-model.js";
import { readyBarSlot } from "../view/ready-bar-slot.js";
import {
  READY_KEYS,
  READY_PAD_BUTTON,
  READY_TOAST_KEY,
  ReadyCheckSoundGate,
  ReadyToastTracker,
  readyKeySlot,
  readyPadActionOf,
  readyPadClaims,
  readyToastContent,
  readyToastFrame,
  readyToastPlace,
  type ReadyAction,
  type ReadyToastContent,
} from "../view/ready-toast-model.js";
import { roomToasts } from "../view/room-toast.js";
import { bindExtraInput } from "./extra-input.js";
import { SCENES } from "./keys.js";
import { sceneLoader } from "./scene-loader.js";

const SOURCE = "room-ready-toast";

/** What this device has done with the toast on screen; shared by the feed (to start the scene) and the scene. */
const tracker = new ReadyToastTracker();

/** The glyph drawn beside a button in the input in use now: a key by its slot, a pad button by its action, none on touch. */
function glyphNow(action: ReadyAction, slot: 0 | 1): string | null {
  const settings = appSession().settings;
  const device = inputDevice();
  const set = glyphSetOf(device, settings.inputGlyphs, settings.glyphSource);
  if (set === "keyboard") return READY_KEYS[currentKeyboardHand()][slot].toUpperCase();
  if (set === "pad") {
    const button = READY_PAD_BUTTON[action];
    if (button === undefined) return null;
    return padGlyphOf(resolvePadFamily(settings.padGlyphFamily, device.pad), button)?.label ?? null;
  }
  return null;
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
  /** The bar's close (x), when it has one: the key's third slot and, where the pad has no other use for it, R3. */
  #closeName: string | null = null;
  #debug: unknown = null;

  constructor() {
    super(SCENES.roomReadyToast);
  }

  create(): void {
    this.#alive = true;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.#alive = false;
      this.#buttons = [];
      this.#closeName = null;
      releasePadButtons(SCENES.roomReadyToast);
      setToasts(SOURCE, []);
    });
    const perform1 = (action: ReadyAction | null | undefined): void => {
      const view = readyCheckView(roomState(), Date.now());
      if (view && action) perform(action, view);
    };
    const press = (slot: 0 | 1 | 2): void =>
      perform1(slot === 2 ? (this.#closeName === null ? null : "close") : (this.#buttons[slot]?.action as ReadyAction));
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
    // X and R3 are claimed while the toast shows (`update`), so nothing else hears them; only the buttons it has answer.
    bindExtraInput(this, {
      keys,
      keysOncePerPress: true,
      intents: {
        toggleGuide: () => perform1(readyPadActionOf("toggleGuide", this.#content())),
        expand: () => perform1(readyPadActionOf("expand", this.#content())),
      },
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
    // Pause's Room section already shows the count and Ask again: the toast gives way while it is up.
    if (this.scene.manager.isActive(SCENES.pause)) {
      this.#hide();
      return;
    }
    const { width, height } = this.scale.gameSize;
    // During a game the prompt is one line over the Board's own chrome, never a card (`view/ready-bar-slot.ts`).
    const slot = this.scene.manager.isActive(SCENES.board) ? readyBarSlot(SCENES.board) : null;
    const place = readyToastPlace(width, height, roomToasts.toasts.length, slot);
    const plain = readyToastContent(view, say, undefined, place.compact);
    if (!plain) {
      this.scene.stop();
      return;
    }
    const content: ReadyToastContent = {
      ...plain,
      buttons: plain.buttons.map((button, index) => ({
        ...button,
        glyph: glyphNow(button.action as ReadyAction, index === 0 ? 0 : 1),
      })),
    };
    this.#buttons = content.buttons;
    this.#closeName = content.closeName;
    claimPadButtons(SCENES.roomReadyToast, readyPadClaims(content));
    const phone = width < 600;
    const frame = readyToastFrame(
      tracker.shownMs(now),
      tracker.lingerLeft(view, now),
      appSession().settings.reducedMotion,
    );
    // A bar over the title bar only fades; the column slides in (a phone's from above).
    const slides = !place.compact;
    const model: ReadyToast = {
      key: READY_TOAST_KEY,
      variant: "ready",
      anchor: place.anchor,
      box: place.box,
      compact: place.compact,
      alpha: frame.alpha,
      dx: slides && !phone ? frame.slide * (place.box.width + 24) : 0,
      dy: slides && phone ? -frame.slide * (place.box.y + 160) : 0,
      shield: true,
      ...content,
    };
    this.#debug = {
      heading: content.heading,
      detail: content.detail,
      time: content.time,
      rows: content.rows,
      box: place.box,
      compact: place.compact,
    };
    setToasts(SOURCE, [model], (_key, action) => {
      const now2 = readyCheckView(roomState(), Date.now());
      if (!now2) return;
      if (action === "dismiss") tracker.close();
      else perform(action as ReadyAction, now2);
    });
  }

  #content(): Pick<ReadyToastContent, "buttons" | "closeName"> {
    return { buttons: this.#buttons, closeName: this.#closeName };
  }

  /** Draws nothing and answers nothing while something else (Pause) has the screen. */
  #hide(): void {
    this.#buttons = [];
    this.#closeName = null;
    this.#debug = null;
    releasePadButtons(SCENES.roomReadyToast);
    setToasts(SOURCE, []);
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
