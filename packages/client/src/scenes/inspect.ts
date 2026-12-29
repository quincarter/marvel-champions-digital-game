/**
 * The Inspect overlay: one card, whole.
 *
 * The table caps rules text at two lines on purpose (Components.dc.html section 06, "numbers before prose"), which only
 * works if the full wording is always one gesture away. This is that gesture's destination, and it runs in parallel over
 * Board so the table stays visible behind the scrim.
 *
 * **The screen is one page element**, `mc-inspect-page` (`views/inspect/`), in two shapes chosen by
 * `view/inspect-mode.ts`: the card panel beside an ink "Rules & state" panel (every non-phone form factor, tablet
 * included), or P14's bottom sheet (a phone). The page is CSS only; the scene gives it what the engine, the glossary
 * and the card's history say (`scenes/inspect/page-model.ts`), listens for its one `mc-inspect-page` event and keeps
 * the pad and keyboard (Left and Right step through the hand, Up, Down and Tab walk the chips and buttons, Enter
 * presses the focused one or else the primary button, Esc closes). The card's picture is an image in the page
 * (`scenes/inspect/art.ts`), so it shows over a routed page, whose canvas is hidden (#1148); the guided mode's `TRY
 * THIS` stamp and strip stay in the canvas, shown through holes in the page (they only come up over the board). This
 * scene decides nothing: it asks and shows the answer.
 *
 * Z-ORDER VS. THE PENDING-CHOICE OVERLAY (`scenes/choice.ts`)
 * ---------------------------------------------------------------------------
 * `scenes/villain-phase.ts` calls `this.scene.bringToTop(SCENES.choice)` on every store update while a choice is open, so
 * the sheet the player must *act* on always wins over the walkthrough that only narrates. `bringToTop` splices the scene
 * to the tail of the Scene Manager's render list, a standing position that survives until something moves it again: so the
 * first villain-phase decision of a game leaves `SCENES.choice` above `SCENES.inspect`'s ordinary position for the rest of
 * the session (the bug where Inspect, opened by right-clicking a card inside an open choice, rendered behind the choice
 * sheet). Inspect was just opened deliberately to read the card the choice is asking about, so it must win:
 * `#rebuild` re-asserts `bringToTop(SCENES.inspect)` on every store update it is subscribed to, and `SessionStore`
 * notifies in subscription order, so Inspect, always subscribed after Choice/VillainPhase, claims last and wins.
 */
import Phaser from "phaser";
import "../views/inspect/mc-inspect-page/mc-inspect-page.js";
import type { InstanceId } from "@mc/engine";
import type { AbilityId, AnyCard } from "@mc/content";
import type { InspectEventDetail } from "../components/inspect/shared/inspect-events.types.js";
import { cardArt } from "../art/card-art.js";
import type { ControlSpecs } from "../dom/control-glyphs.js";
import { collectStops } from "../dom/element-stops.js";
import { guidePrefs } from "../guide/guide-store.js";
import { inputDevice, onInputDeviceChange } from "../platform/input-device.js";
import { cardAboutOf, cardPlaySectionOf, deckInsightsNow, type CardPlaySection } from "../progression/card-play.js";
import { loadSpanishSearch, spanishSearchReady } from "../view/spanish-search.js";
import { CardEvents } from "../dom/card-events.js";
import { HoverPreview, screenHoverArea } from "../ui/card-hover-preview.js";
import { lookupOf } from "./inspect/subject.js";
import { artLanguageNow, defaultFaceFor, type CardFace } from "../art/art-source.js";
import { localizedFaceOf, localizedLabelOf } from "../view/card-text.js";
import { packInfos } from "./deck-builder/pool-data.js";
import { hoverCardOf } from "../content/hover-card.js";
import { appSession } from "../session.js";
import { GuideStampGlide } from "../ui/guide-glide-run.js";
import { drawGuideStrip, GUIDE_STRIP_HEIGHT } from "../ui/guide-strip.js";
import { destroyChildren } from "../ui/destroy-children.js";
import { onTap } from "../ui/tap.js";
import { legalEntriesOf } from "../view/highlights.js";
import { inspectFactsOf, playEntryOf, type InspectFacts } from "../view/inspect-facts.js";
import { askCardOutcomes } from "../view/outcomes.js";
import { onPreviewAnswers } from "../engine/preview-service.js";
import { gameDeps } from "../content/game-deps.js";
import { cardName } from "../view/names-shown.js";
import { faceOf } from "../view/board-model.js";
import { artFor } from "../art/art-source.js";
import { inspectModeOf, sheetStacked } from "../view/inspect-mode.js";
import { glyphsForShortcut } from "../view/input-glyph-model.js";
import { glyphSetOf } from "../view/input-mode.js";
import type { ShortcutId } from "../view/input-shortcuts.js";
import { tuckedSiblings } from "../view/inspect-notes.js";
import { formFactorFor, isSmallScreen, type Rect } from "../view/layout.js";
import { POOL_STATS_NAMES } from "../view/player-stats-names.js";
import { tableGame } from "../view/table-game.js";
import { linkedChipsOf, namedChipsOf, villainSideNamed } from "./inspect/chips.js";
import type { CardChip, LinkedChips } from "./inspect/context.js";
import { answerFor, behind, returnTo, stillShows, type Opening, type Trail } from "./inspect/opening.js";
import { villainInPlay } from "./inspect/villain.js";
import { inspectRouteOptions, inspectStopOrder } from "./inspect/route.js";
import { steppedListOf } from "./inspect/siblings.js";
import type { BoardScene } from "./board.js";
import { scanPictureOf, ScanSizes, textureSizeOf } from "./inspect/art.js";
import { PictureLeases } from "../dom/picture-leases.js";
import { t } from "../i18n/translate.js";
import type { InspectData } from "./inspect/data.js";
import type { InspectContext, InspectOps } from "./inspect/context.js";
import { buildPage } from "./inspect/page-model.js";
import {
  modelOf,
  playSubjectOf,
  printedCardOf,
  showsPrintedSide,
  sideStepShowing,
  sideToggleOf,
  type NamedSide,
  type Subject,
} from "./inspect/subject.js";
import { SCENES } from "./keys.js";
import { OverlayScene } from "./overlay/overlay-scene.js";
import type { RulesSceneData } from "./rules.js";

