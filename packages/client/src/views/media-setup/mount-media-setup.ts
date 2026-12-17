/**
 * Puts the installed app's first-launch media flow over the Title when it is due (#1486): the app can download media
 * (`mediaDownload().available`) and the cards of the player's language are not installed yet. A dynamic import from
 * `main.ts`, so the web build never loads it. "Not now" ends it for this launch only; it offers itself again next time.
 */
import { artLanguageNow } from "../../art/art-source.js";
import type { CardLanguage } from "../../art/card-language.js";
import { appSession } from "../../session.js";
import { mediaDownload } from "../../shared/stores/media-download.store.js";
import { missingCardPacks, readMediaSetup } from "../../view/media-setup-model.js";
import "./mc-media-setup-page/mc-media-setup-page.js";
import { refreshMediaStrip, startMediaStrip } from "./mount-media-strip.js";

let shown = false;

/** Applies a language to the app text and the card pictures, and keeps it as the player's setting. */
function applyLanguage(lang: CardLanguage): void {
  const session = appSession();
  if (session.settings.cardLanguage !== lang) session.settings = { ...session.settings, cardLanguage: lang };
}

/** Whether the flow is due: a download bridge, and cards missing for the current language. */
export async function mediaSetupDue(store = mediaDownload()): Promise<boolean> {
  if (!store.available) return false;
  await store.refresh();
  if (store.mediaState.get() === null) return false;
  return missingCardPacks(store.packs, artLanguageNow(), store.installedNames.get()).length > 0;
}

/** Shows the flow if it is due. Answers whether it did. */
export async function mountMediaSetup(): Promise<boolean> {
  if (shown) return false;
  const store = mediaDownload();
  // The strip that shows a background download over the pages, once the flow is out of the way.
  startMediaStrip(store);
  if (!(await mediaSetupDue(store))) return false;
  shown = true;
  const record = readMediaSetup();
  const page = document.createElement("mc-media-setup-page");
  page.store = store;
  page.lang = artLanguageNow();
  page.showWhy = record.updating && !record.whySeen;
  page.setLanguage = applyLanguage;
  page.onExit = () => {
    page.remove();
    refreshMediaStrip();
  };
  document.body.append(page);
  return true;
}
