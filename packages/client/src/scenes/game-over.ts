/**
 * Game over, as the design canvases draw it.
 *
 * Two shapes, chosen by the space available rather than by device:
 *  - **Wide** (Screens - Desktop #12): the whole screen in the outcome's color
 *    — Hero Red for a loss, green for a win ("win swaps the ink to green") —
 *    a large headline beside a "final blow" box, three stat cards, the rounds
 *    where it turned, the table's seats, and the rematch actions.
 *  - **Tall** (Screens - Phone P11 / P17): ink ground, the villain's card up
 *    top, headline, one summary sentence, three number boxes, actions at the thumb.
 *
 * Every word comes from `view/game-over-model.ts`, which derives it from the
 * game's record; this scene only lays it out. The record is complete even for a
 * game resumed after a refresh, because the host rebuilds it from the saved log.
 *
 * Actions the canvases show that don't exist yet (a replay viewer, a full log
 * reader, a deck tuner, exporting) are drawn unavailable with their reason
 * rather than omitted — the design system's "dashed = not yet real" — so the
 * screen matches the design without pretending those work.
 */

import Phaser from "phaser";
import { activeSeat, leaveSeatGame } from "../platform/seat-play.js";
import { onRoomState, roomState } from "../platform/room.js";
import { backToRoomOffered, finishedGidOf, followsNextGame } from "../view/room-game-over.js";
import { backToVillainsOffered } from "../view/game-over-back.js";
import type { ScenarioSelectData } from "./scenario-select.js";
import { newGameDraft } from "./title-draft.js";
import { activeVillain, type GameOutcome, type GameState, type InstanceId } from "@mc/engine";
import { gameScenarios } from "../content/game-deps.js";
import { gameDeps } from "../content/game-deps.js";
import { POOL_SCENARIOS } from "../content/pool.js";
import { artFor } from "../art/art-source.js";
import { cardArt, drawArt } from "../art/card-art.js";
import { coverFit, ensurePictureLoaded, onPictureLoadFailed, type Picture } from "../art/pictures.js";
import { ART_CATALOG, outcomeArtFor } from "../art/scenario-art.js";
import { packPictureCreditFor, packPictureFor } from "../art/pack-art.js";
import { packOutcomeAsk, packOutcomeScene, type PackOutcomeScene } from "../art/pack-outcome.js";
import { accent, dotGrid, hit, ink, signal, surface, typeRole } from "../tokens.js";
import { caseOf, cssOf, textStyle } from "../ui/theme.js";
import { cardsRandomizer } from "../view/civil-war-random.js";
import { McButton, fitText, label, paintDotGrid } from "../ui/widgets.js";
import { bindHoldTarget } from "../ui/hold-target.js";
import { faceOf } from "../view/board-model.js";
import {
  gameOverModel,
  newsParts,
  rematchActionsOf,
  rematchConfigOf,
  type GameOverModel,
} from "../view/game-over-model.js";
import {
  beatsPanelHeight,
  firstTopOf,
  tableRowsShown,
  tallActionsLayout,
  wideActionsLayout,
} from "../view/game-over-actions-layout.js";
import { formFactorFor, type Rect } from "../view/layout.js";
import { rollSeed } from "../view/seed.js";
import type { SessionConfig } from "../engine/host.js";
import { appSession, campaignService } from "../session.js";
import { FocusRoute, type FocusStop } from "./focus-route.js";
import { SCENES } from "./keys.js";
import { aftermathTargetOf } from "./campaign/story-route.js";
import type { MusicButtonScene } from "./music-button.js";
import { destroyChildren } from "../ui/destroy-children.js";
import { fadeScreenIn, goToScreen } from "../ui/transitions.js";
import { Unlocks, newsBetween, withWin, type UnlockNews } from "../progression/unlocks.js";
import { Extras, aspectsOfSeat, extrasNewsBetween, identityOfSeat, withEndedGame } from "../progression/extras.js";
import { isCustomSave, isLessonSave } from "../engine/game-storage.js";
import { seatResultOf } from "../view/team-outcome.js";
import { extras, refreshUnlocks, unlocks } from "../progression/progression.js";
import { setGuideRunLevelOverride } from "../guide/guide-store.js";
import { t } from "../i18n/translate.js";
import { artLanguageNow } from "../art/art-source.js";
import { cardNamesReady, loadCardNames } from "../view/card-names.js";
import { cardTextReady, loadCardText } from "../view/card-text.js";
import { openReplay, replayErrorKey } from "../replay/replay-files.js";
import { introReplay } from "./replay-entry.js";
import { floatingThemeSlot } from "../view/theme-button.js";
import {
  HoverPreview,
  hoverCardsOf,
  noteHoverCard,
  resetHoverCards,
  screenHoverArea,
} from "../ui/card-hover-preview.js";
import { competitiveWideLayout, competitiveTallLayout } from "../view/competitive-game-over-layout.js";
import { drawResultPanel, drawTeamColumn, type CompetitiveKit } from "./game-over-competitive.js";
import { competitiveGameOverOf } from "../view/competitive-game-over.js";

/**
 * The result as the table's records read it: a competitive game's per-team result (`result: "teams"`, MC56 p. 17) counts
 * as played but unresolved, like a concession, until the competitive game-over screen words it (plan M9).
 */
const tableResult = (outcome: GameOutcome): "win" | "loss" | "conceded" =>
  outcome.result === "teams" ? "conceded" : outcome.result;

/** Dots on the outcome ground, darker than the paper grid so they read on red and green. */
const GROUND_DOTS = { spacing: 9, radius: 1, alpha: 0.22 } as const;
/** How much of the ground color sits over the wide layout's backdrop picture: enough that the result still reads as red or green and paper text holds its contrast. */
const BACKDROP_WASH = 0.74;
/** The least the phone's art window shrinks to when the content below it needs the room for its buttons. */
const BAND_FLOOR = 96;

