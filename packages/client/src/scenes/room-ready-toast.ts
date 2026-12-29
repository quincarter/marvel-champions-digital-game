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
 * to Pause, whose Room section already shows the count and Ask again. The bar's words (the count) open the same status box
 * the lobby toast has (everyone's row, with its check or cross) as a dropdown directly under the bar, over the board,
 * only when the player asks (a tap on the words, the `readyStatus` key, L3 on a pad, which the toast claims while the bar
 * can open it); a second ask, the box's x, putting the bar away or the check ending closes it. It is advice and shows nothing in the log, no Undo.
 * The scene runs only while the toast shows and stops itself; `startReadyCheckFeed` (this module, loaded by
 * `scenes/room-notice-watch.ts` only once a room that offers ready checks is up, so single player and offline play never
 * fetch it) starts it and plays its sound.
 *
 * Input: three shortcuts of the one table (`readyFirst` / `readySecond` / `readyClose`, `view/input-shortcuts.ts`), matched by
 * physical key and picked to collide with no board, chrome or room-toast key under either hand: left hand Y / N / H,
 * right hand R / T / V, for the first and second button (Ready / Not yet; Cancel; Ask again / Close) and the toast's x,
 * which the Controls screen lists. A pad answers with X (Ready) and R3 (Not yet, Close),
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
import { readyBarSlot, setReadyBarShowing } from "../view/ready-bar-slot.js";
import {
  READY_PAD_BUTTON,
  READY_NARROW_BAR,
  READY_STATUS_PAD_BUTTON,
  READY_TOAST_KEY,
  ReadyCheckSoundGate,
  ReadyToastTracker,
  readyKeyGlyph,
  readyPadActionOf,
  readyPadClaims,
  readyToastContent,
  readyToastFrame,
  readyStatusBox,
  readyStatusContent,
  readyToastPlace,
  type ReadyAction,
  type ReadyToastContent,
  readyFoldStep,
} from "../view/ready-toast-model.js";
import { roomToasts } from "../view/room-toast.js";
import { bindExtraInput } from "./extra-input.js";
import { SCENES } from "./keys.js";
import { sceneLoader } from "./scene-loader.js";

const SOURCE = "room-ready-toast";
/** The status box dropped under the in-game bar (#1490): its own toast, so the bar keeps its place and the box scrolls. */
const STATUS_BOX_KEY = "ready-check-status";

/** How long a prompt takes to fold away (the toast's `ready-close` animation lasts 200 ms). */

/** What this device has done with the toast on screen; shared by the feed (to start the scene) and the scene. */
const tracker = new ReadyToastTracker();

/** The glyph drawn beside a button in the input in use now: a key by its slot, a pad button by its action, none on touch. */
function glyphNow(action: ReadyAction, slot: 0 | 1): string | null {
  const settings = appSession().settings;
  const device = inputDevice();
  const set = glyphSetOf(device, settings.inputGlyphs, settings.glyphSource);
  if (set === "keyboard") return readyKeyGlyph(slot, currentKeyboardHand());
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
  /** The model last drawn, kept so the prompt can fold away instead of vanishing. */
  #last: ReadyToast | null = null;
  /** When it began to fold away (performance.now), or null. */
  #foldedAt: number | null = null;
  /** Whether the bar's words can open the status box right now (the key and L3 do nothing otherwise). */
  #canOpen = false;
  /** The status box last drawn, and when it began to fold away, so closing it folds like the prompt does. */
  #lastBox: ReadyToast | null = null;
  #boxFoldedAt: number | null = null;

  constructor() {
    super(SCENES.roomReadyToast);
  }

  create(): void {
    this.#alive = true;
    this.#last = null;
    this.#foldedAt = null;
    this.#canOpen = false;
    this.#lastBox = null;
    this.#boxFoldedAt = null;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.#alive = false;
      this.#buttons = [];
      this.#closeName = null;
      this.#last = null;
      this.#lastBox = null;
      this.#canOpen = false;
      tracker.closeStatus();
      releasePadButtons(SCENES.roomReadyToast);
      setToasts(SOURCE, []);
      setReadyBarShowing(false);
    });
    const perform1 = (action: ReadyAction | null | undefined): void => {
      const view = readyCheckView(roomState(), Date.now());
      if (view && action) perform(action, view);
    };
    const press = (slot: 0 | 1 | 2): void =>
      perform1(slot === 2 ? (this.#closeName === null ? null : "close") : (this.#buttons[slot]?.action as ReadyAction));
    // Physical keys of the shortcut table, each hand's own (`view/input-shortcuts.ts`); a press is consumed here.
    bindExtraInput(this, {
      shortcuts: {
        readyFirst: () => press(0),
        readySecond: () => press(1),
        readyClose: () => press(2),
        readyStatus: () => this.#toggleStatus(),
      },
      intents: {
        discard: () => this.#toggleStatus(),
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
    tracker.update(view, now, state.roomId);
    const say = t;
    if (!view || !tracker.shows(view, now, say)) {
      this.#fold(now);
      return;
    }
    // Pause's Room section already shows the asker the count and Ask again: their toast gives way while it is up. A
    // guest's question stays up over Pause, since Pause has no way to answer it.
    if (view.mine.asker && this.scene.manager.isActive(SCENES.pause)) {
      this.#hide();
      return;
    }
    const { width, height } = this.scale.gameSize;
    // During a game the prompt is one line over the Board's own chrome, never a card (`view/ready-bar-slot.ts`).
    const slot = this.scene.manager.isActive(SCENES.board) ? readyBarSlot(SCENES.board) : null;
    const place = readyToastPlace(width, height, roomToasts.toasts.length, slot);
    const plain = readyToastContent(view, say, undefined, place.compact, place.box.width < READY_NARROW_BAR);
    const status = place.compact ? readyStatusContent(view, say) : null;
    this.#canOpen = status !== null;
    if (!this.#canOpen) tracker.closeStatus();
    const open = this.#canOpen && tracker.statusOpen(view);
    if (!plain) {
      this.#fold(now);
      return;
    }
    this.#foldedAt = null;
    const content: ReadyToastContent = {
      ...plain,
      buttons: plain.buttons.map((button, index) => ({
        ...button,
        glyph: glyphNow(button.action as ReadyAction, index === 0 ? 0 : 1),
      })),
    };
    this.#buttons = content.buttons;
    this.#closeName = content.closeName;
    claimPadButtons(SCENES.roomReadyToast, [
      ...readyPadClaims(content),
      ...(this.#canOpen ? [READY_STATUS_PAD_BUTTON] : []),
    ]);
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
      still: appSession().settings.reducedMotion,
      expandable: this.#canOpen,
      expanded: open,
      ...content,
    };
    this.#last = model;
    setReadyBarShowing(place.compact);
    const box = open && status ? this.#boxModel(status, readyStatusBox(place.box, width, height), frame.alpha) : null;
    const models = [model, ...this.#boxFrame(box, now)];
    this.#debug = {
      heading: content.heading,
      detail: content.detail,
      time: content.time,
      rows: content.rows,
      box: place.box,
      compact: place.compact,
      statusBox: box ? { rows: box.rows.length, box: box.box } : null,
    };
    setToasts(SOURCE, models, (key, action) => {
      const now2 = readyCheckView(roomState(), Date.now());
      if (!now2) return;
      if (key === STATUS_BOX_KEY) {
        if (action === "dismiss") tracker.closeStatus();
      } else if (action === "status") this.#toggleStatus();
      else if (action === "dismiss") tracker.close();
      else if (action !== "tap") perform(action as ReadyAction, now2);
    });
  }

  /** Opens the status box under the bar, or closes it; nothing when the bar has none to open (or Pause has the screen). */
  #toggleStatus(): void {
    if (this.#canOpen) tracker.toggleStatus();
  }

  /** The box's toast: the lobby toast's rows, in its own fixed place under the bar, with the same open animation. */
  #boxModel(status: ReadyToastContent, box: ReadyToast["box"], alpha: number): ReadyToast {
    return {
      key: STATUS_BOX_KEY,
      variant: "ready",
      anchor: "top",
      box,
      compact: false,
      alpha,
      dx: 0,
      dy: 0,
      shield: true,
      still: appSession().settings.reducedMotion,
      ...status,
    };
  }

  /**
   * The box to draw this frame: the open one, or the last one folding up for `READY_FOLD_MS` after it was closed (with
   * reduced motion it goes at once).
   */
  #boxFrame(box: ReadyToast | null, now: number): ReadyToast[] {
    if (box) {
      this.#lastBox = box;
      this.#boxFoldedAt = null;
      return [box];
    }
    const step = readyFoldStep(this.#lastBox, this.#boxFoldedAt, now);
    if (step === "stop" || !this.#lastBox) {
      this.#lastBox = null;
      this.#boxFoldedAt = null;
      return [];
    }
    if (step === "start") this.#boxFoldedAt = now;
    return [{ ...this.#lastBox, closing: true }];
  }

  /**
   * The check is over for this device (put away, ended, cancelled): the last prompt folds up over `READY_FOLD_MS`, then the
   * scene stops. With reduced motion, or nothing drawn yet, it stops at once.
   */
  #fold(now: number): void {
    const step = readyFoldStep(this.#last, this.#foldedAt, now);
    if (step === "stop") {
      this.scene.stop();
      return;
    }
    if (step === "start" && this.#last) {
      this.#foldedAt = now;
      this.#buttons = [];
      this.#closeName = null;
      releasePadButtons(SCENES.roomReadyToast);
      this.#canOpen = false;
      const box = this.#lastBox;
      this.#lastBox = null;
      setToasts(SOURCE, [{ ...this.#last, closing: true }, ...(box ? [{ ...box, closing: true }] : [])]);
    }
  }

  #content(): Pick<ReadyToastContent, "buttons" | "closeName"> {
    return { buttons: this.#buttons, closeName: this.#closeName };
  }

  /** Draws nothing and answers nothing while something else (Pause) has the screen. */
  #hide(): void {
    // Nothing is drawn under Pause, so nothing folds if the check ends meanwhile: no old prompt flashes over Pause.
    this.#last = null;
    this.#lastBox = null;
    this.#canOpen = false;
    tracker.closeStatus();
    this.#buttons = [];
    this.#closeName = null;
    this.#debug = null;
    releasePadButtons(SCENES.roomReadyToast);
    setToasts(SOURCE, []);
    setReadyBarShowing(false);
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
    tracker.update(view, performance.now(), state.roomId);
    if (!tracker.shows(view, performance.now(), t) || game.scene.isActive(SCENES.roomReadyToast)) return;
    const loader = sceneLoader();
    if (loader) void loader.load(SCENES.roomReadyToast).then(start);
    else start();
  };
  const off = onRoomState(react);
  return () => {
    off();
    tracker.reset();
    if (game.scene.isActive(SCENES.roomReadyToast)) game.scene.stop(SCENES.roomReadyToast);
  };
}
