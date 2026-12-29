/**
 * The dark mode toggle (#459): a moon or a sun at the top of every screen (`view/theme-button.ts` says where). A tap
 * flips Settings' "Dark mode" and every screen on the table recolors in place (`ui/color-scheme-phaser.ts`).
 *
 * Like the music, language and Report buttons it runs for the whole session from Boot as chrome and follows its slot
 * every frame. It paints nothing and takes no press itself: it places the tab, hides it where the rules say (under a
 * pop-up, where the Title draws its own), and publishes its box (`ui/chrome-state.ts`); the Lit chrome layer
 * (`dom/chrome-layer.ts`, `mc-theme-tab` in `@mc/ui`) draws it and calls `toggle()`. A controller reaches it on every
 * screen that shows it (#735): a stop in the top row beside the language button on Title and the table (the table's
 * own route, `view/focus.ts`), and where it floats at the top centre, Up from a stop with nothing above it
 * (`scenes/focus-route.ts`), so it never joins Tab's walk or a sheet's narrowed route. Settings > Display > Dark mode
 * flips the same switch.
 */
import Phaser from "phaser";
import { setThemeTab } from "@mc/ui";
import { appSession } from "../session.js";
import { setChromeButton } from "../ui/chrome-state.js";
import { chromeDrawnByDom } from "../ui/dom-chrome.js";
import { musicSlots } from "../ui/music-slot.js";
import { setShownThemeButton, themeSlots } from "../ui/theme-slot.js";
import { colorScheme } from "../view/color-scheme.js";
import { languageSlotBeside } from "../view/language-button.js";
import type { Rect } from "../view/layout.js";
import { reportButtonSlot } from "../view/report-button.js";
import { floatingThemeSlot, floatsOver, themeHitRect, themeSlotBeside } from "../view/theme-button.js";
import { CHROME_SCENES, SCENES } from "./keys.js";

/** The scenes that sort themselves above the screens (the chrome, its popups and the music scene). */
const ABOVE_SCREENS: ReadonlySet<string> = new Set([
  ...CHROME_SCENES,
  SCENES.languagePopup,
  SCENES.musicPlayer,
  SCENES.reportIssue,
  SCENES.music,
]);

export class ThemeButtonScene extends Phaser.Scene {
  #rect: Rect | null = null;
  /** The screen under draws this button itself in the DOM (`ui/dom-chrome.ts`): placed, but not drawn by the layer. */
  #dom = false;

  constructor() {
    super(SCENES.themeButton);
  }

  create(): void {
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      setShownThemeButton(null);
      setThemeTab(null);
      setChromeButton("theme", { rect: null, lit: false });
    });
    this.#place(null);
    // Dev-only hook: where the button is and which scheme is up, for headless screenshots and click-throughs.
    if (__MC_TEST_HOOKS__) {
      (window as unknown as { __mcThemeButtonDebug?: unknown }).__mcThemeButtonDebug = {
        rect: () => this.#rect,
        scheme: () => colorScheme(),
      };
    }
  }

  override update(): void {
    this.#follow();
    setChromeButton("theme", { rect: this.#dom || !this.sys.settings.visible ? null : this.#rect, lit: false });
  }

  #follow(): void {
    const manager = this.scene.manager;
    const screens = manager.getScenes(true).filter((scene) => !ABOVE_SCREENS.has(scene.scene.key));
    const top = screens.at(-1)?.scene.key;
    if (top && manager.getIndex(SCENES.themeButton) < manager.getIndex(top)) manager.moveAbove(top, SCENES.themeButton);
    this.#dom = false;
    // Nothing to sit on until Boot has handed over to a screen.
    if (!top || top === SCENES.boot) {
      this.#place(null);
      return;
    }
    const own = themeSlots().get(top);
    if (own) {
      this.#place(own === "menu" ? null : own);
      return;
    }
    const running = manager
      .getScenes(true)
      .map((scene) => ({ key: scene.scene.key, visible: scene.sys.settings.visible }));
    const slot = reportButtonSlot(running, musicSlots());
    this.#dom = chromeDrawnByDom(slot?.key);
    if (slot) this.#place(themeSlotBeside(languageSlotBeside(slot.rect)));
    else this.#place(floatsOver(top) ? floatingThemeSlot(this.scale.gameSize) : null);
  }

  /** Read by the debug snapshot (`ui/debug-dump.ts`). */
  debugState(): Record<string, unknown> {
    return { rect: this.#rect, scheme: colorScheme() };
  }

  /** What a tap does. */
  toggle(): void {
    const session = appSession();
    session.settings = { ...session.settings, darkMode: !session.settings.darkMode };
  }

  #place(rect: Rect | null): void {
    const same =
      rect === this.#rect ||
      (rect !== null &&
        this.#rect !== null &&
        rect.x === this.#rect.x &&
        rect.y === this.#rect.y &&
        rect.width === this.#rect.width &&
        rect.height === this.#rect.height);
    if (same) return;
    this.#rect = rect;
    setShownThemeButton(rect);
    // The one place the tab's box is published: every top bar (`mc-top-bar`) keeps its title clear of the press area.
    const press = rect ? themeHitRect(rect) : null;
    setThemeTab(press ? { left: press.x, right: press.x + press.width, bottom: press.y + press.height } : null);
  }
}
