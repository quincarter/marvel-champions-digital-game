/**
 * The shared replay loading screen (issue #858): what Boot shows in place of the title menu when the game is opened
 * from a `#replay=` link or a replay file, until the replay is on the board. While it loads: a spinner, "Loading the shared replay…" and
 * Cancel. If it can't be opened: why, and Main menu. Both buttons go to Title; Enter / A and Escape / B press them.
 */
import Phaser from "phaser";
import { t, type MessageKey } from "../i18n/translate.js";
import { accent, hit, surface, typeRole } from "../tokens.js";
import { caseOf, cssOf, textStyle } from "./theme.js";
import { McButton } from "./widgets.js";
import { TITLE_ART, coverFit, pickTitleArtFor, titleArtSizeOf, type TitleArt } from "../art/title-art.js";
import { ensurePictureLoaded } from "../art/pictures.js";
import { pictureDensity } from "../platform/screen-settings.js";
import { appSession } from "../session.js";
import { FocusRoute, type FocusStop } from "../scenes/focus-route.js";
import { REPLAY_LINK_SPINNER_RADIUS, replayLinkBodyWidth, replayLinkScreenLayout } from "../view/replay-link-screen.js";

const BUTTON_TYPE = { ...typeRole.label, size: 13 };
const ACTION_ID = "replay-link-action";
const APP_ID = "replay-link-open-in-app";
const APP_BUTTON_GAP = 8;
/** How long "Open in the desktop app" stays up at least before the replay moves on to the versus screen. */
export const APP_OFFER_MS = 3000;
/** How strongly the title art shows through behind the panel. */
const ART_ALPHA = 0.35;

/** `file`: a replay file opened from outside the game (`platform/opened-file.ts`). */
export type ReplayLoadingKind = "shared" | "live" | "file";

const WORDS = {
  shared: { heading: "replay.link.heading", loading: "replay.link.loading", opening: "replay.link.opening" },
  live: { heading: "watch.link.heading", loading: "watch.link.loading", opening: "watch.link.opening" },
  file: { heading: "replay.file.heading", loading: "replay.file.loading", opening: "replay.link.opening" },
} as const satisfies Record<ReplayLoadingKind, Record<string, MessageKey>>;

export class SharedReplayLoading {
  readonly #scene: Phaser.Scene;
  readonly #toMenu: () => void;
  readonly #objects: Phaser.GameObjects.GameObject[] = [];
  readonly #route: FocusRoute;
  #button: McButton | null = null;
  #appButton: McButton | null = null;
  /** "Open in the desktop app" (#862): the web version on a desktop, while the replay loads. Null elsewhere. */
  readonly #openInApp: (() => void) | null;
  #failure: MessageKey | null = null;
  #left = false;
  /** What is loading: a shared replay, a live game (issue #876) or a replay file. The words follow it. */
  readonly #kind: ReplayLoadingKind;
  /** A room's join link (#880) on the web version on a desktop: no loading, just "Open in the desktop app" or continue. */
  readonly #joining: boolean;
  /** Goes on in the browser, while `appChoice` waits for that. */
  #continue: (() => void) | null = null;
  #chosen = false;
  /** The replay is open and going onto the board: leaving now would race that. */
  #locked = false;
  /** Waiting on the installed mod packs (`loadingMods`). */
  #mods = false;
  /** The live game's room says its password tries are spent and the opening is trying again by itself (#1454). */
  #busy = false;
  /** Boot has the fonts and the player's progress: Title can start, so the button can show. */
  #ready = false;
  /** When `ready` showed the buttons (wall clock). */
  #readyAt: number | null = null;
  #onReady: () => void = () => undefined;
  readonly #whenReady = new Promise<void>((resolve) => (this.#onReady = resolve));
  /** Boot has shut down: nothing more to draw. (`sys.isActive()` is still false while `create` runs.) */
  #gone = false;
  /** One of the title screen's pictures, drawn faded behind the panel once it has loaded. */
  readonly #art: TitleArt | null;

