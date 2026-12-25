import type { ShownDifference } from "../../../view/mission-differences-model.js";

/** "What's different in this mission" (#1681) as the Briefing shows it. */
export interface DifferencesModel {
  /** Which run and issue this is: open or closed is remembered for each. */
  readonly key: string;
  /** Already true for this run, and worded. */
  readonly points: readonly ShownDifference[];
  /** Whether it starts with every point's words showing, or with the headlines only. */
  readonly startOpen: boolean;
  /** Shows the button to the Mission guide's section. */
  readonly guide: boolean;
}
