import { html, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { ThemeStyles } from "@mc/ui";
import { ModStorePress } from "../shared/ModStorePress.js";
import type { ModStoreEventDetail } from "../shared/mod-store-events.types.js";
import { McPackLinkStyles } from "./mc-pack-link.styles.js";
import type { McPackLinkProps, PackLinkModel } from "./mc-pack-link.types.js";

/**
 * # Pack link
 * A small tile for a pack that the open pack requires or includes: its cover (the pack's initial while it has none) and its
 * name. A tap, or the focus route's Enter, opens that pack's own page, as a tile of the grid does.
 *
 * @element mc-pack-link
 * @fires mc-mod-store - `{ type: "open-pack", id, from }` (`from` is its stop, `link:<group>:<id>`).
 */
export class McPackLink extends ModStorePress implements McPackLinkProps {
  static override styles = [ThemeStyles, McPackLinkStyles];

  static override properties: PropertyDeclarations = {
    ...ModStorePress.properties,
    link: { attribute: false },
  };

  declare link: PackLinkModel | null;

  constructor() {
    super();
    this.link = null;
  }

  protected override pressed(): ModStoreEventDetail | null {
    return this.link ? { type: "open-pack", id: this.link.id, from: this.stop } : null;
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (changed.has("link") && this.link) {
      this.stop = `link:${this.link.group}:${this.link.id}`;
      this.setAttribute("data-key", this.stop);
    }
  }

  override render() {
    const link = this.link;
    if (!link) return nothing;
    return html`<div class="picture">
        <mc-picture-tile
          .picture=${{
            src: link.src,
            missing: link.letter,
            ...(link.fit === "cover" ? { cover: { x: 0.5, y: 0.3 } } : {}),
            ...(link.retry ? { retry: link.retry } : {}),
          }}
          .frame=${0}
        ></mc-picture-tile>
      </div>
      <span class="name">${link.name}</span>`;
  }
}
