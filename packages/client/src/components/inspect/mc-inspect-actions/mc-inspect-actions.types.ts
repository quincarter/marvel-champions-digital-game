import type { InspectActionsInput } from "../shared/inspect.types.js";

export interface McInspectActionsProps {
  readonly input: InspectActionsInput | null;
  readonly compact: boolean;
}
