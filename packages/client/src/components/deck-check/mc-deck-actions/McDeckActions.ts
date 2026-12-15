import { html, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import { DeckCheckElement } from "../shared/DeckCheckElement.js";
import { McDeckActionsStyles } from "./mc-deck-actions.styles.js";
import type { McDeckActionsProps } from "./mc-deck-actions.types.js";

/**
 * # Deck actions
 * Edit deck and Showcase (quiet) and Start game (the screen's one red action), at the foot of the wide panel or in
 * the narrow footer. Start game is dimmed, with its reason, when there is no setup flow to continue into.
 *
 * @element mc-deck-actions
 * @fires mc-deck-check - `{ type: "edit" }`, `{ type: "showcase" }` and `{ type: "start" }`.
 */
export class McDeckActions extends DeckCheckElement implements McDeckActionsProps {
  static override styles = [ThemeStyles, McDeckActionsStyles];

  static override properties: PropertyDeclarations = {
    layout: { type: String, reflect: true },
    editLabel: { type: String, attribute: "edit-label" },
    showcaseLabel: { type: String, attribute: "showcase-label" },
    showcaseBusy: { type: Boolean, attribute: "showcase-busy" },
    showcaseBusyLabel: { type: String, attribute: "showcase-busy-label" },
    showcaseStatus: { type: String, attribute: "showcase-status" },
    showcaseTone: { type: String, attribute: "showcase-tone", reflect: true },
    startLabel: { type: String, attribute: "start-label" },
    startUnavailable: { type: String, attribute: "start-unavailable" },
  };

  declare layout: "stack" | "row";
  declare editLabel: string;
  declare showcaseLabel: string;
  declare showcaseBusy: boolean;
  declare showcaseBusyLabel: string;
  declare showcaseStatus: string;
  declare showcaseTone: "success" | "error" | "";
  declare startLabel: string;
  declare startUnavailable: string;

  constructor() {
    super();
    this.layout = "stack";
    this.editLabel = "";
    this.showcaseLabel = "";
    this.showcaseBusy = false;
    this.showcaseBusyLabel = "";
    this.showcaseStatus = "";
    this.showcaseTone = "";
    this.startLabel = "";
    this.startUnavailable = "";
  }

  override render() {
    return html`<mc-button
        class="edit"
        kind="onInk"
        data-stop="edit-deck"
        data-key="edit-deck"
        .label=${this.editLabel}
        @mc-press=${() => this.emit({ type: "edit" })}
      ></mc-button>
      <mc-button
        class="showcase"
        kind="onInk"
        data-stop="showcase"
        data-key="showcase"
        .label=${this.showcaseBusy ? this.showcaseBusyLabel : this.showcaseLabel}
        ?disabled=${this.showcaseBusy}
        @mc-press=${() => this.emit({ type: "showcase" })}
      ></mc-button>
      <mc-button
        class="start"
        kind="primary"
        display
        data-stop="start"
        data-key="start"
        .label=${this.startLabel}
        ?disabled=${this.startUnavailable !== ""}
        .reason=${this.startUnavailable}
        @mc-press=${() => this.emit({ type: "start" })}
      ></mc-button>
      <!-- Always in the tree, only out of sight when empty: a live region that appears and fills in one update is
        skipped by some screen readers (VoiceOver). -->
      <p class="status" role="status" aria-live="polite" ?data-empty=${this.showcaseStatus === ""}>
        ${this.showcaseStatus}
      </p>`;
  }
}
