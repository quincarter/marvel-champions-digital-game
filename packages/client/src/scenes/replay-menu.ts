/**
 * The menu of a replay watched on an upright phone's table of loose cards (#659): what its bar has no room for (Share link,
 * the exports, Inspect table, the round jumps, moving the bar), then what the title bar's one row leaves out (Settings,
 * Music, Report, dark mode, the language), as Pause holds them in a game.
 *
 * It decides nothing: `replay-transport.ts` says which controls there are now and does what a press asks, once this has
 * closed and the table is its own again.
 */
import "@mc/ui";
import "../components/replay/mc-replay-menu/mc-replay-menu.js";
import type { ReplayMenuItem } from "../components/replay/mc-replay-menu/mc-replay-menu.types.js";
import { artLanguageNow } from "../art/art-source.js";
import { availableCardLanguages } from "../art/card-language.js";
import { t } from "../i18n/translate.js";
import { onLanguageChange } from "../language-change.js";
import { inputDevice } from "../platform/input-device.js";
import { overlays } from "../services/overlays.js";
import { appSession } from "../session.js";
import { languageCodeOf, languagePopupMode } from "../view/language-button.js";
import type { TransportControl } from "../view/replay-transport-model.js";
import { SCENES } from "./keys.js";
import { OverlayScene } from "./overlay/overlay-scene.js";

export interface ReplayMenuData {
  /** The replay's own controls as they stand now: asked again on every draw. */
  readonly controls: () => readonly {
    readonly id: TransportControl;
    readonly label: string;
    readonly enabled: boolean;
  }[];
  readonly act: (control: TransportControl) => void;
}

const BENEATH = [SCENES.board, SCENES.replayTransport, SCENES.villainPhase] as const;

export class ReplayMenuOverlay extends OverlayScene<"mc-replay-menu"> {
  #data: ReplayMenuData = { controls: () => [], act: () => undefined };

  constructor() {
    super(SCENES.replayMenu);
  }

  create(data: ReplayMenuData): void {
    this.#data = data;
    this.openOverlay({
      tag: "mc-replay-menu",
      silence: BENEATH,
      holdForPad: true,
      motion: true,
      redraw: () => this.#draw(),
      onPress: (key) => this.#pressed(key),
      route: { blocked: () => overlays.isOpen(SCENES.languagePopup) },
    });
    const unLanguage = onLanguageChange(() => this.#draw());
    this.events.once("shutdown", () => unLanguage());
    this.#draw();
  }

  #pressed(key: string): void {
    switch (key) {
      case "close":
        return this.close();
      case "settings":
        return this.close(() => overlays.openSettings());
      case "music":
        return this.close(() => overlays.openMusicPlayer());
      case "report":
        return this.close(() => overlays.openReport());
      case "darkMode": {
        const session = appSession();
        session.settings = { ...session.settings, darkMode: !session.settings.darkMode };
        return this.#draw();
      }
      case "language":
        return this.#openLanguage();
    }
    const control = this.#data.controls().find(({ id }) => id === key);
    if (control?.enabled) this.close(() => this.#data.act(control.id));
  }

  #openLanguage(): void {
    const anchor = this.rectOfStop("language");
    if (!anchor) return;
    overlays.toggleLanguage({
      mode: languagePopupMode(availableCardLanguages().length),
      anchor,
      focused: !inputDevice().mouseMoving,
    });
  }

  #draw(): void {
    const app = (key: string, label: string): ReplayMenuItem => ({ key, label, enabled: true });
    this.present((element) => {
      element.model = {
        heading: t("replay.title"),
        groups: [
          this.#data.controls().map(({ id, label, enabled }) => ({ key: id, label, enabled })),
          [
            app("settings", t("settings.title")),
            app("music", t("pause.music")),
            app("report", t("pause.reportLong")),
            app("darkMode", t(appSession().settings.darkMode ? "pause.darkMode.on" : "pause.darkMode.off")),
            app("language", t("pause.language", { code: languageCodeOf(artLanguageNow()) })),
          ],
        ],
        closeLabel: t("common.close"),
      };
    });
  }
}
