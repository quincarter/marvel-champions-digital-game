import { html, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles } from "@mc/ui";
import { ModStoreElement } from "../shared/ModStoreElement.js";
import { McPackActionsStyles } from "./mc-pack-actions.styles.js";
import type { McPackActionsProps } from "./mc-pack-actions.types.js";
import type { PackAction } from "../../../view/mod-store-model.js";
import type { PackGearModel } from "./mc-pack-actions.types.js";
import type { ModStoreSize } from "../shared/mod-store-size.types.js";

/**
 * # Pack actions
 * The buttons a pack's state offers (Install, Update, Remove, and Remove's confirm and cancel). A button that cannot be
 * used now stays in place, dimmed, and says why on hover; a press on it does nothing. Each button is keyed by its action's
 * id (Remove and its confirmation are different actions, so one never lends its element to the other), and a press is
 * resolved against the current list.
 *
 * A pack that has settings also gets the gear (an `mc-icon-button`, `gear` picture) after the buttons, at the end of the row.
 *
 * @element mc-pack-actions
 * @fires mc-mod-store - `{ type: "pack-action", action }`, and `{ type: "mod-settings", pack }` from the gear.
 */
export class McPackActions extends ModStoreElement implements McPackActionsProps {
  static override styles = [ThemeStyles, McPackActionsStyles];

  static override properties: PropertyDeclarations = {
    size: { type: String, reflect: true },
    actions: { attribute: false },
    gear: { attribute: false },
  };

  declare size: ModStoreSize;
  declare actions: readonly PackAction[];
  declare gear: PackGearModel | null;

  constructor() {
    super();
    this.size = "wide";
    this.actions = [];
    this.gear = null;
  }

  protected override updated(): void {
    this.emitRendered();
  }

  /** A press means the action of that id as the list stands now (its enabled state included), not as it was last drawn. */
  #pressed(id: PackAction["id"]): void {
    if (this.actions.find((action) => action.id === id)?.enabled) this.emit({ type: "pack-action", action: id });
  }

  override render() {
    return html`${repeat(
      this.actions,
      (action) => action.id,
      (action) =>
        html`<mc-button
          kind=${action.kind}
          data-stop=${`action:${action.id}`}
          data-key=${`action:${action.id}`}
          .label=${action.label}
          ?disabled=${!action.enabled}
          .reason=${action.reason ?? ""}
          @mc-press=${() => this.#pressed(action.id)}
        ></mc-button>`,
    )}${this.#gear()}`;
  }

  /** The gear: an icon button on the focus route's `gear` stop; a press opens that pack's settings. */
  #gear() {
    const gear = this.gear;
    if (!gear) return nothing;
    return html`<mc-icon-button
      icon="gear"
      data-stop="gear"
      data-key="gear"
      .name=${gear.label}
      .action=${gear.pack}
      @mc-pressed=${(event: Event) => {
        event.stopPropagation();
        if (this.gear) this.emit({ type: "mod-settings", pack: this.gear.pack });
      }}
    ></mc-icon-button>`;
  }
}
