/**
 * Draws a change of form and a card flying from or to a second deck (`view/loose-motion-special.ts` plans them). Each
 * piece is put up once a draw and placed from the plan's clock, as `motion.ts` does for the rest.
 */
import type { Slot } from "../card-lift.js";
import Phaser from "phaser";
import type { InstanceId, PlayerId } from "@mc/engine";
import { t } from "../../../i18n/translate.js";
import { surface, typeRole } from "../../../tokens.js";
import { cssOf, textStyle } from "../../../ui/theme.js";
import { fitText } from "../../../ui/widgets.js";
import { CARD_ASPECT, type Rect } from "../../../view/layout.js";
import { sideCardHeight } from "../../../view/loose-motion.js";
import { stopsAt } from "../../../view/loose-motion-curve.js";
import {
  jolt,
  WORD_MS,
  type FormStyle,
  type Place,
  type SpecialAct,
  type SpecialWord,
} from "../../../view/loose-motion-special.js";
import { clampedProgress, cubicBezier, lerp } from "../../../view/motion-math.js";
import { AT_REST, formPose } from "../../../view/side-picture.js";
import { poseSidePicture, type SidePicture } from "../side-picture.js";

/** What `motion.ts` lends this file. */
export interface SpecialDraw {
  readonly scene: Phaser.Scene;
  /** A card of its own, the size of `rect`'s card: its face before the command, after it, or a back. */
  card(id: InstanceId, rect: Rect, look: CardLook): Phaser.GameObjects.Container;
  add<T extends Phaser.GameObjects.GameObject>(object: T): T;
  /** The place a card has left: the card comes off the table while it is shown, and the mat shows. */
  slot(id: InstanceId, rect: Rect): Slot;
  place(run: (at: number) => void): void;
  /** The card's name as the player reads it, where it differs from the engine's. */
  name(id: InstanceId): string | null;
  rect(place: Place): Rect | null;
  /** A character drawn as a whole side of the table: its picture moves, not a card. Null for one that is a card. */
  side(id: InstanceId): {
    readonly picture: SidePicture | null;
    /** The side's outline on the table. */
    readonly shape?: readonly Point[];
    /** Where the character's own card stands on that side, whole and in sight; null for none, or one tucked under it. */
    readonly card: Rect | null;
  } | null;
  /** The strip of the screen the table has: what is held up over it stays inside. */
  readonly window: Rect;
  readonly phone: boolean;
  /** The seat the table is drawn for. */
  readonly seat: PlayerId | null;
  /** The cards lying on the table and in the hand round `middle`, the near ones first, which a heavy landing shakes. */
  near(middle: Point, but: InstanceId): readonly Jolted[];
  readonly still: boolean;
  /** The seat's stats and Change form as pieces that can each be swelled about its own middle, in order. */
  powers(): readonly ((size: number) => void)[];
}

export interface Jolted {
  readonly id: InstanceId;
  readonly rect: Rect;
  /** A card in the hand is moved itself, keeping its lean, in place of a copy: `lift` px up and `turn` degrees over. */
  readonly inHand?: (lift: number, turn: number) => void;
}

export type CardLook = "before" | "after" | "back";

type Point = { readonly x: number; readonly y: number };

const WORDS: Record<SpecialWord, "motion.word.giant" | "motion.word.tiny" | "motion.word.ninja" | "motion.word.labor"> =
  {
    giant: "motion.word.giant",
    tiny: "motion.word.tiny",
    ninja: "motion.word.ninja",
    laborDone: "motion.word.labor",
  };

