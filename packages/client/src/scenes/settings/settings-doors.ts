/**
 * The doors out of Settings: Unlocks, Your stats, Save data, Controls, Rules, the Steam update and Add to Steam, and the
 * tutorial. Each opens its own screen over Settings (turning this one's input off while it is up, so a tap on its blank
 * space cannot reach a row underneath) and, when it closes, has Settings read what it may have changed.
 */
import Phaser from "phaser";
import type { TransferCode } from "@mc/sync-worker/protocol";
import type { SyncLinkAddress } from "../../sync/sync-link.js";
import type { ControlsTab } from "../../view/controls-rows.js";
import type { StatsTab } from "../../view/player-stats-tabs.js";
import { appRouter } from "../../router/app-router.js";
import { requestScreenAsync } from "../../ui/transitions.js";
import { DOWNLOADS_URL } from "../../view/language-button.js";
import { STEAM_UPDATE_CLOSED } from "../../view/steam-update.js";
import type { ControlsSceneData } from "../controls.js";
import { SCENES } from "../keys.js";
import { ownGameOnTable } from "../own-game.js";
import type { PlayerStatsData } from "../player-stats.js";
import type { RulesSceneData } from "../rules.js";
import type { SaveDataSceneData } from "../save-data.js";
import type { SteamUpdateSceneData } from "../steam-update.js";
import type { UnlocksSceneData } from "../unlocks.js";

/** What the doors ask of the scene that owns them. */
export interface SettingsDoorHooks {
  /** Draws again if the scene is still open. */
  readonly redraw: () => void;
  /** Reads the pages under Settings again for the search. */
  readonly refreshSearch: () => void;
  /** Plays the exit, then `done`. */
  readonly exit: (done: () => void) => void;
}

export class SettingsDoors {
  readonly #scene: Phaser.Scene;
  readonly #hooks: SettingsDoorHooks;
  #openingMediaSetup = false;
  #testNotLoaded = false;

  /** The last press on Run found no test to run (offline, or a tab older than the site). */
  get testNotLoaded(): boolean {
    return this.#testNotLoaded;
  }

  constructor(scene: Phaser.Scene, hooks: SettingsDoorHooks) {
    this.#scene = scene;
    this.#hooks = hooks;
  }

  /**
   * "Play the tutorial" (guided mode G6c): leaves whatever's running (Settings can be reached standalone from Title or
   * launched over a live game from Pause) and opens the "How to play" hub, mirroring `scenes/pause.ts#saveAndQuit`'s own
   * "fully leave what's running" shape rather than a bare `scene.start`.
   */
  openHowToPlay(): void {
    this.#hooks.exit(() => {
      for (const overlay of [SCENES.pause, SCENES.rules, SCENES.choice, SCENES.inspect, SCENES.villainPhase]) {
        if (this.#scene.scene.isActive(overlay) || this.#scene.scene.isSleeping(overlay))
          this.#scene.scene.stop(overlay);
      }
      for (const table of [SCENES.board, SCENES.setupDeal])
        if (this.#scene.scene.isActive(table)) this.#scene.scene.stop(table);
      this.#scene.scene.start(SCENES.howToPlay, {});
    });
  }