  /**
   * `toMenu` leaves for Title: Cancel while loading, Main menu after a failure. `openInApp`, when given, adds "Open in
   * the desktop app" over Cancel while the replay loads. `joining`: a join link's screen, which loads nothing and whose
   * `toMenu` goes on in the browser.
   */
  constructor(
    scene: Phaser.Scene,
    toMenu: () => void,
    openInApp: (() => void) | null = null,
    kind: ReplayLoadingKind = "shared",
    joining = false,
  ) {
    this.#scene = scene;
    this.#kind = kind;
    this.#joining = joining;
    this.#toMenu = toMenu;
    this.#openInApp = openInApp;
    this.#route = new FocusRoute(scene, { onCancel: () => this.#back(), primary: () => ACTION_ID });
    const { width, height } = scene.scale.gameSize;
    this.#art = pickTitleArtFor(TITLE_ART, titleArtSizeOf, { width, height }, pictureDensity());
    // Through the shared loader, as Title does: Title may load the same picture next.
    if (this.#art) ensurePictureLoaded(scene, this.#art, () => this.draw());
    scene.scale.on("resize", this.draw, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.#gone = true;
      scene.scale.off("resize", this.draw, this);
      this.#clear();
    });
    this.draw();
  }

  /** True once the player chose to leave (Cancel or Main menu): a replay that arrives after is not opened. */
  get left(): boolean {
    return this.#left;
  }

  /** Boot is ready for Title to start (fonts in, progress read): the button shows from here. */
  ready(): void {
    this.#ready = true;
    this.#readyAt = Date.now();
    this.draw();
    this.#onReady();
  }

