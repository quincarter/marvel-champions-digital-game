/**
 * The villain's row of an ultrawide table against the same row laid as on any other, for each layout's own test: the
 * minions lie as they did, and the villain's other cards are never smaller.
 */
import { expect, it } from "vitest";
import { cardsPlace, groupAtEnd } from "../view/card-group.js";
import { rectsOverlap, type Rect } from "../view/layout.js";
import { minionCards, minionsKeep, minionsLie, type MinionsShown } from "../view/minions-lie.js";
import { villainPlaceOf, type StackGroup } from "../view/stack-state.js";
import { villainRow } from "../view/villain-row.js";
import { boardLayout } from "./board-layout.js";

export const WIDE_ROOMS = [
  [1280, 600],
  [2560, 1080],
  [3440, 1440],
] as const;

export interface WideRow {
  readonly minions: number;
  readonly others: number;
  readonly environments: number;
  /** Cards attached to the villain, on a table where he is a side of his own. */
  readonly attached: number;
  /** `"enemies"`, or how many cards are attached to the one minion that is out. */
  readonly out: "enemies" | 1 | 2 | null;
}

/** That row in the layout in use, on a table of this size: laid as on an ultrawide one, and as on any other. */
export function wideRow([width, height]: readonly [number, number], row: WideRow, aside: boolean) {
  const { minions, others, environments, attached, out } = row;
  const group: StackGroup | null = typeof out === "number" ? "on:one" : out;
  const { zones } = boardLayout(
    { x: 0, y: 0, width, height },
    {
      playerCount: 1,
      villainRow: { minions, attached, environments, mains: 1, sides: 0 },
      ...(group ? { openGroup: { group, sideways: false } } : {}),
    },
  );
  const zone = zones.enemies!;
  const shown: MinionsShown = typeof out === "number" ? { host: out } : { opened: out === "enemies" };
  const laid = (wide: boolean) =>
    villainRow(
      {
        zone,
        attached,
        out: villainPlaceOf(group),
        foldsForSchemes: true,
        host: shown.host,
        atEnd: aside,
      },
      {
        villain: aside ? null : (zones.villain ?? null),
        hasVillain: !aside,
        otherVillains: others,
        minions,
        environments,
        wide,
      },
    );
  return { zone, shown, usual: laid(false), wide: laid(true) };
}

const area = ({ width, height }: Rect): number => width * height;

/** `aside`: the villain is a side of the table, so what is attached to him lies in his row, which begins at its right end. */
export function wideRowKeepsSizes(aside: boolean): void {
  it.each(WIDE_ROOMS)(
    "leaves every minion as it lies on any other table, and no other card smaller: %ix%i",
    (...room) => {
      for (const minions of [1, 2, 3, 6])
        for (const others of [0, 1, 3, 5])
          for (const environments of [0, 1, 3])
            for (const attached of aside ? [0, 1, 2] : [0])
              for (const out of [null, "enemies", 1, 2] as const) {
                const row = { minions, others, environments, attached, out };
                const what = JSON.stringify(row);
                const { zone, shown, usual, wide } = wideRow(room, row, aside);
                const { layout } = wide;
                expect(minionsKeep(layout.minionArea, usual.layout.minionArea, minions, shown), what).toBe(true);
                const was = [...usual.layout.others, ...(usual.folded ? [] : usual.layout.environments)];
                const is = [...layout.others, ...(usual.folded ? [] : layout.environments)];
                is.forEach((one, at) => {
                  expect(one.width, what).toBeGreaterThanOrEqual(was[at]!.width);
                  expect(area(one), what).toBeGreaterThanOrEqual(area(was[at]!));
                });
                const beside = [...layout.others, ...(wide.folded?.environments ?? layout.environments)];
                const lie = minionsLie(layout.minionArea, minions, out === "enemies");
                const cards =
                  shown.host === undefined
                    ? (aside ? groupAtEnd(lie, cardsPlace(layout.minionArea)) : lie).cards.map(
                        ({ shown: seen }) => seen,
                      )
                    : minionCards(layout.minionArea, minions, shown).map(({ shown: seen }) => seen);
                for (const [at, one] of beside.entries()) {
                  expect(one.x, what).toBeGreaterThanOrEqual(zone.x - 0.5);
                  expect(one.x + one.width, what).toBeLessThanOrEqual(zone.x + zone.width + 0.5);
                  for (const other of [...beside.slice(at + 1), ...cards])
                    expect(rectsOverlap(one, other), what).toBe(false);
                }
              }
    },
  );
}
