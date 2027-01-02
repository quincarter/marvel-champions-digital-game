/**
 * Draws what a campaign box's cards did (`view/loose-campaign-motion.ts` plans it). Put up once a draw and placed from
 * the plan's clock, as the rest of `motion.ts` is.
 */
import Phaser from "phaser";
import type { InstanceId, PlayerId } from "@mc/engine";
import { t } from "../../../i18n/translate.js";
import { accent, signal, status, surface } from "../../../tokens.js";
import { CARD_ASPECT, type Rect } from "../../../view/layout.js";
import type { CampaignAct } from "../../../view/loose-campaign-motion.js";
import type { CampaignWord } from "../../../view/loose-campaign-table.js";
import { stopsAt } from "../../../view/loose-motion-curve.js";
import { clampedProgress, cubicBezier, easeBoth, lerp } from "../../../view/motion-math.js";
import { bumpResting, stampWord, toSize, type SpecialDraw } from "./motion-special.js";

/** What `motion.ts` lends this file, over what it lends `motion-special.ts`. */
export interface CampaignDraw extends SpecialDraw {
  /** When the table shows the new state: nothing that stands for the old one lies over it before then. */
  readonly from: number;
  /** A card's picture as a round token with a gold ring. */
  disc(id: InstanceId, radius: number): Phaser.GameObjects.Container;
  /** Where a card stood as the command landed. */
  was(id: InstanceId): Rect | null;
  /** Where it lies on the table now; null while it has no place there. */
  now(id: InstanceId): Rect | null;
  /** A pile's box: the encounter deck or its discard, or the seat's deck. */
  pileBox(
    pile: "encounterDeck" | "encounterDiscard" | "scenarioDeck" | "deck" | { readonly dealtTo: PlayerId },
  ): Rect | null;
}

type Point = { readonly x: number; readonly y: number };

const GOLD = 0xd9a21a;
const GLOW_GOLD = 0xffd24a;

/** The table may still show a card on its way off it: its place stands empty while the copy is up. */
function emptied(draw: CampaignDraw, id: InstanceId, start: number, end: number): void {
  const rect = draw.now(id);
  if (!rect || draw.still) return;
  const gap = draw.slot(id, rect).setVisible(false);
  draw.place((now) => gap.setVisible(now >= start && now < end));
}

const WORDS: Record<
  CampaignWord,
  { readonly key: Parameters<typeof t>[0]; readonly tint: number; readonly tilt?: number }
> = {
  free: { key: "motion.word.free", tint: signal.heal.hex },
  captured: { key: "motion.word.captured", tint: 0x5a4a86 },
  myTurn: { key: "motion.word.myTurn", tint: accent.heroRed.hex },
  dong: { key: "motion.word.dong", tint: GOLD },
  click: { key: "motion.word.click", tint: 0x4a4a55 },
  up: { key: "motion.word.up", tint: signal.heal.hex },
  down: { key: "motion.word.down", tint: signal.cost.hex },
  enthralled: { key: "motion.word.enthralled", tint: 0x2f9e3f },
  teamUp: { key: "motion.word.teamUp", tint: signal.heal.hex },
  confused: { key: "motion.word.confused", tint: 0x7a1f8a },
  stunned: { key: "motion.word.stunned", tint: status.stunned.hex },
  tough: { key: "motion.word.tough", tint: 0x8a6a1c },
  weakened: { key: "motion.word.weakened", tint: status.weakened.hex },
  empowered: { key: "motion.word.empowered", tint: 0x6a6280 },
};

