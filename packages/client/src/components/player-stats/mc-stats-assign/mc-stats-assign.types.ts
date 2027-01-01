/** "These games belong to a deck" (#1827): first the deck picker, then the question with the number of games. */
export interface StatsAssignModel {
  readonly heading: string;
  /** What is being moved: the row's name and its number of games. */
  readonly intro: string;
  /** The intro or the note says the choice could not be saved: it is read out as it appears. */
  readonly failed?: boolean;
  /** The decks of the same hero to pick from; empty once one is picked. */
  readonly choices: readonly StatsAssignChoice[];
  /** The question about the picked deck, or null while picking. */
  readonly confirm: {
    readonly text: string;
    /** Anything worth knowing first (the aspects differ, the choice could not be saved), or null. */
    readonly note: string | null;
    readonly label: string;
    readonly back: string;
    /** The key being moved, which Back picks again from. */
    readonly from: string;
  } | null;
  readonly cancel: string;
}

export interface StatsAssignChoice {
  readonly deckKey: string;
  /** The deck's name and aspects. */
  readonly label: string;
}

export interface McStatsAssignProps {
  model: StatsAssignModel | null;
}
