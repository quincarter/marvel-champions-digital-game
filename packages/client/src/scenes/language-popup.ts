/**
 * What the card language button opens (#337, `scenes/language-button.ts`), over whatever screen is up.
 *
 * `menu` (the web, where the bundle carries every language): a short list under the button, one row per language by its
 * own name, the current one marked with a check. Choosing a row sets `Settings.cardLanguage`, which every screen's card
 * art follows (`session.ts`), and closes it.
 *
 * `info` (a native install, which carries one language): "Other languages". Which languages exist, which one this
 * install's art is in, why each is its own download, and two links that open the real browser: the downloads page and
 * the browser version that has every language.
 *
 * Tapping outside, the close button or Escape closes either. While it is up every other scene's input is off (and back
 * on after), as the Report panel does, so the Escape or tap that closes it never reaches the screen under it.
 *
 * The scene is an `OverlayScene` (`scenes/overlay/overlay-scene.ts`) over `mc-language-menu` (`@mc/ui`): it sets the
 * model and handles `mc-activate`; the element draws the list or the note.
 */
import { artLanguageNow } from "../art/art-source.js";
import type { CardLanguage } from "../art/card-language.js";
import { surface } from "../tokens.js";
import type { Rect } from "../view/layout.js";
import { languageMenuModelOf } from "../view/language-menu-model.js";
import { isNativeShell, openExternal } from "../platform/platform.js";
import { DOWNLOADS_URL, WEB_VERSION_URL, type LanguagePopupMode } from "../view/language-button.js";
import { appSession } from "../session.js";
import { SCENES } from "./keys.js";
import { OverlayScene } from "./overlay/overlay-scene.js";

export interface LanguagePopupData {
  readonly mode: LanguagePopupMode;
  /** The language button, which the list hangs from. */
  readonly anchor: Rect;
  /** Opened by pad or keyboard: focus starts on the current language (or the note's first link), ready to press. */
  readonly focused?: boolean;
}

export class LanguagePopupOverlay extends OverlayScene<"mc-language-menu"> {
  #mode: LanguagePopupMode = "menu";
  #anchor: Rect = { x: 0, y: 0, width: 56, height: 34 };
  #focused = false;

  constructor() {
    super(SCENES.languagePopup);
  }

  init(data: Partial<LanguagePopupData>): void {
    this.#mode = data.mode ?? "menu";
    if (data.anchor) this.#anchor = data.anchor;
    this.#focused = data.focused ?? false;
  }

  create(): void {
    // Under the panel Phaser still hit-tests a press: the shield keeps it from reaching the screen under, and answers a
    // tap on the language button itself (a hole in the panel, whose own scene this one switched off) as "close".
    this.openOverlay({
      tag: "mc-language-menu",
      silence: { where: () => true },
      shield: (pointer) => {
        const a = this.#anchor;
        if (pointer.x >= a.x && pointer.x <= a.x + a.width && pointer.y >= a.y && pointer.y <= a.y + a.height)
          this.scene.stop();
      },
      redraw: () => this.#draw(),
      onPress: (key) => this.#press(key),
      route: {},
    });
    this.#draw();
  }

  #press(key: string): void {
    if (key === "outside" || key === "close") this.scene.stop();
    else if (key === "downloads") openExternal(DOWNLOADS_URL);
    else if (key === "web") openExternal(WEB_VERSION_URL);
    else this.#choose(key as CardLanguage);
  }

  #choose(language: CardLanguage): void {
    const session = appSession();
    if (session.settings.cardLanguage !== language) session.settings = { ...session.settings, cardLanguage: language };
    // The installed app: the cards of a language not downloaded yet start coming in (Wi-Fi only, under the strip and
    // Settings), for a player who has been through the first-launch flow; the web never loads the downloader.
    if (isNativeShell()) {
      void import("../views/media-setup/mount-media-setup.js").then((m) => m.catchUpMedia()).catch(() => undefined);
    }
    this.scene.stop();
  }

  #draw(): void {
    const { width, height } = this.scale.gameSize;
    const menu = this.#mode === "menu";
    this.present(
      (element) => {
        element.model = languageMenuModelOf(this.#mode, this.#anchor, { width, height }, artLanguageNow());
      },
      {
        order: (stops) => (menu ? [...stops.keys()] : ["downloads", "web", "close"]),
        ...(menu ? { color: surface.paper.hex } : {}),
        then: () => {
          if (!this.#focused) return;
          this.#focused = false;
          this.route?.focusKey(menu ? artLanguageNow() : "downloads");
        },
      },
    );
  }
}