const centerOf = (rect: Rect): Point => ({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });
const between = (a: Point, b: Point, p: number): Point => ({ x: lerp(a.x, b.x, p), y: lerp(a.y, b.y, p) });
/** How a card held up comes to the middle and drops away from it, as shares of its whole way. */
const HELD = { up: 0.3, leave: 0.74 };
const RISE = cubicBezier(0.2, 0.8, 0.3, 1);
const DROP = cubicBezier(0.6, 0, 0.8, 0.4);
/** A card out of a deck narrows to its edge and opens on its face. */
const TURN = { at: 0.21, half: 0.09 };
const WHEEL_EASE = cubicBezier(0.2, 0.6, 0.3, 1);
const SWOOP = cubicBezier(0.5, 0, 0.6, 1);
const EASE_OUT = cubicBezier(0, 0, 0.58, 1);
const span = (at: number, from: number, to: number): number => clampedProgress(at - from, Math.max(1, to - from));
const isCard = (rect: Rect): boolean => Math.abs(rect.width / rect.height - CARD_ASPECT) < 0.08;

/** The middle of the table's own strip of the screen. */
const middle = (window: Rect): Point => ({ x: window.x + window.width / 2, y: window.y + window.height * 0.5 });

/** A card held up in the middle of the table. */
function held(draw: CampaignDraw): Rect {
  const { window } = draw;
  const at = middle(window);
  const tall = Math.round(Math.max(150, Math.min(300, window.height * 0.45, (window.width * 0.4) / CARD_ASPECT)));
  return {
    x: at.x - (tall * CARD_ASPECT) / 2,
    y: at.y - tall / 2,
    width: tall * CARD_ASPECT,
    height: tall,
  };
}

/** How small a copy of `big`'s height is at `rect`; a tag or a chip still shows a small card. */
const sized = (rect: Rect, big: Rect): number => Math.max(96 * 0.8, Math.min(rect.height, big.height)) / big.height;

/** The size a card lands at: its place's own, though that is taller than it was held. */
const landed = (rect: Rect, big: Rect): number => Math.max(96 * 0.8, rect.height) / big.height;

const fadeOut = (draw: CampaignDraw, card: Phaser.GameObjects.Container, start: number, end: number): void =>
  draw.place((now) => card.setVisible(now < end).setAlpha(1 - span(now, start, end)));

export function drawCampaign(draw: CampaignDraw, act: Exclude<CampaignAct, { kind: "wash" }>): void {
  switch (act.kind) {
    case "arrive":
      return arrive(draw, act);
    case "leave":
      return leave(draw, act);
    case "wheel":
      return wheel(draw, act);
    case "capture":
      return capture(draw, act);
    case "activate":
      return activate(draw, act);
    case "shot":
      return shot(draw, act);
    case "glow":
      return glow(draw, act);
    case "tick":
      return tick(draw, act);
    case "goesOff":
      return goesOff(draw, act);
    case "stamp":
      return stamp(draw, act);
    case "reface":
      return reface(draw, act);
    case "glide":
      return glide(draw, act);
  }
}

