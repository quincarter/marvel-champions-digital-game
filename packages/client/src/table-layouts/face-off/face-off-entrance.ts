/**
 * How the table comes in: the two sides slide in from their own edges, each a little past its place and back; then the
 * cards arrive one by one from both sides, and the names, health bars and buttons fade in where they stand.
 */
import type Phaser from "phaser";
import { landingSound } from "../../audio/landing-sound.js";
import { SIDE_ART, slideKeyOf } from "../../scenes/board/slide-tag.js";
import type { BoardLayout } from "../../view/layout.js";
import { bezier } from "../../view/setup-timeline.js";
import { cardGroups } from "../card-groups.js";
import type { PeekedTable, TableEntrance, TablePart, TableParts } from "../table-layout.js";

export interface Move {
  readonly part: TablePart;
  /** A side of the table, cards arriving one by one, or what only fades in. */
  readonly kind: "side" | "cards" | "fade";
  /** Where a side starts, in pixels from its place. */
  readonly dx: number;
  readonly startMs: number;
  readonly durationMs: number;
}

const SIDES_MS = 460;
/** When the sides have stopped and the writing on them comes up. */
const FADE = { startMs: 450, durationMs: 240 } as const;
/** The cards: the first's start, each one's time, the gap between two and how far to its own side it sets out. */
export const CARDS = { startMs: 330, durationMs: 300, step: 22, reach: 60 } as const;
/** The whole of it, ended early by any press or redraw: under 1.5 s with the fade of the old table before it. */
export const ENTRANCE_MS = 1130;
/** How far past its place a side goes before it stops, as a share of its width. */
const OVERSHOOT = 0.015;
/** Card by card, in this order. */
const CARD_PARTS: readonly TablePart[] = ["threat", "encounter", "enemies", "playArea", "team", "myPiles", "hand"];

/** The order everything comes in. */
export function faceOffMoves({ sides }: Pick<BoardLayout, "sides">): readonly Move[] {
  if (!sides) return [];
  const side = (part: TablePart, dx: number): Move => ({ part, kind: "side", dx, startMs: 0, durationMs: SIDES_MS });
  return [
    side("me", -sides.hero.rect.width * (1 + 0.05)),
    side("villain", sides.villain.rect.width * (1 + 0.05)),
    ...CARD_PARTS.map((part): Move => ({
      part,
      kind: "cards",
      dx: 0,
      startMs: CARDS.startMs,
      durationMs: CARDS.durationMs,
    })),
    { part: "basics", kind: "fade", dx: 0, ...FADE },
    { part: "actionBar", kind: "fade", dx: 0, ...FADE },
  ];
}

const soft = (t: number): number => bezier(0.2, 0.8, 0.3, 1, t);

/** Past the place by a little, then back to it: eased over the whole move, with straight steps between. */
const easeStop = (t: number): number => {
  const past = 1 + OVERSHOOT / 1.05;
  const share = soft(t);
  return share < 0.8 ? (share / 0.8) * past : past - (past - 1) * ((share - 0.8) / 0.2);
};

type Field = "x" | "y" | "alpha";

type Drawn = Phaser.GameObjects.GameObject & Partial<Record<Field, number>>;

/** One number of one object on its way in. */
interface Track {
  readonly object: Drawn;
  readonly field: Field;
  readonly startMs: number;
  readonly durationMs: number;
  readonly ease: (t: number) => number;
  readonly place: number;
  readonly from: number;
  /** What this last set it to: any other value there means something else moves it now, and it is let go. */
  set: number;
}

function track(
  object: Drawn,
  field: Field,
  from: (place: number) => number,
  time: Pick<Track, "startMs" | "durationMs" | "ease">,
): Track[] {
  const place = object[field];
  return place === undefined || from(place) === place
    ? []
    : [{ object, field, ...time, place, from: from(place), set: place }];
}

