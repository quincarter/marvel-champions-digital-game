/**
 * "This room has a password" (#1454): a room on a self-hosted server that an admin locked asks whoever comes in without a
 * seat or a token for its password. It is the name prompt's dialog (`views/online/mc-online-name-dialog`) with a hidden
 * field. The answer goes to the room session (`platform/room.ts` `answerRoomPassword`), which keeps it in memory for the
 * session and sends it with each hello; nothing here stores it. Cancel leaves the room as a refused join does. A wrong
 * password asks again and says so. A watch link asks through the same overlay (from Boot). `room-lock-watch.ts` opens it.
 */
import "@mc/ui";
import "../views/online/mc-online-name-dialog/mc-online-name-dialog.js";
import { MAX_ROOM_NAME_LENGTH, MAX_ROOM_PASSWORD_UNITS } from "@mc/sync-worker/room-protocol";
import { collectStops } from "../dom/element-stops.js";
import { t, type MessageKey } from "../i18n/translate.js";
import type { OnlineNameEventDetail } from "../views/online/mc-online-name-dialog/mc-online-name-dialog.types.js";
import { CHROME_SCENES, SCENES } from "./keys.js";
import { OverlayScene } from "./overlay/overlay-scene.js";

/**
 * What the dialog asks. `enter`: a guest types a room's password. `create`: a host chooses the password a server asks for
 * in every room, before its room opens. `change`: a host sets or changes its room's password from the lobby. `name`: a
 * host names its room from the lobby (an empty answer takes the name away).
 */
export type RoomPromptMode = "enter" | "create" | "change" | "name";

interface PromptWords {
  readonly title: MessageKey;
  readonly body: MessageKey;
  readonly placeholder: MessageKey;
  readonly go: MessageKey;
  readonly secret: boolean;
  readonly max: number;
  readonly mayBeEmpty: boolean;
}

const WORDS: Readonly<Record<RoomPromptMode, PromptWords>> = {
  enter: {
    title: "room.lock.title",
    body: "room.lock.body",
    placeholder: "room.lock.placeholder",
    go: "room.lock.join",
    secret: true,
    max: MAX_ROOM_PASSWORD_UNITS,
    mayBeEmpty: false,
  },
  create: {
    title: "room.create.title",
    body: "room.create.body",
    placeholder: "room.lock.placeholder",
    go: "room.create.go",
    secret: true,
    max: MAX_ROOM_PASSWORD_UNITS,
    mayBeEmpty: false,
  },
  change: {
    title: "room.password.dialogTitle",
    body: "room.password.dialogBody",
    placeholder: "room.lock.placeholder",
    go: "room.name.save",
    secret: true,
    max: MAX_ROOM_PASSWORD_UNITS,
    mayBeEmpty: false,
  },
  name: {
    title: "room.name.dialogTitle",
    body: "room.name.dialogBody",
    placeholder: "room.name.placeholder",
    go: "room.name.save",
    secret: false,
    max: MAX_ROOM_NAME_LENGTH,
    mayBeEmpty: true,
  },
};

export interface RoomLockData {
  /** The last password was refused: the dialog says so. */
  readonly wrong: boolean;
  /** What is asked; a guest's password when absent. */
  readonly mode?: RoomPromptMode;
  /** The field's starting text (the room's name when it is renamed). */
  readonly value?: string;
  /** The field's hint, in place of the mode's own (the name dialog shows "<your name>'s room"). */
  readonly placeholder?: string;
  /** Called with what was typed once the player continues. */
  readonly onDone: (password: string) => void;
  readonly onCancel: () => void;
}

const ORDER = ["field", "cancel", "continue"];
/** The height a pop-up button's glyph is drawn for. */
const BUTTON_HEIGHT = 48;

export class RoomLockOverlay extends OverlayScene<"mc-online-name-dialog"> {
  #data: RoomLockData | null = null;
  #value = "";
  #empty = false;
  #done = false;

  constructor() {
    super(SCENES.roomLock);
  }

  init(data: RoomLockData): void {
    this.#data = data;
    this.#value = data.value ?? "";
    this.#empty = false;
    this.#done = false;
  }

  create(): void {
    const { element } = this.openOverlay({
      tag: "mc-online-name-dialog",
      glyphs: true,
      redraw: () => this.#draw(),
      field: () => this.#field(),
      route: { onCancel: () => this.#cancel(), primary: () => "continue" },
      // It comes up by itself, over a game's loading screen or a lobby: nothing under it may be pressed meanwhile.
      silence: { where: (scene) => !CHROME_SCENES.has(scene.scene.key) },
    })!;
    this.scene.bringToTop();
    element.addEventListener("mc-online-name", (event) => {
      // Typing is not a press: it never uses up the frame's one activation.
      if (event.detail.type !== "input" && !this.takePress()) return;
      this.#heard(event.detail);
    });
    this.#draw();
  }

  #field(): { blurInput(): void; focusInput(): void } | null {
    const element = this.overlay?.element;
    const found = element ? collectStops(element).find((stop) => stop.key === "field")?.element : undefined;
    return (found as { blurInput(): void; focusInput(): void } | undefined) ?? null;
  }

  #heard(detail: OnlineNameEventDetail): void {
    if (detail.type === "input") this.#value = detail.text;
    else if (detail.type === "continue") this.#continue();
    else this.#cancel();
  }

  #cancel(): void {
    if (this.#done) return;
    this.#done = true;
    const data = this.#data;
    this.scene.stop();
    data?.onCancel();
  }

  #continue(): void {
    if (this.#done) return;
    const words = WORDS[this.#data?.mode ?? "enter"];
    if (!words.mayBeEmpty && this.#value.trim() === "") {
      this.#empty = true;
      this.#draw();
      return;
    }
    this.#done = true;
    const data = this.#data;
    const password = this.#value;
    this.#value = "";
    this.scene.stop();
    data?.onDone(password);
  }

  #draw(): void {
    const glyphs = this.glyphs;
    if (!glyphs) return;
    glyphs.reset();
    const words = WORDS[this.#data?.mode ?? "enter"];
    const problem = this.#empty ? t("room.lock.empty") : this.#data?.wrong ? t("room.lock.wrong") : null;
    this.present(
      (element) => {
        element.model = {
          title: t(words.title),
          body: t(words.body),
          placeholder: this.#data?.placeholder ?? t(words.placeholder),
          value: this.#value,
          maxLength: words.max,
          ...(words.secret ? { secret: true } : {}),
          problem,
          cancelLabel: t("room.lock.cancel"),
          continueLabel: t(words.go),
          cancelGlyph: glyphs.glyph("cancel", ["cancel"], "paper", BUTTON_HEIGHT) ?? null,
        };
        glyphs.settled();
      },
      { order: ORDER, focus: () => this.#field() },
    );
  }
}