const centerOf = (rect: Rect): Point => ({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });
/** The card that leaves `place`: all of it, or a card in the middle of a whole side. What it stands on is its own foot. */
const cardIn = (place: Rect): Rect => {
  const height = sideCardHeight(place);
  const width = height * CARD_ASPECT;
  if (height === place.height && width >= place.width - 1) return place;
  const middle = centerOf(place);
  return { x: middle.x - width / 2, y: middle.y - height / 2, width, height };
};
/** A card only passing from one pile to another, as drawn. */
const STRAIGHT = cubicBezier(0.4, 0, 0.3, 1);
const LANDING_MS = 300;
const LANDING_BUMP: readonly (readonly [number, number])[] = [
  [0, 1],
  [90, 1.12],
  [LANDING_MS, 1],
];
const isCard = (rect: Rect): boolean => Math.abs(rect.width / rect.height - CARD_ASPECT) < 0.08;
/** A copy of a card is never drawn smaller than it can be read on the way; lying on the table it is its place's size. */
export const toSize = (rect: Rect): number => (rect.width > rect.height ? 1 : Math.min(1, rect.height / 96));
/** A card that has just landed, `since` ms on: the copy of it lying in `rect` swells and settles. */
export function bumpResting(card: Phaser.GameObjects.Container, rect: Rect, since: number): void {
  card.setVisible(since >= 0 && since < LANDING_MS).setScale(toSize(rect) * stopsAt(since, LANDING_BUMP));
}
/** How a card held up comes to the middle and drops away from it. */
const RISE = cubicBezier(0.2, 0.8, 0.3, 1);
const DROP = cubicBezier(0.6, 0, 0.8, 0.4);
/** A card narrowing to its edge, and opening out from it. */
const CLOSE = cubicBezier(0.6, 0, 1, 0.6);
const span = (at: number, from: number, to: number): number => clampedProgress(at - from, Math.max(1, to - from));

export function drawSpecial(draw: SpecialDraw, act: SpecialAct): void {
  if (act.kind === "wash") return wash(draw, act);
  if (act.kind === "travel") return travel(draw, act);
  // A teammate's hero has only a tag here: nothing there turns over.
  if (act.playerId !== draw.seat) return;
  if (act.kind === "turn") return turn(draw, act);
  form(draw, act);
}

/** The table is let go before this card's own change begins: its old face stays up until then. */
function keepOldFace(draw: SpecialDraw, act: Extract<SpecialAct, { kind: "form" | "turn" }>, rect: Rect): void {
  if (act.tableAt >= act.start) return;
  // Under the empty places, so a blow the card is still finishing covers it.
  const old = draw.card(act.card, rect, "before").setDepth(899);
  draw.place((now) => old.setVisible(now >= act.tableAt && now < act.start));
}

/** The identity changes: on its card, or in the picture of its own side of the table. */
function form(draw: SpecialDraw, act: Extract<SpecialAct, { kind: "form" }>): void {
  const place = draw.rect({ kind: "card", id: act.card });
  if (!place) return;
  const side = draw.side(act.card);
  const rect = side ? cardIn(place) : place;
  if (side) {
    const { picture } = side;
    if (picture)
      draw.place((now) =>
        poseSidePicture(
          picture,
          draw.still
            ? { ...AT_REST, alpha: span(now, act.start, act.end) }
            : formPose(act.style, now - act.start, picture.region, picture.away),
        ),
      );
    // Their card stands on the picture, and turns over with it.
    if (side.card) changeCard(draw, act, side.card, side.card);
  } else changeCard(draw, act, place, rect);
  if (!draw.still) {
    around(draw, act, rect);
    swellPowers(draw, act);
  }
}

/** When the stats jump after the new face is up, how long each does and the next one follows. */
const POWERS = {
  after: 80,
  later: { flip: 210, energy: 370 } as Partial<Record<FormStyle, number>>,
  each: 340,
  next: 70,
};
const POWER_SIZE = 1.3;
const POWER_EASE = cubicBezier(0.2, 0.8, 0.3, 1);

function swellPowers(draw: SpecialDraw, act: Extract<SpecialAct, { kind: "form" }>): void {
  const from = act.turn + (POWERS.later[act.style] ?? POWERS.after);
  draw.powers().forEach((swell, index) => {
    const start = from + index * POWERS.next;
    draw.place((now) =>
      swell(
        stopsAt(POWER_EASE(span(now, start, start + POWERS.each)), [
          [0, 1],
          [0.4, POWER_SIZE],
          [1, 1],
        ]),
      ),
    );
  });
}

