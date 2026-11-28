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
import { ControlGlyphs } from "../dom/control-glyphs.js";
import { domFocusRing } from "../dom/dom-ring.js";
import { mountElement, type MountedElement } from "../dom/element-region.js";
import { renderDeep } from "../dom/element-render.js";
import { bindStopFocus, focusStopsOf } from "../dom/element-stops.js";
import { PictureLeases } from "../dom/picture-leases.js";
import { NAME_CONFLICT_EVENT, type NameConflictEvent } from "../components/name-conflict/name-conflict.types.js";
import { onArtChange, onLanguageChange } from "../language-change.js";
import { HoverPreview, resetHoverCards, screenHoverArea } from "../ui/card-hover-preview.js";
import { ConflictAnswers, type NameConflictSheetData } from "./name-conflict/conflict-answers.js";
import { conflictSheetModelOf } from "./name-conflict/conflict-sheet-model.js";
import { FocusRoute } from "./focus-route.js";
import { SCENES } from "./keys.js";

export type { NameConflictSheetData } from "./name-conflict/conflict-answers.js";

const PAGE = 0.8;

export class NameConflictOverlay extends Phaser.Scene {
  #data!: NameConflictSheetData;
  #answers!: ConflictAnswers;
  #mounted: MountedElement<HTMLElementTagNameMap["mc-name-conflict-sheet"]> | null = null;
  #route: FocusRoute | null = null;
  #hover: HoverPreview | null = null;
  #cards: CardEvents | null = null;
  #glyphs!: ControlGlyphs;
  readonly #leases = new PictureLeases();
  #built = 0;
  /** The list reads from its top when the picker opens or closes. */
  #fromTop = false;

  constructor() {
    super(SCENES.nameConflict);
  }

  create(data: NameConflictSheetData): void {
    this.#data = data;
    this.#answers = new ConflictAnswers(data);
    const from = this.scene.get(data.from);
    if (from) from.input.enabled = false;
    this.input.enabled = true;
    const { width, height } = this.scale.gameSize;
    // Swallows every press that lands on no control of this sheet's own.
    this.add.zone(0, 0, width, height).setOrigin(0, 0).setInteractive();
    const mounted = mountElement(this, "mc-name-conflict-sheet", { x: 0, y: 0, width, height }, { overlay: true });
    this.#mounted = mounted;
    const { region, element } = mounted;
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
    this.#glyphs = new ControlGlyphs(this, () => this.#draw());
    this.#route = new FocusRoute(this, {
      ring: domFocusRing,
      blocked: () => this.scene.isActive(SCENES.inspect),
      onCancel: () => (this.#answers.picker ? this.#closePicker() : this.#close()),
      // Start is "forward": Replace in the picker, otherwise Continue.
      primary: () => (this.#answers.picker ? "confirm" : "continue"),
      onPage: (direction) => {
        const scroller = this.#mounted?.element.scroller;
        scroller?.scrollBy({ top: direction * scroller.clientHeight * PAGE });
      },
      onScroll: (_dx, dy) => this.#mounted?.element.scroller?.scrollBy({ top: dy }),
    });
    bindStopFocus(element, (key) => this.#route?.focusKey(key));
    const onResize = (): void => this.#draw();
    this.scale.on("resize", onResize, this);
    // A language switch (#390): the sheet reads again in the new language.
    const languageOff = onLanguageChange(() => this.sys.isActive() && this.#draw());
    const artOff = onArtChange(() => this.sys.isActive() && this.#draw());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off("resize", onResize, this);
      languageOff();
      artOff();
      this.#leases.dispose();
      this.#glyphs.dispose();
      this.#cards?.destroy();
      this.#hover?.destroy();
      this.#hover = null;
      this.#mounted = null;
      if (from) from.input.enabled = true;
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
    const mounted = this.#mounted;
    if (!mounted) return;
    const { region, element } = mounted;
    const { width, height } = this.scale.gameSize;
    region.setRect({ x: 0, y: 0, width, height });
    this.#leases.begin();
    this.#glyphs.reset();
    resetHoverCards(this);
    element.model = conflictSheetModelOf(this.#answers, this.#leases, this.#glyphs);
    const stamp = ++this.#built;
    void renderDeep(element).then(() => {
      if (stamp !== this.#built || this.#mounted !== mounted) return;
      this.#leases.end();
      this.#glyphs.settled();
      if (this.#fromTop) {
        const scroller = element.scroller;
        if (scroller) scroller.scrollTop = 0;
        this.#fromTop = false;
      }
      const stops = focusStopsOf(element, (target) => region.rectOf(target));
      this.#route?.set([...stops.keys()], stops);
      this.#hover?.onDraw();
      this.#publish();
    });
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