export type { InspectData };

/** A glyph that shows on a pad only (a mouse and a keyboard have words for these). */
const padOnly =
  (id: ShortcutId): ControlSpecs =>
  (set, snapshot) =>
    set === "pad" ? glyphsForShortcut(id, snapshot.state, snapshot.settings) : null;

export class InspectOverlay extends OverlayScene<"mc-inspect-page"> {
  #subject: Subject = { instanceId: null, card: undefined, reference: undefined, sideStep: 0 };
  #siblings: readonly InstanceId[] = [];
  /** The siblings are the board's hand row: the list then follows the row as it changes (#1498). */
  #handRow = false;
  /** The last step through the siblings (#1498): which way, and a count so the same way twice slides twice. */
  #stepped: { direction: -1 | 0 | 1; turn: number } = { direction: 0, turn: 0 };
  /** How many cards, or sides a chip turned to, this sheet has shown: each new one is read from its top. */
  #shown = 0;
  #choice: InspectData["choice"] = undefined;
  #note: string | undefined = undefined;
  #unsubscribe: (() => void) | null = null;
  /** Phone only: "Full rules text" grows the sheet to the full viewport. Resets on step/reopen. */
  #expanded = false;
  #scanSizes: ScanSizes | null = null;
  /** Holds the picture's URL while the page shows it (a custom pack's `blob:` URL), from one rebuild to the next. */
  #leases = new PictureLeases();
  /** Whether the last draw worded its close controls for a controller. */
  #padWording = false;
  /** Whether the last draw named the swipe (a touch) rather than the arrow keys. */
  #touchWording = false;
  /** What each button's id runs this rebuild, and what Enter presses. */
  #runs: ReadonlyMap<string, () => void> = new Map();
  #primary: string | null = null;
  /** "Your play" for this card (#529): what your finished games say about it, once the stats worker has answered. */
  #yourPlay: CardPlaySection | null = null;
  /** "About this card": its tags and deck copies at once, what it is often played with once the games are read. */
  #about: CardPlaySection | null = null;
  #deckCopies: number | null = null;
  #aboutOn = false;
  /** What the sheet was opened on: the card the open decision and the note are about. */
  #answers!: Subject;
  /** The cards chips led away from (#1679): what Back, B and Escape return to before they close the sheet. */
  #trail: Trail = [];
  #linked: LinkedChips | null = null;
  #cards: CardEvents | null = null;
  #hover: HoverPreview | null = null;
  /** The card instance the guide wants a `TRY THIS` stamp on (guided mode G7b), set by `BoardGuideMount` via `setGuidePick`. */
  #guidePickInstanceId: InstanceId | null = null;
  /** This opening's `TRY THIS` stamp, gliding in from the board's highlight (#552). */
  #guideStamp = new GuideStampGlide();
  /** This rebuild's Play button rect once the stamp was drawn on it: headless click-through hook only (`__mcInspectDebug`). */
  #lastPlayRect: Rect | null = null;

  constructor() {
    super({ key: SCENES.inspect });
  }