/** The card's place stands empty under its copy, which alone says which face it is on. */
function changeCard(draw: SpecialDraw, act: Extract<SpecialAct, { kind: "form" }>, place: Rect, rect: Rect): void {
  const rest = centerOf(place);
  if (draw.still) {
    const old = draw.card(act.card, rect, "before");
    draw.place((now) => old.setVisible(now < act.end).setAlpha(1 - span(now, act.start, act.end)));
    return;
  }
  keepOldFace(draw, act, rect);
  const slot = draw.slot(act.card, place).setVisible(false);
  const old = draw.card(act.card, rect, "before");
  const next = draw.card(act.card, rect, "after");
  const { style, start, turn: up, end } = act;
  const big = style === "grow" ? 1.5 : 1;
  const ghosts = style === "phase" ? [-1, 1].map(() => draw.card(act.card, rect, "after")) : [];
  /** A card scaled about its foot, as one that grows stands on the table. */
  const stand = (card: Phaser.GameObjects.Container, sx: number, sy: number, dx = 0, dy = 0): void => {
    card.setScale(sx, sy).setPosition(rest.x + dx, rest.y + (rect.height * (1 - sy)) / 2 + dy);
  };
  draw.place((now) => {
    const t = now - start;
    const on = now >= start && now < end;
    slot.setVisible(on);
    let showOld = on;
    let showNext = on;
    old.setAlpha(1);
    next.setAlpha(1);
    if (style === "grow") {
      showOld &&= t < 330;
      const shake = stopsAt(t, [
        [0, 0],
        [80, -4],
        [160, 5],
        [240, -5],
        [330, 0],
      ]);
      const small = stopsAt(t, [
        [0, 1],
        [160, 0.94],
        [330, 0.82],
      ]);
      stand(old, small, small, shake);
      showNext &&= t >= 300;
      const s = stopsAt(t, [
        [300, 0.5],
        [340, 0.6],
        [440, 0.85],
        [500, 0.78],
        [610, 1.15],
        [670, 1.05],
        [760, big],
        [860, big],
        [1000, 1],
      ]);
      stand(next, s, s);
    } else if (style === "shrink") {
      showOld &&= t < 560;
      const s = stopsAt(t, [
        [0, 1],
        [90, 1.06],
        [225, 0.5],
        [280, 0.58],
        [425, 0.2],
        [560, 0.07],
      ]);
      stand(old, s, s);
      showNext &&= t >= 560;
      const small = stopsAt(t, [
        [560, 0.07],
        [780, 0.1],
        [850, 0.08],
        [1000, 1],
      ]);
      const hop = stopsAt(t, [
        [560, 0],
        [640, -rect.height * 0.3],
        [720, 0],
        [780, -rect.height * 0.15],
        [850, 0],
      ]);
      stand(
        next,
        small,
        small,
        stopsAt(t, [
          [560, 0],
          [720, rect.width * 0.35],
          [850, 0],
        ]),
        hop,
      );
    } else if (style === "solid") {
      showOld &&= t < 260;
      stand(old, 1, 1);
      showNext &&= t >= 60;
      const s = stopsAt(t, [
        [60, 1.35],
        [420, 1.35],
        [620, 1],
      ]);
      stand(
        next,
        s,
        s,
        0,
        stopsAt(t, [
          [60, -60],
          [420, -60],
          [620, 0],
        ]),
      );
    } else if (style === "phase") {
      stand(old, 1, 1);
      showOld &&= t < 700;
      old.setAlpha(
        stopsAt(t, [
          [0, 1],
          [210, 0.45],
          [350, 0.6],
          [700, 0],
        ]),
      );
      stand(next, 1, 1);
      next.setAlpha(
        stopsAt(t, [
          [0, 0],
          [350, 0.35],
          [700, 0.2],
          [1000, 1],
        ]),
      );
      ghosts.forEach((ghost, i) => {
        const at = t - i * 120;
        const side = i === 0 ? -1 : 1;
        ghost
          .setVisible(on && at >= 0 && at < 900)
          .setAlpha(
            stopsAt(at, [
              [0, 0],
              [360, 0.5],
              [900, 0],
            ]),
          )
          .setPosition(
            rest.x +
              side *
                stopsAt(at, [
                  [0, 0],
                  [360, rect.width * 0.2],
                  [900, 0],
                ]),
            rest.y,
          );
      });
    } else {
      // Turning over: the old face narrows to its edge, lifted, and the new one opens from it and settles.
      showOld &&= t < up - start;
      const shut = CLOSE(clampedProgress(t, up - start));
      old.setScale(lerp(1, 0.02, shut), lerp(1, 1.1, shut)).setPosition(rest.x, rest.y - 14 * shut);
      showNext &&= t >= up - start;
      const open = RISE(span(t, up - start, end - start));
      next
        .setScale(
          stopsAt(open, [
            [0, 0.02],
            [0.6, 1.06],
            [1, 1],
          ]),
          stopsAt(open, [
            [0, 1.1],
            [0.6, 1.06],
            [1, 1],
          ]),
        )
        .setPosition(
          rest.x,
          rest.y -
            stopsAt(open, [
              [0, 14],
              [0.6, 14],
              [1, 0],
            ]),
        );
    }
    old.setVisible(showOld);
    next.setVisible(showNext);
  });
}

