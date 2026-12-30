/**
 * The table of loose cards as setup draws it (#659): the Board's own zones, drawn by the Board's own drawers from the
 * same view model and the same layout, so every card lies where the Board will draw it. What the Board offers on it
 * (actions, targets, payments) is not here: a card can only be looked at.
 */

import { heroSideCards, withoutForms } from "../../view/hero-side-cards.js";
import type Phaser from "phaser";
import { StackState } from "../../view/stack-state.js";
import type { GameState, InstanceId, PlayerId } from "@mc/engine";
import type { CardArt } from "../../art/card-art.js";
import { gameCardsById, gameDeps, gameScenarios } from "../../content/game-deps.js";
import { appSession } from "../../session.js";
import { liveStatus } from "../../platform/live-watch.js";
import { roomState } from "../../platform/room.js";
import { evidenceInputOf } from "../../view/evidence-model.js";
import { watchBadgeOf } from "../../view/live-watch-ui.js";
import { unreadChatCount } from "../../view/room-chat-unread.js";
import { tableViewOffered } from "../../view/table-view-model.js";
import { t } from "../../i18n/translate.js";
import { setupLayoutOptions } from "../../view/board-layout-options.js";
import { looseMarks } from "../../view/loose-marks.js";
import { barHoldsRoom, hasOneRowBar, shortTurnKey } from "../../view/loose-online.js";
import { inRoomGame } from "../../view/whose-turn.js";
import { hostPromptEntry } from "../../view/room-host-prompt.js";
import { cardSizeFactor } from "../../settings.js";
import { boardLayout, standardZonesOf, tableScaleOf } from "../../table-layouts/board-layout.js";
import { currentTableLayout } from "../../table-layouts/index.js";
import type { TableCast, TableCharacter, TablePart } from "../../table-layouts/table-layout.js";
import { dotGrid } from "../../tokens.js";
import { GlyphHints } from "../../ui/glyph-hints.js";
import { paintDotGrid, type McButton } from "../../ui/widgets.js";
import { powersSayStats } from "../../view/basic-powers-layout.js";
import { splitCaptives } from "../../view/loose-captives.js";
import { boardModel, type BoardModel, type CharacterPanel } from "../../view/board-model.js";
import { scrollLayout, type BoardLayout, type LayoutOptions, type Rect } from "../../view/layout.js";
import { withSeedLine, type LogState } from "../../view/log-lines.js";
import { logTickerOf } from "../../view/log-dock.js";
import { PlayAreaScroll } from "../../view/play-area-row.js";
import { PlayAreaShuffle } from "../../view/play-area-shuffle.js";
import { referenceCardViews } from "../../view/reference-cards.js";
import { villainPictureScenario } from "../../view/villain-picture.js";
import { drawChrome } from "../board/chrome.js";
import { drawCompactIdentity } from "../board/compact-identity.js";
import { drawPlayArea } from "../board/zones.js";
import { looseExtras, withCampaignCards } from "../board/table-extras.js";
import { emptyFrame, type BoardDrawContext, type BoardFrame } from "../board/context.js";
import { BoardController } from "../board/controller.js";
import { drawDealtPile } from "../board/dealt-pile.js";
import { drawHand, HandScroll } from "../board/hand.js";
import { settleCounted } from "../board/loose/counted.js";
import { LOOSE_DRAWERS } from "../board/loose/index.js";
import { TILE_DRAWERS } from "../board/loose/tiles/index.js";
import { BoardMotion } from "../board/motion.js";
import { sceneriesFor } from "../board/scenery/scenery-for.js";
import type { Sceneries } from "../board/scenery/sceneries.js";
import { SchemeScrollState } from "../board/schemes.js";
import { drawSide, drawVillainSides } from "../board/side-panel.js";
import { villainSides } from "../../view/shared-side.js";
import { addTapTarget } from "../board/tap-target.js";
import { handVisibleTo } from "../../view/hand-privacy.js";
import { seatContext } from "../../view/seat-context.js";

/** What the drawers keep between draws: one per visit to the screen. */
export interface TableTools {
  /** Muted: the table's parts name the Board's keys, which nothing answers during setup. */
  readonly hints: GlyphHints;
  /** What the scenario and campaign lay on the table, standing as the Board will show it: nothing opens here. */
  readonly scenery: Sceneries | null;
  readonly controller: BoardController;
  readonly hand: HandScroll;
  readonly schemeScroll: SchemeScrollState;
  readonly playAreaScroll: PlayAreaScroll;
  readonly environmentScroll: PlayAreaScroll;
  readonly playAreaShuffle: PlayAreaShuffle;
  readonly handShuffle: PlayAreaShuffle;
  readonly motion: BoardMotion;
}

