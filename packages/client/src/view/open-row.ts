/**
 * A small table's opened group (`BoardLayout.opened`, a phone or a tablet held upright): a row of its own across the
 * table, while everything around it stays where it was, a little lower. The villain's cards open under the schemes, and
 * yours over your hero where your side lies under the villain's. Pure geometry, for any layout: it works on the zones
 * the layout already placed.
 */

import { MAIN_BAR } from "./card-group.js";
import { rectsOverlap, type Rect } from "./layout.js";
import type { OpenGroup } from "./open-group.js";
import { isPlayGroup } from "./play-sheet.js";

type Zones = Readonly<Record<string, Rect | null | undefined>>;

const ROW_GAP = 6;
/** The row's height, its heading included, as a share of the screen's height, and its bounds. */
const ROW = { share: 0.175, least: 112, most: 310 } as const;
/** Side schemes lie sideways, so their row is lower. */
const SIDEWAYS_ROW = 0.86;
/** The most of what lies under the schemes the row may take. */
const MOST_OF_BELOW = 0.52;
const MOST_OF_BELOW_SHORT = 0.47;
/** A main scheme this wide beside the zones under it lies across the table, and draws down into a bar. */
const ACROSS = 0.8;

const VILLAIN_SIDE: readonly string[] = ["threat", "villain", "enemies", "encounter"];
const KEPT: readonly string[] = ["myPiles", "encounter", "team"];
/** A pile or a row of heroes under this height is one along the foot of its column. */
const FOOT_ROW = 60;
/** A screen lower than this has no room to give between the schemes and the minions. */
const SHORT = 500;
const LEAST_UNDER_HERO = 70;

/**
 * Where a height between `cut` and `bottom` goes once that band starts at `after`: what the zones cover draws up
 * together, and the gaps between them (and between the two mats) stay as they were.
 */
function lowered(zones: readonly Rect[], cut: number, after: number, bottom: number): (y: number) => number {
  const covered: [number, number][] = [];
  for (const zone of [...zones].sort((a, b) => a.y - b.y)) {
    const last = covered.at(-1);
    if (last && zone.y <= last[1]) last[1] = Math.max(last[1], zone.y + zone.height);
    else covered.push([zone.y, zone.y + zone.height]);
  }
  const under = (y: number): number =>
    covered.reduce((sum, [from, to]) => sum + Math.max(0, Math.min(y, to) - Math.max(cut, from)), 0);
  const all = under(bottom);
  const gaps = bottom - cut - all;
  const scale = Math.max(0, bottom - after - gaps) / Math.max(1, all);
  return (y) => Math.round(after + (y - cut - under(y)) + under(y) * scale);
}

export function openRowHeight(open: OpenGroup, screenHeight: number): number {
  const base = Math.min(ROW.most, Math.max(ROW.least, screenHeight * ROW.share));
  return Math.round(base * (open.sideways ? SIDEWAYS_ROW : 1));
}

export interface WithOpenRow<Z extends Zones> {
  readonly zones: Z;
  readonly opened: { readonly group: OpenGroup["group"]; readonly rect: Rect };
}

