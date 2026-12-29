import type { TableViewPageModel } from "../../../components/table-view/table-view.types.js";

export interface McTableViewPageProps {
  readonly model: TableViewPageModel | null;
  /** The game's own reduced-motion setting (the system's is read too). */
  readonly reducedMotion: boolean;
}
