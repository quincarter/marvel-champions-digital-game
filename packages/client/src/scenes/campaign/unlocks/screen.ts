/**
 * The unlock splash screen of one visit (#1524): works out what the win opened (`view/unlock-splash-model.ts`), marks the splash seen as
 * soon as it plays, runs the reveal's clock (`timeline.ts`), and takes the presses, the focus rules and the navigation. It writes
 * nothing to a run. The routed page (`mc-unlock-splash-route`) draws what `paint` sets; the scene is only its identity.
 *
 * Any press while the reveal plays (a click, A, Enter, Space, Escape, B) skips to the end state; Escape or B at the end goes back to the
 * Saga. Reduced motion (the app's setting or the system's) opens on the end state. A win that opens nothing goes straight to the Saga.
 */
import {
  UNLOCK_SPLASH_EVENT,
  UNLOCK_STAGE,
  type UnlockSplashEvent,
} from "../../../components/unlock-splash/unlock-splash.types.js";
import { rememberUnlockSplashSeen, splashIsNews } from "../../../platform/unlock-splash-seen.js";
import { refreshUnlocks, unlocks } from "../../../progression/progression.js";
import { appSession, campaignService } from "../../../session.js";
import type { CampaignSummary } from "../../../engine/campaign-storage.js";
import type { PlayedInRunSave } from "../../../engine/room-play.js";
import { wonAtOf } from "../saga/unlock-splash.js";
import { requestScreenAsync } from "../../../ui/transitions.js";
import { unlockSplashOf, type UnlockSplash } from "../../../view/unlock-splash-model.js";
import "../../../views/unlock-splash/mc-unlock-splash-page/mc-unlock-splash-page.js";
import { SCENES } from "../../keys.js";
import type { CampaignUnlocksData } from "../routes.js";
import type { CampaignRouteStart, CampaignScreenView } from "../shared/campaign-screen-host.js";
import { campaignStartTarget } from "../start-route.js";
import { unlocksPageModelOf } from "./page-model.js";
import { unlockSchedule } from "./timeline.js";

/** Whether the player (or the system) asks for less motion: the splash then opens on its end state. */
const reducedMotion = (): boolean =>
  appSession().settings.reducedMotion || (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);

