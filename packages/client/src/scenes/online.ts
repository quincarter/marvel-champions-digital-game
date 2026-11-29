/**
 * Play online (issue #880): "Host a room" or "Join a room" with its 6-character code. Only an entry point: nothing
 * online starts, no worker and no connection, until the player presses Host or Join, and a device with no connection (or a
 * service that is down) says so here, in a line, and leaves everything else in the game alone. The first time, the
 * player is asked for an online name (`scenes/online-name.ts`).
 *
 * Once the room answers, the lobby opens (`scenes/room-lobby.ts`); a room that cannot open is worded here
 * (`view/room-lobby-model.ts`), never on a screen that is already the lobby.
 *
 * **The screen is one custom element**, `mc-online-page` (`views/online/`), composing the name row, the Host and Join
 * blocks and the "Live now" list (`components/online/`) under the shared top bar. This scene mounts it, sets its model
 * (`online/online-page-model.ts`) and handles its one `mc-online` event. It keeps what is a decision: the code typed (the
 * accepted, tidied text; the field is put back to it), what is opening, the message, the focus route (ring drawn in the
 * DOM) and navigation. A host reloading mid-game resumes through `online/online-host-game.ts`.
 */
import Phaser from "phaser";
import "@mc/ui";
import "../views/online/mc-online-page/mc-online-page.js";
import type { LiveRoomEntry } from "@mc/sync-worker/room-protocol";
import { ActivationGate } from "../dom/activation-gate.js";
import { ControlGlyphs } from "../dom/control-glyphs.js";
import { domFocusRing } from "../dom/dom-ring.js";
import { mountElement, type MountedElement } from "../dom/element-region.js";
import { RenderBinding } from "../dom/render-binding.js";
import { bindStopFocus, collectStops, focusStopsOf } from "../dom/element-stops.js";
import { t } from "../i18n/translate.js";
import { onRoomState, hostRoom, joinRoom, rejoinRoom, onlineName, leaveRoom } from "../platform/room.js";
import { cssOf } from "../ui/theme.js";
import { surface } from "../tokens.js";
import { pollLiveRooms, type LiveRoomsPoll } from "../platform/live-rooms.js";
import { clearRoomAddress } from "../platform/room-address.js";
import { forgetRoom, rememberRoom, roomIsOver } from "../platform/recent-rooms.js";
import { fadeScreenIn, goToScreen } from "../ui/transitions.js";
import { joinTargetFromInput, tidyJoinInput } from "../view/room-join-input.js";
import type { RoomProblem } from "../live/room-state.js";
import { problemWords, wordsText } from "../view/room-lobby-model.js";
import { syncServiceUrl } from "../save-data/transfer-config.js";
import { setGuideRunLevelOverride } from "../guide/guide-store.js";
import { leaveSeatGame } from "../platform/seat-play.js";
import { appSession } from "../session.js";
import type { OnlineEventDetail } from "../components/online/shared/online-events.types.js";
import { FocusRoute } from "./focus-route.js";
import { SCENES } from "./keys.js";
import type { OnlineNameData } from "./online-name.js";
import type { RejoinData } from "./rejoin.js";
import { bindTextFieldEscape } from "./text-field-escape.js";
import { showClosedNotice } from "./online/online-closed-notice.js";
import { HostGameResume } from "./online/online-host-game.js";
import { buildOnlineModel, type OnlineBusy } from "./online/online-page-model.js";

export interface OnlineData {
  /** A room code or id from a `#join=` link: joined as soon as the screen is up (after a name, when none is set). */
  readonly join?: string;
  /** The room code in the address's `?room=` after a reload: rejoined as the host or a guest once the screen is up (after a name, when none is set). */
  readonly rejoin?: string;
  /** A `#join=` link that named no room. */
  readonly invalidLink?: boolean;
  /** Why the room the player was in is gone (the host closed it): shown in a notice over this screen. */
  readonly closedNotice?: RoomProblem;
  /** With `closedNotice`: the saved game this device kept of the room's game (`platform/room-continue.ts`); the notice then offers to continue it in single player. */
  readonly continueGameId?: string;
  /** The Title's "Play online" panel pressed Host (the room starts opening at once, after a name) or Join (the screen opens, where the code is typed). */
  readonly intent?: "host" | "join";
}

