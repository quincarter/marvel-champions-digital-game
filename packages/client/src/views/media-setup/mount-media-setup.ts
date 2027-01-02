/**
 * Sends the installed app's player to the first-launch media flow when it is due (#1486): the app can download media
 * (`mediaDownload().available`) and the cards of the player's language are not installed yet. The flow is a routed page
 * (`scenes/media-setup.ts`, route `media-setup`) the screen that is up leaves for, and it leaves for Title when it ends.
 * "Not now" ends it for this launch only; it offers itself again next launch. Dynamic import from `main.ts`, so the web
 * build never loads it.
 *
 * The flow only ever opens from Title: an app that opened on a link (a room invite, a replay) keeps that screen, and the
 * flow is offered the next time Title shows. A player who already finished the flow once never sees it again: the cards a
 * new release adds or repacks (or a language they switch to, from the Title menu or Settings) download quietly, Wi-Fi only,
 * under the strip and Settings. A player who chose Play now keeps their original Wi-Fi choice for what is left.
 *
 * A build that ships its pictures and music in the installer (`platform/media-bundled.ts`) has nothing to offer: no flow
 * and no catch-up, and no other language to download.
 */
import type Phaser from "phaser";
import { artLanguageNow, cardArtStyleNow } from "../../art/art-source.js";
import { onLanguageChange } from "../../language-change.js";
import { mediaBundled } from "../../platform/media-bundled.js";
import { appRouter, type AppRouter } from "../../router/app-router.js";
import { SCENES } from "../../scenes/keys.js";
import { requestScreenAsync } from "../../ui/transitions.js";
import { mediaDownload, type MediaDownloadStore } from "../../shared/stores/media-download.store.js";
import { watch } from "../../shared/stores/signals.js";
import { duePacks, partOf, type MediaPart } from "../../view/media-download-model.js";
import { partialBytes } from "../../view/media-settings-model.js";
import {
  catchUpPlan,
  endMediaRestart,
  endStaleMediaRestart,
  mediaRestartThisLaunch,
  onMediaRestartEnd,
  markSetupFinished,
  mediaSetupShownThisLaunch,
  missingCardPacks,
  readMediaSetup,
} from "../../view/media-setup-model.js";
import { startMediaStrip } from "./mount-media-strip.js";

let shown = false;
let stopWatchingLanguage: (() => void) | null = null;
let offering = false;
let stopFinishWatch: (() => void) | null = null;
let stopRestartWatch: (() => void) | null = null;
let dropPendingCatchUp: (() => void) | null = null;
let stopReturnWatch: (() => void) | null = null;

/** Tests only: forget that the flow was offered. */
export function resetMediaSetupForTests(): void {
  shown = false;
  stopWatchingLanguage?.();
  stopWatchingLanguage = null;
  stopFinishWatch?.();
  stopFinishWatch = null;
  stopRestartWatch?.();
  stopRestartWatch = null;
  dropPendingCatchUp?.();
  dropPendingCatchUp = null;
  stopReturnWatch?.();
  stopReturnWatch = null;
  offering = false;
}

/**
 * The store could not say what is installed: the shell did not answer, or the folder the player chose is not there (an
 * unplugged drive), and then nothing may be downloaded to another one.
 */
const unknownMedia = (store: MediaDownloadStore): boolean =>
  store.mediaState.get()?.missing ?? store.mediaState.get() === null;

/** Whether the flow is due: a download bridge, and cards missing for the current language. */
export async function mediaSetupDue(store = mediaDownload()): Promise<boolean> {
  if (!store.available || mediaBundled()) return false;
  await store.refresh();
  if (unknownMedia(store)) return false;
  return missingCardPacks(store.packs, artLanguageNow(), store.installedNames.get()).length > 0;
}

/**
 * For a player who finished the flow: downloads what is missing or updated (the cards of the current language, the other
 * parts they chose in the flow or still have, minus those they removed in Settings) in the background, Wi-Fi only. Answers whether it started a download.
 */
