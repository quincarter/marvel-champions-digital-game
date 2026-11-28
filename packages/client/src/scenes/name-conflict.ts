/**
 * "Cards that can't be played" (owner, 2026-10-03): the sheet both seat screens open when the player presses Play (Take
 * your seats) or Sign (Sign the roster) while a card in a seated deck cannot enter play beside another seat's hero
 * (`view/name-conflicts.ts`). It lists each clash in one short line with two choices:
 *
 *  - **Replace**: opens a picker of legal replacements for that deck (`view/replacement-candidates.ts`), each with the
 *    card's picture, name, cost and aspect badge, the recommended one preselected; Inspect by right-click or hold.
 *  - **Keep as a resource**: acknowledges the card, which stays in the deck and can still be spent to pay.
 *
 * Once every card is answered, Continue carries on to what the player pressed. The sheet decides nothing about the
 * deck itself: it hands each answer back (`onChange`) and the caller applies it as the game (or the campaign roster) is
 * built; the player's saved deck is never modified.
 *
 * **The sheet is one custom element**, `mc-name-conflict-sheet` (`views/name-conflict`), mounted as an overlay over the
 * screen under it. This scene keeps the answers (`name-conflict/conflict-answers.ts`), sets the element's model, handles
 * the typed `mc-name-conflict` event, and owns the focus route, the card hover popover, Inspect and the input switch-off of
 * the screen below.
 */
import Phaser from "phaser";
import "@mc/ui";
import "../views/name-conflict/mc-name-conflict-sheet/mc-name-conflict-sheet.js";
import { CardEvents } from "../dom/card-events.js";
import { PictureLeases } from "../dom/picture-leases.js";
import { NAME_CONFLICT_EVENT, type NameConflictEvent } from "../components/name-conflict/name-conflict.types.js";
import { onArtChange, onLanguageChange } from "../language-change.js";
import { HoverPreview, resetHoverCards, screenHoverArea } from "../ui/card-hover-preview.js";
import { ConflictAnswers, type NameConflictSheetData } from "./name-conflict/conflict-answers.js";
import { conflictSheetModelOf } from "./name-conflict/conflict-sheet-model.js";
import { SCENES } from "./keys.js";
import { OverlayScene } from "./overlay/overlay-scene.js";

export type { NameConflictSheetData } from "./name-conflict/conflict-answers.js";

export class NameConflictOverlay extends OverlayScene<"mc-name-conflict-sheet"> {
  #data!: NameConflictSheetData;
  #answers!: ConflictAnswers;
  #hover: HoverPreview | null = null;
  #cards: CardEvents | null = null;
  readonly #leases = new PictureLeases();
  /** The list reads from its top when the picker opens or closes. */
  #fromTop = false;

  constructor() {
    super(SCENES.nameConflict);
  }

  create(data: NameConflictSheetData): void {
    this.#data = data;
    this.#answers = new ConflictAnswers(data);
    const { region, element } = this.openOverlay({
      tag: "mc-name-conflict-sheet",
      silence: data.from,
      glyphs: true,
      redraw: () => this.#draw(),
      route: {
        blocked: () => this.scene.isActive(SCENES.inspect),
        onCancel: () => (this.#answers.picker ? this.#closePicker() : this.#close()),
        // Start is "forward": Replace in the picker, otherwise Continue.
        primary: () => (this.#answers.picker ? "confirm" : "continue"),
      },
    })!;
    this.#leases.watch(element);
    element.addEventListener(NAME_CONFLICT_EVENT, (event) =>
      this.#handle((event as CustomEvent<NameConflictEvent>).detail),
    );
    resetHoverCards(this);
    this.#cards = new CardEvents(region);
    this.#cards.onInspect = (cardId) => this.#inspect(cardId);
    this.#hover = new HoverPreview(this, {
      cardIds: () => this.#cards?.hovered() ?? new Map(),
      area: (pointer) => screenHoverArea(this, pointer, { blocked: () => this.scene.isActive(SCENES.inspect) }),
    });
    region.forwardMouseMoves(() => this.#hover?.suppress());
    region.setHoles(() => {
      const popover = this.#hover?.shownRect;
      return popover ? [popover] : [];
    });
    // A language switch (#390): the sheet reads again in the new language.
    const languageOff = onLanguageChange(() => this.sys.isActive() && this.#draw());
    const artOff = onArtChange(() => this.sys.isActive() && this.#draw());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      languageOff();
      artOff();
      this.#leases.dispose();
      this.#cards?.destroy();
      this.#hover?.destroy();
      this.#hover = null;
    });
    this.#draw();
  }

  #close(): void {
    this.scene.stop();
  }

