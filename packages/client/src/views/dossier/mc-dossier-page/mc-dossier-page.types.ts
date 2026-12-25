import type { PictureSource } from "@mc/ui";
import type {
  DossierBodyModel,
  DossierCopyModel,
  DossierEditBarModel,
  DossierTopBarModel,
} from "../../../components/dossier/dossier.types.js";

/** Everything the Dossier shows; the scene builds it from its state and sets it on the page. */
export interface DossierPageModel {
  /** The game's own width is a phone's: tighter gutters and one column. */
  readonly phone: boolean;
  /** Settings > Reduced motion: the page stands from the first frame. */
  readonly reducedMotion?: boolean;
  /** The run and how many attempts it holds: its entrance plays once a session. Without it, once per page element. */
  readonly openingKey?: string;
  /** The campaign's own colour, for the headings' rules; null before the run is read. */
  readonly accent?: string | null;
  /** The Heroes tab is one column (a phone or an upright tablet). */
  readonly stacked: boolean;
  readonly topBar: DossierTopBarModel;
  /** The box art faded across the page (unless the setting is off); null for none. */
  readonly art: PictureSource | null;
  /** "Loading..." or why the run could not be shown; with no body. */
  readonly status: string | null;
  /** The Retry button beside a failed load; null otherwise. Back stays in the bar. */
  readonly retry: string | null;
  readonly tabs: readonly { readonly id: string; readonly label: string }[];
  readonly tab: string;
  readonly body: DossierBodyModel | null;
  /** The Heroes tab's one action ("EDIT HAWKEYE'S DECK"); null for none. */
  readonly edit: DossierEditBarModel | null;
  /** "SWITCH TO NAMOR": the chosen seat holds an open hero switch; absent or null for none. */
  readonly switchHero?: DossierEditBarModel | null;
  /** A stored online copy: its chip and note above the tabs; absent or null for a run. The copy has no edit button. */
  readonly copy?: DossierCopyModel | null;
  /** "CONTINUE ONLINE": a copy's one action; absent or null for none (a run, or a copy that is finished). */
  readonly continueOnline?: DossierEditBarModel | null;
}
