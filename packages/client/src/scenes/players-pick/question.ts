/**
 * The pick of players as the decision's sheet runs it (#659): the question drawn on the hero cards (`stage.ts`), their
 * flight out, what a press does, the log the player keeps open, and the flight home (`return-flight.ts`). The sheet
 * (`scenes/choice.ts`) keeps the picks, the focus route and the sending, and hands them in as `PlayerQuestionHost`.
 */

import type { ShortcutId } from "../../view/input-shortcuts.js";
import { choiceSheetNoteOf } from "../../view/choice-sheet-notes.js";
import { PICKED } from "../../view/table-question.js";
import type { HandLift } from "../setup-table/held-hand.js";
import { choiceDock } from "../../view/choice-dock.js";
import { tableLogLine, choicePeekLabel } from "../../view/choice-peek.js";
import { seatPeekSlot, viewTableLabel } from "../../view/seat-peek.js";
import { declineLabelOf } from "../../view/trigger-window-context.js";
import type Phaser from "phaser";
import { type GameState, type InstanceId, type PendingChoice, type PlayerId } from "@mc/engine";
import { playerRowMinions } from "../../view/choice-player-minions.js";
import { gameDeps } from "../../content/game-deps.js";
import { surface } from "../../tokens.js";
import { McButton } from "../../ui/widgets.js";
import { cardArt } from "../../art/card-art.js";
import { characterPanel } from "../../view/board-model.js";
import type { Rect } from "../../view/layout.js";
import { formFactorFor } from "../../view/layout.js";
import { decisionLabel, inlinePressAnswers, inlineShownFor, type InlineShown } from "../../view/villain-walkthrough.js";
import { t, tPlural } from "../../i18n/translate.js";
import { optionPreventionsOf } from "../../view/choice-prevention.js";
import { choiceHeaderOf, promptTitleOf } from "../../view/choice-source.js";
import { choiceSourcePanelOf, type ChoiceSourcePanel } from "../../view/choice-source-panel.js";
import { drawSourceCardPanel } from "../../ui/source-card-panel.js";
import { playerName } from "../../view/names.js";
import { canDeclineChoice, choiceFocusKey, type ChoiceFocusTarget } from "../../view/choice-focus.js";
import { appSession } from "../../session.js";
import { choiceBackOutOf } from "../../view/choice-back-out.js";
import { roomUndoOffOf } from "../../view/room-strict.js";
import type { SessionState } from "../../store/session-store.js";
import { seatNoRewind } from "../../view/seat-context.js";
import type { VillainPhaseOverlay } from "../villain-phase.js";
import type { BoardScene } from "../board.js";
import { SCENES } from "../keys.js";
import { artOf } from "../../view/targeting-panel.js";
import { BACK_STOP, HELD_SOURCE_STOP, VIEW_STOP } from "../choice-stops.js";
import { AwayCards } from "./away.js";
import { drawPlayerStage, type PlayerStage } from "./stage.js";
import type { ReturningCard } from "./return-flight.js";
import {
  playerPickArea,
  playerPickConfirmLabel,
  playerPickDockCard,
  playerPickLayout,
  NARROW_CAPTION,
  playerPickOf,
  playerPickReturnOrder,
  playerPickWhy,
  playerPickHealthLine,
  playerPickLead,
  playerPickMoment,
  playerPickNarrationRoom,
  playerPickSentences,
  shortHeroNames,
  type PlayerPick,
} from "../../view/player-pick.js";
import { OverlayMotion } from "../../ui/transitions.js";

const sameSelection = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((id, index) => id === b[index]);