export class GameOverScene extends Phaser.Scene {
  #buttons: McButton[] = [];
  #busy = false;
  /** A seated guest is already on the way to the room lobby. */
  #leaving = false;
  #bandShrink = 0;
  #status: Phaser.GameObjects.Text | null = null;
  /**
   * Keyboard and pad. The route is the buttons in the order `#button` lays them
   * out, which is the action list's own order (`#actions`) then Back to title —
   * the list is the stated order, so nothing here depends on draw-call order.
   */
  #route: FocusRoute | null = null;
  #stops = new Map<string, FocusStop>();
  #order: string[] = [];
  /**
   * The end-of-game scene for this result (`art/scenario-art.ts`), picked once
   * per visit: `#draw` re-runs on every resize and art arrival, and a fresh
   * pick each time would flicker between variants. Null when `art/` has none.
   */
  #outcomeArt: Picture | null = null;
  /** A pack scenario's own scene for this result is looked up on every draw (its picture may still be arriving): the result and the villain codes to ask for. */
  #packOutcome: ReturnType<typeof packOutcomeAsk> = null;
  /** The credit line of the scene being shown, drawn over the art by `#drawCredit`. */
  #credit: string | undefined;
  /** The picture key whose load is in flight, so a redraw while waiting doesn't queue it twice. */
  #loadingArt = new Set<string>();
  /** Pack scene pictures that failed to decode: `#sceneNow` skips them and the generic scene shows. */
  #failedArt = new Set<string>();
  /** The scene this draw shows (`#sceneNow`). */
  #shownArt: Picture | null = null;
  /** The desktop hover popover over every card scan this screen shows (a leader, a hero, the card that ended the game). */
  #hover: HoverPreview | null = null;
  /** What this win earned toward progression (`progression/unlocks.ts`), shown as a ribbon. Null on a loss. */
  #news: UnlockNews | null = null;
  /** How many things this game opened in Extras (`progression/extras.ts`), win or lose. */
  #extrasNews = 0;

  constructor() {
    super(SCENES.gameOver);
  }