function arrive(draw: CampaignDraw, act: Extract<CampaignAct, { kind: "arrive" }>): void {
  const under = typeof act.from === "object" && "under" in act.from ? act.from.under : null;
  const dealtTo = typeof act.from === "object" && "dealtTo" in act.from ? act.from : null;
  const spun = act.from === "wheel";
  const source =
    act.from === "wheel"
      ? null
      : act.from === "encounterDeck" || act.from === "scenarioDeck"
        ? draw.pileBox(act.from)
        : dealtTo
          ? (draw.pileBox(dealtTo) ?? draw.pileBox("encounterDeck"))
          : act.from === "deck"
            ? draw.pileBox("deck")
            : (draw.was(act.card) ?? (under ? draw.was(under) : null));
  const goal = draw.now(act.card);
  const big = held(draw);
  if (draw.still) {
    if (goal) fadeOut(draw, draw.card(act.card, goal, "after"), act.start, act.end);
    return;
  }
  const low = middle(draw.window);
  // Out of the wheel it grows from where the wheel stood.
  const from = spun
    ? { x: low.x - big.width * 0.15, y: low.y - big.height * 0.15, width: big.width * 0.3, height: big.height * 0.3 }
    : (source ?? big);
  // Its place on the new table stands empty until it lands there.
  const gap = goal ? draw.slot(act.card, goal).setVisible(false) : null;
  const card = draw.card(act.card, big, "after");
  // Out of a deck it rises back up, and turns over on the way.
  const turns = act.from === "encounterDeck" || act.from === "scenarioDeck" || act.from === "deck" || dealtTo !== null;
  const back = turns ? draw.card(act.card, big, "back") : null;
  // Where it waits until its turn: the new table has already let go of it there.
  const waiting = !turns && source ? draw.card(act.card, source, "before") : null;
  // It lands, and the card it becomes gives a little; a tile or a strip entry takes the copy instead.
  const resting = goal && isCard(goal) ? draw.card(act.card, goal, "after") : null;
  const rise = act.start + (act.land - act.start) * HELD.up;
  const leaveAt = act.start + (act.land - act.start) * HELD.leave;
  draw.place((now) => {
    waiting?.setVisible(now >= draw.from && now < act.start);
    gap?.setVisible(now >= draw.from && now < act.land);
    let p: Point;
    let s: number;
    if (now < leaveAt || !goal) {
      const up = RISE(span(now, act.start, rise));
      p = between(centerOf(from), centerOf(big), up);
      s = lerp(spun ? from.height / big.height : sized(from, big), 1, up);
    } else {
      const down = DROP(span(now, leaveAt, act.land));
      p = between(centerOf(big), centerOf(goal), down);
      s = lerp(1, landed(goal, big), down);
    }
    if (resting && goal) bumpResting(resting, goal, now - act.land);
    const bump = resting
      ? 1
      : stopsAt(now - act.land, [
          [0, 1],
          [90, 1.12],
          [260, 1],
        ]);
    const on = now >= act.start && now < Math.min(act.end, resting ? act.land : goal ? act.land + 260 : act.end);
    const alpha = resting
      ? 1
      : goal
        ? 1 - span(now, act.land + 120, act.land + 260)
        : 1 - span(now, act.end - 260, act.end);
    const turned = span(now, act.start, act.land) - TURN.at;
    const across = turns ? lerp(0.03, 1, clampedProgress(Math.abs(turned), TURN.half)) : 1;
    const front = !turns || turned >= 0;
    card
      .setVisible(on && front)
      .setPosition(p.x, p.y)
      .setScale(s * bump * across, s * bump)
      .setAlpha(alpha);
    back
      ?.setVisible(on && !front)
      .setPosition(p.x, p.y)
      .setScale(s * across, s);
  });
}

/** A scheme lying on its side: a whole card still, which a copy of it looks like. */
const isSideways = (rect: Rect): boolean =>
  rect.width > rect.height && Math.abs(rect.height / rect.width - CARD_ASPECT) < 0.08;

/** When a captured ally is at its edge, turning its back, as shares of its way, and the holder's kick. */
const HELD_BACK = { at: 0.82, half: 0.08, kick: 300 };

