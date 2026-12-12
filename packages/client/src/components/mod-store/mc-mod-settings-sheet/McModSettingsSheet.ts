import { html, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles, type McDialog } from "@mc/ui";
import { ModStoreElement } from "../shared/ModStoreElement.js";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { MOD_STORE_FEATURE } from "../shared/mod-store-events.feature.js";
import type { ModStoreEventDetail } from "../shared/mod-store-events.types.js";
import type { ModStoreSize } from "../shared/mod-store-size.types.js";
import { McModSettingsSheetStyles } from "./mc-mod-settings-sheet.styles.js";
import type { McModSettingsSheetProps, ModSettingsSheetModel } from "./mc-mod-settings-sheet.types.js";

/**
 * # Mod settings sheet
 * One installed mod's settings over the Mod Store (the gear on its page opens it): the same `mc-settings-list` the Extras
 * Mod settings tab draws, from the same rows, so a switch, a choice and a house rule's "on by default" behave alike. A
 * close button heads the panel. It is a shared `mc-dialog` (ink tone): the scrim takes every press so nothing under it is
 * touched, a tap on it (or a swipe down from the grab handle on a phone or tablet) closes the sheet, and the dialog owns
 * the modal's role, focus entry and restore. The store's focus route keeps Tab. Every switch and cell is a focus stop (`mod:<pack>:<setting>`), and Close is `settings-close`.
 *
 * @element mc-mod-settings-sheet
 * @fires mc-mod-store - `{ type: "mod-setting", pack, setting, value }` from a row and `{ type: "mod-settings-close" }` from Close.
 */
export class McModSettingsSheet extends ModStoreElement implements McModSettingsSheetProps {
  static override styles = [ThemeStyles, ...McModSettingsSheetStyles];

  static override properties: PropertyDeclarations = {
    size: { type: String, reflect: true },
    sheet: { attribute: false },
  };

  declare size: ModStoreSize;
  declare sheet: ModSettingsSheetModel | null;

  constructor() {
    super();
    this.size = "wide";
    this.sheet = null;
    new FeatureRelay<ModStoreEventDetail>(this, MOD_STORE_FEATURE);
  }

  /** The scrolling element (the dialog's body): the stick moves it, and a focused row scrolls into view in it. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<McDialog>("mc-dialog")?.scroller ?? null;
  }

  protected override updated(): void {
    this.emitRendered();
  }

  override render() {
    const sheet = this.sheet;
    if (!sheet) return nothing;
    return html`<mc-dialog
      tone="ink"
      .width=${720}
      .label=${sheet.heading}
      @mc-dialog-dismiss=${(event: Event) => {
        event.stopPropagation();
        this.emit({ type: "mod-settings-close" });
      }}
      @mc-dialog-tab=${(event: Event) => event.preventDefault()}
    >
      <div slot="intro" class="head">
        <div class="title">
          <div class="kicker">${sheet.kicker}</div>
          <h2>${sheet.heading}</h2>
        </div>
        <mc-button
          kind="secondary"
          data-stop="settings-close"
          data-key="settings-close"
          .label=${sheet.closeLabel}
          @mc-press=${() => this.emit({ type: "mod-settings-close" })}
        ></mc-button>
      </div>
      <mc-settings-list .rows=${sheet.rows}></mc-settings-list>
    </mc-dialog>`;
  }
}
