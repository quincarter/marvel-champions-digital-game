/**
 * The card hover popover: rest a mouse on a card and see it larger beside the pointer, with the state it is
 * in (exhausted, damage, threat, counters, attachments). A scene that shows cards creates one, feeds it after each
 * draw, and destroys it on shutdown: the Board for the table (`scenes/board.ts`), the villain phase for its own cards
 * (`scenes/villain-phase.ts`). Nothing here changes the game.
 *
 * It takes no input: its objects are not interactive, so a click, a drag, a target pick or a hold goes to whatever
 * was under the pointer exactly as before. It listens to the scene's pointer moves instead of putting a listener on
 * every card, and reads where cards are from the scene's own rects for its last draw (`HoverPreviewDeps.cards`). The
 * rules for when it may show, how big it is and where it sits are in `view/card-hover.ts`.
 */

import { resyncLiveRegions } from "../dom/dom-region.js";
import Phaser from "phaser";
import type { AnyCard } from "@mc/content";
import { cardOf, getInstance, type InstanceId } from "@mc/engine";
import {
  CARD_BACKS,
  artLanguageNow,
  defaultFaceFor,
  isStandInArt,
  type ArtSource,
  type CardFace,
} from "../art/art-source.js";
import { artKeyFor, cardArt, drawArt } from "../art/card-art.js";
import { gameDeps } from "../content/game-deps.js";
import { hoverCardOf, hoverKindShown } from "../content/hover-card.js";
import type { FacedownHover } from "../scenes/board/context.js";
import { SCENES } from "../scenes/keys.js";
import { tableCardModelOf } from "../scenes/table-card-model.js";
import { appSession } from "../session.js";
import { font, surface, typeRole } from "../tokens.js";
import { drawGeneratedFace, faceModelOf } from "./generated-card-face.js";
import { setChromeCover } from "./chrome-cover.js";
import { markRenderDirty } from "./idle-render.js";
import { textStyle } from "./theme.js";
import { McHpPlate, fieldsOf, paintThreatMeter } from "./widgets.js";
import { schemePanel } from "../view/board-model.js";
import { perRoundHoverLine } from "../view/per-round-threat.js";
import {
  HOVER_ICON_DIM_ALPHA,
  HOVER_ICON_FONT_SIZE,
  HOVER_ICON_GLYPH_WIDTH,
  HOVER_ICON_PAD,
  hoverIconLineOffsets,
  hoverIconLines,
  hoverIconsBlockHeight,
  type HoverIconLine,
} from "../view/card-hover-icons.js";
import {
  HOVER_DELAY_MS,
  HOVER_PREFETCH_MS,
  HOVER_FULL_WAIT_MS,
  HOVER_SCAN_WAIT_MS,
  hoverWaitsForArt,
  slotOfHoverKey,
  hoverCandidateAt,
  hoverCardIdAt,
  hoverKeyOfCardId,
  hoverSlotOf,
  clipHoverRect,
  type HoverCardIdRect,
  hoverWorthShowing,
  hoverCardSize,
  HOVER_MARGIN,
  villainHoverArea,
  hoverPlacement,
  hoverRoomBeside,
  hoverRoomClear,
  hoverRoomFor,
  hoverSizeOverBand,
  hoverStateLines,
  keepsHoverThroughDraw,
  rectContains,
  plainHoverSignature,
  type Size,
} from "../view/card-hover.js";
import { cardInspectModel, type InspectModel } from "../view/inspect-model.js";
import type { Rect } from "../view/layout.js";
import { zoomPlacement } from "../view/inspect-hold.js";
import { peekCardSize, peekPlacement, peekReadable } from "../view/long-press-peek.js";
import { tableGame } from "../view/table-game.js";
import { canvasHidden } from "../dom/canvas-hidden.js";
import { fillCardShape, strokeCardShape } from "./card-frame.js";

/** Above every other thing the Board draws (the phase band is 1150). */
const HOVER_DEPTH = 2000;
const STRIP_GAP = 6;
/** A card back's shape, for a popover whose scan has not arrived. */
const BACK_SHAPE: Rect = { x: 0, y: 0, width: 69, height: 100 };
/** The least part of its size a facedown pile's card back is shrunk to for its caption: it says less than the words. */
const HOVER_BACK_LEAST = 0.2;
/** The width a facedown pile's caption wraps at under a back shrunk narrower than it for a short room. */
const HOVER_CAPTION_WIDTH = 320;
/** The scheme's threat meter under a scheme's popover: the board's own, a little taller to read at a glance. */
const METER_HEIGHT = 26;
/** The health plate a defend option's picture previews (#298): as tall as the table's own, so its numbers read. */
const HP_PLATE_HEIGHT = 44;
const FADE_MS = 90;

export interface HoverPreviewDeps {
  /** Each game card's rect as the scene last drew it, by instance. Absent on a screen with no game (the deck screens). */
  readonly cards?: () => ReadonlyMap<InstanceId, Rect>;
  /** The card as drawn, for its popover's size, where its rect in `cards` is a larger row around it. */
  readonly sizeRects?: () => ReadonlyMap<InstanceId, Rect>;
  /**
   * Each game card as the scene shows it now, one entry per picture (`hoverCardHitsOf`): read instead of `cards` when
   * given, for a screen that shows one card more than once (the recap's "Ultron attacks …" rows) or inside a region
   * that scrolls without a redraw.
   */
  readonly hits?: () => readonly HoverCardHit[];
  /**
   * Plain cards by card id, for a screen with no game behind it (Decks, the deck builder, Rules): the popover is the
   * card's scan with no state strip. Called on every pointer move, so a scrolling list computes its on-screen rects
   * here from its own scroll and clips them to its viewport (`clipHoverRect`) rather than noting them at draw time.
   */
  readonly cardIds?: () => ReadonlyMap<string, HoverCardIdRect>;
  /**
   * Piles of facedown encounter cards dealt to a player (`FacedownHover`): the popover shows the encounter card back
   * with the pile's caption under it, never a card's face. Checked before `cards`, since a pile sits on an identity card.
   */
  readonly facedown?: () => readonly FacedownHover[];
  /**
   * The area the popover may use for this pointer, or null when it must not show at all (`view/card-hover.ts`
   * `hoverArea` for the table, `villainHoverArea` for the villain phase).
   */
  readonly area: (pointer: Phaser.Input.Pointer) => Rect | null;
  /**
   * What scenes above this one draw over part of that area: a docked sheet (`choiceDock`), a peeking one's banner
   * (`peekBanner`), a replay's bar (`replayCovers`). The pointer may rest on any card in the area, but the popover,
   * pinned or not, is sized and placed clear of them, never under them (#1687).
   */
  readonly covers?: () => readonly (Rect | null)[];
  /**
   * What the popover is placed clear of though its own cards are hovered: the box a cost is paid in, whose buttons are
   * the next press.
   */
  readonly keepClear?: () => readonly (Rect | null)[];
  /**
   * What the popover is not laid over while there is a spot for it elsewhere: the cards a question is picking among and
   * the words that say what a pick does (`hoverRoomClear`). Many small rects, unlike `keepClear`'s docked boxes.
   */
  readonly avoid?: () => readonly Rect[];
  /**
   * Skip a card already drawn large (`hoverWorthShowing`). Off unless set: the popover is the setting's size or 1.5x
   * the card as drawn, whichever is larger (`hoverCardSize`), so a large card on the table (the hero panel) still gets
   * a bigger copy.
   */
  readonly skipLarge?: boolean;
}

const sameRects = (a: readonly Rect[], b: readonly Rect[]): boolean =>
  a.length === b.length &&
  a.every((rect, i) => {
    const other = b[i]!;
    return rect.x === other.x && rect.y === other.y && rect.width === other.width && rect.height === other.height;
  });

/** True when the pointer is a mouse (or pen): a touch has long-press Inspect instead. */
export const isMousePointer = (pointer: Phaser.Input.Pointer): boolean =>
  !pointer.wasTouch && (pointer.event as PointerEvent | undefined)?.pointerType !== "touch";

/**
 * Scenes that run over a screen and take its input. Not "any active scene": a screen opened from the Board or Pause
 * (Rules) has scenes beneath it that are active too, and scene order does not say which is on top (Inspect is
 * registered before Rules but sits over it).
 */