  create(): void {
    this.#busy = false;
    this.#leaving = false;
    this.#followRoom();
    const onResize = (): void => this.#draw();
    // `this.scale` and the art cache outlive this scene; both are released on
    // shutdown, or every visit to this screen would leak a copy of it.
    this.scale.on("resize", onResize, this);
    const artOff = cardArt(this).onArrived(() => this.#draw());
    const failedOff = onPictureLoadFailed((key) => {
      if (this.#failedArt.has(key) || !this.#loadingArt.has(key)) return;
      this.#failedArt.add(key);
      if (this.sys.isActive()) this.#draw();
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off("resize", onResize, this);
      artOff();
      failedOff();
      for (const button of this.#buttons) button.destroy();
      this.#buttons = [];
    });
    // Inspect opens over this screen for the card that ended the game, and has the keys while it is up.
    // B / Escape goes one menu back where there is one: a standalone game's villain list (#1521).
    this.#route = new FocusRoute(this, {
      blocked: () => this.scene.isActive(SCENES.inspect),
      onCancel: () => {
        // The first press only puts the ring on Back to villains, and a second takes it: B / Escape is also how the
        // villain phase is skipped, so a press too many there must not leave the result before it was read.
        if (!this.#villainsOffered()) this.#route?.focusKey(null);
        else if (this.#route?.focused === "villains") this.#backToVillains();
        else this.#route?.focusKey("villains");
      },
    });
    this.#hover = new HoverPreview(this, {
      cards: () => hoverCardsOf(this),
      area: (pointer) =>
        screenHoverArea(this, pointer, {
          blocked: () => this.scene.isActive(SCENES.inspect) || this.scene.isActive(SCENES.competitiveOver),
        }),
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.#hover?.destroy();
      this.#hover = null;
    });
    const { game, config } = appSession().store.state;
    const seated = config ? config.players.map(identityOfSeat).filter((id): id is string => id !== null) : [];
    // A competitive game's scene is the one for the leader this device's team faced, in this device's own result.
    const competitive =
      game?.outcome?.result === "teams" ? competitiveGameOverOf(game, config, config?.localSeats) : null;
    const heardResult = game?.outcome ? seatResultOf(game.outcome, game.teams, config?.localSeats) : null;
    this.#outcomeArt =
      game?.outcome && config
        ? outcomeArtFor(
            ART_CATALOG,
            competitive?.facedScenarioId ?? config.scenarioId,
            competitive
              ? heardResult === "win"
                ? "win"
                : heardResult === "loss"
                  ? "loss"
                  : "conceded"
              : tableResult(game.outcome),
            Math.random,
            config.villainSetId,
            seated,
          )
        : null;
    // A pack scenario's villain-wins / villain-loses pictures come ahead of the generic scene (issue #1226).
    this.#packOutcome =
      game?.outcome && config
        ? packOutcomeAsk(
            tableResult(game.outcome),
            gameScenarios().find((s) => s.id === config.scenarioId)?.villainCardId,
            game.instances[activeVillain(game).instanceId]?.cardId,
            competitive !== null,
            gameScenarios().find((s) => s.id === config.scenarioId)?.packCode,
            !POOL_SCENARIOS.some((s) => s.id === config.scenarioId),
          )
        : null;
    this.#news = null;
    this.#extrasNews = 0;
    // A guest who played from a seat has no game of their own: nothing here counts toward their progress (#881).
    const seatGame = activeSeat() !== null;
    if (game?.outcome && config && !seatGame) {
      const before = extras();
      const heroIds = seated;
      // A lesson counts for nothing in the saves (`isLessonSave`), so it opens nothing here either.
      const { guidedRun, guidedRunKind } = appSession();
      const lesson =
        (guidedRun && guidedRunKind !== undefined && isLessonSave({ guided: guidedRunKind })) ||
        isCustomSave({ config }) ||
        appSession().store.state.adjusted;
      const after = new Extras(
        lesson
          ? before.progress
          : withEndedGame(before.progress, {
              scenarioId: config.scenarioId,
              result: tableResult(game.outcome),
              heroIds,
              aspects: config.players.flatMap(aspectsOfSeat),
              gameId: appSession().store.state.gameId ?? null,
              deckCardIds: [...new Set(Object.values(game.instances).map((instance) => instance.cardId as string))],
            }),
        { everything: before.everything },
      );
      this.#extrasNews = extrasNewsBetween(before, after);
      // "New song earned" (#191): the tink and notice for what this result opened, as the result lands.
      (this.scene.get(SCENES.musicButton) as MusicButtonScene | null)?.extrasOpened(after);
      if (game.outcome.result !== "win") void refreshUnlocks().catch(() => false);
    }
    // An adjusted game (issue #791) earns no unlocks: its save is left out of them (`isAdjustedSave`).
    if (
      !seatGame &&
      game?.outcome?.result === "win" &&
      config &&
      !isCustomSave({ config }) &&
      !appSession().store.state.adjusted
    ) {
      // Worked out from this result rather than read back from storage, which may not have the save's final
      // status yet; the cache itself catches up on the refresh below.
      const before = unlocks();
      const after = new Unlocks({
        // A Skirmish game is shorter: a win, but not an Expert win.
        progress: withWin(before.progress, config.scenarioId, config.modes?.skirmish ? "standard" : config.difficulty),
        prefs: before.prefs,
        devUnlockAll: before.devUnlockAll,
      });
      const news = newsBetween(before, after);
      this.#news = news.points > 0 || news.unlocked.length > 0 ? news : null;
      void refreshUnlocks().catch(() => false);
    } else if (!seatGame && game?.outcome?.result === "win") {
      // A custom-content win earns no base progress but may earn a mod achievement (§11.12): read the saves again.
      void refreshUnlocks().catch(() => false);
    }
    if (game?.outcome && config) {
      const packCode = gameScenarios().find((s) => s.id === config.scenarioId)?.packCode;
      // The music is this device's result (`seatResultOf`): a competitive win plays win music; a tie is neutral.
      const heard = seatResultOf(game.outcome, game.teams, config.localSeats);
      appSession().music?.playOutcome(config.scenarioId, heard === "tie" ? "conceded" : heard, packCode);
    }
    // Names in the player's language, drawn English until the table is in.
    const lang = artLanguageNow();
    if (!cardNamesReady(lang) || !cardTextReady(lang)) {
      void Promise.all([loadCardNames(lang), loadCardText(lang)]).then(() => {
        if (this.sys.isActive()) this.#draw();
      });
    }
    this.#draw();
    fadeScreenIn(this);
  }

  /** The scene to draw under this result: a pack's own, else the generic one (`#outcomeArt`). */
  #sceneNow(): { picture: Picture | null; credit: string | undefined } {
    const pack: PackOutcomeScene | null = this.#packOutcome
      ? packOutcomeScene(
          this.#packOutcome.result,
          this.#packOutcome.codes,
          this.#packOutcome.scenarioPackId,
          {
            picture: packPictureFor,
            credit: packPictureCreditFor,
          },
          this.#failedArt,
        )
      : null;
    return pack ? { picture: pack.picture, credit: pack.credit } : { picture: this.#outcomeArt, credit: undefined };
  }

  /** The art credit, small, on a dark strip over the art's lower left corner so it reads on any picture. */
  #drawCredit(x: number, bottom: number, maxWidth: number): void {
    if (!this.#credit) return;
    const text = this.add
      .text(x + 6, bottom - 3, this.#credit, textStyle(typeRole.label, surface.paper.hex, 1))
      .setFontSize(10)
      .setOrigin(0, 1);
    fitText(text, maxWidth - 12, 10);
    const strip = this.add
      .rectangle(x, bottom, text.width + 12, text.height + 6, surface.void.hex, 0.72)
      .setOrigin(0, 1);
    this.children.bringToTop(strip);
    this.children.bringToTop(text);
  }

  #draw(bandShrink = 0): void {
    this.#bandShrink = bandShrink;
    const scene = this.#sceneNow();
    this.#shownArt = scene.picture;
    this.#credit = scene.credit;
    for (const button of this.#buttons) button.destroy();
    this.#buttons = [];
    destroyChildren(this);
    this.#status = null;
    this.#stops = new Map();
    this.#order = [];
    resetHoverCards(this);

    const { store } = appSession();
    const { game, record, config } = store.state;
    const { width, height } = this.scale.gameSize;
    let ringColor: number | undefined;
    const ribbon = this.#news || this.#extrasNews > 0 ? this.#newsRibbon(this.#news, width) : null;
    if (!game) {
      this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
      this.#button(
        "primary",
        t("gameOver.backToTitle"),
        { x: (width - 280) / 2, y: height / 2 - 26, width: 280, height: hit.primary },
        () => goToScreen(this, SCENES.title),
      );
    } else {
      const model = gameOverModel(game, record, config, gameDeps());
      const formFactor = formFactorFor(width, height);
      const tall = formFactor === "phone" || formFactor === "tabletPortrait";
      if (tall) {
        const overflow = this.#drawTall(
          model,
          config,
          width,
          height,
          ribbon ? ribbon.rect.y + ribbon.rect.height + 8 : 10,
        );
        // The content ran into the buttons (a long cause, an MVP row, a small phone): take that much from the art
        // window and draw once more, rather than leave a button under a line of text.
        if (overflow > 0 && bandShrink === 0) {
          this.#draw(overflow);
          return;
        }
      } else this.#drawWide(model, config, width, height, ribbon ? ribbon.rect.y + ribbon.rect.height + 8 : 0);
      // The wide loss screen is Hero Red from edge to edge, which would swallow a red ring.
      if (!tall && model.tone === "loss") ringColor = surface.ink.hex;
    }
    if (ribbon) this.#drawNews(ribbon);
    // Last, over the wide layout's dot grid and panels: the art under it is the whole screen.
    if (game && this.#shownArt && this.textures.exists(this.#shownArt.key)) {
      const formFactor = formFactorFor(width, height);
      if (formFactor !== "phone" && formFactor !== "tabletPortrait") this.#drawCredit(0, height, width * 0.5);
    }
    // Last, so the ring sits over the button it frames.
    this.#route?.set(this.#order, this.#stops, ringColor);
    this.#hover?.onDraw();
  }

  /**
   * A paper ribbon across the top: the points this win earned, anything it opened, and what's new in Extras. The words
   * wrap inside the ribbon (it grows taller) instead of ending in "…"; the ribbon's rect is returned so a layout can
   * keep what it draws clear of it, and `#drawNews` paints it last.
   */
  #newsRibbon(news: UnlockNews | null, width: number): { readonly text: Phaser.GameObjects.Text; readonly rect: Rect } {
    const parts = newsParts(news, this.#extrasNews);
    // The dark mode toggle floats at the top centre (`floatingThemeSlot`): the ribbon sits beside it, to its right, and
    // on a phone, where the toggle is a tab on the top edge, just under it, so the two never overlap.
    const toggle = floatingThemeSlot({ width });
    const beside = width >= 600;
    const left = beside ? toggle.x + toggle.width + 10 : 16;
    const top = beside ? 10 : toggle.y + toggle.height + 4;
    const room = width - left - 16;
    const text = label(this, 0, 0, parts.join("  ·  "), typeRole.label, surface.ink.hex, 1)
      .setOrigin(0.5, 0.5)
      .setAlign("center")
      .setWordWrapWidth(room - 24);
    const ribbonWidth = Math.min(room, text.width + 40);
    const ribbonHeight = Math.max(34, Math.ceil(text.height) + 18);
    return {
      text,
      rect: { x: beside ? left : (width - ribbonWidth) / 2, y: top, width: ribbonWidth, height: ribbonHeight },
    };
  }

