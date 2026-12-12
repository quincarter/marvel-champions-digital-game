import { html, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import { ModStoreElement } from "../shared/ModStoreElement.js";
import { McPackWebLinksStyles } from "./mc-pack-web-links.styles.js";
import type { McPackWebLinksProps, PackWebLinksModel } from "./mc-pack-web-links.types.js";

/** The most characters a link's own label keeps beside its host before it is cut (the host is never cut). */
const LABEL_BUDGET = 40;

/** "Label (host) ↗": a long label is shortened with an ellipsis so the host always reads whole. */
export function webLinkLabel(link: { label: string; host: string }): string {
  const room = Math.max(12, LABEL_BUDGET - link.host.length);
  const label = link.label.length > room ? `${link.label.slice(0, room - 1).trimEnd()}…` : link.label;
  return `${label} (${link.host}) ↗`;
}

/**
 * # Pack web links
 * The places a pack's creator posts it or talks about it (its `links`): a "Links" heading in its own column and a quiet button for each (a long label is cut, the host never; a button wraps rather than clip). A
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
    return html`<span class="label">${model.heading}</span>
      <div class="buttons">
        ${model.links.map(
          (link) =>
            html`<mc-button
              kind="quiet"
              wrap
              data-stop=${link.key}
              data-key=${link.key}
              accessible-label=${`${link.label}, ${link.host}`}
              .label=${webLinkLabel(link)}
              @mc-press=${() => this.emit({ type: "open-url", url: link.url })}
            ></mc-button>`,
        )}
      </div>
      ${model.refused ? html`<span class="refused" role="status">${model.refused}</span>` : nothing}`;
  }
}
