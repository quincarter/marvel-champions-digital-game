/**
 * The menu of a replay watched on an upright phone's table of loose cards (#659): what its bar has no room for (Share link,
 * the exports, Inspect table, the round jumps, moving the bar), then the game log and what the title bar's one row leaves
 * out (Settings, Music, Report, dark mode, the language), as Pause holds them in a game.
 *
 * It decides nothing: `replay-transport.ts` says which controls there are now, does what a press asks once this has closed
 * and the table is its own again, and asks for a new draw (`refresh`) whenever its own state changes. A control's key or
 * pad button presses its row here too (`replay-input.ts`), but for those the menu itself is walked with.
 */
import "@mc/ui";
import type { ControlGlyph, PopupButton } from "@mc/ui";
import "../components/replay/mc-replay-menu/mc-replay-menu.js";
import { artLanguageNow } from "../art/art-source.js";
import { t } from "../i18n/translate.js";
import { onLanguageChange } from "../language-change.js";
import { overlays } from "../services/overlays.js";
import { appSession } from "../session.js";
import { hit } from "../tokens.js";
import { languageCodeOf } from "../view/language-button.js";
import type { TransportControl } from "../view/replay-transport-model.js";
import { flipDarkMode, toggleLanguageList } from "./app-switches.js";
import { currentKeyboardHand, inputOwnedElsewhere } from "./board/input.js";
import { SCENES } from "./keys.js";
import { OverlayScene } from "./overlay/overlay-scene.js";
import { controlSpecs, menuControlOfKey, menuPadOf, menuSpecs, PadPresses } from "./replay-input.js";

export interface ReplayMenuData {
  /** The replay's own controls as they stand now: asked again on every draw. */
  readonly controls: () => readonly {
    readonly id: TransportControl;
    readonly label: string;
    readonly enabled: boolean;
  }[];
  readonly act: (control: TransportControl) => void;
  /** The table's game log, whose line a phone's title bar may have no room for. */
  readonly log: { readonly open: () => boolean; readonly toggle: () => void };
}

const BENEATH = [SCENES.board, SCENES.replayTransport, SCENES.villainPhase] as const;

export class ReplayMenuOverlay extends OverlayScene<"mc-replay-menu"> {
  #data: ReplayMenuData = {
    controls: () => [],
    act: () => undefined,
    log: { open: () => false, toggle: () => undefined },
  };
  readonly #pads = new PadPresses();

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
      glyphs: true,
      redraw: () => this.#draw(),
      onPress: (key) => this.#pressed(key),
      route: { blocked: () => overlays.isOpen(SCENES.languagePopup) },
    });
    this.#pads.settle();
    this.input.keyboard?.on("keydown", this.#onKey, this);
    const unLanguage = onLanguageChange(() => this.#draw());
    this.events.once("shutdown", () => {
      this.input.keyboard?.off("keydown", this.#onKey, this);
      unLanguage();
    });
    this.#draw();
  }

  override update(): void {
    // Read every frame, so a button held through a pop-up over this is no press once that has closed.
    const pads = this.#pads.read();
    if (this.#held()) return;
    const pressed = this.#data.controls().find(({ id }) => {
      const button = menuPadOf(id);
      return button !== null && pads.some((pad) => pad.pressed(button));
    });
    if (pressed) this.#shortcut(pressed.id);
  }

  /** The transport's state changed under the menu (the link is ready, a live game has moved on). */
  refresh(): void {
    if (this.overlay && !this.leaving) this.#draw();
  }

  /** The bar this belongs to is gone (the phone was turned): it goes, with the list it opened. */
  dismiss(): void {
    if (this.leaving) return;
    if (overlays.isOpen(SCENES.languagePopup)) overlays.close(SCENES.languagePopup);
    this.close();
  }

  #held(): boolean {
    return this.leaving || overlays.isOpen(SCENES.languagePopup) || inputOwnedElsewhere(this);
  }

  #onKey(event: KeyboardEvent): void {
    if (this.#held() || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    const control = menuControlOfKey(event, currentKeyboardHand());
    if (control === null || !this.#data.controls().some(({ id }) => id === control)) return;
    event.preventDefault();
    this.#shortcut(control);
  }

  #shortcut(control: TransportControl): void {
    if (this.takePress()) this.#pressed(control);
  }

  #pressed(key: string): void {
    switch (key) {
      case "close":
        return this.close();
      case "log":
        return this.close(() => this.#data.log.toggle());
      case "settings":
        return this.close(() => overlays.openSettings());
      case "music":
        return this.close(() => overlays.openMusicPlayer());
      case "report":
        return this.close(() => overlays.openReport());
      case "darkMode":
        flipDarkMode();
        return this.#draw();
      case "language": {
        const anchor = this.rectOfStop("language");
        if (anchor) toggleLanguageList(anchor);
        return;
      }
    }
    const control = this.#data.controls().find(({ id }) => id === key);
    if (control?.enabled) this.close(() => this.#data.act(control.id));
  }

  #draw(): void {
    const controls = this.#data.controls();
    const row = (key: string, label: string, more: Partial<PopupButton> = {}): PopupButton => ({
      key,
      label,
      kind: "secondary",
      ...more,
    });
    const glyphs: Record<string, ControlGlyph> = {};
    const drawer = this.glyphs;
    drawer?.reset();
    for (const { id } of controls) {
      const glyph = drawer?.glyph(id, [], "paper", hit.primary, "inside", menuSpecs(id));
      if (glyph) glyphs[id] = glyph;
    }
    const close = drawer?.glyph("close", [], "ink", hit.primary, "inside", controlSpecs("exit"));
    if (close) glyphs.close = close;
    drawer?.settled();
    this.present((element) => {
      element.model = {
        heading: t("replay.title"),
        groups: [
          controls.map(({ id, label, enabled }) => row(id, label, enabled ? {} : { disabled: "" })),
          [
            row("log", t("log.title"), { selected: this.#data.log.open() }),
            row("settings", t("settings.title")),
            row("music", t("pause.music")),
            row("report", t("pause.reportLong")),
            row("darkMode", t(appSession().settings.darkMode ? "pause.darkMode.on" : "pause.darkMode.off")),
            row("language", t("pause.language", { code: languageCodeOf(artLanguageNow()) })),
          ],
        ],
        close: { key: "close", label: t("common.close"), kind: "primary" },
        glyphs,
      };
    });
  }
}