export function startUnlocksScreen(
  start: CampaignRouteStart<"mc-unlock-splash-page", CampaignUnlocksData>,
): CampaignScreenView<"mc-unlock-splash-page"> {
  const { scene, data, host, hints } = start;
  let splash: UnlockSplash | null = null;
  let stage: number = UNLOCK_STAGE.sealed;
  let reduced = false;
  /** The next box's run in progress, if there is one: Continue opens its Cover instead of signing a new run. */
  let activeRunId: string | null = null;
  /** The runs could not be read: Continue cannot tell a run in progress from none, so it goes to the Saga. */
  let listFailed = false;
  const timers = new Set<ReturnType<typeof setTimeout>>();

  const saga = (): void => {
    void host.navigate(() => requestScreenAsync(scene, SCENES.campaignSaga, {}));
  };
  const onward = (): void => {
    const next = splash?.boxes[0];
    if (!next || listFailed) return saga();
    if (activeRunId !== null) {
      const runId = activeRunId;
      void host.navigate(() => requestScreenAsync(scene, SCENES.campaignCover, { campaignId: next.campaignId, runId }));
      return;
    }
    const target = campaignStartTarget(next.campaignId, false);
    void host.navigate(() => requestScreenAsync(scene, target.key, target.data));
  };

  const stopClock = (): void => {
    for (const timer of timers) clearTimeout(timer);
    timers.clear();
  };
  host.own(stopClock);

  /** Jumps to the end state. A keyboard or pad player had the skip control: the focus goes on to the first button. */
  const skip = (): void => {
    if (stage >= UNLOCK_STAGE.done) return;
    const hadFocus = host.route.focused === "skip";
    stopClock();
    stage = UNLOCK_STAGE.done;
    host.draw();
    if (hadFocus) void host.after(() => host.route.focusKey(host.stops.has("continue") ? "continue" : "back"));
  };

  const play = (found: UnlockSplash): void => {
    reduced = reducedMotion();
    if (reduced) {
      stage = UNLOCK_STAGE.done;
      return;
    }
    const steps = unlockSchedule({
      heroes: found.heroes.length,
      scenarios: found.scenarios.length,
      rewards: (found.expertOpened ? 1 : 0) + (found.points > 0 ? 1 : 0),
    });
    for (const step of steps) {
      const timer = setTimeout(() => {
        timers.delete(timer);
        const hadSkipFocus = step.stage >= UNLOCK_STAGE.done && host.route.focused === "skip";
        stage = step.stage;
        host.draw();
        // The skip control goes away at the end: a keyboard or pad player's focus moves on to the first button.
        if (hadSkipFocus) {
          void host.after(() => host.route.focusKey(host.stops.has("continue") ? "continue" : "back"));
        }
      }, step.at);
      timers.add(timer);
    }
  };

  const load = async (): Promise<void> => {
    const outcome = await host.load("unlocks", async () => {
      // The heroes' locks read the progress the win just wrote.
      const [listed] = await Promise.all([
        campaignService()
          .storage.list()
          .catch(() => null),
        refreshUnlocks().catch(() => false),
      ]);
      const summaries: readonly CampaignSummary[] = listed ?? [];
      // The saves only matter for an online copy (it counts once this device played in the run), as on the Saga.
      const saves = summaries.some((s) => s.online?.role === "copy")
        ? ((await appSession()
            .store.listSaves()
            .catch(() => null)) as readonly PlayedInRunSave[] | null)
        : [];
      // A failed read of the runs knows neither when the box was won nor whether the next one has a run in progress,
      // and a failed read of the saves leaves a copy's win undated: the splash still plays, but it is not marked seen
      // and Continue goes to the Saga, never to a second run.
      const listFailed = listed === null || saves === null;
      // News only the first time, and only for a win since the splash's record began: a reopened old Finale shows what
      // the box opens, but no points or Expert stamp it already paid.
      const firstShowing = splashIsNews(data.campaignId, wonAtOf(summaries, saves ?? [])(data.campaignId));
      const found = unlockSplashOf({
        finishedCampaignId: data.campaignId,
        unlocks: unlocks(),
        expertAlreadyOpen: data.expertAlreadyOpen || !firstShowing,
        expertRun: data.expertRun,
        firstShowing,
      });
      const next = found?.boxes[0]?.campaignId;
      const active = summaries.find(
        (s) => (s.campaignId as string) === next && s.status === "active" && s.online?.role !== "copy",
      );
      return { found, activeRunId: active?.id ?? null, listFailed };
    });
    if (outcome.status !== "ok" || !outcome.value.found) {
      // Nothing to show (the last box, everything open already) or the load failed: the Saga is where this goes.
      if (outcome.status !== "stale") saga();
      return;
    }
    splash = outcome.value.found;
    activeRunId = outcome.value.activeRunId;
    listFailed = outcome.value.listFailed;
    // Seen as soon as it plays, so leaving early never plays it a second time.
    if (!listFailed) rememberUnlockSplashSeen(data.campaignId);
    play(splash);
    host.draw();
  };

  const heard = (detail: UnlockSplashEvent): void => {
    switch (detail.type) {
      case "skip":
        return skip();
      case "continue":
        return onward();
      case "back":
        return saga();
    }
  };

  host.element.addEventListener(UNLOCK_SPLASH_EVENT, (event) => heard(event.detail));
  void load();

  return {
    ready: () => splash !== null,
    paint: (page, leases, frame) => {
      if (!splash) return;
      page.model = unlocksPageModelOf({
        frame,
        leases,
        splash,
        stage,
        reduced,
        glyphs: { primary: hints.glyph("confirm") },
      });
    },
    focus: () => ({
      // B and Escape skip the reveal while it plays, then leave for the Saga.
      onCancel: () => (stage < UNLOCK_STAGE.done ? skip() : saga()),
      onScroll: (_dx, dy) => {
        if (host.alive) host.element.scroller?.scrollBy({ top: dy });
      },
      onPage: (direction) => {
        if (host.alive) host.element.scroller?.scrollBy({ top: direction * 300 });
      },
      // A, Enter and Space with nothing focused: skip while it plays, then the big button.
      primary: () => (stage < UNLOCK_STAGE.done ? "skip" : host.stops.has("continue") ? "continue" : "back"),
    }),
  };
}
