/**
 * The Dossier screen of one visit (C10): the load of the run (latest wins; an unfolded finished game is sent on to its Aftermath),
 * the page's `mc-dossier` presses, the focus rules and the navigation. The routed page (`mc-dossier-route`) draws what `paint`
 * sets; the scene is only its identity.
 */
import "../../../views/dossier/mc-dossier-page/mc-dossier-page.js";
import { DOSSIER_EVENT, type DossierEvent } from "../../../components/dossier/dossier.types.js";
import { t } from "../../../i18n/translate.js";
import { heroFaceDisplayName } from "../../../view/hero-names.js";
import { campaignCardsById } from "../../../content/campaign-pool.js";
import { storyFor } from "../../../campaign/story.js";
import { appSession, campaignService } from "../../../session.js";
import { requestScreenAsync } from "../../../ui/transitions.js";
import { dossierSeen, rememberDossierSeen } from "../../../platform/dossier-seen.js";
import { dossierFreshOf } from "../../../view/campaign-dossier-fresh.js";
import { campaignDossierLog, campaignDossierOverview } from "../../../view/campaign-dossier-model.js";
import { campaignRecordCanHost } from "../../../view/campaign-list-model.js";
import { campaignRunModel, lostAtLineOf } from "../../../view/campaign-run-model.js";
import { SCENES } from "../../keys.js";
import type { CampaignDossierData, CampaignReturn, DossierTab } from "../routes.js";
import type { CampaignRouteStart, CampaignScreenView } from "../shared/campaign-screen-host.js";
import { routeUnfoldedGame } from "../unfolded-game-route.js";
import { heroSwitchOfferOf } from "../../../campaign/hero-switch.js";
import { dossierPageModelOf } from "./page-model.js";
import { readRoomCopy, readRun } from "./read-run.js";
import { isOnlineCopy } from "../../../campaign/campaign-stamp.js";
import { recordOfCopy } from "../../../view/room-campaign-model.js";
import { newDossierState, TABS, tabsOf, type LoadedDossier } from "./state.js";

const cardName = (id: string): string => campaignCardsById().get(id)?.name ?? id;
const cardTypeOf = (name: string): { readonly type: string } | undefined => {
  for (const card of campaignCardsById().values()) if (card.name === name) return { type: card.type };
  return undefined;
};
const heroNameOf = (identityCardId: string): string => {
  const card = campaignCardsById().get(identityCardId);
  return card && card.type === "hero_identity" ? heroFaceDisplayName(card) : identityCardId;
};

type Fetched =
  | { readonly kind: "notFound" }
  | { readonly kind: "routed" }
  | { readonly kind: "refused" }
  | { readonly kind: "loaded"; readonly loaded: LoadedDossier };

