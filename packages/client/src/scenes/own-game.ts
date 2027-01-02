import type Phaser from "phaser";
import { activeReplay } from "../replay/replay-mode.js";
import { roomState } from "../platform/room.js";
import { SCENES } from "./keys.js";

/**
 * Whether the table holds a game that is only this player's: not the setup deal or the intro before it, not a room's
 * (host, guest or watching: that table is everyone's) and not a replay. The Performance test holds the table for half a
 * minute, so it runs on nothing else.
 */
export function ownGameOnTable(game: Phaser.Game): boolean {
  const { scene } = game;
  const open = scene.isActive(SCENES.board) === true || scene.isPaused(SCENES.board) === true;
  return open && roomState().role === "none" && activeReplay() === null;
}