  #closePicker(): void {
    this.#answers.closePicker();
    this.#fromTop = true;
    this.#draw();
  }

  #handle(event: NameConflictEvent): void {
    const answers = this.#answers;
    switch (event.type) {
      case "back":
        return this.#close();
      case "cancel":
        return this.#closePicker();
      case "continue": {
        if (!answers.allAnswered()) return;
        const { onContinue } = this.#data;
        this.scene.stop();
        return onContinue();
      }
      case "keep":
        answers.keep(answers.entries[event.index]!);
        return this.#draw();
      case "replace":
        answers.openPicker(answers.entries[event.index]!);
        this.#fromTop = true;
        return this.#draw();
      case "select":
        if (answers.select(event.cardId)) this.#draw();
        return;
      case "confirm":
        answers.confirm();
        this.#fromTop = true;
        return this.#draw();
      case "inspect":
        return this.#inspect(event.cardId);
    }
  }

  #inspect(cardId: string): void {
    if (this.scene.isActive(SCENES.inspect)) return;
    this.input.enabled = false;
    this.scene.launch(SCENES.inspect, { card: { cardId, face: { kind: "front" } } });
    // Inspect is registered before this sheet, so a plain launch would draw it underneath.
    this.scene.bringToTop(SCENES.inspect);
    this.scene.get(SCENES.inspect).events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.enabled = true;
    });
  }

  /** The model from the answers, set on the sheet; the route's stops are read once it has drawn. */
  #draw(): void {
    const glyphs = this.glyphs;
    if (!glyphs) return;
    this.#leases.begin();
    glyphs.reset();
    resetHoverCards(this);
    this.present(
      (element) => {
        element.model = conflictSheetModelOf(this.#answers, this.#leases, glyphs);
      },
      {
        before: () => {
          this.#leases.end();
          glyphs.settled();
          if (this.#fromTop) {
            const scroller = this.scroller;
            if (scroller) scroller.scrollTop = 0;
            this.#fromTop = false;
          }
        },
        then: () => {
          this.#hover?.onDraw();
          this.#publish();
        },
      },
    );
  }

  /** Dev-only e2e hook: what the sheet shows right now. Never referenced by product code. */
  #publish(): void {
    if (!import.meta.env.DEV) return;
    const answers = this.#answers;
    const picker = answers.picker;
    (window as unknown as { __mcNameConflictDebug?: unknown }).__mcNameConflictDebug = {
      mode: picker ? "picker" : "sheet",
      entries: () =>
        answers.entries.map((entry) => ({
          line: entry.conflict.line,
          deckId: entry.conflict.deckId,
          cardId: entry.conflict.cardId,
          status: answers.statusOf(entry),
        })),
      unresolved: () => answers.entries.filter((entry) => answers.statusOf(entry) === "pending").length,
      candidates: () =>
        answers.picker?.candidates.map((c) => ({ id: c.card.id, name: c.card.name, tier: c.tier })) ?? [],
      selected: () => answers.picker?.selected ?? null,
    };
  }
}

/** Opens the sheet over `scene` for the seated `decks`; the caller keeps every answer (`onChange`). */
export function openNameConflictSheet(scene: Phaser.Scene, data: Omit<NameConflictSheetData, "from">): void {
  if (scene.scene.isActive(SCENES.nameConflict)) return;
  scene.scene.launch(SCENES.nameConflict, { ...data, from: scene.scene.key } satisfies NameConflictSheetData);
}
