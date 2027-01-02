/**
 * Every card you have in play, large, over your own half of a table of loose cards (`view/play-sheet.ts` arranges it).
 * Opened from a group's heading, each card does what it does on the table. When the game asks you to choose among them
 * and one is out of sight on the table, it opens by itself with only those, and answers in the decision sheet's place:
 * that sheet stays up underneath, hidden, so the villain phase's own handling of it does not change.
 */
import Phaser from "phaser";
import { cardOf, type ChoiceOption, type GameState, type InstanceId, type PendingChoice } from "@mc/engine";
import { cardArt } from "../../../art/card-art.js";
import { gameDeps } from "../../../content/game-deps.js";
import { onPreviewAnswers } from "../../../engine/preview-service.js";
import { t, tPlural } from "../../../i18n/translate.js";
import { appSession } from "../../../session.js";
import { ink, motion, signal, surface, typeRole } from "../../../tokens.js";
import { HoverPreview, isMousePointer, resetHoverCards } from "../../../ui/card-hover-preview.js";
import { destroyChildren } from "../../../ui/destroy-children.js";
import { GlyphHints } from "../../../ui/glyph-hints.js";
import { addPressShield } from "../../../ui/press-shield.js";
import { McScrollRegion } from "../../../ui/scroll-region.js";
import { onTap } from "../../../ui/tap.js";
import { textStyle } from "../../../ui/theme.js";
import { fitText, fitWrapped, McButton } from "../../../ui/widgets.js";
import { cappedToggle, pickCapNoteOf } from "../../../view/capped-pick.js";
import { villainHoverArea } from "../../../view/card-hover.js";
import { cardName } from "../../../view/names.js";
import { confirmWordsOf, knownActionWords } from "../../../view/choice-confirm-words.js";
import { canDeclineChoice, initialChoiceSelection } from "../../../view/choice-focus.js";
import { choiceBackOutOf, type ChoiceBackOut } from "../../../view/choice-back-out.js";
import { sheetIsCovered, choiceSheetKey } from "../../../view/choice-sheet-sync.js";
import { choiceSourceOf, promptTitleOf } from "../../../view/choice-source.js";
import { costDamageWarningOf } from "../../../view/cost-damage-warning.js";
import { formFactorFor, type Rect } from "../../../view/layout.js";
import { localChoice, onLocalChoiceChange } from "../../../view/local-choice.js";
import { roomUndoOffOf } from "../../../view/room-strict.js";
import { seatNoRewind } from "../../../view/seat-context.js";
import { VariableListScroll } from "../../../view/variable-list-scroll.js";
import { playSheetItems, type PlaySheetItem } from "../../../view/play-sheet-cards.js";
import {
  isInPlayPick,
  playSheetActions,
  type PlaySheetAction,
  PLAY_SHEET_ANSWERING,
  playSheetAnswering,
  playSheetColumns,
  playSheetCounts,
  playSheetGrid,
  playSheetHeader,
  playSheetRect,
  playSheetScrollFor,
  playSheetSections,
  setPlaySheetState,
  type PlayGroup,
  type PlaySheetCell,
  type PlaySheetGrid,
} from "../../../view/play-sheet.js";
import { VILLAIN_DOCK_CHANGED, type BoardScene } from "../../board.js";
import { bindHoldTarget } from "../../../ui/hold-target.js";
import { FocusRoute, type FocusStop } from "../../focus-route.js";
import { DECISION_COVERS, SCENES } from "../../keys.js";
import { statusCancelAllowed } from "../../status-cancel-confirm.js";
import { drawCharacter } from "../character-panel.js";
import { emptyFrame, type BoardDrawContext, type BoardFrame } from "../context.js";
import { addTapTarget } from "../tap-target.js";

export interface PlaySheetData {
  /** The group whose heading was pressed: the list opens there. */
  readonly group: PlayGroup;
  /** Opened with a key or the pad: focus starts on the group's first card. */
  readonly keyed?: boolean;
  /** The game is asking for a choice among the cards in play. */
  readonly pick?: boolean;
}

/** How long the sheet takes to slide up, or to fade with reduced motion. */
const SLIDE_MS = 260;
const PEEK_HEIGHT = 64;

interface Question {
  readonly choice: PendingChoice;
  readonly key: string;
  readonly local: ReturnType<typeof localChoice>;
  readonly backOut: ChoiceBackOut | null;
}

