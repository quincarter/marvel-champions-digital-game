import { glyphLabelShift, svgOpTemplate } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import type { TitleMenuRow } from "./mc-title-menu-button.types.js";
import { McTitleMenuButtonStyles } from "./mc-title-menu-button.styles.js";

/**
 * # Title menu button
 * One row of the Title menu: an `mc-button` (its own focus stop, by the row key) with a platform mark and its tooltip, a
 * count badge, a small tag and a press glyph hung over it. Everything but the button is a picture that takes no press.
 *
 * @element mc-title-menu-button
 * @prop row - What the row says and how it looks (`TitleMenuRow`).
 * @attr kind - The skin (reflected from the row).
 * @attr tall - The primary height (reflected from the row).
 * @attr disabled - Unavailable (reflected from the row).
 * @fires mc-press - A tap on an enabled row, from the inner `mc-button` (keyed by its `data-stop`).
 */
export class McTitleMenuButton extends LitElement {
  static override styles = McTitleMenuButtonStyles;

  static override properties: PropertyDeclarations = {
    row: { attribute: false },
    kind: { type: String, reflect: true },
    tall: { type: Boolean, reflect: true },
    disabled: { type: Boolean, reflect: true },
  };

  declare row: TitleMenuRow | null;
  declare kind: string;
  declare tall: boolean;
  declare disabled: boolean;

  constructor() {
    super();
    this.row = null;
    this.kind = "secondary";
    this.tall = false;
    this.disabled = false;
  }

  protected override willUpdate(): void {
    this.kind = this.row?.kind ?? "secondary";
    this.tall = this.row?.tall ?? false;
    this.disabled = this.row?.disabled ?? false;
  }

  override render() {
    const row = this.row;
    if (!row) return nothing;
    const icon = row.icon;
    const inset = icon ? (row.tall ? 28 : 24) + 22 : 0;
    const style = [
      row.size ? `--mc-button-size:${row.size}px` : "",
      inset ? `--mc-label-inset:${inset}px` : "",
      `--mc-label-shift:${glyphLabelShift(row.glyph ?? undefined)}px`,
    ]
      .filter(Boolean)
      .join(";");
    return html`<mc-button
        data-stop=${row.key}
        style=${style}
        kind=${row.kind}
        .label=${row.label}
        ?plain=${row.plain ?? true}
        ?display=${row.display ?? false}
        ?wrap=${row.wrap ?? false}
        ?still=${row.glyph?.still ?? false}
        ?disabled=${row.disabled ?? false}
      ></mc-button>
      ${
        icon
          ? html`<div class="over icon" role="img" aria-label=${icon.label}>
                <svg viewBox=${`0 0 ${icon.grid} ${icon.grid}`} aria-hidden="true">
                  ${icon.ops.map((op) => svgOpTemplate(op))}
                </svg>
              </div>
              <div class="tip" aria-hidden="true">${icon.label}</div>`
          : nothing
      }
      ${row.tag ? html`<div class="over tag">${row.tag}</div>` : nothing}
      ${row.badge ? html`<div class="over badge">${row.badge}</div>` : nothing}
      ${row.glyph ? html`<mc-glyph-hint .glyph=${row.glyph}></mc-glyph-hint>` : nothing}`;
  }
}