/** What a change of form does around the character: the rings, the cards that jump and the word. */
function around(draw: SpecialDraw, act: Extract<SpecialAct, { kind: "form" }>, rect: Rect): void {
  const { style } = act;
  const rest = centerOf(rect);
  const heavy = style === "grow" || style === "solid";
  if (style === "energy" && act.source !== null) glow(draw, act, rect);
  if (style === "grow" || style === "solid" || style === "shrink" || style === "phase")
    rings(draw, rect, act.turn, act.tint, heavy);
  if (heavy) jump(draw, act.card, rest, act.turn);
  if (act.word) {
    const words = typeof act.word === "string" ? t(WORDS[act.word]) : formName(draw, act, act.word.name);
    stampWord(draw, words, act.tint, { x: rest.x + rect.width * 0.35, y: rect.y + rect.height * 0.2 }, act.wordAt);
  }
}

/** The form card's name as a shout, or the name on the side a plain flip turned up. */
function formName(draw: SpecialDraw, act: Extract<SpecialAct, { kind: "form" }>, printed: string): string {
  const name = draw.name(act.source ?? act.card) || printed;
  return act.style === "flip" ? name : t("motion.word.named", { name });
}

/** A form card turns over in place. */
function turn(draw: SpecialDraw, act: Extract<SpecialAct, { kind: "turn" }>): void {
  const rect = draw.rect({ kind: "card", id: act.card });
  if (!rect) return;
  const rest = centerOf(rect);
  if (draw.still) {
    const old = draw.card(act.card, rect, "before");
    draw.place((now) => old.setVisible(now < act.end).setAlpha(1 - span(now, act.start, act.end)));
    return;
  }
  keepOldFace(draw, act, rect);
  const slot = draw.slot(act.card, rect).setVisible(false);
  const old = draw.card(act.card, rect, "before");
  const next = draw.card(act.card, rect, "after");
  draw.place((now) => {
    const on = now >= act.start && now < act.end;
    slot.setVisible(on);
    const shut = CLOSE(span(now, act.start, act.turn));
    old.setVisible(on && now < act.turn).setScale(lerp(1, 0.02, shut), lerp(1, 1.12, shut));
    const open = RISE(span(now, act.turn, act.end));
    next
      .setVisible(on && now >= act.turn)
      .setScale(
        stopsAt(open, [
          [0, 0.02],
          [0.5, 1.35],
          [0.7, 1.35],
          [1, 1],
        ]),
        stopsAt(open, [
          [0, 1.12],
          [0.5, 1.35],
          [0.7, 1.35],
          [1, 1],
        ]),
      )
      .setPosition(rest.x, rest.y);
  });
}

