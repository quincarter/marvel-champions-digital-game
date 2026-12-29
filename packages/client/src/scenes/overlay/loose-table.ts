import type Phaser from "phaser";
import type { BoardScene } from "../board.js";
import { SCENES } from "../keys.js";

/** Whether the table under this pop-up is one of loose cards, which changes where its glyphs fit. */
export const looseTableUnder = (scene: Phaser.Scene): boolean =>
  scene.scene.isActive(SCENES.board) && (scene.scene.get(SCENES.board) as BoardScene).looseCardsShown();
