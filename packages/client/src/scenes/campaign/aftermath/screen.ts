/**
 * The Aftermath screen of one visit (C05/C06, docs/campaign-mode-design.md §7): folding a finished campaign game back into the
 * log. The routed page (`mc-aftermath-route`) draws what `paint` sets; this module is the thin owner the old scene was: the
 * collection picker's search worker, Inspect, the model (`page-model.ts`), the fold (`flow.ts`, which also holds the rules this
 * screen follows), the focus rules and navigation.
 *
 * The guided comic read of a page-based box is a simplified stage: the beat's region of the page, its caption and lines, the
 * fold's log tags and the step controls. The page and its camera are DOM in the page's own stage now (`comic-stage.ts`), not the
 * Phaser reader's canvas drawing, which a routed page does not show.
 */
import type { CardId } from "@mc/content";
import { campaignChoiceKey } from "@mc/engine";
import { AFTERMATH_EVENT, type AftermathEvent } from "../../../components/aftermath/aftermath.types.js";
import { t } from "../../../i18n/translate.js";
import { POOL_VERSION } from "../../../content/pool.js";
import { campaignCardsById } from "../../../content/campaign-pool.js";
import { betweenHostControls, betweenHostStarter, roomBoundRunId } from "../../../campaign/room-binding.js";
import { appSession } from "../../../session.js";
import { campaignPagePicture } from "../../../ui/campaign-chrome.js";
import { requestScreenAsync } from "../../../ui/transitions.js";
import { leaveSummaryDestination, leavesToRoomLobby } from "../../../view/campaign-aftermath-model.js";
import {
  collectionPickerAspects,
  collectionPickerRows,
  collectionPickerSearchDocumentsOf,
} from "../../../view/campaign-collection-picker-model.js";
import { comicReaderViewOf, nextComicBeat, prevComicBeat } from "../../../view/comic-reader-model.js";
import { DeckSearchClient } from "../../../view/deck-search-client.js";
import "../../../views/aftermath/mc-aftermath-page/mc-aftermath-page.js";
import { SCENES } from "../../keys.js";
import type { CampaignAftermathData } from "../routes.js";
import { PickerSearch } from "../roster/picker-search.js";
import { searchKeyOf } from "../roster/search-key.js";
import type { CampaignRouteStart, CampaignScreenView } from "../shared/campaign-screen-host.js";
import { AftermathFlow } from "./flow.js";
import { ComicStage } from "./comic-stage.js";
import { aftermathPageModelOf } from "./page-model.js";
import { aftermathRoomViewOf, type AftermathRoomView } from "./room-model.js";
import { comicUp, newAftermathState, opensLogAfterComic, type AftermathState } from "./state.js";

