/**
 * A phone's on-screen keyboard shrinks the browser's visual viewport without resizing the page, so the canvas keeps its
 * size and the keyboard covers its bottom. The lobby reads the covered strip (`view/room-chat-keyboard.ts`) and, on the Chat
 * tab, gives the chat all the room above the keyboard (the page ends above it and drops its header and footer).
 */
import Phaser from "phaser";
import { nativeKeyboardHeight, onNativeKeyboard } from "../../platform/native-keyboard.js";
import { coveredHeight } from "../../view/room-chat-keyboard.js";

/** Calls `changed(covered)` (game pixels, 0 when the keyboard is down) whenever the covered strip changes; undone with the scene. */
export function watchKeyboard(scene: Phaser.Scene, current: () => number, changed: (covered: number) => void): void {
  const viewport = globalThis.visualViewport;
  const read = (): void => {
    const layoutHeight = globalThis.innerHeight;
    const css = coveredHeight({
      native: nativeKeyboardHeight(),
      viewport: viewport ? { layoutHeight, visibleHeight: viewport.height, offsetTop: viewport.offsetTop } : null,
    });
    const covered = Math.round(css * (scene.scale.gameSize.height / Math.max(1, layoutHeight)));
    if (covered === current()) return;
    changed(covered);
  };
  viewport?.addEventListener("resize", read);
  viewport?.addEventListener("scroll", read);
  const offNative = onNativeKeyboard(read);
  // The app may have reported before this screen opened (the keyboard was already up).
  read();
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    viewport?.removeEventListener("resize", read);
    viewport?.removeEventListener("scroll", read);
    offNative();
    changed(0);
  });
}
