/**
 * Hardware acceleration in the Linux app (`src-tauri/src/graphics_mode.rs`): which path WebKitGTK draws by. It reads
 * that once, before the page exists, so the shell keeps the choice and it takes effect at the next launch. Everywhere
 * else the page decides for itself, from `Settings.hardwareAcceleration` (`platform/renderer-options.ts`).
 */
import { runningInLinuxDesktopApp } from "./linux-desktop.js";

/** What the shell knows. `on` is the player's choice, or the default; `active` is what this launch draws with. */
export interface GraphicsMode {
  readonly on: boolean;
  readonly active: boolean;
  /** It was tried and nobody got anywhere with it, or said it looks right, so the shell went back to the safe path. */
  readonly failed: boolean;
  /** The player's own WEBKIT_ environment variable, when one decides instead. */
  readonly fromEnv: string | null;
  /** This launch draws the new way, and the player has not said yet whether the picture looks right. */
  readonly ask: boolean;
  readonly webkit?: string;
  /** Steam's Game Mode shows the window. */
  readonly gameMode?: boolean;
  /** The choice, or the last press, can't be saved (a folder the app can't write to). */
  readonly unsaved?: boolean;
  /** Nothing can be saved here at all. */
  readonly fixed?: boolean;
}

let known: GraphicsMode | null = null;

/** A shell that can't keep the choice (no home folder): the safe way, and a switch that can't be pressed. */
const NO_ANSWER: GraphicsMode = {
  on: false,
  active: false,
  failed: false,
  fromEnv: null,
  ask: false,
  unsaved: true,
  fixed: true,
};

async function invokeShell<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke<T>(command, args);
}

/** The shell's answer once read: null before that, and everywhere but the Linux app. */
export const knownGraphicsMode = (): GraphicsMode | null => known;

/** Reads the shell's answer, which also ends an "unsaved" from before. Null everywhere but the Linux app. */
export async function readGraphicsMode(): Promise<GraphicsMode | null> {
  if (!runningInLinuxDesktopApp()) return null;
  known = (await invokeShell<GraphicsMode | null>("graphics_mode").catch(() => null)) ?? NO_ANSWER;
  return known;
}

/** Saves the choice for the next launch; on a failure the switch stays where it was and its row says why. */
export async function saveGraphicsMode(on: boolean): Promise<void> {
  known = await invokeShell<GraphicsMode | null>("set_graphics_mode", { on }).then(
    (mode) => mode ?? NO_ANSWER,
    () => known && { ...known, unsaved: true },
  );
}

/** The player says the picture looks right, so the shell keeps drawing this way. */
export async function graphicsLookRight(): Promise<void> {
  known = await invokeShell<GraphicsMode | null>("graphics_mode_looks_right").catch(
    () => known && { ...known, unsaved: true },
  );
}

/** Tells the shell that the player has gone on from the first screen, so this launch shows something. */
export function reportPictureSeen(): void {
  void invokeShell("graphics_mode_seen").catch(() => {});
}

/** Tells the shell that a table is opening, which is where a broken picture shows. */
export function reportTableOpened(): void {
  void invokeShell("graphics_mode_table").catch(() => {});
}
