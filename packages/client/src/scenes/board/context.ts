/**
 * What every Board draw module is handed.
 *
 * The zone modules in this folder are plain functions over a
 * `BoardDrawContext`, not methods on the scene, so none of them can reach the
 * scene's own state — they draw what the context exposes and report taps back
 * through the controller.
 */

import type { StackFront } from "../../view/stack-front.js";
import type { ArtSource } from "../../art/art-source.js";
import type { AreaFanEntry } from "../scheme-fan.js";
import type { LooseMarks } from "../../view/loose-marks.js";
import type { Point } from "../../view/side-panel-layout.js";
import type { PlayGroup } from "../../view/play-sheet.js";
import type { PlayAreaShuffle } from "../../view/play-area-shuffle.js";
import type { DeckLeftTab } from "../../view/deck-left-model.js";
import type { SourcedForm } from "../../view/form-panels.js";
import type { FormBoxPlan } from "../form-box/draw.js";
import type { TableAsk } from "./table-targeting.js";
import type { VillainHandTag } from "../../view/villain-hand-tags.js";
import type { ReferenceCardView } from "../../view/reference-cards.js";
import type Phaser from "phaser";
import type { GameState, InstanceId, PlayerId } from "@mc/engine";
import type { CardArt } from "../../art/card-art.js";
import type { PinnedHover } from "../../ui/card-hover-preview.js";
import type { GlyphHints } from "../../ui/glyph-hints.js";
import type { McButton, McSelectionRing } from "../../ui/widgets.js";
import type { BasicAction, Highlights } from "../../view/highlights.js";
import type { TagRoom } from "../../view/picture-tile.js";
import type { BoardLayout, FormFactor, Rect } from "../../view/layout.js";
import type { BoardController } from "./controller.js";
import type { HandScroll } from "./hand.js";
import type { SchemeScrollState } from "./schemes.js";
import type { LargeSchemeShape } from "../../view/scheme-list-layout.js";
import type { ThreatMeterStyle } from "../../settings.js";
import type { CharacterPanel, SchemePanel } from "../../view/board-model.js";
import type { RowDrag } from "../../view/hand-scroll.js";
import type { StackState } from "../../view/stack-state.js";
import type { PlayAreaScroll } from "../../view/play-area-row.js";
import type { BoardMotion } from "./motion.js";
import type { TeamUpRole } from "../../view/team-up-model.js";
import type { SidePicture } from "./side-picture.js";
import type { CardSpot } from "../../view/character-card.js";
import type { SideCard } from "./character-card-slide.js";
import type { HoverCardIdRect } from "../../view/card-hover.js";
import type { TeamUpRings } from "./team-up-badge.js";
import type { VillainLabels } from "../../view/villain-labels.js";

/**
 * What one draw leaves behind, rebuilt from empty on every draw. The scene
 * keeps the previous frame just long enough to read "where a card was" for a
 * travel (`view/travel.ts`).
 */
