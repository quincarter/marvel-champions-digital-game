import type { HintGlyph, PictureSource } from "@mc/ui";
import type {
  RosterHouseRulesModel,
  RosterNoteModel,
  RosterPairModel,
  RosterPickerModel,
  RosterSeatModel,
  RosterSignModel,
} from "../../../components/roster/roster.types.js";

export interface RosterTopBarModel {
  /** "◂ Cover" (a phone: the bare arrow). */
  readonly backLabel: string;
  readonly backName: string;
  readonly title: string;
  /** The modes of this run ("Expert · Balanced"), on the bar's right. */
  readonly right: string;
  readonly backGlyph: HintGlyph | null;
}

/** Everything the Roster shows; the scene builds it from its state and sets it on the page. */
export interface RosterPageModel {
  readonly phone: boolean;
  readonly topBar: RosterTopBarModel;
  /** The box art faded across the page (unless the setting is off); null for none. */
  readonly art: PictureSource | null;
  /** The box's banner in the yellow caption box; null for a box with no story file. */
  readonly banner: string | null;
  readonly pairs: readonly RosterPairModel[];
  readonly seats: readonly RosterSeatModel[];
  readonly note: RosterNoteModel;
  /** The campaign's house rules to pick, or null when no house rule is installed. */
  readonly houseRules: RosterHouseRulesModel | null;
  readonly sign: RosterSignModel;
  /** A start error, in red above the bar. */
  readonly error: string | null;
  /** The open seat's deck picker; null while closed. */
  readonly picker: RosterPickerModel | null;
}