/** What the pick asks of the sheet it is asked in. */
export interface PlayerQuestionHost {
  readonly scene: Phaser.Scene;
  board(): BoardScene | null;
  session(): SessionState;
  motion(): OverlayMotion;
  choiceId(): string | null;
  selected(): readonly string[];
  hidden(): boolean;
  covered(): boolean;
  /** The decision the sheet's peek and log are about. */
  asking(key: string): void;
  peekingAt(): string | null;
  /** The sheet steps aside to its banner for a look past it: another seat's, or the log's. */
  stepAside(key: string, forLog: boolean, keptOpen: boolean): void;
  banner(game: GameState, title: string, width: number, height: number): void;
  setPeek(choiceKey: string): void;
  toggle(optionId: string, max: number): void;
  canCommit(choice: PendingChoice): boolean;
  confirm(): Promise<void>;
  decline(): Promise<void>;
  backOut(target: number): Promise<void>;
  chromeBarBottom(): number;
  drawLogLineTap(): void;
  inspectSource(source: ChoiceSourcePanel): void;
  heldSourceOf(game: GameState, source: ChoiceSourcePanel): HandLift["source"];
  button(made: McButton): void;
  hint(made: McButton, ids: readonly ShortcutId[]): void;
  focusRect(key: string, rect: Rect): void;
  tilePick(rect: Rect, optionId: string, tap: () => void): void;
  seatPick(rect: Rect, seat: number, slot: number | null, tap: () => void, focusKey: string): void;
  viewTable(stop: string, look: () => void): void;
  drawn(what: {
    readonly peek: () => void;
    readonly wayOut: number | null;
    readonly source: ChoiceSourcePanel | null;
  }): void;
  route(targets: readonly ChoiceFocusTarget[]): void;
  drawFocusRing(): void;
}

