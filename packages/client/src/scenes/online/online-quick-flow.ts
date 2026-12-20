/**
 * What Play online does for Quick match (#1599): the panel's picks, the search for a seat (`quick-match.ts`) and, when no
 * open room fits, the offer to host one with the same picks. Nothing here starts until "Find a seat" is pressed, and
 * nothing touches single player. The flow that owns the page passes in the few things it shares: the name, the offline
 * words, and where a seated or hosting player goes next.
 */
import { languageNow, t } from "../../i18n/translate.js";
import { cutOffFrom } from "../../live/own-network.js";
import { liveServers, liveServerUrl } from "../../platform/live-servers.js";
import { matchCandidates, matchDeps } from "../../platform/live-match.js";
import { thisRoomBuild } from "../../platform/room-build.js";
import { rememberRoom } from "../../platform/recent-rooms.js";
import { saveQuickPicks } from "../../platform/quick-match-picks.js";
import { joinRoom, leaveRoom, onRoomState, requestSeat } from "../../platform/room.js";
import type { ScreenHost } from "../../services/screen-host.js";
import type { OnlineStore } from "../../shared/stores/online.store.js";
import type { OnlineEventDetail } from "../../components/online/shared/online-events.types.js";
import type { LiveListEntry } from "../../view/online-model.js";
import { pickOf, picksSentence } from "./quick-picks.js";
import { currentLiveHidden } from "./online-hidden.js";
import {
  runQuickMatch,
  seatInRoom,
  type QuickDeps,
  type QuickPicks,
  type QuickRun,
  type SeatDeps,
  type SeatTry,
} from "./quick-match.js";

export interface QuickFlowDeps {
  readonly store: OnlineStore;
  readonly host: ScreenHost;
  readonly alive: () => boolean;
  /** Needs a name first: asks for one, then runs `then`. */
  readonly withName: (then: () => void) => void;
  /** The player has a seat in `room`: on to its lobby. */
  readonly seated: (room: LiveListEntry) => void;
  /** A yes/no box over the page (Phaser's own, loaded when first asked). */
  readonly confirm: (title: string, body: string, yes: string, run: () => void) => void;
  /** The player said yes to hosting a room with these picks. */
  readonly hostWith: (picks: QuickPicks) => void;
  /** Overrides for the tests: the search's two seams and the room session. */
  readonly search?: QuickDeps;
  readonly seat?: SeatDeps;
}

/** The room session's own parts, read when a search runs (not at import: the tests of other screens mock the session). */
const realSeat = (): SeatDeps => ({
  join: (code, server) => void joinRoom(code, undefined, server),
  onState: onRoomState,
  requestSeat,
  leave: () => leaveRoom(),
  setTimer: (run, ms) => setTimeout(run, ms),
  clearTimer: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
});

/** Offline, or no listed server to ask: Quick match needs the internet. */
export const quickOffline = (): boolean =>
  liveServers().every((server) => {
    const url = liveServerUrl(server);
    return !url || cutOffFrom(url);
  });

export class QuickFlow {
  readonly #d: QuickFlowDeps;
  #run: QuickRun | null = null;
  #seat: SeatTry | null = null;

  constructor(deps: QuickFlowDeps) {
    this.#d = deps;
  }

  /** The panel's events; false for any other. */
  heard(detail: OnlineEventDetail): boolean {
    const { store } = this.#d;
    switch (detail.type) {
      case "quick-open":
        if (store.busy) return true;
        store.quickOpen = !store.quickOpen;
        store.message = null;
        break;
      case "quick-query":
        store.quickQuery = detail.text;
        break;
      case "quick-pick":
        if (store.busy) return true;
        store.quick = pickOf(store.quick, detail.pick, detail.value);
        break;
      case "quick-go":
        this.#go();
        return true;
      case "quick-cancel":
        this.cancel();
        break;
      default:
        return false;
    }
    store.changed();
    return true;
  }

  /** Stops the search and any room being tried (Back and Cancel). */
  cancel(): void {
    this.#run?.cancel();
    this.#seat?.cancel();
    this.#run = this.#seat = null;
    // The settle below ignores a cancelled run, so the page's "Looking for a seat" is cleared here.
    if (this.#d.store.busy === "quick") {
      this.#d.store.busy = null;
      this.#d.store.changed();
    }
  }

  #go(): void {
    const { store } = this.#d;
    if (store.busy) return;
    if (quickOffline()) {
      store.message = t("online.quickOffline");
      store.changed();
      return;
    }
    saveQuickPicks(store.quick);
    this.#d.withName(() => {
      if (store.busy) return;
      const picks = store.quick;
      store.busy = "quick";
      store.message = null;
      store.changed();
      const run = runQuickMatch(this.#search(), picks);
      this.#run = run;
      void run.done.then((answer) => {
        if (this.#run !== run || !this.#d.alive()) return;
        this.#run = this.#seat = null;
        store.busy = null;
        if (answer.result === "seated") {
          store.changed();
          this.#d.seated(answer.room);
        } else if (answer.result === "none") {
          store.changed();
          this.#offerHost(picks);
        } else store.changed();
      });
    });
  }

  #search(): QuickDeps {
    if (this.#d.search) return this.#d.search;
    const matching = matchDeps((rooms) => currentLiveHidden(rooms));
    return {
      candidates: (ask) => matchCandidates({ ...ask, lang: languageNow(), build: thisRoomBuild() }, matching),
      tryRoom: async (room) => {
        const attempt = seatInRoom(room.code, liveServerUrl(room.server), this.#d.seat ?? realSeat());
        this.#seat = attempt;
        const result = await attempt.done;
        if (result === "seated") rememberRoom(room.code, "guest", Date.now(), liveServerUrl(room.server));
        return result;
      },
    };
  }

  /** Nothing fit: "No open room fits. Host one with these picks?" */
  #offerHost(picks: QuickPicks): void {
    this.#d.confirm(
      t("online.quickNone.title"),
      t(
        picks.scenario === null && picks.difficulty !== null
          ? "online.quickNone.bodyNoScenario"
          : "online.quickNone.body",
        { picks: picksSentence(picks) },
      ),
      t("online.quickNone.host"),
      () => this.#d.hostWith(picks),
    );
  }
}
