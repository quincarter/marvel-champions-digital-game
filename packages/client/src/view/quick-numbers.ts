/** The few numbers a "how many?" question offers at a press each, beside the − / + that reach the ones between. */

/** Up to this many numbers are a button each; more are a − / + stepper with quick numbers. */
export const COUNT_BUTTON_LIMIT = 8;

/** The most quick numbers offered: one row of them on the smallest phone. */
export const QUICK_NUMBERS_MAX = 6;

/** The round step sizes: 1, 2, 5, 10, 20, 50, 100, ... */
function* roundSteps(): Generator<number> {
  for (let ten = 1; ; ten *= 10) for (const step of [1, 2, 5]) yield step * ten;
}

/**
 * Up to `atMost` round numbers from the sorted `values`, then always the largest ("all of them"): 5, 10, 15, 20, 25 and
 * 30 of up to 30. The smallest is where the stepper starts, so it is left out. Values with gaps (a cost's payable X)
 * offer only numbers among them.
 */
export function quickNumbers(values: readonly number[], atMost: number = QUICK_NUMBERS_MAX): readonly number[] {
  const [least, most] = [values[0], values[values.length - 1]];
  if (least === undefined || most === undefined || most <= least) return [];
  for (const step of roundSteps()) {
    const round = values.filter((value) => value > least && value < most && value % step === 0);
    if (round.length < atMost) return [...round, most];
  }
  return [most];
}