export interface BoardFrame {
  /** Card rect by instance id, so a target tap can be hit-tested and ringed. */
  readonly hitRects: Map<InstanceId, Rect>;
  /** The line to ring a character drawn as a whole side of the table with (`BoardLayout.sides`). */
  readonly sideShapes: Map<InstanceId, readonly Point[]>;
  /** A character's own card beside or under their side, where their motion starts from. */
  readonly characterCards: Map<InstanceId, CardSpot>;
  /** Those cards as drawn, one on its way off the table too (`character-card-slide.ts`). */
  readonly sideCards: Map<InstanceId, SideCard>;
  /** What each card is drawn as, its plates and bars too, for a motion that lifts it off the table (`card-lift.ts`). */
  readonly cardArt: Map<InstanceId, readonly Phaser.GameObjects.GameObject[]>;
  /** Small pictures of cards beside the table's own, for the hover popover, by slot (`hoverSlotOf`). */
  readonly cardHovers: Map<string, HoverCardIdRect>;
  /** The picture of a character drawn as a whole side, for what moves it. Absent until its art has loaded. */
  readonly sidePictures: Map<InstanceId, SidePicture>;
  /**
   * The card as drawn, where its hit rect is a whole row around it (a scheme's panel). The hover popover grows from
   * this, or a row as wide as a band of the table comes up larger than the card ever should (`hoverCardSize`).
   */
  readonly hoverSizeRects: Map<InstanceId, Rect>;
  /**
   * The first player token's anchor where it is not the identity's hit rect: a place kept for it, or a row of Other heroes
   * at a plain row's height.
   */
  readonly tokenSpots: Map<InstanceId, Rect>;
  /**
   * What A (or Enter) on an idle card does instead of opening Inspect, by card: the scheme stack's front card fans the
   * schemes out and a band behind it comes forward (`schemes.ts`). A target or payment prompt still answers first.
   */
  readonly cardActivate: Map<InstanceId, () => void>;
  /** The Large schemes setting's card shape per scheme drawn this draw (`schemes.ts`), so an overlay finds its meter. */
  readonly largeSchemeShapes: Map<InstanceId, LargeSchemeShape>;
  /** Rects of everything focusable this draw, so the focus ring knows where to go. */
  readonly focusRects: Map<string, Rect>;
  /**
   * What each edge's ready-count tab on the play area's scroll chevrons reads as last drawn ("4 ready"), null where it
   * shows none (issue #1519). Kept current as the row scrolls; read by the dev e2e hook.
   */
  readonly readyTabs: Map<"left" | "right", string | null>;
  /**
   * Where the play area header's right-hand contents start as drawn (the Sort button, the "N cards" count, or the card
   * row's own right edge beside a side column), so the pad's layer marker keeps clear of them (`view/layer-marker.ts`).
   * Null when no play area header is drawn.
   */
  readonly playAreaHeader: { right: number | null; captionRight?: number };
  /** Cards lying under another in a stack, with the one on top: focus and scrolling go to that one. */
  readonly stackedUnder: Map<InstanceId, InstanceId>;
  /** The cards in play that a row lit itself to pay with (`drawPayMark`), so the light moves with the row. */
  readonly paysInRow: Set<InstanceId>;
  /**
   * What draws each card in play on a table of loose cards, hidden while the card is still flying there. Not a card in a
   * stack, whose place is never empty, nor one attached to another.
   */
  readonly inPlay: Map<InstanceId, readonly Phaser.GameObjects.GameObject[]>;
  /** What lies on the hero's side, which the play area leaves out: that side is drawn first. `own` by `OwnCard.key`. */
  readonly laidAside: { readonly own: Set<string>; readonly campaign: Set<InstanceId> };
  /** The cards on the hero that the play area shows, which the hero leaves out (`loose/counted.ts#settleCounted`). */
  readonly countedInPlay: Set<InstanceId>;
  /** Cards this draw lays out differently when focused: a focus step to or from one draws the table again. */
  readonly focusBound: Set<InstanceId>;
  /** Greyed basic powers this draw has a reason for: focus on one shows it, so a step to or from one draws again. */
  readonly greyedWhy: Set<BasicAction>;
  /** Things to press that are no card: a strip's headings, rules cards, evidence. Focus stops, by key. */
  readonly stripStops: Map<string, { activate(): void; inspect?(): void }>;
  /** Environments the schemes drew beside them (goal tiles, place strips), which the enemies leave out. */
  readonly drawnBySchemes: Set<InstanceId>;
  /** Ground scenery keeps off besides cards and piles: headings and plates (`SceneryOverView.taken`). */
  readonly taken: Rect[];
  /**
   * Each stat badge drawn this draw, by `${instanceId}:${label}` ("ATK", "SCH"): where the boost spotlight's number
   * lands (#1388).
   */
  readonly statRects: Map<string, Rect>;
  /** The top of what is written over each character drawn as a whole side of the table: its name, numbers and notes. */
  readonly sideStackTops: Map<InstanceId, number>;
  /** The block of words over each side's foot (notes, name, health, stats), which nothing floating is laid on. */
  readonly sideWords: Rect[];
  /** The health bar of each character drawn as a whole side of the table. */
  readonly sideHealth: Map<InstanceId, Rect>;
  /** Where a side's corner tag ends: from here down to the stack's top is picture alone. */
  readonly sideTagFeet: Map<InstanceId, number>;
  /** The free band at the head of each side picture (`sideHeadroom`). */
  readonly sideHeads: Map<"hero" | "villain", Rect>;
  /** The title bar's menu button, as drawn. */
  menuRect: Rect | null;
  /** Where a word about a card may lie on its picture tile (`view/picture-tile.ts`). */
  readonly tagRooms: Map<InstanceId, TagRoom>;
  /**
   * Each pile box drawn this draw, by `pileKey`: where a card moving into or
   * out of a pile travels to or from (`motion.ts#pileAnchor`).
   */
  readonly pileRects: Map<string, Rect>;
  /** Widgets that own listeners, destroyed before the next draw. */
  readonly buttons: McButton[];
  readonly rings: McSelectionRing[];
  /**
   * Mask shapes this draw made. A mask shape is never on the display list (it would render), so clearing the
   * scene's children does not reach it and the next draw has to destroy it by name.
   */
  readonly masks: Phaser.GameObjects.Graphics[];
  /** Scroll regions this draw made (the schemes column). They hold scene input listeners, so each is destroyed before the next draw. */
  readonly regions: { destroy(): void }[];
  /**
   * Screen areas where a wheel or a touch drag scrolls something of its own (the schemes column when it overflows, the
   * log), so the table's own scroll at a larger Card size leaves them alone.
   */
  readonly innerScroll: Rect[];
  /** Rects whose wheel is a scrolling row's own; unlike `innerScroll`, a touch drag there still scrolls the table. */
  readonly wheelRows: Rect[];
  /** Where a fanned hand's cards stand and how far they are tilted, so a drawn card's ghost lands as it lies. */
  /** `row` is the height the whole fan lies at, to tell a row that has moved. */
  readonly handTurns: Map<InstanceId, { readonly rect: Rect; readonly angle: number; readonly row?: number }>;
  /** Each fanned hand card's own container, its middle at the card's: the focus ring goes in it, so it lies as the card. */
  readonly handBoxes: Map<InstanceId, Phaser.GameObjects.Container>;
  /** Where each card stood in a hand held large that this draw puts down: the fan glides it home from there. */
  readonly handReturns: Map<InstanceId, Rect>;
  /** Cards of the hand held large whose ghost has not landed: no face yet, and the ghost lands at their large size. */
  readonly heldArriving: Set<InstanceId>;
  /** What each basic power and Change form drew in a rect of their own, in the order they stand. */
  readonly powerArt: { readonly rect: Rect; readonly objects: readonly Phaser.GameObjects.GameObject[] }[];
  /** The small-screen hand's clipped strip this draw (empty elsewhere): where a hand card shows and takes presses. */
  readonly handStrip: Rect[];
  /** The arrow on each edge of a scrolling row, while it shows, and the cards it leads to. */
  readonly rowEdges: Map<string, { readonly rect: Rect; readonly ids: readonly InstanceId[] }>;
  /**
   * The hand cards' tags this draw, then the layer they were moved into (one at most) once the hand is drawn: the
   * focus ring on a hand card goes just under it, so a tag on the card's top edge reads over the ring (#1126).
   */
  readonly handTags: Phaser.GameObjects.Text[];
  readonly handTagLayer: Phaser.GameObjects.Container[];
  /** The buttons of the mode bar over the hand this draw, in draw order: pad and keyboard focus stops (`bar-stops.ts`). */
  readonly barStops: BarStop[];
  /** Where the open mode's prompt box was drawn this draw (`BoardLayout.prompt`), grown to what it holds. */
  promptBox: Rect | null;
  /** The ally whose numbers the basic powers' block shows in place of the identity's (#1827); null otherwise. */
  powersAlly: InstanceId | null;
  /** Every one of them: beside a hand its words and its buttons are two boxes. */
  readonly promptBoxes: Rect[];
  /** "Which form?" in pictures, sized before the table is drawn; null where it is not open or is asked in words. */
  formBox: FormBoxPlan<SourcedForm> | null;
  /** The box holds the row of cards that can pay (`payer-row.ts`). */
  payersShown: boolean;
  /** That box asks what the hand takes no part in, so the cards it lies over are no stops while it is up. */
  promptOverHand: boolean;
  /** Where the card that asks is pictured in the table's question (`asked-box/asker.ts`). */
  askerRect: Rect | null;
  /** The strip a mode asks in over the hand, on a layout with no prompt box; the key legend stays off it. */
  askStrip: Rect | null;
  /** The hand of a phone while it stands on a question's box, up over the foot of the table. */
  raisedHand: Rect | null;
  /** Each pile of facedown encounter cards dealt to a player, drawn this draw: where the hover popover opens on the card back. */
  readonly facedownHovers: FacedownHover[];
  /**
   * The team rail's View buttons this draw, by the pick slot whose combo presses them (LB + a face button by seat,
   * `view/seat-peek.ts`). Empty while none is drawn, and LB then keeps its plain meaning.
   */
  readonly seatViews: Map<number, () => void>;
  /** The team rail's View (or Back) buttons this draw, by the seat they show: where to press one (dev e2e hook). */
  readonly seatViewRects: Map<PlayerId, Rect>;
  /** The team rail's Act buttons this draw, by the pick slot whose combo presses them (RB + a face button by seat). */
  readonly seatActs: Map<number, () => void>;
}

