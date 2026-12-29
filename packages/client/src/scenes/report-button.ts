/**
 * The Report button (#176): a bug icon in the top bar of the screen the player is on, which opens "Report an issue"
 * (`scenes/report-issue.ts`). Where it is drawn, and when it hides, is `view/report-button.ts`.
 *
 * It runs for the whole session from Boot, kept above every other scene, so it stays usable under the in-game
 * overlays that leave the Board's top bar showing. It is chrome, not an overlay: it never covers a search field
 * (`ui/widgets.ts`'s `CHROME_SCENES` check) and never turns another scene's input off. It paints nothing and takes no
 * press itself: it follows the slot and publishes where the button is (`ui/chrome-state.ts`); the Lit chrome layer
 * (`dom/chrome-layer.ts`) draws it and calls `openReportIssue`.
 */
import Phaser from "phaser";
import { overlays } from "../services/overlays.js";
import type { ScreenHost } from "../services/screen-host.js";
import { setChromeButton, setChromeHost } from "../ui/chrome-state.js";
import { reportSlots, setShownReportButton } from "../ui/report-slot.js";
import { reportButtonSlot } from "../view/report-button.js";
import type { Rect } from "../view/layout.js";
import { chromeDrawnByDom } from "../ui/dom-chrome.js";
import { SCENES } from "./keys.js";

export class ReportButtonScene extends Phaser.Scene {
  #rect: Rect | null = null;

  constructor() {
    super(SCENES.reportButton);
  }

  create(): void {
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      setShownReportButton(null);
      setChromeHost(null);
      setChromeButton("report", { rect: null, lit: false });
    });
    this.#place(null);
  }

  /**
   * Follows the slot every frame, since screens and overlays come and go without telling this scene, and stays on
   * top: a few screens bring their own overlay to the top of the scene list (Inspect over Set cards,
   * `scenes/board/searched-pick-sheet.ts` and `scenes/boot.ts`).
   */
  override update(): void {
    const manager = this.scene.manager;
    const last = manager.scenes.length - 1;
    const panelUp = manager.isActive(SCENES.reportIssue);
    if (panelUp && manager.getIndex(SCENES.reportIssue) !== last) manager.bringToTop(SCENES.reportIssue);
    else if (!panelUp && manager.getIndex(SCENES.reportButton) !== last) manager.bringToTop(SCENES.reportButton);
    const running = manager
      .getScenes(true)
      .map((scene) => ({ key: scene.scene.key, visible: scene.sys.settings.visible }));
    const slot = reportButtonSlot(running, reportSlots());
    this.#place(slot?.rect ?? null);
    setChromeHost(slot?.key ?? null);
    // The Report panel hides this scene while it is up (`scenes/report-issue.ts`).
    const hidden = chromeDrawnByDom(slot?.key) || !this.sys.settings.visible;
    setChromeButton("report", { rect: hidden ? null : this.#rect, lit: false });
  }

  /** Read by the debug snapshot (`ui/debug-dump.ts`). */
  debugState(): Record<string, unknown> {
    return { rect: this.#rect };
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
    setShownReportButton(rect);
  }
}

/** Opens the report panel over whatever is on screen, once. */
export function openReportIssue(_screen?: Phaser.Scene | ScreenHost): void {
  overlays.openReport();
}
