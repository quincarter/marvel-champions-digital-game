/**
 * Sends the installed app's player to the first-launch media flow when it is due (#1486): the app can download media
 * (`mediaDownload().available`) and the cards of the player's language are not installed yet. The flow is a routed page
 * (`scenes/media-setup.ts`, route `media-setup`) the screen that is up leaves for, and it leaves for Title when it ends.
 * "Not now" ends it for this launch only; it offers itself again next launch. Dynamic import from `main.ts`, so the web
 * build never loads it.
 */
import type Phaser from "phaser";
import { artLanguageNow } from "../../art/art-source.js";
import { SCENES } from "../../scenes/keys.js";
import { goToScreen } from "../../ui/transitions.js";
import { mediaDownload } from "../../shared/stores/media-download.store.js";
import { missingCardPacks } from "../../view/media-setup-model.js";
import { startMediaStrip } from "./mount-media-strip.js";

let shown = false;

/** Whether the flow is due: a download bridge, and cards missing for the current language. */
export async function mediaSetupDue(store = mediaDownload()): Promise<boolean> {
  if (!store.available) return false;
  await store.refresh();
  if (store.mediaState.get() === null) return false;
  return missingCardPacks(store.packs, artLanguageNow(), store.installedNames.get()).length > 0;
}

/** Starts the strip, and sends the player to the flow from `from` (the screen up) if it is due. Answers whether it did. */
export async function mountMediaSetup(from: Phaser.Scene | null | undefined): Promise<boolean> {
  if (shown) return false;
  const store = mediaDownload();
  // The strip that shows a background download over the pages, whichever way the flow ends.
  startMediaStrip(store);
  if (!from || !(await mediaSetupDue(store))) return false;
  shown = true;
  goToScreen(from, SCENES.mediaSetup);
  return true;
}
