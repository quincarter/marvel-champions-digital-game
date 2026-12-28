/**
 * The game log's large view: the lines of `view/log-lines.ts` in a Lit panel over the canvas (`@mc/ui`'s `mc-game-log`,
 * mounted with `dom/dom-region.ts`), with a close button and a "newer" chip while the player is reading back. It opens
 * from the title bar (`view/log-dock.ts`, issue #550), from the Board beside the table and from the villain phase
 * inside its own panel.
 *
 * The DOM does the list: native scrolling (a wheel, a trackpad, a finger drag), the browser skipping lines far from the
 * view, and following the newest line while the reader is at the bottom. What stays here is what the scene needs of
 * it: the panel's ground, the close button's glyph (`dom/control-glyphs.ts`), the close button's rect for the focus
 * route, the right stick's scroll and the focus ring round the panel (drawn in the DOM, since a Phaser ring would sit
 * under it).
 *
 * The tables of loose cards (Playmat and Face-off, #659) show the same log as rows of pictures and amounts, in
 * `mc-table-log` (`LogPanelOptions.table`). Both elements scroll, follow, mark and close the same way, so everything
 * here but handing over the lines is shared.
 */

import type Phaser from "phaser";
import type { CardId } from "@mc/content";
import type { CardFace } from "../../art/art-source.js";
import "@mc/ui";
import { type McGameLog, McTableLog } from "@mc/ui";
import { ControlGlyphs } from "../../dom/control-glyphs.js";
import { type DomRegion, renderNow } from "../../dom/dom-region.js";
import { domFocusRing } from "../../dom/dom-ring.js";
import { mountElement } from "../../dom/element-region.js";
import { PictureLeases } from "../../dom/picture-leases.js";
import { t } from "../../i18n/translate.js";
import { onArtChange, onLanguageChange } from "../../language-change.js";
import { CardEvents } from "../../dom/card-events.js";
import { addPressShield } from "../../ui/press-shield.js";
import { paintPanel } from "../../ui/widgets.js";
import type { HoverCardIdRect } from "../../view/card-hover.js";
import type { Rect } from "../../view/layout.js";
import type { ShortcutId } from "../../view/input-shortcuts.js";
import type { LogType } from "../../view/log-dock.js";
import type { LogLine, LogState } from "../../view/log-lines.js";
import { shownLines } from "../../view/log-words.js";
import { type LogRowGroup, tableLogOf } from "../../view/table-log.js";
import type { FocusRing } from "../focus-route.js";
import { lessMotion } from "./loose/card-group.js";
import { tableLogGroups, tableLogWords } from "./table-log-props.js";

const HEADER_HEIGHT = 50;
const CLOSE_WIDTH = 150;
const CLOSE_HEIGHT = 38;
const PAD_X = 16;

export interface LogPanelOptions {
  readonly type: LogType;
  /** The header's way out: what it says, and the press. */
  readonly closeLabel: string;
  readonly onClose: () => void;
  /** A button under the title: the last villain phase, where the table has no handle for it. */
  readonly action?: { readonly label: string; readonly run: () => void } | null;
  /** The shortcuts the close button's glyph shows on a keyboard or pad; null for none (a layout the glyphs don't fit). */
  readonly glyphIds: readonly ShortcutId[] | null;
  /** The tables of loose cards: the log as rows (`mc-table-log`), and the moves a row can take back. */
  readonly table?: {
    readonly undo: ReadonlyMap<string, number>;
    readonly onUndo: (target: number) => void;
    readonly phone: boolean;
  };
}

export interface LogPanelConfig {
  /** Scenes drawn over only part of the screen, under which the log stays shown (`DomRegion`'s `shownUnder`). */
  readonly shownUnder?: readonly string[];
  /**
   * The box of the card hover popover while one is up, which a Phaser popover cannot be drawn over the panel for: it is
   * cut out of the panel (`DomRegion#setHoles`), as `scenes/rules.ts` does.
   */
  readonly hoverRect?: () => Rect | null;
  /**
   * A card name in a line was tapped, clicked, right-clicked or held (issue #1340): the scene opens Inspect for it. Its
   * hover goes to the scene's popover through `hoveredCards`.
   */
  readonly onInspectCard?: (cardId: string, face: unknown) => void;
}

const NO_CARDS: ReadonlyMap<string, HoverCardIdRect> = new Map();

/** What Inspect opens for a card name in the log (`LogPanelConfig.onInspectCard`): the card, on the face the line linked. */
export function logCardInspect(
  cardId: string,
  face: unknown,
): { readonly card: { readonly cardId: CardId; readonly face: CardFace; readonly fromGame: true } } {
  return {
    card: { cardId: cardId as CardId, face: (face as CardFace | undefined) ?? { kind: "front" }, fromGame: true },
  };
}

