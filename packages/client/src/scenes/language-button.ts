/**
 * The card language button (#337): a globe and the language's code ("EN", "ES") in the top bar, just left of the music
 * button, on every screen that leaves the music button a slot (`ui/music-slot.ts`: the table and Title). A globe rather
 * than a flag, because a flag names a country and not a language. It shows the language the card art is drawn in now
 * (`artLanguageNow`), so it follows a change made in Settings too.
 *
 * A tap opens `scenes/language-popup.ts`: the list to pick from on the web, the "Other languages" note on a native
 * install, which carries one language only. A second tap closes it again.
 *
 * Like the music and Report buttons it runs for the whole session from Boot as chrome and follows the slot every
 * frame. It paints nothing and takes no press itself: it places the button, anchors the pop-up to it and publishes
 * where it is (`ui/chrome-state.ts`); the Lit chrome layer (`dom/chrome-layer.ts`) draws it and calls `toggle()`.
 */
import Phaser from "phaser";
import { artLanguageNow } from "../art/art-source.js";
import { availableCardLanguages } from "../art/card-language.js";
import { setChromeButton } from "../ui/chrome-state.js";
import { musicSlots, setShownLanguageButton } from "../ui/music-slot.js";
import { reportButtonSlot } from "../view/report-button.js";
import type { Rect } from "../view/layout.js";
import { languageCodeOf, languagePopupMode, languageSlotBeside } from "../view/language-button.js";
import { isNativeShell } from "../platform/platform.js";
import { chromeDrawnByDom } from "../ui/dom-chrome.js";
import { SCENES } from "./keys.js";

/** The scenes that sort themselves above the screens (the same set the music button keeps clear of). */
const ABOVE_SCREENS: ReadonlySet<string> = new Set([
  SCENES.languageButton,
  SCENES.languagePopup,
  SCENES.themeButton,
  SCENES.musicButton,
  SCENES.musicPlayer,
  SCENES.reportButton,
  SCENES.reportIssue,
  SCENES.music,
  SCENES.powerSavingNotice,
  SCENES.achievementToast,
  SCENES.syncPrompt,
  SCENES.syncSetupNotice,
]);

/** Dev only: `?nativelang` shows the native install's "Other languages" note in a browser. */
function forcedInfo(): boolean {
  return import.meta.env.DEV && new URLSearchParams(globalThis.location?.search ?? "").has("nativelang");
}

export class LanguageButtonScene extends Phaser.Scene {
  #rect: Rect | null = null;
  /** The screen under draws this button itself in the DOM (`ui/dom-chrome.ts`): placed, but not drawn by the layer. */
  #dom = false;

  constructor() {
    super(SCENES.languageButton);
  }

  create(): void {
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      setShownLanguageButton(null);
      setChromeButton("language", { rect: null, lit: false });
    });
    this.#place(null);
    // Headless click-through hook only: where the button is and what it says, for the e2e specs.
    if (import.meta.env.DEV) {
      (window as unknown as { __mcLanguageButtonDebug?: unknown }).__mcLanguageButtonDebug = {
        rect: () => this.#rect,
        label: () => languageCodeOf(artLanguageNow()),
      };
    }
  }

  override update(): void {
    const manager = this.scene.manager;
    const screens = manager.getScenes(true).filter((scene) => !ABOVE_SCREENS.has(scene.scene.key));
    const top = screens.at(-1)?.scene.key;
    const popupUp = manager.isActive(SCENES.languagePopup);
    if (top && popupUp && manager.getIndex(SCENES.languagePopup) < manager.getIndex(top)) {
      manager.moveAbove(top, SCENES.languagePopup);
    }
    const under = popupUp ? SCENES.languagePopup : top;
    if (under && manager.getIndex(SCENES.languageButton) < manager.getIndex(under)) {
      manager.moveAbove(under, SCENES.languageButton);
    }
    const running = manager
      .getScenes(true)
      .map((scene) => ({ key: scene.scene.key, visible: scene.sys.settings.visible }));
    const slot = reportButtonSlot(running, musicSlots());
    this.#place(slot ? languageSlotBeside(slot.rect) : null);
    this.#dom = chromeDrawnByDom(slot?.key);
    // Lit while its popup is open.
    setChromeButton("language", {
      rect: this.#dom || !this.sys.settings.visible ? null : this.#rect,
      lit: popupUp,
    });
  }

  /** Read by the debug snapshot (`ui/debug-dump.ts`). */
  debugState(): Record<string, unknown> {
    return { rect: this.#rect };
  }

  /** What a tap does; pad and keyboard focus ask for `focused`, so the list opens with focus on it. */
  toggle(focused = false): void {
    const rect = this.#rect;
    if (!rect) return;
    if (this.scene.isActive(SCENES.languagePopup)) {
      this.scene.stop(SCENES.languagePopup);
      return;
    }
    this.scene.launch(SCENES.languagePopup, {
      mode: languagePopupMode(availableCardLanguages().length, isNativeShell(), forcedInfo()),
      anchor: rect,
      focused,
    });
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
    setShownLanguageButton(rect);
  }
}