/**
 * The form cards' fan (issue #308): folded they stack beside the play area, fanned out they sit side by side and push the
 * play row over. `t` runs 0 (folded) to 1 (fanned out) while the board animates between them; `open` is where it is
 * going. The Board keeps it across draws.
 */
export interface FormFan {
  readonly open: boolean;
  readonly t: number;
  setOpen(open: boolean): void;
}

/** A pile of facedown dealt encounter cards the mouse hover popover can open on: the card back, with `caption` under it. */
export interface FacedownHover {
  /** Unique per player, and never an instance id (the popover shares one pending/shown slot with the cards). */
  readonly key: string;
  readonly rect: Rect;
  readonly caption: string;
  /** The picture to show; the encounter card back without one. */
  readonly art?: ArtSource | null;
}

/** One button of a mode bar, as a focus stop: where it is, what pressing it does, and whether it is the bar's forward action. */
export interface BarStop {
  readonly rect: Rect;
  readonly press: () => void;
  /** The bar's one forward button (Pay, Play it, Confirm, Approve): the pad's Start and its keyboard key press it. */
  readonly primary: boolean;
  /** False for a greyed button: Start on it does nothing, and the button itself says why. */
  readonly enabled: boolean;
  /** What the Inspect key opens on this stop, when it shows a card. */
  readonly inspect?: () => void;
  /** The card a held Inspect enlarges on this stop, when it shows one. */
  readonly zoom?: Pick<PinnedHover, "id" | "plain">;
  /** Its own name on a bar whose stops come and go while the ring is on one (a payment's cards and its Pay). */
  readonly key?: string;
  /** Where the ring goes when what it was on leaves the route: a sheet's first card, once the sheet opens. */
  readonly start?: boolean;
}

