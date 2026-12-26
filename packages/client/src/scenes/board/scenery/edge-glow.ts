/**
 * A still picture for the table's edges (#1682: the museum's light, a show's tint): clear in the middle, deepening to
 * one colour. Stretched over the screen, so one small picture serves every size.
 */
import type Phaser from "phaser";

export const EDGE_GLOW_SIZE = 256;

/**
 * Draws the picture as texture `key` once, then reuses it. `rgb` is "r, g, b"; `reach` how far into the screen it goes,
 * as a share of each side; `middle` its strength a little under half way in.
 */
export function edgeGlow(scene: Phaser.Scene, key: string, rgb: string, reach: number, middle: number): string {
  if (scene.textures.exists(key)) return key;
  const texture = scene.textures.createCanvas(key, EDGE_GLOW_SIZE, EDGE_GLOW_SIZE)!;
  const context = texture.context;
  const size = EDGE_GLOW_SIZE;
  const depth = size * reach;
  // One gradient down each edge; where two meet, the corner is a little deeper.
  for (const [x, y, width, height, x0, y0, x1, y1] of [
    [0, 0, size, depth, 0, 0, 0, depth],
    [0, size - depth, size, depth, 0, size, 0, size - depth],
    [0, 0, depth, size, 0, 0, depth, 0],
    [size - depth, 0, depth, size, size, 0, size - depth, 0],
  ] as const) {
    const gradient = context.createLinearGradient(x0, y0, x1, y1);
    gradient.addColorStop(0, `rgba(${rgb}, 1)`);
    gradient.addColorStop(0.45, `rgba(${rgb}, ${middle})`);
    gradient.addColorStop(1, `rgba(${rgb}, 0)`);
    context.fillStyle = gradient;
    context.fillRect(x, y, width, height);
  }
  texture.refresh();
  return key;
}
