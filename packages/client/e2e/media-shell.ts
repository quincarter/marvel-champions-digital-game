import type { Page } from "@playwright/test";
import { installPageHelpers } from "./helpers.js";

/**
 * Makes the page look like the installed Windows app with a simulated media downloader (`platform/native-media.ts`), so
 * the download screens and Settings > Downloaded media can be driven in a browser. Nothing is fetched: an install
 * reports its progress and records the pack. A test steers it through `window.__mediaShell`.
 */
export interface MediaShell {
  /** Packs on disk, by name, with the checksum each was installed at ("" for one a check found damaged). */
  installed: Record<string, string>;
  /** What the next check finds damaged; a repaired pack leaves this list. */
  damaged: string[];
  /** The checksums in the file the Open dialog "chooses"; null when the player closes it. */
  file: string[] | null;
  /** Milliseconds a check, and each step of a pack's download, take. */
  checkMs: number;
  stepMs: number;
  /**
   * On mobile data, as a phone: the first install stops there. The Windows bridge does not pass on whether an install is
   * Wi-Fi only, so the launch's own catch-up is taken for that one, and what the player then presses goes through.
   */
  metered: boolean;
  /** Installs fail, as with no network. */
  fails: boolean;
  /** The packs each install was asked for. */
  installs: string[][];
  /** Whether each install read the chosen file. */
  fromFile: boolean[];
  calls: string[];
  /** The folder in use, and whether it is a chosen one and is there. */
  folder: { root: string; chosen: boolean; missing: boolean };
  /** What the folder dialog "picks", or why it can't be used; null when the player closes it. */
  picks: { path: string; problem?: string; fits?: boolean } | null;
  /** Milliseconds each of a move's ten steps takes. */
  moveMs: number;
}

interface Asked {
  readonly name: string;
  readonly sha256: string;
  readonly size: number;
  readonly dir: string;
}

