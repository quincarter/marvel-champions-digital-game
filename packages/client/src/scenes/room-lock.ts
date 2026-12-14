/**
 * "This room has a password" (#1454): a room on a self-hosted server that an admin locked asks whoever comes in without a
 * seat or a token for its password. It is the name prompt's dialog (`views/online/mc-online-name-dialog`) with a hidden
 * field. The answer goes to the room session (`platform/room.ts` `answerRoomPassword`), which keeps it in memory for the
 * session and sends it with each hello; nothing here stores it. Cancel leaves the room as a refused join does. A wrong
 * password asks again and says so. A watch link asks through the same overlay (from Boot). `room-lock-watch.ts` opens it.
 */
import "@mc/ui";
import "../views/online/mc-online-name-dialog/mc-online-name-dialog.js";
import { MAX_ROOM_PASSWORD_UNITS } from "@mc/sync-worker/room-protocol";
import { collectStops } from "../dom/element-stops.js";
import { t } from "../i18n/translate.js";
import type { OnlineNameEventDetail } from "../views/online/mc-online-name-dialog/mc-online-name-dialog.types.js";
import { CHROME_SCENES, SCENES } from "./keys.js";
import { OverlayScene } from "./overlay/overlay-scene.js";

export interface RoomLockData {
  /** The last password was refused: the dialog says so. */
  readonly wrong: boolean;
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
    this.#value = "";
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
    if (this.#value === "") {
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
    const problem = this.#empty ? t("room.lock.empty") : this.#data?.wrong ? t("room.lock.wrong") : null;
    this.present(
      (element) => {
        element.model = {
          title: t("room.lock.title"),
          body: t("room.lock.body"),
          placeholder: t("room.lock.placeholder"),
          value: this.#value,
          maxLength: MAX_ROOM_PASSWORD_UNITS,
          secret: true,
          problem,
          cancelLabel: t("room.lock.cancel"),
          continueLabel: t("room.lock.join"),
          cancelGlyph: glyphs.glyph("cancel", ["cancel"], "paper", BUTTON_HEIGHT) ?? null,
        };
        glyphs.settled();
      },
      { order: ORDER, focus: () => this.#field() },
    );
  }
}
