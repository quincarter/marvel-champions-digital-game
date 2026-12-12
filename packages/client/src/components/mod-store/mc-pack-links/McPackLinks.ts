import { html, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles } from "@mc/ui";
import { ModStoreElement } from "../shared/ModStoreElement.js";
import "../mc-pack-link/mc-pack-link.js";
import { McPackLinksStyles } from "./mc-pack-links.styles.js";
import type { McPackLinksProps, PackLinksModel } from "./mc-pack-links.types.js";

/**
 * # Pack links
 * The packs the open pack needs and brings along, in labelled groups ("Requires", "Includes"): a small tile for each
 * (`mc-pack-link`) that opens that pack's page, in a grid that fills the width. The label has its own column (above the
 * tiles where the element is narrow) so every row of tiles starts at the same edge. A pack the store does not offer is
 * words, its name (its id when the catalog does not list it), and not pressable. Renders nothing for a pack that links to
 * none.
 *
 * @element mc-pack-links
 * @fires mc-mod-store - From its tiles: `{ type: "open-pack", id }`.
 */
export class McPackLinks extends ModStoreElement implements McPackLinksProps {
  static override styles = [ThemeStyles, McPackLinksStyles];

  static override properties: PropertyDeclarations = {
    links: { attribute: false },
  };

  declare links: PackLinksModel | null;

  constructor() {
    super();
    this.links = null;
  }

  protected override updated(): void {
    this.emitRendered();
  }

  override render() {
    const groups = this.links?.groups ?? [];
    if (groups.length === 0) return nothing;
    return html`${repeat(
      groups,
      (group) => group.id,
      (group) =>
        html`<div class="group" role="group" aria-label=${group.label}>
          <span class="label">${group.label}</span>
          <div class="tiles">
            ${repeat(
              group.links,
              (link) => link.id,
              (link) =>
                link.openable
                  ? html`<mc-pack-link .link=${link}></mc-pack-link>`
                  : html`<span class="plain">${link.name}</span>`,
            )}
          </div>
        </div>`,
    )}`;
  }
}