function travel(draw: SpecialDraw, act: Extract<SpecialAct, { kind: "travel" }>): void {
  const source = draw.rect(act.from);
  const goal = draw.rect(act.to);
  // A pile that is not on this screen (a teammate's) has no flight.
  if (!source && !goal) return;
  const from = source ?? goal!;
  const to = goal ?? source!;
  // A card leaving the table keeps the face it had there.
  const look: CardLook = act.face === "back" ? "back" : act.from.kind === "card" ? "before" : "after";
  if (draw.still) {
    const card = draw.card(act.card, to, look);
    draw.place((now) => card.setVisible(now < act.end).setAlpha(1 - span(now, act.start, act.end)));
    return;
  }
  const { width, height } = draw.scene.scale.gameSize;
  const tall = Math.round(Math.max(150, Math.min(300, height * 0.32, (width * 0.4) / CARD_ASPECT)));
  const big: Rect = {
    x: width / 2 - (tall * CARD_ASPECT) / 2,
    y: height * 0.46 - tall / 2,
    width: tall * CARD_ASPECT,
    height: tall,
  };
  const size = act.held ? big : { ...from, height: Math.max(96, from.height) };
  // A card on its way off the table is not also where it was.
  const gone = act.from.kind === "card" && act.from.id === act.card && source ? draw.slot(act.card, source) : null;
  gone?.setVisible(false);
  // A card still on its way is not yet where it is going.
  const slot =
    act.to.kind === "card" && act.to.id === act.card && goal ? draw.slot(act.card, goal).setVisible(false) : null;
  const card = draw.card(act.card, size, look);
  // A card turning over wears the other side until its edge is to the eye.
  const under: CardLook = act.face === "front" ? "back" : act.from.kind === "card" ? "before" : "after";
  const first = act.flip ? draw.card(act.card, size, under) : null;
  const small = (rect: Rect): number => Math.max(96 * 0.8, Math.min(rect.height, size.height)) / size.height;
  const rise = act.off + (act.land - act.off) * 0.3;
  const leave = act.off + (act.land - act.off) * 0.74;
  // A card let go onto the table before its own turn comes is not in its place yet.
  const emptyFrom = Math.min(act.tableAt, act.start);
  // It lands, and the card or deck it lies on gives a little; the copy that flew is gone.
  const resting = goal && isCard(goal) ? draw.card(act.card, goal, look === "back" ? "back" : "after") : null;
  draw.place((now) => {
    if (resting && goal) bumpResting(resting, goal, now - act.land);
    slot?.setVisible(now >= emptyFrom && now < act.land);
    gone?.setVisible(now >= act.start && now < Math.min(act.tableAt, act.land));
    let p: Point;
    let s: number;
    if (!act.held) {
      const go = STRAIGHT(span(now, act.off, act.land));
      const a = centerOf(from);
      const b = centerOf(to);
      p = { x: lerp(a.x, b.x, go), y: lerp(a.y, b.y, go) };
      s = lerp(1, small(to), go);
    } else if (now < leave) {
      const up = RISE(span(now, act.off, rise));
      const a = centerOf(from);
      const b = centerOf(big);
      p = { x: lerp(a.x, b.x, up), y: lerp(a.y, b.y, up) };
      s = lerp(small(from), 1, up);
    } else {
      const down = DROP(span(now, leave, act.land));
      const a = centerOf(big);
      const b = centerOf(to);
      p = { x: lerp(a.x, b.x, down), y: lerp(a.y, b.y, down) };
      s = lerp(1, small(to), down);
    }
    // With no card to give (a tile), the copy gives instead and fades into it.
    const bump = resting ? 1 : stopsAt(now - act.land, LANDING_BUMP);
    const on = now >= act.off && now < Math.min(act.end, resting ? act.land : act.land + 260);
    const alpha = resting ? 1 : 1 - span(now, act.land + 120, act.land + 260);
    const turned = !act.flip || now >= act.flip.at;
    const across = act.flip ? lerp(0.03, 1, clampedProgress(Math.abs(now - act.flip.at), act.flip.half)) : 1;
    for (const [face, up] of [
      [card, turned],
      [first, !turned],
    ] as const)
      face
        ?.setPosition(p.x, p.y)
        .setScale(s * bump * across, s * bump)
        .setVisible(on && up)
        .setAlpha(alpha);
  });
  if (act.word) stampWord(draw, t(WORDS[act.word.word]), act.word.tint, centerOf(to), act.word.at);
}