export function tableTools(scene: Phaser.Scene, redraw: () => void, inspect: (id: InstanceId) => void): TableTools {
  const controller = new BoardController({
    model: () => null,
    marks: () => null,
    smallScreen: () => false,
    redraw,
    inspect,
    // Nothing on a table being set can ask for these.
    confirmEndTurn: () => {},
    holdOn: () => {},
  });
  const hints = new GlyphHints(scene);
  hints.setMuted(true);
  const state = appSession().store.state;
  // As for a replay, which plays no opening and marks nothing as seen: the Board's own are still to come.
  const scenery = sceneriesFor(scene, state.config, true);
  scenery?.observe(state, null);
  return {
    hints,
    scenery,
    controller,
    hand: new HandScroll(redraw),
    schemeScroll: new SchemeScrollState(),
    playAreaScroll: new PlayAreaScroll(redraw),
    environmentScroll: new PlayAreaScroll(redraw),
    playAreaShuffle: new PlayAreaShuffle(),
    handShuffle: new PlayAreaShuffle(),
    motion: new BoardMotion(scene),
  };
}

export function tableModel(game: GameState, seat: PlayerId): BoardModel {
  const settings = appSession().settings;
  return boardModel(
    game,
    seat,
    gameDeps(),
    null,
    settings.playAreaOrder,
    appSession().store.state.config?.localSeats ?? null,
    handVisibleTo({ room: seatContext()?.room ?? null, watching: false, handsHidden: false }, seat),
    settings.handOrder,
  );
}

/** The Board's own rule for telling the room on the title bar: setup only ever draws a table of loose cards. */
const onBarAt = (model: Pick<BoardModel, "competitive">): boolean =>
  !model.competitive &&
  barHoldsRoom({ looseCards: true }, inRoomGame(roomState()) || watchBadgeOf(liveStatus()) !== null);

function tableRows(model: BoardModel, viewport: Rect) {
  const session = appSession();
  const { game, config } = session.store.state;
  return setupLayoutOptions({
    model,
    viewport,
    onBar: onBarAt(model),
    room: roomState(),
    game: game ?? null,
    marks: game ? looseMarks(game, gameDeps()) : null,
    hostPrompt: hostPromptEntry(),
    campaign: config?.campaign,
    guidedRun: session.guidedRun,
    cardScale: cardSizeFactor(session.settings.cardSize),
    now: Date.now(),
    nameOf: (id) => gameCardsById().get(id)?.name ?? id,
  });
}

const tableOptions = (model: BoardModel, viewport: Rect): LayoutOptions => ({
  ...tableRows(model, viewport).options,
  activeTab: "me",
});

export function tableBoardLayout(model: BoardModel, viewport: Rect): BoardLayout {
  return scrollLayout(boardLayout(viewport, tableOptions(model, viewport)), 0);
}

/** Who the table is between, for a ground that shows them. */
function castOf(model: BoardModel, game: GameState): TableCast {
  const characterOf = (panel: CharacterPanel, scenarioId: string | null): TableCharacter | null => {
    const cardId = game.instances[panel.instanceId]?.cardId;
    return cardId ? { cardId, scan: panel.art, scenarioId } : null;
  };
  const villain = model.villain ? characterOf(model.villain, null) : null;
  const scenarioId = appSession().store.state.config?.scenarioId;
  return {
    hero: characterOf(model.me, null),
    villain: villain && {
      ...villain,
      scenarioId: villainPictureScenario({
        scenario: gameScenarios().find((s) => s.id === scenarioId),
        cardId: villain.cardId,
        villains: game.villains.length,
        teams: game.teams !== undefined && game.teams !== null,
      }),
    },
    still: appSession().settings.reducedMotion,
  };
}

export type SetupPart = TablePart | "hand";

export interface DrawnTable {
  readonly model: BoardModel;
  readonly layout: BoardLayout;
  readonly frame: BoardFrame;
  /** Where the title bar drew MENU. */
  readonly menu: Rect | null;
  /** The objects of each piece, so each can come in on its own. */
  readonly parts: ReadonlyMap<SetupPart, readonly Phaser.GameObjects.GameObject[]>;
  /** What the layout's ground drew. */
  readonly ground: readonly Phaser.GameObjects.GameObject[];
  /** Frees what this draw holds; the display list is the caller's to clear. */
  dispose(): void;
}

export interface DrawTableInput {
  readonly scene: Phaser.Scene;
  readonly art: CardArt;
  readonly tools: TableTools;
  readonly game: GameState;
  readonly model: BoardModel;
  /** The hand in its own place too: the table as the first turn finds it. */
  readonly withHand: boolean;
  readonly log: LogState;
  readonly buttons: McButton[];
  readonly inspect: (id: InstanceId) => void;
  readonly onMenu: () => void;
  readonly onLog: () => void;
  readonly redraw: () => void;
}

