/**
 * What redraws the Title from outside it. `watchTitleWorld` subscribes the
 * redraws (a resize, a language switch, power saving, a sync, mod pack updates, the network) and returns the one function
 * that takes them all down. The focus wiring is the page's (`views/title/mc-title-route/title-route-focus.ts`).
 */
import type Phaser from "phaser";
import { onLanguageChange } from "../language-change.js";
import { CHECK_INTERVAL_MS, checkPackUpdates, onPackUpdateCount } from "../packs/pack-updates.js";
import { onPowerSavingChange } from "../platform/power-saving.js";
import { onColorSchemeChange } from "../view/color-scheme.js";
import { onSyncApplied } from "../sync/sync-events.js";

/** Everything that redraws the page. `savesChanged` is a sync that may have brought in saves from another device (#276). */
export function watchTitleWorld(scene: Phaser.Scene, redraw: () => void, savesChanged: () => void): () => void {
  const live = (): void => {
    if (scene.sys.isActive()) redraw();
  };
  scene.scale.on("resize", live);
  const off = [
    onPowerSavingChange(live),
    // A language switch (#390): the menu reads again in the new language.
    onLanguageChange(live),
    // Dark mode: the theme icon in the top row turns from a moon to a sun.
    onColorSchemeChange(live),
    onSyncApplied(() => {
      if (scene.sys.isActive()) savesChanged();
    }),
    // Installed mod packs with a newer version in the store: the Mod Store button and icon wear the count.
    onPackUpdateCount(live),
  ];
  // Checked again while the Title stays open (the checker fetches at most once an interval) and when the network comes
  // back, so an update published meanwhile, or a check that failed offline, still reaches the badge.
  void checkPackUpdates();
  // A browser timer, not a Phaser clock event: a looping scene timer is something only the loop can run, so the Title
  // never counted as idle and Phaser's loop never slept on it (`router/loop-rest.ts`). The poll is fifteen minutes apart
  // and needs no frame.
  const timer = globalThis.setInterval(() => void checkPackUpdates(), CHECK_INTERVAL_MS);
  // The "Play online" panel reads as unavailable while offline, and again as available once the network is back.
  const recheck = (): void => {
    void checkPackUpdates();
    live();
  };
  globalThis.addEventListener?.("online", recheck);
  globalThis.addEventListener?.("offline", live);
  return () => {
    globalThis.clearInterval(timer);
    scene.scale.off("resize", live);
    globalThis.removeEventListener?.("online", recheck);
    globalThis.removeEventListener?.("offline", live);
    for (const unsubscribe of off) unsubscribe();
  };
}
