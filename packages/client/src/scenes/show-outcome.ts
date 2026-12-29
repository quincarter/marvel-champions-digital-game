import type Phaser from "phaser";
import { goToScreen } from "../ui/transitions.js";
import { lostInPlace, type EndedTable } from "./board/lost-in-place.js";
import { SCENES } from "./keys.js";
import type { CampaignLostData } from "./campaign-lost.js";

/**
 * The finished game's result, from the table it ended on: Game over, or a campaign issue lost on a new table shown on
 * that table itself, once `clear` has taken whatever lies over it away.
 */
export function showOutcome(scene: Phaser.Scene, over: CampaignLostData["over"], ended: EndedTable, clear: () => void) {
  if (!lostInPlace(ended)) return goToScreen(scene, SCENES.gameOver);
  clear();
  scene.scene.launch(SCENES.campaignLost, { over } satisfies CampaignLostData);
}
