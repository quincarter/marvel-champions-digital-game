/**
 * A room's lobby (issue #880, docs/live-game-rooms.md section 8): the code and a Copy link button, the people in the
 * room, the seats (one per hero the host set up) with who holds each, the table's settings (the host's to change,
 * everyone's to read) and chat. The host sets the table up with the existing New game flow in room mode and presses
 * Start once every seat is held; a guest follows the started game as a watcher with their seats marked.
 *
 * The room owns every fact on this screen (`platform/room.ts`, `RoomState`). **The screen is one custom element**,
 * `mc-room-lobby-page` (`views/room-lobby/`), composing the sections in `components/room-lobby/`. This scene mounts it, sets
 * its `model` from the room's state (`scenes/room-lobby/lobby-page-model.ts`), handles its one `mc-room-lobby` event
 * (`lobby-actions.ts`) and keeps what is a decision: the tab, the chat's window, the focus route, the card hover and
 * navigation. Layout is the page's CSS; every press is a tap, so a swipe that ends over a button fires nothing (#227).
 */
import "@mc/ui";
import Phaser from "phaser";
import type { CardId } from "@mc/content";
import { cancelPressesWithin, type McTextField } from "@mc/ui";
import { PackLeases, refreshPackArt } from "../../art/pack-art.js";
import type { McChatCompose } from "../../components/room-chat/mc-chat-compose/McChatCompose.js";
import { deepQuery } from "../../components/room-lobby/room-lobby.deep.js";
import { lobbyMeanings, staleLobbyButtons } from "../../components/room-lobby/room-lobby.meanings.js";
import type { LobbyEvent, LobbyPageModel } from "../../components/room-lobby/room-lobby.types.js";
import { CardEvents } from "../../dom/card-events.js";
import { ControlGlyphs } from "../../dom/control-glyphs.js";
import { domFocusRing } from "../../dom/dom-ring.js";
import { mountElement, type MountedElement } from "../../dom/element-region.js";
import { settleElements } from "../../dom/element-settle.js";
import { bindStopFocus, scrollerOf } from "../../dom/element-stops.js";
import { onArtChange, onLanguageChange } from "../../language-change.js";
import {
  onChatPopout,
  onRoomState,
  reportHostActivity,
  resyncTablePlan,
  roomState,
  setLobby,
  type RoomState,
} from "../../platform/room.js";
import { appSession } from "../../session.js";
import { surface } from "../../tokens.js";
import { HoverPreview, screenHoverArea } from "../../ui/card-hover-preview.js";
import { campaignFrame } from "../../ui/campaign-chrome.js";
import { cssOf } from "../../ui/theme.js";
import { fadeScreenIn, goToScreen } from "../../ui/transitions.js";
import { hasKeptSettings, readHostSettings } from "../../view/host-settings-memory.js";
import { activityDots } from "../../view/room-host-activity.js";
import {
  closedUnderPlayer,
  deckKeyOf,
  refusalWords,
  startResultWords,
  wordsText,
} from "../../view/room-lobby-model.js";
import { clampSeatCount, ROOM_SEATS_DEFAULT, seatSpecsOf } from "../../view/room-table-setup.js";
import { setSeatNote } from "../../view/room-seat-note.js";
import { FocusRoute, type FocusStop } from "../focus-route.js";
import { SCENES } from "../keys.js";
import { bindTextFieldEscape } from "../text-field-escape.js";
import type { ModelCtx } from "./lobby-buttons.js";
import { PREVIEW_API, REAL_API, recordCall, type RoomApi } from "./lobby-api.js";
import { LobbyActions } from "./lobby-actions.js";
import { watchKeyboard } from "./lobby-keyboard.js";
import { LobbyNav } from "./lobby-nav.js";
import { buildPage } from "./lobby-page-model.js";
import { LobbyFlows } from "./lobby-start.js";
import { LobbyState, NOTE_MS } from "./lobby-state.js";
import { lobbyStops } from "./lobby-stops.js";
import { installedPacks, LobbyTable } from "./lobby-table.js";
import "../../views/room-lobby/mc-room-lobby-page/mc-room-lobby-page.js";

