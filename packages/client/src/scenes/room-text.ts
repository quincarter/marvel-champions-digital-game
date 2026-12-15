/**
 * The one-line text a room asks for (#1454), over whatever screen is up: a guest's password for a locked room (`enter`),
 * the password a host chooses before its room opens (`create`), and the host's own password and room name from the lobby
 * (`change`, `name`). One element, `mc-room-text-dialog`; a password field hides what is typed. The guest's and the
 * host's-choosing questions come from the password watch (`scenes/room-password.ts`, `platform/room-password.ts`) and are
 * answered through it; the lobby opens the other two itself. Nothing here stores a password: the answer goes to the room
 * session, which keeps it in memory for the session. A wrong password asks again and says so.
 */
import "@mc/ui";
import "../views/online/mc-room-text-dialog/mc-room-text-dialog.js";
import {
  MAX_ROOM_NAME_LENGTH,
  MAX_ROOM_PASSWORD_LENGTH,
  MAX_ROOM_PASSWORD_UNITS,
  roomPasswordTooLong,
  roomPasswordUsable,
} from "@mc/sync-worker/room-protocol";
import { collectStops } from "../dom/element-stops.js";
import { t, type MessageKey } from "../i18n/translate.js";
import type { RoomTextEventDetail } from "../views/online/mc-room-text-dialog/mc-room-text-dialog.types.js";
import { CHROME_SCENES, SCENES } from "./keys.js";
import { OverlayScene } from "./overlay/overlay-scene.js";

/**
 * What the dialog asks. `enter`: a guest types a room's password. `create`: a host chooses the password a server asks for
 * in every room, before its room opens. `change`: a host sets or changes its room's password from the lobby. `name`: a
 * host names its room from the lobby (an empty answer takes the name away).
 */
export type RoomTextMode = "enter" | "create" | "change" | "name";

interface TextWords {
  readonly title: MessageKey;
  readonly body: MessageKey;
  readonly placeholder: MessageKey;
  readonly go: MessageKey;
  readonly secret: boolean;
  readonly max: number;
  readonly mayBeEmpty: boolean;
  /** A password: its length is counted in code points, as the server does. */
  readonly password: boolean;
}

const WORDS: Readonly<Record<RoomTextMode, TextWords>> = {
  enter: {
    title: "room.lock.title",
    body: "room.lock.body",
    placeholder: "room.lock.placeholder",
    go: "room.lock.join",
    secret: true,
    max: MAX_ROOM_PASSWORD_LENGTH,
    mayBeEmpty: false,
    password: true,
  },
  create: {
    title: "room.create.title",
    body: "room.create.body",
    placeholder: "room.lock.placeholder",
    go: "room.create.go",
    secret: true,
    max: MAX_ROOM_PASSWORD_LENGTH,
    mayBeEmpty: false,
    password: true,
  },
  change: {
    title: "room.password.dialogTitle",
    body: "room.password.dialogBody",
    placeholder: "room.lock.placeholder",
    go: "room.name.save",
    secret: true,
    max: MAX_ROOM_PASSWORD_LENGTH,
    mayBeEmpty: false,
    password: true,
  },
  name: {
    title: "room.name.dialogTitle",
    body: "room.name.dialogBody",
    placeholder: "room.name.placeholder",
    go: "room.name.save",
    secret: false,
    max: MAX_ROOM_NAME_LENGTH,
    mayBeEmpty: true,
    password: false,
  },
};

export interface RoomTextData {
  /** The last password was refused: the dialog says so. */
  readonly wrong: boolean;
  /** What is asked; a guest's password when absent. */
  readonly mode?: RoomTextMode;
  /** The field's starting text (the room's name when it is renamed). */
  readonly value?: string;
  /** The field's hint, in place of the mode's own (the name dialog shows "<your name>'s room"). */
  readonly placeholder?: string;
  /** Called with what was typed once the player continues. */
  readonly onDone: (password: string) => void;
  readonly onCancel: () => void;
  /**
   * A question that can be over without the player (the room closed, the join was given up elsewhere): called with the
   * function that closes the dialog unanswered, returns how to stop listening. Absent: it stays until answered.
   */
  readonly closeWhen?: (close: () => void) => () => void;
}

const ORDER = ["field", "cancel", "continue"];
/** The height a pop-up button's glyph is drawn for. */
const BUTTON_HEIGHT = 48;

export class RoomTextOverlay extends OverlayScene<"mc-room-text-dialog"> {
  #data: RoomTextData | null = null;
  #value = "";
  #empty = false;
  #long = false;
  #done = false;

  constructor() {
    super(SCENES.roomText);
  }

  init(data: RoomTextData): void {
    this.#data = data;
    this.#value = data.value ?? "";
    this.#empty = false;
    this.#long = false;
    this.#done = false;
  }

  create(): void {
    const { element } = this.openOverlay({
      tag: "mc-room-text-dialog",
      glyphs: true,
      redraw: () => this.#draw(),
      field: () => this.#field(),
      route: { onCancel: () => this.#cancel(), primary: () => "continue" },
      // It comes up by itself, over a game's loading screen or a lobby: nothing under it may be pressed meanwhile.
      silence: { where: (scene) => !CHROME_SCENES.has(scene.scene.key) },
    })!;
    this.scene.bringToTop();
    const data = this.#data;
    if (data?.closeWhen) {
      this.events.once(
        "shutdown",
        data.closeWhen(() => {
          if (this.#done) return;
          this.#done = true;
          this.scene.stop();
        }),
      );
    }
    element.addEventListener("mc-room-text", (event) => {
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

  #heard(detail: RoomTextEventDetail): void {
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
    // The server's own rule for a password (64 code points, well-formed, something visible), so the same text can't pass here and fail there.
    const unusable = words.password ? !roomPasswordUsable(this.#value) : !words.mayBeEmpty && this.#value.trim() === "";
    if (unusable) {
      this.#long = words.password && roomPasswordTooLong(this.#value);
      this.#empty = !this.#long;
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
    const problem = this.#empty
      ? t("room.lock.empty")
      : this.#long
        ? t("room.lock.tooLong", { max: MAX_ROOM_PASSWORD_LENGTH })
        : this.#data?.wrong
          ? t("room.lock.wrong")
          : null;
    this.present(
      (element) => {
        element.model = {
          title: t(words.title),
          body: t(words.body),
          placeholder: this.#data?.placeholder ?? t(words.placeholder),
          value: this.#value,
          // A text field counts UTF-16 units; the code-point rule is checked on submit.
          maxLength: words.password ? MAX_ROOM_PASSWORD_UNITS : words.max,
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