/** The zones of `placed` that lie under the schemes, and those the row is put across. `fixed` are never moved. */
export function insertOpenRow<Z extends Zones>(
  placed: Z,
  open: OpenGroup,
  screenHeight: number,
  fixed: readonly string[] = [],
  /** How much lower than it could be, for what lies under it. */
  less = 0,
): WithOpenRow<Z> {
  const threat = placed.threat!;
  const movable = ["threat", "villain", "enemies", "encounter", "me", "playArea", "myPiles", "team"].filter(
    (name) => placed[name] && !fixed.includes(name),
  );
  const rects = new Map(movable.map((name) => [name, placed[name]!]));
  const under = movable.filter((name) => name !== "threat" && rects.get(name)!.y >= threat.y + threat.height - 2);
  const left = Math.min(threat.x, ...under.map((name) => rects.get(name)!.x));
  let right = Math.max(threat.x + threat.width, ...under.map((name) => rects.get(name)!.x + rects.get(name)!.width));
  // Schemes across the table draw down to a bar, and give the row what they had.
  // Not where something stands beside them: the row would lie on it.
  const beside = movable.some((name) => {
    const rect = rects.get(name)!;
    return name !== "threat" && rect.y < threat.y + threat.height - 2 && rect.y + rect.height > threat.y + 2;
  });
  const bar =
    open.group === "schemes" && !beside && threat.width >= (right - left) * ACROSS && threat.height > MAIN_BAR;
  const cut = threat.y + threat.height;
  const start = bar ? threat.y + MAIN_BAR : cut;
  const bottom = Math.max(...movable.map((name) => rects.get(name)!.y + rects.get(name)!.height));
  // Held sideways with your mat beside the villain's: the row lies under your hero, and every number stays in sight.
  const mat = rects.get("playArea");
  const hero = rects.get("me");
  // Any height with the mats side by side: the row would otherwise lie across both.
  if (mat && hero && mat.x >= threat.x + threat.width && mat.y < cut - 2 && rectsOverlap(mat, hero)) {
    const y = hero.y + hero.height + ROW_GAP;
    // Your piles stay beside it.
    const piles = rects.get("myPiles");
    const right = piles && piles.x > hero.x && rectsOverlap(mat, piles) ? piles.x - ROW_GAP : mat.x + mat.width;
    const rect = { x: hero.x, y, width: right - hero.x, height: mat.y + mat.height - y };
    if (rect.height >= LEAST_UNDER_HERO) return { zones: placed, opened: { group: open.group, rect } };
  }
  const height = Math.round(
    Math.min(
      openRowHeight(open, screenHeight),
      (bottom - start) * (screenHeight < SHORT ? MOST_OF_BELOW_SHORT : MOST_OF_BELOW) + (cut - start),
    ) - less,
  );
  const moved = lowered(
    under.map((name) => rects.get(name)!),
    cut,
    start + ROW_GAP + height + ROW_GAP,
    bottom,
  );
  const out: Record<string, Rect | null | undefined> = { ...placed };
  // The piles and the other heroes' row keep their height at the foot: lower, they say nothing.
  const kept = under.filter((name) => KEPT.includes(name) && rects.get(name)!.height < FOOT_ROW);
  for (const name of under) {
    const rect = rects.get(name)!;
    const foot = moved(rect.y + rect.height);
    const top = kept.includes(name) ? foot - rect.height : moved(rect.y);
    out[name] = { ...rect, y: top, height: foot - top };
  }
  // Whatever lay over one of them ends over it still.
  for (const name of under) {
    const rect = rects.get(name)!;
    for (const low of kept) {
      const was = rects.get(low)!;
      const beside = rect.x >= was.x + was.width || was.x >= rect.x + rect.width;
      if (name === low || beside || rect.y + rect.height > was.y) continue;
      const own = out[name]!;
      out[name] = { ...own, height: Math.max(0, Math.min(own.height, out[low]!.y - ROW_GAP - own.y)) };
    }
  }
  if (bar) out.threat = { ...threat, height: MAIN_BAR };
  // Your own cards open on your side of the table, over your hero, and the villain's side draws up to make the room.
  const mine = isPlayGroup(open.group) ? under.filter((name) => !VILLAIN_SIDE.includes(name)) : [];
  const theirs = movable.filter((name) => VILLAIN_SIDE.includes(name));
  const edgeOf = (name: string): number => rects.get(name)!.y + rects.get(name)!.height;
  const top = Math.min(...mine.map((name) => rects.get(name)!.y));
  if (rects.has("me") && mine.includes("me") && theirs.every((name) => edgeOf(name) <= top)) {
    for (const name of under)
      if (!mine.includes(name)) out[name] = { ...out[name]!, y: out[name]!.y - height - ROW_GAP * 2 };
    const x = Math.min(...mine.map((name) => rects.get(name)!.x));
    const end = Math.max(...mine.map((name) => rects.get(name)!.x + rects.get(name)!.width));
    const foot = Math.min(...mine.map((name) => out[name]!.y)) - ROW_GAP;
    const rect = { x, y: foot - height - ROW_GAP, width: end - x, height: height + ROW_GAP };
    return { zones: out as Z, opened: { group: open.group, rect } };
  }
  // A column standing beside the rows from their top keeps its place, and the row stops short of it.
  const team = out.team;
  if (team && !under.includes("team") && team.x > left && team.x < right) right = team.x - ROW_GAP;
  return {
    zones: out as Z,
    opened: { group: open.group, rect: { x: left, y: start + ROW_GAP, width: right - left, height } },
  };
}