/** As the Board's log opens: the seed's line, where setup has written none of its own. */
function seeded(log: LogState): LogState {
  const seed = appSession().store.state.config?.seed;
  return seed === undefined ? log : withSeedLine(log, seed);
}

export function drawTable(input: DrawTableInput): DrawnTable {
  const { scene, art, tools, game, inspect, redraw } = input;
  const model = splitCaptives(withCampaignCards(game, input.model));
  const { width, height } = scene.scale.gameSize;
  const viewport: Rect = { x: 0, y: 0, width, height };
  const layout = tableBoardLayout(model, viewport);
  const frame = emptyFrame();
  const settings = appSession().settings;
  const rowScrolls = [tools.playAreaScroll, tools.environmentScroll, tools.schemeScroll.across];
  for (const scroll of rowScrolls) scroll.beginDraw();

  const drawers = layout.pictureTiles ? TILE_DRAWERS : LOOSE_DRAWERS;
  const ctx: BoardDrawContext = {
    scene,
    zones: layout.zones,
    handAside: null,
    game,
    art,
    marks: null,
    tabbed: layout.tabbed,
    smallScreen: layout.smallScreen,
    glyphsFit: false,
    lowTable: layout.lowTable === true,
    looseCards: true,
    table: layout.tableWindow,
    myPiles: layout.zones.myPiles,
    standardZones: standardZonesOf(viewport, tableOptions(model, viewport), layout),
    settledZones: layout.zones,
    scrollsOn: layout.maxScroll - layout.scrollY,
    cardScale: cardSizeFactor(settings.cardSize),
    tableScale: tableScaleOf(layout, cardSizeFactor(settings.cardSize)),
    formFactor: layout.formFactor,
    largeSchemes: settings.largeSchemes,
    schemeStack: settings.schemeStack,
    cardLabels: settings.cardLabels,
    threatMeterStyle: settings.threatMeterStyle,
    requestDraw: redraw,
    openSchemeFan: () => {},
    controller: tools.controller,
    hand: tools.hand,
    schemeScroll: tools.schemeScroll,
    focusedAmong: () => null,
    focusedGreyed: () => false,
    playAreaScroll: tools.playAreaScroll,
    environmentScroll: tools.environmentScroll,
    stacks: new StackState(() => {}),
    ...(layout.cardGroups ? { cardGroups: { ...layout.cardGroups, opens: false } } : {}),
    formFan: { open: false, t: 0, setOpen: () => {} },
    stepPlayAreaOrder: () => {},
    playAreaHint: settings.playAreaHint,
    playAreaShuffle: tools.playAreaShuffle,
    stepHandOrder: () => {},
    handShuffle: tools.handShuffle,
    onRegionScroll: () => {},
    frame,
    hints: tools.hints,
    motion: tools.motion,
    makeTapTarget: (rect, id, _onTap, drag, onHover, clip) => {
      frame.focusRects.set(`card:${id}`, rect);
      addTapTarget(scene, rect, {
        onTap: () => inspect(id),
        onInspect: () => inspect(id),
        onDrag: drag?.onDrag,
        onDragEnd: drag?.onDragEnd,
        onPress: drag?.onPress,
        key: id as string,
        onHover,
        ...(clip && ("x" in clip ? { clip } : { shape: clip })),
      });
    },
    dealtCaptionOf: () => "",
    inspect,
    openPile: () => {},
    openScenarioArea: () => {},
    deckLeftTabs: () => [],
    openDeckLeft: () => {},
    opensTeammate: (open) => open(),
    inspectReference: () => {},
  };

  const parts = new Map<SetupPart, readonly Phaser.GameObjects.GameObject[]>();
  const part = (name: SetupPart, draw: () => void): void => {
    const from = scene.children.list.length;
    draw();
    parts.set(name, scene.children.list.slice(from));
  };

  paintDotGrid(scene, viewport, "ink", dotGrid.onInk);
  const groundFrom = scene.children.list.length;
  currentTableLayout().drawGround?.(scene, layout, viewport, castOf(model, game));
  const ground = scene.children.list.slice(groundFrom);
  tools.scenery?.drawUnder(viewport, game);

  const { zones, sides } = layout;
  const references = referenceCardViews(
    gameScenarios().find((s) => s.id === appSession().store.state.config?.scenarioId),
  );
  // The Board's own split and extras, so setup draws the table it hands over to.
  Object.assign(ctx, looseExtras(game, model, references));
  if (zones.threat) {
    const threat = zones.threat;
    part("threat", () => {
      drawers.schemes(ctx, threat, model, {
        across: layout.schemesAcross === true,
      });
    });
  }
  const onSide = sides ? villainSides(sides, model) : null;
  if (zones.enemies) {
    const enemies = zones.enemies;
    part("enemies", () =>
      drawers.enemies(ctx, enemies, onSide?.rowModel ?? model, {
        villain: zones.villain,
        villainAside: sides !== undefined,
      }),
    );
  }
  const { encounter, me, playArea, team, myPiles } = zones;
  if (encounter) part("encounter", () => drawers.encounter(ctx, encounter, model, null));
  const covers = [zones.actionBar, layout.basics].filter((rect) => rect !== undefined);
  settleCounted(ctx, drawers, layout, model);
  if (me)
    part("me", () => {
      if (layout.compactPlayerRow) {
        drawCompactIdentity(ctx, me, model.me, null);
        drawDealtPile(ctx, me, "compact", model.perspectiveId, model.myDealt);
      } else if (sides) {
        drawSide(ctx, sides.hero, withoutForms(model, frame.countedInPlay), {
          kind: "hero",
          playerId: model.perspectiveId,
          // A low table's row of powers is not drawn during setup, so his side says his numbers.
          statsElsewhere: powersSayStats(layout, true),
          covers,
          dealt: model.myDealt,
          aside: heroSideCards(model, layout),
        });
      } else drawers.identity(ctx, me, model);
    });
  if (onSide && model.villain) part("villain", () => drawVillainSides(ctx, onSide, model, { covers }));
  if (myPiles) part("myPiles", () => drawers.myPiles?.(ctx, myPiles, model));
  if (playArea)
    part("playArea", () => {
      if (layout.compactPlayerRow) drawPlayArea(ctx, playArea, model, { compact: true });
      else drawers.playArea(ctx, playArea, model);
    });
  if (team) part("team", () => drawers.team(ctx, team, model, layout.teamStacked === true));
  if (input.withHand) part("hand", () => drawHand(ctx, zones.hand, model));
  for (const scroll of rowScrolls) scroll.endDraw();

  // The rows the Board will have are kept, and the whose-turn line is already said on its own.
  const { roomView, storyRow } = tableRows(model, viewport);
  let slot: Rect | null = null;
  let menu: Rect | null = null;
  drawChrome(scene, zones.chrome, model, {
    quiet: true,
    onLogRect: (rect) => (slot = rect),
    ...(roomView.turn
      ? {
          turn: {
            text: t(onBarAt(model) ? shortTurnKey(roomView.turn.key) : roomView.turn.key, roomView.turn.params),
            tone: roomView.turn.tone,
          },
        }
      : {}),
    ...(onBarAt(model) ? { onBar: { notice: null, onNoticeRect: () => {} } } : {}),
    ...(storyRow > 0 ? { storyRow } : {}),
    oneRow: hasOneRowBar(layout),
    seeThrough: hasOneRowBar(layout) && layout.maxScroll === 0,
    notSaving: appSession().store.state.saveError !== null,
    // The bar holds the Board's controls where the Board has them; setup answers none of these.
    ...(roomView.chatOn
      ? { chat: { label: t("chat.open"), unread: unreadChatCount(roomState()?.chat), onPress: () => {} } }
      : {}),
    viewOnly: true,
    onMenuRect: (rect) => (menu = rect),
    watchers: watchBadgeOf(liveStatus()),
    ...(evidenceInputOf(game) ? { onEvidence: () => {} } : {}),
    ...(tableViewOffered() ? { onTableView: () => {} } : {}),
    onMenu: input.onMenu,
    buttons: input.buttons,
    motion: tools.motion,
    log: { ...logTickerOf(seeded(input.log), { locked: false, reason: null }), open: false, onPress: input.onLog },
  });

  // The lasting marks only: what passes over a table is the Board's to play.
  for (const { scenery } of tools.scenery?.all ?? []) {
    if (!scenery.lasting) continue;
    scenery.drawOver?.({
      viewport,
      slot,
      focusRects: frame.focusRects,
      taken: () =>
        [
          ...frame.hitRects.values(),
          ...frame.focusRects.values(),
          ...frame.pileRects.values(),
          ...frame.taken,
          zones.chrome,
          zones.actionBar,
          zones.hand,
          zones.team,
          slot,
        ].flatMap((rect) => (rect ? [rect] : [])),
      visible: true,
      redraw,
      seat: model.perspectiveId,
      ground: () => ({
        panels: Object.values(zones).flatMap((zone) => (zone ? [zone] : [])),
        reserved: [],
        scrollY: 0,
        sliding: false,
        tab: null,
      }),
    });
  }

  return {
    model,
    layout,
    frame,
    menu,
    parts,
    ground,
    dispose() {
      for (const button of frame.buttons) button.destroy();
      for (const ring of frame.rings) ring.destroy();
      for (const mask of frame.masks) mask.destroy();
      for (const region of frame.regions) region.destroy();
    },
  };
}
