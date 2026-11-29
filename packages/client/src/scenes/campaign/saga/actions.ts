/** What the Saga's buttons do: the featured volume's big button and its two smaller ones. Navigation only; the words are `view/campaign-saga-copy.ts`. */
import type Phaser from "phaser";
import { goToScreen } from "../../../ui/transitions.js";
import type { SagaAlt, SagaCta } from "../../../view/campaign-saga-copy.js";
import type { SagaVolumeRow } from "../../../view/campaign-saga-model.js";
import { SCENES } from "../../keys.js";
import { unlockOrAsk } from "../../unlock-confirm.js";
import { goToCampaignStart } from "../start-route.js";

/** `leave` ends the visit before a navigation (the screen hands over); a press that stays on the shelf does not call it. */
export function pressCta(
  scene: Phaser.Scene,
  row: SagaVolumeRow,
  cta: SagaCta,
  leave: () => void,
  reload: () => void,
): void {
  switch (cta.action) {
    case "continue":
      leave();
      goToScreen(scene, SCENES.campaignCover, { campaignId: row.volume.campaignId, runId: row.runId });
      return;
    case "reread":
      leave();
      goToScreen(scene, SCENES.campaignRun, { runId: row.runId });
      return;
    case "start":
      leave();
      goToScreen(scene, SCENES.campaignCover, { campaignId: row.volume.campaignId });
      return;
    case "unlock":
      unlockOrAsk(scene, { kind: "campaign", campaignId: row.volume.campaignId }, reload);
      return;
    case "none":
      return;
  }
}

export function pressAlt(
  scene: Phaser.Scene,
  row: SagaVolumeRow,
  alt: SagaAlt,
  leave: () => void,
  startOver: (row: SagaVolumeRow) => void,
): void {
  const runId = row.runId ?? row.lost?.runId ?? null;
  switch (alt.action) {
    case "dossier":
      leave();
      goToScreen(scene, SCENES.campaignDossier, { runId: row.status === "fresh" ? row.lost?.runId : row.runId });
      return;
    case "reread":
      leave();
      goToScreen(scene, SCENES.campaignRun, { runId: row.lost?.runId ?? runId });
      return;
    case "startOver":
      startOver(row);
      return;
    case "newRun":
      leave();
      goToCampaignStart(scene, row.volume.campaignId);
      return;
    case "expertRun":
      leave();
      goToCampaignStart(scene, row.volume.campaignId, true);
      return;
  }
}
