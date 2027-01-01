/**
 * A character's statuses (Stunned, Confused, Tough, Weakened, Empowered, Exposed) as the board stamps them, for a tile that offers it as a
 * pick: the choice sheet's card tiles (issue #1243) and the targeting panel's target tiles, a basic attack's or an
 * ability's (issue #1277). A card's face never shows them, so a pick of an enemy is often a pick of the one that is not
 * tough.
 */
import type Phaser from "phaser";
import { statusInk, surface, typeRole } from "../tokens.js";
import type { StatusPip } from "../view/board-model.js";
import { pipLabel } from "../view/board-model.js";
import { statusWord } from "../view/choice-tile-notes.js";
import type { Rect } from "../view/layout.js";
import { paintStatusBox } from "./status-paint.js";
import { textStyle } from "./theme.js";

/**
 * Draws `statuses` in `row` (centred, or from its left edge under a left-aligned name): the named tag ("TOUGH") when
 * every tag fits, a lettered pip in the player's language ("T", "S2"; "D", "A2" in Spanish) when they don't, so a 60 px
 * phone tile still shows all of them.
 */
export function drawStatusTags(
  scene: Phaser.Scene,
  statuses: readonly StatusPip[],
  row: Rect,
  align: "center" | "left" = "center",
): void {
  const gap = 3;
  let pad = 4;
  const draw = (words: (pip: StatusPip) => string, size = 12): Phaser.GameObjects.Text[] =>
    statuses.map((pip) =>
      scene.add
        .text(0, 0, words(pip), { ...textStyle(typeRole.barTitle, statusInk[pip.status]), fontSize: `${size}px` })
        .setOrigin(0.5)
        .setLetterSpacing(0.3),
    );
  const widthOf = (captions: readonly Phaser.GameObjects.Text[]): number =>
    captions.reduce((sum, caption) => sum + Math.ceil(caption.width) + pad * 2, 0) + gap * (captions.length - 1);
  let captions = draw((pip) => statusWord(pip).toUpperCase());
  if (widthOf(captions) > row.width) {
    for (const caption of captions) caption.destroy();
    captions = draw(pipLabel);
  }
  if (widthOf(captions) > row.width) {
    // Four stacked statuses on a 60 px tile ("S2 C T E1"): the pips tighten rather than run into the next tile.
    for (const caption of captions) caption.destroy();
    pad = 2;
    captions = draw(pipLabel, 9);
  }
  const g = scene.add.graphics();
  let cursor = align === "left" ? row.x : row.x + Math.max(0, (row.width - widthOf(captions)) / 2);
  captions.forEach((caption, index) => {
    const status = statuses[index]!.status;
    const width = Math.ceil(caption.width) + pad * 2;
    paintStatusBox(g, { x: cursor, y: row.y, width, height: row.height }, status, {
      edge: surface.ink.hex,
      width: 1.5,
    });
    caption.setPosition(cursor + width / 2, row.y + row.height / 2 + 1);
    scene.children.bringToTop(caption);
    cursor += width + gap;
  });
}
