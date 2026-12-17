/**
 * Sends the installed app's player to the first-launch media flow when it is due (#1486): the app can download media
 * (`mediaDownload().available`) and the cards of the player's language are not installed yet. The flow is a routed page
 * (`scenes/media-setup.ts`, route `media-setup`) the screen that is up leaves for, and it leaves for Title when it ends.
 * "Not now" ends it for this launch only; it offers itself again next launch. Dynamic import from `main.ts`, so the web
 * build never loads it.
 *
 * The flow only ever opens from Title: an app that opened on a link (a room invite, a replay) keeps that screen, and the
 * flow is offered the next time Title shows. A player who already finished the flow once never sees it again: the cards a
 * new release adds or repacks (or a language they switch to) download quietly, Wi-Fi only, under the strip and Settings.
 */
import type Phaser from "phaser";
import { artLanguageNow } from "../../art/art-source.js";
import { appRouter, type AppRouter } from "../../router/app-router.js";
import { SCENES } from "../../scenes/keys.js";
import { goToScreen } from "../../ui/transitions.js";
import { mediaDownload, type MediaDownloadStore } from "../../shared/stores/media-download.store.js";
import { catchUpPlan, missingCardPacks, readMediaSetup } from "../../view/media-setup-model.js";
import { startMediaStrip } from "./mount-media-strip.js";

let shown = false;

/** Tests only: forget that the flow was offered. */
export function resetMediaSetupForTests(): void {
  shown = false;
}

/** Whether the flow is due: a download bridge, and cards missing for the current language. */
export async function mediaSetupDue(store = mediaDownload()): Promise<boolean> {
  if (!store.available) return false;
  await store.refresh();
  if (store.mediaState.get() === null) return false;
  return missingCardPacks(store.packs, artLanguageNow(), store.installedNames.get()).length > 0;
}

/**
 * For a player who finished the flow: downloads what is missing or updated (the cards of the current language, and the
 * other parts they chose and still have) in the background, Wi-Fi only. Answers whether it started a download.
 */
export async function catchUpMedia(store = mediaDownload()): Promise<boolean> {
  if (!store.available || store.running.get()) return false;
  await store.refresh();
  if (store.mediaState.get() === null || !readMediaSetup().finished) return false;
  const plan = catchUpPlan(
    store.packs,
    artLanguageNow(),
    readMediaSetup(),
    store.installedNames.get(),
    store.presentNames.get(),
  );
  if (plan.packs.length === 0) return false;
  await store.start(artLanguageNow(), plan.parts, { wifiOnly: true });
  return true;
}

/** Offers the flow now if Title is the screen, else the next time it is. Answers whether it was offered right now. */
function offerAtTitle(current: () => Phaser.Scene | null | undefined, router: Pick<AppRouter, "current" | "onChange">) {
  let stop: (() => void) | null = null;
  const tryOffer = (): boolean => {
    if (shown || router.current.scene !== SCENES.title) return false;
    const scene = current();
    if (!scene) return false;
    shown = true;
    stop?.();
    goToScreen(scene, SCENES.mediaSetup);
    return true;
  };
  if (tryOffer()) return true;
  // Not Title (a link opened the app on another screen): wait for Title, out of the commit that brought it.
  stop = router.onChange((change) => {
    if (change.route.scene === SCENES.title) setTimeout(tryOffer, 0);
  });
  return false;
}

/**
 * Starts the strip, then sends the player to the flow if it is due and Title is up (`current` reads the screen after the
 * checks, not before). Answers whether it did.
 */
export async function mountMediaSetup(
  current: () => Phaser.Scene | null | undefined,
  router: Pick<AppRouter, "current" | "onChange"> = appRouter(),
): Promise<boolean> {
  if (shown) return false;
  const store = mediaDownload();
  // The strip that shows a background download over the pages, whichever way the flow ends.
  startMediaStrip(store);
  if (!(await mediaSetupDueOrCaughtUp(store))) return false;
  return offerAtTitle(current, router);
}

/** True only when the first-launch flow is due: a finished player is caught up quietly instead and never sees it. */
async function mediaSetupDueOrCaughtUp(store: MediaDownloadStore): Promise<boolean> {
  if (!store.available) return false;
  await store.refresh();
  if (store.mediaState.get() === null) return false;
  if (readMediaSetup().finished) {
    await catchUpMedia(store);
    return false;
  }
  return mediaSetupDue(store);
}
