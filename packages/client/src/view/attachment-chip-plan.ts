/**
 * Which attachment chips a character panel's text column shows, and which collapse into its "N attached" row (#1135).
 *
 * A chip the player has to act on (a usable ability, a Forced effect that is owed) or one that carries a number the
 * table is watching (damage, a removal cost) is collapsed last; a plain chip goes first. When any chip is collapsed
 * the count row says so, and it is drawn in ability tone when what it hides is usable or owed, so a hidden "must
 * use" is never silent. Only an identity gets a count row: a villain's or minion's chips that do not fit ride on the
 * card column's foot instead, where their damage stays visible.
 */

export interface ChipInput {
  /** The chip's height with its gap. */
  readonly height: number;
  readonly usable: boolean;
  readonly owed: boolean;
  /** Carries a damage count or removal-cost icons. */
  readonly numbered: boolean;
}

export interface ChipPlan {
  /** Indices into the input, in table order, of the chips drawn whole. */
  readonly shown: readonly number[];
  /** Indices of the chips the count row stands for. */
  readonly hidden: readonly number[];
  /** Whether the count row is drawn (false: the old overflow onto the card column's foot). */
  readonly countRow: boolean;
  /** The count row hides something usable or owed: ability tone, with "▶" and "must use" words. */
  readonly hiddenUsable: boolean;
  readonly hiddenOwed: boolean;
}

const mustShow = (chip: ChipInput): boolean => chip.usable || chip.owed;

/** Collapse order: plain chips first, then numbered ones, then usable or owed ones; the later in the table first. */
const collapseRank = (chip: ChipInput): number => (mustShow(chip) ? 2 : chip.numbered ? 1 : 0);

export function planAttachmentChips(input: {
  readonly chips: readonly ChipInput[];
  /** Attachments past the measured chips: always counted in the row. */
  readonly unmeasured: number;
  /** Whether any of the unmeasured attachments is usable or owed (they are hidden by default). */
  readonly unmeasuredUsable?: boolean;
  readonly unmeasuredOwed?: boolean;
  readonly identity: boolean;
  readonly countHeight: number;
  /** Whether `reserved` height of chips still leaves the stat badges readable and the column unoverrun. */
  readonly fits: (reserved: number) => boolean;
}): ChipPlan {
  const { chips, unmeasured, identity, countHeight, fits } = input;
  const total = (indices: readonly number[]): number => indices.reduce((sum, i) => sum + chips[i]!.height, 0);
  const all = chips.map((_, index) => index);
  if (fits(total(all)) && (unmeasured === 0 || !identity)) {
    return plan(chips, all, false, input);
  }
  if (!identity) {
    // Old behaviour: the leading chips that fit; the rest ride on the card column's foot.
    const shown: number[] = [];
    for (const index of all) {
      if (!fits(total([...shown, index]))) break;
      shown.push(index);
    }
    return plan(chips, shown, false, input);
  }
  const shown = [...all];
  while (!fits(total(shown) + countHeight) && shown.length > 0) {
    let victim = 0;
    let rank = -1;
    shown.forEach((chip, position) => {
      const candidate = collapseRank(chips[chip]!);
      // The least important, and of equal rank the last in the table.
      if (rank === -1 || candidate <= rank) {
        rank = candidate;
        victim = position;
      }
    });
    shown.splice(victim, 1);
  }
  if (!fits(total(shown) + countHeight)) return plan(chips, [], false, input);
  return plan(chips, shown, true, input);
}

function plan(
  chips: readonly ChipInput[],
  shown: readonly number[],
  countRow: boolean,
  input: { readonly unmeasuredUsable?: boolean; readonly unmeasuredOwed?: boolean },
): ChipPlan {
  const hidden = chips.map((_, index) => index).filter((index) => !shown.includes(index));
  return {
    shown,
    hidden,
    countRow,
    hiddenUsable: hidden.some((index) => chips[index]!.usable) || (countRow && input.unmeasuredUsable === true),
    hiddenOwed: hidden.some((index) => chips[index]!.owed) || (countRow && input.unmeasuredOwed === true),
  };
}