export function startDossierScreen(
  start: CampaignRouteStart<"mc-dossier-page", CampaignDossierData>,
): CampaignScreenView<"mc-dossier-page"> {
  const { scene, data, host, screen, hints } = start;
  const state = newDossierState(data);

  /** Reads the record (and sends an unfolded finished game on to its Aftermath), then builds what the screen shows. */
  const fetch = async (signal: AbortSignal): Promise<Fetched> => {
    const service = campaignService();
    const read = data.fromRoom
      ? // A guest reads the room's copy: loaded here only, so a game that never joins a room never loads the room code.
        readRoomCopy((await import("../../../platform/room.js")).roomState().campaignCopy, data.runId, recordOfCopy)
      : await readRun(
          {
            load: (runId) => service.load(runId),
            // A stored online copy has no game of its own to recover (a guest's saves carry no run).
            route: (found, own) =>
              isOnlineCopy(found)
                ? Promise.resolve({ kind: "none" as const })
                : routeUnfoldedGame(scene, found, {
                    alive: () => host.alive && !own.aborted,
                    navigate: (go) => host.navigate(go),
                    signal: own,
                  }),
          },
          data.runId,
          signal,
        );
    if (signal.aborted) return { kind: "routed" };
    if (read.kind !== "record") return read;
    const { record } = read;
    const definition = service.definitionFor(record);
    const withMeta = { ...record, name: record.name, box: record.box };
    const story = storyFor(record.campaignId as string);
    const firstPlayerSeat = record.seats.find((seat) => seat.seatNumber === 1) ?? record.seats[0];
    const firstPlayerName = firstPlayerSeat ? heroNameOf(firstPlayerSeat.identityCardId as string) : undefined;
    const overview = campaignDossierOverview(
      withMeta,
      definition,
      heroNameOf,
      cardName,
      cardTypeOf,
      story?.poolCopy,
      firstPlayerName,
    );
    const log = campaignDossierLog(record, definition, cardName, heroNameOf);
    const run = campaignRunModel(withMeta, definition, story, cardName);
    // "After issue #N" names the *last finished* issue, not the current/next one `run.issueNumber` tracks: the highest
    // 1-based position among nodes marked `completed`, in the definition's own printed order. Null on a fresh run.
    const completed = definition.graph.nodes
      .map((node, index) => (record.position.resolved[node.id] === "completed" ? index + 1 : null))
      .filter((n): n is number => n !== null);
    const seatNumbers = record.seats.map((seat) => seat.seatNumber);
    const fresh = dossierFreshOf(record, log, {
      cardType: (id) => campaignCardsById().get(id)?.type,
      poolHelps: (fieldId) => overview.pool?.cards.find((card) => card.fieldId === fieldId)?.helps,
    });
    const loaded: LoadedDossier = {
      campaignName: record.name,
      box: record.box,
      campaignId: record.campaignId as string,
      issueNumber: run.issueNumber,
      totalIssues: run.totalIssues,
      lastCompletedNumber: completed.length > 0 ? Math.max(...completed) : null,
      lostLine: lostAtLineOf(
        record,
        definition.graph.nodes.map((node) => node.id),
      ),
      finishedRun: record.status !== "active",
      canHost: campaignRecordCanHost(record, definition),
      overview,
      log,
      issues: run.issues,
      seatNumbers,
      record,
      copy:
        record.online?.role === "copy"
          ? { hostName: record.online.hostName ?? null, seatNumber: record.online.seatNumber ?? null }
          : null,
      definition,
      fresh,
      unseen: new Set(fresh ? TABS.filter((tab) => dossierSeen(record.id, tab) < fresh.attempts) : []),
      heroes: new Map(),
    };
    return { kind: "loaded", loaded };
  };

  /** The tab on screen has shown the last issue's changes: the next visit no longer marks them there. */
  const noteSeen = (): void => {
    const fresh = state.loaded?.fresh;
    if (fresh) rememberDossierSeen(state.loaded!.record.id, state.tab, fresh.attempts);
  };

  /**
   * Loads the run under the host's visit-scoped `load` (the newest request wins; a visit that ended, or a Retry that superseded it,
   * reads nothing). The request's own signal goes to the unfolded-game resume, so a superseded request never resumes a game.
   */
  const load = async (): Promise<void> => {
    state.status = "loading";
    host.draw();
    const outcome = await host.load("run", fetch);
    if (outcome.status === "stale") return;
    if (outcome.status === "error") {
      // A failed load says so and offers Retry (and Back, in the bar): never a blank or a stuck screen.
      state.status = "error";
      host.draw();
      return;
    }
    const result = outcome.value;
    if (result.kind === "routed") return;
    if (result.kind === "refused" || result.kind === "notFound") {
      state.status = result.kind;
      host.draw();
      return;
    }
    appSession().music?.playInterlude(result.loaded.campaignId);
    state.loaded = result.loaded;
    // Opened by some other way than the Saga's row, a copy is still read-only: no Issues tab, no edit.
    if (result.loaded.copy && !state.data.copy) {
      state.data = { ...state.data, copy: true };
      if (state.tab === "issues") state.tab = "overview";
    }
    if (!result.loaded.seatNumbers.includes(state.seatNumber)) state.seatNumber = result.loaded.seatNumbers[0] ?? 1;
    noteSeen();
    host.draw();
  };

  /** The one way out of this screen: the host's requested-then-committed hand-over (a refused one gives the screen back). */
  const go = (key: (typeof SCENES)[keyof typeof SCENES], to?: object): void => {
    void host.navigate(() => requestScreenAsync(scene, key, to));
  };

  const back = (): void => {
    // A read of the room's copy goes back to the room's lobby (the room stays joined).
    if (data.fromRoom) return go(SCENES.roomLobby);
    // A stored online copy is listed on the Saga, not on a cover.
    if (state.data.copy || state.loaded?.copy) return go(SCENES.campaignSaga);
    if (data.returnTo) return go(data.returnTo.key, data.returnTo.data);
    // The cover of *this* run: without `runId` it is a fresh volume's cover ("Sign the roster"). A run that never loaded has no box
    // to show a cover for, so it goes back to the shelf.
    const campaignId = state.loaded?.campaignId;
    if (!campaignId) go(SCENES.campaignSaga);
    else go(SCENES.campaignCover, { campaignId, runId: state.data.runId });
  };

  const setTab = (tab: DossierTab): void => {
    if (tab === state.tab) return;
    state.tab = tab;
    noteSeen();
    host.draw();
    // The tabs share one scroller: a tab opens at its top, not wherever the last one was left.
    void host.after(() => {
      const scroller = host.element.scroller;
      if (scroller) scroller.scrollTop = 0;
    });
  };

  /** This seat's Heroes tab, with the way back this page was opened with. */
  const heroesTab = (seatNumber: number): CampaignReturn => {
    const { runId } = state.data;
    const { returnTo } = data;
    return {
      key: SCENES.campaignDossier,
      data: { runId, tab: "heroes", seatNumber, ...(returnTo ? { returnTo } : {}) } satisfies CampaignDossierData,
    };
  };

  /** "EDIT <HERO>'S DECK" → the deck editor, returning to this seat's Heroes tab. */
  const editDeck = (): void => {
    const { runId } = state.data;
    const seatNumber = state.seatNumber;
    go(SCENES.campaignDeckEdit, {
      runId,
      seatNumber,
      returnTo: heroesTab(seatNumber),
    });
  };

  /** "SWITCH TO <HERO>" → the deck builder for the new hero; saving it makes the switch (`CampaignService.switchSeatHero`). */
  const switchHero = (): void => {
    const { runId } = state.data;
    const seatNumber = state.seatNumber;
    const offer = heroSwitchOfferOf(state.loaded, seatNumber);
    if (!offer) return;
    go(SCENES.campaignDeckEdit, {
      runId,
      seatNumber,
      switchTo: offer.identityCardId,
      returnTo: heroesTab(seatNumber),
    });
  };

  /**
   * "CONTINUE ONLINE": opens Play online as a host and binds this run to the room it opens (`OnlineFlow`, then
   * `hostCampaignRun`, which promotes the copy once the room is bound). A pack the copy needs that is not installed here is said
   * first, so the player is not sent to a room that would refuse the run. The room code loads only on this press.
   */
  const continueOnline = async (): Promise<void> => {
    const loaded = state.loaded;
    if (!loaded?.copy || loaded.finishedRun || !loaded.canHost) return;
    const { campaignRoomMods } = await import("../../../live/campaign-room.js");
    const { missingCampaignMods } = await import("../../../live/campaign-room-host.js");
    const { loadedPacks } = await import("../../../packs/pack-registry.js");
    if (!host.alive) return;
    if (missingCampaignMods(campaignRoomMods(loaded.record), loadedPacks()).length > 0) {
      state.notice = t("room.campaign.fail.mods");
      host.draw();
      return;
    }
    // Sync kept this copy against the player's own run on another of their devices: it cannot be hosted (the bind says the same).
    if (loaded.record.online?.role === "copy" && loaded.record.online.cloudRun !== undefined) {
      state.notice = t("room.campaign.fail.cloud-run");
      host.draw();
      return;
    }
    state.notice = null;
    go(SCENES.online, { intent: "host", hostRun: state.data.runId });
  };

  /** A read of the room's copy or a stored online copy: nothing here edits or opens an issue. */
  const readOnly = (): boolean => data.fromRoom === true || state.data.copy === true;

  /** What the page said (a tap, or the focus route's click on a stop). */
  const heard = (detail: DossierEvent): void => {
    switch (detail.type) {
      case "back":
        return back();
      case "retry":
        return void load();
      case "tab":
        return setTab(detail.tab as DossierTab);
      case "seat":
        state.seatNumber = detail.seat;
        return host.draw();
      case "continue-online":
        return void continueOnline();
      case "edit-deck":
        return readOnly() ? undefined : editDeck();
      case "switch-hero":
        return readOnly() ? undefined : switchHero();
      case "issue":
        return readOnly() ? undefined : go(SCENES.campaignIssue, { runId: state.data.runId, nodeId: detail.nodeId });
    }
  };

  /** The scroller that holds the focused control (the Heroes tab's columns scroll on their own), else the page's one. */
  const scrollerNow = (): HTMLElement | null => (host.alive ? host.element.scrollerFor(host.focusedElement()) : null);
  const scrollBy = (top: number): void => {
    scrollerNow()?.scrollBy({ top });
  };

  host.element.addEventListener(DOSSIER_EVENT, (event) => heard(event.detail));
  void load();

  return {
    renderedEvent: "mc-dossier-rendered",
    paint: (page, leases, frame) => {
      page.model = dossierPageModelOf({
        frame,
        state,
        leases,
        glyphs: { back: hints.glyph("back"), edit: hints.glyph("open") },
      });
    },
    focus: () => ({
      onCancel: back,
      blocked: () => screen.isActive(SCENES.inspect),
      // LB / RB (and the zone keys) step the tabs, wrapping at the ends.
      onTab: (direction) => {
        const tabs = tabsOf(state);
        const at = tabs.indexOf(state.tab);
        const next = tabs[(at + direction + tabs.length) % tabs.length];
        if (next && state.loaded) setTab(next);
      },
      // The right stick, Page Up / Down and Home / End scroll whichever column holds the focus.
      onScroll: (_dx, dy) => scrollBy(dy),
      onPage: (direction) => scrollBy(direction * (scrollerNow()?.clientHeight ?? 0) * 0.85),
      onHomeEnd: (edge) => {
        const scroller = scrollerNow();
        if (scroller) scroller.scrollTop = edge === "home" ? 0 : scroller.scrollHeight;
      },
      // Start and A with nothing focused: the Heroes tab's one action.
      primary: () =>
        host.stops.has("continue-online") ? "continue-online" : host.stops.has("edit-deck") ? "edit-deck" : null,
    }),
  };
}
