/**
 * What the Saga's buttons do: the featured volume's big button and its two smaller ones. Navigation only; the words are
 * `view/campaign-saga-copy.ts`. A hand-over goes through `go` (the scene's `host.navigate`), which can be refused.
 */
import type { ScreenHost } from "../../../services/screen-host.js";
import type { SagaAlt, SagaCta } from "../../../view/campaign-saga-copy.js";
import type { SagaVolumeRow } from "../../../view/campaign-saga-model.js";
import { SCENES } from "../../keys.js";
import { unlockOrAsk } from "../../unlock-confirm.js";
import { campaignStartTarget } from "../start-route.js";

/** Asks for another screen (the scene's `host.navigate(() => requestScreen(...))`). */
export type Go = (key: string, data: object) => void;

/** Opens the volume, asking first when it costs points; `reload` once it is open. */
export function unlockVolume(screen: ScreenHost, row: SagaVolumeRow, reload: () => void): void {
  unlockOrAsk(screen, { kind: "campaign", campaignId: row.volume.campaignId }, reload);
}

export function pressCta(screen: ScreenHost, row: SagaVolumeRow, cta: SagaCta, go: Go, reload: () => void): void {
  switch (cta.action) {
    case "continue":
      go(SCENES.campaignCover, { campaignId: row.volume.campaignId, runId: row.runId });
      return;
    case "reread":
      go(SCENES.campaignRun, { runId: row.runId });
      return;
    case "start":
      go(SCENES.campaignCover, { campaignId: row.volume.campaignId });
      return;
    case "unlock":
      unlockVolume(screen, row, reload);
      return;
    case "store":
      // A box set the player has only part of: its Mod Store page, and Back returns here.
      go(SCENES.modStore, { packId: row.volume.custom?.packId, returnTo: SCENES.campaignSaga });
      return;
    case "none":
      return;
  }
}

export function pressAlt(
  row: SagaVolumeRow,
  alt: SagaAlt,
  go: Go,
  startOver: (row: SagaVolumeRow) => void,
  unlock: () => void,
): void {
  const runId = row.runId ?? row.lost?.runId ?? null;
  switch (alt.action) {
    case "dossier":
      go(SCENES.campaignDossier, { runId: row.status === "fresh" ? row.lost?.runId : row.runId });
      return;
    case "reread":
      go(SCENES.campaignRun, { runId: row.lost?.runId ?? runId });
      return;
    case "startOver":
      startOver(row);
      return;
    case "unlock":
      unlock();
      return;
    case "newRun": {
      const target = campaignStartTarget(row.volume.campaignId);
      go(target.key, target.data);
      return;
    }
    case "expertRun": {
      const target = campaignStartTarget(row.volume.campaignId, true);
      go(target.key, target.data);
      return;
    }
  }
}
