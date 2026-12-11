import { html, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import { ModStoreElement } from "../shared/ModStoreElement.js";
import { McPackWebLinksStyles } from "./mc-pack-web-links.styles.js";
import type { McPackWebLinksProps, PackWebLinksModel } from "./mc-pack-web-links.types.js";

/**
 * # Pack web links
 * The places a pack's creator posts it or talks about it (its `links`): a "Links" heading and a quiet button for each. A
 * press says which address; the scene opens it outside the game (`openExternal`). Renders nothing for a pack with none.
 *
 * @element mc-pack-web-links
 * @fires mc-mod-store - `{ type: "open-url", url }`.
 */
export class McPackWebLinks extends ModStoreElement implements McPackWebLinksProps {
  static override styles = [ThemeStyles, McPackWebLinksStyles];

  static override properties: PropertyDeclarations = {
    links: { attribute: false },
  };

  declare links: PackWebLinksModel | null;

  constructor() {
    super();
    this.links = null;
  }

  protected override updated(): void {
    this.emitRendered();
  }

  override render() {
    const model = this.links;
    if (!model || model.links.length === 0) return nothing;
    return html`<span class="label">${model.heading}</span> ${model.links.map(
        (link) =>
          html`<mc-button
            kind="quiet"
            data-stop=${link.key}
            data-key=${link.key}
            accessible-label=${`${link.label}, ${link.host}`}
            .label=${`${link.label} (${link.host}) ↗`}
            @mc-press=${() => this.emit({ type: "open-url", url: link.url })}
          ></mc-button>`,
      )}${model.refused ? html`<span class="refused" role="status">${model.refused}</span>` : nothing}`;
  }
}