function capture(draw: CampaignDraw, act: Extract<CampaignAct, { kind: "capture" }>): void {
  const from = draw.was(act.card);
  const goal = draw.now(act.on) ?? draw.was(act.on);
  if (!from || !goal || draw.still) return;
  const big = held(draw);
  // The new table may already show it in its holder's line; it is not there until it lands.
  const shown = draw.now(act.card);
  const gap = shown ? draw.slot(act.card, shown).setVisible(false) : null;
  const card = draw.card(act.card, big, "before");
  const back = act.facedown ? draw.card(act.card, big, "back") : null;
  const length = act.land - act.start;
  const small = Math.max(96 * 0.4, Math.min(goal.height, big.height) * 0.4) / big.height;
  draw.place((now) => {
    gap?.setVisible(now >= draw.from && now < act.land);
    const up = RISE(span(now, act.start, act.start + length * HELD.up));
    const away = DROP(span(now, act.start + length * HELD.leave, act.land));
    let p = between(centerOf(from), centerOf(big), up);
    let s = lerp(sized(from, big), 1, up);
    if (away > 0) {
      p = between(centerOf(big), centerOf(goal), away);
      s = lerp(1, small, away);
    }
    const turned = span(now, act.start, act.land) - HELD_BACK.at;
    const across = back ? lerp(0.03, 1, clampedProgress(Math.abs(turned), HELD_BACK.half)) : 1;
    const on = now >= draw.from && now < act.land;
    for (const [face, showing] of [
      [card, !back || turned < 0],
      [back, turned >= 0],
    ] as const)
      face
        ?.setVisible(on && showing)
        .setPosition(p.x, p.y)
        .setScale(s * across, s);
  });
  // What holds it takes it with a kick.
  if (!isCard(goal) && !isSideways(goal)) return ring(draw, goal, act.land, act.land + HELD_BACK.kick, signal.cost.hex);
  const slot = draw.slot(act.on, goal).setVisible(false);
  const holder = draw.card(act.on, goal, "after");
  draw.place((now) => {
    const on = now >= act.land && now < act.land + HELD_BACK.kick;
    slot.setVisible(on);
    holder.setVisible(on).setScale(
      toSize(goal) *
        stopsAt(EASE_OUT(span(now, act.land, act.land + HELD_BACK.kick)), [
          [0, 1],
          [0.3, 1.12],
          [1, 1],
        ]),
    );
  });
}

/** How the next villain comes to the active place, and the old one into its own, as drawn (ms of the act). */
const ACTIVATE = { grow: 460, popFrom: 60, fade: 300 };

function activate(draw: CampaignDraw, act: Extract<CampaignAct, { kind: "activate" }>): void {
  if (draw.still) return;
  const to = draw.now(act.card);
  const from = draw.was(act.card);
  const side = draw.side(act.card);
  const tile = draw.now(act.old);
  const oldWas = draw.was(act.old);
  // Waiting its turn, the table shows who was where: both villains as they were.
  const waits = (now: number): boolean => now >= draw.from && now < act.start;
  if (side?.shape) {
    // Where each side has the whole of its half, the table comes up from dim to full strength, as drawn.
    const { width, height } = draw.scene.scale.gameSize;
    const veil = draw.add(draw.scene.add.graphics().setDepth(1500));
    veil.fillStyle(surface.ink.hex, 1).fillRect(0, 0, width, height);
    draw.place((now) =>
      veil
        .setVisible(now >= draw.from && now < act.start + ACTIVATE.fade)
        .setAlpha(0.4 * (1 - span(now, act.start, act.start + ACTIVATE.fade))),
    );
  } else if (to && from) {
    const gap = draw.slot(act.card, to).setVisible(false);
    const card = draw.card(act.card, to, "after");
    const a = centerOf(from);
    const b = centerOf(to);
    const before = draw.card(act.card, from, "before");
    const old = oldWas && isCard(oldWas) && tile ? draw.card(act.old, oldWas, "before") : null;
    draw.place((now) => {
      const on = now >= act.start && now < act.start + ACTIVATE.grow;
      const p = RISE(span(now, act.start, act.start + ACTIVATE.grow));
      const at = between(a, b, p);
      gap.setVisible(on || waits(now));
      before.setVisible(waits(now));
      old?.setVisible(waits(now));
      card
        .setVisible(on)
        .setPosition(at.x, at.y)
        .setScale(lerp(from.height / to.height, 1, p));
    });
  }
  // A villain beaten as it lost the counter has no place to settle into.
  if (!tile || !oldWas || !isCard(tile)) return;
  const gap = draw.slot(act.old, tile).setVisible(false);
  const old = draw.card(act.old, tile, "after");
  draw.place((now) => {
    // Waiting its turn, the old villain still stands in the large place, so the tile it goes to is left as it is.
    const on = now >= Math.max(draw.from, act.start) && now < act.end;
    const p = RISE(span(now, act.start + ACTIVATE.popFrom, act.end));
    gap.setVisible(on);
    old
      .setVisible(on)
      .setScale(lerp(1.6, 1, p))
      .setAlpha(p);
  });
}