  create(data: InspectData): void {
    this.#guideStamp = new GuideStampGlide();
    const card = data.card && this.#ownCard(data.card);
    this.#subject = {
      instanceId: data.instanceId ?? null,
      card,
      reference: data.reference,
      sideStep: data.otherSide ? 1 : 0,
    };
    // Opened on a card with cards under it (or on one of those): the arrows step through the host and what is tucked under it.
    const game = tableGame(appSession().store.state.game);
    this.#siblings =
      data.siblings ??
      (game && data.instanceId && !data.choice && !data.card ? [...tuckedSiblings(game, data.instanceId)] : []);
    this.#handRow = data.handRow === true;
    this.#stepped = { direction: 0, turn: 0 };
    this.#shown = 0;
    this.#choice = data.choice;
    this.#deckCopies = data.deckCopies ?? null;
    this.#aboutOn = data.about === true;
    // The marked card, so a link chain back to it still reads it as the game's.
    this.#answers = this.#subject;
    this.#trail = [];
    this.#note = data.note;
    this.#expanded = false;

    this.#leases = new PictureLeases();
    // The scan's own size, read from the image, shapes the picture box: its arrival redraws the page.
    this.#scanSizes = new ScanSizes(() => {
      if (this.sys.isActive()) this.#rebuild();
    });
    // No shield of its own: the page dismisses on its own backdrop zone. The route: `inspect/route.ts`.
    const { element, region } = this.openOverlay({
      tag: "mc-inspect-page",
      motion: true,
      glyphs: true,
      shield: false,
      route: inspectRouteOptions({
        primary: () => this.#primary,
        listLength: () => this.#siblings.length,
        step: (direction) => this.#step(direction),
        stepSide: () => {
          if (sideToggleOf(this.#subject)) this.#stepSide();
        },
        cancel: () => {
          if (!this.#back()) this.#close();
        },
      }),
      // The page raises its own `dismiss` through `mc-inspect-page`; a scrim event of the dialog inside it is not a second route.
      onDismiss: null,
      redraw: () => this.#rebuild(),
    })!;
    element.addEventListener("mc-inspect-page", (event) => {
      if (this.takePress()) this.#heard(event.detail);
    });
    // A pack scan that fails to load is read again; its arrival redraws the page.
    this.#leases.watch(element);
    // The card hover popover is drawn in the canvas (its box a hole in the panel); a linked-card chip raises the events.
    const hover = new HoverPreview(this, {
      cardIds: () => this.#cards?.hovered() ?? new Map(),
      area: (pointer) => screenHoverArea(this, pointer),
    });
    this.#hover = hover;
    region.forwardMouseMoves(() => hover.suppress());
    this.#cards = new CardEvents(region);
    // A hold or right-click on a chip opens the side the chip names.
    this.#cards.onInspect = (id, face) => {
      const named = face as { kind?: string; sideIndex?: number } | undefined;
      this.#openCardById(id, named?.kind === "flipSide" ? "flipSide" : named?.sideIndex);
    };
    region.setHoles(() => this.#holes());
    // The close wording follows the input in use: a pad press (or a key) redraws the sheet when that changes it.
    const offInput = onInputDeviceChange(() => {
      const changed = this.#padInUse() !== this.#padWording || this.#touchInUse() !== this.#touchWording;
      if (changed && this.sys.isActive()) this.#rebuild();
    });

    const { store } = appSession();
    // Only a card in a game, or a chip from a sheet over one (a villain in play), can change underneath the sheet.
    if (!this.#subject.reference && (!this.#subject.card || this.#subject.card.fromGame))
      this.#unsubscribe = store.subscribe(() => this.#rebuild());
    // The engine's answers about playing the card arrive off the main thread.
    const offAnswers = onPreviewAnswers(() => {
      if (this.sys.isActive()) this.#rebuild();
    });
    // A card's picture source can change while the sheet is open (an art language or pack change): redraw with the new one.
    const artOff = cardArt(this).onArrived(() => this.#rebuild());

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      offInput();
      this.#hover?.destroy();
      this.#hover = null;
      this.#cards?.destroy();
      this.#cards = null;
      this.#unsubscribe?.();
      this.#unsubscribe = null;
      this.#leases.dispose();
      this.#scanSizes?.dispose();
      this.#scanSizes = null;
      artOff();
      offAnswers();
      // Clear the headless click-through hook with the scene, or a script polling it would believe the sheet is still open.
      if (__MC_TEST_HOOKS__) delete (window as unknown as { __mcInspectDebug?: unknown }).__mcInspectDebug;
    });

    // Headless click-through hook only (never referenced by product code): a guided run's paying-for-cards step can be
    // driven with a real pointer click on the Play button instead of a hardcoded pixel guess.
    if (__MC_TEST_HOOKS__) {
      (window as unknown as { __mcInspectDebug?: unknown }).__mcInspectDebug = {
        playRect: () => this.#lastPlayRect,
        subject: () => this.#subject,
        guidePickInstanceId: () => this.#guidePickInstanceId,
        guideStampRect: () => this.#guideStamp.shownRect(this),
      };
    }

    this.#loadYourPlay();
    this.#rebuild();
  }

  /**
   * Reads "Your play" and "About this card" for the card now shown, and draws them in when they arrive (the sheet may
   * have moved on). "About" is opt-in (`InspectData.about`, set by the deck builder only): in-game sheets, some opened
   * by card id alone, never get it.
   */
  #loadYourPlay(): void {
    this.#yourPlay = null;
    this.#about = null;
    this.#linked = null;
    const subject = playSubjectOf(this.#subject);
    if (!subject) return;
    const card = this.#aboutOn ? lookupOf(this.#subject)(subject.cardId) : undefined;
    const aboutOf = (insights: Parameters<typeof cardAboutOf>[0]["insights"]): CardPlaySection | null =>
      card
        ? cardAboutOf({
            card,
            packName: packInfos().find((pack) => pack.code === (card.setCode as string))?.name,
            lang: artLanguageNow(),
            insights,
            deckCopies: this.#deckCopies,
            names: POOL_STATS_NAMES,
            labelOf: (id) => {
              const other = lookupOf(this.#subject)(id);
              return other ? localizedLabelOf(other, artLanguageNow()) : undefined;
            },
          })
        : null;
    // The tags and the deck's copies need no games: they show at once.
    this.#about = aboutOf(null);
    this.#linked = card ? linkedChipsOf(card) : null;
    let games: Parameters<typeof aboutOf>[0] = null;
    const lang = artLanguageNow();
    if (card && !spanishSearchReady(lang))
      void loadSpanishSearch(lang).then((ready) => {
        if (!ready || !this.sys.isActive() || playSubjectOf(this.#subject)?.cardId !== subject.cardId) return;
        this.#about = aboutOf(games);
        this.#rebuild();
      });
    void deckInsightsNow(() => appSession().store.listSaves()).then(
      (insights) => {
        const now = playSubjectOf(this.#subject);
        if (!this.sys.isActive() || now?.cardId !== subject.cardId) return;
        this.#yourPlay = cardPlaySectionOf(insights, subject.cardId, subject.identityCardId, POOL_STATS_NAMES);
        games = insights;
        const about = aboutOf(insights);
        const changed = JSON.stringify(about) !== JSON.stringify(this.#about);
        this.#about = about;
        if (this.#yourPlay || changed) this.#rebuild();
      },
      () => undefined,
    );
  }

  /** The card names came from the pool worker: the chips can be drawn. */
  readonly #namesArrived = (): void => {
    if (this.sys.isActive()) this.#rebuild();
  };

  /** Whether the last input was a touch (the stepper's hints name the swipe, not the arrow keys). */
  #touchInUse(): boolean {
    return inputDevice().mode === "touch";
  }

  /** Whether the hints are the controller's right now (the close wording says B, not Esc or click). */
  #padInUse(): boolean {
    const settings = appSession().settings;
    return glyphSetOf(inputDevice(), settings.inputGlyphs, settings.glyphSource) === "pad";
  }

  #close(): void {
    this.close();
  }

  /** What the page said was pressed. */
  #heard(detail: InspectEventDetail): void {
    if (this.leaving) return;
    switch (detail.type) {
      case "close":
      case "dismiss":
        this.#close();
        break;
      case "side":
        this.#stepSide();
        break;
      case "step":
        this.#step(detail.direction);
        break;
      case "expand":
        this.#expanded = !this.#expanded;
        this.#rebuild();
        break;
      case "back":
        this.#back();
        break;
      case "action":
        this.#runs.get(detail.id)?.();
        break;
      case "keyword":
        this.#openRulesAt(detail.id);
        break;
      case "rules":
        this.#openRulesAt(detail.query);
        break;
      case "card":
        this.#openCard(detail.id as InstanceId);
        break;
      case "cardId":
        this.#openCardById(detail.id, detail.side ?? detail.face);
        break;
    }
  }

  /**
   * A printed card's sheet, marked as the game's when it opens over the running table (the log, Pause, a search, a
   * choice or a card linked from one): the game's protections then apply to it, a hidden reverse (#1493) and a blind
   * game's unreached stages, whichever screen opened it. The table (the Board, or the setup screen before it) stays
   * active under its overlays (Pause, Evidence) and is stopped when its game is left, so a picker's sheet never counts.
   */
  #ownCard(card: NonNullable<InspectData["card"]>): NonNullable<InspectData["card"]> {
    return printedCardOf(card, this.scene.isActive(SCENES.board) || this.scene.isActive(SCENES.setupDeal));
  }

  /** Opens another card's sheet in place (a link from the host to an attachment, or back), stepping through its group. */
  #openCard(id: InstanceId): void {
    if (id === this.#subject.instanceId) return;
    if (this.#returnTo((visit) => visit.subject.instanceId === id)) return;
    const game = tableGame(appSession().store.state.game);
    const listed = this.#siblings.includes(id) || !game;
    this.#leaveFor(
      { instanceId: id, card: undefined, reference: undefined, sideStep: 0 },
      listed ? this.#siblings : [...tuckedSiblings(game, id)],
      listed && this.#handRow,
      this.#deckCopies,
    );
  }

  /** Opens a card named by id (a linked or named card) in place (#1135), on the side the chip names. */
  #openCardById(cardId: string, side?: NamedSide): void {
    const card = lookupOf(this.#subject)(cardId);
    if (!card) return;
    this.#hover?.suppress();
    // The other side of the card shown is on its side toggle: turn it over rather than leave it.
    if (this.#turnTo(card.id as string, side)) return;
    // A villain in play opens as it stands on the table, at the stage the game has reached, not as its first stage.
    const villain = this.#villainInPlay(card);
    if (villain) {
      this.#openCard(villain);
      if (card.type === "villain" && typeof side === "number") this.#turnToVillainSide(villain, card.sides[side]!.name);
      return;
    }
    const game = tableGame(appSession().store.state.game);
    if (this.#returnTo((visit) => stillShows(visit, card.id as string, game))) {
      this.#turnTo(card.id as string, side);
      return;
    }
    const face: CardFace =
      typeof side === "number"
        ? { kind: "villainStage", sideIndex: side, stageIndex: 0 }
        : side
          ? { kind: side }
          : defaultFaceFor(card);
    this.#leaveFor(
      { instanceId: null, card: this.#ownCard({ cardId: card.id, face }), reference: undefined, sideStep: 0 },
      [],
      false,
      null,
    );
  }

  /** Turns the villain on the table to its side of that name, where the sheet offers it: its printing may differ. */
  #turnToVillainSide(id: InstanceId, name: string): void {
    const game = tableGame(appSession().store.state.game);
    const card = game ? hoverCardOf(game.instances[id]?.cardId as string) : undefined;
    const side = card ? villainSideNamed(card, name) : null;
    if (card && side !== null) this.#turnTo(card.id as string, side);
  }

  /** The instance of the villain a chip names, when the sheet is over a game where that villain is in play. */
  #villainInPlay(card: AnyCard): InstanceId | null {
    const { game, perspectiveId } = appSession().store.state;
    const overGame = this.scene.isActive(SCENES.board) || this.scene.isActive(SCENES.setupDeal);
    const table = tableGame(game);
    return overGame && table && perspectiveId !== null ? villainInPlay(table, card) : null;
  }

  /** Steps the side toggle to `cardId`'s `side`, when the sheet offers it. */
  #turnTo(cardId: string, side: NamedSide): boolean {
    const sideStep = sideStepShowing(this.#subject, cardId, side);
    if (sideStep === null) return false;
    this.#subject = { ...this.#subject, sideStep };
    this.#shown += 1;
    this.route?.focusKey(null);
    this.#rebuild();
    return true;
  }

  /** The view now shown, as it goes on the trail. */
  #here(): Opening {
    const { instanceId, card } = this.#subject;
    const game = tableGame(appSession().store.state.game);
    return {
      subject: this.#subject,
      cardId:
        (card?.cardId as string | undefined) ??
        (instanceId ? ((game?.instances[instanceId]?.cardId as string | undefined) ?? null) : null),
      siblings: this.#siblings,
      handRow: this.#handRow,
      deckCopies: this.#deckCopies,
    };
  }

  /** A chip leads to another card: the one shown goes on the trail. */
  #leaveFor(subject: Subject, siblings: readonly InstanceId[], handRow: boolean, deckCopies: number | null): void {
    this.#trail = [...this.#trail, this.#here()];
    this.#siblings = siblings;
    this.#handRow = handRow;
    this.#deckCopies = deckCopies;
    this.#show(subject);
  }

  /** Back one card; false when there is none to go back to. */
  #back(): boolean {
    const trail = behind(this.#trail, this.#subject);
    const to = trail.at(-1);
    if (!to) return false;
    this.#trail = trail.slice(0, -1);
    this.#hover?.suppress();
    this.#restore(to);
    return true;
  }

  /** Back to the latest card on the trail that matches, when there is one. */
  #returnTo(matches: (visit: Opening) => boolean): boolean {
    const found = returnTo(this.#trail, matches);
    if (!found) return false;
    this.#trail = found.trail;
    this.#restore(found.to);
    return true;
  }

  /** A card left behind, as it was: its actions, its list, its decision and the side it was turned to. */
  #restore({ subject, siblings, handRow, deckCopies }: Opening): void {
    this.#siblings = siblings;
    this.#handRow = handRow;
    this.#deckCopies = deckCopies;
    this.#show(subject);
  }

  /** Steps through whatever list the overlay was opened from. */
  #step(direction: number): void {
    const current = this.#subject.instanceId;
    if (this.#siblings.length < 2 || !current) return;
    const at = this.#siblings.indexOf(current);
    if (at < 0) return;
    const next = this.#siblings[(at + direction + this.#siblings.length) % this.#siblings.length];
    if (!next) return;
    this.#stepped = { direction: direction < 0 ? -1 : 1, turn: this.#stepped.turn + 1 };
    this.#show({ ...this.#subject, instanceId: next, sideStep: 0 }, true);
  }

  /**
   * Shows `subject`; `stepped` when it came in by a step through the siblings, which then slides it in from that side.
   */
  #show(subject: Subject, stepped = false): void {
    if (!stepped) this.#stepped = { direction: 0, turn: this.#stepped.turn };
    this.#subject = subject;
    this.#shown += 1;
    this.#expanded = false;
    // Another card: a chip both cards have must not stay focused, or Enter would press it. The arrows that step the
    // list stay under the finger, so it can be pressed again.
    if (!(stepped && this.route?.focused?.startsWith("step:"))) this.route?.focusKey(null);
    this.#loadYourPlay();
    this.#rebuild();
  }

  #stepSide(): void {
    // A chip both sides have must not stay focused, or Enter would press it. The toggle itself may.
    if (this.route?.focused !== "side") this.route?.focusKey(null);
    this.#subject = { ...this.#subject, sideStep: this.#subject.sideStep + 1 };
    this.#rebuild();
  }

  #openRulesAt(glossaryId: string): void {
    // The glossary is searched by its own display name, not the value-instantiated chip text ("Retaliate 1" would not
    // match the entry's own "Retaliate X"): the query is the keyword's bare name. Closes this sheet first, rather than
    // launching Rules alongside it: `#rebuild` re-claims `bringToTop` on every store update, so a Rules overlay merely
    // launched underneath an open Inspect would render invisibly behind it.
    this.#close();
    this.scene.launch(SCENES.rules, { initialTab: "glossary", initialQuery: glossaryId } satisfies RulesSceneData);
  }

  /** The live Board scene, when one is running underneath: the source of the card-history fold and the open payment. */
  #boardScene(): BoardScene | null {
    if (!this.scene.isActive(SCENES.board)) return null;
    return this.scene.get(SCENES.board) as BoardScene;
  }

  /** The guide's hook (`BoardGuideMount#syncInspectPick`, guided mode G7b). Idempotent; only rebuilds when the value changes. */
  setGuidePick(instanceId: InstanceId | null): void {
    if (this.#guidePickInstanceId === instanceId) return;
    this.#guidePickInstanceId = instanceId;
    if (this.scene.isActive(SCENES.inspect)) this.#rebuild();
  }

  /** True while this sheet's own subject is the card the guide wants a `TRY THIS` stamp/strip on. */
  #isGuidePick(): boolean {
    return this.#guidePickInstanceId !== null && this.#subject.instanceId === this.#guidePickInstanceId;
  }

  #context(model: NonNullable<ReturnType<typeof modelOf>>): InspectContext {
    const { game, perspectiveId, legal } = appSession().store.state;
    const instanceId = this.#subject.instanceId;
    // Another side read as printed (#1493) is not the card in hand: its resource icons and play are not this card's.
    const printedSide = showsPrintedSide(this.#subject);
    const isHandCard =
      !printedSide && instanceId !== null && game !== null && perspectiveId !== null
        ? (game.players.find((player) => player.playerId === perspectiveId)?.hand.includes(instanceId) ?? false)
        : false;
    // A card tucked under a host that lets it be spent as if in hand (Resource Reserve) and the open payment can spend it (#922).
    const spendableTucked =
      !printedSide &&
      instanceId !== null &&
      game !== null &&
      model.canPayAsResource &&
      Object.values(game.instances).some((instance) => instance.tucked.includes(instanceId));
    const actions = legal?.actions;
    const playListed =
      instanceId !== null &&
      isHandCard &&
      actions !== undefined &&
      actions !== null &&
      legalEntriesOf(actions).some(
        (entry) => entry.action.kind === "playCard" && entry.action.instanceId === instanceId,
      );
    const drawer = this.glyphs!;
    drawer.reset();
    const previous = behind(this.#trail, this.#subject).at(-1);
    // With a way back, B and Escape take it: its button wears the glyph, not Close.
    const glyphs = {
      close: previous ? null : (drawer.glyph("close", [], "ink", 28, "inside", padOnly("cancel")) ?? null),
      back: previous ? (drawer.glyph("back", [], "ink", 28, "inside", padOnly("cancel")) ?? null) : null,
      side: drawer.glyph("side", [], "ink", 44, "inside", padOnly("inspect")) ?? null,
      hint: drawer.glyph("hint", [], "ink", 18, "inside", padOnly("cancel")) ?? null,
    };
    drawer.settled();
    const setName = this.#setNameOf(model);
    return {
      model,
      instanceId,
      facts: this.#factsOf(model),
      cardChips: (id) => this.#cardChip(id),
      ...(setName ? { setName } : {}),
      ...answerFor(this.#answers, this.#subject, { choice: this.#choice, note: this.#note }),
      back: previous ? { name: modelOf(previous.subject, this.#boardScene())?.name ?? null } : null,
      sideToggle: sideToggleOf(this.#subject),
      isHandCard,
      spendableTucked,
      playListed,
      strike: !printedSide && instanceId !== null ? (this.#boardScene()?.strikeAt(instanceId) ?? null) : null,
      yourPlay: this.#yourPlay,
      about: this.#about,
      linked: this.#linked,
      named: namedChipsOf(this.#subject, model, this.#namesArrived),
      howItWorksOn: guidePrefs().level !== "off",
      largeCardText: appSession().settings.largeCardText,
      siblingCount: this.#siblings.length,
      siblingIndex: instanceId === null ? -1 : this.#siblings.indexOf(instanceId),
      stepped: this.#stepped,
      shown: this.#shown,
      touchWording: this.#touchWording,
      reducedMotion: appSession().settings.reducedMotion,
      padWording: this.#padWording,
      glyphs,
    };
  }

  /** What the design's "Right now" says of the card shown, when it is a card in the game on the table. */
  #factsOf(model: NonNullable<ReturnType<typeof modelOf>>): InspectFacts | null {
    const { game, perspectiveId, legal } = appSession().store.state;
    const { instanceId, card, reference, sideStep } = this.#subject;
    const table = tableGame(game);
    if (!table || !instanceId || card || reference || perspectiveId === null) return null;
    const actions = legal?.actions ?? null;
    // Only a card in this player's own hand has a play to ask about, and only its own side's (#1493).
    const inHand = table.players.find((player) => player.playerId === perspectiveId)?.hand.includes(instanceId);
    const entry = inHand && sideStep === 0 && !model.hidden ? playEntryOf(actions, instanceId) : null;
    return inspectFactsOf({
      state: table,
      deps: gameDeps(),
      model,
      instanceId,
      viewerId: perspectiveId,
      legal: actions,
      outcomes: entry ? askCardOutcomes(table, entry.example, gameDeps()) : null,
    });
  }

  /** A card in play as a chip: its name, its art and, under a mouse, the card itself. */
  #cardChip(id: InstanceId): CardChip | null {
    const game = tableGame(appSession().store.state.game);
    const instance = game?.instances[id];
    if (!game || !instance) return null;
    const face = faceOf(game, id);
    const art = scanPictureOf(this.#leases, artFor(game.cardPool[instance.cardId], face), "");
    return {
      text: cardName(game, id),
      // The art window of a printed card, near its upper middle.
      picture: art ? { ...art, cover: { x: 0.5, y: 0.28, zoom: 1.5 } } : null,
      ...(face.kind === "back"
        ? {}
        : {
            hover: {
              cardId: instance.cardId as string,
              ...(face.kind === "flipSide" ? { face: "flipSide" as const } : {}),
              ...(face.kind === "villainStage"
                ? { stage: { sideIndex: face.sideIndex, stageIndex: face.stageIndex } }
                : {}),
            },
          }),
    };
  }

  /** The pack's and the hero's names, for the set line under the card. */
  #setNameOf(
    model: NonNullable<ReturnType<typeof modelOf>>,
  ): { readonly pack: string; readonly hero: string | null } | null {
    const set = model.set;
    const pack = set && packInfos().find((info) => info.code === set.packCode)?.name;
    if (!set || !pack) return null;
    const hero = set.heroCardId ? lookupOf(this.#subject)(set.heroCardId) : undefined;
    return {
      pack, // The hero's plain name: the pack's own heroes are what tells it apart here.
      hero: hero ? (localizedFaceOf(hero.id as string, artLanguageNow())?.n ?? hero.name) : null,
    };
  }

  #ops(): InspectOps {
    return {
      close: () => this.#close(),
      play: (id) => this.game.events.emit("mc-play-card", id),
      payWith: (id) => this.#boardScene()?.payWithCard(id),
      strike: (id) => this.#boardScene()?.strike(id),
      choose: (optionId) => this.game.events.emit("mc-choice-toggle", optionId),
      useAbility: (source: InstanceId, abilityId: AbilityId) =>
        this.game.events.emit("mc-use-ability", source, abilityId),
    };
  }

  #rebuild(): void {
    // The overlay is on its way out: redrawing it now would fight the exit.
    if (!this.overlay || this.leaving) return;
    // A hand changes under the sheet (a discard, a draw): the stepper counts and steps the hand as it is now.
    // The Board subscribed to the store before this sheet opened, so its hand row is already the new one here.
    this.#siblings = steppedListOf(
      this.#siblings,
      this.#handRow ? (this.#boardScene()?.handRowIds() ?? null) : null,
      this.#subject.instanceId,
    );
    const model = modelOf(this.#subject, this.#boardScene());
    if (!model) return;
    // Re-claimed every rebuild so a later villain-phase/choice claim in the same tick never wins.
    this.scene.bringToTop(SCENES.inspect);
    destroyChildren(this);
    this.#padWording = this.#padInUse();
    this.#touchWording = this.#touchInUse();
    this.#lastPlayRect = null;

    const { width, height } = this.scale.gameSize;
    // Swallows every press that lands on no part of the page, and dismisses on a tap, as the scrim does.
    const backdrop = this.add.zone(0, 0, width, height).setOrigin(0, 0).setInteractive();
    onTap(backdrop, () => this.#close(), "inspect:backdrop");

    const formFactor = formFactorFor(width, height);
    // Guided mode G7b: a small-screen hand tap opens Inspect before the target action happens, covering the board's own
    // callout entirely: a compact bottom strip takes a slice of the height, while this sheet's subject is the card the
    // current step is teaching.
    const strip =
      this.#isGuidePick() && isSmallScreen(formFactor) ? (this.#boardScene()?.inspectStripContent() ?? null) : null;
    this.#leases.begin();
    const picture = scanPictureOf(this.#leases, model.art, model.hidden ? t("inspect.facedown") : t("inspect.noScan"));
    const scan = this.#scanSizes?.sizeOf(picture?.src ?? null, textureSizeOf(this, model.art)) ?? null;
    const mode = inspectModeOf({ width, height });
    const built = buildPage(this.#context(model), this.#ops(), {
      mode,
      stacked: sheetStacked({ width, height }, appSession().settings.inspectCard),
      expanded: this.#expanded,
      picture,
      scan,
      desktop: formFactor === "desktop",
      stripHeight: strip ? GUIDE_STRIP_HEIGHT : 0,
    });
    this.#runs = built.runs;
    this.#primary = built.primary;
    this.cameras.main.setBackgroundColor("rgba(0,0,0,0)");
    this.present(
      (page) => {
        page.input = built.input;
      },
      {
        order: (stops) => inspectStopOrder(stops.keys()),
        then: () => {
          // The new picture is mounted: the last pass's holds can go.
          this.#leases.end();
          this.#afterRender(model.status.playable === true, strip);
        },
      },
    );
    // `destroyChildren` took the popover's container with the rest, and the hover still holds it (its hole would stay
    // up over an empty canvas, #1135): a scan arriving for the hovered card is what rebuilds the sheet mid-hover.
    this.#hover?.onDraw();
  }

  /** The page has laid out: the guide's stamp and strip go where it left room for them. */
  #afterRender(playable: boolean, strip: ReturnType<BoardScene["inspectStripContent"]>): void {
    const page = this.overlay!.element;
    const area = page.stripArea;
    if (strip && area) drawGuideStrip(this, this.overlay!.region.rectOf(area), strip);
    const play = this.#stopRect("play");
    if (play && playable && this.#isGuidePick() && this.#runs.has("play")) {
      this.#guideStamp.draw(this, "tryThis", play, this.#boardScene()?.guideHighlightRect() ?? null);
      this.#lastPlayRect = play;
    }
  }

  #stopRect(key: string): Rect | null {
    const mounted = this.overlay;
    const stop = mounted ? collectStops(mounted.element).find((entry) => entry.key === key) : undefined;
    return stop && mounted ? mounted.region.rectOf(stop.element) : null;
  }

  /** What shows through the page: the guide's stamp, the card hover popover and the guide's strip. */
  #holes(): readonly Rect[] {
    const mounted = this.overlay;
    if (!mounted) return [];
    const holes: Rect[] = [];
    // The stamp's own box, not the Play button it sits on: the button is the panel's, and a hole over it would erase it.
    const stamp = this.#guideStamp.stampRect(this);
    if (stamp) holes.push(stamp);
    const popover = this.#hover?.shownRect;
    if (popover && this.#cards?.hasHover) holes.push(popover);
    const strip = mounted.element.stripArea;
    if (strip) holes.push(mounted.region.rectOf(strip));
    return holes;
  }
}