/** A starburst with a word in it, popping at `at`. */
export function stampWord(
  draw: SpecialDraw,
  words: string,
  tint: number,
  where: Point,
  at: number,
  still = false,
  big = false,
): void {
  const { scene, window } = draw;
  const screen = scene.scale.gameSize.width;
  const size = Math.round(
    big ? Math.max(36, Math.min(84, window.width * 0.06)) : Math.max(24, Math.min(52, screen * 0.032)),
  );
  const text = scene.add
    .text(0, 0, words, {
      ...textStyle(typeRole.stat, surface.paper.hex),
      fontSize: `${size}px`,
      stroke: cssOf(surface.ink.hex),
      strokeThickness: 5,
    })
    .setOrigin(0.5);
  fitText(text, window.width - size * 3, size);
  const rx = text.width / 2 + size * 0.9;
  const ry = size * 1.15;
  const points = Array.from({ length: 28 }, (_unused, i) => {
    const r = i % 2 === 0 ? 1 : 0.78;
    const a = (Math.PI * 2 * i) / 28;
    return new Phaser.Math.Vector2(Math.cos(a) * rx * r, Math.sin(a) * ry * r);
  });
  const star = scene.add.graphics();
  star.fillStyle(tint, 1).fillPoints(points, true);
  star.lineStyle(3, surface.ink.hex, 1).strokePoints(points, true, true);
  const x = Math.max(window.x + rx + 4, Math.min(window.x + window.width - rx - 4, where.x));
  const y = Math.max(window.y + ry + 4, ry + 56, Math.min(window.y + window.height - ry - 4, where.y));
  const box = draw.add(scene.add.container(x, y, [star, text]).setDepth(1000).setAngle(-5));
  draw.place((now) => {
    const t = now - at;
    box.setVisible(t >= 0 && t < WORD_MS);
    // Reduced motion: it only fades.
    if (still) return void box.setAlpha(1 - span(t, 0, WORD_MS));
    box
      .setScale(
        stopsAt(t, [
          [0, 0.4],
          [160, 1.12],
          [260, 1],
          [820, 1],
          [1000, 1.12],
        ]),
      )
      .setAlpha(
        stopsAt(t, [
          [0, 0],
          [100, 1],
          [820, 1],
          [1000, 0],
        ]),
      );
  });
}

/** Rings spreading from a heavy landing, or closing in on a card that has turned see-through or small. */
function rings(draw: SpecialDraw, rect: Rect, at: number, tint: number, heavy: boolean): void {
  const g = draw.add(draw.scene.add.graphics().setDepth(908));
  const mid = centerOf(rect);
  const y = rect.y + rect.height * (heavy ? 0.85 : 0.5);
  const radius = rect.width * (heavy ? 1.3 : 0.8);
  draw.place((now) => {
    g.clear();
    for (let i = 0; i < (heavy ? 2 : 3); i++) {
      const p = (now - at - i * 110) / 540;
      if (p <= 0 || p >= 1) continue;
      const out = heavy ? lerp(0.2, 1.7, p) : lerp(1.3, 0.05, p);
      g.lineStyle(heavy ? 6 : 4, heavy ? surface.paper.hex : tint, heavy ? 1 - p : Math.sin(Math.PI * p));
      g.strokeEllipse(mid.x, y, radius * 2 * out, radius * (heavy ? 0.9 : 2) * out);
    }
  });
}

const EASE_OUT = cubicBezier(0, 0, 0.58, 1);
const JOLT_MS = 300;
const JOLT_DEGREES = 1.6;

/** Every card on the table hops, the near ones first. */
function jump(draw: SpecialDraw, but: InstanceId, from: Point, at: number): void {
  for (const { id, rect, inHand } of draw.near(from, but)) {
    const slot = inHand ? null : draw.slot(id, rect).setVisible(false);
    const card = inHand ? null : draw.card(id, rect, "after").setScale(toSize(rect));
    const rest = centerOf(rect);
    const { high, wait } = jolt(Math.hypot(rest.x - from.x, rest.y - from.y), draw.phone);
    const start = at + wait;
    let lifted = false;
    draw.place((now) => {
      const on = now > start && now < start + JOLT_MS;
      slot?.setVisible(on);
      const up = stopsAt(EASE_OUT(span(now, start, start + JOLT_MS)), [
        [0, 0],
        [0.35, 1],
        [1, 0],
      ]);
      const turn = up * (rest.x > from.x ? JOLT_DEGREES : -JOLT_DEGREES);
      // Only while it hops, and once more to set it down: otherwise the hand is closing's to move.
      if (on || lifted) inHand?.(up * high, turn);
      lifted = on;
      card
        ?.setVisible(on)
        .setPosition(rest.x, rest.y - up * high)
        .setAngle(turn);
    });
  }
}