function leave(draw: CampaignDraw, act: Extract<CampaignAct, { kind: "leave" }>): void {
  const from = draw.was(act.card);
  if (!from) return;
  const pile = draw.pileBox("encounterDiscard");
  emptied(draw, act.card, Math.max(act.start, draw.from), act.end);
  const card = draw.card(act.card, from, "before");
  if (draw.still) return fadeOut(draw, card, act.start, act.end);
  const goal = pile ? centerOf(pile) : { x: centerOf(from).x, y: from.y + from.height * 1.5 };
  draw.place((now) => {
    const p = easeBoth(span(now, act.start, act.end));
    const at = between(centerOf(from), goal, p);
    card
      .setVisible(now >= draw.from && now < act.end)
      .setPosition(at.x, at.y - Math.sin(Math.PI * p) * from.height * 0.25)
      .setScale(lerp(1, pile ? Math.min(1, pile.height / from.height) : 0.5, p))
      .setAngle(-8 * Math.sin(Math.PI * p))
      .setAlpha(pile ? 1 : 1 - p);
  });
}

/** The wheel's own picture in a gold ring, spinning down in the middle of the table. */
function wheel(draw: CampaignDraw, act: Extract<CampaignAct, { kind: "wheel" }>): void {
  if (draw.still) return;
  const { window } = draw;
  const radius = Math.round(Math.max(48, Math.min(window.width, window.height) * 0.22));
  const box = draw.disc(act.card, radius).setDepth(960);
  const at = middle(window);
  box.setPosition(at.x, at.y);
  draw.place((now) => {
    const p = WHEEL_EASE(span(now, act.start, act.end));
    box
      .setVisible(now >= act.start && now < act.end)
      .setAngle(
        stopsAt(p, [
          [0, 0],
          [0.3, 300],
          [0.85, 1080],
        ]),
      )
      .setScale(
        stopsAt(p, [
          [0, 0.2],
          [0.3, 1],
          [0.85, 1],
          [1, 1.2],
        ]),
      )
      .setAlpha(
        stopsAt(p, [
          [0, 0],
          [0.3, 1],
          [0.85, 1],
          [1, 0],
        ]),
      );
  });
}

/** A card's shot at its target: it swells, flies at it and fades past it. */
function shot(draw: CampaignDraw, act: Extract<CampaignAct, { kind: "shot" }>): void {
  const from = draw.was(act.card) ?? draw.now(act.card);
  const to = draw.now(act.target) ?? draw.was(act.target);
  if (!from || !to || draw.still) return;
  const tall = Math.max(from.height, draw.phone ? 90 : 150);
  const a = centerOf(from);
  const b = centerOf(to);
  const flying = { x: a.x - (tall * CARD_ASPECT) / 2, y: a.y - tall / 2, width: tall * CARD_ASPECT, height: tall };
  // The ship keeps its own tile, dim under the card that flies (milano strips).
  const card = draw.card(act.card, flying, "before").setDepth(940);
  draw.place((now) => {
    const p = SWOOP(span(now, act.start, act.end));
    // As shares of the way to what it shoots: it is past it as it fades.
    const along = (past: number): number =>
      stopsAt(p, [
        [0, 0],
        [0.25, 0],
        [0.7, 0.8],
        [1, past],
      ]);
    card
      .setVisible(now >= act.start && now < act.end)
      .setPosition(a.x + (b.x - a.x) * along(1.3), a.y + (b.y - a.y) * along(1.35))
      .setScale(
        stopsAt(p, [
          [0, 0.6],
          [0.25, 1.25],
          [0.7, 1.1],
          [1, 0.5],
        ]),
      )
      .setAngle(
        stopsAt(p, [
          [0, 0],
          [0.25, -6],
          [0.7, 8],
          [1, 14],
        ]),
      )
      .setAlpha(
        stopsAt(p, [
          [0, 1],
          [0.7, 1],
          [1, 0],
        ]),
      );
  });
}

