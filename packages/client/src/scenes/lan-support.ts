/**
 * "LAN games: what works where" (#956): a dialog over Play online, on every platform, that says which devices can host a LAN
 * game, find one and join one by its link (`view/lan-support-table.ts`, kept in step with `docs/lan-games.md`). It touches
 * nothing in a room, so it opens and closes whatever Play online is doing. "Full guide" opens the docs page outside the game
 * (`openExternal`) and leaves this open; Close, Escape, B and a tap on the scrim leave.
 *
 * One element, `mc-lan-support-dialog` (`views/online/`), mounted as an overlay (`OverlayScene`).
 */
import "@mc/ui";
import "../views/online/mc-lan-support-dialog/mc-lan-support-dialog.js";
import { artLanguageNow } from "../art/art-source.js";
import { openExternal } from "../platform/platform.js";
import { lanSupportModelOf } from "../view/lan-support-model.js";
import { lanGuideUrl } from "../view/lan-support-table.js";
import { SCENES } from "./keys.js";
import { OverlayScene } from "./overlay/overlay-scene.js";

/** The height a dialog button's glyph is drawn for. */
const BUTTON_HEIGHT = 44;

export class LanSupportOverlay extends OverlayScene<"mc-lan-support-dialog"> {
  constructor() {
    super(SCENES.lanSupport);
  }

  create(): void {
    this.openOverlay({
      tag: "mc-lan-support-dialog",
      glyphs: true,
      redraw: () => this.#draw(),
      route: { onCancel: () => this.close(), primary: () => null },
      onDismiss: () => this.close(),
    });
    this.overlay?.element.addEventListener("mc-lan-support", (event) => {
      const detail = event.detail;
      if (detail.type === "dismiss" || !this.takePress()) return;
      if (detail.key === "guide") openExternal(lanGuideUrl(artLanguageNow()));
      else this.close();
    });
    this.#draw();
  }

  #draw(): void {
    const glyphs = this.glyphs;
    if (!glyphs || this.leaving) return;
    glyphs.reset();
    const cancel = glyphs.glyph("cancel", ["cancel"], "paper", BUTTON_HEIGHT);
    const model = lanSupportModelOf(cancel ? { close: cancel } : {});
    this.present((element) => {
      element.model = model;
    });
    glyphs.settled();
  }
}
