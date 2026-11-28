/**
 * A deck's options (GitHub #958): what a tap on a deck in Decks & Collection opens on a phone or tablet. The deck's
 * picture, name and status, then one button per action (`view/deck-actions.ts`): Play (or Add, for a community deck),
 * Edit, View cards, Stats, Check, Duplicate and Delete, and Back.
 *
 * It decides nothing and changes nothing itself: the Decks screen words the header and is asked again on every draw
 * (`current`), and a press closes the sheet and hands the action back to the code the stats rail's own buttons run.
 * The one thing kept here is Delete's second press, so a deck is never deleted by a single tap.
 *
 * The sheet is one element, `mc-deck-options` (`components/decks/`), mounted as an overlay region over the Decks page,
 * which stays drawn and dimmed under it. This scene sets its model and answers its `mc-deck-options` events.
 */
import Phaser from "phaser";
import "@mc/ui";
import "../components/decks/mc-deck-options/mc-deck-options.js";
import {
  DECK_OPTIONS_EVENT,
  type DeckOptionsEventDetail,
  type DeckOptionsModel,
} from "../components/decks/mc-deck-options/mc-deck-options.types.js";
import { CardEvents } from "../dom/card-events.js";
import { HoverPreview, resetHoverCards, screenHoverArea } from "../ui/card-hover-preview.js";
import { deckActionsOf, type DeckActionId, type DeckActionsInput } from "../view/deck-actions.js";
import type { PictureSource } from "@mc/ui";
import { t } from "../i18n/translate.js";
import { SCENES } from "./keys.js";
import { OverlayScene } from "./overlay/overlay-scene.js";

/** What the sheet shows for its deck now: read on every draw, so a status or an unlock that lands while it is up shows. */
export interface DeckActionsNow {
  readonly title: string;
  /** The deck's hero, aspects and card count, in one line. */
  readonly meta: string;
  /** The deck's status chip words ("Legal", "Illegal"…), and whether they are a problem. */
  readonly status: { readonly text: string; readonly problem: boolean };
  readonly actions: Omit<DeckActionsInput, "deleteArmed">;
}

export interface DeckActionsSheetData {
  /** The scene that asked: its pointer input is off while this is up. */
  readonly from: string;
  /** The hero's identity card, which the picture's hover popover shows. */
  readonly identityCardId: string;
  /** The hero's picture, cropped around the face. */
  readonly picture: PictureSource | null;
  /** The deck as the Decks screen knows it now, or null once it is gone (the sheet closes). */
  readonly current: () => DeckActionsNow | null;
  /** The player chose an action: the sheet is already closed. */
  readonly onAction: (id: DeckActionId) => void;
}

export class DeckActionsSheet extends OverlayScene<"mc-deck-options"> {
  #data!: DeckActionsSheetData;
  #deleteArmed = false;
  /** Delete's "can't be undone" warning as last drawn, shown for as long as Delete is armed. */
  #warning: string | null = null;
  /** Why the last press on an unavailable button did nothing (a touch has no hover to say it). */
  #note: string | null = null;
  #hover: HoverPreview | null = null;
  #cards: CardEvents | null = null;

  constructor() {
    super(SCENES.deckActions);
  }

  create(data: DeckActionsSheetData): void {
    this.#data = data;
    this.#deleteArmed = false;
    this.#warning = null;
    this.#note = null;
    const mounted = this.openOverlay({
      tag: "mc-deck-options",
      silence: data.from,
      redraw: () => this.#draw(),
      route: { blocked: () => this.scene.isActive(SCENES.inspect) },
    })!;
    mounted.element.addEventListener(DECK_OPTIONS_EVENT, (event) => {
      if (!this.takePress()) return;
      this.#handle((event as CustomEvent<DeckOptionsEventDetail>).detail);
    });
    resetHoverCards(this);
    this.#cards = new CardEvents(mounted.region);
    this.#cards.onInspect = (cardId, face) =>
      this.scene.launch(SCENES.inspect, { card: { cardId, face: face ?? { kind: "front" } } });
    this.#hover = new HoverPreview(this, {
      cardIds: () => this.#cards?.hovered() ?? new Map(),
      area: (pointer) => screenHoverArea(this, pointer, { blocked: () => this.scene.isActive(SCENES.inspect) }),
    });
    mounted.region.forwardMouseMoves(() => this.#hover?.suppress());
    mounted.region.setHoles(() => {
      const popover = this.#hover?.shownRect;
      return popover ? [popover] : [];
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.#cards?.destroy();
      this.#cards = null;
      this.#hover?.destroy();
      this.#hover = null;
    });
    // Dev e2e hook (never referenced by product code): the notes on show and whether Delete is armed.
    if (import.meta.env.DEV) {
      (window as unknown as { __mcDeckActionsDebug?: unknown }).__mcDeckActionsDebug = {
        warning: () => this.#warning,
        note: () => this.#note,
        armed: () => this.#deleteArmed,
        actions: () => {
          const now = this.#data.current();
          return now ? deckActionsOf({ ...now.actions, deleteArmed: this.#deleteArmed }) : [];
        },
      };
    }
    this.#draw();
  }

  /** The Decks screen redrew (a status arrived, an unlock, a saved deck): show the deck as it is now. */
  refresh(): void {
    if (this.sys.isActive()) this.#draw();
  }

  #handle(detail: DeckOptionsEventDetail): void {
    if (detail.type === "close") return this.close();
    const id = detail.id as DeckActionId;
    if (detail.type === "unavailable") {
      this.#note =
        deckActionsOf({ ...this.#data.current()!.actions, deleteArmed: this.#deleteArmed }).find(
          (action) => action.id === id,
        )?.reason ?? null;
      return this.#draw();
    }
    if (id === "delete" && !this.#deleteArmed) {
      this.#deleteArmed = true;
      this.#draw();
      this.route?.focusKey("action:delete");
      return;
    }
    this.close(() => this.#data.onAction(id));
  }

  #draw(): void {
    const now = this.#data.current();
    if (!now) return this.close();
    const actions = deckActionsOf({ ...now.actions, deleteArmed: this.#deleteArmed });
    // The warning for as long as Delete is armed; it is never cut. The reason of the last refused press follows it.
    const warning = this.#deleteArmed ? t("decks.stats.confirmMessage", { name: now.title }) : null;
    this.#warning = warning;
    const model: DeckOptionsModel = {
      title: now.title,
      meta: now.meta,
      status: now.status,
      identityCardId: this.#data.identityCardId,
      picture: this.#data.picture,
      buttons: actions.map((action) => ({
        id: action.id,
        label: action.label,
        primary: action.primary,
        enabled: action.enabled,
        ...(action.reason ? { reason: action.reason } : {}),
        ...(action.id === "delete" && this.#deleteArmed ? { selected: true } : {}),
      })),
      notes: [warning, this.#note].filter((text): text is string => text !== null),
      backLabel: t("common.back"),
    };
    this.present((element) => {
      element.model = model;
    });
  }
}
