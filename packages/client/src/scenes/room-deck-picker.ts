/**
 * The room's deck picker (issue #880; Quin, 2026-11-20: every player brings their own hero and deck): the decks on THIS
 * device, saved, imported and precon, as tiles or rows with the hero's picture, searched with the shared fuzzy match
 * (`view/room-deck-picker-model.ts`). A seated player picks one for their seat ("Choose your deck"); the host picks one
 * for any seat ("Set deck", sent as a preset the holder may replace). Back returns to the lobby, which is still joined.
 *
 * The picker only chooses: whether a deck may be seated is the engine's verdict on each `DeckOption`, and the host's
 * engine judges the deck again at Start.
 *
 * **The screen is one custom element**, `mc-room-deck-picker-page` (`views/room-deck-picker`), composing the top bar, the
 * controls, the decks (`mc-deck-grid`), the open deck's details (`mc-deck-details`) and the "Sending your deck" veil. This
 * scene mounts it, sets its `model` (`picker-page-model.ts`), handles the typed `mc-room-picker` event and the two fields'
 * `mc-search` / `mc-submit` (each hands over the accepted text, never the live draft), and keeps what is a decision: the
 * picks, the busy gate, the focus route (its ring drawn in the panel layer), the card hover popover and navigation.
 */
import Phaser from "phaser";
import "@mc/ui";
import "../views/room-deck-picker/mc-room-deck-picker-page/mc-room-deck-picker-page.js";
import { cancelPressesWithin } from "@mc/ui";
import { PictureLeases } from "../dom/picture-leases.js";
import { currentPool } from "../content/pool.js";
import { CardEvents } from "../dom/card-events.js";
import { ControlGlyphs } from "../dom/control-glyphs.js";
import { domFocusRing } from "../dom/dom-ring.js";
import { mountElement, type MountedElement } from "../dom/element-region.js";
import { renderDeep } from "../dom/element-render.js";
import { bindStopFocus, collectStops, focusStopsOf } from "../dom/element-stops.js";
import {
  ROOM_PICKER_EVENT,
  type PickerViewMode,
  type RoomPickerEvent,
} from "../components/room-deck-picker/room-deck-picker.types.js";
import { t } from "../i18n/translate.js";
import { onArtChange, onLanguageChange } from "../language-change.js";
import { chooseDeck, onRoomState, presetDeck, roomState, warmDeckWorker, type RoomState } from "../platform/room.js";
import { surface } from "../tokens.js";
import { campaignFrame } from "../ui/campaign-chrome.js";
import { HoverPreview, resetHoverCards, screenHoverArea } from "../ui/card-hover-preview.js";
import { cssOf } from "../ui/theme.js";
import { fadeScreenIn, goToScreen } from "../ui/transitions.js";
import { ImportFlight } from "../view/import-flight.js";
import { deckDetailsOf, type DeckDetails } from "../view/room-deck-details-model.js";
import { readPickerView, writePickerView } from "../view/room-deck-picker-layout.js";
import type { PickerRow } from "../view/room-deck-picker-model.js";
import type { DeckBuilderSceneData } from "./deck-builder.js";
import { FocusRoute, type FocusStop } from "./focus-route.js";
import { SCENES } from "./keys.js";
import { PickerDecks, reducedMotion } from "./room-deck-picker/picker-decks.js";
import { pickerPageModelOf } from "./room-deck-picker/picker-page-model.js";
import { bindTextFieldEscape } from "./text-field-escape.js";

/** How long a note about what the room refused stays above the list. */
const NOTE_MS = 6000;
/** A page of the list, as a share of its height (PageUp / PageDown, the shoulder buttons). */
const PAGE = 0.85;
const SEARCH = "search";
const IMPORT_FIELD = "import-field";

export interface RoomDeckPickerData {
  /** The seat the deck goes to. */
  readonly seat: string;
  /** The host presetting a deck for the seat (it may hold another's); false: my own seat. */
  readonly preset: boolean;
  /** Dev only: a made-up room (`view/room-lobby-fixture.ts`) instead of the live one; nothing is sent. */
  readonly preview?: RoomState;
  /** Open on this deck's details: back from the deck builder, on the deck just edited. */
  readonly focusDeckId?: string;
}

