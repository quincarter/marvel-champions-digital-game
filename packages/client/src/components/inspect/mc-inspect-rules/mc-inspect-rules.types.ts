import type { InspectRulesInput } from "../shared/inspect.types.js";

export interface McInspectRulesProps {
  readonly input: InspectRulesInput | null;
  readonly compact: boolean;
}
