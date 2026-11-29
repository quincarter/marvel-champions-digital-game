/**
 * The room's deck picker (issue #880): the decks on THIS device, saved, imported and precon, as tiles or rows with the hero's
 * picture, searched with the shared fuzzy match. A seated player picks one for their seat; the host presets one for any
 * seat. It only chooses: whether a deck may be seated is the engine's verdict on each `DeckOption`.
 *
 * **The screen is one custom element**, `mc-room-deck-picker-page` (`views/room-deck-picker`). This scene mounts it, sets its
 * model (`room-deck-picker/picker-page-model.ts`), handles the typed `mc-room-picker` event and the fields' accepted text,
 * and keeps what is a decision: the picks, the busy gate, the focus route, the card hover popover and navigation.
 */
import Phaser from "phaser";
import "@mc/ui";
import "../views/room-deck-picker/mc-room-deck-picker-page/mc-room-deck-picker-page.js";
import { cancelPressesWithin } from "@mc/ui";
import { PictureLeases } from "../dom/picture-leases.js";
import { currentPool } from "../content/pool.js";
import type { CardEvents } from "../dom/card-events.js";
import { bindRegionCards, type RegionCards } from "../ui/region-card-interaction.js";
import { ControlGlyphs } from "../dom/control-glyphs.js";
import { domFocusRing } from "../dom/dom-ring.js";
import { mountElement, type MountedElement } from "../dom/element-region.js";
import { SceneRender } from "../dom/scene-render.js";
import { bindStopFocus, collectStops, focusStopsOf } from "../dom/element-stops.js";
import {
  ROOM_PICKER_EVENT,
  type PickerViewMode,
  type RoomPickerEvent,
} from "../components/room-deck-picker/room-deck-picker.types.js";
import { onArtChange, onLanguageChange } from "../language-change.js";
import { onRoomState, roomState, warmDeckWorker, type RoomState } from "../platform/room.js";
import { surface } from "../tokens.js";
import { campaignFrame } from "../ui/campaign-chrome.js";
import { type HoverPreview, resetHoverCards } from "../ui/card-hover-preview.js";
import { cssOf } from "../ui/theme.js";
import { fadeScreenIn, goToScreen } from "../ui/transitions.js";
import { deckDetailsOf, type DeckDetails } from "../view/room-deck-details-model.js";
import { readPickerView, writePickerView } from "../view/room-deck-picker-layout.js";
import type { PickerRow } from "../view/room-deck-picker-model.js";
import type { DeckBuilderSceneData } from "./deck-builder.js";
import { FocusRoute, type FocusStop } from "./focus-route.js";
import { SCENES } from "./keys.js";
import { PickerDecks, reducedMotion } from "./room-deck-picker/picker-decks.js";
import {
  installPickerDebug,
  notUsableNote,
  seatGone,
  type RoomDeckPickerData,
  type RoomDeckPickerReturn,
} from "./room-deck-picker/picker-data.js";
import { bindPickerFields, IMPORT_FIELD, SEARCH_FIELD } from "./room-deck-picker/picker-fields.js";
import { PickerImport } from "./room-deck-picker/picker-import.js";
import { pickerPageModelOf } from "./room-deck-picker/picker-page-model.js";
import { sendDeck } from "./room-deck-picker/picker-send.js";
import { bindTextFieldEscape } from "./text-field-escape.js";

/** How long a note about what the room refused stays above the list. */
const NOTE_MS = 6000;
/** A page of the list, as a share of its height (PageUp / PageDown, the shoulder buttons). */
const PAGE = 0.85;
const SEARCH = SEARCH_FIELD;

export type { RoomDeckPickerData, RoomDeckPickerReturn } from "./room-deck-picker/picker-data.js";

type CaretField = HTMLElement & { readonly focused?: boolean; blurInput?: () => void };

export class RoomDeckPickerScene extends Phaser.Scene {
  #seat = "";
  #preset = false;
  #preview = false;
  #state: RoomState = roomState();
  #query = "";
  readonly #imp = new PickerImport();
  #mounted: MountedElement<HTMLElementTagNameMap["mc-room-deck-picker-page"]> | null = null;
  #decks!: PickerDecks;
  readonly #leases = new PictureLeases();
  #glyphs!: ControlGlyphs;
  #hover: HoverPreview | null = null;
  #cards: CardEvents | null = null;
  #cardUi: RegionCards | null = null;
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
  /** Every render's settle: only a settled, current render is wired, and a closed scene finishes nothing. */
  readonly #turns = new SceneRender(() => this.#alive);

  constructor() {
    super(SCENES.roomDeckPicker);
  }

