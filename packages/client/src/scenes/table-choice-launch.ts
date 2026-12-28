/**
 * The one call Title makes for the "Choose your table" popup (#659). Asked on a plain open, before anything else that
 * opens over Title; the installed app's first launch has it as a step of its media flow instead.
 */
import { asHost, type ScreenHost } from "../services/screen-host.js";
import { openedPlainly, tableChoiceDue } from "../view/table-choice.js";
import { titleIsTopScene } from "../view/sync-setup-prompt.js";
import { CHROME_SCENES, SCENES } from "./keys.js";
import type Phaser from "phaser";

const ALWAYS_UP: ReadonlySet<string> = new Set([
  ...CHROME_SCENES,
  SCENES.boot,
  SCENES.music,
  SCENES.reportButton,
  SCENES.musicButton,
  SCENES.languageButton,
]);

/** Whether this visit to Title is the table question's. The other one-time questions then wait for a later one. */
export const tableChoiceWanted = (): boolean => openedPlainly() && tableChoiceDue();

/** Launches the popup over Title, unless the media flow is about to open (it asks) or something else got there first. */
export async function showTableChoice(screen: Phaser.Scene | ScreenHost): Promise<void> {
  const scene = asHost(screen);
  // Asked for here, not at the top: the media flow's code reaches Phaser, which Title's page must not.
  const pending = import("../views/media-setup/mount-media-setup.js").then((m) => m.mediaSetupPending());
  if (await pending.catch(() => false)) return;
  if (!scene.alive() || !titleIsTopScene(scene.runningKeys(), scene.key, ALWAYS_UP)) return;
  if (scene.isActive(SCENES.tableChoice) || !tableChoiceWanted()) return;
  scene.launch(SCENES.tableChoice);
}
