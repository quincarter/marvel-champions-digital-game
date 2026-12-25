/**
 * The board's mount for a battle's story lines (#1681): words come from `view/battle-story-model.ts`, order and timing
 * from `view/story-bubble-model.ts`, drawing from `ui/story-bubble.ts`. It only reads the game; nothing is dispatched.
 *
 * Like every surface on the table it is rebuilt on each draw (`scenes/board/tip-mount.ts`'s header). What has been told
 * lives in a queue outside the scene, so leaving the Board and coming back neither repeats a line nor drops one.
 */
import type { SessionState } from "../../store/session-store.js";
import { appSession } from "../../session.js";
import { battleLinesFor, battleOpening, type BattleLine } from "../../view/battle-story-model.js";
import type { Rect } from "../../view/layout.js";
import { StoryQueue } from "../../view/story-bubble-model.js";
import { resumedGame } from "../../view/team-up-model.js";
import { faceOf } from "../../view/board-model.js";
import { drawStoryBubble, type DrawnStoryBubble } from "../../ui/story-bubble.js";
import type { BoardScene } from "../board.js";

const queue = new StoryQueue();
/** Where the line now up stands, so a redraw (or a return to the Board) does not move it. */
let held: { readonly id: string; readonly screen: string; readonly bounds: Rect } | null = null;

export class BoardStoryMount {
  readonly #scene: BoardScene;
  /** This frame's bubble, or null while nothing is up or something covers the table. */
  #drawn: { readonly line: BattleLine; readonly bubble: DrawnStoryBubble } | null = null;

  constructor(scene: BoardScene) {
    this.#scene = scene;
  }

  /** Call for each new command's state, never for a replay. */
  observe(state: SessionState): void {
    const game = state.game;
    const config = state.config;
    if (!game || !config) return;
    queue.observe({
      game: state.gameId ?? `${config.scenarioId}:${config.seed}`,
      version: state.version,
      isNew: state.resumedHistory.length === 0 && !resumedGame(state) && game.round <= 1,
      opening: () => battleOpening(game, config),
      lines: (told) => battleLinesFor(state.lastEvents, game, config, told),
    });
  }

  /** True while a line is up or waiting its turn: the tip's spot is taken. */
  get wantsSpot(): boolean {
    return queue.current !== null;
  }

  draw(
    viewport: Rect,
    tabbed: boolean,
    handRect: Rect,
    playAreaRect: Rect | null,
    keepClear: readonly Rect[],
    cards: readonly Rect[],
    covered: boolean,
  ): void {
    this.#drawn = null;
    const line = queue.current;
    const game = appSession().store.state.game;
    if (!line || !game || covered) return;
    const screen = `${viewport.width}x${viewport.height}`;
    // The villain as they stand now; a hero is always shown as the hero, whatever form they are in.
    const villain = line.voice === "villain" ? game.activeVillainId : null;
    const bubble = drawStoryBubble(this.#scene, {
      line,
      speakerCard: line.speaker ? game.cardPool[line.speaker.cardId as string] : undefined,
      speakerFace: villain ? faceOf(game, villain) : { kind: "hero" },
      viewport,
      tabbed,
      handRect,
      playAreaRect,
      keepClear,
      cards,
      held: held?.id === line.id && held.screen === screen ? held.bounds : null,
      onDismiss: () => this.#dismiss(),
    });
    held = { id: line.id, screen, bounds: bubble.bounds };
    this.#drawn = { line, bubble };
    bubble.pop(this.#popElapsed());
  }

  /** Call every frame: runs the pop and the reading time, and asks for a redraw when what should show changes. */
  tick(deltaMs: number, covered: boolean): void {
    queue.tick(deltaMs, covered, appSession().settings.reducedMotion);
    const due = covered ? null : queue.current;
    if ((due?.id ?? null) !== (this.#drawn?.line.id ?? null)) this.#scene.requestGuideRedraw();
    else this.#drawn?.bubble.pop(this.#popElapsed());
  }

  /** Whether Escape or B would close a line here. */
  escapeActs(): boolean {
    return this.#drawn !== null;
  }

  handleEscape(): boolean {
    if (!this.#drawn) return false;
    this.#dismiss();
    return true;
  }

  /** Headless click-through hook only. */
  debug(): { readonly id: string; readonly rects: readonly Rect[] } | null {
    return this.#drawn ? { id: this.#drawn.line.id, rects: this.#drawn.bubble.rects } : null;
  }

  #popElapsed(): number {
    return appSession().settings.reducedMotion ? Number.POSITIVE_INFINITY : queue.elapsed;
  }

  #dismiss(): void {
    queue.dismiss();
    this.#scene.requestGuideRedraw();
  }
}