interface Button {
  readonly key: string;
  readonly label: string;
  readonly width: number;
  readonly primary?: boolean;
  readonly selected?: boolean;
  readonly enabled?: boolean;
  readonly press: () => void;
}

export class PlaySheetOverlay extends Phaser.Scene {
  #data: PlaySheetData = { group: "ally" };
  #picking = false;
  #readyOnly = false;
  #peeking = false;
  #closing = false;
  #selected: string[] = [];
  #questionKey: string | null = null;
  #scroll = new VariableListScroll();
  /** Scroll to the pressed group on the first draw that has it. */
  #toGroup = true;
  #region: McScrollRegion | null = null;
  #grid: PlaySheetGrid<InstanceId> | null = null;
  #list: Rect | null = null;
  #frame: BoardFrame = emptyFrame();
  #buttons: McButton[] = [];
  #route: FocusRoute | null = null;
  #hints!: GlyphHints;
  #hover: HoverPreview | null = null;
  #covered = false;
  #entered = false;
  #wasBlocked = false;
  /** What the last draw was made from (`update`). */
  #askedKey: string | null = null;
  #drawnFrom: GameState | null = null;

  constructor() {
    super(SCENES.playSheet);
  }

  create(data: PlaySheetData): void {
    this.#data = data;
    this.#picking = data.pick === true;
    this.#readyOnly = false;
    this.#peeking = false;
    this.#closing = false;
    this.#entered = false;
    this.#wasBlocked = false;
    this.#selected = [];
    this.#questionKey = null;
    this.#toGroup = true;
    this.#scroll = new VariableListScroll();
    this.cameras.main.setScroll(0, 0).setAlpha(1);
    this.#covered = this.#picking && this.#isCovered();
    this.sys.setVisible(!this.#covered);
    this.input.enabled = !this.#covered;
    this.#publish();

    this.#hints = new GlyphHints(this, () => []);
    this.#route = new FocusRoute(this, {
      blocked: () => this.#blocked(),
      onCancel: () => this.#cancel(),
      reachAcross: true,
      primary: () => (this.#peeking ? "choose" : null),
      onView: () => this.#picking && this.#setPeek(!this.#peeking),
      onToggle: () => !this.#picking && this.#toggleReadyOnly(),
      onScroll: (_dx, dy) => this.#region?.scrollByPx(dy),
      onPage: (direction) => this.#region?.scrollByPx(direction * (this.#list?.height ?? 0) * 0.8),
      onHomeEnd: (edge) => this.#region?.scrollByPx(edge === "home" ? -1e6 : 1e6),
    });
    resetHoverCards(this);
    this.#hover = new HoverPreview(this, {
      cards: () => this.#visibleCards(),
      area: (pointer) => {
        const { width, height } = this.scale.gameSize;
        return villainHoverArea({
          mouse: isMousePointer(pointer),
          scale: appSession().settings.cardHoverScale,
          overlays: this.#blocked() || this.#peeking ? [SCENES.inspect] : [],
          viewport: { x: 0, y: 0, width, height },
        });
      },
    });

    const redraw = (): void => this.#draw();
    this.scale.on("resize", redraw, this);
    const artOff = cardArt(this).onArrived(redraw);
    // An ability used or a card played from the Inspect sheet opened here: out of the way before its target is picked.
    // Not when its cost asked for cards here: the Board has started the sheet afresh for that, and a stop would end it.
    const used = (): void => {
      if (!this.#board().playSheetOffered()) this.#leaveNow();
    };
    this.game.events.on("mc-use-ability", used);
    this.game.events.on("mc-play-card", used);
    const toggle = (optionId: string): void => {
      if (this.#picking) this.#toggle(optionId);
    };
    this.game.events.on("mc-choice-toggle", toggle);
    const offLocal = onLocalChoiceChange(redraw);
    // What Confirm says comes from a preview that may answer after the sheet is up.
    const offPreviews = onPreviewAnswers(redraw);
    // The table widens as a villain phase clears out of its way, and the sheet's rect goes with it.
    const board = this.scene.get(SCENES.board);
    board.events.on(VILLAIN_DOCK_CHANGED, redraw);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off("resize", redraw, this);
      artOff();
      this.game.events.off("mc-use-ability", used);
      this.game.events.off("mc-play-card", used);
      this.game.events.off("mc-choice-toggle", toggle);
      offLocal();
      offPreviews();
      board.events.off(VILLAIN_DOCK_CHANGED, redraw);
      this.#hints.dispose();
      this.#hover?.destroy();
      this.#hover = null;
      this.#tearDown();
      this.#holdBoard(false, true);
      this.#publish(false);
    });
    this.#draw();
    // Under the villain phase it waits hidden, and makes its entrance when brought out (`update`).
    if (!this.#covered) this.#enter();
    if (data.keyed) this.#route.focusKey(this.#firstKey());
  }

  /**
   * Redraws when the table has drawn another game or asks another decision (the Board's draws are the source: the
   * store moves on before the table shows it). The decision's sheet may be covered by the villain phase (the
   * walkthrough has not reached it) or a boost card's spotlight: this one stands exactly where that one would, and
   * otherwise just above it.
   */
  override update(): void {
    if (this.#closing) return;
    const asked = this.#board().playSheetAsks();
    const moved = (asked ? choiceSheetKey(asked) : null) !== this.#askedKey;
    if (moved || (this.#board().playSheetBase()?.game ?? null) !== this.#drawnFrom) this.#draw();
    if (this.#closing) return;
    const manager = this.scene.manager;
    // What opened over the sheet gives the table its keys back as it closes: the sheet takes them again.
    const blocked = this.#blocked();
    if (this.#wasBlocked && !blocked) this.#holdBoard(!this.#peeking);
    this.#wasBlocked = blocked;
    // Inspect draws low in the order; opened from the table being looked at, it still goes on top.
    if (this.scene.isActive(SCENES.inspect) && manager.getIndex(SCENES.inspect) < manager.getIndex(SCENES.playSheet))
      this.scene.bringToTop(SCENES.inspect);
    if (!this.#picking) return;
    const covered = this.#isCovered();
    if (covered !== this.#covered) {
      this.#covered = covered;
      this.sys.setVisible(!covered);
      this.input.enabled = !covered;
      if (!covered) this.#draw();
      if (this.#closing) return;
      this.#holdBoard(!covered && !this.#peeking);
      this.#publish();
      if (!covered && !this.#entered) this.#enter();
    }
    if (
      !covered &&
      this.scene.isActive(SCENES.choice) &&
      manager.getIndex(SCENES.playSheet) < manager.getIndex(SCENES.choice)
    ) {
      this.scene.moveAbove(SCENES.choice, SCENES.playSheet);
    }
  }

  #enter(): void {
    this.#entered = true;
    this.#slide("in");
    this.#soundOpens();
  }

  // The sheet opening is a stack fanning out, its closing the stack folding.
  #soundOpens(): void {
    appSession().music?.playAnimationSound("stack-fan");
  }
  #soundCloses(): void {
    appSession().music?.playAnimationSound("stack-fold");
  }

  #blocked(): boolean {
    return (
      this.#covered || this.#closing || [...DECISION_COVERS, SCENES.holdOn].some((key) => this.scene.isActive(key))
    );
  }

  #board(): BoardScene {
    return this.scene.get(SCENES.board) as BoardScene;
  }

  /** Under the villain phase (the walkthrough has not reached the question) or a boost card's spotlight. */
  #isCovered(): boolean {
    const manager = this.scene.manager;
    return (
      sheetIsCovered({
        coverActive: this.scene.isActive(SCENES.villainPhase),
        coverIndex: manager.getIndex(SCENES.villainPhase),
        sheetIndex: manager.getIndex(SCENES.choice),
      }) || this.scene.isActive(SCENES.turnBoostSpotlight)
    );
  }

  #publish(open = true): void {
    const was = playSheetAnswering();
    // Nothing while covered: a villain phase standing aside for the sheet then would take with it the card still to
    // be flipped, and the walkthrough that brings the sheet out could not be stepped.
    const shown = open && !this.#covered;
    const answering = shown && this.#picking;
    setPlaySheetState({ open: shown, peeking: shown && this.#peeking, answering });
    // A villain phase standing where the table would be clears out for the question, and comes back after it.
    if (was !== playSheetAnswering()) this.game.events.emit(PLAY_SHEET_ANSWERING);
  }

  /** While the sheet lies over the table, the table takes no press or key; `release` gives both back. */
  #holdBoard(hold: boolean, release = false): void {
    const board = this.scene.get(SCENES.board);
    if (!board) return;
    board.input.enabled = !hold;
    // Looking at the table, the keys and the pad stay with the Choose button.
    if (board.input.keyboard) board.input.keyboard.enabled = release || this.#covered || (!hold && !this.#picking);
  }

  #slide(way: "in" | "out", done?: () => void): void {
    const camera = this.cameras.main;
    const reduced = appSession().settings.reducedMotion;
    const height = this.scale.gameSize.height - (this.#sheetTop ?? 0);
    this.tweens.killTweensOf(camera);
    const [from, to] = way === "in" ? [1, 0] : [0, 1];
    const place = (at: number): void => {
      if (reduced) camera.setAlpha(1 - at);
      else camera.setScroll(0, -height * at);
    };
    place(from);
    this.tweens.addCounter({
      from,
      to,
      duration: reduced ? motion.overlayEnterMs : SLIDE_MS,
      ease: "Cubic.easeOut",
      onUpdate: (tween) => place(tween.getValue() ?? to),
      onComplete: () => {
        place(to);
        done?.();
      },
    });
  }

  #sheetTop: number | null = null;

  #close(): void {
    if (this.#closing) return;
    this.#closing = true;
    this.input.enabled = false;
    this.#soundCloses();
    this.#slide("out", () => this.scene.stop());
  }

  /** No slide: what was chosen needs the table now. */
  #leaveNow(): void {
    this.#closing = true;
    this.#soundCloses();
    this.scene.stop();
  }

  /** Esc, B and a press outside: the sheet closes, or while a choice waits, steps aside to show the table and back. */
  #cancel(): void {
    if (this.#picking) this.#setPeek(!this.#peeking);
    else this.#close();
  }

  #setPeek(peeking: boolean): void {
    if (peeking === this.#peeking) return;
    this.#peeking = peeking;
    this.#publish();
    this.#draw();
    this.#route?.focusKey(peeking ? "choose" : this.#firstKey());
  }

  #toggleReadyOnly(): void {
    this.#readyOnly = !this.#readyOnly;
    this.#scroll = new VariableListScroll();
    this.#draw();
  }

  /** Only what the Board would open its own sheet for: a teammate's decision, or a replay's, is not a question. */
  #question(): Question | null {
    const raw = this.#board().playSheetAsks();
    if (!raw) return null;
    const local = localChoice();
    const state = appSession().store.state;
    const own = local?.choice === raw ? local : null;
    const backOut = choiceBackOutOf({
      local: own !== null,
      trail: state.commandTrail,
      choice: raw,
      perspectiveId: state.perspectiveId,
      noRewind: roomUndoOffOf(state.config) || seatNoRewind(),
    });
    return { choice: raw, key: choiceSheetKey(raw), local: own, backOut };
  }

  async #backOut(question: Question): Promise<void> {
    if (!question.backOut) return;
    if (question.local) return question.local.backOut();
    await appSession().store.rewindTo(question.backOut.target);
  }

  #toggle(optionId: string): void {
    const question = this.#question();
    if (!question || !question.choice.options.some((option) => option.optionId === optionId)) return;
    this.#selected = [...cappedToggle(question.choice, this.#selected, optionId, question.choice.maxSelections)];
    this.#draw();
  }

  #canConfirm(question: Question): boolean {
    const { choice, local } = question;
    const count = this.#selected.length;
    if (count < choice.minSelections || count > choice.maxSelections) return false;
    return local ? local.canConfirm(this.#selected) : true;
  }

  async #confirm(): Promise<void> {
    const question = this.#question();
    if (!question || !this.#canConfirm(question)) return;
    const picks = [...this.#selected];
    if (question.local) {
      await question.local.answer(picks);
      return;
    }
    if (!(await statusCancelAllowed(this, picks))) return;
    await appSession().store.resolveChoice(picks);
  }

  /** As on the table: a card with an ability to use asks in the yellow box, which needs the table; others are read. */
  #useOrInspect(controller: BoardDrawContext["controller"], id: InstanceId): void {
    if (controller.offerCardUses(id)) this.#leaveNow();
    else this.#inspect(id);
  }

  #inspect(id: InstanceId): void {
    const siblings = this.#grid?.cells.map((cell) => cell.id) ?? [];
    this.scene.launch(SCENES.inspect, { instanceId: id, ...(siblings.includes(id) ? { siblings } : {}) });
    this.scene.bringToTop(SCENES.inspect);
  }

  #tearDown(): void {
    this.#region?.destroy();
    this.#region = null;
    for (const button of this.#buttons) button.destroy();
    this.#buttons = [];
    for (const ring of this.#frame.rings) ring.destroy();
    for (const button of this.#frame.buttons) button.destroy();
    for (const mask of this.#frame.masks) mask.destroy();
    for (const region of this.#frame.regions) region.destroy();
    this.#frame = emptyFrame();
  }

  #draw(): void {
    if (this.#closing) return;
    const base = this.#board().playSheetBase();
    const asked = this.#board().playSheetAsks();
    this.#askedKey = asked ? choiceSheetKey(asked) : null;
    this.#drawnFrom = base?.game ?? null;
    if (!base || base.game.outcome) return this.#leaveNow();
    const game = appSession().store.state.game!;
    const items = playSheetItems(base.game, base.model);
    const question = this.#question();
    if (this.#picking) {
      // The decision is answered (or a different one came that is not a pick of these cards): the sheet's work is done.
      if (!question) return this.#close();
      if (!isInPlayPick(question.choice, new Set(items.map((item) => item.id)))) {
        // Under the villain phase the table may stand before a card on offer came into play: wait for it to catch up.
        if (this.#covered) return;
        return this.#close();
      }
      if (question.key !== this.#questionKey) {
        this.#questionKey = question.key;
        const undoesCost = costDamageWarningOf(game, question.choice, gameDeps()) !== null;
        this.#selected = [...initialChoiceSelection(question.choice, undoesCost)];
        this.#toGroup = true;
      }
    } else if (question) {
      // A decision came up under the sheet: it is the decision's turn.
      return this.#leaveNow();
    }

    this.#tearDown();
    destroyChildren(this);
    this.#hints.reset();
    const stops = new Map<string, FocusStop>();
    const order: string[] = [];
    const rect = playSheetRect(base.layout);
    this.#sheetTop = rect.y;
    this.#holdBoard(!this.#peeking && !this.#covered);
    if (this.#peeking && question) this.#drawPeek(game, question, stops, order);
    else this.#drawSheet(base, rect, items, question, stops, order);
    this.#route?.set(order, stops);
    this.#hover?.onDraw();
    this.#hook();
  }

  #wordsOf(game: GameState, question: Question): { title: string; prompt: string; source: InstanceId | null } {
    const source = choiceSourceOf(game, question.choice)?.instanceId ?? null;
    const prompt = question.local?.title ?? promptTitleOf(question.choice.prompt, gameDeps(), question.choice, game);
    const card = source ? cardOf(game, source)?.name : null;
    // A known action says what is being picked for; "choose a target" does not.
    const action = question.local ? null : knownActionWords(game, question.choice, gameDeps());
    return { title: card ?? prompt, prompt: action ?? (card ? prompt : ""), source };
  }

  /** The table is in view: a slim bar at the foot keeps the question and the way back. */
  #drawPeek(game: GameState, question: Question, stops: Map<string, FocusStop>, order: string[]): void {
    const { width, height } = this.scale.gameSize;
    const bar: Rect = {
      x: Math.max(8, (width - 560) / 2),
      y: height - PEEK_HEIGHT - 8,
      width: Math.min(560, width - 16),
      height: PEEK_HEIGHT,
    };
    const words = this.#wordsOf(game, question);
    const g = this.add.graphics();
    g.fillStyle(surface.paper.hex, 1).fillRect(bar.x, bar.y, bar.width, bar.height);
    g.lineStyle(3, surface.ink.hex, 1).strokeRect(bar.x, bar.y, bar.width, bar.height);
    this.add.zone(bar.x, bar.y, bar.width, bar.height).setOrigin(0, 0).setInteractive();
    const button: Rect = { x: bar.x + bar.width - 138, y: bar.y + 10, width: 128, height: 44 };
    const textWidth = button.x - bar.x - 20;
    const title = this.add.text(bar.x + 10, bar.y + 8, words.title, textStyle(typeRole.rowTitle, surface.ink.hex));
    fitText(title, textWidth, typeRole.rowTitle.size);
    const prompt = this.add.text(bar.x + 10, bar.y + 32, words.prompt, textStyle(typeRole.label, surface.ink.hex));
    fitText(prompt, textWidth, typeRole.label.size);
    this.#addButton(
      { key: "choose", label: t("playSheet.choose"), width: 128, primary: true, press: () => this.#setPeek(false) },
      button,
      stops,
      order,
    );
  }

  #addButton(button: Button, rect: Rect, stops: Map<string, FocusStop>, order: string[]): void {
    const enabled = button.enabled ?? true;
    this.#buttons.push(
      new McButton(this, {
        kind: button.primary ? "primary" : "secondary",
        label: button.label,
        type: { ...typeRole.label, size: 14 },
        rect,
        enabled,
        ...(button.selected !== undefined ? { selected: button.selected } : {}),
        onClick: button.press,
      }),
    );
    stops.set(button.key, { rect, activate: () => enabled && button.press(), disabled: !enabled });
    order.push(button.key);
  }

  #headerButtons(question: Question | null): Button[] {
    return playSheetActions(question).map((action) => this.#headerButton(action, question));
  }

  #headerButton(action: PlaySheetAction, question: Question | null): Button {
    switch (action) {
      case "readyOnly":
        return {
          key: action,
          // A check in words, so on and off do not rest on the button's color.
          label: `${this.#readyOnly ? "✓ " : ""}${t("playSheet.readyOnly")}`,
          width: 132,
          selected: this.#readyOnly,
          press: () => this.#toggleReadyOnly(),
        };
      case "close":
        return { key: action, label: t("common.close"), width: 96, press: () => this.#close() };
      case "confirm": {
        const declining = this.#selected.length === 0 && canDeclineChoice(question!.choice);
        return {
          key: action,
          label: declining ? t("choice.chooseNone") : this.#confirmWords(question!),
          // Words that name the card need the room a bare "Confirm" does not.
          width: 168,
          primary: true,
          enabled: this.#canConfirm(question!),
          press: () => void this.#confirm(),
        };
      }
      case "peek":
        return { key: action, label: t("playSheet.seeTable"), width: 128, press: () => this.#setPeek(true) };
      case "backOut":
        return {
          key: action,
          label: question!.backOut!.nevermind ? t("board.action.nevermind") : t("choice.backOut"),
          width: 108,
          press: () => void this.#backOut(question!),
        };
    }
  }

  /** In the villain phase, or for a known action, Confirm says what is missing or what it will do; else it is plain. */
  #confirmWords({ choice, local }: Question): string {
    const game = appSession().store.state.game;
    if (!game || local) return t("choice.confirm");
    if (!this.scene.isActive(SCENES.villainPhase) && !knownActionWords(game, choice, gameDeps()))
      return t("choice.confirm");
    const nameOf = (option: ChoiceOption): string =>
      option.ref.kind === "card" ? cardName(game, option.ref.instanceId) : option.label;
    return confirmWordsOf(game, choice, this.#selected, nameOf, gameDeps());
  }

  #drawSheet(
    base: NonNullable<ReturnType<BoardScene["playSheetBase"]>>,
    rect: Rect,
    items: readonly PlaySheetItem[],
    question: Question | null,
    stops: Map<string, FocusStop>,
    order: string[],
  ): void {
    const { width, height } = this.scale.gameSize;
    const shield = addPressShield(this, { x: 0, y: 0, width, height });
    onTap(shield, () => this.#cancel());

    const offered = question
      ? new Map(
          question.choice.options.flatMap((option) =>
            option.ref.kind === "card" ? [[option.ref.instanceId, option.optionId] as const] : [],
          ),
        )
      : null;
    const sections = playSheetSections(items, {
      readyOnly: !question && this.#readyOnly,
      only: offered ? new Set(offered.keys()) : null,
    });
    const buttons = this.#headerButtons(question);
    const header = playSheetHeader(
      rect,
      buttons.map((button) => button.width),
    );

    const ground = this.add.graphics();
    ground.fillStyle(surface.paper.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
    if (question) ground.fillStyle(signal.caution.hex, 1).fillRect(rect.x, rect.y, rect.width, header.height);
    ground.fillStyle(surface.ink.hex, 1).fillRect(rect.x, rect.y - 4, rect.width, 4);
    ground.fillRect(rect.x, rect.y + header.height - 3, rect.width, 3);
    ground.lineStyle(3, surface.ink.hex, 1).strokeRect(rect.x, rect.y, rect.width, rect.height);
    // A press on the sheet itself is not a press outside it.
    this.add.zone(rect.x, rect.y, rect.width, rect.height).setOrigin(0, 0).setInteractive();

    const game = appSession().store.state.game!;
    const words = question ? this.#wordsOf(game, question) : null;
    const counts = playSheetCounts(items);
    const headingColor = question ? surface.inkOnHue.hex : surface.ink.hex;
    const title = this.add.text(
      header.title.x,
      header.title.y,
      words?.title ?? t("playSheet.title"),
      textStyle(typeRole.barTitle, headingColor),
    );
    fitText(title, header.title.width, typeRole.barTitle.size);
    const note = question ? (question.local?.note(this.#selected) ?? pickCapNoteOf(question.choice)) : null;
    const sub = this.add.text(
      header.title.x,
      header.title.y + 28,
      words
        ? [words.prompt, note].filter(Boolean).join(" · ")
        : `${tPlural("board.playArea.cards", counts.total, { count: counts.total })}, ${t("playSheet.ready", { count: counts.ready })}`,
      textStyle(typeRole.body, headingColor),
    );
    fitText(sub, header.title.width, 13);
    // The card that asks is read from its name.
    if (words?.source) {
      const source = words.source;
      const zone = this.add
        .zone(header.title.x, header.title.y, header.title.width, header.title.height)
        .setOrigin(0, 0)
        .setInteractive({ useHandCursor: true });
      bindHoldTarget(this, zone, { onTap: () => this.#inspect(source), onInspect: () => this.#inspect(source) });
      stops.set("source", {
        rect: header.title,
        activate: () => this.#inspect(source),
        inspect: () => this.#inspect(source),
      });
      order.push("source");
    }
    buttons.forEach((button, index) => this.#addButton(button, header.buttons[index]!, stops, order));

    const list: Rect = {
      x: rect.x + 2,
      y: rect.y + header.height,
      width: rect.width - 4,
      height: rect.height - header.height - 2,
    };
    this.#list = list;
    const { width: screenWidth, height: screenHeight } = this.scale.gameSize;
    const grid = playSheetGrid(list, playSheetColumns(formFactorFor(screenWidth, screenHeight), list.width), sections);
    this.#grid = grid;
    const heights = grid.rows.map((row) => row.height);
    if (this.#toGroup && grid.cells.length > 0) {
      this.#toGroup = false;
      this.#scroll.scrollByPx(playSheetScrollFor(grid, this.#data.group), heights, list.height);
    }
    const region = new McScrollRegion(this, { rect: list, heights, scroll: this.#scroll });
    this.#region = region;

    if (grid.cells.length === 0) {
      const empty = this.add
        .text(list.x + list.width / 2, list.y + 40, t("playSheet.noneReady"), textStyle(typeRole.body, surface.ink.hex))
        .setOrigin(0.5);
      fitWrapped(empty, list.width - 24, 2, typeRole.body.size);
    }

    const before = this.children.list.length;
    for (const heading of grid.headings) {
      const { section } = heading;
      const name = this.add.text(
        heading.rect.x,
        list.y + heading.rect.y + 10,
        `${t(`playSheet.group.${section.group}`)} ${section.total}`,
        textStyle(typeRole.rowTitle, surface.ink.hex),
      );
      this.add.text(
        name.x + name.width + 8,
        name.y,
        t("playSheet.ready", { count: section.ready }),
        textStyle(typeRole.rowTitle, surface.ink.hex, ink.meta),
      );
    }
    const byId = new Map(items.map((item) => [item.id, item]));
    const context = this.#context(base.ctx, list, offered);
    for (const cell of grid.cells) {
      this.#drawCell(context, cell, byId.get(cell.id)!, list, offered, stops, order);
    }
    const drawn = this.children.list.slice(before);
    if (drawn.length > 0) region.content.add(drawn);
    region.refresh();
  }

  /** The table's own draw context, pointed at this scene: a card here is drawn and pressed as it is there. */
  #context(base: BoardDrawContext, list: Rect, offered: ReadonlyMap<InstanceId, string> | null): BoardDrawContext {
    return {
      ...base,
      scene: this,
      art: cardArt(this),
      frame: this.#frame,
      hints: this.#hints,
      focusedAmong: () => null,
      focusedGreyed: () => false,
      teamUpRings: undefined,
      requestDraw: () => this.#draw(),
      onRegionScroll: () => {},
      inspect: (id) => this.#inspect(id),
      makeTapTarget: (target, id, onCardTap, _drag, _onHover, _clip, modeTap, host) => {
        addTapTarget(this, target, {
          onTap: () => {
            if (offered) {
              const option = offered.get(id) ?? (host ? offered.get(host) : undefined);
              if (option) this.#toggle(option);
              else this.#inspect(id);
              return;
            }
            if (modeTap === "own") return onCardTap?.();
            // A payment or a target pick open on the table is answered first, as a tap there would.
            if (base.controller.tapInMode(id)) return this.#leaveNow();
            this.#useOrInspect(base.controller, id);
          },
          onInspect: () => this.#inspect(id),
          key: `sheet:${id as string}`,
          clip: list,
        });
      },
    };
  }

  #drawCell(
    context: BoardDrawContext,
    cell: PlaySheetCell<InstanceId>,
    item: PlaySheetItem,
    list: Rect,
    offered: ReadonlyMap<InstanceId, string> | null,
    stops: Map<string, FocusStop>,
    order: string[],
  ): void {
    const rect: Rect = { ...cell.rect, y: list.y + cell.rect.y };
    const id = cell.id;
    // Upright and dimmed with a plate, so every card in the grid reads the same way up.
    drawCharacter(context, rect, { ...item.panel, exhausted: false }, { shape: "card" });
    const g = this.add.graphics();
    if (!item.ready) {
      g.fillStyle(surface.void.hex, 0.42).fillRoundedRect(rect.x, rect.y, rect.width, rect.height, 8);
      const words = this.add
        .text(rect.x + rect.width / 2, rect.y + rect.height * 0.42, t("board.tag.exhausted"), {
          ...textStyle(typeRole.label, surface.ink.hex),
          backgroundColor: surface.paper.css,
          padding: { x: 6, y: 3 },
        })
        .setOrigin(0.5);
      fitText(words, rect.width - 8, typeRole.label.size);
    }
    const option = offered?.get(id);
    const at = option === undefined ? -1 : this.#selected.indexOf(option);
    const usable = !offered && (context.marks?.usableAbilities.has(id) ?? false);
    if (option !== undefined || usable) {
      const ring = this.add.graphics();
      ring
        .lineStyle(4, signal.caution.hex, 1)
        .strokeRoundedRect(rect.x - 3, rect.y - 3, rect.width + 6, rect.height + 6, 10);
      if (at >= 0) {
        ring
          .lineStyle(3, surface.ink.hex, 1)
          .strokeRoundedRect(rect.x - 6, rect.y - 6, rect.width + 12, rect.height + 12, 12);
        const ordered = (this.#question()?.choice.ordered ?? false) === true;
        const badge = { x: rect.x + rect.width - 16, y: rect.y + 16 };
        ring.fillStyle(surface.ink.hex, 1).fillCircle(badge.x, badge.y, 15);
        this.add
          .text(badge.x, badge.y, ordered ? String(at + 1) : "✓", textStyle(typeRole.stat, surface.paper.hex))
          .setOrigin(0.5);
      }
    }
    const key = `card:${id as string}`;
    const activate = (): void => {
      if (option !== undefined) this.#toggle(option);
      else if (context.controller.tapInMode(id)) this.#leaveNow();
      else this.#useOrInspect(context.controller, id);
    };
    stops.set(key, {
      rect: () => ({ ...rect, y: rect.y - this.#scroll.offsetPx }),
      view: list,
      activate,
      inspect: () => this.#inspect(id),
      ensureVisible: () => {
        // The group's heading comes along with its first row.
        const heading = this.#grid?.headings.find((one) => one.row === cell.row - 1);
        if (heading) this.#region?.scrollIntoView(heading.row);
        this.#region?.scrollIntoView(cell.row);
      },
    });
    order.push(key);
  }

  /** Where a keyboard or pad starts: the first card of the group opened on, else the first card. */
  #firstKey(): string | null {
    const cells = this.#grid?.cells ?? [];
    const cell = cells.find((one) => one.group === this.#data.group) ?? cells[0];
    return cell ? `card:${cell.id as string}` : null;
  }

  /** The cards in the list's window now, for the hover popover. */
  #visibleCards(): ReadonlyMap<InstanceId, Rect> {
    const shown = new Map<InstanceId, Rect>();
    const list = this.#list;
    if (!list || this.#peeking) return shown;
    for (const cell of this.#grid?.cells ?? []) {
      const rect = { ...cell.rect, y: list.y + cell.rect.y - this.#scroll.offsetPx };
      if (rect.y + rect.height > list.y && rect.y < list.y + list.height) shown.set(cell.id, rect);
    }
    return shown;
  }

  /** Dev e2e hook. */
  #hook(): void {
    if (!__MC_TEST_HOOKS__) return;
    (window as unknown as { __mcPlaySheetDebug?: unknown }).__mcPlaySheetDebug = {
      cards: () => [...this.#visibleCards()].map(([id, rect]) => ({ id, rect })),
      all: () => this.#grid?.cells.map((cell) => cell.id) ?? [],
      list: () => this.#list,
      picking: () => this.#picking,
      peeking: () => this.#peeking,
      selected: () => [...this.#selected],
      scrollY: () => this.#scroll.offsetPx,
      covered: () => this.#covered,
      open: () => this.scene.isActive(SCENES.playSheet),
    };
  }
}
