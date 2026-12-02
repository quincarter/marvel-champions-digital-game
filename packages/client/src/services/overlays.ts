/**
 * The one way to open the app's shared overlays: Settings and the top row's pop-ups (the language list, the music player, the
 * report panel). A screen, a top bar, a Pause row or a pad toast asks the service and names no scene: the service knows which
 * overlay it is, whether it is already up (one at a time, as every caller guarded for itself before) and how to launch it
 * over whatever screen is up, a Phaser scene or a routed page alike. It launches through the always-running music scene, so
 * it needs no screen scene of its own; the overlay hosts (\`OverlayScene\`s) stay until they are retired page by page.
 */
import { SCENES } from "../scenes/keys.js";
import type { SettingsSceneData } from "../scenes/settings.js";

/** What the service launches through: the running game's scene manager (set once by the shell). */
export interface OverlayHost {
  isActive(key: string): boolean;
  launch(key: string, data?: object): void;
  stop(key: string): void;
}

let host: OverlayHost | null = null;

/** Binds the service to the running game (the shell does this once); null unbinds it. */
export function setOverlayHost(next: OverlayHost | null): void {
  host = next;
  pending.clear();
}

/** What the language popup is given: where the button is, and whether it opens with focus on its list. */
export interface LanguagePopupData {
  readonly mode: unknown;
  readonly anchor: { x: number; y: number; width: number; height: number };
  readonly focused: boolean;
}

/** Launches asked for and not up yet: a second ask in the same moment (Phaser runs a launch on its next step) is refused. */
const pending = new Map<string, number>();
const PENDING_MS = 1000;

function once(key: string, data?: object): boolean {
  if (!host) return false;
  if (host.isActive(key)) {
    pending.delete(key);
    return false;
  }
  const asked = pending.get(key);
  if (asked !== undefined && Date.now() - asked < PENDING_MS) return false;
  pending.set(key, Date.now());
  host.launch(key, data);
  return true;
}

export const overlays = {
  /** Opens Settings (once): over a screen, or straight to a part of it (a received transfer, a sync link, Controls). */
  openSettings: (data?: SettingsSceneData): boolean => once(SCENES.settings, data),
  /** Opens the report panel (once). */
  openReport: (): boolean => once(SCENES.reportIssue),
  /** Opens the music player (once); a second call while it is up does nothing (use `toggleMusicPlayer`). */
  openMusicPlayer: (): boolean => once(SCENES.musicPlayer),
  /** Opens the language list at its button, or closes it when it is up. */
  toggleLanguage: (data: LanguagePopupData): void => {
    if (!host) return;
    if (host.isActive(SCENES.languagePopup)) host.stop(SCENES.languagePopup);
    else host.launch(SCENES.languagePopup, data);
  },
  /** Whether an overlay is up. */
  isOpen: (key: string): boolean => host?.isActive(key) ?? false,
  close: (key: string): void => host?.stop(key),
};
