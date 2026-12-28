/** A character or card in play as its whole printed card, with its live numbers: how an opened group shows it. */

import type { CharacterPanel } from "../../../../view/board-model.js";
import { drawCharacter } from "../../character-panel.js";
import type { WholeCard } from "../stacks.js";

export const wholeCard = (panel: CharacterPanel): WholeCard => ({
  id: panel.instanceId,
  paint: (ctx, rect) => drawCharacter(ctx, rect, panel, { shape: "card", exhaustTilt: true }),
});
