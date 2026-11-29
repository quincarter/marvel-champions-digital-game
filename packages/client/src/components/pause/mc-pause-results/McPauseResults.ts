import { html, nothing, type PropertyDeclarations } from "lit";
import "../../search-results/mc-search-results/mc-search-results.js";
import type { PauseResultsInput } from "../pause.types.js";
import { PauseElement } from "../shared/PauseElement.js";

/**
 * # Pause search results
 * Pause's search answer: the feature-neutral `mc-search-results` list inside Pause's own relay, so a press on one of its rows
 * (a Settings switch or choice that can be changed in place, a row that opens its page) is raised as `mc-pause`.
 *
 * @element mc-pause-results
 * @prop input - The answer (`PauseResultsInput`).
 * @fires mc-pause - `result` or `setting`.
 */
export class McPauseResults extends PauseElement {
  static override properties: PropertyDeclarations = {
    input: { attribute: false },
  };

  declare input: PauseResultsInput | null;

  constructor() {
    super();
    this.input = null;
  }

  override render() {
    return this.input ? html`<mc-search-results .input=${this.input}></mc-search-results>` : nothing;
  }
}
