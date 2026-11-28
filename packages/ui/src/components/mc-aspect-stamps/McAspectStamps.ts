import { html, LitElement, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles } from "../../shared/theme.styles.js";
import type { McAspectStamp, McAspectStampsLook, McAspectStampsProps } from "./mc-aspect-stamps.types.js";
import { McAspectStampsStyles } from "./mc-aspect-stamps.styles.js";

/** How long a name is, by the room it needs: 41px for a short one, 55px for JUSTICE, 76px for the ten-letter aspects. */
const fitOf = (label: string): "short" | "mid" | "long" =>
  label.length <= 5 ? "short" : label.length <= 7 ? "mid" : "long";

/**
 * # Aspect stamps
 * The aspect marks of a deck: the aspect's name on its printed frame colour, one stamp per aspect the deck uses, never
 * colour alone. Decorative; the picture or row that holds it takes any press and hover. Three looks:
 *
 * - **tag** (default): wrapping tags with a small gap and an inset outline, in the words column of a deck row.
 * - **foot**: flush stamps along the foot of a picture, wrapping, each cut with an ellipsis (the deck look of a media row).
 * - **fit**: one chip per aspect side by side across the picture's width, 14px tall, each writing its whole name, else
 *   its three-letter `code`, else its first `letter`, by the room it has (a container query per chip, so no width is
 *   measured). Past games' hero pictures.
 *
 * @element mc-aspect-stamps
 * @attr look - tag (default) | foot | fit.
 * @prop stamps - The stamps (`McAspectStamp`): `label`, `fill`, `ink` as CSS colours, and for `fit` the short forms.
 */
export class McAspectStamps extends LitElement implements McAspectStampsProps {
  static override styles = [ThemeStyles, McAspectStampsStyles];

  static override properties: PropertyDeclarations = {
    stamps: { attribute: false },
    look: { type: String, reflect: true },
  };

  declare stamps: readonly McAspectStamp[];
  declare look: McAspectStampsLook;

  constructor() {
    super();
    this.stamps = [];
    this.look = "tag";
  }

  override render() {
    if (this.look === "fit") {
      return html`${repeat(
        this.stamps,
        (stamp) => stamp.label,
        (stamp) =>
          html`<span class="stamp" style=${`--stamp-fill:${stamp.fill};--stamp-ink:${stamp.ink}`}
            ><span class="word" data-fit=${fitOf(stamp.label)}
              ><span class="letter">${stamp.letter ?? stamp.label.slice(0, 1)}</span
              ><span class="code">${stamp.code ?? stamp.label.slice(0, 3)}</span
              ><span class="full">${stamp.label}</span></span
            ></span
          >`,
      )}`;
    }
    return html`${this.stamps.map(
      (stamp) =>
        html`<span class="stamp" style=${`--stamp-fill:${stamp.fill};--stamp-ink:${stamp.ink}`}>${stamp.label}</span>`,
    )}`;
  }
}
