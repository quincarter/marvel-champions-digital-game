/**
 * What the room lobby decides and keeps between draws, apart from drawing it: the room's state as it arrives from the network,
 * the flows and navigation its buttons call, the tab and where each tab's list was scrolled, the footer's note and the host's
 * animated activity line. The routed page (`views/room-lobby/mc-room-lobby-route`) owns the element, the focus and the fade; it
 * asks this for the page's model and tells it when the page has drawn. The room owns every fact on the screen
 * (`platform/room.ts`, `RoomState`); nothing here computes one.
 */
import { lobbyOpensGame } from "../../view/room-game-over.js";
import { cancelPressesWithin } from "@mc/ui";
import { PictureLeases } from "../../dom/picture-leases.js";
import { lobbyMeanings, staleLobbyButtons } from "../../components/room-lobby/room-lobby.meanings.js";
import type { LobbyPageModel } from "../../components/room-lobby/room-lobby.types.js";
import { collectStops, scrollerOf } from "../../dom/element-stops.js";
import type { ControlGlyphs } from "../../dom/control-glyphs.js";
import { onArtChange, onLanguageChange } from "../../language-change.js";
import {
  onChatPopout,
  onRoomHostEvent,
  onRoomState,
  reportHostActivity,
  resyncTablePlan,
  roomState,
  setLobby,
  wantServerBranding,
  type RoomState,
} from "../../platform/room.js";
import { onRoomBranding } from "../../platform/room-branding.js";
import type { RouteVisit } from "../../router/route-visit.js";
import type { ScreenHost } from "../../services/screen-host.js";
import { viewportBox } from "../../services/focus/focus-hooks.js";
import type { FocusStop } from "../../services/focus/focus-service.js";
import { appSession } from "../../session.js";
import type { RoomLobbyStore } from "../../shared/stores/room-lobby.store.js";
import { campaignFrameOf } from "../../ui/campaign-chrome.js";
import { hasKeptSettings, readHostSettings } from "../../view/host-settings-memory.js";
import { HOST_CHANGED_MS, hostChangedText, hostSlotOf, roomCoHostOrder } from "../../view/host-handover-model.js";
import { activityDots } from "../../view/room-host-activity.js";
import { readyViewOf } from "./lobby-ready.js";
import {
  closedUnderPlayer,
  deckKeyOf,
  refusalWords,
  startResultWords,
  wordsText,
} from "../../view/room-lobby-model.js";
import { setSeatNote } from "../../view/room-seat-note.js";
import { clampSeatCount, ROOM_SEATS_DEFAULT, seatSpecsOf } from "../../view/room-table-setup.js";
import { SCENES } from "../keys.js";
import { lobbyOpensBetween } from "../campaign-between/entry.js";
import type { McRoomLobbyPage } from "../../views/room-lobby/mc-room-lobby-page/McRoomLobbyPage.js";
import type { ModelCtx } from "./lobby-buttons.js";
import { LobbyActions } from "./lobby-actions.js";
import { PREVIEW_API, REAL_API, recordCall, type RoomApi } from "./lobby-api.js";
import { watchKeyboard } from "./lobby-keyboard.js";
import { LobbyNav } from "./lobby-nav.js";
import { buildPage } from "./lobby-page-model.js";
import { onCampaignCopyTooLarge, onResultToRecord } from "../../campaign/room-binding.js";
import { loadCampaignBinding } from "./lobby-campaign-binding.js";
import { PendingTabVisit, placeOf, restoreTop, type LobbyTab, type LobbyTabPlace } from "./lobby-scroll.js";
import { LobbyFlows } from "./lobby-start.js";
import { NOTE_MS, type BindFailure } from "./lobby-state.js";
import type { KeepOutcome } from "../../live/campaign-copy-keeper.js";
import { lobbyStopsOf } from "./lobby-stops.js";
import { installedPacks, LobbyTable } from "./lobby-table.js";