export interface RoomLobbyData {
  /** Dev only: a made-up room to draw (`view/room-lobby-fixture.ts`) instead of the live one. */
  readonly preview?: RoomState;
  /** Dev only: show the refusal a Start with refused decks would (the preview's seats 1 and 3 refused). */
  readonly startResult?: "decks";
  /** The room refused the host's game start as the lobby had changed: Start is offered again with the usual words. */
  readonly startRefused?: "lobby-changed";
  /** Dev only: open the game mode picker over the preview room (`?screen=room-lobby&modes=1`). */
  readonly openModes?: boolean;
}

type PageElement = HTMLElementTagNameMap["mc-room-lobby-page"];

export class RoomLobbyScene extends Phaser.Scene {
  readonly #st = new LobbyState();
  readonly #leases = new PackLeases();
  readonly #table = new LobbyTable(this.#st);
  readonly #keyed = new Map<string, () => void>();
  #mounted: MountedElement<PageElement> | null = null;
  #route: FocusRoute | null = null;
  #glyphs: ControlGlyphs | null = null;
  #hover: HoverPreview | null = null;
  #cards: CardEvents | null = null;
  #model: LobbyPageModel | null = null;
  #stops = new Map<string, FocusStop>();
  #meanings = new Map<string, string>();
  #alive = false;
  #typing = false;
  #openModes = false;
  #built = 0;
  #off: (() => void) | null = null;
  #flows!: LobbyFlows;
  #nav!: LobbyNav;
  #actions!: LobbyActions;
  readonly #redraw = (): void => this.#draw();