/** A soft gold light round a card, up and gone. */
function glow(draw: CampaignDraw, act: Extract<CampaignAct, { kind: "glow" }>): void {
  const rect = draw.now(act.card);
  if (!rect || draw.still) return;
  const g = draw.add(draw.scene.add.graphics().setDepth(920));
  draw.place((now) => {
    g.clear();
    if (now < act.start || now >= act.end) return;
    const light = stopsAt(span(now, act.start, act.end), [
      [0, 0],
      [0.3, 1],
      [1, 0],
    ]);
    // Wider and fainter strokes over one another, as a shadow spreads.
    for (let spread = 4; spread <= 28; spread += 6) {
      g.lineStyle(8, GLOW_GOLD, (light * (34 - spread)) / 34).strokeRoundedRect(
        rect.x - spread,
        rect.y - spread,
        rect.width + 2 * spread,
        rect.height + 2 * spread,
        14,
      );
    }
  });
}

function ring(draw: CampaignDraw, rect: Rect, start: number, end: number, tint: number): void {
  const g = draw.add(draw.scene.add.graphics().setDepth(920));
  draw.place((now) => {
    g.clear();
    if (now < start || now >= end) return;
    const p = span(now, start, end);
    const grow = 4 + p * 14;
    g.lineStyle(6, tint, 1 - p).strokeRoundedRect(
      rect.x - grow,
      rect.y - grow,
      rect.width + 2 * grow,
      rect.height + 2 * grow,
      10,
    );
  });
}

function tick(draw: CampaignDraw, act: Extract<CampaignAct, { kind: "tick" }>): void {
  const rect = draw.now(act.card) ?? draw.was(act.card);
  if (!rect || draw.still) return;
  if (!act.bare) ring(draw, rect, act.start, act.end + 200, signal.cost.hex);
  // A card lying whole gives a kick; a tile or a strip entry only rings, a copy of it would not look like it.
  if (!isCard(rect)) return;
  const slot = draw.slot(act.card, rect).setVisible(false);
  const card = draw.card(act.card, rect, "after");
  draw.place((now) => {
    const on = now >= act.start && now < act.end;
    slot.setVisible(on);
    const grow = stopsAt(EASE_OUT(span(now, act.start, act.end)), [
      [0, 1],
      [0.3, 1.12],
      [1, 1],
    ]);
    card.setVisible(on).setScale(grow);
  });
}

function goesOff(draw: CampaignDraw, act: Extract<CampaignAct, { kind: "goesOff" }>): void {
  const from = draw.was(act.card);
  if (!from) return;
  if (draw.still) return fadeOut(draw, draw.card(act.card, from, "before"), act.start, act.end);
  const big = held(draw);
  const pile = draw.pileBox("encounterDiscard");
  emptied(draw, act.card, Math.max(act.start, draw.from), act.end);
  const card = draw.card(act.card, big, "before");
  const goal = pile ? centerOf(pile) : centerOf(big);
  const length = act.end - act.start;
  draw.place((now) => {
    const up = RISE(span(now, act.start, act.start + length * HELD.up));
    const away = DROP(span(now, act.start + length * HELD.leave, act.end));
    let p = between(centerOf(from), centerOf(big), up);
    let s = lerp(sized(from, big), 1, up);
    if (away > 0) {
      p = between(centerOf(big), goal, away);
      s = lerp(1, pile ? sized(pile, big) : 1.3, away);
    }
    card
      .setVisible(now >= act.start && now < act.end)
      .setPosition(p.x, p.y)
      .setScale(s)
      .setAlpha(pile ? 1 : 1 - away);
  });
}

