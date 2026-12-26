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
import { t } from "../../i18n/translate.js";
import { goToScreen, requestScreenAsync } from "../../ui/transitions.js";
import { SCENES } from "../keys.js";
import { aftermathTargetOf } from "./story-route.js";

/**
 * What routing an unfolded game came to. The three are different and a caller must treat them differently:
 *
 * - `none`: nothing to recover (no composed attempt, no finished game, or a game that no longer replays, which is left alone).
 *   The caller carries on as it always did.
 * - `routed`: the scene has been sent on to Aftermath with the finished game loaded, or the visit ended meanwhile. The caller draws
 *   nothing more.
 * - `refused`: a finished game WAS recovered and resumed, but the hand-over to Aftermath was not accepted (its chunk would not
 *   load). The result is still waiting to be folded, so the caller must NOT carry on: it shows a recoverable error with Try again
 *   and Back, and never offers the completed mission again (#265). Nothing was discarded or restarted; `retry` is simply to ask
 *   `routeUnfoldedGame` again, which resumes the same finished game (a replay, never a new game) and re-asks only the hand-over.
 */
export type UnfoldedRoute =
  | { readonly kind: "none" }
  | { readonly kind: "routed" }
  | { readonly kind: "refused"; readonly gameId: string; readonly error: string };

/** Recovers a finished, unfolded campaign game and hands over to Aftermath; see `UnfoldedRoute` for the three outcomes. */
export async function routeUnfoldedGame(
  scene: Phaser.Scene,
  record: CampaignRecord,
  guard?: UnfoldedRouteGuard,
): Promise<UnfoldedRoute> {
  if (!record.attempt) return { kind: "none" };
  // The caller's visit when it has one (`CampaignScreenHost`), else the scene being active: checked after every await, so a visit that
  // ended (or a scene reopened on another run) neither resumes a game nor navigates.
  const alive = (): boolean => (guard ? guard.alive() : scene.sys.isActive());
  const { store } = appSession();
  const saves = await store.listSaves();
  if (!alive()) return { kind: "routed" };
  const game = unfoldedGameOf(record, saves);
  if (!game) return { kind: "none" };
  const opened = await store.resume(game.id, guard?.signal ? { signal: guard.signal } : {});
  if (!alive()) return { kind: "routed" };
  // False: a newer open took the session first, and the game on it is not this run's (#1106 review). Nothing was discarded:
  // the caller shows its recoverable error, whose Try again resumes the finished game again, and never deals the issue anew.
  if (!opened) return { kind: "refused", gameId: game.id, error: t("room.startResult.anotherGameOpened") };
  if (store.state.status === "failed" || !store.state.game?.outcome) return { kind: "none" };
  const target = aftermathTargetOf(record, record.attempt.nodeId, store.state.game.outcome.result);
  const go = (): Promise<boolean> => requestScreenAsync(scene, target.key, target.data);
  const accepted = guard ? await guard.navigate(go) : await go();
  if (accepted || !alive()) return { kind: "routed" };
  return { kind: "refused", gameId: game.id, error: t("campaign.unfolded.aftermathRefused") };
}

/**
 * For a screen that has no recoverable-error page of its own: a refused hand-over is tried once more the way `goToScreen` always
 * went (it reports a failed chunk itself), and the screen draws nothing more either way, so it never offers the finished mission
 * again. True when the caller should draw nothing more.
 */
export async function routeUnfoldedGameOrForce(scene: Phaser.Scene, record: CampaignRecord): Promise<boolean> {
  const route = await routeUnfoldedGame(scene, record);
  if (route.kind === "none") return false;
  if (route.kind === "refused") goToScreen(scene, SCENES.campaignAftermath, { runId: record.id });
  return true;
}

/** What a screen with a visit lifetime hands the route: whether its visit is still open, and a hand-over that can be refused. */
export interface UnfoldedRouteGuard {
  readonly alive: () => boolean;
  /** The visit's signal (`CampaignScreenHost.scope().signal`): a queued resume of a visit that ended does nothing. */
  readonly signal?: AbortSignal;
  readonly navigate: (go: () => boolean | void | Promise<boolean | void>) => Promise<boolean>;
}
