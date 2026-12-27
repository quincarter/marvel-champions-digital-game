/**
 * How the table comes in: the two sides slide in from their own edges and stop, then each one's cards follow from the
 * same way, the schemes drop between them and the hand comes up.
 */
import type Phaser from "phaser";
import type { BoardLayout } from "../../view/layout.js";
import type { TablePart, TableParts } from "../table-layout.js";

export interface Move {
  readonly part: TablePart;
  /** Where it starts, in pixels from its place. */
  readonly dx: number;
  readonly dy: number;
  readonly startMs: number;
  readonly durationMs: number;
  /** The sides are solid from the first frame; the cards also fade in. */
  readonly fades: boolean;
}

const SIDES_MS = 500;
const CARDS_MS = 420;
/** The whole of it, skippable by any redraw. */
export const ENTRANCE_MS = 1400;

/** The order everything comes in. */
export function faceOffMoves({ sides, viewport }: Pick<BoardLayout, "sides" | "viewport">): readonly Move[] {
  if (!sides) return [];
  const side = (part: TablePart, dx: number): Move => ({
    part,
    dx,
    dy: 0,
    startMs: 0,
    durationMs: SIDES_MS,
    fades: false,
  });
  const cards = (part: TablePart, dx: number, dy: number, startMs: number): Move => ({
    part,
    dx,
    dy,
    startMs,
    durationMs: CARDS_MS,
    fades: true,
  });
  const fromLeft = -(sides.hero.rect.width + 24);
  const fromRight = sides.villain.rect.width + 24;
  const reach = Math.round(viewport.width * 0.12);
  return [
    side("me", fromLeft),
    side("basics", fromLeft),
    side("villain", fromRight),
    side("actionBar", fromRight),
    cards("threat", 0, -40, SIDES_MS),
    cards("enemies", reach, 0, SIDES_MS + 120),
    cards("encounter", reach, 0, SIDES_MS + 200),
    cards("playArea", -reach, 0, SIDES_MS + 240),
    cards("team", -reach, 0, SIDES_MS + 320),
    cards("hand", 0, 60, ENTRANCE_MS - CARDS_MS),
  ];
}

type Moved = Phaser.GameObjects.GameObject & { x: number; y: number; alpha: number };
const movable = (object: Phaser.GameObjects.GameObject): object is Moved =>
  "x" in object && "y" in object && "alpha" in object;

const easeOut = (t: number): number => 1 - (1 - t) ** 3;

export function enterFaceOff(scene: Phaser.Scene, layout: BoardLayout, parts: TableParts): () => void {
  const running = faceOffMoves(layout).flatMap((move) =>
    (parts.get(move.part) ?? [])
      .filter(movable)
      .map((object) => ({ move, object, x: object.x, y: object.y, alpha: object.alpha })),
  );
  const at = (ms: number): void => {
    for (const { move, object, x, y, alpha } of running) {
      if (!object.active) continue;
      const left = 1 - easeOut(Math.min(1, Math.max(0, (ms - move.startMs) / move.durationMs)));
      object.x = x + move.dx * left;
      object.y = y + move.dy * left;
      if (move.fades) object.alpha = alpha * (1 - left);
    }
  };
  at(0);
  const clock = scene.tweens.addCounter({
    from: 0,
    to: ENTRANCE_MS,
    duration: ENTRANCE_MS,
    onUpdate: (tween) => at(tween.getValue() ?? ENTRANCE_MS),
  });
  return () => {
    clock.remove();
    at(ENTRANCE_MS);
  };
}
