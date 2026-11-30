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
import { requestScreenAsync } from "../../ui/transitions.js";
import { SCENES } from "../keys.js";

/**
 * True when the record had a finished, unfolded game and the scene has been sent on to Aftermath with that game
 * loaded (or has stopped meanwhile), so the caller should draw nothing more. The replay runs in the engine host,
 * off the main thread. A game that no longer replays is left alone: the caller carries on as before.
 */
export async function routeUnfoldedGame(
  scene: Phaser.Scene,
  record: CampaignRecord,
  guard?: UnfoldedRouteGuard,
): Promise<boolean> {
  if (!record.attempt) return false;
  // The caller's visit when it has one (`CampaignHost`), else the scene being active: checked after every await, so a visit that
  // ended (or a scene reopened on another run) neither resumes a game nor navigates.
  const alive = (): boolean => (guard ? guard.alive() : scene.sys.isActive());
  const { store } = appSession();
  const saves = await store.listSaves();
  if (!alive()) return true;
  const game = unfoldedGameOf(record, saves);
  if (!game) return false;
  await store.resume(game.id, guard?.signal ? { signal: guard.signal } : {});
  if (!alive()) return true;
  if (store.state.status === "failed" || !store.state.game?.outcome) return false;
  const go = (): Promise<boolean> => requestScreenAsync(scene, SCENES.campaignAftermath, { runId: record.id });
  if (guard) return (await guard.navigate(go)) || !alive();
  await go();
  return true;
}

/** What a screen with a visit lifetime hands the route: whether its visit is still open, and a hand-over that can be refused. */
export interface UnfoldedRouteGuard {
  readonly alive: () => boolean;
  /** The visit's signal (`CampaignHost.scope().signal`): a queued resume of a visit that ended does nothing. */
  readonly signal?: AbortSignal;
  readonly navigate: (go: () => boolean | void | Promise<boolean | void>) => Promise<boolean>;
}
