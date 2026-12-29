import type { InspectSheetInput } from "../shared/inspect.types.js";

export interface McInspectSheetProps {
  readonly input: InspectSheetInput | null;
  readonly stacked: boolean;
}
