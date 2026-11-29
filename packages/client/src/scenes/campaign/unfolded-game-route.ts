/**
 * Issue #265: a campaign game that ended without reaching Aftermath ("Back to title" on Game over, or the app
 * closed there) is picked back up on the way into the campaign, so its result is folded instead of the mission
 * being offered again. Called first by every screen a campaign is entered through (Cover, Run, Dossier, Briefing),
 * before any of them can throw the composed attempt away.
 */
import type Phaser from "phaser";
import { unfoldedGameOf } from "../../campaign/unfolded-game.js";
import type { CampaignRecord } from "../../engine/campaign-storage.js";
import { appSession } from "../../session.js";
import { requestScreen } from "../../ui/transitions.js";
import { SCENES } from "../keys.js";

/** Resumes share one store: a second resume starts only after the first has settled, so two never interleave in it. */
let resuming: Promise<unknown> = Promise.resolve();

/**
 * True when the record had a finished, unfolded game and the scene has been sent on to Aftermath with that game
 * loaded (or the caller is no longer current), so the caller should draw nothing more. The replay runs in the engine host,
 * off the main thread. A game that no longer replays is left alone: the caller carries on as before.
 *
 * `current` says whether the caller still wants the answer (its visit is open and it is the newest request): it is asked after every
 * await and before any side effect (the resume into the shared store, and the navigation), so a superseded call neither resumes a
 * game nor navigates. The default is "the scene is active".
 */
export async function routeUnfoldedGame(
  scene: Phaser.Scene,
  record: CampaignRecord,
  guardOrCurrent?: UnfoldedRouteGuard | (() => boolean),
): Promise<boolean> {
  if (!record.attempt) return false;
  // A bare function is the older form ("is the caller still current"): it has no hand-over of its own.
  const guard: UnfoldedRouteGuard | undefined =
    typeof guardOrCurrent === "function"
      ? { alive: guardOrCurrent, navigate: async (go) => (await go()) !== false }
      : guardOrCurrent;
  // The caller's visit when it has one (`CampaignHost`), else the scene being active: checked after every await, so a visit that
  // ended (or a scene reopened on another run) neither resumes a game nor navigates.
  const alive = (): boolean => (guard ? guard.alive() : scene.sys.isActive());
  const { store } = appSession();
  const saves = await store.listSaves();
  if (!alive()) return true;
  const game = unfoldedGameOf(record, saves);
  if (!game) return false;
  // Resumes wait their turn behind each other, and a call superseded meanwhile resumes nothing.
  const turn = resuming.then(async () => {
    if (!alive()) return;
    await store.resume(game.id);
  });
  resuming = turn.catch(() => undefined);
  await turn;
  if (!alive()) return true;
  if (store.state.status === "failed" || !store.state.game?.outcome) return false;
  const go = (): boolean => requestScreen(scene, SCENES.campaignAftermath, { runId: record.id });
  if (guard) return (await guard.navigate(go)) || !alive();
  go();
  return true;
}

/** What a screen with a visit lifetime hands the route: whether its visit is still open, and a hand-over that can be refused. */
export interface UnfoldedRouteGuard {
  readonly alive: () => boolean;
  readonly navigate: (go: () => boolean | void | Promise<boolean | void>) => Promise<boolean>;
}