export function startAftermathScreen(
  start: CampaignRouteStart<"mc-aftermath-page", CampaignAftermathData>,
): CampaignScreenView<"mc-aftermath-page"> {
  const { scene, data, host, screen, hints } = start;
  // A new visit: its own worker and its own search epochs, so nothing a past visit asked can answer into this one.
  const worker = new DeckSearchClient();
  const state: AftermathState = newAftermathState(data, new PickerSearch(worker, () => host.draw()));
  /** The caret is in the picker's field: the route stands aside while someone types. */
  let typing = false;
  const stage = new ComicStage();
  let comicSeen: unknown = null;
  /** The comic page's art as the leases of the draw in flight hold it, handed to the stage once the page has settled. */
  let comicPicture: { readonly src: string | null; readonly retry?: string } | null = null;

  const comic = (): boolean => comicUp(state);
  const press = (key: string | null): void => {
    if (key !== null) host.stops.get(key)?.activate();
  };
  const scrollBy = (top: number): void => {
    if (host.alive) host.element.scroller?.scrollBy({ top });
  };

  /** The current comic beat, or null outside the comic summary. */
  const comicView = () => {
    const record = state.record;
    if (!record || !comic()) return null;
    return comicReaderViewOf(
      state.comicSteps,
      state.comicCurrent,
      record.seats.map((seat) => seat.identityCardId),
    );
  };

  /** Puts the current beat in the page's transparent stage (nothing outside the comic summary). */
  const paintComic = (): void => {
    const view = comicView();
    const element = host.alive ? host.element.comicStage : null;
    if (!view || !element) return;
    // A new read starts the camera from its own first framing.
    if (comicSeen !== state.comicSteps) {
      stage.destroy();
      comicSeen = state.comicSteps;
    }
    stage.show(element, { step: view.step, picture: comicPicture, reducedMotion: appSession().settings.reducedMotion });
  };

  /** Hands the search worker the picker's cards when the offered list changes, and re-asks the open query of the new list. */
  const syncSearchDocuments = (): void => {
    const group = state.group;
    if (!group?.collectionPick) return;
    const optionIds = group.catalog.map((option) => option.cardId as string);
    const documents = collectionPickerSearchDocumentsOf(optionIds, campaignCardsById());
    // PickerSearch hands the worker the cards only when their words changed, drops the ranking it held, and asks the open query of
    // the new list unless something newer happened first.
    state.search.documents(documents, searchKeyOf(POOL_VERSION, documents));
  };

  host.own(() => {
    stage.destroy();
    state.search.close();
    worker.destroy();
    screen.stopOwn(SCENES.inspect);
  });

  // Every async step runs on this visit's own scope: once the visit is replaced its loads are stale and its hand-overs refused.
  const scope = host.scope();
  const flow = new AftermathFlow(state, () => scope.draw(), {
    load: (key, run) => scope.load(key, run),
    go: (key, to) => scope.navigate(() => requestScreenAsync(scene, key, to)),
  });

  // A run bound to a room: its host driver (registered by the room wiring, so offline play never loads it) publishes the
  // between-scenarios state and feeds guests' checked answers into this flow. `roomBoundRunId` is set only on the room's
  // host (`boundCampaignRunOf` needs `role === "host"`), so a guest or a solo run never starts a driver. However the visit
  // ends (the lobby, the Briefing, the finale, Rewind, back to the run) guests are told the between steps are done first.
  const startBetweenHost = roomBoundRunId() === data.runId ? betweenHostStarter() : null;
  const session = startBetweenHost ? flow.betweenSession() : null;
  if (startBetweenHost && session) {
    const stop = startBetweenHost(session);
    host.own(() => {
      flow.finishBetween();
      stop();
    });
  }

  // The host's extra controls in that room (waiting lines, Answer for, Hand to, Lock): none offline, so nothing below runs there.
  const room = session ? betweenHostControls() : null;
  /** The hero the host is answering for (its player is away), the hero whose hand-over list is open, and the last refusal. */
  let answeringSeat: number | null = null;
  let handingSeat: number | null = null;
  let refusal: string | null = null;
  /** A pick, lock or answer is in flight: a second tap waits for it. */
  let working = false;
  /** The host's refusal in words: the room's own wording for why (never the driver's free text). */
  const refusedWords = (why: "stale" | "not-offered" | "illegal" | "not-yours"): string => t(`between.refused.${why}`);
  if (room) {
    host.own(
      room.onChange(() => {
        if (host.alive) host.draw();
      }),
    );
  }
  const roomView = (): AftermathRoomView | null => {
    const between = room?.state();
    if (!room || !session || !between || between.step === "done" || state.phase !== "group") return null;
    const pending = session.view().pending;
    return aftermathRoomViewOf({
      between,
      hostId: room.hostId(),
      pending,
      pendingKey: pending ? campaignChoiceKey(pending) : null,
      heroNameOf: (seat) =>
        state.seats.find((candidate) => candidate.seatNumber === seat)?.heroName ??
        t("briefing.seatFallback", { number: seat }),
      cardName: (cardId) => campaignCardsById().get(cardId)?.name ?? cardId,
      answering: answeringSeat,
      answeringDecided:
        answeringSeat !== null && (state.group?.decisions[answeringSeat]?.kind ?? "undecided") !== "undecided",
      handing: handingSeat,
      candidates: room.candidates(),
      refusal,
    });
  };

  /** A pick (or "keep none") by the host in a room: a local pick on its own hero or an away hero it answers for, or a group proposal. */
  const roomPick = (seat: number, cardId: string | null): void => {
    const between = room?.state();
    const pending = session?.view().pending;
    if (!room || !between || !pending || working) return;
    refusal = null;
    if (pending.chooser !== "eachSeat") {
      flow.pick(seat, cardId);
      const verdict = room.propose(campaignChoiceKey(pending), cardId === null ? [] : [cardId]);
      if (!verdict.ok) refusal = refusedWords(verdict.refused);
      return host.draw();
    }
    // The host's own heroes, and an away hero it is answering for, take a local pick that the bar then confirms.
    const holder = between.seats.find((candidate) => candidate.seatNumber === seat)?.holder;
    if (holder === room.hostId() || answeringSeat === seat) flow.pick(seat, cardId);
  };

  /** The bar's press in a room: Lock for a group question, the away hero's answer, else the one hero's confirm (never the batch). */
  const roomCommit = async (): Promise<void> => {
    if (working) return;
    const view = roomView();
    refusal = null;
    if (view?.lockKey != null && room) {
      working = true;
      try {
        const verdict = await room.lock(view.lockKey);
        if (!verdict.ok) refusal = refusedWords(verdict.refused);
      } finally {
        working = false;
      }
      return host.draw();
    }
    const seat = view?.bar.answer;
    if (seat !== undefined && room) {
      const between = room.state();
      const prompt = between?.prompts.find((candidate) => candidate.seatNumber === seat && candidate.picked === null);
      const decision = state.group?.decisions[seat];
      if (!prompt || !decision || decision.kind === "undecided") return;
      working = true;
      try {
        const verdict = await room.submitAsHost({
          kind: "campaign-answer",
          seat: prompt.seat,
          key: prompt.key,
          picked: decision.kind === "picked" ? [decision.cardId as string] : [],
        });
        if (verdict.ok) answeringSeat = null;
        else refusal = refusedWords(verdict.refused);
      } finally {
        working = false;
      }
      return host.draw();
    }
    return flow.confirmSeat();
  };

  /** Off the comic, however the player asks: what the issue logged first, when there is any, then on. */
  const leaveComic = (): void => {
    if (!comic() || !opensLogAfterComic(state)) return leaveToNext();
    state.comicRead = true;
    host.draw();
  };

  /** "On to issue #N ▸" (or the finale, past the last issue). */
  const leaveToNext = (): void => {
    const record = state.record;
    if (!record || state.busy) return;
    // A room bound to this run: the host lands back in the room's lobby, not at the next Briefing.
    if (leavesToRoomLobby(roomBoundRunId(), record.id, record.status)) {
      void host.navigate(() => requestScreenAsync(scene, SCENES.roomLobby));
      return;
    }
    const finale = leaveSummaryDestination(record.status) === "finale";
    void host.navigate(() =>
      requestScreenAsync(scene, finale ? SCENES.campaignFinale : SCENES.campaignOpener, { runId: record.id }),
    );
  };
  const leaveToRun = (): void => {
    void host.navigate(() => requestScreenAsync(scene, SCENES.campaignRun, { runId: state.data.runId }));
  };

  /** Y: the card in full. */
  const inspectCard = (cardId: string): void => {
    screen.launch(SCENES.inspect, { card: { cardId: cardId as CardId, face: { kind: "front" } } });
  };

  /** LB / RB on the collection picker: the previous or next aspect chip. */
  const stepAspect = (direction: 1 | -1): void => {
    const group = state.group;
    if (!group?.collectionPick) return;
    const rows = collectionPickerRows(
      group.catalog.map((option) => option.cardId as string),
      campaignCardsById(),
    );
    const keys = ["picker-aspect:all", ...collectionPickerAspects(rows).map((aspect) => `picker-aspect:${aspect}`)];
    const at = Math.max(0, keys.indexOf(`picker-aspect:${state.pickerAspect ?? "all"}`));
    press(keys[Math.min(keys.length - 1, Math.max(0, at + direction))] ?? null);
  };

  /** The one forward button of what is on screen right now: Next, Next issue, or Confirm. */
  const primaryKey = (): string | null => {
    const { phase } = state;
    if (phase === "error" || phase === "loading") return null;
    if (comic()) return "next";
    if (phase === "summary") return "next-issue";
    return "commit";
  };

  /** What the page said (a tap, or the focus route's click on a stop). */
  const heard = (detail: AftermathEvent): void => {
    // A fold in flight: a second tap must not act (a hold may still read a card).
    if (state.busy && detail.type !== "inspect") return;
    switch (detail.type) {
      case "pick":
        return room ? roomPick(detail.seat, detail.cardId) : flow.pick(detail.seat, detail.cardId);
      case "decline":
        return room ? roomPick(detail.seat, null) : flow.pick(detail.seat, null);
      case "commit":
        if (room) return void roomCommit();
        return void (state.group?.dealtPerSeat || state.group?.collectionPick ? flow.confirmSeat() : flow.commit());
      case "room-answer":
        answeringSeat = answeringSeat === detail.seat ? null : detail.seat;
        handingSeat = null;
        refusal = null;
        return host.draw();
      case "room-hand":
        handingSeat = handingSeat === detail.seat ? null : detail.seat;
        answeringSeat = null;
        return host.draw();
      case "room-give":
        room?.handTo(detail.seat, detail.participant);
        handingSeat = null;
        return host.draw();
      case "next":
        // A tap while the camera is still settling skips ahead first, as the Phaser reader always did.
        if (comic() && stage.isSettling()) return stage.skipAhead();
        // The last beat turns to what the issue logged first; the button there goes on.
        return leaveComic();
      case "comic":
        if (stage.isSettling()) return stage.skipAhead();
        state.comicCurrent =
          detail.step === "next"
            ? nextComicBeat(state.comicCurrent, state.comicSteps.length)
            : prevComicBeat(state.comicCurrent);
        return host.draw();
      case "aspect":
        state.pickerAspect = detail.aspect === "all" ? null : (detail.aspect as AftermathState["pickerAspect"]);
        return host.draw();
      case "search":
        state.search.setQuery(detail.value);
        return host.draw();
      case "inspect":
        return inspectCard(detail.cardId);
      case "retry":
        return void flow.retry();
      case "back":
        return leaveToRun();
    }
  };

  host.element.addEventListener(AFTERMATH_EVENT, (event) => heard(event.detail));
  host.element.addEventListener("mc-search-focus", (event) => {
    typing = event.detail.focused;
  });
  // Folding replays the finished game, which takes a phone a moment: the page says so rather than leave the screen black.
  void flow.load();

  return {
    paint: (page, leases, frame) => {
      syncSearchDocuments();
      page.model = aftermathPageModelOf({ frame, state, leases, glyph: hints.glyph("open"), room: roomView() });
      const view = comicView();
      comicPicture = view
        ? leases.image(campaignPagePicture(state.record?.campaignId as string, view.step.page.file))
        : null;
      // Once the page has settled, the reader draws into its stage.
      void host.after(paintComic);
    },
    renderedEvent: "mc-aftermath-rendered",
    hoverBlocked: () => typing,
    focus: () => ({
      blocked: () => screen.isActive(SCENES.inspect) || typing || state.busy,
      // The guided read is skippable (B, Start and View leave it for the next stop); a question still open is not. Elsewhere B just
      // drops focus, as it did before (a question still open cannot be backed out of).
      onCancel: () => (comic() ? leaveComic() : host.route.focusKey(null)),
      onView: () => (comic() ? leaveComic() : undefined),
      onPause: () => (comic() ? leaveComic() : press(primaryKey())),
      primary: () => primaryKey(),
      // The collection picker: LB / RB step the aspect chips; the stick and the page keys scroll.
      onTab: (direction) => stepAspect(direction),
      onScroll: (_dx, dy) => scrollBy(dy),
      onPage: (direction) => scrollBy(direction * (host.element.scroller?.clientHeight ?? 0) * 0.85),
      onHomeEnd: (edge) => {
        const scroller = host.element.scroller;
        if (scroller) scroller.scrollTop = edge === "home" ? 0 : scroller.scrollHeight;
      },
    }),
  };
}