  init(data: RoomDeckPickerData): void {
    this.#seat = data.seat;
    this.#preset = data.preset;
    this.#preview = __MC_TEST_HOOKS__ && data.preview !== undefined;
    this.#state = this.#preview ? data.preview! : roomState();
    this.#query = "";
    this.#note = null;
    this.#imp.reset();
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
    this.#turns.reopen();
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
    element.addEventListener(ROOM_PICKER_EVENT, (event) => this.#handle(event.detail));
    bindPickerFields(element, {
      typing: (typing) => (this.#typing = typing),
      text: (field, text) => {
        if (this.#picking) return;
        if (field === SEARCH) {
          this.#query = text;
          this.#listFromTop = true;
          this.#compose();
        } else this.#imp.text = text;
      },
      submit: (text) => {
        if (this.#picking) return;
        this.#imp.text = text;
        void this.#import();
      },
    });
    resetHoverCards(this);
    this.#cardUi = bindRegionCards(this, region, { fallbackFace: { kind: "hero" }, blocked: () => this.#typing });
    this.#cards = this.#cardUi.cards;
    this.#hover = this.#cardUi.hover;
    this.#glyphs = new ControlGlyphs(this, () => this.#compose());
    // A pad leaves a field it put the caret in (before the route, as the other screens do).
    for (const key of [SEARCH, IMPORT_FIELD]) {
      bindTextFieldEscape(this, () => {
        // Asked about every frame: a field is looked for (a walk of the whole page) only while one has the caret.
        if (!this.#typing) return null;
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
      this.#turns.close();
      this.#imp.reset();
      this.#picking = false;
      this.#pickGen += 1;
      this.#off?.();
      this.#off = null;
      offArt();
      offLanguage();
      this.#leases.dispose();
      this.#glyphs.dispose();
      this.scale.off("resize", this.#compose, this);
      this.#cardUi?.destroy();
      this.#cardUi = null;
      this.#cards = null;
      this.#hover = null;
      this.#decks.destroy();
      this.#mounted = null;
    });
    if (!this.#preview) {
      this.#off = onRoomState((state) => {
        if (!this.#alive) return;
        this.#state = state;
        // The seat is no longer mine (taken back, released), or the room ended: nothing to choose for.
        if (seatGone(state, this.#seat, this.#preset)) this.#back();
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
        return this.#openBuilder(null);
      case "import-toggle":
        this.#imp.open = !this.#imp.open;
        this.#compose();
        if (this.#imp.open) void this.#focusField(IMPORT_FIELD);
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
        else if (found) this.#openBuilder(found);
      }
    }
  }

  /** Puts the caret in a field once the page has drawn it. */
  async #focusField(key: string): Promise<void> {
    const page = this.#mounted?.element;
    if (page)
      await this.#turns.after(page, () =>
        (this.#field(key) as (CaretField & { focusInput?: () => void }) | null)?.focusInput?.(),
      );
  }

  /** Opens the details of a deck; switching decks with one already open just swaps it. */
  #select(row: PickerRow): void {
    this.#selected = row.id;
    this.#compose();
    if (this.#route?.focused != null) void this.#focusAfterRender("panel:use");
  }

  async #focusAfterRender(key: string): Promise<void> {
    const page = this.#mounted?.element;
    if (page) await this.#turns.after(page, () => this.#route?.focusKey(key));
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

  async #pick(row: PickerRow): Promise<void> {
    if (!row.seatable) {
      this.#say(notUsableNote(row));
      this.#compose();
      return;
    }
    const gen = ++this.#pickGen;
    const result = await sendDeck({
      seat: this.#seat,
      preset: this.#preset,
      preview: this.#preview,
      deckId: row.id,
      option: row.option,
      state: this.#state,
      busy: (on) => this.#busy(on),
      current: () => this.#alive && gen === this.#pickGen,
    });
    if (result.kind === "stale") return;
    if (result.kind === "ok") return this.#back();
    this.#say(result.note);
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

  /**
   * The deck builder, on a new deck or on `row`'s; Back (or a Save then Back) returns here, on the deck just built or edited.
   * A dev preview carries its made-up room through the builder and back; a live room needs nothing: it lives in a worker.
   */
  #openBuilder(row: PickerRow | null): void {
    if (row ? this.#preview : this.#imp.flight.busy) return;
    this.#leaving = true;
    this.scale.off("resize", this.#compose, this);
    const data: RoomDeckPickerReturn = {
      seat: this.#seat,
      preset: this.#preset,
      ...(this.#preview ? { preview: this.#state } : {}),
      ...(row ? { focusDeckId: row.id } : {}),
    };
    goToScreen(this, SCENES.deckBuilder, {
      ...(row ? { deck: row.option.deck } : {}),
      returnTo: { key: SCENES.roomDeckPicker, data },
    } satisfies DeckBuilderSceneData);
  }

  async #import(): Promise<void> {
    if (this.#leaving || this.#picking) return;
    await this.#imp.run(this.#decks, {
      alive: () => this.#alive,
      say: (text) => this.#say(text),
      reload: (id) => this.#reload(id),
      redraw: () => this.#compose(),
    });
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
      importOpen: this.#imp.open,
      importText: this.#imp.text,
      importBusy: this.#imp.flight.busy,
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
    this.#turns.render(element, () => {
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
    installPickerDebug({
      hoverKey: () => this.#hover?.shownKey ?? null,
      hoverCards: () => this.#cards?.hovered().size ?? 0,
      actions: () => [...this.#stops.keys()],
    });
  }
}