  #drawNews(ribbon: { readonly text: Phaser.GameObjects.Text; readonly rect: Rect }): void {
    const { text, rect } = ribbon;
    const ground = this.add.graphics();
    ground.fillStyle(surface.paper.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
    ground.lineStyle(3, surface.ink.hex, 1).strokeRect(rect.x, rect.y, rect.width, rect.height);
    text.setPosition(rect.x + rect.width / 2, rect.y + rect.height / 2);
    this.children.bringToTop(ground);
    this.children.bringToTop(text);
  }

  /** Screens - Desktop #12. */
  #drawWide(
    model: GameOverModel,
    config: SessionConfig | null,
    width: number,
    height: number,
    /** The bottom of the news ribbon plus a gap: the header starts below it, so a long ribbon never covers it. */
    ribbonClear = 0,
  ): void {
    // A competitive tie (issue #883) is neither green nor red: the neutral ink ground, paper text over it.
    const ground = model.tone === "win" ? signal.heal.hex : model.tone === "tie" ? surface.ink.hex : accent.heroRed.hex;
    this.cameras.main.setBackgroundColor(cssOf(ground));
    // D12 draws no art window: its ground color *is* the result (red for a loss, green for a win). So the
    // result's scene goes behind everything, under a wash of that same ground — the tint keeps its meaning and
    // the paper text its contrast, and the composition is otherwise exactly D12's.
    if (this.#shownArt && this.#drawOutcomeArt(this.#shownArt, { x: 0, y: 0, width, height })) {
      this.add.rectangle(0, 0, width, height, ground, BACKDROP_WASH).setOrigin(0, 0);
    }
    paintDotGrid(this, { x: 0, y: 0, width, height }, "paper", GROUND_DOTS);

    const pad = Math.round(Math.min(48, width * 0.034));
    const top = Math.max(pad, ribbonClear);
    const gap = Math.round(Math.min(20, width * 0.014));
    // A phone held sideways has no height for the card, its title and its sentence above the buttons: the title goes
    // beside the scan, which opens the card's whole text.
    const shortCard =
      model.finalBlow?.cardInstanceId !== undefined && formFactorFor(width, height) === "phoneLandscape";
    const blowWidth = Math.round(shortCard ? Math.min(300, width * 0.33) : Math.min(280, width * 0.2));
    const sideWidth = Math.round(Math.min(330, width * 0.24));

    // Header: meta line, headline, and the final blow box on the right.
    label(this, pad, top, model.meta, typeRole.label, surface.paper.hex, 0.85).setFontSize(12);
    const competitive = model.competitive ?? null;
    // A competitive result has no final blow box, so its headline (a side and a result, longer than "Victory") takes the width.
    const headlineWidth = width - pad * 2 - (competitive ? 0 : blowWidth + gap);
    const headlineSize = Math.round(Math.max(44, Math.min(104, width * (competitive ? 0.06 : 0.072))));
    const headline = this.#display(pad, top + 22, model.headline, headlineSize, surface.paper.hex, headlineWidth);

    let headerBottom = headline.y + headline.height;
    if (competitive) {
      const line = this.add
        .text(pad, headerBottom + 6, model.summary, textStyle(typeRole.emphasis, surface.paper.hex, 0.92))
        .setWordWrapWidth(headlineWidth);
      headerBottom = line.y + line.height;
    }
    if (model.finalBlow) {
      const box: Rect = { x: width - pad - blowWidth, y: top, width: blowWidth, height: 0 };
      const frame = this.add.graphics();
      const caption = label(
        this,
        box.x + 16,
        box.y + 16,
        t(model.finalBlow.cardInstanceId ? "gameOver.whatEndedIt" : "gameOver.finalBlow"),
        typeRole.label,
        surface.paper.hex,
        ink.meta,
      );
      fitText(caption, blowWidth - 32, typeRole.label.size);
      // The card whose text ended the game, when one did: its scan, which opens Inspect for the whole text.
      const scan = model.finalBlow.cardInstanceId
        ? this.#causeCard(model.finalBlow.cardInstanceId, {
            x: box.x + 16,
            y: caption.y + caption.height + 8,
            width: shortCard ? 84 : blowWidth - 32,
            height: Math.round(Math.min(120, height * 0.14)),
          })
        : null;
      const beside = shortCard && scan ? scan.width + 10 : 0;
      const title = this.#display(
        box.x + 16 + beside,
        beside > 0 ? scan!.y : (scan ? scan.y + scan.height + 4 : caption.y + caption.height) + 6,
        model.finalBlow.title,
        shortCard ? 18 : 22,
        surface.paper.hex,
        blowWidth - 32 - beside,
      );
      let blowBottom = Math.max(title.y + title.height, scan ? scan.y + scan.height : 0);
      if (!shortCard) {
        const body = this.add
          .text(
            box.x + 16,
            title.y + title.height + 8,
            model.finalBlow.body,
            textStyle(typeRole.body, surface.paper.hex, 0.85),
          )
          .setWordWrapWidth(blowWidth - 32);
        blowBottom = body.y + body.height;
      }
      const boxHeight = blowBottom + (shortCard ? 10 : 16) - box.y;
      frame.fillStyle(surface.ink.hex, 1).fillRect(box.x, box.y, box.width, boxHeight);
      frame.lineStyle(4, surface.paper.hex, 1).strokeRect(box.x, box.y, box.width, boxHeight);
      headerBottom = Math.max(headerBottom, box.y + boxHeight);
    }

    const bodyTop = headerBottom + 26;
    const bodyBottom = height - pad;
    const mainWidth = width - pad * 2 - sideWidth - gap;

    if (competitive) {
      const layout = competitiveWideLayout({
        main: { x: pad, y: bodyTop, width: mainWidth, height: bodyBottom - bodyTop },
        winner: competitive.teams[0]?.winner ? 0 : competitive.teams[1]?.winner ? 1 : null,
        cardCounts: [competitive.teams[0]!.heroes.length + 1, competitive.teams[1]!.heroes.length + 1],
        panelLines: competitive.panel.lines.length,
      });
      const winnerShown = competitive.teams.some((team) => team.winner);
      competitive.teams.forEach((team, index) =>
        drawTeamColumn(this.#kit(), team, layout.columns[index]!, {
          winnerShown,
          displaySize: Math.round(Math.max(18, Math.min(28, width * 0.02))),
        }),
      );
      drawResultPanel(this.#kit(), competitive, layout.panel);
    }

    // Three paper stat cards.
    const cardGap = 14;
    const cardWidth = (mainWidth - cardGap * 2) / 3;
    const cardHeight = 96;
    (competitive ? [] : model.stats).forEach((stat, index) => {
      const x = pad + index * (cardWidth + cardGap);
      const g = this.add.graphics();
      g.fillStyle(surface.paper.hex, 1).fillRect(x, bodyTop, cardWidth, cardHeight);
      g.lineStyle(4, surface.ink.hex, 1).strokeRect(x, bodyTop, cardWidth, cardHeight);
      fitText(
        label(this, x + 16, bodyTop + 14, stat.label, typeRole.label, surface.ink.hex, ink.meta),
        cardWidth - 32,
        typeRole.label.size,
      );
      const value = this.#display(x + 16, bodyTop + 32, stat.value, 30, surface.ink.hex);
      fitText(value, cardWidth - 32, 30);
      fitText(
        this.add.text(x + 16, bodyTop + 68, stat.note, textStyle(typeRole.body, surface.ink.hex, 0.75)),
        cardWidth - 32,
        typeRole.body.size,
      );
    });

    // The rounds where it turned.
    if (!competitive) {
      const beatsTop = bodyTop + cardHeight + 16;
      // As tall as its lines, so one line is a short strip and the leader's picture shows below it.
      const beatsHeight = beatsPanelHeight(
        this.#beatRowHeights(model, mainWidth),
        Math.max(120, bodyBottom - beatsTop),
      );
      this.#beatsPanel({ x: pad, y: beatsTop, width: mainWidth, height: beatsHeight }, model);
    }

    // Right column: the table, then the actions.
    const sideX = width - pad - sideWidth;
    const tablePanel = this.add.graphics();
    const tableTitle = this.#display(sideX + 16, bodyTop + 14, t("gameOver.theTable"), 20, surface.paper.hex);
    const tableRows: { readonly objects: readonly Phaser.GameObjects.GameObject[]; readonly bottom: number }[] = [];
    let rowY = tableTitle.y + tableTitle.height + 10;
    for (const seat of model.seats) {
      const alpha = seat.defeated || seat.satOut ? 0.55 : 1;
      const name = this.add.text(sideX + 16, rowY, seat.name, textStyle(typeRole.emphasis, surface.paper.hex, alpha));
      const detail = this.add
        .text(sideX + sideWidth - 16, rowY, seat.detail, textStyle(typeRole.emphasis, surface.paper.hex, 0.6 * alpha))
        .setOrigin(1, 0);
      fitText(detail, sideWidth - 32 - name.width - 10, typeRole.emphasis.size);
      rowY += Math.max(name.height, detail.height) + 8;
      tableRows.push({ objects: [name, detail], bottom: rowY });
    }
    const tableHeight = rowY + 8 - bodyTop;

    const actions = this.#actions(config);
    const stack = wideActionsLayout({
      sideX,
      sideWidth,
      tableBottom: bodyTop + tableHeight,
      bodyBottom,
      actions: actions.length,
      lastIsBack: actions.at(-1)?.stop === "villains",
    });
    // Where the buttons run up into the table (a phone held sideways, a four-hero table with a final blow), the table keeps
    // the rows that fit above them and gives up the rest, rather than leave a row peeking out between two buttons.
    const shown =
      stack.overflow > 0
        ? tableRowsShown(
            tableRows.map((row) => row.bottom),
            firstTopOf(stack),
          )
        : tableRows.length;
    for (const row of tableRows.slice(shown)) for (const object of row.objects) object.destroy();
    if (shown === 0) {
      tablePanel.destroy();
      tableTitle.destroy();
    } else {
      const shownHeight = tableRows[shown - 1]!.bottom + 8 - bodyTop;
      tablePanel.fillStyle(surface.ink.hex, 1).fillRect(sideX, bodyTop, sideWidth, shownHeight);
      tablePanel.lineStyle(4, surface.paper.hex, 1).strokeRect(sideX, bodyTop, sideWidth, shownHeight);
    }
    // Two buttons sharing the last row (a phone held sideways) wrap their labels rather than shrink them.
    const paired = stack.back.width < sideWidth;
    actions.forEach((action, index) => {
      this.#button(
        action.primary ? "secondary" : "quiet",
        action.label,
        stack.actions[index]!,
        action.run,
        action.unavailable,
        action.stop,
        paired && index === actions.length - 1,
      );
    });
    this.#button(
      "quiet",
      t("gameOver.backToTitle"),
      stack.back,
      () => goToScreen(this, SCENES.title),
      undefined,
      undefined,
      paired,
    );
    this.#status = this.add
      .text(stack.status.x, stack.status.y, "", textStyle(typeRole.emphasis, surface.paper.hex))
      .setWordWrapWidth(sideWidth);
  }

  /**
   * Covers `panel` with a picture from `art/`, loading it first if this is its first showing. The picture is
   * drawn only by the `#draw` that finds it ready, so one that arrives late redraws rather than landing on top.
   * True when it drew, so a caller can layer over it only once there is something to layer over.
   */
  #drawOutcomeArt(picture: Picture, panel: Rect): boolean {
    if (!this.textures.exists(picture.key)) {
      if (this.#loadingArt.has(picture.key)) return false;
      this.#loadingArt.add(picture.key);
      ensurePictureLoaded(this, picture, () => this.#draw());
      return false;
    }
    const fit = coverFit(this.textures.get(picture.key).getSourceImage() as { width: number; height: number }, panel);
    this.add
      .image(panel.x + panel.width / 2, panel.y + panel.height / 2, picture.key)
      .setScale(fit.scale)
      .setCrop(fit.cropX, fit.cropY, fit.cropWidth, fit.cropHeight);
    return true;
  }

  /** Screens - Phone P11 (loss) / P17 (win). */
  #drawTall(
    model: GameOverModel,
    config: SessionConfig | null,
    width: number,
    height: number,
    /** Where the villain's card may start: below the news ribbon, which would otherwise cover its title bar. */
    cardTop = 10,
  ): number {
    this.cameras.main.setBackgroundColor(cssOf(surface.ink.hex));
    const accentHue =
      model.tone === "win" ? signal.caution.hex : model.tone === "tie" ? surface.paper.hex : accent.heroRed.hex;
    const pad = 16;

    // The art window across the top (P11 "Defeat art" / P17): this result's scene from `art/`, edge to edge;
    // or, when `art/` has none for it, the villain's card, whole.
    const bandHeight = Math.max(BAND_FLOOR, Math.round(Math.min(250, height * 0.3)) - this.#bandShrink);
    const band = this.add.graphics();
    band.fillStyle(surface.void.hex, 1).fillRect(0, 0, width, bandHeight);
    if (this.#shownArt) {
      if (this.#drawOutcomeArt(this.#shownArt, { x: 0, y: 0, width, height: bandHeight }))
        this.#drawCredit(0, bandHeight, width);
    } else {
      const { store } = appSession();
      const game = store.state.game!;
      const villain = game.cardPool[game.instances[model.villainInstanceId]?.cardId ?? ""];
      const key = cardArt(this).request(this, artFor(villain, faceOf(game, model.villainInstanceId)));
      const top = Math.min(cardTop, bandHeight - 80);
      drawArt(this, key, { x: pad, y: top, width: width - pad * 2, height: bandHeight - 10 - top }, { fit: "contain" });
    }
    band.fillStyle(accentHue, 1).fillRect(0, bandHeight, width, 3);

    paintDotGrid(this, { x: 0, y: bandHeight + 3, width, height: height - bandHeight - 3 }, "ink", dotGrid.onInk);

    let y = bandHeight + 3 + 18;
    const column = width - pad * 2;
    const kicker = label(this, pad, y, model.kicker, typeRole.label, accentHue, 1).setFontSize(10);
    y = kicker.y + kicker.height + 5;
    const headline = this.#display(
      pad,
      y,
      model.headline,
      Math.round(Math.min(50, width * 0.13)),
      surface.paper.hex,
      column,
    );
    y = headline.y + headline.height + 10;
    // A game a card's own text ended: that card and the few words on why, ahead of the round summary. The scan
    // opens Inspect, where the whole text is.
    if (model.cause) {
      const scan = model.finalBlow?.cardInstanceId
        ? this.#causeCard(model.finalBlow.cardInstanceId, { x: pad, y, width: 84, height: 60 })
        : null;
      const inset = scan ? scan.width + 10 : 0;
      const cause = this.add
        .text(pad + inset, y, model.cause, textStyle(typeRole.emphasis, surface.paper.hex))
        .setWordWrapWidth(column - inset);
      y = Math.max(cause.y + cause.height, scan ? scan.y + scan.height : 0) + 10;
    }
    const summary = this.add
      .text(pad, y, model.summary, textStyle(typeRole.body, surface.paper.hex, 0.8))
      .setWordWrapWidth(column);
    y = summary.y + summary.height + 12;

    const competitive = model.competitive ?? null;
    if (competitive) {
      // Civil War Competitive: the two teams' leader pictures and scans stand where the number boxes do.
      // Where the buttons will start, so a tall screen gives the columns the room above them.
      const buttonsTop = tallActionsLayout({
        pad,
        column,
        width,
        height,
        top: 0,
        actions: this.#actions(config).length,
      }).actions[0]?.y;
      const layout = competitiveTallLayout({
        x: pad,
        y,
        width: column,
        room: buttonsTop === undefined ? 0 : buttonsTop - 30 - y,
        cardCounts: [competitive.teams[0]!.heroes.length + 1, competitive.teams[1]!.heroes.length + 1],
      });
      const winnerShown = competitive.teams.some((team) => team.winner);
      competitive.teams.forEach((team, index) =>
        drawTeamColumn(this.#kit(), team, layout.columns[index]!, { winnerShown, displaySize: 15 }),
      );
      y = layout.bottom + 12;
    }

    const boxGap = 7;
    const boxWidth = (column - boxGap * 2) / 3;
    const boxHeight = 58;
    (competitive ? [] : model.quickStats).forEach((stat, index) => {
      const x = pad + index * (boxWidth + boxGap);
      const g = this.add.graphics();
      g.lineStyle(2.5, model.tone === "win" ? signal.caution.hex : surface.paper.hex, 1).strokeRect(
        x,
        y,
        boxWidth,
        boxHeight,
      );
      label(this, x + 9, y + 8, stat.label, typeRole.label, surface.paper.hex, ink.meta).setFontSize(8);
      this.#display(x + 9, y + 22, stat.value, 24, surface.paper.hex);
    });
    if (!competitive) y += boxHeight + 12;

    if (model.mvp) {
      const row = this.add.graphics();
      row.lineStyle(2.5, surface.paper.hex, 1).strokeRect(pad, y, column, 52);
      label(this, pad + 11, y + 10, t("gameOver.tableMvp"), typeRole.label, surface.paper.hex, ink.meta);
      this.add.text(
        pad + 11,
        y + 26,
        `${model.mvp.name} · ${model.mvp.detail}`,
        textStyle(typeRole.emphasis, surface.paper.hex),
      );
      this.add.text(pad + column - 11, y + 26, "★", textStyle(typeRole.stat, signal.caution.hex)).setOrigin(1, 0.3);
      y += 52 + 12;
    }

    // Actions at the thumb: the rematch in red, the rest beneath it.
    const actions = this.#actions(config);
    const stack = tallActionsLayout({
      pad,
      column,
      width,
      height,
      // The status line sits 18px above the first button, so it needs that much room under the content too.
      top: y + 18,
      actions: actions.length,
    });
    this.#status = this.add
      .text(stack.status.x, stack.status.y, "", textStyle(typeRole.emphasis, accent.heroRed.hex))
      .setWordWrapWidth(column);
    actions.forEach((action, index) => {
      this.#button(
        index === 0 ? "primary" : "secondary",
        action.label,
        stack.actions[index]!,
        action.run,
        action.unavailable,
        action.stop,
      );
    });
    this.#button("secondary", t("gameOver.backToTitle"), stack.back, () => goToScreen(this, SCENES.title));
    return stack.overflow;
  }

  /**
   * The scan of the card that ended the game, fitted whole into `slot` against its left edge, and a press target on
   * it: a tap, a hold or a right-click opens Inspect for that card, and it is a stop on the keyboard route. Returns
   * the rectangle the scan covers, or null while its picture has not arrived (the art cache redraws this screen when
   * it does), so the caller lays the words out around what is really there.
   */
  #causeCard(instanceId: InstanceId, slot: Rect, center = false): Rect | null {
    const game = appSession().store.state.game;
    const card = game?.cardPool[game.instances[instanceId]?.cardId ?? ""];
    if (!game || !card) return null;
    const key = cardArt(this).request(this, artFor(card, faceOf(game, instanceId)));
    const image = drawArt(this, key, slot, { fit: "contain" });
    if (!image) return null;
    const left = center ? slot.x + (slot.width - image.displayWidth) / 2 : slot.x;
    image.setPosition(left, slot.y);
    const rect: Rect = { x: left, y: slot.y, width: image.displayWidth, height: image.displayHeight };
    noteHoverCard(this, instanceId, rect);
    this.add.graphics().lineStyle(2, surface.paper.hex, 1).strokeRect(rect.x, rect.y, rect.width, rect.height);
    const open = (): void => {
      if (!this.scene.isActive(SCENES.inspect)) this.scene.launch(SCENES.inspect, { instanceId });
    };
    const zone = this.add
      .zone(rect.x, rect.y, rect.width, rect.height)
      .setOrigin(0, 0)
      .setInteractive({ useHandCursor: true });
    bindHoldTarget(this, zone, { key: `cause:${instanceId as string}`, onTap: open, onInspect: open });
    const stop = `cause:${this.#order.length}`;
    this.#order.push(stop);
    this.#stops.set(stop, { rect, activate: open });
    return rect;
  }

  /** The campaign screen's own pieces, lent to the competitive result's drawing (`game-over-competitive.ts`). */
  #kit(): CompetitiveKit {
    return {
      scene: this,
      display: (x, y, text, size, color, wrapWidth) => this.#display(x, y, text, size, color, wrapWidth),
      scan: (instanceId, slot, center) => this.#causeCard(instanceId, slot, center),
      picture: (picture, panel) => this.#drawOutcomeArt(picture, panel),
    };
  }

  /** The wrapped height of each beat's text at this panel width, measured on throwaway text. */
  #beatRowHeights(model: GameOverModel, panelWidth: number): readonly number[] {
    return model.beats.map((beat) => {
      const probe = this.add
        .text(0, 0, beat.text, textStyle(typeRole.body, surface.paper.hex, 0.85))
        .setFontSize(12)
        .setWordWrapWidth(panelWidth - 40 - 64);
      const height = probe.height;
      probe.destroy();
      return height;
    });
  }

  #beatsPanel(rect: Rect, model: GameOverModel): void {
    const g = this.add.graphics();
    g.fillStyle(surface.ink.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
    g.lineStyle(4, surface.paper.hex, 1).strokeRect(rect.x, rect.y, rect.width, rect.height);

    const heading = this.#display(rect.x + 20, rect.y + 18, model.beatsHeading, 22, surface.paper.hex);
    g.fillStyle(surface.paper.hex, 0.3).fillRect(
      heading.x + heading.width + 10,
      heading.y + heading.height / 2 - 1,
      rect.x + rect.width - 20 - (heading.x + heading.width + 10),
      3,
    );

    let y = heading.y + heading.height + 14;
    const textWidth = rect.width - 40 - 64;
    if (model.beats.length === 0) {
      this.add.text(rect.x + 20, y, t("gameOver.noTurningPoint"), textStyle(typeRole.body, surface.paper.hex, 0.7));
    }
    for (const beat of model.beats) {
      if (y > rect.y + rect.height - 50) break;
      this.#display(rect.x + 20, y - 3, `R${beat.round}`, 22, signal.caution.hex);
      const text = this.add
        .text(rect.x + 20 + 64, y, beat.text, textStyle(typeRole.body, surface.paper.hex, 0.85))
        .setFontSize(12)
        .setWordWrapWidth(textWidth);
      y += Math.max(26, text.height) + 12;
    }
    label(this, rect.x + 20, rect.y + rect.height - 26, t("gameOver.derived"), typeRole.label, surface.paper.hex, 0.5);
  }

  /**
   * The rematch actions. "Run it back" keeps the scenario and seats with a fresh
   * shuffle; "Same seed" replays the identical deal. "Watch replay" (issue #693) follows them, for every game.
   *
   * A **campaign** game (`config.campaign` set) replaces all of this: there is no rematch — the scenario belongs
   * to a campaign log that has to fold this result first — so the only action is "Continue the campaign ▸", which
   * finds the run this game came from and hands off to Aftermath. A standalone game's actions are unchanged.
   */
  #actions(config: SessionConfig | null): readonly {
    label: string;
    primary: boolean;
    run: () => void;
    unavailable: string | undefined;
    stop?: string;
  }[] {
    // Civil War Competitive: the result sheet can be opened again after it was closed (#883).
    const sheet =
      appSession().store.state.game?.outcome?.result === "teams"
        ? [
            {
              label: t("comp.over.reopen"),
              primary: false,
              run: () => {
                if (!this.scene.isActive(SCENES.competitiveOver)) this.scene.launch(SCENES.competitiveOver);
              },
              unavailable: undefined,
            },
          ]
        : [];
    const villains = this.#villainsOffered()
      ? [
          {
            label: t("gameOver.backToVillains"),
            primary: false,
            run: () => this.#backToVillains(),
            unavailable: undefined,
            stop: "villains",
          },
        ]
      : [];
    return [...this.#playActions(config), this.#replayAction(), ...sheet, ...villains];
  }

  /** "Back to villains" (#1521): a standalone game set up on Scenario select goes back there, not only to the title. */
  #villainsOffered(): boolean {
    const { game, config } = appSession().store.state;
    return backToVillainsOffered({
      hasGame: game !== null && config !== null,
      campaign: config?.campaign !== undefined,
      guided: appSession().guidedRun,
      inRoom: roomState().roomId !== null,
      seatUp: activeSeat() !== null,
    });
  }

  /** The villain list with a fresh New game draft, as the title's New game opens it. */
  #backToVillains(): void {
    if (this.#busy) return;
    goToScreen(this, SCENES.scenarioSelect, { draft: newGameDraft() } satisfies ScenarioSelectData);
  }

  #playActions(
    config: SessionConfig | null,
  ): readonly { label: string; primary: boolean; run: () => void; unavailable: string | undefined }[] {
    // A guest who played from a seat has no game of their own to run again (#881): the host decides what is next.
    if (activeSeat()) {
      return backToRoomOffered(roomState(), true)
        ? [{ label: t("gameOver.backToRoom"), primary: true, run: () => this.#backToRoom(), unavailable: undefined }]
        : [];
    }
    if (config?.campaign) {
      const campaign = config.campaign;
      return [
        {
          label: t("gameOver.continueCampaign"),
          primary: true,
          run: () => void this.#continueCampaign(campaign),
          unavailable: undefined,
        },
      ];
    }
    const missing = config ? undefined : t("gameOver.setupMissing");
    return rematchActionsOf(config).map((action) => ({
      label: action.label,
      primary: action.primary,
      run: () => config && void this.#rematch(rematchConfigOf(config, action.kind, rollSeed(), cardsRandomizer)),
      unavailable: missing,
    }));
  }

  /**
   * "Watch replay": the game just played, from the live host's own log rather than the save, whose last write (the
   * game-ending command) may not have landed yet.
   */
  #replayAction(): { label: string; primary: boolean; run: () => void; unavailable: string | undefined } {
    const { config, game } = appSession().store.state;
    return {
      label: t("gameOver.watchReplay"),
      primary: false,
      run: () => config && game && void this.#watchReplay(config, game.outcome ?? null, game.round),
      unavailable: config && game ? undefined : t("replay.error.missing"),
    };
  }

  /**
   * A seated guest leaves the finished game for the room's lobby (#1391): the seat is put away (its worker closes and the
   * device's own session comes back) while the room's connection and the guest's seats stay, then the lobby opens the
   * host's next game the normal way. Once only: the follow of the next game (`#followRoom`) uses it too.
   */
  #backToRoom(): void {
    if (this.#leaving) return;
    this.#leaving = true;
    leaveSeatGame();
    goToScreen(this, SCENES.roomLobby);
  }

  /**
   * A seated guest on the result follows the host into the next game as a guest in the lobby would: the room tells a new
   * admission id, and this moves to the lobby, which opens it. Nothing is listened to outside a seat game (single player
   * and watchers never subscribe).
   */
  #followRoom(): void {
    if (!activeSeat()) return;
    let finished = finishedGidOf(null, roomState());
    const off = onRoomState((state) => {
      finished = finishedGidOf(finished, state);
      if (followsNextGame(finished, state) && this.sys.isActive()) this.#backToRoom();
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, off);
  }

  async #watchReplay(config: SessionConfig, outcome: GameOutcome | null, round: number): Promise<void> {
    if (this.#busy) return;
    this.#busy = true;
    try {
      const { initialState, commands } = await appSession().store.save();
      const { cardPool: _pool, ...baseline } = initialState as GameState;
      const host = await openReplay({
        kind: "log",
        log: { config, initialState: baseline, commands, createdAt: Date.now(), outcome, round },
      });
      if (!this.sys.isActive()) return host.dispose();
      await introReplay(this, host, SCENES.gameOver);
    } catch (cause) {
      this.#status?.setText(t(replayErrorKey(cause)));
    } finally {
      this.#busy = false;
    }
  }

  /**
   * "Continue the campaign ▸": the campaign this game belongs to is found by `campaignId` + `nodeId`
   * (`CampaignService.recordForGame`), never by re-deriving it from `GameState` — the same "ask the store of
   * record, don't reimplement" rule everything else here follows. A run that can't be found (abandoned, storage
   * cleared) shows why instead of silently doing nothing.
   */
  async #continueCampaign(campaign: NonNullable<SessionConfig["campaign"]>): Promise<void> {
    if (this.#busy) return;
    this.#busy = true;
    const record = await campaignService().recordForGame(campaign);
    this.#busy = false;
    if (!record) {
      this.#status?.setText(t("gameOver.campaignMissing"));
      return;
    }
    const result = appSession().store.state.game?.outcome?.result;
    const target = aftermathTargetOf(record, campaign.nodeId, result);
    goToScreen(this, target.key, target.data);
  }

  async #rematch(config: SessionConfig): Promise<void> {
    if (this.#busy) return;
    this.#busy = true;
    const { store } = appSession();
    // "Run it back"/"Same seed" starts a plain new game, never a guided run — clears a still-set flag from an
    // earlier tutorial the player left running rather than stopping outright (`session.ts`'s own `guidedRun` doc
    // comment: "not cleared automatically by starting a fresh non-guided game afterward" was this method's own
    // TODO).
    appSession().guidedRun = false;
    appSession().guidedRunKind = undefined;
    setGuideRunLevelOverride(null);
    // False: a newer open took the session first, so the game on it is not this rematch (#1106 review): Rematch works again.
    if (!(await store.start(config))) {
      this.#busy = false;
      return;
    }
    if (store.state.status === "failed") {
      this.#busy = false;
      this.#status?.setText(store.state.error ?? t("gameOver.rematchFailed"));
      return;
    }
    // A rematch is a new game, so it opens where every new game does: the setup deal & mulligan screen, which hands
    // off to the Board itself once setup is over (`TableSetupScene`'s own hand-off). Going straight to the Board
    // skipped it — the deal was never shown, and the mulligan fell to the Board's generic choice sheet, which let
    // only one card be picked. Reported from play.
    goToScreen(this, SCENES.setupDeal);
  }

  /** Bangers display text, uppercased the way the type role asks, wrapped when a width is given. */
  #display(
    x: number,
    y: number,
    text: string,
    size: number,
    color: number,
    wrapWidth?: number,
  ): Phaser.GameObjects.Text {
    const object = this.add
      .text(x, y, caseOf(typeRole.screenTitle, text), {
        ...textStyle(typeRole.screenTitle, color),
        fontSize: `${size}px`,
      })
      .setLetterSpacing(Math.max(1, Math.round(size * 0.03)))
      .setLineSpacing(-Math.round(size * 0.14));
    if (wrapWidth) object.setWordWrapWidth(wrapWidth);
    return object;
  }

  #button(
    kind: "primary" | "secondary" | "quiet",
    text: string,
    rect: Rect,
    onClick: () => void,
    unavailable?: string,
    /** A named stop (e2e and focus find it by name); the button's place in the order otherwise. */
    stop?: string,
    /** Wrap a long label onto two lines instead of shrinking it (a half-width button). */
    wrap = false,
  ): void {
    const key = stop ?? `button:${this.#order.length}`;
    this.#order.push(key);
    // Enter on an unavailable action does what a tap on it does: nothing.
    this.#stops.set(key, { rect, activate: () => (unavailable === undefined ? onClick() : undefined) });
    this.#buttons.push(
      new McButton(this, {
        kind,
        label: text,
        type: kind === "primary" ? typeRole.barTitle : typeRole.menuButton,
        rect,
        onClick,
        enabled: unavailable === undefined,
        ...(unavailable ? { reason: unavailable } : {}),
        ...(wrap ? { wrap, wrapFit: true } : {}),
      }),
    );
  }
}
