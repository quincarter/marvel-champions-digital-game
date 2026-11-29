import { type TemplateResult, nothing } from "lit";
import { McHeroShelf } from "../mc-hero-shelf/McHeroShelf.js";
import type { HeroShelfModel } from "../seats.types.js";
import { McRecStripStyles } from "./mc-rec-strip.styles.js";

/**
 * # Recommended strip
 * The Recommended shelf that leads the roster: heroes worth a look for the active seat, each tile saying why in its
 * caption. A band with a red rule down its edge holds the header ("Recommended for seat 2", "3 heroes · Hide") over the
 * tiles' row. It is the hero shelf (`McHeroShelf`: the same model, paging, scroll root and row) with its own look and
 * header: the one stop, `rec-toggle`, shows or hides the tiles (`open`) and raises the plain `rec-toggle` action, not a
 * shelf event, so it never reads as a pack's fold; it has no cover and no "See all".
 *
 * @element mc-rec-strip
 * @prop shelf - The Recommended shelf (`HeroShelfModel`, id `recommended`; its tiles' keys are `hero-rec:<card id>`).
 * @prop previousLabel - The ‹ button's accessible name; `nextLabel` the › button's.
 * @prop hint - The pad's paging glyphs when this strip is the one in focus, or null.
 * @prop scrollRoot - The element that scrolls the page down (pictures load near its view).
 * @fires mc-seats - `{ type: "action", action: "rec-toggle" }`; a tile's `{ type: "hero", key, via }`.
 */
export class McRecStrip extends McHeroShelf {
  static override styles = [McRecStripStyles];

  protected override headerPress(shelf: HeroShelfModel) {
    return {
      action: { type: "action", action: "rec-toggle" } as const,
      stop: "rec-toggle",
      expanded: String(shelf.open !== false),
    };
  }

  protected override cover(): TemplateResult | typeof nothing {
    return nothing;
  }

  protected override seeAll(): TemplateResult | typeof nothing {
    return nothing;
  }
}