export async function catchUpMedia(
  store = mediaDownload(),
  carried?: { readonly parts: ReadonlySet<MediaPart>; readonly wifiOnly: boolean },
): Promise<boolean> {
  if (!store.available || mediaBundled() || store.running.get()) return false;
  await store.refresh();
  const record = readMediaSetup();
  let resuming = record.playNow && !record.finished;
  if (unknownMedia(store) || !(record.finished || resuming)) return false;
  const lang = artLanguageNow();
  // A Play now whose cards have come in is a finished flow from here on.
  if (resuming && missingCardPacks(store.packs, lang, store.installedNames.get()).length === 0) {
    markSetupFinished(new Set(record.parts));
    // Finished now: what is left (the music) is a quiet catch-up, Wi-Fi only.
    resuming = false;
  }
  const plan = catchUpPlan(
    store.packs,
    lang,
    store.installedNames.get(),
    store.presentNames.get(),
    record.parts,
    record.removed,
    cardArtStyleNow() === "v2",
  );
  if (plan.packs.length === 0) return false;
  // A Play now keeps the player's own Wi-Fi choice; a finished player's quiet catch-up never spends mobile data.
  const wifiOnly = resuming ? record.wifiOnly : true;
  const due = new Set(plan.packs.map((pack) => partOf(pack, lang)).filter((part) => part !== null));
  // Parts with a network choice of their own: a cancelled run's others (the music from Settings) restart with that run's,
  // and those iOS still transfers on mobile data from before it ended the game keep theirs.
  const mobile = new Set(store.mediaState.get()?.mobileData ?? []);
  const own = new Set(
    carried
      ? [...carried.parts].filter((part) => part !== "cards" && due.has(part))
      : [...due].filter((part) =>
          plan.packs.some((p) => partOf(p, lang) === part && mobile.has(p.sha256.toLowerCase())),
        ),
  );
  // The cards and the whole English set go in one run, as the English fill-in is left out only then: on mobile data if
  // both were, or if the other one is on disk already.
  if (!carried && due.has("cards") && due.has("keepEnglish") && own.has("cards") !== own.has("keepEnglish")) {
    const other: MediaPart = own.has("cards") ? "keepEnglish" : "cards";
    const rest = duePacks(store.packs, lang, new Set(["cards", "keepEnglish"]), store.installedNames.get()).filter(
      (p) => partOf(p, lang) === other,
    );
    if (partialBytes(rest, store.mediaState.get()) >= rest.reduce((sum, p) => sum + p.size, 0)) own.add(other);
    else for (const part of ["cards", "keepEnglish"] as const) own.delete(part);
  }
  const ownWifiOnly = carried?.wifiOnly ?? false;
  if (own.size === 0 || own.size === due.size || ownWifiOnly === wifiOnly) {
    await store.start(lang, plan.parts, { wifiOnly: own.size > 0 ? ownWifiOnly : wifiOnly });
    return true;
  }
  // The cards go first (the game needs them); the others queue behind them with their own network choice.
  const runs = [
    { parts: new Set([...plan.parts].filter((part) => !own.has(part))), wifiOnly },
    { parts: own, wifiOnly: ownWifiOnly },
  ];
  if (own.has("cards")) runs.reverse();
  const [first, second] = runs as [(typeof runs)[0], (typeof runs)[0]];
  const behind = plan.packs.filter((p) => second.parts.has(partOf(p, lang) as MediaPart)).map((p) => p.name);
  await store.start(lang, first.parts, { wifiOnly: first.wifiOnly, keep: new Set(behind) });
  await store.start(lang, second.parts, { wifiOnly: second.wifiOnly });
  return true;
}

/**
 * A player who pressed Not now and then downloaded their language's cards from Settings is past the flow: marks it
 * finished (keeping the parts they chose) once those cards are in, so a new bundle downloads quietly instead of
 * reopening the full flow. Not while the flow itself is up: it marks its own end.
 */
