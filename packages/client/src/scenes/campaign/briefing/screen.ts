/**
 * The Briefing screen of one visit (C08): composes the next issue's between-games setup (answering any question it asks),
 * shows what happened automatically and what the player still has to decide, shows the two decks, and starts the game.
 *
 * The routed page (`mc-briefing-route`) draws `views/briefing/mc-briefing-page`, which takes one typed model and
 * raises one typed event, `mc-briefing` (`components/briefing/briefing.types.ts`). This module is the thin owner of one
 * visit: Inspect, the model (`page-model.ts`, from the state `context.ts`), compose / answer / open / edit decks
 * (`flow.ts`) and navigation. The scene (`../briefing.ts`) is only the identity.
 */
import "@mc/ui";
import "../../../views/briefing/mc-briefing-page/mc-briefing-page.js";
import { BRIEFING_EVENT, type BriefingDetail } from "../../../components/briefing/briefing.types.js";
import { currentNodeIdOf } from "../../../view/campaign-issue-pick.js";
import { balancedTogglesIn } from "../../../view/mission-guide.js";
import { issueScenarioIdOf } from "../../mission-guide/page-model.js";
import { appSession } from "../../../session.js";
import { liveWatchDefault } from "../../../platform/live-watch.js";
import { requestScreenAsync } from "../../../ui/transitions.js";
import type { CardId } from "@mc/content";
import { runPacksOf } from "../../../campaign/run-packs.js";
import { SCENES } from "../../keys.js";
import type { CampaignBriefingData } from "../routes.js";
import type { CampaignRouteStart, CampaignScreenView } from "../shared/campaign-screen-host.js";
import { FORWARD_STOPS, briefingBusy, newBriefingState } from "./context.js";
import { BriefingFlow } from "./flow.js";
import { pageModelOf } from "./page-model.js";

export function startBriefingScreen(
  start: CampaignRouteStart<"mc-briefing-page", CampaignBriefingData>,
): CampaignScreenView<"mc-briefing-page"> {
  const { scene, data, host, screen, hints } = start;
  // The toggle starts from the setting every visit, not from the last visit's tick.
  const state = newBriefingState(data, liveWatchDefault());
  const flow = new BriefingFlow(scene, state, host.scope());

  const back = (): void => {
    void host.navigate(() => requestScreenAsync(scene, SCENES.campaignRun, { runId: state.data.runId }));
  };

  const inspectCard = (cardId: string, choice?: { readonly optionId: string; readonly label: string }): void => {
    screen.launch(SCENES.inspect, {
      card: { cardId: cardId as CardId, face: { kind: "front" } },
      ...(choice ? { choice } : {}),
    });
  };

  /** The box's insert for this issue's scenario (#1678), over the page; not while the shared store is busy. */
  const openGuide = (section?: string): void => {
    const record = state.record;
    const scenarioId = record ? issueScenarioIdOf(state.definition, currentNodeIdOf(record)) : null;
    if (!record || scenarioId === null || briefingBusy(state)) return;
    const nodeId = currentNodeIdOf(record);
    // The run's own packs: the guide reads what this run plays, whatever is installed now.
    screen.launch(SCENES.missionGuide, {
      scenarioId,
      campaignId: record.campaignId as string,
      ...(nodeId ? { nodeId } : {}),
      modes: { ...record.modes, ...record.issueModes },
      log: record.shared,
      players: record.seats.length,
      ...(section === "differences" ? { section } : {}),
      toggles: balancedTogglesIn(record),
      packs: runPacksOf(record),
    });
  };

  /** What the page said (a tap, or the focus route click on a stop). */
  const heard = (detail: BriefingDetail): void => {
    // Opening: a second tap must not act.
    if (state.starting) return;
    switch (detail.type) {
      case "back":
        return back();
      case "mission-guide":
        return openGuide(detail.section);
      case "open":
        return void flow.openIssue();
      case "retry":
        return flow.retry();
      case "watch":
        state.watchable = !state.watchable;
        return host.draw();
      case "edit-decks":
        return void flow.editDecks(detail.seat);
      case "close-seat-picker":
        state.seatPicker = false;
        return host.draw();
      case "answer":
        return flow.answer(detail.picked);
      case "toggle-easier":
        return void flow.toggleEasierStart();
      case "toggle-variant":
        return void flow.toggleSetupVariant(detail.id);
      case "set-mode":
        return void flow.setIssueMode(detail.action);
      case "inspect":
        return inspectCard(detail.cardId, detail.choice);
    }
  };

  /** A card chosen in the Inspect sheet ("Take this card") goes to the call, which opens its confirm step. */
  const onInspectTake = (optionId: string): void => {
    if (host.alive) host.element.takeFromInspect(optionId);
  };

  /** The scroller that holds the focused control (the right pane's, the left column's, a call's list), else the first. */
  const scrollerNow = (): HTMLElement | null => (host.alive ? host.element.scrollerFor(host.focusedElement()) : null);
  const scrollBy = (top: number): void => {
    scrollerNow()?.scrollBy({ top });
  };

  const events = scene.game.events;
  events.on("mc-choice-toggle", onInspectTake);
  host.own(() => events.off("mc-choice-toggle", onInspectTake));
  // Inspect is this visit's overlay: it goes with the page.
  host.own(() => screen.stopOwn(SCENES.inspect));
  host.own(() => screen.stopOwn(SCENES.missionGuide));
  host.element.addEventListener(BRIEFING_EVENT, (event) => heard(event.detail));
  void flow.load();

  return {
    ready: () => state.record !== null || state.loadError !== null,
    paint: (page, leases, frame) => {
      page.model = pageModelOf({
        frame,
        state,
        leases,
        hints,
        reducedMotion: appSession().settings.reducedMotion,
        deckProblems: (record) => flow.deckProblems(record),
      });
    },
    // The page order, the watch toggle after Open; nothing behind the "which deck?" chooser can be reached.
    arrange: (keys) => {
      const open = state.seatPicker ? keys.filter((key) => key.startsWith("pick-")) : keys;
      return [...open.filter((key) => key !== "watch"), ...open.filter((key) => key === "watch")];
    },
    renderedEvent: "mc-briefing-rendered",
    hoverBlocked: () => state.seatPicker,
    focus: () => ({
      // B closes the "which deck?" chooser first, then leaves.
      onCancel: () => {
        if (state.seatPicker) {
          state.seatPicker = false;
          host.draw();
        } else back();
      },
      // No B or press while a game is being created, a deck attempt discarded or a mode saved: the shared store is busy.
      blocked: () => screen.isActive(SCENES.inspect) || screen.isActive(SCENES.missionGuide) || briefingBusy(state),
      onPage: (direction) => scrollBy(direction * 400),
      onScroll: (_dx, dy) => scrollBy(dy),
      onHomeEnd: (edge) => {
        const scroller = scrollerNow();
        if (scroller) scroller.scrollTop = edge === "home" ? 0 : scroller.scrollHeight;
      },
      // Start and A with nothing focused: the screen one forward button (Open / Confirm), never an accept or decline.
      primary: () => (state.seatPicker ? null : (FORWARD_STOPS.find((key) => host.stops.has(key)) ?? null)),
    }),
  };
}
