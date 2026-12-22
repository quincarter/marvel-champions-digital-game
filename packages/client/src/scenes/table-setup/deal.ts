/** "Deal it out": starts the engine on the draft, then routes to the deal (or the scenario's intro), or back to a fix. */
import { t } from "../../i18n/translate.js";
import { switchedOffCardsHeldBy } from "../../packs/game-packs.js";
import { currentScenarios } from "../../content/pool.js";
import { appSession } from "../../session.js";
import { tableRulesOf } from "../../settings.js";
import { noteDeckFeat } from "../../progression/deck-feats.js";
import { refreshUnlocks } from "../../progression/progression.js";
import { introPictureFor } from "../../art/intro-picture.js";
import { ART_CATALOG, introArtFor } from "../../art/scenario-art.js";
import { scenarioIntroFor } from "../../campaign/scenario-intros.js";
import { keepRoomDraft, roomSetupActive } from "../../view/room-table-setup.js";
import { corePlayerForSeat } from "../../view/deck-seat.js";
import { toSessionConfig, type SetupDraft } from "../../view/setup-draft.js";
import { parseSeed } from "../../view/seed.js";
import type { DeckOption } from "../../view/deck-list-model.js";
import type { ScreenHost } from "../../services/screen-host.js";
import { SCENES } from "../keys.js";
import type { DecksSceneData } from "../decks.js";
import type { ScenarioIntroData } from "../scenario-intro.js";
import type { CampaignOpenerData } from "../campaign/routes.js";
import { packScenarioOpenerIn } from "../../campaign/pack-campaigns.js";
import { loadedPacks } from "../../packs/pack-registry.js";

/** What dealing needs of the screen. */
export interface DealHost {
  /** The screen, bound to its visit: once it is left, dealing goes nowhere. */
  readonly screen: ScreenHost;
  /**
   * The visit's signal: an open still queued behind another (SessionStore.start) gives up when the visit ends, so a deal
   * the player left never reaches the host to make or replace the game.
   */
  readonly signal: AbortSignal;
  readonly draft: SetupDraft;
  readonly seedText: string;
  readonly players: readonly ReturnType<typeof corePlayerForSeat>[];
  readonly deckOptions: readonly DeckOption[];
  readonly watchable: boolean;
  readonly blocked: string | null;
  /** Set while dealing (the Deal button dims, Back waits); false when it failed. */
  readonly working: (on: boolean) => void;
  readonly leaving: () => void;
  readonly stopRedraw: () => void;
  readonly status: (text: string) => void;
}

export async function dealIt(h: DealHost): Promise<void> {
  if (h.blocked !== null) return;
  if (parseSeed(h.seedText) === null) return h.status("seed");
  if (roomSetupActive()) {
    // Room mode (#880): the draft is kept (it names no heroes: every player brings their own deck) and the lobby returns.
    keepRoomDraft(h.draft);
    h.leaving();
    h.stopRedraw();
    h.screen.leave(SCENES.roomLobby);
    return;
  }
  h.working(true);
  const { store } = appSession();
  const config = toSessionConfig(
    h.draft,
    h.players,
    currentScenarios().find((s) => (s.id as string) === h.draft.scenarioId),
    tableRulesOf(appSession().settings),
  );
  let opened: boolean;
  try {
    opened = await store.start(h.watchable ? { ...config, watchable: true } : config, { signal: h.signal });
  } catch (cause) {
    // The open itself rejected (its device sync, say) before any game was made: the screen stays and can deal again. A
    // visit that has ended has nothing to recover.
    if (!h.screen.alive()) return;
    h.working(false);
    // The cause is logged, not shown: its text is technical and in English only.
    console.error("[mc] the game could not be opened:", cause);
    h.status("setup failed");
    return;
  }
  // The screen was left while the game was being made: nothing here is on screen any more.
  if (!h.screen.alive()) return;
  // This deal never reached the host (a newer open superseded it): the game the store holds is not this one, so nothing is
  // read from it, no feat is noted and the screen stays, ready to deal again.
  if (!opened) {
    h.working(false);
    return;
  }
  if (store.state.status === "failed") {
    h.working(false);
    const problem = store.state.setupError;
    if (problem?.code === "illegal_deck") {
      const seat = problem.illegalDecks[0];
      h.stopRedraw();
      h.screen.leave(SCENES.decks, {
        focusDeckId: (seat ? h.draft.seats[seat.seatIndex] : undefined) ?? null,
        message:
          (seat?.problems[0]?.message ?? store.state.error ?? t("decks.stats.notLegal")) +
          // A seat that lost switched-off cards (#1443) says why its deck is short.
          (seat && h.players[seat.seatIndex] && switchedOffCardsHeldBy(h.players[seat.seatIndex]!).length > 0
            ? ` ${t("tableSetup.switchedOffReason")}`
            : ""),
      } satisfies DecksSceneData);
      return;
    }
    h.status(store.state.error ?? "setup failed");
    return;
  }
  // A game dealt with a deck the player built (achievements).
  const seated = new Set(h.draft.seats);
  if (
    h.deckOptions.some((o) => seated.has(o.deck.id as string) && o.deck.source.kind === "userBuilt") &&
    noteDeckFeat("playedBuilt")
  )
    void refreshUnlocks().catch(() => false);
  h.stopRedraw();
  // "Deal it out" goes through the setup deal and mulligan screen, never straight to the Board. A scenario with a one-off
  // intro (`campaign/scenario-intros.ts`) and its artboard reads that first; the intro hands off to the deal itself.
  const scenarioId = h.draft.scenarioId;
  const intro = scenarioIntroFor(scenarioId);
  // Only a scenario with an artboard of its own opens with its intro, and only once the picture the intro is read over
  // can be drawn: an installed app may not have that art pack yet (#1486).
  if (intro && introArtFor(ART_CATALOG, scenarioId) && introPictureFor(intro)) {
    h.screen.leave(SCENES.scenarioIntro, { scenarioId } satisfies ScenarioIntroData);
    return;
  }
  // A pack scenario an installed pack campaign tells as an issue reads that issue's comic pages first (#1276).
  const opener = packScenarioOpenerIn(loadedPacks(), scenarioId);
  if (opener) {
    h.screen.leave(SCENES.campaignOpener, {
      ...opener,
      returnTo: { key: SCENES.setupDeal },
      installedStory: true,
    } satisfies CampaignOpenerData);
    return;
  }
  h.screen.leave(SCENES.setupDeal);
}