export function finishWhenCardsIn(store: MediaDownloadStore): () => void {
  const check = (): void => {
    // "Remove all" forgot the choices already, and the cards it is deleting still count as in.
    if (store.removing.get()) return;
    if (store.mediaState.get() === null || document.querySelector("mc-media-setup-route") !== null) return;
    const record = readMediaSetup();
    // A rerun from Settings ends itself (the flow's own end, Not now, or the next launch), never by this watch: the cards
    // being in says nothing about a flow that has not opened yet or whose hand-over fell through.
    if (record.finished || record.playNow || record.before) return;
    if (missingCardPacks(store.packs, artLanguageNow(), store.installedNames.get()).length > 0) return;
    markSetupFinished(new Set(record.parts));
  };
  const stop = watch(() => [store.mediaState.get(), store.installedNames.get()], check);
  check();
  return stop;
}

/** Offers the flow now if Title is the screen, else the next time it is. Answers whether it was offered right now. */
async function offerAtTitle(
  store: MediaDownloadStore,
  current: () => Phaser.Scene | null | undefined,
  router: Pick<AppRouter, "current" | "onChange">,
): Promise<boolean> {
  let stop: (() => void) | null = null;
  const tryOffer = async (recheck: boolean): Promise<boolean> => {
    // Opened already this launch (a reload on its own address): Not now ended it for the launch.
    if (mediaSetupShownThisLaunch()) shown = true;
    if (shown || offering || router.current.scene !== SCENES.title) return false;
    offering = true;
    try {
      // Deferred past the launch (a link opened the app elsewhere): the cards may have come in since.
      if (recheck && !(await flowDue(store))) {
        stop?.();
        return false;
      }
      const scene = current();
      if (!scene || shown || router.current.scene !== SCENES.title) return false;
      shown = true;
      // Refused (Title left while the flow's code loaded, or another hand-over under way): offered again the next time
      // Title is up, not lost for the launch.
      if (!(await requestScreenAsync(scene, SCENES.mediaSetup))) {
        shown = false;
        return false;
      }
      stop?.();
      return true;
    } finally {
      offering = false;
    }
  };
  if (await tryOffer(false)) return true;
  // Not Title (a link opened the app on another screen): wait for Title, out of the commit that brought it.
  stop = router.onChange((change) => {
    if (change.route.scene === SCENES.title) setTimeout(() => void tryOffer(true), 0);
  });
  return false;
}

/** Whether the flow is about to open over Title, or would: what asks it its own questions waits for it. */
export const mediaSetupPending = (): Promise<boolean> => flowDue(mediaDownload());

/** Still due: not finished, not resuming a Play now, and the language's cards still missing. */
async function flowDue(store: MediaDownloadStore): Promise<boolean> {
  const record = readMediaSetup();
  return !record.finished && !record.playNow && (await mediaSetupDue(store));
}

/**
 * Runs `go` once nothing downloads: at once when idle, else when the store reports the run finished (a large pack still
 * unpacking after Cancel takes as long as it takes, so there is no timeout to outlast). Nothing blocks on it, so it cannot
 * hang; `go` is only called once, and a newer call replaces this one. Returns the way to drop it.
 */
function whenIdle(store: MediaDownloadStore, go: () => void): () => void {
  if (!store.running.get()) {
    go();
    return () => {};
  }
  const stop = watch(
    () => store.running.get(),
    () => {
      if (store.running.get()) return;
      stop();
      go();
    },
  );
  return stop;
}

/**
 * A card-language change (the Title menu, Settings) for a player past the flow: a wait or a catch-up for the old
 * language yields, then the new language's cards come in. One handler here, so every way to change language is covered.
 */