export interface RoomLobbyData {
  /** Dev only: a made-up room to draw (`view/room-lobby-fixture.ts`) instead of the live one. */
  readonly preview?: RoomState;
  /** Dev only: show the refusal a Start with refused decks would (the preview's seats 1 and 3 refused). */
  readonly startResult?: "decks";
  /** The room refused the host's game start as the lobby had changed: Start is offered again with the usual words. */
  readonly startRefused?: "lobby-changed";
  /** Dev only: open the game mode picker over the preview room (`?screen=room-lobby&modes=1`). */
  readonly openModes?: boolean;
  /** Continue online could not bind its run to the room it opened: the lobby says why (`scenes/online/online-flow.ts`). */
  readonly bindFailed?: BindFailure;
  /** Quick match hosted this room with the player's picks (#1599): the lobby lists it in Live now once it is up. */
  readonly listOnOpen?: true;
  /** Dev only: the copy keeper's latest store of the preview room's copy kept nothing, with this outcome. */
  readonly keep?: KeepOutcome;
}

export interface LobbyScreenDeps {
  readonly host: ScreenHost;
  readonly store: RoomLobbyStore;
  /**
   * The page's visit (`router/route-visit.ts`): every delayed call is the visit's, and the screen is disposed when it ends,
   * so a retry or a note's expiry never reaches the room from a page that is gone.
   */
  readonly visit: Pick<RouteVisit, "alive" | "setTimeout" | "add"> & { readonly signal?: AbortSignal };
  readonly page: () => McRoomLobbyPage | null;
  readonly focusKey: (key: string) => void;
  readonly focused: () => string | null;
}

export class LobbyScreen {
  readonly leases = new PictureLeases();
  readonly keyed = new Map<string, () => void>();
  readonly actions: LobbyActions;
  readonly nav: LobbyNav;
  readonly #d: LobbyScreenDeps;
  readonly #table: LobbyTable;
  readonly #flows: LobbyFlows;
  readonly #listScroll = new Map<LobbyTab, LobbyTabPlace>();
  readonly #visit = new PendingTabVisit();
  #meanings = new Map<string, string>();
  /** The room closed under the player: nothing draws any more. */
  #dead = false;
  /** The `claimsFrom` a redraw is already scheduled for (a vacant host slot's countdown end), so one timer serves it. */
  #claimWatch: number | null = null;
  /** A one-second redraw is pending to count a running ready check down (#1490). */
  #readyTick = false;
  model: LobbyPageModel | null = null;
  openModes = false;
  #listOnOpen = false;

