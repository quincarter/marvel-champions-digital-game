/**
 * Who owns Tab over a panel. A scene's `FocusRoute` claims it for as long as it can walk something (it has stops and is not
 * blocked): `DomRegion` then tells a dialog inside the panel to stand aside (`mc-dialog-tab`), so the key is read once, by
 * the route. A scene with no route, or one whose route has nothing to walk, claims nothing: the dialog keeps the native Tab
 * and wraps it inside the box, so the keyboard never reaches what the dialog covers.
 */
import type Phaser from "phaser";

const claims = new WeakMap<Phaser.Scene, () => boolean>();

/** The scene's route says whether it takes Tab right now. */
export function claimTab(scene: Phaser.Scene, takes: () => boolean): void {
  claims.set(scene, takes);
}

/** Whether the scene's route takes Tab right now (false for a scene with no route). */
export function routeClaimsTab(scene: Phaser.Scene): boolean {
  return claims.get(scene)?.() ?? false;
}
