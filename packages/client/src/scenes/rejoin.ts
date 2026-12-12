/**
 * "Rejoining room ABC123…" and "Resuming your game…" (reload resume): the small sheet shown while a refreshed page
 * reconnects to its room, or loads the single-player save named by the address (`platform/room-address.ts`,
 * `platform/game-address.ts`). Modeled on the Title's pop-ups (`scenes/language-popup.ts`): the screen underneath takes
 * no input.
 *
 * - `room`: launched over Play online while its rejoin runs; it only says so and offers Cancel (the screen underneath
 *   stops it when the room answers).
 * - `game`: started by Boot in place of Title. It loads the local save (no network) and goes to the board, as Continue
 *   does; the sheet only shows if that takes a moment. A save that cannot be resumed goes to Title.
 *
 * Cancel leaves to Play online (room) or Title (game) and clears the address.
 *
 * The sheet is one element, `mc-rejoin-dialog` (`views/online/`), mounted as an overlay when it first shows
 * (`OverlayScene`, `scenes/overlay/overlay-scene.ts`, set up in `create` and mounted by `mountOverlay`). The scene
 * keeps the answers.
 */
import "@mc/ui";
import "../views/online/mc-rejoin-dialog/mc-rejoin-dialog.js";
import { t } from "../i18n/translate.js";
import { clearGameAddress } from "../platform/game-address.js";
import { clearRoomAddress } from "../platform/room-address.js";
import { cssOf } from "../ui/theme.js";
import { surface } from "../tokens.js";
import { fadeScreenIn, goToScreen } from "../ui/transitions.js";
import { SCENES } from "./keys.js";
import { OverlayScene } from "./overlay/overlay-scene.js";
import { resumeLocalSave } from "./resume-save.js";
import { guidePrefs } from "../guide/guide-store.js";
import { tutorialResumeDecisionFor } from "../guide/tutorial-resume.js";
import { appSession } from "../session.js";

export type RejoinData =
  | {
      readonly kind: "room";
      /** The room's 6-character code, shown in the line. */
      readonly code: string;
      /** Cancel pressed: the caller leaves the room and goes back to its own screen. */
      /** The caller leaves the room: it knows whether a host is to stay the host. */
      readonly onCancel: () => void;
    }
  | { readonly kind: "game"; readonly gameId: string };

/** The save-resume sheet waits this long before it shows: a quick load never flashes it. */
export const RESUME_SHEET_DELAY_MS = 600;

/** The height a pop-up button's glyph is drawn for. */
const BUTTON_HEIGHT = 48;

export class RejoinOverlay extends OverlayScene<"mc-rejoin-dialog"> {
  #data: RejoinData | null = null;
  #shown = false;
  #cancelled = false;
  #alive = false;

  constructor() {
    super(SCENES.rejoin);
  }

  init(data: RejoinData): void {
    this.#data = data;
    this.#shown = data.kind === "room";
    this.#cancelled = false;
  }

  create(): void {
    this.#alive = true;
    const data = this.#data;
    if (!data) return;
    if (data.kind === "game") this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
    // Set up now, so B cancels at once; the sheet itself is mounted when it first shows (`#draw`).
    this.openOverlay({
      tag: "mc-rejoin-dialog",
      mount: false,
      glyphs: true,
      redraw: () => this.#draw(),
      route: { blocked: () => this.#cancelled, onCancel: () => this.#cancel(), primary: () => "cancel" },
    });
    this.events.once("shutdown", () => {
      this.#alive = false;
    });
    if (data.kind === "game") {
      fadeScreenIn(this);
      this.time.delayedCall(RESUME_SHEET_DELAY_MS, () => {
        if (!this.#alive || this.#cancelled) return;
        this.#shown = true;
        this.#draw();
      });
      void this.#resume(data.gameId);
    } else {
      this.#draw();
    }
  }

  /** The same resume as Title's Continue: a local save only, never a guided run, setup deal when the mulligans are not done. */
  async #resume(gameId: string): Promise<void> {
    // A guided lesson's save opens through Title's own Continue (its resume prompt), never as plain play from here.
    const saved = await appSession()
      .store.listSaves()
      .catch(() => []);
    const meta = saved.find((save) => save.id === gameId);
    if (meta && tutorialResumeDecisionFor(meta, guidePrefs()).kind !== "plain") {
      clearGameAddress();
      goToScreen(this, SCENES.title);
      return;
    }
    const screen = await resumeLocalSave(gameId);
    // A Cancel while it loaded: the game finished loading anyway, so the address it rewrote is cleared again.
    if (this.#cancelled || !this.#alive) {
      clearGameAddress();
      return;
    }
    // Another request's game took the session first: it is not this rejoin's, so nothing navigates (Cancel still works).
    if (screen === false) return;
    if (!screen) {
      clearGameAddress();
      goToScreen(this, SCENES.title);
      return;
    }
    goToScreen(this, screen);
  }

  #cancel(): void {
    const data = this.#data;
    if (this.#cancelled || !data) return;
    this.#cancelled = true;
    if (data.kind === "room") {
      clearRoomAddress();
      this.scene.stop();
      data.onCancel();
      return;
    }
    clearGameAddress();
    goToScreen(this, SCENES.title);
  }

  /** Mounts the sheet the first time it shows, then sets its model and hands the route its stops. */
  #draw(): void {
    const data = this.#data;
    const glyphs = this.glyphs;
    if (!data || !glyphs || !this.#shown) return;
    if (!this.overlay) {
      this.mountOverlay().element.addEventListener("mc-rejoin", () => {
        if (this.takePress()) this.#cancel();
      });
    }
    glyphs.reset();
    this.present(
      (element) => {
        element.model = {
          title: t("rejoin.title"),
          line: data.kind === "room" ? t("rejoin.room", { code: data.code }) : t("rejoin.game"),
          cancelLabel: t("rejoin.cancel"),
          cancelGlyph: glyphs.glyph("cancel", ["cancel"], "paper", BUTTON_HEIGHT) ?? null,
        };
        glyphs.settled();
      },
      { order: ["cancel"] },
    );
  }
}
