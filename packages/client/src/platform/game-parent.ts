/**
 * index.html sizes #game with its safe-area insets (top, right, bottom, left), and the game takes that box's size. On
 * a cold launch the iOS app's web view can boot the game before it has laid #game out, at height 0, and Phaser's
 * `expandParent` then wrote `width: 100%; height: 100%; overflow: hidden` onto #game. An inline height beats the bottom
 * inset, so #game ran the whole screen's height from below the status bar, and the bottom hung off the glass by the
 * top inset (#1112, the same picture as #1085). main.ts turns `expandParent` off; this clears what an older boot, or any
 * other path, still left there.
 */

/** The inline styles Phaser's `expandParent` writes onto the game's parent. */
const PHASER_SIZING = ["width", "height", "overflow"] as const;

/** The part of an element's inline style this reads and clears, so a test can pass its own. */
export interface InlineStyle {
  getPropertyValue(property: string): string;
  removeProperty(property: string): string;
}

/** Clears any inline width, height or overflow on the game's parent; true when there was one to clear. */
export function clearParentSizing(style: InlineStyle | null | undefined): boolean {
  if (!style) return false;
  let cleared = false;
  for (const property of PHASER_SIZING) {
    if (style.getPropertyValue(property) === "") continue;
    style.removeProperty(property);
    cleared = true;
  }
  return cleared;
}

/** Clears Phaser's sizing off the game's parent, and has the game measure it again if there was any. */
export function freeGameParent(game: {
  readonly scale: { readonly parent: unknown; getParentBounds(): unknown; refresh(): unknown };
}): boolean {
  const parent = game.scale.parent as { style?: InlineStyle } | null;
  if (!clearParentSizing(parent?.style)) return false;
  game.scale.getParentBounds();
  game.scale.refresh();
  return true;
}