export const emptyFrame = (): BoardFrame => ({
  hitRects: new Map(),
  sideShapes: new Map(),
  sidePictures: new Map(),
  characterCards: new Map(),
  sideCards: new Map(),
  cardArt: new Map(),
  cardHovers: new Map(),
  hoverSizeRects: new Map(),
  tokenSpots: new Map(),
  cardActivate: new Map(),
  largeSchemeShapes: new Map(),
  focusRects: new Map(),
  readyTabs: new Map(),
  playAreaHeader: { right: null },
  stackedUnder: new Map(),
  paysInRow: new Set(),
  inPlay: new Map(),
  laidAside: { own: new Set(), campaign: new Set() },
  countedInPlay: new Set(),
  focusBound: new Set(),
  greyedWhy: new Set(),
  stripStops: new Map(),
  taken: [],
  drawnBySchemes: new Set(),
  statRects: new Map(),
  sideStackTops: new Map(),
  sideWords: [],
  sideHealth: new Map(),
  sideTagFeet: new Map(),
  sideHeads: new Map(),
  menuRect: null,
  tagRooms: new Map(),
  pileRects: new Map(),
  handTurns: new Map(),
  handBoxes: new Map(),
  handReturns: new Map(),
  heldArriving: new Set(),
  powerArt: [],
  handStrip: [],
  rowEdges: new Map(),
  handTags: [],
  handTagLayer: [],
  facedownHovers: [],
  seatViews: new Map(),
  seatViewRects: new Map(),
  seatActs: new Map(),
  barStops: [],
  promptBox: null,
  powersAlly: null,
  promptBoxes: [],
  formBox: null,
  payersShown: false,
  promptOverHand: false,
  askerRect: null,
  askStrip: null,
  raisedHand: null,
  buttons: [],
  rings: [],
  masks: [],
  regions: [],
  innerScroll: [],
  wheelRows: [],
});