function tracksOf(layout: BoardLayout, parts: TableParts): Track[] {
  const moves = faceOffMoves(layout);
  const tracks: Track[] = [];
  const fade = (object: Drawn): void => {
    tracks.push(...track(object, "alpha", () => 0, { ...FADE, ease: soft }));
  };
  const slide = (object: Drawn, move: Move): void => {
    tracks.push(...track(object, "x", (x) => x + move.dx, { ...move, ease: easeStop }));
  };
  const cards: { objects: readonly Drawn[]; dx: number }[] = [];
  for (const move of moves) {
    const objects = (parts.get(move.part) ?? []) as Drawn[];
    if (move.kind === "fade") objects.forEach(fade);
    else if (move.kind === "side") {
      const art = objects.filter((object) => slideKeyOf(object) === SIDE_ART);
      // A side drawn without a painted ground of its own comes in as one.
      for (const object of objects)
        if (art.length === 0 || art.includes(object)) slide(object, move);
        else fade(object);
    } else
      for (const { objects: drawn, centre } of cardGroups(objects))
        cards.push({
          objects: drawn as Drawn[],
          // Each from the side of the table it lies on.
          dx: centre ? (centre.x < layout.viewport.width / 2 ? -CARDS.reach : CARDS.reach) : 0,
        });
  }
  const last = ENTRANCE_MS - CARDS.startMs - CARDS.durationMs;
  const step = Math.min(CARDS.step, last / Math.max(1, cards.length - 1));
  cards.forEach(({ objects, dx }, i) => {
    const time = { startMs: CARDS.startMs + i * step, durationMs: CARDS.durationMs, ease: soft };
    for (const object of objects) {
      // A tap zone never moves.
      if (object.type === "Zone") continue;
      tracks.push(...track(object, "x", (x) => x + dx, time), ...track(object, "alpha", () => 0, time));
    }
  });
  return tracks;
}

/** Plays `tracks` over `durationMs`; what comes back ends it at once with everything in place. */
function play(
  scene: Phaser.Scene,
  parts: TableParts,
  tracks: Track[],
  durationMs: number,
  sound?: ReturnType<typeof landingSound>,
): TableEntrance {
  let running = tracks;
  const at = (ms: number): void => {
    running = running.filter((track) => track.object.active && track.object[track.field] === track.set);
    for (const track of running) {
      const { startMs, durationMs, ease, place, from } = track;
      const t = Math.min(1, Math.max(0, (ms - startMs) / durationMs));
      const done = t === 1 ? 1 : ease(t);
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
  const end = (): void => {
    for (const mark of marks.splice(0)) if (mark.active) mark.visible = true;
    clock.remove();
    sound?.end();
    at(durationMs);
    running = [];
  };
  at(0);
  sound?.at(0);
  const clock = scene.tweens.addCounter({
    from: 0,
    to: durationMs,
    duration: durationMs,
    onUpdate: (tween) => {
      const ms = tween.getValue() ?? durationMs;
      sound?.at(ms);
      at(ms);
    },
    onComplete: end,
  });
  return Object.assign(end, { durationMs });
}

export function enterFaceOff(scene: Phaser.Scene, layout: BoardLayout, parts: TableParts): TableEntrance {
  return play(scene, parts, tracksOf(layout, parts), ENTRANCE_MS, landingSound("sides-slide-in", SIDES_MS));
}

/** A teammate's table: their side, cards and piles slide in a little from the right as they fade in. */
export const PEEK = { durationMs: 280, dx: 24, alpha: 0.3 } as const;
const PEEKED: readonly TablePart[] = ["me", "playArea", "myPiles", "hand"];

export function peekFaceOff({ scene, parts, picture }: PeekedTable): TableEntrance {
  // Theirs comes in on the table itself, with nothing over it.
  picture.style.display = "none";
  const time = { startMs: 0, durationMs: PEEK.durationMs, ease: soft };
  const tracks = PEEKED.flatMap((part) => (parts.get(part) ?? []) as Drawn[])
    // A tap zone never moves.
    .filter((object) => object.type !== "Zone")
    .flatMap((object) => [
      ...track(object, "x", (x) => x + PEEK.dx, time),
      ...track(object, "alpha", (alpha) => alpha * PEEK.alpha, time),
    ]);
  return play(scene, parts, tracks, PEEK.durationMs);
}