const COVERING_SCENES: readonly string[] = [
  SCENES.inspect,
  SCENES.choice,
  SCENES.pause,
  SCENES.tableView,
  SCENES.rules,
  SCENES.settings,
  SCENES.unlocks,
  SCENES.saveData,
  SCENES.unlockConfirm,
  SCENES.nameConflict,
  SCENES.deckActions,
  SCENES.searchHelp,
  SCENES.poolPick,
  SCENES.cameoPick,
  SCENES.endTurnConfirm,
  SCENES.replayMenu,
  SCENES.tutorialResumeConfirm,
  SCENES.holdOn,
  SCENES.extrasViewer,
  SCENES.campaignBeat,
  SCENES.campaignLost,
  SCENES.teamUpSplash,
  SCENES.turnBoostSpotlight,
  SCENES.teamUpInfo,
  SCENES.evidence,
  SCENES.pileView,
  SCENES.deckLeft,
  SCENES.schemeFan,
  SCENES.roundDebrief,
  SCENES.villainPhase,
  SCENES.reportIssue,
  SCENES.playerStats,
  SCENES.missionGuide,
];

/**
 * The popover's area for a whole-screen scene (the deck screens, Rules, the Aftermath picker): the whole screen for
 * a mouse, and nothing while a covering scene (Inspect, Settings, a confirm) is running over this one.
 * `beneath` names covering scenes that sit under this one (Pause under Rules); `blocked` adds the scene's own modals.
 */
export function screenHoverArea(
  scene: Phaser.Scene,
  pointer: Phaser.Input.Pointer,
  options: { readonly beneath?: readonly string[]; readonly blocked?: () => boolean } = {},
): Rect | null {
  if (options.blocked?.()) return null;
  const { width, height } = scene.scale.gameSize;
  const overlays = COVERING_SCENES.filter(
    (key) => key !== scene.scene.key && !options.beneath?.includes(key) && scene.scene.manager.isActive(key),
  );
  return villainHoverArea({
    mouse: isMousePointer(pointer),
    scale: appSession().settings.cardHoverScale,
    overlays,
    viewport: { x: 0, y: 0, width, height },
  });
}

/** What a pad or key zoom shows: the card, where it is drawn now, and the area the popover may use. */
export interface PinnedHover {
  readonly id: InstanceId;
  readonly rect: Rect;
  readonly area: Rect;
  /** A plain card (a screen with no game: Set the table's modular tiles): `id` is then its card id and the face to show. */
  readonly plain?: { readonly face?: CardFace };
  /** Show the card at least this tall (within `area`), for a screen whose cards are already as large as the setting's popover. */
  readonly minHeight?: number;
  /**
   * A finger holding the card (long-press Peek, #1117): the popover is sized around it (`peekCardSize`, whatever the
   * hover setting) and goes above it, or wherever it stays clear of the finger (`peekPlacement`), not beside the card.
   */
  readonly at?: { readonly x: number; readonly y: number };
}

type Finger = NonNullable<PinnedHover["at"]>;
const samePoint = (a: Finger | null, b: Finger | null): boolean => a?.x === b?.x && a?.y === b?.y;