/**
 * Whether two lists say the same, so an unchanged log does not make the panel render again (the villain phase builds
 * new line objects on every draw).
 */
function sameLines(a: readonly LogLine[], b: readonly LogLine[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  return a.every((line, index) => {
    const other = b[index]!;
    return (
      line === other ||
      (line.id === other.id &&
        line.ref === other.ref &&
        line.text === other.text &&
        line.voice === other.voice &&
        sameCards(line.cards, other.cards) &&
        line.tags.length === other.tags.length &&
        line.tags.every((tag, at) => tag.status === other.tags[at]!.status && tag.spent === other.tags[at]!.spent))
    );
  });
}

/** Whether two lines link the same card names (`LogLine.cards`). */
function sameCards(a: LogLine["cards"], b: LogLine["cards"]): boolean {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return (a?.length ?? 0) === 0 && (b?.length ?? 0) === 0;
  return a.every(
    (card, at) =>
      card.start === b[at]!.start &&
      card.end === b[at]!.end &&
      card.cardId === b[at]!.cardId &&
      JSON.stringify(card.face) === JSON.stringify(b[at]!.face),
  );
}

export class LogPanel {
  readonly #redraw: () => void;
  readonly #config: LogPanelConfig;
  #region: DomRegion<McGameLog | McTableLog> | null = null;
  readonly #leases = new PictureLeases();
  /** The rows last handed over, so a draw that changes none makes no new ones; null after new art came in. */
  #groups: readonly LogRowGroup[] | null = null;
  #offArt: (() => void) | null = null;
  #onUndo: (target: number) => void = () => undefined;
  #glyphs: ControlGlyphs | null = null;
  #ring: FocusRing | null = null;
  #cards: CardEvents | null = null;
  #scene: Phaser.Scene | null = null;
  #offLanguage: (() => void) | null = null;
  /** Where the panel was drawn last, or null while it isn't on screen (another phone tab). */
  #rect: Rect | null = null;
  #onClose: () => void = () => undefined;
  #onAction: () => void = () => undefined;
  #glyphIds: readonly ShortcutId[] | null = null;
  /** What the words and the close button were last set to, so a draw that changes nothing renders nothing. */
  #wordsKey = "";
  #closeKey = "";

  constructor(redraw: () => void, config: LogPanelConfig = {}) {
    this.#redraw = redraw;
    this.#config = config;
  }

  /**
   * The card name the mouse rests on, for the scene's `HoverPreview` (`cardIds`); empty while the panel is not shown or
   * the mouse is on no card name.
   */
  hoveredCards(): ReadonlyMap<string, HoverCardIdRect> {
    return this.#rect && this.#cards ? this.#cards.hovered() : NO_CARDS;
  }

  /** A new game: back to following the newest line. */
  reset(): void {
    this.#region?.element.scrollToLatest();
    this.hide();
  }

  /** The layout isn't showing the log this draw. */
  hide(): void {
    this.#rect = null;
    this.#glyphs?.reset();
    this.#region?.setHidden(true);
  }

  /** The right stick while the log has focus: `dy` pixels (positive scrolls toward the newest line). */
  onPadScroll(dy: number): void {
    if (!this.#rect) return;
    this.#region?.element.scroller?.scrollBy({ top: dy });
  }

  /** The rows' own element, while the log is one of rows. */
  #rows(): McTableLog | null {
    const element = this.#region?.element;
    return element instanceof McTableLog ? element : null;
  }

  /** The controller's Inspect on the focused log: opens the marked card name (true), or there is none in view (false). */
  inspectCued(): boolean {
    if (this.#rect === null) return false;
    // Inspect opens cards: the rows' filters and undo buttons answer only the activate press.
    const rows = this.#rows();
    if (rows && !rows.cuedCard?.dataset.card) return false;
    return this.#region?.element.inspectCued() ?? false;
  }

  /** Presses whatever is marked, a filter included, for a screen whose activate press is the close button's. */
  pressMarked(): boolean {
    return this.#rect !== null && (this.#region?.element.inspectCued() ?? false);
  }

  /**
   * The controller's activate press on the log: the "newer" chip while it shows, else the marked card name. Rows have
   * buttons of their own to press while reading back, so there the mark comes first.
   */
  pressCued(): boolean {
    if (this.#rect === null) return false;
    const rows = this.#rows();
    if (rows) return rows.inspectCued() || rows.jumpToLatest();
    return this.jumpToLatest() || this.inspectCued();
  }

  /** Up / down with the log focused: the mark steps to the row above or below (true when it moved); lines have no rows. */
  moveCueRow(step: 1 | -1): boolean {
    return this.#rect !== null && (this.#rows()?.moveCueRow(step) ?? false);
  }

  /** Whether a card name is marked now (`cueCards`): none is while no name is in view. */
  hasCue(): boolean {
    return this.#rect !== null && (this.#region?.element.cuedCard ?? null) !== null;
  }

  /** Left / right with the log focused: the mark steps to the card name before or after it (true when it moved). */
  moveCue(step: 1 | -1): boolean {
    return this.#rect !== null && (this.#region?.element.moveCue(step) ?? false);
  }

  /** Down to the newest line if the chip is showing; false if not. */
  jumpToLatest(): boolean {
    return this.#rect !== null && (this.#region?.element.jumpToLatest() ?? false);
  }

  /**
   * The close button's box in game coordinates, for the focus route, or null while the panel is not shown. Read from
   * the DOM, as the button is drawn there.
   */
  closeRect(): Rect | null {
    const rect = this.#rect;
    const region = this.#region;
    if (!rect || !region) return null;
    renderNow(region.element);
    const button = region.element.closeButton;
    const read = button ? region.rectOf(button) : null;
    return read && read.width > 0 ? read : this.#closeRectOf(rect);
  }

  /**
   * Mark the card name Inspect opens (the newest one in view), for a screen where the log has the controller without
   * a ring round it: the Villain phase's log view, whose only stop is its close button.
   */
  cueCards(on: boolean): void {
    const element = this.#region?.element;
    if (!element || element.cue === on) return;
    element.cue = on;
    // Marked now, not at the element's next update: a key press that turned the mark on acts on it at once (#1516).
    renderNow(element);
  }

  /**
   * The focus ring round the whole panel (the log has no stop to ring), or none for `null`. `marked` keeps the card names
   * marked without a ring: the controller drives the log from a decision peeking beside it (issue #1516).
   */
  showRing(rect: Rect | null, marked = false): void {
    // The ring means the log has the controller: mark the card name its Inspect opens.
    this.cueCards(rect !== null || marked);
    const scene = this.#scene;
    if (!rect || !scene) {
      this.#ring?.hide();
      return;
    }
    this.#ring ??= domFocusRing(scene, undefined, new Set(this.#config.shownUnder ?? []));
    this.#ring.show(rect, "static", true);
  }

  #closeRectOf(rect: Rect): Rect {
    return {
      x: rect.x + rect.width - PAD_X - CLOSE_WIDTH,
      y: rect.y + (HEADER_HEIGHT - CLOSE_HEIGHT) / 2,
      width: CLOSE_WIDTH,
      height: CLOSE_HEIGHT,
    };
  }

  draw(scene: Phaser.Scene, rect: Rect, log: LogState, options: LogPanelOptions): void {
    this.#onClose = options.onClose;
    this.#onAction = options.action?.run ?? (() => undefined);
    // The ground stays in Phaser too: while the panel is hidden under a scene's scrim (the decision sheet), the dimmed
    // panel is still there rather than a hole in the table.
    const ground = scene.add.graphics();
    paintPanel(ground, rect, "rail", "rest");
    // Presses on the panel reach Phaser too (its listeners are on the window): nothing under it hears them.
    addPressShield(scene, rect);

    const tag = options.table ? "mc-table-log" : "mc-game-log";
    if (this.#scene !== scene || this.#region?.element.localName !== tag) this.#mount(scene, rect, tag);
    // After the mount: a new mount tears the old panel down first, which forgets where it was drawn.
    this.#rect = rect;
    const region = this.#region!;
    region.setRect(rect);
    region.setHidden(false);
    // The panel rides the ground's entrance and exit (the villain phase slides its objects out), as an overlay's does.
    region.follow(ground);
    this.#glyphIds = options.glyphIds;
    this.#syncCloseGlyph();

    const element = region.element;
    if (element instanceof McTableLog) {
      this.#drawRows(element, log, options);
      return;
    }
    const words = {
      heading: t("log.title"),
      closeLabel: options.closeLabel,
      actionLabel: options.action?.label ?? "",
      emptyText: t("log.empty"),
      newerLabel: t("log.newer"),
      latestLabel: t("log.latest"),
      statusNames: {
        stunned: t("log.status.stunned"),
        confused: t("log.status.confused"),
        tough: t("log.status.tough"),
      },
    };
    const wordsKey = JSON.stringify([words, options.type]);
    if (wordsKey !== this.#wordsKey) {
      this.#wordsKey = wordsKey;
      Object.assign(element, words);
      element.refSize = options.type.ref;
      element.bodySize = options.type.body;
    }
    // A line is worded as it is read (`view/log-words.ts`): the same lines read in a new language, or with card names
    // that came in since, are handed over again so the panel words them afresh.
    // Each line is worded as it is drawn (`shownLine`, cached per line and language), so a new language or card names
    // that came in since show as changed text here.
    const lines = shownLines(log);
    if (!sameLines(element.lines as readonly LogLine[], lines)) element.lines = lines;
  }

  /** The log as rows (`view/table-log.ts`). */
  #drawRows(element: McTableLog, log: LogState, options: LogPanelOptions): void {
    const table = options.table!;
    this.#onUndo = table.onUndo;
    element.mode = table.phone ? "phone" : "dock";
    element.still = lessMotion();
    element.actionLabel = options.action?.label ?? "";
    const words = tableLogWords(options.closeLabel);
    const wordsKey = JSON.stringify(words);
    if (wordsKey !== this.#wordsKey) {
      this.#wordsKey = wordsKey;
      element.words = words;
    }
    const groups = tableLogOf(log, table.undo);
    if (groups === this.#groups) return;
    this.#groups = groups;
    this.#leases.begin();
    element.groups = tableLogGroups(groups, this.#leases);
    // The old pictures' holds go once the new rows are up.
    renderNow(element);
    this.#leases.end();
  }

  /** The close button's glyph for the input in use: all that a change of input changes, so nothing else is drawn. */
  #syncCloseGlyph(): void {
    const glyphs = this.#glyphs!;
    glyphs.reset();
    const closeGlyph = this.#glyphIds
      ? (glyphs.glyph("close", this.#glyphIds, "paper", CLOSE_HEIGHT, this.#rows() ? "left" : "inside") ?? null)
      : null;
    glyphs.settled();
    const closeKey = JSON.stringify(closeGlyph);
    if (closeKey === this.#closeKey) return;
    this.#closeKey = closeKey;
    this.#region!.element.closeGlyph = closeGlyph;
  }

  /** The panel's DOM, made once per visit of the scene (its region goes with the scene). */
  #mount(scene: Phaser.Scene, rect: Rect, tag: "mc-game-log" | "mc-table-log"): void {
    this.#teardown();
    this.#scene = scene;
    const { region } = mountElement<"mc-game-log" | "mc-table-log">(scene, tag, rect, {
      ...(this.#config.shownUnder ? { shownUnder: this.#config.shownUnder } : {}),
    });
    this.#region = region;
    const hoverRect = this.#config.hoverRect;
    if (hoverRect)
      region.setHoles(() => {
        const hover = hoverRect();
        return hover ? [hover] : [];
      });
    // Phaser hears the mouse on the canvas only, which the panel covers: the card hover popover needs the moves.
    region.forwardMouseMoves();
    this.#cards = new CardEvents(region);
    this.#cards.onInspect = (cardId, face) => this.#config.onInspectCard?.(cardId, face);
    region.element.addEventListener("mc-activate", (event) => {
      if (event.detail.key === "close") this.#onClose();
      if (event.detail.key === "action") this.#onAction();
    });
    region.element.addEventListener("mc-table-log", (event) => {
      const act = event.detail;
      if (act.type === "close") this.#onClose();
      else if (act.type === "action") this.#onAction();
      else this.#onUndo(Number(act.key));
    });
    this.#leases.watch(region.element);
    this.#offArt = onArtChange(() => {
      this.#groups = null;
      if (this.#rect) this.#redraw();
    });
    this.#glyphs = new ControlGlyphs(scene, () => this.#syncCloseGlyph());
    this.#offLanguage = onLanguageChange(() => this.#redraw());
    const gone = (): void => {
      if (this.#scene === scene) this.#teardown();
    };
    scene.events.once("shutdown", gone);
    scene.events.once("destroy", gone);
  }

  #teardown(): void {
    this.#offLanguage?.();
    this.#offLanguage = null;
    this.#offArt?.();
    this.#offArt = null;
    this.#leases.dispose();
    this.#groups = null;
    this.#glyphs?.dispose();
    this.#glyphs = null;
    this.#ring?.destroy();
    this.#ring = null;
    this.#cards?.destroy();
    this.#cards = null;
    this.#region?.destroy();
    this.#region = null;
    this.#scene = null;
    this.#rect = null;
    this.#wordsKey = "";
    this.#closeKey = "";
  }
}