export class PlayerQuestion {
  readonly #host: PlayerQuestionHost;
  /** The players' question while it is up (`scenes/players-pick/stage.ts`). */
  #players: { readonly stage: PlayerStage; readonly cards: Omit<ReturningCard, "at" | "picked" | "stamp">[] } | null =
    null;
  /** When the cards set off, and from where, for as long as one question stands. */
  #flight: {
    readonly key: string;
    /** Set when the cards are first in sight: until then they have not left (the villain phase may still cover this). */
    startedAt: number | null;
    /** When they were first uncovered and waiting for their pictures. */
    askedAt?: number;
    readonly from: ReadonlyMap<InstanceId, Rect | null>;
    stamped: readonly string[];
    /** The cards have had a frame on screen: a seat looked at from then on is a look past them. */
    seen: boolean;
  } | null = null;
  readonly #away = new AwayCards();
  /** Every hero card lay in its place on the last frame posed. */
  #landed = false;
  #shown: InlineShown | null = null;
  /** Whether the table's log was open when the pick being asked came up: that one is the player's to keep. */
  #pickLog: { readonly key: string; kept: boolean } | null = null;
  /** Back on the cards' panel, for a key or the pad; null where the question offers none. */
  #back: (() => void) | null = null;

  constructor(host: PlayerQuestionHost) {
    this.#host = host;
  }

  /** A new launch or a new choice: choice ids come round again on Undo, so nothing is remembered of the last log. */
  reset(): void {
    this.#pickLog = null;
  }

  /** The sheet is drawn again: its objects are gone, and this draw says whether the cards are too. */
  drop(): void {
    this.#players = null;
  }

  /** The sheet is shut: the cards and their flight with it. */
  over(): void {
    this.end();
    this.#flight = null;
  }

  /** A frame of the sheet. Hidden under another screen the cards are not away from the table. */
  frame(covered: boolean, time: number): void {
    if (covered) return this.#away.release();
    this.show();
    this.pose(time);
  }

  /** The hero cards are what is asked just now. */
  up(): boolean {
    return this.#players !== null;
  }

  /** Every hero card lay in its place on the last frame posed. */
  landed(): boolean {
    return this.#players !== null && this.#landed;
  }

  /** BACK from a peek: whatever log is open now was looked past, and the pick does not step aside for it again. */
  logLookedPast(): void {
    if (this.#pickLog) this.#pickLog.kept = this.#host.board()?.tableLogOpen() === true;
  }

  /** Back on the cards' panel, pressed by a key or the pad. */
  back(): void {
    this.#back?.();
  }

  /** The hero cards are out of sight or still waiting to set off: nothing of them is picked, sent or read yet. */
  waiting(): boolean {
    return this.#players !== null && this.#flight?.startedAt === null;
  }

  /** The first frame the cards are on screen: a teammate's side looked at while they were not is left. */
  show(): void {
    const flight = this.#flight;
    if (!this.#players || !flight || flight.seen) return;
    flight.seen = true;
    if (appSession().store.state.peekSeat !== null) appSession().store.endSeatPeek();
  }

  /** The villain phase's panel steps off the table with the question, and comes back with it (#231). */
  setAside(choiceId: string | null): void {
    const scene = this.#host.scene;
    if (!scene.scene.isActive(SCENES.villainPhase)) return;
    (scene.scene.get(SCENES.villainPhase) as VillainPhaseOverlay).setPickAside(choiceId);
  }

  /** The cards go back to the table, with no flight: the question is over, or the table is to be looked at. */
  end(): void {
    this.#away.release();
    this.#players = null;
    this.#host.board()?.setLogUnderPick("asked", false);
  }

  draw(pick: PlayerPick, choice: PendingChoice, game: GameState, key: string, width: number, height: number): void {
    const scene = this.#host.scene;
    const board = this.#host.board()!;
    const session = this.#host.session();
    const deps = gameDeps();
    const header = choiceHeaderOf(game, choice, deps, promptTitleOf(choice.prompt, deps, choice, game));
    this.#host.asking(key);
    // A log the player already kept open hides under the cards, as under any sheet, and is there again after (#1514).
    if (this.#pickLog?.key !== key) this.#pickLog = { key, kept: board.tableLogOpen() };
    else if (!board.tableLogOpen()) this.#pickLog.kept = false;
    const kept = this.#pickLog.kept;
    const openedSince = board.tableLogOpen() && !kept;
    // Another seat looked at, or the log opened beside the table: the question steps aside, as it does from the table.
    // A pick not on screen yet does not step aside: there is nothing of it to look past.
    const lookedPast = session.peekSeat !== null && this.#flight?.key === key && this.#flight.seen;
    if (this.#host.peekingAt() !== key && !this.#host.hidden() && (openedSince || lookedPast)) {
      // Nothing was peeked first: BACK shuts a log opened just now, and leaves a kept one.
      this.#host.stepAside(key, openedSince, kept);
      // Not from inside this draw: the phase redraws this sheet as its dock goes.
      scene.time.delayedCall(0, () => void (this.#host.peekingAt() === key && this.setAside(choice.choiceId)));
    }
    if (this.#host.peekingAt() === key) {
      this.end();
      this.#flight = null;
      this.#host.banner(game, header.title, width, height);
      return;
    }

    // Before the places are read: the table is drawn again without the log's panel.
    board.setLogUnderPick("asked", true);
    const viewport: Rect = { x: 0, y: 0, width, height };
    const dock = choiceDock();
    const area = playerPickArea(viewport, dock);
    const line = tableLogLine();
    const top = Math.max(this.#host.chromeBarBottom(), board.titleBarBottom(), line ? line.y + line.height : 0) + 6;
    const layout = playerPickLayout({
      area,
      top,
      count: pick.options.length,
      narration: playerPickNarrationRoom(viewport),
    });
    const seats = pick.options.map((option) => {
      const player = game.players.find((each) => each.playerId === option.playerId)!;
      return { option, player, panel: characterPanel(game, player.identity.instanceId, deps) };
    });
    if (this.#flight?.key !== key) {
      const from = seats.map(({ panel }) => [panel.instanceId, board.drawnCard(panel.instanceId).rect] as const);
      // Cards still on their way home give way to the new question's own.
      scene.scene.stop(SCENES.playersPickReturn);
      this.#flight = { key, startedAt: null, from: new Map(from), stamped: this.#host.selected(), seen: false };
      this.#shown = null;
    } else if (!sameSelection(this.#flight.stamped, this.#host.selected())) {
      this.land();
    }
    const flight = this.#flight;
    this.#shown = inlineShownFor(this.#shown, key, Date.now());
    const answers = (): boolean =>
      !this.#host.motion().leaving && inlinePressAnswers(this.#shown, key, this.#host.choiceId(), Date.now());

    // Under everything here: the table takes no press, and neither does a panel docked at the foot, which it covers.
    const panels = board.villainDockRects();
    const under = area.width === viewport.width ? [panels?.panel, panels?.footer, dock].flatMap((r) => r ?? []) : [];
    const scrim = scene.add.graphics().fillStyle(surface.ink.hex, 0.55);
    scrim.fillRect(area.x, top - 6, area.width, height - top + 6);
    for (const rect of under) scrim.fillStyle(surface.ink.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
    scene.add
      .zone(area.x, top - 6, area.width, height - top + 6)
      .setOrigin(0, 0)
      .setInteractive();
    this.#host.drawLogLineTap();
    const source = choiceSourcePanelOf(game, choice, session.perspectiveId ?? choice.playerId, deps);
    const docked = playerPickDockCard(viewport, dock);
    if (docked && source) drawSourceCardPanel(scene, docked, source, () => this.#host.inspectSource(source));

    const nameOf = (id: PlayerId): string => playerName(game, id);
    const prevented = optionPreventionsOf(game, choice, deps);
    const short = shortHeroNames(pick.options.map((option) => nameOf(option.playerId)));
    const names = this.#host.selected().flatMap((id) => {
      const index = pick.options.findIndex((option) => option.optionId === id);
      return index < 0 ? [] : [short[index]!];
    });
    const lead = playerPickLead(pick, this.#host.selected().length);
    const whose = decisionLabel(choice, game, session.perspectiveId);
    const words = playerPickSentences([
      playerPickWhy(choice.prompt, source?.name ?? null, source?.rulesText ?? null),
      // An order's own line says who orders; the header's would say it twice.
      choice.prompt.kind === "orderPlayers" ? null : header.subtitle,
      choice.prompt.kind === "orderPlayers" || whose === t("decision.yours") ? null : whose,
      choice.soleDecider ? t("choice.peril") : null,
      choiceSheetNoteOf(game, choice, deps),
    ]);

    // Cards still waiting to set off take no press.
    const inspect = (optionId: string, instanceId: InstanceId): void => {
      if (this.waiting()) return;
      scene.scene.launch(SCENES.inspect, {
        instanceId,
        choice: {
          optionId,
          label: this.#host.selected().includes(optionId) ? t("choice.deselect") : t("choice.select"),
        },
      });
      scene.scene.bringToTop(SCENES.inspect);
    };
    const tap = (optionId: string): void => {
      if (!answers() || this.waiting()) return;
      // A press during the flight ends it and picks.
      flight.startedAt = -Infinity;
      this.#host.toggle(optionId, choice.maxSelections);
    };
    // The whole table (#231): this question steps aside to its banner, and the phase's panel goes with it.
    const aside = (): void => {
      this.#host.setPeek(key);
      this.setAside(choice.choiceId);
    };
    const look = (index: number): void => {
      if (!answers() || this.waiting()) return;
      // Aside first: a phase that has not stepped aside takes a look at another seat straight back.
      aside();
      appSession().store.peekAtSeat(seats[index]!.option.playerId);
    };

    const onStage = seats.map(({ option, player, panel }, index) => {
      const order = this.#host.selected().indexOf(option.optionId);
      const minions = playerRowMinions(game, { kind: "player", playerId: option.playerId });
      // A narrow card keeps the name and health: its side is on the card itself.
      const narrow = layout.places[index]!.name.width < NARROW_CAPTION;
      const form = narrow
        ? null
        : t(player.identity.form === "hero" ? "board.subtitle.hero" : "board.subtitle.alterEgo");
      return {
        optionId: option.optionId,
        identityId: panel.instanceId,
        art: panel.art,
        name: panel.name,
        nameLine: narrow
          ? short[index]!
          : option.playerId === session.perspectiveId
            ? `${nameOf(option.playerId)} · ${t("playerPick.you")}`
            : nameOf(option.playerId),
        health: playerPickHealthLine(player, form, panel.hp ? t("board.note.hp", panel.hp) : null),
        minions: minions.map((id) => ({ id, art: artOf(game, id) })),
        minionWords: minions.length > 0 ? tPlural("playerPick.minions", minions.length) : "",
        note: prevented.get(option.optionId)?.note ?? null,
        stamp: order < 0 ? null : pick.ordered ? String(order + 1) : PICKED,
        stamped: order >= 0 && !flight.stamped.includes(option.optionId),
        from: flight.from.get(panel.instanceId) ?? null,
        tap: () => tap(option.optionId),
        inspect: () => inspect(option.optionId, panel.instanceId),
      };
    });
    flight.stamped = [...this.#host.selected()];

    const decline = canDeclineChoice(choice)
      ? {
          label: declineLabelOf(game, choice),
          onClick: () => {
            if (!answers()) return;
            void this.#host.decline();
          },
        }
      : null;
    const wayOut = choiceBackOutOf({
      local: false,
      trail: session.commandTrail,
      choice,
      perspectiveId: session.perspectiveId,
      noRewind: roomUndoOffOf(session.config) || seatNoRewind(),
    });
    const back = wayOut
      ? {
          label: t(wayOut.nevermind ? "board.action.nevermind" : "choice.backOut"),
          onClick: () => void (answers() && this.#host.backOut(wayOut.target)),
        }
      : null;
    const formFactor = formFactorFor(width, height);
    const small = formFactor === "phone" || formFactor === "phoneLandscape";
    const asking = source ? this.#host.heldSourceOf(game, source) : null;
    const stage = drawPlayerStage(scene, {
      layout,
      viewport: area,
      players: onStage,
      title: header.title,
      lead,
      words,
      refused: session.error,
      caption: {
        // "Meanwhile..." is the villain's doing; on your own turn only what to do is said.
        lead: game.step.phase === "villain" ? t("playerPick.caption.lead") : null,
        words: t(pick.ordered ? "playerPick.caption.order" : "playerPick.caption.one"),
      },
      top,
      backRect: (rect) => this.#host.focusRect(choiceFocusKey({ kind: "option", optionId: BACK_STOP }), rect),
      answers: {
        // The picture alone: what the card says is in the panel's own sentence.
        source: asking && { ...asking, text: "" },
        confirm: {
          label: playerPickConfirmLabel(pick, names),
          enabled: this.#host.canCommit(choice),
          onClick: () => void (answers() && this.#host.confirm()),
        },
        decline,
        back,
        // Docked, the phase offers no HIDE of its own for this question: the peek is here at every size.
        peek:
          formFactor === "desktop" && !dock && !scene.scene.isActive(SCENES.villainPhase)
            ? null
            : { label: choicePeekLabel(small), onClick: () => void (answers() && aside()) },
        placed: (rects) => {
          if (rects.confirm) this.#host.focusRect(choiceFocusKey({ kind: "confirm" }), rects.confirm);
          if (rects.decline) this.#host.focusRect(choiceFocusKey({ kind: "decline" }), rects.decline);
        },
      },
      view: { label: viewTableLabel(), onClick: look },
      still: appSession().settings.reducedMotion,
      art: cardArt(scene),
      push: (button) => this.#host.button(button),
      hint: (button, ids) => this.#host.hint(button, ids),
    });
    this.#host.drawn({ peek: aside, wayOut: wayOut?.target ?? null, source });

    const stops = seats.map(({ option }) => [option.optionId, `${VIEW_STOP}${option.playerId}`] as const);
    this.#host.route([
      ...stops.map(([optionId]): ChoiceFocusTarget => ({ kind: "option", optionId })),
      ...stops.map(([, view]): ChoiceFocusTarget => ({ kind: "option", optionId: view })),
      ...(this.#host.canCommit(choice) ? [{ kind: "confirm" } as const] : []),
      ...(decline ? [{ kind: "decline" } as const] : []),
      ...(back ? [{ kind: "option", optionId: BACK_STOP } as const] : []),
      ...(source ? [{ kind: "option", optionId: HELD_SOURCE_STOP } as const] : []),
    ]);
    this.#back = back?.onClick ?? null;
    stops.forEach(([optionId, viewStop], index) => {
      const rect = stage.cards[index]!;
      this.#host.focusRect(choiceFocusKey({ kind: "option", optionId }), rect);
      this.#host.tilePick(rect, optionId, () => tap(optionId));
      const viewKey = choiceFocusKey({ kind: "option", optionId: viewStop });
      this.#host.focusRect(viewKey, stage.views[index]!);
      this.#host.viewTable(viewStop, () => look(index));
      const seat = game.players.findIndex((each) => each.playerId === seats[index]!.option.playerId);
      this.#host.seatPick(stage.views[index]!, seat, seatPeekSlot(seat), () => look(index), viewKey);
    });
    this.#players = {
      stage,
      cards: onStage.map((each) => ({
        identityId: each.identityId,
        art: each.art,
        name: each.name,
        home: each.from,
      })),
    };
    // A draw that follows an answer (another sheet's, or a refused one) takes input again, as every draw does.
    this.#host.motion().enter(scene, { scrim: [scrim], panels: [] });
    this.pose();
    this.#host.drawFocusRing();
  }

  /**
   * The flight's frame: the cards where they are by now, and their places on the table left bare. The flight only sets
   * off on a frame (`frame`): a sheet just launched has no clock of its own yet as it draws, and a flight counted from a
   * stale one would be over before it was seen.
   */
  pose(frame?: number): void {
    const scene = this.#host.scene;
    const players = this.#players;
    const board = this.#host.board();
    const flight = this.#flight;
    if (!players || !board || !flight || this.#host.motion().leaving) return;
    const placeNow = (id: InstanceId): Rect | null => board.drawnCard(id).rect;
    if (flight.startedAt === null && frame !== undefined) flight.askedAt ??= frame;
    // The band crossing the table finishes first, and each card's picture is in: none flies blank.
    const moment = playerPickMoment({
      covered: this.#host.covered(),
      boostSpotlight: scene.scene.isActive(SCENES.turnBoostSpotlight),
      waitedMs: frame === undefined || flight.askedAt === undefined ? 0 : frame - flight.askedAt,
      band: board.phaseBandShowing(),
      artReady: players.stage.artReady(),
      reducedMotion: appSession().settings.reducedMotion,
    });
    this.#landed = false;
    if (moment === "covered") return void players.stage.pose(0, placeNow);
    if (flight.startedAt === null) {
      if (frame === undefined || moment === "wait") return players.stage.wait();
      flight.startedAt = frame;
      this.#host.drawFocusRing();
    }
    this.keepAway();
    this.#landed = players.stage.pose((frame ?? scene.time.now) - flight.startedAt, placeNow);
  }

  /** A press while the cards are on their way lands them at once, and still does what it was pressed for. */
  land(): void {
    const flight = this.#flight;
    if (flight && flight.startedAt !== null && !this.#host.hidden()) flight.startedAt = -Infinity;
  }

  /** Runs after the table has drawn and before the screen is painted, so a table drawn again never shows one twice. */
  keepAway(): void {
    const board = this.#host.board();
    if (!this.#players || !board || this.#host.motion().leaving || this.#host.hidden()) return;
    // Not yet on their way: the table still draws them.
    if (this.#flight?.startedAt === null) return;
    this.#away.keep(
      board,
      this.#players.cards.map((card) => card.identityId),
    );
  }

  /**
   * The answer is sent: the picked cards pop, and fly home once it is accepted, in a scene that outlives this one. The
   * returned function says which way it went.
   */
  sendHome(selected: readonly string[]): ((accepted: boolean) => void) | null {
    const scene = this.#host.scene;
    const players = this.#players;
    const pending = this.#host.session().game?.pendingChoice;
    const pick = pending ? playerPickOf(pending) : null;
    if (!players || !pick || appSession().settings.reducedMotion) {
      this.end();
      return null;
    }
    const cards = playerPickReturnOrder(pick, selected).map((optionId): ReturningCard => {
      const index = pick.options.findIndex((option) => option.optionId === optionId);
      const order = selected.indexOf(optionId);
      return {
        ...players.cards[index]!,
        at: players.stage.cards[index]!,
        picked: order < 0 ? null : order,
        stamp: order < 0 ? null : pick.ordered ? String(order + 1) : PICKED,
      };
    });
    this.#players = null;
    this.#flight = null;
    // The cards here and the bare places stay until the copies are drawn: a scene launched starts a frame later.
    const takeOver = (): void => {
      players.stage.hideCards();
      this.#away.release();
    };
    let answer: (accepted: boolean) => void = () => {};
    const accepted = new Promise<boolean>((resolve) => (answer = resolve));
    // Told before the answer goes: the phase draws it at once, before the copies' scene has started.
    if (scene.scene.isActive(SCENES.villainPhase))
      (scene.scene.get(SCENES.villainPhase) as VillainPhaseOverlay).setPickFlying(true);
    this.#host.board()?.setLogUnderPick("flying", true);
    this.#host.board()?.setLogUnderPick("asked", false);
    scene.scene.launch(SCENES.playersPickReturn, { cards, accepted, takeOver });
    return answer;
  }
}