/** `data` for the scene as the deck builder hands back to it (the seat, and in a dev preview the made-up room). */
export type RoomDeckPickerReturn = Pick<RoomDeckPickerData, "seat" | "preset" | "preview" | "focusDeckId">;

type CaretField = HTMLElement & { readonly focused?: boolean; blurInput?: () => void };

export class RoomDeckPickerScene extends Phaser.Scene {
  #seat = "";
  #preset = false;
  #preview = false;
  #state: RoomState = roomState();
  #query = "";
  #importOpen = false;
  #importText = "";
  readonly #importFlight = new ImportFlight();
  /** Bumped on every import and every visit: an answer for an older one is dropped. */
  #importGen = 0;
  #mounted: MountedElement<HTMLElementTagNameMap["mc-room-deck-picker-page"]> | null = null;
  #decks!: PickerDecks;
  readonly #leases = new PictureLeases();
  #glyphs!: ControlGlyphs;
  #hover: HoverPreview | null = null;
  #cards: CardEvents | null = null;
  #route: FocusRoute | null = null;
  #stops = new Map<string, FocusStop>();
  #rows: readonly PickerRow[] = [];
  #alive = false;
  #leaving = false;
  #typing = false;
  #picking = false;
  /** Bumped on every visit and every pick: an answer that arrives for an older one is ignored. */
  #pickGen = 0;
  #off: (() => void) | null = null;
  #note: { readonly text: string; readonly until: number } | null = null;
  /** Grid (the default) or list, remembered between visits. */
  #view: PickerViewMode = "grid";
  /** The deck whose details are open, by deck id. */
  #selected: string | null = null;
  #focusDeckId: string | null = null;
  #details: { readonly id: string; readonly details: DeckDetails } | null = null;
  /** Which deck the details last showed, so a new one reads from its top. */
  #shown: string | null = null;
  #listFromTop = false;
  #built = 0;

  constructor() {
    super(SCENES.roomDeckPicker);
  }

  init(data: RoomDeckPickerData): void {
    this.#seat = data.seat;
    this.#preset = data.preset;
    this.#preview = import.meta.env.DEV && data.preview !== undefined;
    this.#state = this.#preview ? data.preview! : roomState();
    this.#query = "";
    this.#note = null;
    this.#importOpen = false;
    this.#importText = "";
    this.#importGen += 1;
    this.#leaving = false;
    this.#typing = false;
    this.#picking = false;
    this.#pickGen += 1;
    this.#view = readPickerView();
    this.#selected = null;
    this.#focusDeckId = data.focusDeckId ?? null;
    this.#details = null;
    this.#shown = null;
    this.#listFromTop = false;
    this.#rows = [];
  }

