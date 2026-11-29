import type { McAspectStamp } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { McPastGamePicturesStyles } from "./mc-past-game-pictures.styles.js";
import type {
  AspectBadge,
  McPastGamePicturesProps,
  PastGamePicture,
  PastGamePicturesSize,
} from "./mc-past-game-pictures.types.js";

/** An aspect chip as an `mc-aspect-stamps` stamp: the aspect's own colours from the panel layer, the name and its short forms. */
const stampsOf = (badges: readonly AspectBadge[]): McAspectStamp[] =>
  badges.map((badge) => ({
    label: badge.full,
    code: badge.code,
    letter: badge.letter,
    fill: `var(--mc-fill-${badge.id})`,
    ink: `var(--mc-text-on-${badge.id})`,
  }));

/**
 * # Past game pictures
 * A game's villain and heroes as card pictures: the villain first, a thin frame, the name printed on a stand-in when a
 * picture has no art (a custom hero or villain whose pack is gone), a hero's aspect chips along its foot (`mc-aspect-stamps`). Every picture
 * with a card is a card picture (the tile's `card-id`): a mouse over it opens the card hover popover, a hold opens Inspect.
 * The pictures take no press of their own; the row or panel that holds them does.
 *
 * Needs `@mc/ui` defined (`mc-picture-tile`).
 *
 * @element mc-past-game-pictures
 * @prop pictures - The pictures, villain first (`PastGamePicture`).
 * @attr size - row (default) | detail.
 * @cssprop --pic-h - A row picture's height (84px).
 */
export class McPastGamePictures extends LitElement implements McPastGamePicturesProps {
  static override styles = [McPastGamePicturesStyles];

  static override properties: PropertyDeclarations = {
    pictures: { attribute: false },
    size: { type: String, reflect: true },
  };

  declare pictures: readonly PastGamePicture[];
  declare size: PastGamePicturesSize;

  constructor() {
    super();
    this.pictures = [];
    this.size = "row";
  }

  override render() {
    return html`${this.pictures.map(
      (pic, index) =>
        html`<div class="pic" data-role=${index === 0 ? "villain" : "hero"}>
          <mc-picture-tile .picture=${pic.picture} .frame=${0} .cardId=${pic.cardId ?? ""}></mc-picture-tile>
          ${pic.badges.length > 0 ? html`<mc-aspect-stamps look="fit" .stamps=${stampsOf(pic.badges)}></mc-aspect-stamps>` : nothing}
        </div>`,
    )}`;
  }
}