/** Call before the page opens. `installed` is by name prefix: `["music"]` has every music pack in, at its version. */
export async function installMediaShell(page: Page, installed: readonly string[]): Promise<void> {
  await installPageHelpers(page);
  const { bundles } = (await import("../../../assets/manifest.json", { with: { type: "json" } }))
    .default as unknown as {
    bundles: { name: string; dir: string; sha256?: string }[];
  };
  const packs = bundles.filter((b) => b.sha256).map(({ name, dir, sha256 }) => ({ name, dir, sha256: sha256! }));
  await page.addInitScript(
    ([all, prefixes]) => {
      const win = window as unknown as Record<string, unknown>;
      const DEFAULT_ROOT = "C:\\Users\\Player\\AppData\\Local\\com.quincarter.marvelchampions\\media";
      let target: { root: string; chosen: boolean } | null = null;
      const has = (name: string): boolean => prefixes.some((prefix) => name.startsWith(prefix));
      const shell: MediaShell = {
        installed: Object.fromEntries(all.filter((p) => has(p.name)).map((p) => [p.name, p.sha256])),
        damaged: [],
        file: null,
        checkMs: 50,
        stepMs: 20,
        metered: false,
        fails: false,
        installs: [],
        fromFile: [],
        calls: [],
        folder: { root: DEFAULT_ROOT, chosen: false, missing: false },
        picks: { path: "D:\\Games\\Marvel Champions Media" },
        moveMs: 20,
      };
      win.__mediaShell = shell;
      // The player went through the first launch already: no flow over the screens, no catch-up of what a test left out.
      localStorage.setItem(
        "mc-media-setup",
        JSON.stringify({ finished: true, whySeen: true, parts: [], removed: ["cards", "keepEnglish", "art", "music"] }),
      );
      const dirs = new Map(all.map((p) => [p.name, p.dir]));
      const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
      const callbacks = new Map<number, (event: unknown) => void>();
      const listeners = new Map<string, number[]>();
      const emit = (event: string, payload: unknown): void => {
        for (const id of listeners.get(event) ?? []) callbacks.get(id)?.({ event, id, payload });
      };
      let running = false;
      let cancelled = false;
      const install = async (packs: Asked[], stopped: boolean): Promise<void> => {
        for (const pack of packs) {
          const say = (phase: string, received: number, error?: string) =>
            emit("media-packs-progress", { name: pack.name, phase, received, total: pack.size, error: error ?? null });
          if (stopped) {
            say("failed", 0, "metered");
            continue;
          }
          for (let step = 0; step < 4 && !cancelled; step += 1) {
            say("download", (pack.size * step) / 4);
            await pause(shell.stepMs);
          }
          if (shell.fails) {
            say("failed", 0, "offline");
            continue;
          }
          if (cancelled) {
            say("failed", 0, "cancelled");
            continue;
          }
          shell.installed[pack.name] = pack.sha256;
          shell.damaged = shell.damaged.filter((name) => name !== pack.name);
          say("done", pack.size);
        }
        running = false;
        cancelled = false;
        emit("media-packs-finished", null);
      };
      win.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener: () => {} };
      win.__TAURI_INTERNALS__ = {
        metadata: { currentWindow: { label: "main" }, currentWebview: { windowLabel: "main", label: "main" } },
        convertFileSrc: (path: string, protocol = "asset") =>
          `http://${protocol}.localhost/${encodeURIComponent(path)}`,
        transformCallback: (callback: (event: unknown) => void) => {
          const id = callbacks.size + 1;
          callbacks.set(id, callback);
          return id;
        },
        invoke: async (command: string, args: Record<string, unknown> = {}) => {
          if (command.startsWith("media_packs_")) shell.calls.push(command);
          if (command === "plugin:event|listen") {
            const event = args.event as string;
            listeners.set(event, [...(listeners.get(event) ?? []), args.handler as number]);
            return args.handler;
          }
          if (command === "installer_kind") return "nsis";
          if (command === "media_packs_state") {
            return {
              ...shell.folder,
              running,
              moving: running && target !== null,
              freeBytes: shell.folder.missing ? 0 : 120e9,
              metered: shell.metered,
              // As the installed game: a download carries on with its window closed.
              stays: true,
              // No files: the pictures would come from the shell's own protocol, which a browser does not have.
              installed: Object.entries(shell.folder.missing ? {} : shell.installed).map(([name, sha256]) => ({
                name,
                sha256,
                dir: dirs.get(name),
                bytes: 1,
                files: [],
              })),
            };
          }
          if (command === "media_packs_check") {
            running = true;
            await pause(shell.checkMs);
            running = false;
            const asked = new Map((args.packs as Asked[]).map((p) => [p.name, p.sha256]));
            const found = shell.damaged.filter((name) => shell.installed[name] === asked.get(name));
            for (const name of found) shell.installed[name] = "";
            return found;
          }
          if (command === "media_packs_pick") return shell.file;
          if (command === "media_packs_install") {
            if (running) throw "already installing";
            running = true;
            shell.installs.push((args.packs as Asked[]).map((p) => p.name));
            shell.fromFile.push(args.fromFile === true);
            void install(args.packs as Asked[], shell.metered && shell.installs.length === 1);
            return null;
          }
          if (command === "media_folder_pick" || command === "media_folder_default") {
            const pick: MediaShell["picks"] = command === "media_folder_pick" ? shell.picks : { path: DEFAULT_ROOT };
            if (pick === null) return null;
            const problem = pick.problem ?? null;
            if (!problem) target = { root: pick.path, chosen: command === "media_folder_pick" };
            const asks = !problem && !shell.folder.missing && Object.keys(shell.installed).length > 0;
            return { path: pick.path, problem, asks, needed: 3.2e9, fits: pick.fits !== false };
          }
          if (command === "media_folder_use") {
            running = true;
            for (let step = 0; args.moveFiles && step <= 10 && !cancelled; step += 1) {
              emit("media-folder-progress", { done: step * 3e8, total: 3e9 });
              await pause(shell.moveMs);
            }
            const stopped = cancelled;
            if (!stopped) {
              shell.folder = { ...target!, missing: false };
              if (!args.moveFiles) shell.installed = {};
            }
            running = false;
            cancelled = false;
            target = null;
            emit("media-packs-finished", null);
            if (stopped) throw "cancelled";
            return true;
          }
          if (command === "media_packs_cancel") cancelled = running;
          if (command === "media_packs_remove") delete shell.installed[args.name as string];
          if (command === "media_packs_clear") {
            shell.installed = {};
            return [];
          }
          return null;
        },
      };
    },
    [packs, installed] as const,
  );
}

/** Changes the simulated shell. */
export const steerMediaShell = (page: Page, change: Partial<MediaShell>): Promise<void> =>
  page.evaluate((next) => {
    Object.assign((window as unknown as { __mediaShell: MediaShell }).__mediaShell, next);
  }, change);

export const mediaShell = (page: Page): Promise<MediaShell> =>
  page.evaluate(() => (window as unknown as { __mediaShell: MediaShell }).__mediaShell);