/** The focus order: Back, the name, Host, the code, Join, then the "Live now" rows as they come. */
const ORDER = ["back", "name", "host", "code", "join"];

type Page = MountedElement<HTMLElementTagNameMap["mc-online-page"]>;

export class OnlineScene extends Phaser.Scene {
  #data: OnlineData = {};
  /** The code field's accepted text (tidied): what Join reads and what the field is put back to. */
  #code = "";
  #busy: OnlineBusy = null;
  /** The code or id the current join asked for, so a room that is gone can be forgotten. */
  #joining: string | null = null;
  /** A line under the buttons: why the last try did not open a room. */
  #message: string | null = null;
  #typing = false;
  #route: FocusRoute | null = null;
  #page: Page | null = null;
  #glyphs!: ControlGlyphs;
  #alive = false;
  #off: (() => void) | null = null;
  readonly #hostGame = new HostGameResume({
    alive: () => this.#alive,
    busy: () => this.#busy !== null,
    stopWaiting: () => this.#stopWaiting(),
    goTo: (screen) => this.#goTo(screen),
  });
  /** The public "Live now" rooms last fetched (empty when offline or the fetch failed), and the poll that refreshes them. */
  #live: LiveRoomEntry[] = [];
  #stopPoll: LiveRoomsPoll | null = null;
  readonly #render = new RenderBinding({ alive: () => this.#alive });

  constructor() {
    super(SCENES.online);
  }

  init(data: OnlineData): void {
    this.#joining = null;
    this.#data = data ?? {};
    this.#busy = null;
    this.#message = this.#data.invalidLink ? t("online.codeInvalid") : null;
    this.#code = "";
    this.#typing = false;
  }

  create(): void {
    this.#alive = true;
    this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
    this.#glyphs = new ControlGlyphs(this, () => this.#draw());
    // A pad that put the caret in the code field can take it out again (B, A or Start), bound before the route.
    bindTextFieldEscape(
      this,
      () => {
        const field = this.#page?.element.codeField;
        return field ? { focused: this.#typing, blur: () => field.blurInput() } : null;
      },
      () => this.scene.isActive(SCENES.onlineName),
    );
    this.#route = new FocusRoute(this, {
      ring: domFocusRing,
      blocked: () => this.#typing || this.scene.isActive(SCENES.onlineName),
      onCancel: () => this.#back(),
      onScroll: (_dx, dy) => this.#page?.element.scroller?.scrollBy({ top: dy }),
    });
    const unbind = this.#mount();
    this.scale.on("resize", this.#draw, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.#alive = false;
      this.#render.cancel();
      this.#off?.();
      this.#off = null;
      this.#hostGame.stop();
      this.#stopPoll?.stop();
      this.#stopPoll = null;
      this.#glyphs.dispose();
      unbind();
      this.scale.off("resize", this.#draw, this);
      this.#page = null;
    });
    this.#draw();
    this.#stopPoll = pollLiveRooms((rooms) => this.#onLive(rooms));
    const onVisible = (): void => this.#stopPoll?.refresh();
    document.addEventListener("visibilitychange", onVisible);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => document.removeEventListener("visibilitychange", onVisible));
    fadeScreenIn(this);
    if (this.#data.rejoin) this.#startRejoin(this.#data.rejoin);
    else if (this.#data.join) this.#startJoin(this.#data.join);
    else if (this.#data.intent === "host") this.#host();
    const closed = this.#data.closedNotice;
    if (closed) {
      showClosedNotice(
        this,
        () => this.#alive,
        closed,
        this.#data.continueGameId,
        (id) => void this.#continueSingle(id),
      );
    }
  }

  /** Mounts the page and wires what it says; returns what undoes the focus binding. */
  #mount(): () => void {
    const { width, height } = this.scale.gameSize;
    const mounted = mountElement(this, "mc-online-page", { x: 0, y: 0, width, height });
    this.#page = mounted;
    const { element } = mounted;
    const gate = new ActivationGate(this);
    element.addEventListener("mc-online", (event) => {
      // Typing is not a press: it never uses up the frame's one activation.
      if (event.detail.type !== "code" && !gate.take()) return;
      this.#heard(event.detail);
    });
    element.addEventListener("mc-field-focus", (event) => {
      this.#typing = event.detail.focused;
    });
    const unbind = bindStopFocus(element, (key) => this.#route?.focusKey(key));
    return () => {
      gate.destroy();
      unbind();
    };
  }

  /** The page said something (a tap, or the focus route's click on a stop). */
  #heard(detail: OnlineEventDetail): void {
    switch (detail.type) {
      case "back":
        return this.#back();
      case "name":
        return this.#changeName();
      case "host":
        return this.#host();
      case "join":
        return this.#join();
      case "code":
        return this.#typed(detail.text);
      case "live":
        return this.#startJoin(detail.target);
    }
  }

  /** The field's text, tidied: what it holds is put back to the tidy text, so it never shows what the screen did not take. */
  #typed(text: string): void {
    // A room is opening: the code on screen is the one being joined, so an edit is put back, not taken.
    if (this.#busy) {
      this.#page?.element.codeField?.restoreValue(this.#code);
      return;
    }
    const tidy = tidyJoinInput(text);
    this.#code = tidy;
    if (tidy !== text) this.#page?.element.codeField?.restoreValue(tidy);
  }

  #changeName(): void {
    if (this.#busy) return;
    this.scene.launch(SCENES.onlineName, { onDone: () => this.#alive && this.#draw() } satisfies OnlineNameData);
  }

  /** "Continue in single player": opens the game this device kept of the closed room, as the Title's Continue does. */
  async #continueSingle(gameId: string): Promise<void> {
    if (this.#busy) return;
    const session = appSession();
    // A seat's host may still be on the session (the room ended under the board): the device's own goes back first.
    leaveSeatGame();
    session.guidedRun = false;
    session.guidedRunKind = undefined;
    setGuideRunLevelOverride(null);
    const { store } = session;
    await store.resume(gameId);
    if (!this.#alive) return;
    if (store.state.status === "failed") {
      this.#message = t("room.closedNotice.continueFailed");
      this.#draw();
      return;
    }
    this.#goTo(store.state.game?.step.phase === "setup" ? SCENES.setupDeal : SCENES.board);
  }

  /** A fresh public list, drawn when it changed. */
  #onLive(rooms: LiveRoomEntry[]): void {
    if (!this.#alive || JSON.stringify(rooms) === JSON.stringify(this.#live)) return;
    this.#live = rooms;
    this.#draw();
  }

  /** Leaves Play online for `screen`. */
  #goTo(screen: string): void {
    this.scale.off("resize", this.#draw, this);
    goToScreen(this, screen);
  }

  #back(): void {
    if (this.#busy) {
      this.#hostGame.abandon();
      this.#stopWaiting();
      leaveRoom();
      this.#busy = null;
      this.#draw();
      return;
    }
    // Leaving Play online for Title drops a room address that was still waiting for a rejoin (offline, say).
    clearRoomAddress();
    this.#goTo(SCENES.title);
  }

  /** Needs a name first: asks for one, then runs `then`. */
  #withName(then: () => void): void {
    if (onlineName() !== "") return then();
    this.scene.launch(SCENES.onlineName, {
      onDone: () => {
        if (this.#alive) {
          this.#draw();
          then();
        }
      },
    } satisfies OnlineNameData);
  }

  #offline(): boolean {
    const noNetwork = typeof navigator !== "undefined" && navigator.onLine === false;
    if (noNetwork || !syncServiceUrl()) {
      this.#message = t(noNetwork ? "online.offline" : "room.problem.noService");
      this.#draw();
      return true;
    }
    return false;
  }

  #host(): void {
    if (this.#busy || this.#offline()) return;
    this.#withName(() => {
      this.#busy = "host";
      this.#message = null;
      // Posted first: the call publishes "connecting" at once, so an old room's state can't answer for this one.
      this.#joining = null;
      void hostRoom();
      this.#watchFor();
      this.#draw();
    });
  }

  #join(): void {
    if (this.#busy) return;
    const target = joinTargetFromInput(this.#code);
    if (!target) {
      this.#message = t("online.codeInvalid");
      this.#draw();
      return;
    }
    this.#startJoin(target);
  }

  /** A reload inside a room: back into it without asking, after a name when none is set. */
  #startRejoin(code: string): void {
    if (this.#offline()) return;
    this.#withName(() => {
      this.#joining = code;
      this.#busy = "join";
      this.#message = null;
      // A host who reloaded mid-game: the worker names the save in progress for this room, and the screen goes straight
      // back to the board with it (which reattaches to the same room) instead of to the lobby.
      this.#hostGame.listen();
      void rejoinRoom(code);
      this.#watchFor();
      this.#draw();
      // "Rejoining room ABC123…", with Cancel, until the room answers (`#stopWaiting` takes it down).
      this.scene.launch(SCENES.rejoin, {
        kind: "room",
        code,
        onCancel: () => {
          this.#hostGame.abandon();
          this.#stopWaiting();
          this.#busy = null;
          this.#joining = null;
          this.#draw();
        },
      } satisfies RejoinData);
    });
  }

  #startJoin(target: string): void {
    // A press or a pad A on a row while a room is opening does nothing, as its disabled button does.
    if (this.#busy) return;
    // No connection (or no service): said here before a name is asked for.
    if (this.#offline()) return;
    this.#withName(() => {
      this.#joining = target;
      this.#busy = "join";
      this.#message = null;
      void joinRoom(target);
      this.#watchFor();
      this.#draw();
    });
  }

  /** Waits for the room to answer: on to the lobby once it is up, else the reason, here. */
  #watchFor(): void {
    this.#stopWaiting();
    this.#off = onRoomState((state) => {
      if (!this.#alive || !this.#busy) return;
      if (this.#hostGame.pending && state.connection !== "connected") this.#hostGame.settle();
      if (state.connection === "connected") {
        // A host's game is being resumed: whether it is the board, the lobby or nothing waits on the room's confirmation.
        if (this.#hostGame.pending) {
          this.#hostGame.settle();
          return;
        }
        if (state.code && (state.role === "host" || state.role === "guest")) rememberRoom(state.code, state.role);
        this.#stopWaiting();
        this.#goTo(SCENES.roomLobby);
      } else if (state.connection === "ended") {
        this.#hostGame.abandon();
        this.#stopWaiting();
        if (this.#joining && roomIsOver(state.problem)) forgetRoom(this.#joining);
        this.#message = wordsText(problemWords(state.problem ?? "unavailable"));
        this.#busy = null;
        leaveRoom();
        this.#draw();
      }
    });
  }

  #stopWaiting(): void {
    this.#off?.();
    this.#off = null;
    // Harmless when the sheet is not up.
    if (this.scene.isActive(SCENES.rejoin)) this.scene.stop(SCENES.rejoin);
  }

  /** Sets the page from what the scene holds. */
  #draw(): void {
    const page = this.#page;
    if (!this.#alive || !page) return;
    const { width, height } = this.scale.gameSize;
    page.region.setRect({ x: 0, y: 0, width, height });
    this.#glyphs.reset();
    page.element.model = buildOnlineModel({
      scene: this,
      glyphs: this.#glyphs,
      busy: this.#busy,
      code: this.#code,
      message: this.#message,
      live: this.#live,
    });
    this.#glyphs.settled();
    this.#queueStops();
  }

  /** Reads the page's stops once it has drawn, its parts included, and hands the route the keys in focus order. */
  #queueStops(): void {
    if (!this.#page) return;
    const { element, region } = this.#page;
    // The latest request wins, and the stops are read only once the page really settled and is still the mounted one.
    void this.#render.after(
      "stops",
      element,
      () => {
        const stops = focusStopsOf(element, (target) => region.rectOf(target));
        const rows = collectStops(element)
          .map((stop) => stop.key)
          .filter((key) => key.startsWith("live:"));
        this.#route?.set([...ORDER, ...rows], stops);
      },
      () => this.#page?.element === element,
    );
  }
}