  constructor() {
    super(SCENES.roomLobby);
    // One stable object that picks the real or the recording API at each call: `host` is spread into every helper's deps, so
    // a getter on it would be read once, here, before `init` knows whether this is the dev preview.
    const st = this.#st;
    const api = Object.fromEntries(
      Object.keys(REAL_API).map((name) => [
        name,
        (...args: unknown[]) =>
          (
            (st.preview && PREVIEW_API ? PREVIEW_API : REAL_API) as unknown as Record<string, (...a: unknown[]) => void>
          )[name]!(...args),
      ]),
    ) as unknown as RoomApi;
    const host = {
      st,
      leases: this.#leases,
      alive: () => this.#alive,
      redraw: () => this.#draw(),
      say: (text: string) => this.#say(text),
      now: () => this.time.now,
      later: (ms: number, fn: () => void) => void this.time.delayedCall(ms, fn),
      api,
    };
    const control = {
      scene: this,
      stopRedraw: () => this.scale.off("resize", this.#redraw),
      resumeRedraw: () => this.scale.on("resize", this.#redraw),
      die: () => (this.#alive = false),
    };
    this.#flows = new LobbyFlows({ ...host, ...control, table: this.#table });
    this.#nav = new LobbyNav({ ...host, ...control, flows: () => this.#flows });
    this.#actions = new LobbyActions({
      ...host,
      nav: this.#nav,
      flows: this.#flows,
      keyed: () => this.#keyed,
      field: () => this.#field(),
      touch: false,
      onTab: (tab) => this.#chooseTab(tab),
    });
  }

  init(data: RoomLobbyData): void {
    const preview = import.meta.env.DEV && data?.preview !== undefined;
    this.#st.reset(preview, preview ? data.preview! : roomState());
    this.#openModes = import.meta.env.DEV && data?.openModes === true;
    this.#listScroll.clear();
    this.#mounted = null;
    this.#model = null;
    if (preview && data.startResult === "decks") {
      const refused = [
        {
          seat: "s1",
          code: "illegal" as const,
          reason: "Spider-Man (Justice) needs 40 to 50 cards; this deck has 38.",
        },
        { seat: "s3", code: "mod-missing" as const, reason: "The host does not have the pack fan-pack." },
      ];
      this.#st.refused = refused.map((r) => ({
        ...r,
        deckKey: deckKeyOf(this.#st.room.seats.find((seat) => seat.id === r.seat)?.deck ?? null),
      }));
      this.#st.startResult = startResultWords({ ok: false, reason: "decks", refused }, this.#st.room);
    }
    if (data?.startRefused === "lobby-changed")
      this.#st.startResult = startResultWords({ ok: false, reason: "lobby-changed" }, this.#st.room);
  }

  create(): void {
    const st = this.#st;
    this.#alive = true;
    this.#typing = false;
    this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
    setSeatNote(null);
    if (st.room.role === "none") {
      goToScreen(this, SCENES.title);
      return;
    }
    const { width, height } = this.scale.gameSize;
    const mounted = mountElement(this, "mc-room-lobby-page", { x: 0, y: 0, width, height });
    this.#mounted = mounted;
    const { region, element } = mounted;
    element.addEventListener("mc-room-lobby", (event) => this.#alive && this.#actions.on(event.detail));
    element.addEventListener("mc-room-chat", (event) => this.#actions.send(event.detail.via === "enter"));
    element.addEventListener("mc-input", (event) => this.#actions.typed(event.detail.value));
    element.addEventListener("mc-field-focus", (event) => (this.#typing = event.detail.focused));
    // A pack picture's blob URL went stale before its lazy image loaded: read it again, once.
    element.addEventListener("mc-image-error", (event) => {
      const { key, src } = event.detail;
      if (key !== undefined) refreshPackArt(key, src ?? undefined);
    });
    this.#cards = new CardEvents(region);
    this.#cards.onInspect = (cardId, face) =>
      this.scene.launch(SCENES.inspect, { card: { cardId: cardId as CardId, face: face ?? { kind: "hero" } } });
    this.#hover = new HoverPreview(this, {
      cardIds: () => this.#cards?.hovered() ?? new Map(),
      area: (pointer) => screenHoverArea(this, pointer, { blocked: () => this.#typing }),
    });
    region.forwardMouseMoves(() => this.#hover?.suppress());
    region.setHoles(() => {
      const popover = this.#hover?.shownRect;
      return popover ? [popover] : [];
    });
    this.#glyphs = new ControlGlyphs(this, () => this.#draw());
    bindTextFieldEscape(this, () => {
      const field = this.#field();
      return field ? { focused: field.isFocused, blur: () => field.blurInput() } : null;
    });
    this.#route = new FocusRoute(this, {
      ring: domFocusRing,
      blocked: () => this.#typing,
      onCancel: () => this.#nav.leave(),
      primary: () => (this.#stops.has("start") ? "start" : null),
      // LB / RB step through the tabs; the right stick and Page Up / Down scroll the list the focus is in.
      onTab: (direction) => this.#stepTab(direction),
      onScroll: (_dx, dy) => this.#scrollList(dy),
      onPage: (direction) => this.#scrollList(direction * Math.max(80, this.scale.gameSize.height * 0.6)),
    });
    bindStopFocus(element, (key) => this.#route?.focusKey(key));
    this.scale.on("resize", this.#redraw);
    // The host is back in the lobby: its setup status line (if it was showing one) is over.
    if (!st.preview && st.isHost()) {
      reportHostActivity("idle");
      // Back from a game with the draft kept: the room cleared the plan at its start, so it is sent again.
      resyncTablePlan();
    }
    watchKeyboard(
      this,
      () => st.covered,
      (covered) => {
        st.covered = covered;
        st.chatToEnd += 1;
        if (this.#alive) this.#draw();
      },
    );
    // A pack's picture that resolves later (a hero's scan, once its pack has loaded) draws in place of the blank.
    const offArt = onArtChange(() => this.#alive && this.sys.isActive() && this.#draw());
    const offLanguage = onLanguageChange(() => this.#alive && this.sys.isActive() && this.#draw());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      offArt();
      offLanguage();
      this.#off?.();
      this.#off = null;
      this.#alive = false;
      if (this.scene.isActive(SCENES.roomModePicker)) this.scene.stop(SCENES.roomModePicker);
      this.scale.off("resize", this.#redraw);
      this.#cards?.destroy();
      this.#hover?.destroy();
      this.#hover = null;
      this.#glyphs?.dispose();
      this.#leases.dispose();
      this.#mounted = null;
    });
    this.#draw();
    fadeScreenIn(this);
    if (st.preview && this.#openModes) {
      this.#openModes = false;
      this.#nav.openModePicker(st.room.competitive ? "competitive" : st.room.epic ? "epic" : "standard", (mode) =>
        recordCall(`chooseMode(${mode})`),
      );
    }
    if (st.preview && import.meta.env.DEV) {
      // Dev e2e hook: a live room update (a seat's holder changes) while a press is armed, with nothing sent.
      (window as unknown as { __mcLobbyPatchSeat?: unknown }).__mcLobbyPatchSeat = (
        id: string,
        patch: object,
      ): void => {
        st.room = { ...st.room, seats: st.room.seats.map((seat) => (seat.id === id ? { ...seat, ...patch } : seat)) };
        this.#draw();
      };
    }
    if (!st.preview) {
      this.#off = onRoomState((state) => this.#onState(state));
      const offPopout = onChatPopout((open) => {
        if (open === st.popped) return;
        st.popped = open;
        if (this.#alive) this.#draw();
      });
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, offPopout);
    }
  }

  // ---- State -------------------------------------------------------------------------------------------------------

  #onState(state: RoomState): void {
    const st = this.#st;
    if (!this.#alive) return;
    st.room = state;
    if (state.role === "none") return;
    // The room was closed under this player (not a finished game): back to Play online, which says so.
    if (state.connection === "ended" && closedUnderPlayer(state.problem) && !st.opening) {
      this.#nav.leaveClosed(state.problem!);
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
      if (words) this.#say(wordsText(words));
    }
    if (state.chat.length > st.chatCount) {
      st.chatCount = state.chat.length;
      st.chatToEnd += 1;
    }
    void this.#flows.maybeStartTable();
    if (state.role === "guest" && state.started && !st.opening && this.time.now >= st.openAfter)
      void this.#flows.openGame();
    this.#draw();
  }

  /** A line in the footer for a few seconds: a refusal, or why a button is off. */
  #say(text: string): void {
    const st = this.#st;
    st.note = { text, until: this.time.now + NOTE_MS };
    this.time.delayedCall(NOTE_MS + 50, () => {
      if (this.#alive && st.note && this.time.now >= st.note.until) {
        st.note = null;
        this.#draw();
      }
    });
  }

  /** The host's activity line in the footer animates its ellipsis without a full redraw. */
  override update(time: number): void {
    const activity = this.#st.activity;
    const page = this.#mounted?.element;
    if (!activity || !page || !this.#model) return;
    const dots = activityDots(time, appSession().settings.reducedMotion);
    if (dots === activity.dots) return;
    activity.dots = dots;
    this.#model = { ...this.#model, footer: { ...this.#model.footer, words: activity.words + dots } };
    page.model = this.#model;
  }

  // ---- Drawing -----------------------------------------------------------------------------------------------------

  /** Each tab's list keeps where it was scrolled: the page draws one list at a time, so a tab's list is rebuilt on return. */
  readonly #listScroll = new Map<"seats" | "settings" | "chat", number>();

  #chooseTab(tab: "seats" | "settings" | "chat"): void {
    const page = this.#mounted?.element;
    const from = this.#st.tab;
    const left = page?.scroller(from);
    if (left) this.#listScroll.set(from, left.scrollTop);
    this.#st.tab = tab;
    this.#draw();
    if (!page) return;
    void settleElements(page).then(() => {
      const list = page.scroller(tab);
      const top = this.#listScroll.get(tab);
      if (list && top !== undefined) list.scrollTop = top;
    });
  }

  #draw(): void {
    const mounted = this.#mounted;
    const glyphs = this.#glyphs;
    const st = this.#st;
    if (!this.#alive || !mounted || !glyphs || st.room.role === "none") return;
    const { width, height, phone, gutter } = campaignFrame(this);
    this.#leases.begin();
    this.#keyed.clear();
    glyphs.reset();
    const api: RoomApi = st.preview && PREVIEW_API ? PREVIEW_API : REAL_API;
    const ctx: ModelCtx = {
      st,
      leases: this.#leases,
      installed: installedPacks(),
      phone,
      gutter,
      actions: this.#keyed,
      ops: this.#nav,
      api,
    };
    const back = phone ? null : (glyphs.glyph("back", ["cancel"], "paper", 44, "inside") ?? null);
    const model = buildPage(ctx, this.#table, { width, height, now: this.time.now, backGlyph: back });
    glyphs.settled();
    this.#model = model;
    mounted.region.setRect({ x: 0, y: 0, width, height });
    mounted.element.covered = st.covered;
    mounted.element.model = model;
    const built = ++this.#built;
    void settleElements(mounted.element).then(() => {
      if (built !== this.#built || !this.#alive) return;
      this.#leases.end();
      this.#afterRender(mounted, model);
    });
  }

  /** After the page has rendered: drop presses armed for another meaning, hand the route its stops, refresh the hover. */
  #afterRender(mounted: MountedElement<PageElement>, model: LobbyPageModel): void {
    const found = lobbyMeanings(mounted.element);
    for (const element of staleLobbyButtons(this.#meanings, found)) cancelPressesWithin(element);
    this.#meanings = new Map([...found].map(([stop, { meaning }]) => [stop, meaning] as const));
    const chat = mounted.element.renderRoot.querySelector<HTMLElement>(".chat");
    const floating = model.mode === "float" && model.chatOpen && chat ? mounted.region.rectOf(chat) : null;
    const { order, stops } = lobbyStops(
      { element: mounted.element, rectOf: (target) => mounted.region.rectOf(target) },
      floating,
    );
    this.#stops = stops;
    this.#route?.set(order, stops);
    this.#hover?.onDraw();
  }

  /** LB / RB: the next or previous tab of a layout that has tabs. */
  #stepTab(direction: 1 | -1): void {
    const model = this.#model;
    const ids = model?.tabs?.tabs.map((tab) => tab.id as "seats" | "settings" | "chat") ?? [];
    if (!model || ids.length === 0) return;
    const next = ids[Math.min(ids.length - 1, Math.max(0, ids.indexOf(model.active) + direction))]!;
    if (next === model.active) return;
    this.#chooseTab(next);
    void settleElements(this.#mounted!.element).then(() => this.#route?.focusKey(`tab:${next}`));
  }

  /** The right stick and Page Up / Down: the list the focused control is in, else the first list on screen. */
  #scrollList(pixels: number): void {
    const page = this.#mounted?.element;
    if (!page) return;
    const focused = this.#route?.focused;
    const stop = focused ? deepQuery(page.renderRoot, `[data-stop="${focused}"]`) : null;
    const list =
      (stop ? scrollerOf(stop) : null) ?? page.scroller("seats") ?? page.scroller("settings") ?? page.scroller("chat");
    list?.scrollBy({ top: pixels });
  }

  /** The chat's text field, while the chat shows. */
  #field(): McTextField | null {
    const page = this.#mounted?.element;
    const chat = page
      ? deepQuery<HTMLElement & { compose?: McChatCompose | null }>(page.renderRoot, "mc-lobby-chat")
      : null;
    return chat?.compose?.field ?? null;
  }
}

export type { LobbyEvent };