  create(): void {
    this.#alive = true;
    // The deck worker boots and takes the packs while the player is still choosing, so Pick does not wait on it.
    if (!this.#preview) warmDeckWorker();
    this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
    this.#decks = new PickerDecks(
      () => this.#alive,
      () => {
        this.#details = null;
        this.#compose();
      },
    );
    const { width, height } = this.scale.gameSize;
    const mounted = mountElement(this, "mc-room-deck-picker-page", { x: 0, y: 0, width, height });
    this.#mounted = mounted;
    const { region, element } = mounted;
    this.#leases.watch(element);
    element.addEventListener(ROOM_PICKER_EVENT, (event) =>
      this.#handle((event as CustomEvent<RoomPickerEvent>).detail),
    );
    this.#bindFields(element);
    resetHoverCards(this);
    this.#cards = new CardEvents(region);
    this.#cards.onInspect = (cardId, face) =>
      this.scene.launch(SCENES.inspect, { card: { cardId, face: face ?? { kind: "hero" } } });
    this.#hover = new HoverPreview(this, {
      cardIds: () => this.#cards?.hovered() ?? new Map(),
      area: (pointer) => screenHoverArea(this, pointer, { blocked: () => this.#typing }),
    });
    region.forwardMouseMoves(() => this.#hover?.suppress());
    region.setHoles(() => {
      const popover = this.#hover?.shownRect;
      return popover ? [popover] : [];
    });
    this.#glyphs = new ControlGlyphs(this, () => this.#compose());
    // A pad leaves a field it put the caret in (before the route, as the other screens do).
    for (const key of [SEARCH, IMPORT_FIELD]) {
      bindTextFieldEscape(this, () => {
        const field = this.#field(key);
        return field ? { focused: field.focused ?? false, blur: () => field.blurInput?.() } : null;
      });
    }
    this.#route = new FocusRoute(this, {
      ring: domFocusRing,
      blocked: () => this.#typing || this.#picking,
      onCancel: () => this.#backOrClose(),
      primary: () => null,
      // The right stick, PageUp / PageDown and Home / End scroll what the focus is on: the details body from its own
      // buttons (or whenever the details are the whole screen), the decks otherwise.
      onScroll: (_dx, dy) => this.#scroller()?.scrollBy({ top: dy }),
      onPage: (direction) => {
        const scroller = this.#scroller();
        scroller?.scrollBy({ top: direction * scroller.clientHeight * PAGE });
      },
      onHomeEnd: (edge) => this.#scroller()?.scrollTo({ top: edge === "home" ? 0 : Number.MAX_SAFE_INTEGER }),
    });
    bindStopFocus(element, (key) => this.#route?.focusKey(key));
    this.scale.on("resize", this.#compose, this);
    const offArt = onArtChange(() => this.sys.isActive() && this.#compose());
    const offLanguage = onLanguageChange(() => {
      this.#details = null;
      if (this.sys.isActive()) this.#compose();
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.#alive = false;
      this.#importGen += 1;
      this.#picking = false;
      this.#pickGen += 1;
      this.#off?.();
      this.#off = null;
      offArt();
      offLanguage();
      this.#leases.dispose();
      this.#glyphs.dispose();
      this.scale.off("resize", this.#compose, this);
      this.#cards?.destroy();
      this.#hover?.destroy();
      this.#hover = null;
      this.#decks.destroy();
      this.#mounted = null;
    });
    if (!this.#preview) {
      this.#off = onRoomState((state) => {
        if (!this.#alive) return;
        this.#state = state;
        // The seat is no longer mine (taken back, released), or the room ended: nothing to choose for.
        if (this.#gone()) this.#back();
      });
    }
    this.#compose();
    fadeScreenIn(this);
    // Back from the deck builder: the deck just edited or built is open again, already in place.
    const wanted = this.#focusDeckId;
    this.#focusDeckId = null;
    void this.#reload(wanted);
  }

  /** A text field of the controls, found through the collected stops (never by a selector). */
  #field(key: string): CaretField | null {
    const page = this.#mounted?.element;
    return page
      ? ((collectStops(page).find((stop) => stop.key === key)?.element as CaretField | undefined) ?? null)
      : null;
  }

  /** The element that scrolls under the focus: the details body or the decks. */
  #scroller(): HTMLElement | null {
    const page = this.#mounted?.element;
    if (!page) return null;
    const focused = this.#route?.focused ?? null;
    const sheet = this.#selected !== null && page.model?.presentation === "sheet";
    return sheet || focused?.startsWith("panel:") ? page.detailsScroller : page.decksScroller;
  }

  /** Reads the device's decks again and, when `focus` is among them, opens its details. */
  async #reload(focus: string | null): Promise<void> {
    await this.#decks.reload();
    if (!this.#alive) return;
    if (focus !== null && this.#decks.has(focus)) {
      this.#selected = focus;
      this.#details = null;
    }
    this.#compose();
    this.#decks.askStatuses();
  }

  /** The seat cannot take a deck from this device now. */
  #gone(): boolean {
    const state = this.#state;
    if (state.role === "none" || state.connection === "ended") return true;
    const seat = state.seats.find((s) => s.id === this.#seat);
    if (!seat) return true;
    return this.#preset ? state.role !== "host" : !seat.mine;
  }

  #back(): void {
    if (this.#leaving) return;
    this.#leaving = true;
    this.scale.off("resize", this.#compose, this);
    goToScreen(this, SCENES.roomLobby);
  }

  /** Back closes the open details first; with none open it leaves for the lobby. A deck on its way holds Back, like everything. */
  #backOrClose(): void {
    if (this.#picking) return;
    if (this.#selected !== null) this.#close();
    else this.#back();
  }

  #close(): void {
    this.#selected = null;
    this.#compose();
  }

  #handle(event: RoomPickerEvent): void {
    // Leaving already, or a deck is on its way: a second tap must not act.
    if (this.#leaving || this.#picking) return;
    const row = (id: string): PickerRow | undefined => this.#rows.find((r) => r.id === id);
    switch (event.type) {
      case "back":
        return this.#backOrClose();
      case "view":
        return this.#setView(event.mode);
      case "build":
        return this.#build();
      case "import-toggle":
        this.#importOpen = !this.#importOpen;
        this.#compose();
        if (this.#importOpen) void this.#focusField(IMPORT_FIELD);
        return;
      case "import-go":
        return void this.#import();
      case "open": {
        const found = row(event.id);
        if (found) this.#select(found);
        return;
      }
      case "pick": {
        const found = row(event.id);
        if (found) void this.#pick(found);
        return;
      }
      case "panel": {
        const found = this.#rows.find((r) => r.id === this.#selected);
        if (event.action === "close") this.#close();
        else if (found && event.action === "use") void this.#pick(found);
        else if (found) this.#edit(found);
      }
    }
  }

  /** Listens to the two fields: each hands over the text the picker takes, never the field's live draft. */
  #bindFields(element: HTMLElement): void {
    const keyOf = (event: Event): string => (event.composedPath()[0] as HTMLElement | undefined)?.dataset?.stop ?? "";
    element.addEventListener("mc-search-focus", (event) => {
      this.#typing = (event as CustomEvent<{ focused: boolean }>).detail.focused;
    });
    element.addEventListener("mc-search", (event) => {
      const text = (event as CustomEvent<{ value: string }>).detail.value;
      if (this.#picking) return;
      const key = keyOf(event);
      if (key === SEARCH) {
        this.#query = text;
        this.#listFromTop = true;
        this.#compose();
      } else if (key === IMPORT_FIELD) this.#importText = text;
    });
    element.addEventListener("mc-submit", (event) => {
      if (this.#picking || keyOf(event) !== IMPORT_FIELD) return;
      this.#importText = (event as CustomEvent<{ value: string }>).detail.value;
      void this.#import();
    });
  }

  /** Puts the caret in a field once the page has drawn it. */
  async #focusField(key: string): Promise<void> {
    const page = this.#mounted?.element;
    if (page) await renderDeep(page);
    (this.#field(key) as (CaretField & { focusInput?: () => void }) | null)?.focusInput?.();
  }

  /** Opens the details of a deck; switching decks with one already open just swaps it. */
  #select(row: PickerRow): void {
    this.#selected = row.id;
    this.#compose();
    if (this.#route?.focused != null) void this.#focusAfterRender("panel:use");
  }

  async #focusAfterRender(key: string): Promise<void> {
    const page = this.#mounted?.element;
    if (page) await renderDeep(page);
    this.#route?.focusKey(key);
  }

  #setView(mode: PickerViewMode): void {
    if (mode === this.#view) return;
    this.#view = mode;
    writePickerView(mode);
    this.#listFromTop = true;
    this.#compose();
  }

  #say(text: string): void {
    this.#note = { text, until: this.time.now + NOTE_MS };
    this.time.delayedCall(NOTE_MS + 50, () => {
      if (this.#alive && this.#note && this.time.now >= this.#note.until) {
        this.#note = null;
        this.#compose();
      }
    });
  }

  /** Why Pick does nothing for a deck: still being checked (try again), or the deck's own reason. */
  #notUsable(row: PickerRow): string {
    return row.checking
      ? t("room.picker.stillChecking")
      : t("room.picker.notReady", { reason: row.blockedReason ?? "" });
  }

  async #pick(row: PickerRow): Promise<void> {
    if (!row.seatable) {
      this.#say(this.#notUsable(row));
      this.#compose();
      return;
    }
    if (this.#preview) {
      // Dev e2e hook: hold the answer, as a slow send would, so the veil's input gate can be checked.
      const hold = (globalThis as { __mcPickHold?: Promise<void> }).__mcPickHold;
      if (hold) {
        this.#busy(true);
        const held = ++this.#pickGen;
        await hold;
        if (!this.#alive || held !== this.#pickGen) return;
        this.#busy(false);
      }
      const calls = ((globalThis as { __mcRoomCalls?: string[] }).__mcRoomCalls ??= []);
      calls.push(`${this.#preset ? "presetDeck" : "chooseDeck"}(${this.#seat},${row.id})`);
      this.#back();
      return;
    }
    // At once, before anything is built: the press is seen even where the deck takes a while to send.
    this.#busy(true);
    const gen = ++this.#pickGen;
    const result = await (this.#preset ? presetDeck : chooseDeck)(this.#seat, row.option);
    if (!this.#alive || gen !== this.#pickGen) return;
    this.#busy(false);
    if (result.ok) {
      this.#back();
      return;
    }
    const seat = this.#state.seats.find((s) => s.id === this.#seat);
    const heldDeck = this.#preset && seat?.holder != null && seat.deck != null && seat.deck.preset !== true;
    this.#say(
      t(
        result.reason === "too-large"
          ? "room.picker.tooLarge"
          : result.reason === "not-seatable"
            ? "room.picker.refused"
            : result.reason === "no-worker"
              ? "room.picker.noWorker"
              : result.reason === "not-allowed" && heldDeck
                ? "room.deck.takeBackFirst"
                : "room.picker.gone",
      ),
    );
    this.#compose();
  }

  /** The veil: a deck is on its way, so every control under it is inert (armed presses dropped) until the answer. */
  #busy(on: boolean): void {
    this.#picking = on;
    const page = this.#mounted?.element;
    if (on && page) {
      cancelPressesWithin(page);
      this.#typing = false;
    }
    this.#compose();
  }

  /** The deck builder on a new deck; Back (or a Save then Back) returns here on the deck just built, ready to Pick. */
  #build(): void {
    if (this.#importFlight.busy) return;
    this.#leaving = true;
    this.scale.off("resize", this.#compose, this);
    goToScreen(this, SCENES.deckBuilder, {
      returnTo: { key: SCENES.roomDeckPicker, data: this.#returnData(null) },
    } satisfies DeckBuilderSceneData);
  }

  #returnData(focusDeckId: string | null): RoomDeckPickerReturn {
    return {
      seat: this.#seat,
      preset: this.#preset,
      // A dev preview carries its made-up room through the builder and back; a live room needs nothing: it lives in a worker.
      ...(this.#preview ? { preview: this.#state } : {}),
      ...(focusDeckId !== null ? { focusDeckId } : {}),
    };
  }

  /** The deck builder on this deck; Back (or a Save then Back) returns here with its details open. */
  #edit(row: PickerRow): void {
    if (this.#preview) return;
    this.#leaving = true;
    this.scale.off("resize", this.#compose, this);
    goToScreen(this, SCENES.deckBuilder, {
      deck: row.option.deck,
      returnTo: { key: SCENES.roomDeckPicker, data: this.#returnData(row.id) },
    } satisfies DeckBuilderSceneData);
  }

  /** Fetches the MarvelCDB deck typed in the link row, saves it on this device and opens its details. */
  async #import(): Promise<void> {
    if (this.#importFlight.busy || this.#leaving || this.#picking) return;
    const gen = ++this.#importGen;
    // Busy until the deck is saved and the list reloaded, not just until MarvelCDB answers: a second Enter during a
    // slow write would otherwise store the deck twice (`view/import-flight.ts`).
    await this.#importFlight.run(async () => {
      this.#compose();
      try {
        const result = await this.#decks.importFrom(this.#importText);
        if (!this.#alive || gen !== this.#importGen) return;
        if (!result.ok) {
          this.#say(result.message);
          return;
        }
        this.#importOpen = false;
        this.#importText = "";
        this.#say(result.note);
        await this.#reload(result.id);
      } catch (cause) {
        if (!this.#alive || gen !== this.#importGen) return;
        this.#say(cause instanceof Error ? cause.message : String(cause));
      }
    });
    if (this.#alive && gen === this.#importGen) this.#compose();
  }

  /** The page model from the current state, set on the page; the route's stops are read once it has drawn. */
  #compose(): void {
    const mounted = this.#mounted;
    if (!this.#alive || !mounted) return;
    const { region, element } = mounted;
    const frame = campaignFrame(this);
    region.setRect({ x: 0, y: 0, width: frame.width, height: frame.height });
    this.#leases.begin();
    this.#glyphs.reset();
    resetHoverCards(this);
    const { model, rows, open } = pickerPageModelOf({
      scene: this,
      width: frame.width,
      phone: frame.phone,
      formFactor: frame.formFactor,
      state: this.#state,
      seat: this.#seat,
      preset: this.#preset,
      options: this.#decks.options,
      query: this.#query,
      view: this.#view,
      selected: this.#selected,
      importOpen: this.#importOpen,
      importText: this.#importText,
      importBusy: this.#importFlight.busy,
      note: this.#note && this.time.now < this.#note.until ? this.#note.text : null,
      picking: this.#picking,
      reducedMotion: reducedMotion(),
      leases: this.#leases,
      glyphs: this.#glyphs,
      detailsFor: (row) => {
        if (this.#details?.id !== row.id) this.#details = { id: row.id, details: deckDetailsOf(row, currentPool()) };
        return this.#details.details;
      },
    });
    this.#rows = rows;
    element.model = model;
    const stamp = ++this.#built;
    void renderDeep(element).then(() => {
      if (stamp !== this.#built || !this.#alive) return;
      this.#leases.end();
      this.#glyphs.settled();
      this.#afterRender(open, model.presentation === "sheet");
    });
  }

  /** Scroll resets, the route's stops (read from the drawn page) and the hover popover. */
  #afterRender(open: PickerRow | null, sheet: boolean): void {
    const mounted = this.#mounted;
    if (!mounted) return;
    const { region, element } = mounted;
    if (this.#listFromTop) {
      const scroller = element.decksScroller;
      if (scroller) scroller.scrollTop = 0;
      this.#listFromTop = false;
    }
    const shownId = open?.id ?? null;
    if (this.#shown !== shownId) {
      const scroller = element.detailsScroller;
      if (scroller) scroller.scrollTop = 0;
      this.#shown = shownId;
    }
    const stops = focusStopsOf(element, (target) => region.rectOf(target));
    // A sheet covers the whole screen: nothing under it is shown, so nothing under it can be pressed.
    if (open && sheet)
      for (const key of [...stops.keys()]) if (key !== "back" && !key.startsWith("panel:")) stops.delete(key);
    this.#stops = stops;
    this.#route?.set([...stops.keys()], stops);
    this.#hover?.onDraw();
    if (import.meta.env.DEV) {
      // Dev e2e hook: the card the hover popover shows, and how many cards it could show right now.
      (window as unknown as { __mcDeckPickerDebug?: unknown }).__mcDeckPickerDebug = {
        hoverKey: () => this.#hover?.shownKey ?? null,
        hoverCards: () => this.#cards?.hovered().size ?? 0,
        actions: () => [...this.#stops.keys()],
      };
    }
  }
}
