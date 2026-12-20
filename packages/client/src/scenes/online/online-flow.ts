/**
 * What Play online does when the player presses something: host, join (a typed code, a "Live now" row or a `#join=` link),
 * rejoin after a reload, change the name, continue a closed room's game in single player and back out. It holds nothing but
 * the screen's decisions (`shared/stores/online.store.ts`) and talks to the room (`platform/room.ts`); the routed page
 * (`views/online/mc-online-route`) draws the store and hands every press here. Nothing online starts, no worker and no
 * connection, until Host or Join is pressed.
 */
import { t } from "../../i18n/translate.js";
import { OFFICIAL_SERVER } from "../../live/link-server.js";
import { onOwnNetwork, cutOffFrom } from "../../live/own-network.js";
import { followLanHost, startLanHost } from "../../platform/lan.js";
import { canHostLan } from "../../platform/lan-support.js";
import { liveServerUrl, setMixLiveServers } from "../../platform/live-servers.js";
import {
  hideLiveHost,
  hideLiveRoom,
  onSelfHostedServer,
  showLiveHost,
  showLiveRoom,
} from "../../platform/live-hidden.js";
import { currentLiveHidden, liveServerHost } from "./online-hidden.js";
import { openExternal } from "../../platform/platform.js";
import { DEFAULT_LIVE_FILTERS } from "../../view/live-filters.js";
import { roomReportUrl } from "../../view/room-report.js";
import { forgetRoom, isHostedRoom, keepHostedRoom, rememberRoom, roomIsOver } from "../../platform/recent-rooms.js";
import { clearRoomAddress, roomAddressHost, roomAddressServer } from "../../platform/room-address.js";
import { hostRoom, joinRoom, leaveRoom, onlineName, onRoomState, rejoinRoom, roomState } from "../../platform/room.js";
import { onPasswordDeclined } from "../../platform/room-password.js";
import { leaveSeatGame } from "../../platform/seat-play.js";
import { parseJoinTarget } from "../../live/room-socket.js";
import { setGuideRunLevelOverride } from "../../guide/guide-store.js";
import { lanServerAt, roomServerSetting, roomServiceUrl } from "../../platform/room-server.js";
import { isVisitEnded, type RouteVisit } from "../../router/route-visit.js";
import type { ScreenHost } from "../../services/screen-host.js";
import { syncServiceUrl } from "../../save-data/transfer-config.js";
import { appSession } from "../../session.js";
import type { OnlineStore } from "../../shared/stores/online.store.js";
import { joinLinkFromInput, tidyJoinInput } from "../../view/room-join-input.js";
import { problemWords, wordsText } from "../../view/room-lobby-model.js";
import type { OnlineEventDetail } from "../../components/online/shared/online-events.types.js";
import { SCENES } from "../keys.js";
import type { OnlineNameData } from "../online-name.js";
import type { RoomServerAsk, RoomServerData } from "../room-server.js";
import type { RejoinData } from "../rejoin.js";
import { HostGameResume } from "./online-host-game.js";
import { applyQuickHostPicks } from "./online-quick-host.js";
import { QuickFlow } from "./online-quick-flow.js";
import type { QuickPicks } from "./quick-match.js";
import type { LiveListEntry } from "../../view/online-model.js";
import { isOfficialRoomServer, listingDeps } from "../room-lobby/lobby-listing.js";
import { serverPassVia } from "../../sync/server-pass.js";
import type { AccountSceneData } from "../account.js";
import type { RoomLobbyData } from "../room-lobby/lobby-screen.js";
import type { BindFailure } from "../room-lobby/lobby-state.js";

export interface OnlineFlowDeps {
  readonly host: ScreenHost;
  readonly store: OnlineStore;
  /**
   * The page's visit (`router/route-visit.ts`): the flow stops when it ends, and an await that touches the screen settles
   * only while it lasts.
   */
  readonly visit: Pick<RouteVisit, "alive" | "guard" | "then" | "add" | "signal">;
  /** Puts the code field back to the accepted text. */
  readonly restoreCode: (text: string) => void;
  /** The room server changed: "Live now" lists the new one's rooms. */
  readonly serverChanged: () => void;
  /** The player let the app use their network, or refused: the LAN list follows. */
  readonly lanLook: () => void;
}

