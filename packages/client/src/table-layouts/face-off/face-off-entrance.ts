/**
 * How the table comes in: the two sides slide in from their own edges and stop, then each one's cards follow from the
 * same way, the schemes drop between them and the hand comes up.
 */
import type Phaser from "phaser";
import { appSession } from "../../session.js";
import { animationSoundCueMs } from "../../view/animation-sounds.js";
import type { BoardLayout } from "../../view/layout.js";
import type { TableEntrance, TablePart, TableParts } from "../table-layout.js";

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
/** The whole of it, ended early by any press or redraw: about 1.4 s with the fade of the old table before it. */
export const ENTRANCE_MS = 1130;
/** How far past its place a side goes before it stops, as a share of the way it came. */
const OVERSHOOT = 0.015;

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
    cards("threat", 0, -40, SIDES_MS),
    cards("enemies", reach, 0, SIDES_MS + 60),
    cards("encounter", reach, 0, SIDES_MS + 100),
    cards("playArea", -reach, 0, SIDES_MS + 130),
    // On the field's far side from your cards, or under them.
    cards("myPiles", 0, 40, SIDES_MS + 180),
    cards("team", -reach, 0, SIDES_MS + 180),
    // Across the foot of an upright screen the bar is nobody's side.
    sides.villain.rect.y + sides.villain.rect.height >= viewport.height * 0.6
      ? side("actionBar", fromRight)
      : cards("actionBar", 0, 60, ENTRANCE_MS - CARDS_MS),
    cards("hand", 0, 60, ENTRANCE_MS - CARDS_MS),
  ];
}

const easeOut = (t: number): number => 1 - (1 - t) ** 3;

/** Past the place by a little, then back to it. */
const easeStop = (t: number): number =>
  t < 0.72 ? easeOut(t / 0.72) * (1 + OVERSHOOT) : 1 + OVERSHOOT * (1 - easeOut((t - 0.72) / 0.28));

type Field = "x" | "y" | "alpha";

/** One number of one object on its way in. */
interface Track {
  readonly object: Phaser.GameObjects.GameObject & Partial<Record<Field, number>>;
  readonly field: Field;
  readonly move: Move;
  readonly place: number;
  readonly from: number;
  /** What this last set it to: any other value there means something else moves it now, and it is let go. */
  set: number;
}

function tracksOf(move: Move, object: Track["object"]): Track[] {
  const track = (field: Field, from: (place: number) => number): Track[] => {
    const place = object[field];
    return place === undefined || from(place) === place
      ? []
      : [{ object, field, move, place, from: from(place), set: place }];
  };
  return [
    ...track("x", (x) => x + move.dx),
    ...track("y", (y) => y + move.dy),
    ...(move.fades ? track("alpha", () => 0) : []),
  ];
}

export function enterFaceOff(scene: Phaser.Scene, layout: BoardLayout, parts: TableParts): TableEntrance {
  let running = faceOffMoves(layout).flatMap((move) =>
    (parts.get(move.part) ?? []).flatMap((object) => tracksOf(move, object)),
  );
  // The sound's own stop meets the sides'. Cut short only when the way in is.
  let hush: (() => void) | null = null;
  const sound = (ms: number): void => {
    if (hush || ms < Math.max(0, SIDES_MS - animationSoundCueMs("sides-slide-in"))) return;
    hush = appSession().music?.playAnimationSound("sides-slide-in") ?? (() => {});
  };
  const at = (ms: number): void => {
    running = running.filter((track) => track.object.active && track.object[track.field] === track.set);
    for (const track of running) {
      const { move, place, from } = track;
      const done = (move.fades ? easeOut : easeStop)(Math.min(1, Math.max(0, (ms - move.startMs) / move.durationMs)));
      track.object[track.field] = done === 1 ? place : from + (place - from) * done;
      // Read back: alpha is stored coarser than it is set on some objects.
      track.set = track.object[track.field]!;
    }
  };
  // Rings and tokens point at cards that are still on their way, and move by themselves: out of sight until the end.
  const marks = (parts.get("marks") ?? []).filter(
    (object): object is Phaser.GameObjects.GameObject & { visible: boolean } => "visible" in object && !!object.visible,
  );
  for (const mark of marks) mark.visible = false;
  let over = false;
  const end = (): void => {
    for (const mark of marks.splice(0)) if (mark.active) mark.visible = true;
    clock.remove();
    if (!over) hush?.();
    at(ENTRANCE_MS);
    running = [];
  };
  at(0);
  sound(0);
  const clock = scene.tweens.addCounter({
    from: 0,
    to: ENTRANCE_MS,
    duration: ENTRANCE_MS,
    onUpdate: (tween) => {
      const ms = tween.getValue() ?? ENTRANCE_MS;
      sound(ms);
      at(ms);
    },
    onComplete: () => {
      over = true;
      end();
    },
  });
  return Object.assign(end, { durationMs: ENTRANCE_MS });
}