/** A round wash of one color, `solid` at its middle for a burst of light and at its rim for a tint over the table. */
function washTexture(scene: Phaser.Scene, tint: number, solid: "middle" | "rim"): string {
  const key = `mc-wash-${solid}-${tint.toString(16)}`;
  if (scene.textures.exists(key)) return key;
  const size = 256;
  const canvas = scene.textures.createCanvas(key, size, size)!;
  const g = canvas.context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  const color = cssOf(tint);
  if (solid === "middle") {
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.35, `${color}cc`);
    g.addColorStop(0.7, `${color}66`);
    g.addColorStop(1, `${color}00`);
  } else {
    g.addColorStop(0, `${color}22`);
    g.addColorStop(1, `${color}ff`);
  }
  canvas.context.fillStyle = g;
  canvas.context.fillRect(0, 0, size, size);
  canvas.refresh();
  return key;
}

const GLOW = { from: 260, to: 1140 };
/** A form card's color flies to the hero and bursts over them. */
function glow(draw: SpecialDraw, act: Extract<SpecialAct, { kind: "form" }>, hero: Rect): void {
  const source = draw.rect({ kind: "card", id: act.source! }) ?? hero;
  const from = centerOf(source);
  const to = centerOf(hero);
  const size = hero.height * 2.4;
  const light = draw.add(
    draw.scene.add.image(from.x, from.y, washTexture(draw.scene, act.tint, "middle")).setDepth(915),
  );
  draw.place((now) => {
    const p = span(now, act.start + GLOW.from, act.start + GLOW.to);
    const left = stopsAt(p, [
      [0, 1],
      [0.4, 0.4],
      [0.65, 0],
    ]);
    const wide =
      size *
      stopsAt(p, [
        [0, 0.05],
        [0.4, 0.3],
        [0.65, 0.9],
        [1, 1.5],
      ]);
    light
      .setVisible(now >= act.start + GLOW.from && now < act.start + GLOW.to)
      .setPosition(lerp(to.x, from.x, left), lerp(to.y, from.y, left))
      .setDisplaySize(wide, wide)
      .setAlpha(
        stopsAt(p, [
          [0, 0],
          [0.4, 0.95],
          [0.65, 0.9],
          [1, 0],
        ]),
      );
  });
}

function wash(draw: SpecialDraw, act: Extract<SpecialAct, { kind: "wash" }>): void {
  const { width, height } = draw.scene.scale.gameSize;
  const { window } = draw;
  const light = draw.add(
    draw.scene.add
      .image(window.x + window.width / 2, window.y + window.height / 2, washTexture(draw.scene, act.tint, "rim"))
      .setDisplaySize(width * 2, height * 2)
      .setDepth(890),
  );
  const flash =
    act.flash === null ? null : draw.add(draw.scene.add.rectangle(0, 0, width, height, surface.paper.hex).setOrigin(0));
  flash?.setDepth(891);
  draw.place((now) => {
    const p = span(now, act.start, act.end);
    light.setVisible(now >= act.start && now < act.end);
    light.setAlpha(
      stopsAt(p, [
        [0, 0],
        [0.3, 0.6],
        [0.6, 0.5],
        [1, 0],
      ]),
    );
    if (!flash) return;
    const t = now - act.flash!;
    flash.setVisible(t >= 0 && t < 180).setAlpha(
      stopsAt(t, [
        [0, 0],
        [30, 0.25],
        [80, 0.04],
        [110, 0.18],
        [180, 0],
      ]),
    );
  });
}