export class HoverPreview {
  /** The held-Inspect zoom (decision 8): while set, the popover shows this card beside its table rect and the pointer does nothing. */
  #pinned: (() => PinnedHover | null) | null = null;
  #pointer: Phaser.Input.Pointer | null = null;
  /** The card the delay is running for. */
  #pendingId: string | null = null;
  /** The rect of the picture `#candidate` last found, for the popover's size: one card can be shown in several places. */
  #candidateRect: Rect | null = null;
  /** The picture the pointer is on, whatever kind it is (a card in play, a plain card, a facedown pile). */
  #under: Rect | null = null;
  /** The card's own rect when `#under` is the row or panel it is drawn in (`sizeRects`). */
  #shape: Rect | null = null;
  /** The room the shown popover was sized for, or null for a pinned one. */
  #builtRoom: Rect | null = null;
  /** The health preview noted with that picture (a defend option's), if any. */
  #candidateHp: HoverHpPreview | null = null;
  #timer: Phaser.Time.TimerEvent | null = null;
  /** The bounds of the topmost interactive thing under the pointer, as last asked of Phaser. */
  #topmost: Rect | null = null;
  /**
   * The scene has been drawn again and Phaser can't say yet what is under the pointer: it takes new objects into its
   * hit test at the next frame (or pointer event, `ui/fresh-zones.ts`, which also orders the ones not rendered yet). Until
   * then `#topmost` stands, so a popover stays up through a redraw, and `#onUpdate` looks again once the new pictures
   * are rendered. Until the mouse has `moved`, only `keep` comes back, the card whose popover was up or on its way:
   * another card drawn under a mouse at rest opens nothing. `shown`: the card whose popover was up, which comes back with
   * no delay.
   */
  #fresh: {
    readonly keep: string | null;
    readonly shown: string | null;
    readonly moved: boolean;
    readonly rendered: boolean;
  } | null = null;
  /** The card the popover is showing. */
  #shownId: string | null = null;
  /** `plainHoverSignature` of the plain card the popover was built for, or null for a card in play or a pile. */
  #shownPlain: string | null = null;
  /** For the e2e debug hooks: how many popovers have been built, and the alpha the shown one started at (0: it faded in). */
  #builds = 0;
  #startAlpha = 1;
  #draws = 0;
  /** The card whose popover last faded in: its rebuilds (a scan arriving, a resize) show at once and keep it. */
  #fadedKey: string | null = null;
  #visual: Phaser.GameObjects.Container | null = null;
  #size: Size = { width: 0, height: 0 };
  /** What the shown popover was sized beside (`#room`). */
  #besideCovers: readonly Rect[] = [];
  /** The pinned target's `minHeight` while its popover is being built. */
  #minHeight = 0;
  /** The finger a long-press Peek is sized around (`peekCardSize`) while its popover is being built, else null. */
  #peekAt: { readonly x: number; readonly y: number } | null = null;
  /** The finger the shown Peek was sized around, else null. */
  #shownAt: Finger | null = null;
  /** A card pressed or scrolled over stays quiet until the pointer moves to another one. */
  #suppressed: string | null = null;
  #destroyed = false;
  /** The scan the shown popover is waiting for (a plain frame stands in until it arrives), if any. */
  #waitingKey: string | null = null;
  /** The popover is fading in (not cut out of a page over the canvas yet: `shownRect`). */
  #fading = false;
  /** The shown popover drew a scan, not the plain frame or generated face (for the e2e debug hooks). */
  #scanned = false;
  /** The card whose popover is held back for its picture, and since when (scene time): kept through a redraw. */
  #artWait: {
    readonly id: string;
    readonly since: number;
    /** The picture it waits for, and whether a scan could already draw it (it waits for the full copy). */
    readonly key: string;
    readonly scanned: boolean;
  } | null = null;
  readonly #artOff: () => void;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly deps: HoverPreviewDeps,
  ) {
    const { input } = scene;
    input.on(Phaser.Input.Events.POINTER_MOVE, this.#onMove, this);
    input.on(Phaser.Input.Events.POINTER_DOWN, this.#onDown, this);
    input.on(Phaser.Input.Events.GAME_OUT, this.#onOut, this);
    input.on("wheel", this.#onWheel, this);
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.#onUpdate, this);
    scene.events.on(Phaser.Scenes.Events.RENDER, this.#onRender, this);
    // It goes with its scene whoever made it: the chrome buttons it covers outlive the scene (`#coverDom`).
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
    // A scan that arrives while its popover shows the plain frame replaces it, rather than waiting for the next draw.
    // Every face may have a new source ("all": a language switch, a pack's art installed or changed): a popover that is up
    // is drawn again from the new one, as the page around it is.
    this.#artOff = cardArt(scene).onArrived((why) => {
      const key = this.#waitingKey;
      if (this.#destroyed) return;
      // A popover held back for its picture (#1138) is decided again once that picture is settled: in, missing or
      // dropped (or every source changed). Another card's scan landing leaves it waiting.
      const wait = this.#artWait;
      const held = this.#visual === null && wait !== null && wait.id === this.#pendingId ? wait.id : null;
      if (held !== null) {
        if (why !== "all" && cardArt(scene).onTheWay(scene.textures, wait!.key)) return;
        // Every source changed: the old key is no longer the one to wait for; the build decides again from the new one.
        if (why === "all") this.#artWait = { ...wait!, key: "" };
        this.#timer?.remove(false);
        this.#timer = null;
        this.#show(held);
        return;
      }
      const resourced = why === "all" && this.#visual !== null;
      if (!resourced && (key === null || !scene.textures.exists(key))) return;
      this.#rebuild();
    });
  }

  /** Builds the shown popover again where it belongs now, with no fade. */
  #rebuild(): void {
    const pointer = this.#pointer;
    const wasShown = this.#shownId;
    this.#clear();
    if (this.#pinned) this.#showPinned(true);
    else if (pointer) this.#update(pointer, wasShown);
  }

  /**
   * Where the popover is on screen, or null while none shows: a screen with a DOM field moves the field aside
   * (`McTextInput.coverWith`), and a Lit page cuts it out of itself (`DomRegion.setHoles`). Null too while it fades in:
   * a page cut open under a popover still see-through shows the bare canvas behind it, an empty box (#1138).
   */
  get shownRect(): Rect | null {
    const visual = this.#visual;
    if (!visual || this.#fading) return null;
    return { x: visual.x, y: visual.y, width: this.#size.width, height: this.#size.height };
  }

  /** The key of the card the popover is showing, or null: for the e2e debug hooks. */
  get shownKey(): string | null {
    return this.#visual ? this.#shownId : null;
  }

  /**
   * The popover as the e2e debug hooks see it, or null while none shows: its key, which build it is (a redraw that kept
   * it keeps the number), its alpha now, the alpha this build started at (0 when it faded in), whether the card's popover
   * faded in when it first showed, and how many screen draws there have been (#1110).
   */
  get debugPopover(): DebugPopover | null {
    const visual = this.#visual;
    if (!visual) return null;
    return {
      key: this.#shownId,
      build: this.#builds,
      alpha: visual.alpha,
      startAlpha: this.#startAlpha,
      fadedIn: this.#fadedKey === this.#shownId,
      draws: this.#draws,
      scanned: this.#scanned,
      cutOut: this.shownRect !== null,
    };
  }

  /**
   * Shows the card `resolve` names beside its rect, with no pointer: the held-Inspect zoom. Call it again (same or new
   * resolver) when the focus moves; the popover follows. `resolve` is read on every call and every Board draw, so a card
   * that moved is followed and one that left (or an area that closed) takes the popover down.
   */
  pin(resolve: () => PinnedHover | null): void {
    if (this.#destroyed) return;
    this.#pinned = resolve;
    this.#artWait = null;
    this.#showPinned(false);
  }

  /** What the resolver names has changed under a popover that is up (a finger sliding along the hand): no fade between. */
  repin(): void {
    if (this.#pinned) this.#showPinned(true);
  }

  /** Ends the zoom; the popover returns to following the pointer. */
  unpin(): void {
    if (!this.#pinned) return;
    this.#pinned = null;
    this.#forget();
    this.#clear();
  }

  get pinned(): boolean {
    return this.#pinned !== null;
  }

  #showPinned(instant: boolean): void {
    const target = this.#pinned?.() ?? null;
    // A Peek with no room to read it in, once what is drawn over the area is taken off, shows nothing: Inspect opens.
    if (!target || (target.at && !peekReadable(target.at, this.#room(target.area)))) {
      this.#clear();
      return;
    }
    // A Peek is sized around its finger: one that moved has its card built again.
    if (this.#visual && this.#shownId === target.id && samePoint(this.#shownAt, target.at ?? null)) {
      this.#visual.setPosition(...this.#pinnedAt(target));
      this.#coverDom();
      return;
    }
    this.#clear();
    this.#minHeight = target.minHeight ?? 0;
    this.#peekAt = target.at ?? null;
    const built = target.plain
      ? this.#buildPlain(target.id, target.plain.face, target.rect, this.#room(target.area))
      : this.#build(target.id, target.rect, this.#room(target.area), null);
    this.#minHeight = 0;
    this.#peekAt = null;
    if (!built) return;
    this.#shownId = target.id;
    this.#shownAt = target.at ?? null;
    this.#adopt(built);
    built.container.setPosition(...this.#pinnedAt(target));
    this.#coverDom();
    if (instant || appSession().settings.reducedMotion) return;
    this.#tweenIn(built.container);
  }

  /** Fades a new popover in from nothing; a page over the canvas cuts it out of itself once it is whole (`shownRect`). */
  #tweenIn(container: Phaser.GameObjects.Container): void {
    container.setAlpha(0);
    this.#fading = true;
    this.scene.tweens.add({
      targets: container,
      alpha: 1,
      duration: FADE_MS,
      // Stopped too (`tween.stop()`), or the popover would never be cut out of the page. A tween destroyed outright
      // (`tweens.killAll()`) fires neither, but the screens that do that rebuild, and `#clear` resets the fade.
      onComplete: () => this.#whole(container),
      onStop: () => this.#whole(container),
    });
  }

  /** The popover `container` is in (or its fade was cut short): a page over the canvas may cut it out now. */
  #whole(container: Phaser.GameObjects.Container): void {
    if (this.#visual !== container || !this.#fading) return;
    this.#fading = false;
    container.setAlpha(1);
    this.#coverDom();
    resyncLiveRegions();
  }

  #pinnedAt(target: PinnedHover): [number, number] {
    const room = this.#room(target.area);
    const at = target.at ? peekPlacement(target.at, this.#size, room) : zoomPlacement(target.rect, this.#size, room);
    return [at.x, at.y];
  }

  /** Called at the end of every Board draw: the draw destroyed the popover with the rest of the scene, so it is rebuilt where the pointer still is. */
  onDraw(): void {
    if (this.#destroyed) return;
    this.#draws += 1;
    const last = this.#fresh;
    this.#fresh = {
      keep: this.#shownId ?? this.#pendingId ?? last?.keep ?? null,
      shown: this.#shownId ?? last?.shown ?? null,
      moved: last?.moved ?? false,
      rendered: false,
    };
    // An unchanged canvas is not rendered for a while (`idle-render.ts`), and the look after this waits for it.
    markRenderDirty();
    // The old answer is for the card it was given for, not for one that took its place.
    if (!this.#mayOpen()) this.#topmost = null;
    this.#lookAgain();
  }

  /** After a redraw: the mouse has moved since, or the card under it is the one to bring back (`#fresh`). */
  #mayOpen(): boolean {
    const area = this.#area();
    const id = this.#pointer && area ? this.#cardAt(this.#pointer, area) : null;
    return !this.#fresh || this.#fresh.moved || id === this.#fresh.keep;
  }

  /** The cards moved under the mouse with nothing drawn again (a scrolled region): it looks at what is there now. */
  onScroll(): void {
    if (this.#destroyed) return;
    if (this.#fresh) this.#fresh = { ...this.#fresh, moved: true };
    this.#lookAgain();
  }

  #lookAgain(): void {
    if (this.#pinned) {
      this.#clear();
      this.#showPinned(true);
      return;
    }
    if (this.#keepThroughDraw()) return;
    // A popover not up yet (its hover delay, or held for its picture) has nothing to rebuild: its timer stays, and
    // `#show` checks the card is still under the pointer when it fires. Restarting it here would begin its delay again,
    // and the picture it asked for landing is what redrew (#1138).
    if (this.#visual === null && this.#pendingId !== null && this.#timer !== null) return;
    const wasShown = this.#shownId;
    this.#clear();
    const pointer = this.#pointer;
    if (pointer) this.#update(pointer, wasShown);
  }

  /**
   * A redraw that left the popover in place, with the pointer still on the same picture (a Lit page's redraw): it stays
   * up as it is, moved to the pointer, rather than being built and faded in again (#1110). True when it was kept.
   */
  #keepThroughDraw(): boolean {
    const pointer = this.#pointer;
    const visual = this.#visual;
    const area = pointer ? this.#area() : null;
    // A draw that destroyed the popover (the Board's, a Phaser-drawn sheet's) rebuilds it: nothing to compare.
    if (!pointer || !visual || !visual.active || !area || this.#pendingId !== null) return false;
    const candidate = this.#cardAt(pointer, area);
    const slot = candidate === null ? null : slotOfHoverKey(candidate);
    const plain = slot === null ? undefined : this.deps.cardIds?.().get(slot);
    const source = plain ? this.#plainSource(plain.cardId, plain.face, plain.art, plain.card) : null;
    const keep = keepsHoverThroughDraw({
      alive: visual.active && visual.scene !== undefined,
      shownKey: this.#shownId,
      candidateKey: candidate,
      shownSignature: this.#shownPlain,
      signatureNow: plain && source ? this.#plainSignature(source, plain, this.#roomAtPointer(area)) : null,
    });
    if (keep) this.#place(pointer, area);
    return keep;
  }

  /** Removes every listener and the popover itself. Runs by itself when the scene shuts down; safe to call again. */
  destroy(): void {
    if (this.#destroyed) return;
    this.#destroyed = true;
    this.#artOff();
    this.#clear();
    const { input } = this.scene;
    input.off(Phaser.Input.Events.POINTER_MOVE, this.#onMove, this);
    input.off(Phaser.Input.Events.POINTER_DOWN, this.#onDown, this);
    input.off(Phaser.Input.Events.GAME_OUT, this.#onOut, this);
    input.off("wheel", this.#onWheel, this);
    this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.#onUpdate, this);
    this.scene.events.off(Phaser.Scenes.Events.RENDER, this.#onRender, this);
    this.scene.events.off(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
    this.#pointer = null;
  }

  #onMove(pointer: Phaser.Input.Pointer): void {
    this.#pointer = pointer;
    if (this.#pinned) return;
    // A button held is a press or a drag in progress (a hand scroll, a card pulled): nothing to preview.
    if (pointer.isDown) {
      this.#clear();
      return;
    }
    if (this.#fresh) this.#fresh = { ...this.#fresh, moved: true };
    this.#update(pointer, null);
  }

  #onDown(pointer: Phaser.Input.Pointer): void {
    this.#pointer = pointer;
    if (this.#pinned) return;
    this.#suppressed = this.#shownId ?? this.#pendingId ?? this.#suppressed;
    this.#forget();
    this.#artWait = null;
    this.#clear();
  }

  #onWheel(): void {
    if (this.#pinned) return;
    this.#suppressed = this.#shownId ?? this.#pendingId ?? this.#suppressed;
    this.#forget();
    this.#artWait = null;
    this.#clear();
  }

  /** The popover was put away by hand: a redraw just before brings nothing back. */
  #forget(): void {
    if (this.#fresh) this.#fresh = { ...this.#fresh, keep: null, shown: null, moved: false };
  }

  #onOut(): void {
    this.#forget();
    // The mouse is on no card until it comes back, whatever is drawn meanwhile.
    this.#topmost = null;
    if (this.#pinned) return;
    this.#suppressed = null;
    this.#artWait = null;
    this.#clear();
  }

  /**
   * An overlay opening over a popover that is already up (a choice sheet, Pause) takes it down at once. A docked sheet
   * or banner that moved (MOVE pressed by key or pad, which redraws only the sheet's scene) has it built again beside it.
   */
  #onUpdate(): void {
    // Phaser took the new objects in as this frame began, and has rendered them: what it says is so again.
    if (this.#fresh?.rendered) {
      const { keep, shown, moved } = this.#fresh;
      this.#fresh = null;
      if (this.#pointer && !this.#pointer.isDown && !this.#pinned) {
        const area = this.#area();
        const id = area ? this.#cardAt(this.#pointer, area) : null;
        if (moved || id === keep) this.#update(this.#pointer, shown);
        else if (keep !== null && (this.#shownId === keep || this.#pendingId === keep)) {
          this.#artWait = null;
          this.#clear();
        }
      }
    }
    if (this.#visual && !sameRects(this.#besideCovers, this.#standingClear())) {
      this.#rebuild();
      return;
    }
    if (this.#pinned) return;
    if (this.#shownId === null && this.#pendingId === null) return;
    if (this.#area() !== null) return;
    this.#artWait = null;
    this.#clear();
  }

  #onRender(): void {
    if (this.#fresh) this.#fresh = { ...this.#fresh, rendered: true };
  }

  #area(): Rect | null {
    const pointer = this.#pointer;
    // Under a routed page the canvas is hidden: the shell's DOM popover shows the card instead, with no hole (#1149).
    if (!pointer || canvasHidden()) return null;
    // On a cover itself: its scene takes the pointer, so this one hears no move off the card.
    if (this.#covers().some((cover) => rectContains(cover, pointer.x, pointer.y))) return null;
    return this.deps.area(pointer);
  }

  #covers(): readonly Rect[] {
    return (this.deps.covers?.() ?? []).filter((rect) => rect !== null);
  }

  /** Everything the popover is placed clear of. */
  #beside(): readonly Rect[] {
    return [...this.#covers(), ...(this.deps.keepClear?.() ?? []).filter((rect) => rect !== null)];
  }

  /** Takes a built popover as the one shown. */
  #adopt(built: {
    readonly container: Phaser.GameObjects.Container;
    readonly size: Size;
    readonly waitingFor: string | null;
    readonly scanned: boolean;
  }): void {
    this.#waitingKey = built.waitingFor;
    this.#scanned = built.scanned;
    this.#visual = built.container;
    this.#size = built.size;
    this.#besideCovers = this.#standingClear();
  }

  /** `#beside` and `avoid`: a popover is built again when any of them moves. */
  #standingClear(): readonly Rect[] {
    return [...this.#beside(), ...(this.deps.avoid?.() ?? [])];
  }

  /** Where in `area` the popover is sized and placed: clear of everything drawn over it. */
  #room(area: Rect): Rect {
    return this.#beside().reduce(hoverRoomBeside, area);
  }

  /** `#room` for the card under the pointer, or null when a popover there would be no larger than the card. */
  #roomToEnlarge(area: Rect): Rect | null {
    const room = this.#room(area);
    const under = this.#under;
    if (!under) return room;
    const shape = this.#shape ?? under;
    const roomFor = (within: Rect): Rect | null => hoverRoomFor(this.scene.scale.gameSize, within, under, shape);
    const avoid = this.deps.avoid?.() ?? [];
    if (avoid.length === 0) return roomFor(room);
    const wanted = hoverCardSize(shape, null, appSession().settings.cardHoverScale, room);
    const clear = hoverRoomClear(room, avoid, wanted, under);
    // No clear spot that enlarges the card: it still opens, where it would have.
    return (clear && roomFor(clear)) ?? roomFor(room);
  }

  /** Where the popover of the card under the pointer is sized and placed (`#cardAt` found it has room). */
  #roomAtPointer(area: Rect): Rect {
    return this.#roomToEnlarge(area) ?? this.#room(area);
  }

  /** `#candidate`, or null too when its popover could not be drawn larger than it already is. */
  #cardAt(pointer: Phaser.Input.Pointer, area: Rect): string | null {
    this.#under = null;
    this.#shape = null;
    const id = this.#candidate(pointer, area);
    return id !== null && this.#roomToEnlarge(area) ? id : null;
  }

  /** The popover's key for the card the pointer is resting on, or null: outside the area, not over a card, or something else drawn on top. */
  #candidate(pointer: Phaser.Input.Pointer, area: Rect): string | null {
    const { x, y } = pointer;
    if (x < area.x || x > area.x + area.width || y < area.y || y > area.y + area.height) return null;
    const topmost = this.#topmostAt(pointer);
    const settings = appSession().settings;
    const piles = this.deps.facedown?.() ?? [];
    if (piles.length > 0) {
      const pile = hoverCandidateAt(x, y, new Map(piles.map((entry) => [entry.key, entry.rect])), topmost);
      if (pile !== null) {
        this.#under = piles.find((entry) => entry.key === pile)!.rect;
        return pile;
      }
    }
    const found = this.#gameCardAt(x, y, topmost);
    if (found !== null) {
      const { id, rect } = found;
      this.#candidateRect = rect;
      this.#under = rect;
      this.#shape = this.deps.sizeRects?.().get(id) ?? null;
      this.#candidateHp = found.hp ?? null;
      // The Hero card popover and Villain card popover settings turn those two kinds off.
      const game = tableGame(appSession().store.state.game);
      const type = game ? cardOf(game, id)?.type : undefined;
      if (!hoverKindShown(type ? { type } : undefined, settings)) return null;
      // Every popover is the same size now, so even the hero panel gets one (the owner, 2026-10-14); skipping a card
      // already drawn large is opt-in.
      return this.deps.skipLarge !== true || hoverWorthShowing(rect) ? id : null;
    }
    const plain = this.deps.cardIds?.();
    if (!plain) return null;
    const slot = hoverCardIdAt(x, y, plain, topmost);
    const at = slot === null ? undefined : plain.get(slot);
    if (slot === null || at === undefined) return null;
    const { cardId } = at;
    this.#under = at;
    const type = (at.card ?? hoverCardOf(cardId))?.type;
    if (!hoverKindShown(type ? { type } : undefined, settings)) return null;
    return hoverKeyOfCardId(slot);
  }

  #topmostAt(pointer: Phaser.Input.Pointer): Rect | null {
    if (this.#fresh) return this.#topmost;
    const { input } = this.scene;
    const over = input.hitTestPointer(pointer);
    input.sortGameObjects(over, pointer);
    const top = over[0];
    const bounds = top ? (top as Phaser.GameObjects.Zone).getBounds() : null;
    this.#topmost = bounds ? { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height } : null;
    return this.#topmost;
  }

  /** The game card under the pointer, with the rect of the very picture it is in. */
  #gameCardAt(x: number, y: number, topmost: Rect | null): HoverCardHit | null {
    if (this.deps.hits) {
      const hits = this.deps.hits();
      const at = hoverCandidateAt(x, y, new Map(hits.map((hit, i) => [i, hit.rect])), topmost);
      return at === null ? null : hits[at]!;
    }
    const cards = this.deps.cards?.() ?? EMPTY_RECTS;
    const id = hoverCandidateAt(x, y, cards, topmost);
    const rect = id === null ? undefined : cards.get(id);
    if (id === null || !rect) return null;
    // A health preview noted with that picture (a scene keyed by card still notes each picture's hit).
    const hp = hoverCardHitsOf(this.scene).find(
      (hit) => hit.id === id && hit.rect.x === rect.x && hit.rect.width === rect.width,
    )?.hp;
    return hp ? { id, rect, hp } : { id, rect };
  }

  /** `wasShown`: the card whose popover was up until now, which comes back at once if it is still the one there. */
  #update(pointer: Phaser.Input.Pointer, wasShown: string | null): void {
    const area = this.#area();
    const id = area ? this.#cardAt(pointer, area) : null;
    if (!area || id === null) {
      // Just drawn, it is looked for again in a moment, with the card a press put away still remembered.
      if (!area || !this.#fresh) {
        this.#suppressed = null;
        this.#artWait = null;
      }
      this.#clear();
      return;
    }
    if (id === this.#suppressed) return;
    this.#suppressed = null;
    if (id === this.#shownId) {
      // Another picture of the same card (the recap's thumbnails) leaves other room beside it: sized for that one.
      if (this.#builtRoom && !sameRects([this.#builtRoom], [this.#roomAtPointer(area)])) this.#rebuild();
      else this.#place(pointer, area);
      return;
    }
    if (id === this.#pendingId) return;
    this.#clear();
    this.#pendingId = id;
    if (id === wasShown) {
      this.#show(id, true);
      return;
    }
    // Held back for its picture when a redraw came through (a Lit page's): it goes on waiting, with no new delay.
    if (this.#artWait?.id === id) {
      this.#show(id);
      return;
    }
    this.#artWait = null;
    // The picture is asked for once the pointer has rested a moment, so a sweep across a row asks for nothing.
    this.#timer = this.scene.time.delayedCall(HOVER_PREFETCH_MS, () => {
      const now = this.#area();
      if (now) this.#prefetch(id, this.#roomAtPointer(now));
      this.#timer = this.scene.time.delayedCall(HOVER_DELAY_MS - HOVER_PREFETCH_MS, () => this.#show(id));
    });
  }

  /**
   * Asks for the picture a card's popover will be drawn from as the pointer comes onto the card, the full-size copy
   * included, so it decodes during the hover delay rather than after it (#1138). A plain card is sized as
   * `#buildPlain` sizes it; a card in play as `#build` does before its state band takes its share, the most it is drawn.
   */
  #prefetch(id: string, area: Rect): void {
    const scale = appSession().settings.cardHoverScale;
    const slot = slotOfHoverKey(id);
    if (slot !== null) {
      const plain = this.deps.cardIds?.().get(slot);
      const source = plain ? this.#plainSource(plain.cardId, plain.face, plain.art, plain.card) : null;
      if (!plain || !source?.key) return;
      this.#askFull(source.key, hoverCardSize(plain, source.aspect, scale, area));
      return;
    }
    if (this.deps.facedown?.().some((entry) => entry.key === id)) return;
    const state = appSession().store.state;
    const game = tableGame(state.game);
    const onTable = this.#candidateRect;
    if (!game || state.perspectiveId === null || !onTable) return;
    const model = tableCardModelOf(game, id as InstanceId, state.perspectiveId);
    if (model.hidden && !isStandInArt(model.art)) return;
    const key = cardArt(this.scene).request(this.scene, model.art);
    if (!key) return;
    const source = this.scene.textures.get(key).getSourceImage();
    const aspect = source.width > 0 && source.height > 0 ? source.width / source.height : null;
    this.#askFull(key, hoverCardSize(this.deps.sizeRects?.().get(id as InstanceId) ?? onTable, aspect, scale, area));
  }

  /** Asks for the full-size copy of `key` when a popover `size` big needs one (`artKeyFor`, as `drawArt` asks). */
  #askFull(key: string, size: Size): void {
    artKeyFor(this.scene, key, { x: 0, y: 0, width: size.width, height: size.height });
  }

  /**
   * Whether `id` is still held back for a picture that is on its way (`#holdForArt` held it before): it stays held,
   * with nothing built, until the picture settles or the wait runs out. Lit pages redraw on every mouse move or stop,
   * and each redraw comes back here.
   */
  #stillHeld(id: string): boolean {
    const wait = this.#artWait;
    if (wait?.id !== id) return false;
    const left = (wait.scanned ? HOVER_FULL_WAIT_MS : HOVER_SCAN_WAIT_MS) - (this.scene.time.now - wait.since);
    if (left <= 0 || !cardArt(this.scene).onTheWay(this.scene.textures, wait.key)) return false;
    this.#timer = this.scene.time.delayedCall(left, () => this.#show(id));
    return true;
  }

  /**
   * Whether the popover just built for `id` is held back until its picture lands (`hoverWaitsForArt`): its build is
   * thrown away, and it is decided again when that picture settles (the `onArrived` listener) or its wait runs out.
   */
  #holdForArt(id: string, built: { readonly waitingFor: string | null; readonly scanned: boolean }): boolean {
    const now = this.scene.time.now;
    const since = this.#artWait?.id === id ? this.#artWait.since : now;
    const waitingFor = built.waitingFor;
    const hold = hoverWaitsForArt({
      waitingFor,
      scanned: built.scanned,
      missing: waitingFor !== null && cardArt(this.scene).isMissing(waitingFor),
      waitedMs: now - since,
    });
    if (!hold || waitingFor === null) {
      this.#artWait = null;
      return false;
    }
    this.#artWait = { id, since, key: waitingFor, scanned: built.scanned };
    const left = (built.scanned ? HOVER_FULL_WAIT_MS : HOVER_SCAN_WAIT_MS) - (now - since);
    this.#timer = this.scene.time.delayedCall(Math.max(0, left), () => this.#show(id));
    return true;
  }

  /** `instant`: the popover was already up (a redraw rebuilt it, its scan arrived), so it is not faded in again. */
  #show(id: string, instant = false): void {
    this.#timer = null;
    const pointer = this.#pointer;
    const area = this.#area();
    if (this.#destroyed || !pointer || !area || pointer.isDown || this.#cardAt(pointer, area) !== id) {
      this.#clear();
      return;
    }
    if (!instant && this.#stillHeld(id)) return;
    const pile = this.deps.facedown?.().find((entry) => entry.key === id);
    if (pile) {
      const built = this.#buildFacedown(pile, this.#roomAtPointer(area));
      if (!instant && this.#holdForArt(id, built)) {
        built.container.destroy();
        return;
      }
      this.#pendingId = null;
      this.#shownId = id;
      this.#adopt(built);
      this.#builtRoom = this.#roomAtPointer(area);
      this.#place(pointer, area);
      this.#fadeIn(built.container, instant);
      return;
    }
    const slot = slotOfHoverKey(id);
    const plain = slot === null ? undefined : this.deps.cardIds?.().get(slot);
    const rect = slot === null ? this.#candidateRect : plain;
    const built = !rect
      ? null
      : plain
        ? this.#buildPlain(plain.cardId, plain.face, rect, this.#roomAtPointer(area), plain.art, plain.card)
        : this.#build(id as InstanceId, rect, this.#roomAtPointer(area), this.#candidateHp);
    if (!built) {
      this.#clear();
      return;
    }
    if (!instant && this.#holdForArt(id, built)) {
      built.container.destroy();
      return;
    }
    this.#pendingId = null;
    this.#shownId = id;
    this.#shownPlain = "signature" in built ? (built.signature as string) : null;
    this.#adopt(built);
    this.#builtRoom = this.#roomAtPointer(area);
    this.#place(pointer, area);
    this.#fadeIn(built.container, instant);
  }

  /** A new popover fades in; one rebuilt while it was already up (`instant`) shows at once, so it does not flash. */
  #fadeIn(container: Phaser.GameObjects.Container, instant: boolean): void {
    this.#builds += 1;
    this.#startAlpha = 1;
    if (instant || appSession().settings.reducedMotion) return;
    this.#startAlpha = 0;
    this.#fadedKey = this.#shownId;
    this.#tweenIn(container);
  }

  #place(pointer: Phaser.Input.Pointer, area: Rect): void {
    const at = hoverPlacement({ x: pointer.x, y: pointer.y }, this.#size, this.#roomAtPointer(area));
    this.#visual?.setPosition(at.x, at.y);
    this.#coverDom();
  }

  /**
   * What is drawn in the DOM sits above the canvas, so the popover cuts its own rect out of any text field it overlaps
   * (#308, #470) and out of the shared chrome buttons (#1487). The buttons give way from the start of the fade: what is
   * under them is the screen's own bar, never an empty box.
   */
  #coverDom(): void {
    const visual = this.#visual;
    setChromeCover(this, visual ? { x: visual.x, y: visual.y, ...this.#size } : null);
    // A destroyed popover's scene is shutting down, and its fields with it.
    if (this.#destroyed) return;
    const rect = this.shownRect;
    for (const field of fieldsOf(this.scene)) field.coverWith(rect);
  }

  #clear(): void {
    this.#timer?.remove(false);
    this.#timer = null;
    this.#pendingId = null;
    this.#shownId = null;
    this.#shownPlain = null;
    this.#shownAt = null;
    this.#builtRoom = null;
    // Already gone when a Board draw destroyed the scene's children; destroying twice is a no-op.
    this.#visual?.destroy();
    this.#visual = null;
    this.#waitingKey = null;
    this.#fading = false;
    this.#coverDom();
    // A Lit panel cuts the popover's box out of itself (`DomRegion.setHoles`) and reads it once a frame: read it now, or a
    // press that follows at once lands in the stale hole, on the canvas, and is lost.
    resyncLiveRegions();
  }

  /** A press began on a panel over the canvas (it never reaches Phaser's pointer-down): the popover goes down and stays down for this card. */
  suppress(): void {
    if (this.#pinned || this.#destroyed) return;
    this.#suppressed = this.#shownId ?? this.#pendingId ?? this.#suppressed;
    this.#forget();
    this.#artWait = null;
    this.#clear();
  }

  /** The popover for one card: its scan (or a plain frame when the scan is missing) with the state strip under it. */
  #build(
    id: InstanceId,
    onTable: Rect,
    area: Rect,
    hp: HoverHpPreview | null = null,
  ): {
    readonly container: Phaser.GameObjects.Container;
    readonly size: Size;
    readonly waitingFor: string | null;
    /** A scan was drawn (the table copy, or the full one); false: the plain frame or generated face stands in. */
    readonly scanned: boolean;
  } | null {
    const state = appSession().store.state;
    const game = tableGame(state.game);
    if (!game || state.perspectiveId === null) return null;
    const model = tableCardModelOf(game, id, state.perspectiveId);
    // A facedown card or pile shows nothing the table doesn't: no popover. A Drone drawn with its earned Drone art
    // (#291) is the exception: the popover shows that picture, which is all the table sees of it too.
    if (model.hidden && !isStandInArt(model.art)) return null;
    const instance = getInstance(game, id);
    // A scheme's threat is drawn as the board draws it, the red meter with its count (the owner, 2026-10-14), not
    // as words in the strip.
    const card0 = cardOf(game, id);
    const isScheme =
      card0?.type === "main_scheme" || card0?.type === "side_scheme" || card0?.type === "player_side_scheme";
    const scheme = isScheme ? schemePanel(game, id, gameDeps(), card0?.type === "main_scheme") : null;
    const lines = instance
      ? hoverStateLines({
          exhausted: instance.exhausted,
          damageNote: hp ? null : model.damageNote,
          damage: hp ? 0 : instance.damage,
          threatNote: scheme ? null : model.threatNote,
          threat: scheme ? 0 : instance.threat,
          counterNote: model.counterNote,
          statuses: instance.statuses,
          attachments: model.attached?.attachments.length ?? 0,
        })
      : [];
    // The card plays by the Balanced house rule here, and its picture may be the printed one (issue #1655).
    if (model.balancedNote) lines.push(model.balancedNote);
    // A main scheme's "+N per round" and where it comes from (issue #765).
    if (scheme?.perRound) lines.push(perRoundHoverLine(scheme.perRound));

    const key = cardArt(this.scene).request(this.scene, model.art);
    const source = key && this.scene.textures.exists(key) ? this.scene.textures.get(key).getSourceImage() : null;
    const aspect = source && source.width > 0 && source.height > 0 ? source.width / source.height : null;
    const scale = appSession().settings.cardHoverScale;
    const drawn = this.deps.sizeRects?.().get(id) ?? onTable;

    const container = this.scene.add.container(0, 0).setDepth(HOVER_DEPTH);
    let size = hoverCardSize(drawn, aspect, scale, area);
    if (this.#minHeight > size.height) {
      const ratio = size.width / size.height;
      // Both bounds: a tall card on a narrow screen is capped by the width, never drawn wider than the area.
      const height = Math.min(this.#minHeight, area.height - HOVER_MARGIN * 2, (area.width - HOVER_MARGIN * 2) / ratio);
      if (height > size.height) size = { width: height * ratio, height };
    }
    let strip: Phaser.GameObjects.Text | null = null;
    let stripHeight = 0;
    const meterHeight = hp ? HP_PLATE_HEIGHT + 14 : scheme ? METER_HEIGHT + 14 : 0;
    // The card's icons and whether they count now, as read-only lines at the foot of the band (#1518). Not on a Peek.
    const iconRows = this.#peekAt ? [] : hoverIconLines(model.icons);
    let icons =
      iconRows.length > 0 ? this.#iconBlock(iconRows, lines.length > 0 || meterHeight > 0 ? 0 : HOVER_ICON_PAD) : null;
    let iconsHeight = icons ? icons.layout(size.width) : 0;
    // Long-press Peek (#1117) is sized around the finger, card and band together, and never by the hover setting.
    const peekAt = this.#peekAt;
    const peekRatio = aspect ?? drawn.width / Math.max(1, drawn.height);
    const peekSize = (band: number): Size => peekCardSize(peekAt!, peekRatio, band > 0 ? band + STRIP_GAP : 0, area);
    if (peekAt) size = peekSize(meterHeight);
    if (peekAt && lines.length > 0) {
      strip = this.scene.add.text(0, 0, lines.join("  ·  "), {
        ...textStyle({ ...typeRole.body, size: 18, weight: 700 }, surface.paper.hex),
        wordWrap: { width: Math.max(1, size.width - 20) },
      });
      // A narrower card wraps the strip taller, which leaves less room for the card: a few rounds settle it.
      for (let round = 0; round < 3; round++) {
        stripHeight = strip.height + 14;
        const next = peekSize(stripHeight + meterHeight);
        if (next.width >= size.width - 0.5) break;
        size = next;
        strip.setWordWrapWidth(Math.max(1, size.width - 20));
      }
      stripHeight = strip.height + 14;
    } else if (!peekAt && (lines.length > 0 || meterHeight > 0 || iconsHeight > 0)) {
      if (lines.length > 0) {
        strip = this.scene.add.text(
          0,
          0,
          lines.join("  ·  "),
          textStyle({ ...typeRole.body, size: 18, weight: 700 }, surface.paper.hex),
        );
      }
      const bandHeight = (width: number): number => {
        strip?.setWordWrapWidth(Math.max(1, width - 20));
        stripHeight = strip ? strip.height + 14 : 0;
        iconsHeight = icons ? icons.layout(width) : 0;
        return stripHeight + meterHeight + iconsHeight + STRIP_GAP;
      };
      let fitted = hoverSizeOverBand(size, bandHeight, area);
      if (!fitted && icons) {
        // No room for the icons' lines under a card still worth reading: Inspect has them, and the card prints them.
        for (const object of icons.objects) object.destroy();
        icons = null;
        fitted = hoverSizeOverBand(size, bandHeight, area);
      }
      if (!fitted && strip) {
        // Nor for the words (a short room over a villain phase's answers): the table shows that state, Inspect says it.
        strip.destroy();
        strip = null;
        fitted = hoverSizeOverBand(size, bandHeight, area);
      }
      if (fitted) size = fitted;
      bandHeight(size.width);
    }

    const band = stripHeight + meterHeight + iconsHeight;
    const card: Rect = { x: 0, y: 0, width: size.width, height: size.height };
    const shadow = this.scene.add.graphics();
    fillCardShape(shadow.fillStyle(surface.ink.hex, 0.35), {
      x: 5,
      y: 6,
      width: size.width,
      height: size.height + (band > 0 ? STRIP_GAP + band : 0),
    });
    container.add(shadow);
    const image = drawArt(this.scene, key, card);
    if (image) container.add(image);
    else container.add(this.#plainFrame(card, model));
    const bandTop = size.height + STRIP_GAP;
    if (band > 0) {
      const bar = this.scene.add.graphics();
      bar.fillStyle(surface.ink.hex, 1).fillRect(0, bandTop, size.width, band);
      container.add(bar);
    }
    if (scheme && instance) {
      const meter: Rect = { x: 10, y: bandTop + 7, width: size.width - 20, height: METER_HEIGHT };
      const mg = this.scene.add.graphics();
      const meterText = this.scene.add.text(0, 0, "", textStyle(typeRole.threatCount, surface.ink.hex)).setOrigin(0.5);
      const style = appSession().settings.threatMeterStyle;
      paintThreatMeter(mg, meterText, meter, scheme, instance.threat, 1, null, undefined, style);
      container.add([mg, meterText]);
    }
    if (hp) {
      // What the attack would leave it, as the villain's own plate previews an attack on it: "2→0" with the loss hatched.
      const plate = new McHpPlate(this.scene, {
        rect: { x: 10, y: bandTop + 7, width: size.width - 20, height: HP_PLATE_HEIGHT },
        current: hp.current,
        max: hp.max,
        after: hp.low,
        afterHigh: hp.high,
      });
      container.add(plate.container);
    }
    if (strip) {
      strip.setPosition(10, bandTop + meterHeight + 7);
      container.add(strip);
    }
    if (icons) {
      icons.place(10, bandTop + meterHeight + stripHeight);
      container.add(icons.objects);
    }
    const extra = band > 0 ? STRIP_GAP + band : 0;
    return {
      container,
      size: { width: size.width, height: size.height + extra },
      waitingFor: image ? cardArt(this.scene).fullOnTheWay(image.texture.key) : (model.art?.key ?? null),
      scanned: image !== null,
    };
  }

  /**
   * The icon lines of a card's popover (`view/card-hover-icons.ts`): a glyph in the icon font and its words, drawn as
   * plain text (nothing interactive). `layout` wraps them to a card width and returns the block's height; `place` puts
   * them at the band's left edge.
   */
  #iconBlock(
    rows: readonly HoverIconLine[],
    padTop: number,
  ): {
    readonly objects: Phaser.GameObjects.Text[];
    layout(width: number): number;
    place(x: number, y: number): void;
  } {
    const objects: Phaser.GameObjects.Text[] = [];
    const parts = rows.map((row) => {
      const alpha = row.appliesNow ? 1 : HOVER_ICON_DIM_ALPHA;
      const words = this.scene.add.text(
        0,
        0,
        row.text,
        textStyle({ ...typeRole.body, size: HOVER_ICON_FONT_SIZE, weight: 700 }, surface.paper.hex, alpha),
      );
      const glyph = row.glyph
        ? this.scene.add.text(
            0,
            0,
            row.glyph,
            textStyle(
              { ...typeRole.body, family: font.icons, size: HOVER_ICON_FONT_SIZE + 3, weight: 400 },
              surface.paper.hex,
              alpha,
            ),
          )
        : null;
      objects.push(words, ...(glyph ? [glyph] : []));
      return { words, glyph };
    });
    let offsets: number[] = [];
    return {
      objects,
      layout: (width) => {
        const inset = HOVER_ICON_GLYPH_WIDTH;
        const heights = parts.map(({ words, glyph }) => {
          words.setWordWrapWidth(Math.max(1, width - 20 - inset));
          return Math.max(words.height, glyph?.height ?? 0);
        });
        offsets = hoverIconLineOffsets(heights, padTop);
        return hoverIconsBlockHeight(heights, padTop);
      },
      place: (x, y) => {
        parts.forEach(({ words, glyph }, i) => {
          glyph?.setPosition(x, y + offsets[i]!);
          words.setPosition(x + HOVER_ICON_GLYPH_WIDTH, y + offsets[i]!);
        });
      },
    };
  }

  /** The popover for a pile of facedown dealt encounter cards: the encounter card back, and under it what it is and why it is there. */
  #buildFacedown(
    pile: FacedownHover,
    area: Rect,
  ): {
    readonly container: Phaser.GameObjects.Container;
    readonly size: Size;
    readonly waitingFor: string | null;
    /** A scan was drawn (the table copy, or the full one); false: the plain frame or generated face stands in. */
    readonly scanned: boolean;
  } {
    const key = cardArt(this.scene).request(this.scene, pile.art ?? CARD_BACKS.encounter);
    const source = key && this.scene.textures.exists(key) ? this.scene.textures.get(key).getSourceImage() : null;
    const aspect = source && source.width > 0 && source.height > 0 ? source.width / source.height : null;
    const scale = appSession().settings.cardHoverScale;
    const container = this.scene.add.container(0, 0).setDepth(HOVER_DEPTH);
    // The pile's rect is a small corner, so the popover is sized as a whole card (`BACK_SHAPE` when the scan is not here yet).
    let size = hoverCardSize(BACK_SHAPE, aspect, scale, area);
    const caption = this.scene.add.text(
      0,
      0,
      pile.caption,
      textStyle({ ...typeRole.body, size: 18, weight: 700 }, surface.paper.hex),
    );
    const bandHeight = (width: number): number => {
      caption.setWordWrapWidth(Math.max(1, width - 20));
      return caption.height + 14 + STRIP_GAP;
    };
    // The caption is what the popover is for. In a short room the back shrinks as far as `HOVER_BACK_LEAST` for it, and
    // the caption then keeps a readable width under the narrow back (a caption no wider than the back only grows taller
    // as the back shrinks). A room too short even then shows the back alone.
    let captionLeast = 0;
    let fitted = hoverSizeOverBand(size, bandHeight, area);
    if (!fitted) {
      captionLeast = Math.min(HOVER_CAPTION_WIDTH, area.width - HOVER_MARGIN * 2);
      const under = (w: number): number => bandHeight(Math.max(w, captionLeast));
      fitted = hoverSizeOverBand(size, under, area, HOVER_MARGIN, HOVER_BACK_LEAST);
    }
    if (fitted) size = fitted;
    else caption.destroy();
    const width = fitted ? Math.max(size.width, captionLeast) : size.width;
    const stripHeight = fitted ? bandHeight(width) - STRIP_GAP : 0;
    const extra = fitted ? STRIP_GAP + stripHeight : 0;
    const card: Rect = { x: (width - size.width) / 2, y: 0, width: size.width, height: size.height };
    const shadow = this.scene.add.graphics();
    fillCardShape(shadow.fillStyle(surface.ink.hex, 0.35), {
      x: card.x + 5,
      y: 6,
      width: size.width,
      height: size.height + extra,
    });
    container.add(shadow);
    const image = drawArt(this.scene, key, card);
    if (image) container.add(image);
    else {
      const plain = this.scene.add.graphics();
      fillCardShape(plain.fillStyle(surface.paper.hex, 1), card);
      strokeCardShape(plain.lineStyle(4, surface.ink.hex, 1), card, -2);
      container.add(plain);
    }
    if (fitted) {
      const bandTop = size.height + STRIP_GAP;
      const bar = this.scene.add.graphics();
      bar.fillStyle(surface.ink.hex, 1).fillRect(0, bandTop, width, stripHeight);
      caption.setPosition(10, bandTop + 7);
      container.add([bar, caption]);
    }
    return {
      container,
      size: { width, height: size.height + extra },
      waitingFor: image ? cardArt(this.scene).fullOnTheWay(image.texture.key) : key,
      scanned: image !== null,
    };
  }

  /**
   * What a plain card's popover is drawn from, resolved as `#buildPlain` draws it: the keep check (`#keepThroughDraw`)
   * reads the same, so the two cannot drift apart. A card named by id outside a game (the Mod Store gallery) is looked up
   * in what is installed now, unless the caller carries the record itself (a pack not installed yet).
   */
  #plainSource(cardId: string, face: CardFace | undefined, art?: ArtSource, record?: AnyCard): PlainSource | null {
    const card = record ?? hoverCardOf(cardId);
    if (!card) return null;
    const drawnFace = face ?? defaultFaceFor(card);
    const faceModel = cardInspectModel(card, drawnFace);
    const model = art ? { ...faceModel, art } : faceModel;
    const key = cardArt(this.scene).request(this.scene, model.art);
    const image = key && this.scene.textures.exists(key) ? this.scene.textures.get(key).getSourceImage() : null;
    const aspect = image && image.width > 0 && image.height > 0 ? image.width / image.height : null;
    return { cardId, card, face: drawnFace, art: model.art ?? null, key, aspect };
  }

  #plainSignature(source: PlainSource, onScreen: Rect, area: Rect): string {
    return plainHoverSignature({
      cardId: source.cardId,
      face: source.face,
      art: source.art,
      artKey: source.key,
      aspect: source.aspect,
      record: recordIdOf(source.card),
      language: artLanguageNow(),
      onScreen,
      area,
      scale: appSession().settings.cardHoverScale,
    });
  }

  /** The popover for a plain card on a deck screen: its scan (or the plain frame) and nothing else, there being no state. */
  #buildPlain(
    cardId: string,
    face: CardFace | undefined,
    onScreen: Rect,
    area: Rect,
    art?: ArtSource,
    record?: AnyCard,
  ): {
    readonly container: Phaser.GameObjects.Container;
    readonly size: Size;
    readonly waitingFor: string | null;
    /** A scan was drawn (the table copy, or the full one); false: the plain frame or generated face stands in. */
    readonly scanned: boolean;
    readonly signature: string;
  } | null {
    const source = this.#plainSource(cardId, face, art, record);
    if (!source) return null;
    const { card, key } = source;
    const size = hoverCardSize(onScreen, source.aspect, appSession().settings.cardHoverScale, area);
    const container = this.scene.add.container(0, 0).setDepth(HOVER_DEPTH);
    const rect: Rect = { x: 0, y: 0, width: size.width, height: size.height };
    const shadow = this.scene.add.graphics();
    fillCardShape(shadow.fillStyle(surface.ink.hex, 0.35), { x: 5, y: 6, width: size.width, height: size.height });
    container.add(shadow);
    const image = drawArt(this.scene, key, rect);
    // No picture (yet): the generated face from the record, so a card of a pack that ships none is still readable.
    container.add(
      image ?? this.scene.add.container(0, 0, drawGeneratedFace(this.scene, rect, faceModelOf(card, source.face))),
    );
    return {
      container,
      size,
      waitingFor: image ? cardArt(this.scene).fullOnTheWay(image.texture.key) : (source.art?.key ?? null),
      scanned: image !== null,
      signature: this.#plainSignature(source, onScreen, area),
    };
  }

  /** What stands in for a scan that has not arrived or does not exist: the generated face (cost, stats, rules text, pips). */
  #plainFrame(card: Rect, model: InspectModel): Phaser.GameObjects.Container {
    const frame = this.scene.add.container(0, 0, drawGeneratedFace(this.scene, card, model));
    const border = this.scene.add.graphics();
    strokeCardShape(border.lineStyle(4, surface.ink.hex, 1), card, -2);
    frame.add(border);
    return frame;
  }
}

/** The popover as the e2e debug hooks read it (`HoverPreview.debugPopover`). */
export interface DebugPopover {
  readonly key: string | null;
  readonly build: number;
  readonly alpha: number;
  readonly startAlpha: number;
  /** This card's popover faded in when it first showed (its rebuilds since showed at once). */
  readonly fadedIn: boolean;
  readonly draws: number;
  /** It drew the card's scan, not the plain frame or generated face that stands in for one (#1138). */
  readonly scanned: boolean;
  /** A page over the canvas may cut it out of itself (`shownRect`): never while it is still fading in (#1138). */
  readonly cutOut: boolean;
}

/** A plain popover's card, its face and its picture, as resolved for drawing (`HoverPreview.#plainSource`). */
interface PlainSource {
  readonly cardId: string;
  readonly card: AnyCard;
  readonly face: CardFace;
  readonly art: ArtSource | null;
  readonly key: string | null;
  readonly aspect: number | null;
}

/** Each card record a popover was drawn from, numbered: a record replaced by a new object reads as another card. */
const recordIds = new WeakMap<object, number>();
let nextRecordId = 0;

function recordIdOf(card: AnyCard): number {
  let id = recordIds.get(card);
  if (id === undefined) {
    id = ++nextRecordId;
    recordIds.set(card, id);
  }
  return id;
}

const EMPTY_RECTS: ReadonlyMap<InstanceId, Rect> = new Map();
const HOVER_CARDS_KEY = "mc-hover-cards";
const HOVER_HITS_KEY = "mc-hover-hits";
const HOVER_CARD_IDS_KEY = "mc-hover-card-ids";

/**
 * A plain card (by card id) a deck screen drew at `rect`, for a screen with no game: the plain-card twin of
 * `noteHoverCard`, emptied by the same `resetHoverCards`. Cards inside a scrolling list are not noted at draw time
 * (the list scrolls without a draw); the scene returns them from `HoverPreviewDeps.cardIds` instead.
 */
export function noteHoverCardId(
  scene: Phaser.Scene,
  cardId: string,
  rect: Rect,
  through = false,
  face?: CardFace,
): void {
  (scene.data?.get(HOVER_CARD_IDS_KEY) as Map<string, HoverCardIdRect> | undefined)?.set(
    hoverSlotOf(cardId, `${Math.round(rect.x)},${Math.round(rect.y)}`),
    { ...rect, cardId, ...(through ? { through: true } : {}), ...(face ? { face } : {}) },
  );
}

/** The plain cards noted since the last `resetHoverCards`. */
export function hoverCardIdsOf(scene: Phaser.Scene): ReadonlyMap<string, HoverCardIdRect> {
  return (scene.data.get(HOVER_CARD_IDS_KEY) as Map<string, HoverCardIdRect> | undefined) ?? new Map();
}

/**
 * The card rects a scene's popover reads, kept on the scene itself so a drawing helper several calls deep (the
 * villain phase's rail and recap) can note each card it draws without threading a map through every signature. The
 * scene clears it before each draw (`resetHoverCards`); a scene with no popover has none, and noting is a no-op.
 */
export function noteHoverCard(scene: Phaser.Scene, id: InstanceId, rect: Rect, hp?: HoverHpPreview): void {
  (scene.data?.get(HOVER_CARDS_KEY) as Map<InstanceId, Rect> | undefined)?.set(id, rect);
  (scene.data?.get(HOVER_HITS_KEY) as NotedHit[] | undefined)?.push(hp ? { id, rect, hp } : { id, rect });
}

/**
 * The health a picture's popover previews: the character has `current` of `max` now, and the effect the picture
 * stands for (a defend option) leaves it `low` to `high` (issue #298).
 */
export interface HoverHpPreview {
  readonly current: number;
  readonly max: number;
  readonly low: number;
  readonly high: number;
}

/** One picture of a game card the popover can open over, in screen coordinates as it is now. */
export interface HoverCardHit {
  readonly id: InstanceId;
  readonly rect: Rect;
  readonly hp?: HoverHpPreview;
}

interface NotedHit {
  readonly id: InstanceId;
  readonly rect: Rect;
  readonly hp?: HoverHpPreview;
  /** A scrolling region's content and viewport: the card moves with the content and only its visible part counts. */
  scroll?: { readonly content: Phaser.GameObjects.Container; readonly viewport: Rect };
}

/** How many card pictures have been noted since the last `resetHoverCards`: pass it to `scrollHoverCards` later. */
export function hoverCardMark(scene: Phaser.Scene): number {
  return (scene.data?.get(HOVER_HITS_KEY) as NotedHit[] | undefined)?.length ?? 0;
}

/**
 * The cards noted since `mark` were drawn into a scrolling region's `content` (`McScrollRegion`), which scrolls
 * without a redraw: their rects follow the content's offset and are clipped to `viewport`.
 */
export function scrollHoverCards(
  scene: Phaser.Scene,
  mark: number,
  content: Phaser.GameObjects.Container,
  viewport: Rect,
): void {
  const hits = scene.data?.get(HOVER_HITS_KEY) as NotedHit[] | undefined;
  if (!hits) return;
  for (let i = mark; i < hits.length; i++) hits[i]!.scroll = { content, viewport };
}

/** Every card picture noted since the last `resetHoverCards`, where it is on screen now (`HoverPreviewDeps.hits`). */
export function hoverCardHitsOf(scene: Phaser.Scene): readonly HoverCardHit[] {
  const hits = (scene.data?.get(HOVER_HITS_KEY) as NotedHit[] | undefined) ?? [];
  const out: HoverCardHit[] = [];
  for (const { id, rect, scroll, hp } of hits) {
    if (!scroll) {
      out.push(hp ? { id, rect, hp } : { id, rect });
      continue;
    }
    if (!scroll.content.active) continue;
    const moved = { ...rect, x: rect.x + scroll.content.x, y: rect.y + scroll.content.y };
    const shown = clipHoverRect(moved, scroll.viewport);
    if (shown) out.push(hp ? { id, rect: shown, hp } : { id, rect: shown });
  }
  return out;
}

/** The scene's hover card map, created empty on first use and emptied on every later call: call it before a draw. */
export function resetHoverCards(scene: Phaser.Scene): Map<InstanceId, Rect> {
  scene.data.set(HOVER_HITS_KEY, [] as NotedHit[]);
  const ids = scene.data.get(HOVER_CARD_IDS_KEY) as Map<string, HoverCardIdRect> | undefined;
  if (ids) ids.clear();
  else scene.data.set(HOVER_CARD_IDS_KEY, new Map<string, HoverCardIdRect>());
  const existing = scene.data.get(HOVER_CARDS_KEY) as Map<InstanceId, Rect> | undefined;
  if (existing) {
    existing.clear();
    return existing;
  }
  const created = new Map<InstanceId, Rect>();
  scene.data.set(HOVER_CARDS_KEY, created);
  return created;
}

/** The scene's hover card map as its last draw left it (empty before any draw). */
export function hoverCardsOf(scene: Phaser.Scene): ReadonlyMap<InstanceId, Rect> {
  return (scene.data.get(HOVER_CARDS_KEY) as Map<InstanceId, Rect> | undefined) ?? new Map();
}
