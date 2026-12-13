import { html, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import { ModStoreElement } from "../shared/ModStoreElement.js";
import { McModMoreLinksStyles } from "./mc-mod-more-links.styles.js";
import type { McModMoreLinksProps, MoreLinksModel } from "./mc-mod-more-links.types.js";

/**
 * # More fan packs
 * A quiet footer row under the store's list: "More fan packs:" and a button for each place they are posted (the fan-content
 * Discord, a shared Drive folder). The scene opens the address outside the game; the element only says which was pressed.
 *
 * @element mc-mod-more-links
 * @fires mc-mod-store - `{ type: "link", id }`.
 */
export class McModMoreLinks extends ModStoreElement implements McModMoreLinksProps {
  static override styles = [ThemeStyles, McModMoreLinksStyles];

  static override properties: PropertyDeclarations = {
    more: { attribute: false },
  };

  declare more: MoreLinksModel | null;

  constructor() {
    super();
    this.more = null;
  }

  override render() {
    const more = this.more;
    if (!more || more.links.length === 0) return nothing;
    return html`<span class="caption">${more.caption}</span> ${more.links.map(
        (link) =>
          html`<mc-button
            kind="quiet"
            data-stop=${`more:${link.id}`}
            data-key=${`more:${link.id}`}
            .label=${`${link.label} ↗`}
            @mc-press=${() => this.emit({ type: "link", id: link.id })}
          ></mc-button>`,
      )}`;
  }
}