  constructor(deps: LobbyScreenDeps) {
    this.#d = deps;
    const { st } = deps.store;
    this.#table = new LobbyTable(st);
    // One stable object that picks the real or the recording API at each call: `lobby` is spread into every helper's deps, so
    // a getter on it would be read once, here, before `begin` knows whether this is the dev preview.
    const api = Object.fromEntries(
      Object.keys(REAL_API).map((name) => [
        name,
        (...args: unknown[]) =>
          (
            (st.preview && PREVIEW_API ? PREVIEW_API : REAL_API) as unknown as Record<string, (...a: unknown[]) => void>
          )[name]!(...args),
      ]),
    ) as unknown as RoomApi;
    const lobby = {
      st,
      leases: this.leases,
      alive: () => this.alive(),
      ...(deps.visit.signal ? { signal: deps.visit.signal } : {}),
      redraw: () => this.#redraw(),
      say: (text: string) => this.say(text),
      now: () => performance.now(),
      later: (ms: number, fn: () => void) => this.#later(ms, fn),
      api,
    };
    const control = { host: deps.host, die: () => (this.#dead = true) };
    this.#flows = new LobbyFlows({ ...lobby, ...control, table: this.#table });
    // An Epic start another (gone) visit held and then failed is tried by this one, with no further room change.
    deps.visit.add(this.#flows.followEpicStarts());
    this.nav = new LobbyNav({ ...lobby, ...control, flows: () => this.#flows });
    this.actions = new LobbyActions({
      ...lobby,
      nav: this.nav,
      flows: this.#flows,
      keyed: () => this.keyed,
      field: () => deps.page()?.chatField() ?? null,
      touch: false,
      onTab: (tab) => this.chooseTab(tab),
    });
    deps.visit.add(() => this.#dispose());
  }

  /** The visit is alive, its screen is still up and the room did not close under the player. */
  alive(): boolean {
    return !this.#dead && this.#d.visit.alive && this.#d.host.alive();
  }

  /** The visit's timer, which the visit's end clears; it also does nothing if the room it was set for has changed. */
  #later(ms: number, fn: () => void): void {
    const code = this.#d.store.st.room.code;
    this.#d.visit.setTimeout(() => {
      if (!this.alive() || this.#d.store.st.room.code !== code) return;
      fn();
    }, ms);
  }

  #redraw(): void {
    if (this.alive()) this.#d.store.changed();
  }

  /**
   * A vacant host slot opens claims at `claimsFrom` (this device's clock): "Host this game", the focus stops and the detail
   * line all change then, with no room message, so a redraw is scheduled for it (the visit's timer: its end cancels it).
   */
  #watchClaims(state: RoomState): void {
    const slot = hostSlotOf(state);
    const at = slot?.state === "vacant" ? (slot.claimsFrom ?? null) : null;
    if (at === null || at === this.#claimWatch) return;
    this.#claimWatch = at;
    const wait = at - Date.now();
    if (wait > 0) this.#later(wait + 20, () => this.#redraw());
  }

  /**
   * A ready check counts down on this device ("2 of 3 ready · 18 s left"), and an ended one shows its answers for a while
   * (`READY_CHECK_LINGER_MS`): the lobby is redrawn each second until neither is left, so the answers and the count go
   * on time even with nothing else to redraw it (the visit's timer, which its end cancels).
   */
  #watchReady(state: RoomState): void {
    if (this.#readyTick || readyViewOf(state) === null) return;
    this.#readyTick = true;
    this.#later(1000, () => {
      this.#readyTick = false;
      this.#redraw();
      this.#watchReady(this.#d.store.st.room);
    });
  }

  /** Sets the visit up from what opened it. False: there is no room to show, and the player is on their way to Title. */
  begin(data: RoomLobbyData | undefined): boolean {
    const { st } = this.#d.store;
    const preview = __MC_TEST_HOOKS__ && data?.preview !== undefined;
    st.reset(preview, preview ? data!.preview! : roomState());
    this.#claimWatch = null;
    this.#readyTick = false;
    this.openModes = __MC_TEST_HOOKS__ && data?.openModes === true;
    this.#listOnOpen = data?.listOnOpen === true;
    this.#listScroll.clear();
    if (preview && data!.startResult === "decks") {
      const refused = [
        {
          seat: "s1",
          code: "illegal" as const,
          reason: "Spider-Man (Justice) needs 40 to 50 cards; this deck has 38.",
        },
        { seat: "s3", code: "mod-missing" as const, reason: "The host does not have the pack fan-pack." },
      ];
      st.refused = refused.map((r) => ({
        ...r,
        deckKey: deckKeyOf(st.room.seats.find((seat) => seat.id === r.seat)?.deck ?? null),
      }));
      st.startResult = startResultWords({ ok: false, reason: "decks", refused }, st.room);
    }
    if (data?.startRefused === "lobby-changed")
      st.startResult = startResultWords({ ok: false, reason: "lobby-changed" }, st.room);
    if (data?.bindFailed) st.bindFailed = data.bindFailed;
    if (preview && data!.keep) {
      const stamp = { branch: "run-1", rev: 5, writeId: "w5", ancestry: [] };
      st.notKept = st.keep = { runId: "run-1", stamp, outcome: data!.keep };
    }
    setSeatNote(null);
    if (st.room.role === "none") {
      this.#d.host.leave(SCENES.title);
      return false;
    }
    return true;
  }

  /** What listens for the lobby's changes; returns what undoes it all. */
  attach(): (() => void)[] {
    const { st } = this.#d.store;
    const undo: (() => void)[] = [];
    // The host is back in the lobby: its setup status line (if it was showing one) is over.
    if (!st.preview) this.#bindCampaign(st.room);
    if (!st.preview && st.isHost()) {
      reportHostActivity("idle");
      // Back from a game with the draft kept: the room cleared the plan at its start, so it is sent again.
      resyncTablePlan();
      // Quick match's hosted room: listed in Live now as it opens (an account is asked for where the server wants one).
      if (this.#listOnOpen) {
        this.#listOnOpen = false;
        this.#later(0, () => this.nav.listRoom());
      }
    }
    undo.push(
      watchKeyboard(
        () => st.covered,
        (covered) => {
          st.covered = covered;
          st.chatToEnd += 1;
          this.#redraw();
        },
      ),
    );
    // A pack's picture that resolves later (a hero's scan, once its pack has loaded) draws in place of the blank.
    undo.push(
      onArtChange(() => this.#redraw()),
      onLanguageChange(() => this.#redraw()),
    );
    if (st.preview && __MC_TEST_HOOKS__) {
      // Dev e2e hook: a live room update (a seat's holder changes) while a press is armed, with nothing sent.
      (window as unknown as { __mcLobbyPatchSeat?: unknown }).__mcLobbyPatchSeat = (
        id: string,
        patch: object,
      ): void => {
        st.room = { ...st.room, seats: st.room.seats.map((seat) => (seat.id === id ? { ...seat, ...patch } : seat)) };
        this.#redraw();
      };
    }
    if (!st.preview) {
      undo.push(onCampaignCopyTooLarge(() => this.#redraw()));
      undo.push(onResultToRecord(() => this.#redraw()));
      undo.push(onRoomState((state) => this.onState(state)));
      // A self-hosted server's own logo and background (#1454): the worker reads them once the lobby asks, and says when they are in.
      undo.push(onRoomBranding(() => this.#redraw()));
      wantServerBranding();
      // Closing the lobby withdraws the request: a room entered later reads nothing until a lobby asks again.
      undo.push(() => wantServerBranding(false));
      // The host changed hands (#884): a few seconds of "[Name] is hosting now".
      undo.push(
        onRoomHostEvent((event) => {
          if (event.kind !== "room-host-changed") return;
          st.hostChanged = { text: hostChangedText(st.room, event), until: Date.now() + HOST_CHANGED_MS };
          this.#redraw();
          this.#later(HOST_CHANGED_MS, () => this.#redraw());
        }),
      );
      undo.push(
        onChatPopout((open) => {
          if (open === st.popped) return;
          st.popped = open;
          this.#redraw();
        }),
      );
    }
    return undo;
  }

  /** The screen is going (its visit ended). */
  #dispose(): void {
    // Only the picker this visit opened (`LobbyNav.openModePicker`, through the same host): never the next visit's.
    this.#d.host.stopOwn(SCENES.roomModePicker);
    this.#d.host.stopOwn(SCENES.roomRunPicker);
    this.#d.host.stopOwn(SCENES.seatMove);
    this.leases.dispose();
  }

  /** Dev preview only: `?modes=1` opens the game mode picker over the made-up room. */
  openPreviewModes(): void {
    const { st } = this.#d.store;
    if (!st.preview || !this.openModes) return;
    this.openModes = false;
    const room = st.room;
    const mode = room.settings?.campaign
      ? "campaign"
      : room.competitive
        ? "competitive"
        : room.epic
          ? "epic"
          : "standard";
    this.nav.openModePicker(mode, (picked) => recordCall(`chooseMode(${picked})`));
  }

  #toBetween = false;

  /** The room's state arrived (public for the tests; the network reaches it through `attach`). */
  onState(state: RoomState): void {
    const { st } = this.#d.store;
    if (!this.alive()) return;
    // The co-host order just sent is only the wait for the room's answer: its answer (a new order) or a refusal ends it.
    if (
      st.coHostsSent &&
      (roomCoHostOrder(state).join() !== roomCoHostOrder(st.room).join() ||
        (state.refusal && state.refusal.seq !== st.refusalSeen))
    ) {
      st.coHostsSent = null;
    }
    st.room = state;
    this.#watchClaims(state);
    this.#watchReady(state);
    // A run is bound now: the earlier failure to bind one is no longer worth saying.
    if (state.settings?.campaign) st.bindFailed = null;
    if (state.role === "none") return;
    this.#bindCampaign(state);
    // A guest whose host has begun the steps between scenarios is taken to its page (`campaign-between/entry.ts`), once.
    if (!st.preview && !this.#toBetween && lobbyOpensBetween(state)) {
      this.#toBetween = true;
      this.#d.host.leave(SCENES.campaignBetween);
      return;
    }
    // The room was closed under this player (not a finished game): back to Play online, which says so.
    if (state.connection === "ended" && closedUnderPlayer(state.problem) && !st.opening) {
      this.nav.leaveClosed(state.problem!);
      return;
    }
    // A new lobby opens with a couple of open seats: the host changes the count with the stepper.
    if (state.role === "host" && state.connection === "connected" && state.settings && state.seats.length === 0) {
      if (!st.seatsDefaulted) {
        st.seatsDefaulted = true;
        // The host's settings from its last room, kept on this device, or the room's defaults.
        const kept = readHostSettings();
        // Two messages: a room that refuses the kept settings (an older Worker, the rate limit) still gets its seats.
        setLobby({ seats: seatSpecsOf(clampSeatCount(kept.seats ?? ROOM_SEATS_DEFAULT)), keep: false });
        if (hasKeptSettings(kept)) setLobby({ settings: kept.settings, keep: false });
      }
    }
    if (state.refusal && state.refusal.seq !== st.refusalSeen) {
      st.refusalSeen = state.refusal.seq;
      const words = refusalWords(state.refusal, state);
      if (words) this.say(wordsText(words));
    }
    if (st.chatWatch.update(state.chat).toEnd) st.chatToEnd += 1;
    void this.#flows.maybeStartTable();
    if (lobbyOpensGame(state) && !st.opening && performance.now() >= st.openAfter) void this.#flows.openGame();
    this.#redraw();
  }

  #keepWatch = false;

  /** A host in a room that already plays a run (rejoined after a reload) loads the binding without any picker. */
  #bindCampaign(state: RoomState): void {
    // A seat holder loads it too: it keeps the room's copy of the run and says which copy the device holds.
    if (state.role !== "none" && state.settings?.campaign && !this.#d.store.st.preview) {
      loadCampaignBinding()
        .then((room) => this.#watchKeeper(room))
        .catch(() => undefined);
    }
  }

  /** What this device's copy is doing (the keeper's reports) is drawn in the Resume line; read once, then on every report. */
  #watchKeeper(room: Awaited<ReturnType<typeof loadCampaignBinding>>): void {
    if (this.#keepWatch || !this.alive()) return;
    this.#keepWatch = true;
    const { st } = this.#d.store;
    const read = (): void => {
      st.keep = room.copyKeepReport();
      st.notKept = room.copyNotKept();
      this.#redraw();
    };
    this.#d.visit.add(room.onCopyKeep(read));
    read();
  }

  /** A line in the footer for a few seconds: a refusal, or why a button is off. */
  say(text: string): void {
    const { st } = this.#d.store;
    st.note = { text, until: performance.now() + NOTE_MS };
    this.#later(NOTE_MS + 50, () => {
      if (this.alive() && st.note && performance.now() >= st.note.until) {
        st.note = null;
        this.#redraw();
      }
    });
  }

  /** The host's activity line animates its ellipsis: the patched model when the dots moved, else null. */
  tickActivity(): LobbyPageModel | null {
    const activity = this.#d.store.st.activity;
    if (!activity || !this.model) return null;
    const dots = activityDots(performance.now(), appSession().settings.reducedMotion);
    if (dots === activity.dots) return null;
    activity.dots = dots;
    // Only the footer's words change: the page is patched, not drawn again.
    this.model = { ...this.model, footer: { ...this.model.footer, words: activity.words + dots } };
    return this.model;
  }

  // ---- Tabs -------------------------------------------------------------------------------------------------------------

  /** Each tab's list keeps where it was scrolled: the page draws one list at a time, so a tab's list is rebuilt on return. */
  chooseTab(tab: LobbyTab, focusKey?: string): void {
    const { st } = this.#d.store;
    const from = st.tab;
    const left = this.#d.page()?.scroller(from);
    if (left) this.#listScroll.set(from, placeOf(left));
    st.tab = tab;
    // The visit is owed to the next render that really finishes (`finish`), not to the turn begun above: a room update,
    // a resize or a language change may supersede that turn first, and the intent must outlive it.
    this.#visit.request(tab, focusKey);
    this.#d.store.changed();
  }

  /** LB / RB: the next or previous tab of a layout that has tabs. */
  stepTab(direction: 1 | -1): void {
    const model = this.model;
    const ids = model?.tabs?.tabs.map((tab) => tab.id as LobbyTab) ?? [];
    if (!model || ids.length === 0) return;
    const next = ids[Math.min(ids.length - 1, Math.max(0, ids.indexOf(model.active) + direction))]!;
    if (next === model.active) return;
    this.chooseTab(next, `tab:${next}`);
  }

  /** The right stick and Page Up / Down: the list the focused control is in, else the first list on screen. */
  scrollList(pixels: number): void {
    const page = this.#d.page();
    if (!page) return;
    const focused = this.#d.focused();
    const stop = focused ? (collectStops(page.renderRoot).find((s) => s.key === focused)?.element ?? null) : null;
    const list =
      (stop ? scrollerOf(stop) : null) ?? page.scroller("seats") ?? page.scroller("settings") ?? page.scroller("chat");
    list?.scrollBy({ top: pixels });
  }

  // ---- Drawing ----------------------------------------------------------------------------------------------------------

  /** The page's model from the room and the screen's decisions. */
  buildModel(size: { readonly width: number; readonly height: number }, glyphs: ControlGlyphs): LobbyPageModel {
    const { st } = this.#d.store;
    const { width, height, phone, gutter } = campaignFrameOf(size);
    this.leases.begin();
    this.keyed.clear();
    glyphs.reset();
    const api: RoomApi = st.preview && PREVIEW_API ? PREVIEW_API : REAL_API;
    const ctx: ModelCtx = {
      st,
      leases: this.leases,
      installed: installedPacks(),
      phone,
      gutter,
      actions: this.keyed,
      ops: this.nav,
      api,
    };
    const back = phone ? null : (glyphs.glyph("back", ["cancel"], "paper", 44, "inside") ?? null);
    const model = buildPage(ctx, this.#table, { width, height, now: performance.now(), backGlyph: back });
    glyphs.settled();
    this.model = model;
    return model;
  }

  /** After the page has rendered: drop presses armed for another meaning, and read the stops (the covered chat's dropped). */
  read(page: McRoomLobbyPage, model: LobbyPageModel): { order: string[]; stops: FocusStop[] } {
    this.leases.end();
    const found = lobbyMeanings(page);
    for (const element of staleLobbyButtons(this.#meanings, found)) cancelPressesWithin(element);
    this.#meanings = new Map([...found].map(([stop, { meaning }]) => [stop, meaning] as const));
    const chat = page.renderRoot.querySelector<HTMLElement>(".chat");
    const floating = model.mode === "float" && model.chatOpen && chat ? viewportBox(chat) : null;
    return lobbyStopsOf(page, floating, (key) => this.#d.focusKey(key));
  }

  /** What a tab switch still owes its new tab (the list's place and a focus), once the stops are registered. */
  finish(page: McRoomLobbyPage): void {
    const visit = this.#visit.take(this.#d.store.st.tab);
    if (!visit) return;
    const list = page.scroller(visit.tab);
    const top = restoreTop(visit.tab, this.#listScroll.get(visit.tab));
    if (list && top !== null) list.scrollTop = top;
    if (visit.focusKey) this.#d.focusKey(visit.focusKey);
  }
}