function watchLanguage(store: MediaDownloadStore): void {
  if (stopWatchingLanguage) return;
  let last = artLanguageNow();
  const onChange = (): void => {
    const lang = artLanguageNow();
    if (lang === last) return;
    const record = readMediaSetup();
    // A rerun from Settings downloads what it picks itself. Its end comes back here (`onMediaRestartEnd`): Not now hands
    // a language it picked to the catch-up below, and a finished rerun just takes the language as the one in effect.
    if (record.before) return;
    last = lang;
    if (!record.finished && !record.playNow) return;
    dropPendingCatchUp?.();
    dropPendingCatchUp = null;
    const decided = store.startDeciding();
    void (async () => {
      store.cancelWait();
      let carried: { parts: ReadonlySet<MediaPart>; wifiOnly: boolean } | undefined;
      if (store.running.get()) {
        carried = { parts: new Set(store.runParts), wifiOnly: store.runWifiOnly };
        await store.cancel({ goesOn: true });
      }
      // The old language's run ends first (the store follows it otherwise, and the new cards would end "interrupted").
      dropPendingCatchUp = whenIdle(store, () => {
        dropPendingCatchUp = null;
        // A newer change has its own catch-up, which says when it is done.
        if (lang !== last) return;
        void catchUpMedia(store, carried)
          .catch(() => undefined)
          .finally(decided);
      });
    })().catch(decided);
  };
  const stopLanguage = onLanguageChange(onChange);
  const stopRestart = onMediaRestartEnd((end) => {
    if (end === "abandoned") return onChange();
    const before = last;
    last = artLanguageNow();
    // The flow does not ask about the version 2 pictures: a language it changed gets its own, behind what still runs.
    if (last !== before && cardArtStyleNow() === "v2" && readMediaSetup().parts.includes("v2Art"))
      void store.start(last, new Set(["v2Art"]), { wifiOnly: true }).catch(() => undefined);
  });
  stopWatchingLanguage = () => {
    stopLanguage();
    stopRestart();
  };
}

/**
 * Runs `go` when the folder the player chose is back after it was missing (its drive is plugged in again). Not when they
 * chose another one in its place: what goes there is theirs to start.
 */
function watchReturn(store: MediaDownloadStore, go: () => void): () => void {
  let gone: string | null = null;
  const look = (): void => {
    const state = store.mediaState.get();
    if (!state) return;
    const back = !state.missing && gone === state.root;
    gone = state.missing ? state.root : null;
    if (back) go();
  };
  look();
  return watch(() => store.mediaState.get(), look);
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
  // A build that carries its media has no first launch: its record is left unwritten, so an update to one that downloads
  // its media still sees this player as updating (and shows why it downloads).
  if (mediaBundled()) {
    startMediaStrip(mediaDownload());
    return false;
  }
  // A rerun from Settings that never ended (the app closed or reloaded in it) is a finished player's launch again. One
  // started in this launch is the open flow's own, and is left alone.
  endStaleMediaRestart();
  stopRestartWatch ??= router.onChange((change) => {
    // The flow ends its rerun before it leaves for Title, so a rerun still open at Title is one whose hand-over was cancelled.
    if (change.route.scene === SCENES.title && mediaRestartThisLaunch()) endMediaRestart();
  });
  const store = mediaDownload();
  // The strip that shows a background download over the pages, whichever way the flow ends.
  startMediaStrip(store);
  if (store.available && !mediaBundled()) {
    watchLanguage(store);
    stopFinishWatch ??= finishWhenCardsIn(store);
  }
  const check = async (): Promise<boolean> => {
    const decided = store.startDeciding();
    let due: boolean;
    try {
      due = await mediaSetupDueOrCaughtUp(store);
    } finally {
      // Whatever came of it, the Title may offer media from here on (`view/media-offer.ts`).
      decided();
    }
    if (!due) return false;
    return offerAtTitle(store, current, router);
  };
  // With the folder missing that finds nothing to do; it is done once the folder is back.
  stopReturnWatch ??= watchReturn(store, () => void check().catch(() => undefined));
  return check();
}

/** True only when the first-launch flow is due: a finished player is caught up quietly instead and never sees it. */
async function mediaSetupDueOrCaughtUp(store: MediaDownloadStore): Promise<boolean> {
  if (!store.available || mediaBundled()) return false;
  await store.refresh();
  if (store.mediaState.get() === null) return false;
  const record = readMediaSetup();
  if (record.finished || record.playNow) {
    await catchUpMedia(store);
    return false;
  }
  return mediaSetupDue(store);
}
