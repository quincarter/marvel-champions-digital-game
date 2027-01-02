/**
 * The stat bursts, their numbers and the resource tiles as one texture (`sheet.webp`; bluefireF5ran drew them for
 * #659). Loaded once for each game, when a table that uses it is first drawn; until then the callers draw what they
 * drew before.
 */
import type Phaser from "phaser";
import { STAT_ICON_FRAMES, type StatIconFrame } from "./frames.js";
import sheetUrl from "./sheet.webp";

const TEXTURE = "stat-icons";

const loading = new WeakSet<Phaser.Textures.TextureManager>();

/**
 * Adds a texture that keeps halved copies of itself. The icons are drawn at an eighth of their size on an ordinary
 * screen, where reading the full picture skips most of its pixels and breaks up the outlines.
 */
function withMipmaps<T>(
  renderer: Phaser.Renderer.WebGL.WebGLRenderer | Phaser.Renderer.Canvas.CanvasRenderer,
  add: () => T,
): T {
  if (!("mipmapFilter" in renderer)) return add();
  // The game's own setting stays off: card scans are baked to the size they are drawn at.
  const before = renderer.mipmapFilter;
  renderer.mipmapFilter = renderer.gl.LINEAR_MIPMAP_LINEAR;
  try {
    return add();
  } finally {
    renderer.mipmapFilter = before;
  }
}

/** Whether the sheet can be drawn now. Starts loading it when not, and calls `onReady` once it can. */
export function statIconsReady(scene: Phaser.Scene, onReady: () => void): boolean {
  const { textures } = scene;
  if (textures.exists(TEXTURE)) return true;
  if (loading.has(textures) || typeof Image === "undefined") return false;
  loading.add(textures);
  const image = new Image();
  image.onload = () => {
    // The game may be gone by the time it decodes (a hot reload).
    if (!textures.game || textures.exists(TEXTURE)) return;
    const texture = withMipmaps(scene.sys.renderer, () => textures.addImage(TEXTURE, image));
    if (!texture) return;
    for (const [name, [x, y, width, height]] of Object.entries(STAT_ICON_FRAMES))
      texture.add(name, 0, x, y, width, height);
    onReady();
  };
  // The next draw asks again.
  image.onerror = () => loading.delete(textures);
  image.src = sheetUrl;
  return false;
}

/** Test/diagnostic hook: the sheet has been asked for and is not in yet. */
export const statIconsLoading = (textures: Phaser.Textures.TextureManager): boolean =>
  loading.has(textures) && !textures.exists(TEXTURE);

/** One picture off the sheet, its top left corner at 0,0. Only after `statIconsReady` said yes. */
export function addStatIcon(scene: Phaser.Scene, frame: StatIconFrame): Phaser.GameObjects.Image {
  return scene.add.image(0, 0, TEXTURE, frame).setOrigin(0, 0).setName(`icon:${frame}`);
}

/** Shows another picture in an image `addStatIcon` made. */
export function setStatIcon(image: Phaser.GameObjects.Image, frame: StatIconFrame): void {
  image.setFrame(frame, true, false).setName(`icon:${frame}`);
}

/** The whole burst of a stat. An enemy's SCH has a purple of its own here, though its card prints it in the THW blue. */
export const burstIcon = (stat: "thw" | "sch" | "atk" | "def" | "rec"): StatIconFrame =>
  `burst/${stat.toUpperCase() as "THW" | "SCH" | "ATK" | "DEF" | "REC"}`;

/** What using a stat costs an ally, as the cards print it: one to three icons. Null for a cost they do not print so. */
export const consequentialIcon = (value: number): StatIconFrame | null => {
  const frame = `consequential/${value}`;
  return frame in STAT_ICON_FRAMES ? (frame as StatIconFrame) : null;
};

/** The picture of a stat's number as the cards print it, its star in the same picture where there is one. */
export function numberIcon(
  value: string,
  star: boolean,
): { readonly frame: StatIconFrame; readonly star: boolean } | null {
  const starred = `number-star/${value}`;
  if (star && starred in STAT_ICON_FRAMES) return { frame: starred as StatIconFrame, star: true };
  const plain = `number/${value === "\u2014" ? "dash" : value}`;
  return plain in STAT_ICON_FRAMES ? { frame: plain as StatIconFrame, star: false } : null;
}
