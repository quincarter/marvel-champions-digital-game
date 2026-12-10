/**
 * What the room deck picker does when the player presses something: open a deck's details, pick it for the seat, switch the
 * view, import from MarvelCDB, open the deck builder, back out. It holds nothing but the screen's decisions
 * (`shared/stores/room-deck-picker.store.ts`) and talks to the room and the device's decks; the routed page
 * (`views/room-deck-picker/mc-room-deck-picker-route`) draws the store and hands every event here. It only chooses: whether
 * a deck may be seated is the engine's verdict on each `DeckOption`.
 */
import { cancelPressesWithin } from "@mc/ui";
import { type PickerViewMode, type RoomPickerEvent } from "../../components/room-deck-picker/room-deck-picker.types.js";
import { onRoomState } from "../../platform/room.js";
import { isVisitEnded, type RouteVisit, type VisitTimer } from "../../router/route-visit.js";
import type { ScreenHost } from "../../services/screen-host.js";
import type { RoomDeckPickerStore } from "../../shared/stores/room-deck-picker.store.js";
import { writePickerView } from "../../view/room-deck-picker-layout.js";
import type { PickerRow } from "../../view/room-deck-picker-model.js";
import type { DeckBuilderSceneData } from "../deck-builder.js";
import { SCENES } from "../keys.js";
import { notUsableNote, seatGone, type RoomDeckPickerReturn } from "./picker-data.js";
import { IMPORT_FIELD } from "./picker-fields.js";
import { sendDeck } from "./picker-send.js";

/** How long a note about what the room refused stays above the list. */
export const NOTE_MS = 6000;

export interface PickerFlowDeps {
  readonly host: ScreenHost;
  readonly store: RoomDeckPickerStore;
  /**
   * The page's visit (`router/route-visit.ts`): the flow stops when it ends, its timers are the visit's, and an await that
   * touches the screen settles only while it lasts.
   */
  readonly visit: Pick<RouteVisit, "alive" | "guard" | "setTimeout" | "add">;
  /** Runs `fn` once the page has drawn what the store holds now (a focus after a render). */
  readonly afterRender: (fn: () => void) => Promise<boolean>;
  /** The focus service's focused key, if any. */
  readonly focused: () => string | null;
  readonly focusKey: (key: string) => void;
  /** A text field of the controls, by stop key. */
  readonly field: (key: string) => { focusInput?: () => void } | null;
  /** The page element: armed presses under it are dropped when a deck is on its way. */
  readonly page: () => HTMLElement | null;
  /** Forgets the field with the caret (a veil went up over the page). */
  readonly releaseCaret: () => void;
}

export class PickerFlow {
  readonly #d: PickerFlowDeps;
  #off: (() => void) | null = null;
  #timer: VisitTimer | null = null;

  constructor(deps: PickerFlowDeps) {
    this.#d = deps;
    deps.visit.add(() => this.stop());
  }

