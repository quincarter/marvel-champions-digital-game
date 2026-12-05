/**
 * The generated card face: what a card shows when it has no picture (a pack that ships none, a picture still on its
 * way, a 404). Drawn from the card's own record, never from a scan: a header strip with the cost chip, the name and the
 * type line, the stat line in words (ATK 3, never color alone), traits, the rules text, and the resource pips. The
 * Mod Store's tiles and galleries use it, so a pack without art is still a pack of readable cards.
 *
 * It scales from a 96 px gallery tile to a 300 px hero, with the text sizes following the width.
 */
import Phaser from "phaser";
import { signal, surface, typeRole } from "../tokens.js";
import type { Rect } from "../view/layout.js";
import { faceScaleOf, statLineOf, type GeneratedFaceModel } from "../view/generated-face-model.js";
import { iconFontReady, resourceFill, resourceGlyph, resourceGlyphSpec, resourceInk } from "../view/resource-glyphs.js";
import { textStyle } from "./theme.js";
import { fitText, fitWrapped } from "./widgets.js";

/** Draws the face into `rect` and returns every object, for the caller to put in a list row. */
export function drawGeneratedFace(
  scene: Phaser.Scene,
  rect: Rect,
  model: GeneratedFaceModel,
): Phaser.GameObjects.GameObject[] {
  const objects: Phaser.GameObjects.GameObject[] = [];
  const s = faceScaleOf(rect.width);
  const pad = Math.max(3, Math.round(5 * s));
  const g = scene.add.graphics();
  g.fillStyle(surface.paper.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
  objects.push(g);

  // Header: cost chip, then the name.
  const headerH = Math.round(Math.max(18, 24 * s));
  let nameX = rect.x + pad;
  if (model.cost !== null) {
    const chipW = Math.round(headerH * 0.85);
    g.fillStyle(signal.cost.hex, 1).fillRect(rect.x, rect.y, chipW, headerH);
    const cost = scene.add
      .text(
        rect.x + chipW / 2,
        rect.y + headerH / 2,
        String(model.cost),
        textStyle(typeRole.statSmall, surface.paper.hex),
      )
      .setOrigin(0.5)
      .setFontSize(Math.round(14 * s));
    objects.push(cost);
    nameX = rect.x + chipW + pad;
  }
  const name = scene.add
    .text(nameX, rect.y + headerH / 2, model.name, textStyle({ ...typeRole.rowTitle, weight: 800 }, surface.ink.hex))
    .setOrigin(0, 0.5);
  fitText(name, rect.x + rect.width - nameX - pad, Math.round(13 * s));
  objects.push(name);
  g.fillStyle(surface.ink.hex, 1).fillRect(rect.x, rect.y + headerH, rect.width, 2);

  let y = rect.y + headerH + 2 + Math.round(3 * s);
  const wrap = rect.width - pad * 2;
  const line = (text: string, size: number, alpha: number, lines: number, weight: 400 | 700 | 800 = 700): number => {
    if (text === "") return 0;
    const t = scene.add
      .text(rect.x + pad, y, text, textStyle({ ...typeRole.body, weight }, surface.ink.hex, alpha))
      .setFontSize(size);
    fitWrapped(t, wrap, lines, size);
    objects.push(t);
    const height = t.height + Math.round(2 * s);
    y += height;
    return height;
  };
  line(model.typeLine, Math.round(9 * s), 0.8, 1);
  line(statLineOf(model.stats), Math.round(9 * s), 1, 2, 800);
  line(model.traits.join(" · "), Math.round(8 * s), 0.75, 1);

  // Resource pips along the foot; the rules text takes what is left above them.
  const pip = Math.round(Math.max(10, 13 * s));
  const pipsH = model.resourceIcons.length > 0 ? pip + pad : 0;
  const useIcons = iconFontReady();
  model.resourceIcons.slice(0, 6).forEach((icon, index) => {
    const x = rect.x + pad + index * (pip + 3);
    const y0 = rect.y + rect.height - pad - pip;
    g.fillStyle(resourceFill(icon), 1).fillRect(x, y0, pip, pip);
    g.lineStyle(1, surface.ink.hex, 1).strokeRect(x + 0.5, y0 + 0.5, pip - 1, pip - 1);
    objects.push(
      scene.add
        .text(
          x + pip / 2,
          y0 + pip / 2,
          resourceGlyph(icon, useIcons),
          textStyle(resourceGlyphSpec(typeRole.label, useIcons), resourceInk(icon)),
        )
        .setOrigin(0.5)
        .setFontSize(useIcons ? pip : Math.round(8 * s)),
    );
  });
  const rulesH = rect.y + rect.height - pad - pipsH - y;
  const rulesSize = Math.max(7, Math.round(8.5 * s));
  if (rulesH > 8 && model.rulesText) {
    const rules = scene.add
      .text(rect.x + pad, y + 2, model.rulesText, textStyle({ ...typeRole.body, weight: 400 }, surface.ink.hex, 0.95))
      .setFontSize(rulesSize)
      .setWordWrapWidth(wrap, true)
      .setMaxLines(Math.max(1, Math.floor(rulesH / (rulesSize * 1.6))));
    objects.push(rules);
  }
  g.lineStyle(2, surface.ink.hex, 1).strokeRect(rect.x + 1, rect.y + 1, rect.width - 2, rect.height - 2);
  return objects;
}

export {
  faceModelOf,
  faceScaleOf,
  printedStatsOf,
  statLineOf,
  type GeneratedFaceModel,
} from "../view/generated-face-model.js";