  /** Closes what is over the table and measures how fast this device draws it (`scenes/performance-test.ts`). */
  async runPerformanceTest(): Promise<void> {
    // Loaded while Settings is still up, so that a press which can't work says so on its row.
    const test = await import("../performance-test.js").catch(() => null);
    this.#testNotLoaded = test === null;
    if (test === null) return this.#hooks.redraw();
    this.#hooks.exit(() => {
      const { scene } = this.#scene;
      const board = scene.get(SCENES.board);
      for (const overlay of [SCENES.pause, SCENES.settings])
        if (scene.isActive(overlay) || scene.isSleeping(overlay) || scene.isPaused(overlay)) scene.stop(overlay);
      // The code may have taken a moment to load: the table can have closed since.
      if (ownGameOnTable(board.game)) void test.runPerformanceTest(board);
    });
  }

  /** Whether the first-launch flow can open from here: Settings is over Title (over the table it would drop the game). */
  canOpenMediaSetup(): boolean {
    return appRouter().current.scene === SCENES.title && this.#scene.scene.isActive(SCENES.title);
  }

  /**
   * "Run first launch again": Title hands over to the flow's page, as Title's own offer does, and Settings closes. `prepare`
   * writes what the page reads on entry and runs just before the request; `undo` puts it back if the request is refused (a
   * hand-over already under way, or the flow's code failed to load), in which case Settings stays up. Answers whether it opened.
   */
  async openMediaSetup(prepare: () => void, undo: () => void): Promise<boolean> {
    // A second press while the first hand-over is still arriving would be refused and undo the first one's record.
    if (this.#openingMediaSetup || !this.canOpenMediaSetup()) return false;
    this.#openingMediaSetup = true;
    try {
      const under = this.#scene.scene.get(SCENES.title);
      prepare();
      // Awaited: the flow's chunk may still be loading, and a hand-over that falls through after it must give the record back.
      if (!(await requestScreenAsync(under, SCENES.mediaSetup, {}))) {
        undo();
        return false;
      }
      this.#scene.scene.stop(SCENES.settings);
      return true;
    } finally {
      this.#openingMediaSetup = false;
    }
  }

  openUnlocks(data: UnlocksSceneData = {}): void {
    if (this.#scene.scene.isActive(SCENES.unlocks)) return;
    // Unlocks' panel sits exactly over this one, so a tap on its blank space must not reach a row underneath.
    this.#scene.input.enabled = false;
    this.#scene.scene.launch(SCENES.unlocks, data);
    // Back from Unlocks: redraw so the summary line reads what was just changed.
    this.#scene.scene.get(SCENES.unlocks).events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.#scene.input.enabled = true;
      this.#hooks.redraw();
      this.#hooks.refreshSearch();
    });
  }

  /** Your stats, over this overlay: Back there closes it and gives this one its input again. */
  openStats(tab?: StatsTab): void {
    if (this.#scene.scene.isActive(SCENES.playerStats)) return;
    this.#scene.scene.launch(SCENES.playerStats, {
      from: SCENES.settings,
      overlay: true,
      ...(tab ? { tab } : {}),
    } satisfies PlayerStatsData);
  }

  openSaveData(receive?: TransferCode, syncLink?: SyncLinkAddress, row?: string): void {
    if (this.#scene.scene.isActive(SCENES.saveData)) return;
    this.#scene.input.enabled = false;
    this.#scene.scene.launch(SCENES.saveData, {
      ...(receive ? { receive } : {}),
      ...(syncLink ? { syncLink } : {}),
      ...(row ? { row } : {}),
    } satisfies SaveDataSceneData);
    this.#scene.scene.get(SCENES.saveData).events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.#scene.input.enabled = true;
      this.#hooks.redraw();
      this.#hooks.refreshSearch();
    });
  }

  openControls(tab?: ControlsTab): void {
    if (this.#scene.scene.isActive(SCENES.controls)) return;
    this.#scene.input.enabled = false;
    this.#scene.scene.launch(SCENES.controls, (tab ? { tab } : {}) satisfies ControlsSceneData);
    this.#scene.scene.get(SCENES.controls).events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.#scene.input.enabled = true;
      this.#hooks.refreshSearch();
    });
  }

  openRules(data: RulesSceneData = { initialTab: "glossary" }): void {
    if (this.#scene.scene.isActive(SCENES.rules)) return;
    this.#scene.input.enabled = false;
    this.#scene.scene.launch(SCENES.rules, data);
    // Rules is registered before Settings, so a plain launch renders it underneath this panel.
    this.#scene.scene.bringToTop(SCENES.rules);
    this.#scene.scene.get(SCENES.rules).events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.#scene.input.enabled = true;
    });
  }

  openSteamUpdate(): void {
    if (this.#scene.scene.isActive(SCENES.steamUpdate)) return;
    // Asks the script itself rather than the update check: this is also how to look again after closing the banner.
    this.#scene.scene.launch(SCENES.steamUpdate, {
      version: null,
      fallbackUrl: DOWNLOADS_URL,
    } satisfies SteamUpdateSceneData);
  }

  /** Add to Steam (#844): the same panel, running the Steam script on this game as it is. */
  openSteamAdd(): void {
    if (this.#scene.scene.isActive(SCENES.steamUpdate)) return;
    this.#scene.scene.launch(SCENES.steamUpdate, {
      version: null,
      fallbackUrl: DOWNLOADS_URL,
      mode: "add-steam",
    } satisfies SteamUpdateSceneData);
    // Back from it: redraw, so a game just added to Steam loses the row (and gains the Steam install row) at once.
    this.#scene.game.events.once(STEAM_UPDATE_CLOSED, () => this.#hooks.redraw());
  }
}