  /** The visit is alive and its screen is still up. */
  #alive(): boolean {
    return this.#d.visit.alive && this.#d.host.alive();
  }

  /** The room's state follows the network: a seat that is no longer this player's sends them back. */
  listen(): void {
    const { store } = this.#d;
    if (store.preview) return;
    this.#off = onRoomState((state) => {
      if (!this.#alive()) return;
      store.room = state;
      // The seat is no longer mine (taken back, released), or the room ended: nothing to choose for.
      if (seatGone(state, store.seat, store.preset)) this.back();
      else store.changed();
    });
  }

  /** The screen is going (its visit ended; the visit clears the note's timer itself). */
  stop(): void {
    this.#off?.();
    this.#off = null;
    this.#timer = null;
    const { store } = this.#d;
    store.imp.reset();
    store.picking = false;
    store.pickGen += 1;
  }

  /** Reads the device's decks again and, when `focus` is among them, opens its details. */
  async reload(focus: string | null): Promise<void> {
    const { store } = this.#d;
    const decks = store.decks;
    if (!decks) return;
    try {
      await this.#d.visit.guard(decks.reload());
    } catch (error) {
      // The page went while the decks were read: nothing to show them on.
      if (isVisitEnded(error)) return;
      throw error;
    }
    if (!this.#alive()) return;
    if (focus !== null && decks.has(focus)) {
      store.selected = focus;
      store.details = null;
    }
    store.changed();
    decks.askStatuses();
  }

  back(): void {
    const { store, host } = this.#d;
    if (store.leaving) return;
    store.leaving = true;
    // A campaign edit came from the Between scenarios page and goes back to it.
    if (store.campaignEdit) host.leave(SCENES.campaignBetween, store.preview ? { preview: store.room } : {});
    else host.leave(SCENES.roomLobby);
  }

  /** Back closes the open details first; with none open it leaves for the lobby. A deck on its way holds Back, like everything. */
  backOrClose(): void {
    const { store } = this.#d;
    if (store.picking) return;
    if (store.selected !== null) this.#close();
    else this.back();
  }

  #close(): void {
    this.#d.store.selected = null;
    this.#d.store.changed();
  }

  /** The search's text. */
  search(text: string): void {
    const { store } = this.#d;
    if (store.picking) return;
    store.query = text;
    store.listFromTop = true;
    store.changed();
  }

  /** The import link's text (kept for Import). */
  importText(text: string): void {
    if (!this.#d.store.picking) this.#d.store.imp.text = text;
  }

  importSubmit(text: string): void {
    const { store } = this.#d;
    if (store.picking) return;
    store.imp.text = text;
    void this.import();
  }

  handle(event: RoomPickerEvent): void {
    const { store } = this.#d;
    // Leaving already, or a deck is on its way: a second tap must not act.
    if (store.leaving || store.picking) return;
    const row = (id: string): PickerRow | undefined => store.rows.find((r) => r.id === id);
    switch (event.type) {
      case "back":
        return this.backOrClose();
      case "view":
        return this.#setView(event.mode);
      case "build":
        return this.#openBuilder(null);
      case "import-toggle":
        store.imp.open = !store.imp.open;
        store.changed();
        if (store.imp.open) void this.#focusField(IMPORT_FIELD);
        return;
      case "import-go":
        return void this.import();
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
        const found = store.rows.find((r) => r.id === store.selected);
        if (event.action === "close") this.#close();
        else if (found && event.action === "use") void this.#pick(found);
        else if (found) this.#openBuilder(found);
      }
    }
  }

  /** Puts the caret in a field once the page has drawn it. */
  async #focusField(key: string): Promise<void> {
    await this.#d.afterRender(() => this.#d.field(key)?.focusInput?.());
  }

  /** Opens the details of a deck; switching decks with one already open just swaps it. */
  #select(row: PickerRow): void {
    const { store } = this.#d;
    store.selected = row.id;
    store.changed();
    if (this.#d.focused() != null) void this.#d.afterRender(() => this.#d.focusKey("panel:use"));
  }

  #setView(mode: PickerViewMode): void {
    const { store } = this.#d;
    if (mode === store.view) return;
    store.view = mode;
    writePickerView(mode);
    store.listFromTop = true;
    store.changed();
  }

  /** A line above the list for a few seconds: what the room refused, or why a deck cannot be used. */
  #say(text: string): void {
    const { store } = this.#d;
    store.note = { text, until: performance.now() + NOTE_MS };
    store.changed();
    this.#timer?.cancel();
    this.#timer = this.#d.visit.setTimeout(() => {
      this.#timer = null;
      if (this.#alive() && store.note && performance.now() >= store.note.until) {
        store.note = null;
        store.changed();
      }
    }, NOTE_MS + 50);
  }

  async #pick(row: PickerRow): Promise<void> {
    const { store } = this.#d;
    if (!row.seatable) {
      this.#say(notUsableNote(row));
      return;
    }
    const gen = ++store.pickGen;
    const result = await sendDeck({
      seat: store.seat,
      preset: store.preset,
      campaignEdit: store.campaignEdit,
      preview: store.preview,
      deckId: row.id,
      option: row.option,
      state: store.room,
      busy: (on) => this.#busy(on),
      current: () => this.#alive() && gen === store.pickGen,
    });
    if (result.kind === "stale") return;
    if (result.kind === "ok") return this.back();
    this.#say(result.note);
  }

  /** The veil: a deck is on its way, so every control under it is inert (armed presses dropped) until the answer. */
  #busy(on: boolean): void {
    const { store } = this.#d;
    store.picking = on;
    const page = this.#d.page();
    if (on && page) {
      cancelPressesWithin(page);
      this.#d.releaseCaret();
    }
    store.changed();
  }

  /**
   * The deck builder, on a new deck or on `row`'s; Back (or a Save then Back) returns here, on the deck just built or edited.
   * A dev preview carries its made-up room through the builder and back; a live room needs nothing: it lives in a worker.
   */
  #openBuilder(row: PickerRow | null): void {
    const { store, host } = this.#d;
    if (row ? store.preview : store.imp.flight.busy) return;
    store.leaving = true;
    const data: RoomDeckPickerReturn = {
      seat: store.seat,
      preset: store.preset,
      ...(store.campaignEdit ? { campaignEdit: store.campaignEdit } : {}),
      ...(store.preview ? { preview: store.room } : {}),
      ...(row ? { focusDeckId: row.id } : {}),
    };
    host.leave(SCENES.deckBuilder, {
      ...(row ? { deck: row.option.deck } : {}),
      returnTo: { key: SCENES.roomDeckPicker, data },
    } satisfies DeckBuilderSceneData);
  }

  async import(): Promise<void> {
    const { store } = this.#d;
    const decks = store.decks;
    if (store.leaving || store.picking || !decks) return;
    await store.imp.run(decks, {
      alive: () => this.#alive(),
      say: (text) => this.#say(text),
      reload: (id) => this.reload(id),
      redraw: () => store.changed(),
    });
  }
}
