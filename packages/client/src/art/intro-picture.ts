/**
 * The picture a scenario's one-off intro is read over (`campaign/scenario-intros.ts`): the scenario's own artboard, or
 * the box's rulebook page. Null when it can't be drawn: none on file, or an installed app whose art (#1486) hasn't
 * downloaded that pack yet. The reader letters the picture's own panels, so the deal skips an intro with none, and the
 * intro scene draws the same picture this answers with.
 */
import { CAMPAIGN_ART, campaignRulebookPageFor } from "./campaign-art.js";
import type { Picture } from "./pictures.js";
import { ART_CATALOG, introArtFor } from "./scenario-art.js";
import type { ScenarioIntro } from "../campaign/scenario-intros.js";

export function introPictureFor(intro: ScenarioIntro): Picture | null {
  return intro.art.kind === "rulebook"
    ? campaignRulebookPageFor(CAMPAIGN_ART, intro.art.campaignId, intro.art.page)
    : introArtFor(ART_CATALOG, intro.scenarioId);
}