  /**
   * Settles once the screen is `ready` and "Open in the desktop app" has been up long enough to be pressed
   * (`APP_OFFER_MS`), at once then when there is no such button or it was passed over: a replay that loads fast would
   * otherwise come before it was seen.
   */
  async appOfferShown(): Promise<void> {
    await this.#whenReady;
    if (!this.#openInApp || this.#chosen) return;
    const left = (this.#readyAt ?? 0) + APP_OFFER_MS - Date.now();
    if (left > 0) await new Promise((resolve) => setTimeout(resolve, left));
  }

  /**
   * Settles once the screen is `ready` and the player chose the browser over "Open in the desktop app", at once then when
   * there is no such button, they already did, or the link failed. For a question over this screen, which would cover the button for good.
   */
  async appChoice(): Promise<void> {
    await this.#whenReady;
    if (!this.#openInApp || this.#chosen || this.#left || this.#failure !== null) return;
    await new Promise<void>((resolve) => {
      this.#continue = resolve;
      this.draw();
    });
  }

  /** The file is in and the installed mod packs are still loading: the line says so (#858). */
  loadingMods(): void {
    if (this.#failure !== null || this.#locked) return;
    this.#mods = true;
    this.draw();
  }

  /** The room says its password tries are spent (`true`) or stops saying so: the line says the opening is trying again. */
  busy(on: boolean): void {
    if (this.#failure !== null || this.#locked || this.#busy === on) return;
    this.#busy = on;
    this.draw();
  }

  /** The replay is open and on its way to the board: Cancel goes, and the line says it is opening. */
  lock(): void {
    this.#locked = true;
    this.draw();
  }

  /** The replay couldn't be opened: say why, in place of the spinner. */
  fail(message: MessageKey): void {
    this.#locked = false;
    this.#continue = null;
    this.#failure = message;
    this.draw();
  }

  /** Off this screen, as its Cancel does. */
  leave(): void {
    if (this.#left || this.#locked || !this.#ready) return;
    this.#left = true;
    this.#toMenu();
  }

  /** The second button, Escape / B: on in the browser where that is the choice, else off this screen. */
  #back(): void {
    const goOn = this.#continue;
    if (!goOn) return this.leave();
    this.#continue = null;
    this.#chosen = true;
    this.draw();
    goOn();
  }

  #clear(): void {
    this.#button?.destroy();
    this.#button = null;
    this.#appButton?.destroy();
    this.#appButton = null;
    for (const object of this.#objects) {
      this.#scene.tweens.killTweensOf(object);
      object.destroy();
    }
    this.#objects.length = 0;
  }

  /** "Open in the desktop app" shows while the replay loads, beside Cancel, on the web version on a desktop. */
  get #hasAppButton(): boolean {
    return this.#openInApp !== null && this.#ready && this.#failure === null && !this.#locked;
  }

  /** Cancel while loading (once Boot is ready), Main menu after a failure; none while the replay is opening. */
  get #hasButton(): boolean {
    return this.#ready && (this.#failure !== null || !this.#locked);
  }

  /** Draws the screen for the current state and size (again after a resize, or once the fonts have arrived). */
  draw(): void {
    const scene = this.#scene;
    if (this.#gone) return;
    this.#clear();
    const { width, height } = scene.scale.gameSize;
    const failed = this.#failure !== null;
    // The title screen's own art, faded into the dark behind the panel (a plain dark ground until it has loaded).
    scene.cameras.main.setBackgroundColor(cssOf(surface.void.hex));
    const art = this.#art;
    if (art && scene.textures.exists(art.key)) {
      const frame = scene.textures.get(art.key).getSourceImage() as { width: number; height: number };
      const fit = coverFit(frame, { width, height });
      this.#objects.push(
        scene.add
          .image(width / 2, height / 2, art.key)
          .setScale(fit.scale)
          .setCrop(fit.cropX, fit.cropY, fit.cropWidth, fit.cropHeight)
          .setAlpha(ART_ALPHA),
      );
    }

    const joining = this.#joining && !failed;
    const choosing = joining || (this.#continue !== null && !failed);
    const headingText = t(
      failed ? "replay.link.failedHeading" : joining ? "join.link.heading" : WORDS[this.#kind].heading,
    );
    const heading = scene.add
      .text(0, 0, caseOf(typeRole.barTitle, headingText), textStyle(typeRole.barTitle, surface.paper.hex))
      .setOrigin(0.5, 0)
      .setAlign("center")
      .setWordWrapWidth(replayLinkBodyWidth(width));
    const body = scene.add
      .text(
        0,
        0,
        t(
          this.#failure ??
            (joining
              ? "join.link.body"
              : choosing
                ? "watch.link.choose"
                : this.#locked
                  ? WORDS[this.#kind].opening
                  : this.#busy
                    ? "watch.link.busy"
                    : this.#mods
                      ? "replay.link.mods"
                      : WORDS[this.#kind].loading),
        ),
        textStyle(typeRole.body, surface.paper.hex, 0.9),
      )
      .setFontSize(14)
      .setLineSpacing(3)
      .setOrigin(0.5, 0)
      .setAlign("center")
      .setWordWrapWidth(replayLinkBodyWidth(width));
    const layout = replayLinkScreenLayout({
      width,
      height,
      spinner: !failed && !choosing,
      headingHeight: heading.height,
      bodyHeight: body.height,
      buttonHeight: this.#hasButton ? (this.#hasAppButton ? hit.primary * 2 + APP_BUTTON_GAP : hit.primary) : 0,
    });

    const ground = scene.add.graphics();
    const { panel } = layout;
    ground.fillStyle(surface.ink.hex, 1).fillRect(panel.x, panel.y, panel.width, panel.height);
    ground.lineStyle(4, failed ? surface.paper.hex : accent.heroRed.hex, 1);
    ground.strokeRect(panel.x, panel.y, panel.width, panel.height);
    this.#objects.push(ground, heading, body);
    heading.setPosition(layout.heading.x, layout.heading.y).setDepth(1);
    body.setPosition(layout.body.x, layout.body.y).setDepth(1);

    if (layout.spinner) {
      const spinner = scene.add.graphics({ x: layout.spinner.x, y: layout.spinner.y });
      spinner.lineStyle(5, surface.paper.hex, 0.2).strokeCircle(0, 0, REPLAY_LINK_SPINNER_RADIUS);
      spinner.lineStyle(5, accent.heroRed.hex, 1);
      spinner.beginPath();
      spinner.arc(0, 0, REPLAY_LINK_SPINNER_RADIUS, 0, Math.PI * 0.6);
      spinner.strokePath();
      spinner.setDepth(1);
      this.#objects.push(spinner);
      // Reduced motion: the ring stays still; the line under it still says it is loading.
      if (!appSession().settings.reducedMotion) {
        scene.tweens.add({ targets: spinner, angle: 360, duration: 900, repeat: -1 });
      }
    }

    if (!this.#hasButton) {
      this.#route.set([], new Map());
      return;
    }
    const appRect = this.#hasAppButton ? { ...layout.button, height: hit.primary } : null;
    const rect = appRect
      ? { ...layout.button, y: appRect.y + hit.primary + APP_BUTTON_GAP, height: hit.primary }
      : layout.button;
    const activate = (): void => this.#back();
    const stops = new Map<string, FocusStop>();
    if (appRect && this.#openInApp) {
      const openInApp = this.#openInApp;
      this.#appButton = new McButton(scene, {
        kind: "primary",
        label: t("replay.link.openInApp"),
        type: BUTTON_TYPE,
        rect: appRect,
        onClick: openInApp,
      });
      stops.set(APP_ID, { rect: appRect, activate: openInApp });
    }
    this.#button = new McButton(scene, {
      kind: failed ? "primary" : "secondary",
      label: t(failed ? "replay.link.mainMenu" : choosing ? "join.link.continue" : "replay.link.cancel"),
      type: BUTTON_TYPE,
      rect,
      onClick: activate,
    });
    stops.set(ACTION_ID, { rect, activate });
    this.#route.set(appRect ? [APP_ID, ACTION_ID] : [ACTION_ID], stops);
  }
}