function stamp(draw: CampaignDraw, act: Extract<CampaignAct, { kind: "stamp" }>): void {
  const { key, tint } = WORDS[act.word];
  const say = (where: Point): void =>
    stampWord(draw, t(key), act.tint ?? tint, where, act.start, draw.still, act.across);
  if (act.across) return say(middle(draw.window));
  const rect = draw.now(act.card) ?? draw.was(act.card);
  if (!rect) return;
  const where = { x: rect.x + rect.width / 2, y: rect.y + rect.height * 0.45 };
  const other = act.with ? draw.now(act.with) : null;
  say(other ? between(where, centerOf(other), 0.5) : where);
}

/** The card turns over where it lay, then glides to where its new face lies: one that no longer counts lies elsewhere. */
function reface(draw: CampaignDraw, act: Extract<CampaignAct, { kind: "reface" }>): void {
  const rect = draw.now(act.card) ?? draw.was(act.card);
  if (!rect) return;
  const before = (act.flat ? null : draw.was(act.card)) ?? rect;
  const old = draw.card(act.card, before, "before");
  if (draw.still) return fadeOut(draw, old, act.start, act.end);
  const shownFrom = draw.from;
  const next = draw.card(act.card, rect, "after");
  const slot = draw.slot(act.card, rect).setVisible(false);
  if (act.flat) {
    const length = act.end - act.start;
    draw.place((now) => {
      const p = span(now, act.start, act.end);
      const across = stopsAt(p, [
        [0, 1],
        [0.45, 0.03],
        [0.55, 0.03],
        [1, 1],
      ]);
      const on = now < act.end;
      slot.setVisible(on && now >= act.start);
      old.setVisible(on && now >= shownFrom && now < act.start + length / 2).setScale(across, 1);
      next.setVisible(on && now >= act.start + length / 2).setScale(across, 1);
    });
    return;
  }
  draw.place((now) => {
    const on = now < act.end;
    slot.setVisible(on && now >= shownFrom);
    const half = span(now, act.start, act.turn);
    old.setVisible(on && now >= shownFrom && now < act.turn).setScale(lerp(1, 0.03, half), lerp(1, 1.1, half));
    const open = stopsAt(now - act.turn, [
      [0, 0.03],
      [200, 1.1],
      [320, 1],
    ]);
    const at = between(centerOf(before), centerOf(rect), easeBoth(span(now, act.turn + 420, act.end)));
    next
      .setVisible(on && now >= act.turn)
      .setScale(open, Math.max(1, open))
      .setPosition(at.x, at.y);
  });
  // The gold glow as the new face comes up.
  ring(draw, before, act.turn, act.turn + 500, GOLD);
  ring(draw, before, act.turn + 220, act.turn + 800, GOLD);
}

/** The marker itself: a round token wearing its bearer's picture, no card picturing the marker alone. */
function glide(draw: CampaignDraw, act: Extract<CampaignAct, { kind: "glide" }>): void {
  const from = draw.was(act.from) ?? draw.now(act.from);
  const to = draw.now(act.card) ?? draw.was(act.card);
  if (!from || !to || draw.still) return;
  const size = Math.max(24, Math.min(48, to.height * 0.25));
  const box = draw.disc(act.bearer, size).setDepth(960);
  const a = centerOf(from);
  const b = centerOf(to);
  const lift = Math.max(60, Math.hypot(b.x - a.x, b.y - a.y) * 0.3);
  draw.place((now) => {
    const p = easeBoth(span(now, act.start, act.land));
    const at = between(a, b, p);
    box
      .setVisible(now >= act.start && now < act.end)
      .setPosition(at.x, Math.max(draw.window.y + size, at.y - Math.sin(Math.PI * p) * lift))
      .setAlpha(1 - span(now, act.land, act.end));
  });
  ring(draw, to, act.land, act.land + 420, signal.cost.hex);
}