/**
 * A pile's key in `BoardFrame.pileRects`: the zone kind, whose pile it is when
 * it belongs to a player, and — for a separate deck, since an identity could
 * in principle bring more than one — which one by its printed name (Doctor
 * Strange's Invocation deck).
 */
export const pileKey = (
  kind:
    | "deck"
    | "discard"
    | "encounterDeck"
    | "encounterDiscard"
    | "victoryDisplay"
    | "separateDeck"
    | "separateDiscard"
    | "scenarioDeck"
    | "scenarioDiscard"
    | "dealt",
  playerId?: PlayerId,
  name?: string,
): string => [kind, playerId, name].filter((part) => part !== undefined).join(":");

export interface BoardDrawContext {
  /** Every zone of this draw, for a drawer whose cards lie around another's. */
  readonly zones: BoardLayout["zones"];
  /** A loose-cards table only: the marks on cards, and what its scenario strip needs (`view/loose-marks.ts`). */
  readonly tableMarks?: LooseMarks;
  readonly referenceCards?: readonly ReferenceCardView[];
  readonly openEvidence?: () => void;
  /** Opens a separate area's cards large over the table (`scenes/scheme-fan.ts`). */
  readonly openAreaFan?: (title: string, entries: readonly AreaFanEntry[]) => void;
  /** A captive ally's panel, for the captives read large. */
  readonly captivePanel?: (id: InstanceId) => CharacterPanel | undefined;
  /** Characters' own cards the table no longer shows but is still to show going (`TableSwap.leaving`). */
  readonly leavingCards?: ReadonlyMap<string, CardSpot>;
  readonly scene: Phaser.Scene;
  /** The game this draw shows, which a card still on its way holds back from the live one. */
  readonly game: GameState | null;
  /** Card scans, shared with every overlay above the Board. */
  readonly art: CardArt;
  readonly marks: Highlights | null;
  /** Whether this draw shows one tab's zones at a time, each with the whole tab to fill. */
  readonly tabbed: boolean;
  /** Whether this draw is for a small screen (`isSmallScreen`): thumbnails, touch, no key or button hints. */
  readonly smallScreen: boolean;
  /** Key and pad glyphs have room on this table (`glyphsFitTable`). */
  readonly glyphsFit: boolean;
  /** The action buttons wear their key and pad glyphs on a corner (`glyphsOnCorners`). */
  readonly cornerGlyphs?: boolean;
  /** `BoardLayout.lowTable`. */
  readonly lowTable: boolean;
  /** The cards lie on the layout's own ground (`BoardLayout.looseCards`): the hand and the buttons leave it showing too. */
  readonly looseCards: boolean;
  /** How far down the numbers of characters drawn as whole sides reach (`BoardLayout.sides`). */
  readonly sidesFoot?: number;
  /** Where the table lies between the title bar and the hand, short of a log or a guide that stands beside it. */
  readonly table: Rect;
  /** Where the player's deck and discard lie on the table (`BoardLayout`'s `myPiles`), null when they flank the hand. */
  readonly myPiles: Rect | null;
  /** The zones as they are at the Standard card size: a larger one never draws a card smaller than it is in these. */
  readonly standardZones: BoardLayout["zones"];
  /** The zones once a panel sliding in or out has arrived: an arrangement chosen from these keeps still meanwhile. */
  readonly settledZones: BoardLayout["zones"];
  /** How much farther down the table scrolls from here; 0 at its end, and on one that does not. */
  readonly scrollsOn: number;
  /** The Card size setting's factor this draw was laid out at (1 at Fit to screen); the scheme rows grow with it. */
  readonly cardScale: number;
  /** What the cards on the table go by (`BoardLayout.tableScale`); `cardScale` stays the hand's. */
  readonly tableScale: number;
  /** The window's kind (`view/layout.ts#formFactorFor`), scrolled table or not. */
  readonly formFactor: FormFactor;
  /** The Large schemes setting: every scheme drawn as a large card, scrolling inside its own panel (`schemes.ts`). */
  readonly largeSchemes: boolean;
  /** The Stack schemes setting: the schemes stacked like a deck in their panel, fanned out on a tap (`schemes.ts`). */
  readonly schemeStack: boolean;
  /** The Labels on cards setting: names on attached cards' edges, the form and aspects on the hero's card. */
  readonly cardLabels: boolean;
  /** The Villain's labels setting: with his health, or above or below his card. */
  readonly villainLabels: VillainLabels;
  /** The Threat bar setting: how a scheme's threat meter shows its count (`ui/widgets.ts` `paintThreatMeter`). */
  readonly threatMeterStyle: ThreatMeterStyle;
  /** Asks for the table to be drawn again on the next frame (the scheme stack brought another card forward). */
  requestDraw(): void;
  /**
   * Fans the schemes out over the table (`scenes/scheme-fan.ts`), front of the stack first; `onPick` is told the one the
   * player picks, to bring it to the front.
   */
  openSchemeFan(schemes: readonly SchemePanel[], onPick: (id: InstanceId) => void): void;
  readonly controller: BoardController;
  readonly hand: HandScroll;
  /** The schemes column's scroll position, kept across draws like the hand's (`schemes.ts`). */
  readonly schemeScroll: SchemeScrollState;
  /** The scroll drag of the sideways row being drawn, for a tap target registered without `makeTapTarget`. */
  readonly rowDrag?: RowDrag;
  /** Set while a card lying under another is drawn: what lies on it takes no press of its own. */
  readonly covered?: boolean;
  /** Set while the front card of a closed stack is drawn: what the player wants to see of it (`view/stack-front.ts`). */
  readonly stackFront?: StackFront;
  /**
   * The card keyboard/pad focus is on, when the board holds it and it is one of `ids`. Name only cards this draw lays
   * out differently when focused: each is drawn again in full on a focus step (`view/focus-redraw.ts#focusReader`).
   */
  readonly focusedAmong: (ids: Iterable<InstanceId>) => InstanceId | null;
  /** The ring was put on a hand card as the turn began: a fanned hand leaves it lying until the player moves. */
  readonly handResting?: boolean;
  /** The same for a greyed basic power, which says why while focused (`view/focus-redraw.ts#greyedReader`). */
  readonly focusedGreyed: (action: BasicAction) => boolean;
  /** The play area row's scroll, kept across draws like the hand's (`view/play-area-row.ts`). */
  readonly playAreaScroll: PlayAreaScroll;
  /** The phone's environment strip, when it scrolls sideways (issue #1310); kept across draws like the play area's. */
  readonly environmentScroll: PlayAreaScroll;
  /** `BoardLayout.cardGroups`. */
  readonly cardGroups?: BoardLayout["cardGroups"];
  /** Which card is in front of each stack of a loose-cards table; kept across draws. */
  readonly stacks: StackState;
  /** Whether the form cards beside the play area are fanned out, and how far the animation has got (issue #308). */
  readonly formFan: FormFan;
  /** Called when the schemes column or the play area row scrolls without a redraw, so rings that follow its cards move with them. */
  readonly onRegionScroll: () => void;
  /** True for a card that a scroll of its row, or of the whole table, moves without a redraw. */
  readonly scrollsAway?: (id: InstanceId) => boolean;
  /** A decision about the cards in hand, which a phone's hand asks (`BoardScene#askOnTable`). */
  readonly handAsk?: TableAsk | null;
  /** The play area's Sort button (#1584): steps this device's play area order (`BoardScene#stepPlayAreaOrder`). */
  readonly stepPlayAreaOrder: () => void;
  /** The Empty play area text setting (`play-area-hint.ts`), and what the × beside the text does; no × without it. */
  readonly playAreaHint: boolean;
  readonly hidePlayAreaHint?: () => void;
  /** The play area's cards sliding to their new places when the order steps (`view/play-area-shuffle.ts`). */
  readonly playAreaShuffle: PlayAreaShuffle;
  /** The hand's Sort button (#1584): steps this device's hand order (`BoardScene#stepHandOrder`). */
  readonly stepHandOrder: () => void;
  /** The hand's cards sliding to their new places when its order steps. */
  readonly handShuffle: PlayAreaShuffle;
  /** A question about something else is up: the hand is set back, all but the card `but` that asks. Else null. */
  readonly handAside: { readonly but: InstanceId | null } | null;
  readonly frame: BoardFrame;
  /** The key and button glyph hints for this draw (`ui/glyph-hints.ts`); a small screen draws none. */
  readonly hints: GlyphHints;
  /** Timed motions still live from the most recently landed state — status stamps, an exhaust turn, an HP/threat count, the defeat flash. */
  readonly motion: BoardMotion;
  /** Team-Up rings for the hero panels, when any Team-Up with a closeup is active. */
  readonly teamUpRings?: TeamUpRings | undefined;
  /** What each hand card has to do with a Team-Up (`view/team-up-model.ts#teamUpRoleOf`): the tag on it. */
  readonly teamUpRoles?: ReadonlyMap<InstanceId, TeamUpRole> | undefined;
  /** The card a hand card's "no target" tag names instead: what bars every enemy from its attack (`view/attack-bar-tag.ts`). */
  readonly attackBarTags?: ReadonlyMap<InstanceId, string> | undefined;
  /** A villain phase is replaying: the action bar has no End turn or Undo to offer until it closes. */
  readonly actionsHeld?: boolean;
  /** A table of loose cards online while another seat is to act: End turn reads "Waiting". */
  readonly waitingOnTurn?: boolean;
  /** A replay is being watched (#693): no action bar, the transport sits over its zone. */
  readonly replay?: boolean;
  /** While the villain phase is up: when each hand card can answer it (`view/villain-hand-tags.ts`), set by that scene. */
  readonly villainHandTags?: ReadonlyMap<InstanceId, VillainHandTag> | null | undefined;
  /**
   * Registers a card as a tap target: a tap acts (answering an open target or
   * payment prompt first, `onTap` otherwise), a hold or right-click inspects,
   * and — only when `onDrag` is given — a horizontal drag scrolls instead. `onHover` hears a mouse move on and off it.
   */
  makeTapTarget(
    rect: Rect,
    id: InstanceId,
    onTap?: () => void,
    drag?: RowDrag,
    onHover?: (over: boolean) => void,
    /**
     * Presses outside it are not the card's: the clipped strip it sits in (the phone's hand), or the corners of its own
     * shape, where that is no rectangle (a slanted side).
     */
    clip?: Rect | readonly Point[],
    /**
     * `"own"`: a tap always runs `onTap`, even while a payment or target prompt is open. A strip standing for several
     * cards (the cards tucked under a host, #943) opens them to choose from rather than answering with the first.
     */
    modeTap?: "answer" | "own",
    /**
     * The card this one is drawn over. A tap answers an open prompt for it when the prompt can take it and not this
     * card (`tapAnswersFor`); focus, Inspect and hold-to-peek stay this card's own.
     */
    host?: InstanceId,
  ): void;
  /** The hover caption for a player's pile of facedown dealt encounter cards: what it is, why it is there, when it flips. */
  dealtCaptionOf(ids: readonly InstanceId[]): string;
  /** Opens a card. `siblings` is the list ◂ ▸ steps through; without it, the hand when the card is in it. */
  inspect(id: InstanceId, siblings?: readonly InstanceId[]): void;
  /** How far into its refusal hop this hand card is, in ms; null or left out where it is not hopping. */
  hopOf?(id: InstanceId): number | null;
  /** `open` shows a teammate's table: in with the layout's own wipe or slide. */
  opensTeammate(open: () => void): void;
  /** Every card in play, large: a pressed heading's answer where the table has no room to fan its group out. */
  openPlaySheet?(group: PlayGroup): void;
  /** The group opened out, and where. */
  readonly opened?: BoardLayout["opened"];
  /** How the minions lie where the player chooses it (`loose/minion-choice.ts`). */
  readonly minions?: BoardLayout["minions"];
  /** Fans a pile out (`scenes/pile-view.ts`): every card in it, most recent first. */
  openPile(name: string, ids: readonly InstanceId[]): void;
  /** Fans a scenario area out in the same overlay, newest first and marked with whose each card is. */
  openScenarioArea(name: string): void;
  /** Which decks a press may list right now (`deckLeftTabsOf`); empty leaves the piles as they were. */
  deckLeftTabs(): readonly DeckLeftTab[];
  /** Lists the cards left in a deck (`scenes/deck-left.ts`). */
  openDeckLeft(tab: DeckLeftTab): void;
  /** Opens one of the scenario's printed rules cards (`Scenario.referenceCards`), which has no instance. */
  inspectReference(reference: ReferenceCardView): void;
}
