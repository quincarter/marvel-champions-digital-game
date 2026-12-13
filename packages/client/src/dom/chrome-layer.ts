/**
 * The one chrome layer: the dark mode tab and the music, language and report buttons, drawn once as a Lit element
 * (`mc-chrome-layer`, `@mc/ui`) in the panel layer above every screen's page. Nothing is cut out of a panel for them.
 *
 * The four chrome scenes (`scenes/theme-button.ts` and its siblings) keep the placement: they follow the slot of the
 * screen that is up every frame, hide the buttons where the rules say (`view/report-button.ts`, `floatsOver`), and
 * publish where each is to `ui/chrome-state.ts`. This layer draws what they publish and sends a press back to the
 * scene that owns the button's behaviour (the toggle, the pop-ups), so the focus route and the Title's keys, which
 * call the scenes directly, press the same thing.
 *
 * A card popover is drawn on the canvas, under this layer: the layer cuts the popover's rect out of itself
 * (`ui/chrome-cover.ts`), so the enlarged card is never covered by a button or a toast (#1487).
 */
import type Phaser from "phaser";
import "@mc/ui";
import type { ChromeKey, McChromeLayer, ToastActionDetail } from "@mc/ui";
import { onLanguageChange } from "../language-change.js";
import type { LanguageButtonScene } from "../scenes/language-button.js";
import { SCENES } from "../scenes/keys.js";
import type { MusicButtonScene } from "../scenes/music-button.js";
import { openReportIssue } from "../scenes/report-button.js";
import type { ThemeButtonScene } from "../scenes/theme-button.js";
import { chromeCovers, onChromeCoverChange } from "../ui/chrome-cover.js";
import { onChromeChange } from "../ui/chrome-state.js";
import { onToastsChange, pressToast } from "../ui/toast-state.js";
import { onColorSchemeChange } from "../view/color-scheme.js";
import { chromeLayerInput } from "../view/chrome-layer-model.js";
import { clipWithHoles } from "./dom-region.js";
import { uiLayer } from "./ui-layer.js";

let mounted: (() => void) | null = null;

/** Mounts the layer in the panel layer, once. Returns what takes it down. */
export function mountChromeLayer(game: Phaser.Game): () => void {
  if (mounted) return mounted;
  const element = document.createElement("mc-chrome-layer") as McChromeLayer;
  const draw = (): void => {
    element.input = chromeLayerInput();
  };
  const giveWay = (): void => {
    const { width, height } = game.scale.gameSize;
    element.style.clipPath = clipWithHoles({ x: 0, y: 0, width, height }, chromeCovers()) ?? "";
  };
  const scene = <T extends Phaser.Scene>(key: string): T | null => game.scene.getScene(key) as T | null;
  const press: Record<ChromeKey, () => void> = {
    theme: () => scene<ThemeButtonScene>(SCENES.themeButton)?.toggle(),
    language: () => scene<LanguageButtonScene>(SCENES.languageButton)?.toggle(),
    music: () => scene<MusicButtonScene>(SCENES.musicButton)?.togglePlayer(),
    report: () => {
      const owner = scene(SCENES.reportButton);
      if (owner) openReportIssue(owner);
    },
  };
  element.addEventListener("mc-pressed", (event) => {
    const action = (event as CustomEvent<{ action: ChromeKey }>).detail.action;
    press[action]?.();
  });
  element.addEventListener("mc-toast-action", (event) => {
    const { key, action } = (event as CustomEvent<ToastActionDetail>).detail;
    pressToast(key, action);
  });
  const stops = [
    onChromeChange(draw),
    onToastsChange(draw),
    onColorSchemeChange(draw),
    onLanguageChange(draw),
    onChromeCoverChange(giveWay),
  ];
  // The clip is drawn against the screen's size, so a resize under a card that stays up draws it again.
  game.scale.on("resize", giveWay);
  stops.push(() => game.scale.off("resize", giveWay));
  uiLayer(game).append(element);
  draw();
  giveWay();
  mounted = () => {
    mounted = null;
    for (const stop of stops) stop();
    element.remove();
  };
  return mounted;
}
