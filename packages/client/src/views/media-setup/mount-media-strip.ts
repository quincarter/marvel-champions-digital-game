/**
 * The download strip over the installed app's Lit pages (#1486): while media downloads in the background (the player
 * left the splash with Play now, or the cards are in and the music still comes), a thin strip along the top of the page
 * shows the percent, what is downloading and the time left, and goes when the download does.
 *
 * It shows over routed Lit pages only (`mc-app[data-canvas="hidden"]`: the canvas is hidden, nothing Phaser draws is on
 * screen), never over the table, a canvas overlay or a DOM overlay (Settings, Rules), so it cannot cover a table control. It does not overlap the page
 * either: it reserves its height above the page outlet (`--mc-media-strip-reserve`, read by `#mc-outlet` in
 * `index.html`), so the page lays out in what is left; the floating dark mode tab (`mc-chrome-layer`) moves down with it. The strip itself takes no focus and no press.
 */
import { artLanguageNow } from "../../art/art-source.js";
import "../../components/media-setup/mc-media-strip/mc-media-strip.js";
import type { McMediaStrip } from "../../components/media-setup/mc-media-strip/McMediaStrip.js";
import { en } from "../../i18n/en.js";
import { t } from "../../i18n/translate.js";
import { mediaDownload, type MediaDownloadStore } from "../../shared/stores/media-download.store.js";
import { watch } from "../../shared/stores/signals.js";
import { minutesLeft, percentLabel } from "../../view/media-setup-model.js";
import { readableBox } from "../../view/media-download-model.js";
import { stripBox, stripKind } from "../../view/media-settings-model.js";

const RESERVE = "--mc-media-strip-reserve";

let started = false;

/**
 * Whether a routed Lit page is the screen: the canvas is hidden and nothing of the table is on show. Not while an overlay is
 * over it (the overlay layer makes the outlet `inert`): an overlay draws its own top bar, which the strip would cover.
 */
export function litPageUp(app: Element | null): boolean {
  return app?.getAttribute("data-canvas") === "hidden" && app.querySelector("#mc-outlet[inert]") === null;
}

/** The strip's words, from the store's numbers. */
export function stripWords(store: MediaDownloadStore): {
  percent: string;
  heading: string;
  detail: string;
  fraction: number;
} {
  const lang = artLanguageNow();
  const summary = store.summary.get();
  const kind = stripKind(summary);
  const heading = t(
    kind === "cards" ? "media.strip.cards" : kind === "music" ? "media.strip.music" : "media.strip.other",
  );
  const box = stripBox(summary.current);
  const boxKey = box === null ? null : `unlock.name.${box}`;
  const boxName =
    box === null ? null : boxKey !== null && boxKey in en ? t(boxKey as keyof typeof en) : readableBox(box);
  const secs = store.secondsLeft.get();
  const minutes = secs === null ? null : minutesLeft(secs);
  const left =
    secs === null ? null : minutes === null ? t("media.splash.leftSoon") : t("media.splash.left", { minutes });
  return {
    percent: percentLabel(summary.fraction, lang),
    heading,
    detail: [boxName, left].filter((part): part is string => part !== null).join(" · "),
    fraction: summary.fraction,
  };
}

/** Puts the strip on the page and keeps it in step with the download. Safe to call again. */
export function startMediaStrip(store = mediaDownload()): void {
  if (started || !store.available) return;
  started = true;
  const strip = document.createElement("mc-media-strip") as McMediaStrip;
  strip.setAttribute("docked", "");
  strip.hidden = true;
  strip.label = t("media.strip.label");
  document.body.append(strip);
  const root = document.documentElement;
  const measure = (): void => {
    void strip.updateComplete.then(() => {
      root.style.setProperty(RESERVE, strip.hidden ? "0px" : `${strip.offsetHeight}px`);
    });
  };
  const update = (): void => {
    const app = document.querySelector("mc-app");
    // Not over the first-launch flow, which shows the same download in full.
    const setupUp =
      app?.getAttribute("data-route") === "media-setup" || document.querySelector("mc-media-setup-route") !== null;
    const show = store.running.get() && litPageUp(app) && !setupUp;
    strip.hidden = !show;
    if (show) {
      const words = stripWords(store);
      strip.percent = words.percent;
      strip.heading = words.heading;
      strip.detail = words.detail;
      strip.fraction = words.fraction;
      strip.label = t("media.strip.label");
    }
    measure();
  };
  watch(() => [store.running.get(), store.summary.get(), store.secondsLeft.get()], update);
  const app = document.querySelector("mc-app");
  if (app) {
    // `data-route` too: the outlet's changes in the render that swaps the page, after the flow's element has gone.
    new MutationObserver(update).observe(app, {
      attributes: true,
      attributeFilter: ["data-canvas", "data-route", "inert"],
      subtree: true,
    });
  }
  window.addEventListener("resize", measure);
  update();
}