export class OnlineFlow {
  readonly #d: OnlineFlowDeps;
  readonly #hostGame: HostGameResume;
  readonly #quick: QuickFlow;
  /** Quick match found nothing and the player said yes to hosting with their picks (#1599): set once that room is opening. */
  #hostPicks: QuickPicks | null = null;
  #off: (() => void) | null = null;
  #offDeclined: (() => void) | null = null;
  /** A closed room's game is being resumed in single player: nothing else on the screen acts until it answers. */
  #resuming = false;
  /** The room being joined came with its server (a Live now row, or an official link): no other server has it. */
  #fromRow = false;
  /** The room being gone back to is this device's own, as far as it knows before the room worker has looked. */
  #ownRoom = false;
  /** What is being joined, as it was asked for: with the claim code that moves a seat (#886), which the store leaves out. */
  #target: string | null = null;
  /** Rises with each try at a room and each one given up, so an answer that comes late finds it is no longer wanted. */
  #attempt = 0;

  constructor(deps: OnlineFlowDeps) {
    this.#d = deps;
    this.#hostGame = new HostGameResume({
      alive: () => this.#alive(),
      busy: () => deps.store.busy !== null,
      stopWaiting: () => this.#stopWaiting(),
      goTo: (screen) => this.#goTo(screen),
    });
    this.#quick = new QuickFlow({
      store: deps.store,
      host: deps.host,
      alive: () => this.#alive(),
      withName: (then) => this.#withName(then),
      seated: (room) => this.#quickSeated(room),
      confirm: (title, body, yes, run) => this.#confirm(title, body, yes, run),
      hostWith: (picks) => this.#quickHost(picks),
    });
    deps.visit.add(() => this.stop());
  }

  /** The visit is alive and its screen is still up. */
  #alive(): boolean {
    return this.#d.visit.alive && this.#d.host.alive();
  }

  /** The screen is going (its visit ended): nothing listens any more. */
  stop(): void {
    this.#off?.();
    this.#off = null;
    this.#offDeclined?.();
    this.#offDeclined = null;
    this.#hostGame.stop();
    this.#quick.cancel();
  }

  /** What the visit was opened for: a rejoin after a reload, a `#join=` link, or the Title panel's Host. */
  begin(data: {
    readonly rejoin?: string;
    readonly join?: string;
    readonly joinServer?: string | undefined;
    readonly intent?: "host" | "join";
    readonly hostRun?: string;
  }): void {
    if (data.rejoin) this.#startRejoin(data.rejoin);
    else if (data.join) {
      // Kept in the field, so a cancelled prompt or a failed join doesn't lose the room with the link.
      this.#d.store.code = data.join;
      this.#d.store.codeServer = data.joinServer ?? null;
      this.startJoin(data.join, data.joinServer);
    } else if (data.intent === "host") this.host(data.hostRun);
  }

  /** The page said something (a tap, or the focus service's activation of a stop). */
  heard(detail: OnlineEventDetail): void {
    // Reading what works where touches nothing in the room: it opens while a room is opening or resuming, too.
    if (detail.type === "lan-support") return this.#d.host.launch(SCENES.lanSupport);
    if (this.#resuming && detail.type !== "code") return;
    if (this.#quick.heard(detail)) return;
    switch (detail.type) {
      case "back":
        return this.back();
      case "name":
        return this.#changeName();
      case "server":
        return this.#askServer();
      case "elsewhere":
        return this.#joinElsewhere();
      case "host":
        return this.host();
      case "host-lan":
        return this.#hostLan();
      case "lan":
        return this.startJoin(detail.target, null, detail.url);
      case "lan-look":
        return this.#d.lanLook();
      case "join":
        return this.#join();
      case "code":
        return this.#typed(detail.text);
      case "live":
        return this.startJoin(detail.target, null, detail.server && liveServerUrl(detail.server));
      case "both":
        return this.#listBoth(detail.on);
      case "live-query":
      case "live-filter":
      case "live-filters-open":
      case "live-clear":
      case "live-menu":
      case "live-menu-toggle":
        return this.#liveList(detail);
      case "continue":
        // The seat card is about official rooms alone, also while a self-hosted server is the one in use.
        return this.startJoin(detail.target, null, syncServiceUrl(), { continueSeat: true });
    }
  }

  /** Live now's search, filters and row menus (#1598): nothing here touches a room. */
  #liveList(
    detail: Extract<
      OnlineEventDetail,
      { type: "live-query" | "live-filter" | "live-filters-open" | "live-clear" | "live-menu" | "live-menu-toggle" }
    >,
  ): void {
    const { store } = this.#d;
    // The one open menu is the store's: a filter change may drop its row, and any menu action closes it.
    if (detail.type !== "live-menu-toggle") store.liveMenu = null;
    switch (detail.type) {
      case "live-menu-toggle":
        store.liveMenu = store.liveMenu === detail.row ? null : detail.row;
        break;
      case "live-query":
        store.liveFilters = { ...store.liveFilters, query: detail.text };
        break;
      case "live-filter":
        store.liveFilters = { ...store.liveFilters, ...detail.patch };
        break;
      case "live-filters-open":
        store.liveFiltersOpen = !store.liveFiltersOpen;
        break;
      case "live-clear":
        store.liveFilters = { ...DEFAULT_LIVE_FILTERS, query: store.liveFilters.query };
        break;
      case "live-menu": {
        const entry = store.live.find((e) => e.code === detail.target && e.server === detail.server);
        const serverHost = liveServerHost();
        if (detail.action === "report") {
          // A self-hosted server's rooms are not reported to the game's issues: its own host looks after them.
          if (entry && !onSelfHostedServer(entry.server, serverHost)) openExternal(roomReportUrl(entry));
          // The menu closes either way (`store.liveMenu`, above): the page draws again.
          break;
        }
        if (detail.action === "hide-room")
          hideLiveRoom({ code: detail.target, server: detail.server }, undefined, Date.now(), serverHost);
        else if (detail.action === "show-room") showLiveRoom(detail.place);
        else if (detail.action === "hide-host" && entry && !onSelfHostedServer(entry.server, serverHost))
          hideLiveHost(entry);
        else if (detail.action === "show-host" && detail.hostId) showLiveHost(detail.hostId);
        store.liveHidden = currentLiveHidden(store.live);
        break;
      }
    }
    store.changed();
  }

  /** The field's text, tidied: what it holds is put back to the tidy text, so it never shows what the screen did not take. */
  #typed(text: string): void {
    const { store } = this.#d;
    // A room is opening: the code on screen is the one being joined, so an edit is put back, not taken.
    if (store.busy) {
      this.#d.restoreCode(store.code);
      return;
    }
    const tidy = tidyJoinInput(text);
    // Another code: what was said about the last one, and the offer to try it elsewhere, no longer apply.
    if (tidy !== store.code && store.elsewhere !== null) {
      this.#say(null);
      store.changed();
    }
    // The server a link named goes with its code only.
    if (tidy !== store.code) store.codeServer = null;
    store.code = tidy;
    if (tidy !== text) this.#d.restoreCode(tidy);
  }

  #changeName(): void {
    if (this.#d.store.busy || this.#resuming) return;
    this.#d.host.launch(SCENES.onlineName, {
      onDone: () => this.#alive() && this.#d.store.changed(),
    } satisfies OnlineNameData);
  }

  /** Live now lists the official server's rooms too, or only those of the server in use. */
  #listBoth(on: boolean): void {
    if (this.#d.store.busy || this.#resuming) return;
    setMixLiveServers(on);
    this.#d.serverChanged();
    this.#d.store.changed();
  }

  /**
   * The room server prompt (#1395). `then` runs once a server is chosen, on the way into a room (`ask`); `lan`: a LAN
   * game's server, which is for that room alone and was not saved.
   */
  #askServer(ask?: RoomServerAsk, then?: (lan?: string) => void): void {
    const { store, host } = this.#d;
    if (store.busy || this.#resuming) return;
    const before = roomServerSetting();
    host.launch(SCENES.roomServer, {
      ...(ask ? { ask } : {}),
      onDone: (lan) => {
        if (!this.#alive()) return;
        if (roomServerSetting() !== before) {
          // What was said about the last code was the other server's answer.
          this.#say(null);
          this.#d.serverChanged();
        }
        store.changed();
        then?.(lan);
      },
    } satisfies RoomServerData);
  }

  /** "Try another server": the code that was not found here, joined on the server the player names. */
  #joinElsewhere(): void {
    const { store } = this.#d;
    const target = store.elsewhere;
    if (!target) return;
    this.#askServer({ kind: "join", room: target }, (lan) => {
      // The player's own choice of server now, not the one a link named: another Join stays on it.
      store.codeServer = null;
      if (store.code !== target) this.#d.restoreCode((store.code = target));
      this.startJoin(target, null, lan);
    });
  }

  /** The line under the buttons; `elsewhere`: the room another server may have. */
  #say(message: string | null, elsewhere: string | null = null): void {
    this.#d.store.message = message;
    this.#d.store.elsewhere = elsewhere;
  }

  /** "Continue in single player": opens the game this device kept of the closed room, as the Title's Continue does. */
  async continueSingle(gameId: string): Promise<void> {
    const { store } = this.#d;
    if (store.busy || this.#resuming) return;
    this.#resuming = true;
    const session = appSession();
    // A seat's host may still be on the session (the room ended under the board): the device's own goes back first.
    leaveSeatGame();
    session.guidedRun = false;
    session.guidedRunKind = undefined;
    setGuideRunLevelOverride(null);
    let opened: boolean;
    try {
      // The visit's signal goes to the shared store's queue, not only to this await (#1106 review): a resume whose page
      // went before it reached the host gives up there and never installs its game over a newer start or seat, and a newer
      // open asked meanwhile supersedes it the same way (`SessionStore`'s `#begin`).
      opened = await this.#d.visit.guard(session.store.resume(gameId, { signal: this.#d.visit.signal }));
    } catch (error) {
      // A resume that answers after the page went navigates nowhere (the hold is still lifted, below).
      if (isVisitEnded(error)) return;
      throw error;
    } finally {
      this.#resuming = false;
    }
    if (!opened || !this.#alive()) return;
    if (session.store.state.status === "failed") {
      this.#say(t("room.closedNotice.continueFailed"));
      store.changed();
      return;
    }
    this.#goTo(session.store.state.game?.step.phase === "setup" ? SCENES.setupDeal : SCENES.board);
  }

  /** Leaves Play online for `screen`. */
  #goTo(...to: Parameters<ScreenHost["leave"]>): void {
    // It can be opened while a room is opening, and would stay up over the next screen.
    this.#d.host.stopOwn(SCENES.lanSupport);
    this.#d.host.leave(...to);
  }

  back(): void {
    const { store } = this.#d;
    if (this.#resuming) return;
    if (store.busy) {
      this.#quick.cancel();
      this.#hostGame.abandon();
      this.#stopWaiting();
      this.#leaveForNow();
      this.#attempt++;
      store.busy = null;
      store.changed();
      return;
    }
    // Leaving Play online for Title drops a room address that was still waiting for a rejoin (offline, say).
    clearRoomAddress();
    this.#goTo(SCENES.title);
  }

  /** Needs a name first: asks for one, then runs `then`. */
  #withName(then: () => void): void {
    if (onlineName() !== "") return then();
    this.#d.host.launch(SCENES.onlineName, {
      onDone: () => {
        if (this.#alive()) {
          this.#d.store.changed();
          then();
        }
      },
    } satisfies OnlineNameData);
  }

  /** No connection, or no service, for a room on `server`. */
  #offline(server: string | null = roomServiceUrl()): boolean {
    const noNetwork = cutOffFrom(server);
    if (noNetwork || !server) {
      this.#say(t(noNetwork ? "online.offline" : "room.problem.noService"));
      this.#d.store.changed();
      return true;
    }
    return false;
  }

  /** Opens a room as its host; `runId`: a campaign run to bind to it as soon as it is up (Continue online). */
  host(runId?: string, picks: QuickPicks | null = null): void {
    const { store } = this.#d;
    if (store.busy || this.#resuming || this.#offline()) return;
    this.#withName(() => {
      this.#hostPicks = picks;
      store.busy = "host";
      this.#say(null);
      // Posted first: the call publishes "connecting" at once, so an old room's state can't answer for this one.
      store.joining = this.#target = null;
      void hostRoom();
      this.#watchFor(runId);
      store.changed();
    });
  }

  /** A yes/no box over the page; its scene is loaded when first asked, so the flow itself pulls in no canvas code. */
  #confirm(title: string, body: string, yes: string, run: () => void): void {
    void import("../end-turn-confirm.js").then(({ askToConfirm }) => {
      if (this.#alive()) askToConfirm(this.#d.host, title, body, yes, run);
    });
  }

  /** Quick match found a seat: on to the room's lobby (#1599). */
  #quickSeated(_room: LiveListEntry): void {
    this.#goTo(SCENES.roomLobby);
  }

  /**
   * Quick match found no room, and the player wants to host one with their picks. A listed room on the official server needs
   * an account (the lobby's own words and way to Account); anywhere else the room opens and is listed once it is up.
   */
  #quickHost(picks: QuickPicks): void {
    const { store, host } = this.#d;
    const deps = listingDeps();
    if (isOfficialRoomServer(roomServiceUrl(), deps.service) && serverPassVia(deps.storage) !== "account") {
      if (deps.accounts)
        this.#confirm(
          t("room.listed.needsAccountTitle"),
          t("room.listed.needsAccount"),
          t("room.listed.openAccount"),
          () => host.leave(SCENES.account, { from: SCENES.online } satisfies AccountSceneData),
        );
      else this.#say(t("room.listed.needsAccountNoPage"));
      store.changed();
      return;
    }
    this.host(undefined, picks);
  }

  /** Opens a room on this computer's own server, which nobody needs the internet or a password for (#956). */
  #hostLan(): void {
    const { store } = this.#d;
    if (store.busy || this.#resuming) return;
    this.#withName(() => {
      if (store.busy) return;
      const attempt = ++this.#attempt;
      store.busy = "host-lan";
      this.#say(null);
      store.joining = this.#target = null;
      store.changed();
      // Not through the visit, which drops an answer that comes after it: the server then runs, and has to go.
      void startLanHost().then(
        ({ url, release }) => {
          // Back was pressed while it started. Pressed again since, here or on a later visit, it is wanted after all.
          if (!this.#alive() || attempt !== this.#attempt) return release();
          void hostRoom(undefined, url);
          followLanHost(url);
          this.#watchFor();
          store.changed();
        },
        () => {
          if (!this.#alive() || attempt !== this.#attempt) return;
          store.busy = null;
          this.#say(t("online.lanHostFailed"));
          store.changed();
        },
      );
    });
  }

  #join(): void {
    const { store } = this.#d;
    if (store.busy || this.#resuming) return;
    const link = joinLinkFromInput(store.code);
    if (!link) {
      this.#say(t("online.codeInvalid"));
      store.changed();
      return;
    }
    const server = link.server ?? store.codeServer;
    // A code read out by someone in the room: it is on their network, and a code is all they need to say.
    const room = parseJoinTarget(link.target);
    const lan =
      server === null && room && "code" in room ? store.lan.find(({ code }) => code === room.code) : undefined;
    if (lan) return this.startJoin(link.target, null, lan.url);
    this.startJoin(link.target, server);
  }

  /** A reload inside a room, or a room this device is still the host of (`on`, its server): back into it without asking, after a name when none is set. */
  #startRejoin(code: string, on?: string): void {
    const { store, host } = this.#d;
    if (store.busy || this.#resuming || this.#offline(on ?? roomAddressServer(code) ?? roomServiceUrl())) return;
    this.#withName(() => {
      store.joining = this.#target = code;
      // Back to the server the room was on, whatever is in use now: it was joined from the other server's rows, or another
      // tab changed the setting since. The same code can be another room elsewhere.
      store.joiningServer = on ?? roomAddressServer(code);
      this.#fromRow = on !== undefined;
      this.#ownRoom = roomAddressHost(code) || isHostedRoom(code, Date.now(), store.joiningServer);
      store.busy = "join";
      this.#say(null);
      // A host who reloaded mid-game: the worker names the save in progress for this room, and the screen goes straight
      // back to the board with it (which reattaches to the same room) instead of to the lobby.
      this.#hostGame.listen();
      void rejoinRoom(code, undefined, store.joiningServer);
      // A reloaded page no longer follows the LAN server its app still runs (#956).
      if (this.#ownRoom && canHostLan() && store.joiningServer && onOwnNetwork(store.joiningServer))
        followLanHost(store.joiningServer);
      this.#watchFor();
      store.changed();
      // "Rejoining room ABC123…", with Cancel, until the room answers (`#stopWaiting` takes it down).
      host.launch(SCENES.rejoin, {
        kind: "room",
        code,
        onCancel: () => {
          this.#hostGame.abandon();
          this.#stopWaiting();
          this.#leaveForNow();
          store.busy = null;
          store.joining = null;
          store.changed();
        },
      } satisfies RejoinData);
    });
  }

  /**
   * Joins by a link that names a server on the player's own network. A LAN game's server (#956) is there for that room
   * alone, so it is used as a LAN row is; any other is a server of the player's to choose, and they are asked about it.
   */
  #joinAtHome(target: string, server: string): void {
    const { store, visit } = this.#d;
    const attempt = ++this.#attempt;
    store.busy = "join";
    this.#say(null);
    store.changed();
    visit.then(lanServerAt(server), (found) => {
      if (attempt !== this.#attempt) return;
      store.busy = null;
      if (found === "refused") this.#say(wordsText(problemWords("local-network")));
      store.changed();
      if (found === "lan") this.startJoin(target, null, server);
      else if (found === "other")
        this.#askServer({ kind: "join", address: server, room: target }, (lan) => this.startJoin(target, null, lan));
    });
  }

  /**
   * Joins `target` (a room code, with a claim code after a dash, or a room id). `server`: the server its link names. A
   * self-hosted one is asked about first unless it is the one in use; the official one is everybody's, so the room opens
   * there and the one in use stays. `on`: the server a Live now row is on; both listed servers are the player's own choice,
   * so it works the same way. `continueSeat`: takes the player's seat in that room over from their other device (#886), as
   * Play online's "Continue here" does. A room this device is still the host of (it gave up getting in for now) is gone back
   * to as its host, however it was named: its row, its code or its link.
   */
  startJoin(
    target: string,
    server?: string | null,
    on?: string | null,
    options: { readonly continueSeat?: boolean } = {},
  ): void {
    const { store } = this.#d;
    // A press or a pad A on a row while a room is opening does nothing, as its disabled button does.
    if (store.busy || this.#resuming) return;
    if (server === OFFICIAL_SERVER) {
      const official = syncServiceUrl();
      if (official) return this.startJoin(target, null, official);
      this.#say(t("room.problem.noService"));
      store.changed();
      return;
    }
    if (server && server !== roomServerSetting()) {
      if (onOwnNetwork(server)) return this.#joinAtHome(target, server);
      this.#askServer({ kind: "join", address: server, room: target }, (lan) => this.startJoin(target, null, lan));
      return;
    }
    // No connection (or no service): said here before a name is asked for.
    if (this.#offline(on ?? roomServiceUrl())) return;
    // Only the room's own code: a claim code after it is a secret, and forgetting a room is by its code alone.
    const room = parseJoinTarget(target);
    const at = on ?? roomServiceUrl();
    if (
      at &&
      room &&
      "code" in room &&
      !room.seatCode &&
      !options.continueSeat &&
      isHostedRoom(room.code, Date.now(), at)
    )
      return this.#startRejoin(room.code, at);
    this.#withName(() => {
      store.joining = room && "code" in room ? room.code : target;
      this.#target = target;
      store.joiningServer = on;
      this.#fromRow = on !== undefined;
      this.#ownRoom = false;
      store.busy = "join";
      this.#say(null);
      void (options.continueSeat ? joinRoom(target, undefined, on, options) : joinRoom(target, undefined, on));
      this.#watchFor();
      store.changed();
    });
  }

  /**
   * Stops trying to get in, while the page still waits (`store.busy`). A host on the way back into its room (the server
   * wants its password, or does not answer) stays the host, with a row to come back by. A room just being made is given up.
   */
  #leaveForNow(): void {
    const { role, code, server } = roomState();
    const { busy, joining, joiningServer } = this.#d.store;
    const keepRoom = busy === "join";
    if (keepRoom && role === "host" && code) keepHostedRoom(code, Date.now(), server);
    // Stopped before the room worker looked at whose room it is (the local network question): what this tab knows stands.
    else if (keepRoom && !code && joining && this.#ownRoom)
      keepHostedRoom(joining, Date.now(), server ?? joiningServer);
    leaveRoom({ keepRoom });
  }

  /** Waits for the room to answer: on to the lobby once it is up, else the reason, here. */
  #watchFor(runId?: string): void {
    const { store } = this.#d;
    this.#stopWaiting();
    this.#off = onRoomState((state) => {
      if (!this.#alive() || !store.busy) return;
      // The password is asked for over this screen: the "Rejoining" sheet makes way for it.
      if (state.locked) this.#d.host.stopOwn(SCENES.rejoin);
      if (this.#hostGame.pending && state.connection !== "connected") this.#hostGame.settle();
      if (state.connection === "connected") {
        // A host's game is being resumed: whether it is the board, the lobby or nothing waits on the room's confirmation.
        if (this.#hostGame.pending) {
          this.#hostGame.settle();
          return;
        }
        if (state.code && (state.role === "host" || state.role === "guest"))
          rememberRoom(state.code, state.role, Date.now(), state.server);
        this.#stopWaiting();
        if (runId && state.role === "host") void this.#bindRun(runId);
        else if (this.#hostPicks && state.role === "host") {
          applyQuickHostPicks(this.#hostPicks);
          this.#hostPicks = null;
          this.#goTo(SCENES.roomLobby, { listOnOpen: true } satisfies RoomLobbyData);
        } else this.#goTo(SCENES.roomLobby);
      } else if (state.connection === "ended") {
        this.#hostGame.abandon();
        this.#stopWaiting();
        if (!roomIsOver(state.problem)) this.#leaveForNow();
        else {
          if (store.joining) forgetRoom(store.joining, Date.now(), state.server ?? store.joiningServer);
          leaveRoom();
        }
        // A host who backed out of choosing the password its server asks for in every room chose that: nothing to report.
        this.#say(
          state.problem === "cancelled" ? null : wordsText(problemWords(state.problem ?? "unavailable")),
          // A self-hosted server that is down may not be where this room is either. A row said where its room is.
          !this.#fromRow &&
            (state.problem === "not-found" ||
              ((state.problem === "unavailable" || state.problem === "local-network") && roomServerSetting() !== ""))
            ? this.#target
            : null,
        );
        store.busy = null;
        store.changed();
      }
    });
    // Without its server's password there is no way in for now (`scenes/room-password.ts` asks). A host who reloaded is
    // still the host when they come back with it.
    this.#offDeclined = onPasswordDeclined(({ who }) => {
      if (who !== "room" || !this.#alive() || !store.busy) return;
      this.#hostGame.abandon();
      this.#stopWaiting();
      this.#say(t("room.locked"));
      this.#leaveForNow();
      store.busy = null;
      store.changed();
    });
  }

  /**
   * Binds the run to the room just opened, then shows the lobby (whether or not it took: a run the room refused is chosen again
   * from the lobby's run picker, and the lobby says why it failed). The campaign room's code loads here, on Continue online only.
   */
  async #bindRun(runId: string): Promise<void> {
    let failed: BindFailure | null = null;
    try {
      const { hostCampaignRun } = await import("../../platform/campaign-room.js");
      const result = await hostCampaignRun(runId);
      // A newer pick took over (nothing changed, nothing to show); every other refusal is told to the lobby.
      if (!result.ok && result.reason !== "superseded") failed = result.reason;
    } catch {
      failed = "error";
    }
    // Back pressed while the run was binding left the room: the lobby is not shown for it.
    if (!this.#alive() || this.#d.store.busy === null) return;
    if (failed) this.#goTo(SCENES.roomLobby, { bindFailed: failed } satisfies RoomLobbyData);
    else this.#goTo(SCENES.roomLobby);
  }

  #stopWaiting(): void {
    this.#off?.();
    this.#off = null;
    this.#offDeclined?.();
    this.#offDeclined = null;
    // Only the sheet this flow's host put up (`#startRejoin`): harmless when it is not up, and never another visit's.
    this.#d.host.stopOwn(SCENES.rejoin);
  }
}
