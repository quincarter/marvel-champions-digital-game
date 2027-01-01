/**
 * Title's question on the first launch with hardware acceleration on in the Linux app: "Does the picture look right?".
 * The shell can't tell (a page runs its script behind a blank window too), so until the player says yes each launch
 * counts as a failed one, and after two the shell goes back to the safe way by itself (`src-tauri/src/graphics_mode.rs`).
 */
import { t } from "../i18n/translate.js";
import { graphicsLookRight, readGraphicsMode, saveGraphicsMode } from "../platform/graphics-mode.js";
import { runningInLinuxDesktopApp } from "../platform/linux-desktop.js";
import type { ScreenHost } from "../services/screen-host.js";
import type { EndTurnConfirmData } from "./end-turn-confirm.js";
import { SCENES } from "./keys.js";

/** Asks when it is due. Answers whether it asked, so Title leaves its other one-time questions for a later visit. */
export async function maybeAskAboutPicture(host: ScreenHost, from: string): Promise<boolean> {
  if (!runningInLinuxDesktopApp()) return false;
  const mode = await readGraphicsMode();
  if (!mode?.ask || !host.alive()) return false;
  host.launch(SCENES.endTurnConfirm, {
    title: t("graphicsCheck.title"),
    sentence: t("graphicsCheck.body"),
    cancelLabel: t("graphicsCheck.no"),
    confirmLabel: t("graphicsCheck.yes"),
    from,
    // Start pressed at a blank window must not say that it looks right.
    startConfirms: false,
    onConfirm: () => void graphicsLookRight(),
    onCancel: () => void saveGraphicsMode(false),
  } satisfies EndTurnConfirmData);
  return true;
}
