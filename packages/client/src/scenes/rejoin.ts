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
 * The sheet is one element, `mc-rejoin-dialog` (`views/online/`), mounted as an overlay when it first shows. The scene
 * keeps the press shield, the focus route (ring drawn in the DOM) and the answers.
 */
import Phaser from "phaser";
import "@mc/ui";
import "../views/online/mc-rejoin-dialog/mc-rejoin-dialog.js";
import { ActivationGate } from "../dom/activation-gate.js";
import { ControlGlyphs } from "../dom/control-glyphs.js";
import { domFocusRing } from "../dom/dom-ring.js";
import { mountElement, type MountedElement } from "../dom/element-region.js";
import { renderDeep } from "../dom/element-render.js";
import { bindStopFocus, focusStopsOf } from "../dom/element-stops.js";
import { t } from "../i18n/translate.js";
import { clearGameAddress } from "../platform/game-address.js";
import { clearRoomAddress } from "../platform/room-address.js";
import { leaveRoom } from "../platform/room.js";
import { cssOf } from "../ui/theme.js";
import { surface } from "../tokens.js";
import { fadeScreenIn, goToScreen } from "../ui/transitions.js";
import { FocusRoute } from "./focus-route.js";
import { SCENES } from "./keys.js";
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
      readonly onCancel: () => void;
    }
  | { readonly kind: "game"; readonly gameId: string };

/** The save-resume sheet waits this long before it shows: a quick load never flashes it. */
export const RESUME_SHEET_DELAY_MS = 600;

/** The height a pop-up button's glyph is drawn for. */
const BUTTON_HEIGHT = 48;

export class RejoinOverlay extends Phaser.Scene {
  #data: RejoinData | null = null;
  #route: FocusRoute | null = null;
  #glyphs!: ControlGlyphs;
  #mounted: MountedElement<HTMLElementTagNameMap["mc-rejoin-dialog"]> | null = null;
  #gate: ActivationGate | null = null;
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
    this.#mounted = null;
  }

  create(): void {
    this.#alive = true;
    const data = this.#data;
    if (!data) return;
    if (data.kind === "game") this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
    this.#gate = new ActivationGate(this);
    this.#glyphs = new ControlGlyphs(this, () => this.#draw());
    this.#route = new FocusRoute(this, {
      ring: domFocusRing,
      blocked: () => this.#cancelled,
      onCancel: () => this.#cancel(),
      primary: () => "cancel",
    });
    const onResize = (): void => this.#draw();
    this.scale.on("resize", onResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.#alive = false;
      this.#gate?.destroy();
      this.#glyphs.dispose();
      this.scale.off("resize", onResize, this);
      this.#mounted = null;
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
      leaveRoom();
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
    if (!data || !this.#shown) return;
    const { width, height } = this.scale.gameSize;
    if (!this.#mounted) {
      // Under the sheet Phaser still hit-tests a press: this zone keeps it from reaching the screen under.
      this.add.zone(0, 0, width, height).setOrigin(0, 0).setInteractive();
      const mounted = mountElement(this, "mc-rejoin-dialog", { x: 0, y: 0, width, height }, { overlay: true });
      this.#mounted = mounted;
      mounted.element.addEventListener("mc-rejoin", () => {
        if (this.#gate?.take()) this.#cancel();
      });
      bindStopFocus(mounted.element, (key) => this.#route?.focusKey(key));
    }
    const mounted = this.#mounted;
    const { region, element } = mounted;
    region.setRect({ x: 0, y: 0, width, height });
    this.#glyphs.reset();
    element.model = {
      title: t("rejoin.title"),
      line: data.kind === "room" ? t("rejoin.room", { code: data.code }) : t("rejoin.game"),
      cancelLabel: t("rejoin.cancel"),
      cancelGlyph: this.#glyphs.glyph("cancel", ["cancel"], "paper", BUTTON_HEIGHT) ?? null,
    };
    this.#glyphs.settled();
    void renderDeep(element).then(() => {
      if (this.#mounted !== mounted) return;
      this.#route?.set(
        ["cancel"],
        focusStopsOf(element, (target) => region.rectOf(target)),
      );
    });
  }
}
