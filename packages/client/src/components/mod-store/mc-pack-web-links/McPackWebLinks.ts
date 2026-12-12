import { html, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { PACK_LINK_LABEL_MAX } from "@mc/content";
import { ThemeStyles } from "@mc/ui";
import { ModStoreElement } from "../shared/ModStoreElement.js";
import { McPackWebLinksStyles } from "./mc-pack-web-links.styles.js";
import type { McPackWebLinksProps, PackWebLinksModel } from "./mc-pack-web-links.types.js";

/**
 * A label longer than this is cut (a sanity cap: the longest one a pack may have, and its " (EN)"): below it the button
 * wraps, so nothing is cut for want of width.
 */
const LABEL_MAX = PACK_LINK_LABEL_MAX + 5;

/** "Label (host) ↗": the host is never cut, and the label only past `LABEL_MAX`; the button wraps what does not fit a line. */
export function webLinkLabel(link: { label: string; host: string }): string {
  const label = link.label.length > LABEL_MAX ? `${link.label.slice(0, LABEL_MAX - 1).trimEnd()}…` : link.label;
  return `${label} (${link.host}) ↗`;
}

/**
 * # Pack web links
 * The places a pack's creator posts it or talks about it (its `links`): a "Links" heading in its own column and a quiet button for each (a button wraps a long label and its host onto more lines rather than clip either). A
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
        ${repeat(
          model.links,
          (link) => link.key,
          (link) =>
            html`<mc-button
              kind="quiet"
              wrap
              grow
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
