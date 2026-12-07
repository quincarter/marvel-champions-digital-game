import { html, nothing, type TemplateResult } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { FeatureElement } from "../../../dom/feature-element.js";
import { glyphLabelShift, type McButtonKind } from "@mc/ui";
import { type DecksAction, type DecksActionButton, type DecksEvent, type FilterChip } from "../decks.types.js";
import { DECKS_FEATURE } from "../decks.feature.js";

/** What a plain button of the screen needs beyond its model: how it looks and the stop it is. */
export interface DecksButtonLook {
  readonly kind: McButtonKind;
  /** The focus stop's key; left out, the action's own name. */
  readonly stop?: string;
  readonly selected?: boolean;
  readonly display?: boolean;
  readonly hug?: boolean;
  readonly size?: number;
}

/**
 * The base of Decks & Collection's elements: one way to speak to the scene (`mc-decks`, typed) and one way to draw a plain
 * button with its pad glyph hung on it. A press goes through `mc-button` (a tap, never the lift that ends a swipe; Enter on
 * its stop is `click()`), so a control here has no pointer handling of its own.
 */
export abstract class DecksElement extends FeatureElement<DecksEvent> {
  protected override readonly feature = DECKS_FEATURE;

  protected pressAction(action: DecksAction): void {
    this.emit({ type: "action", action });
  }

  /** A plain button: dimmed with its reason as the tooltip while it cannot act, and still pressable (the screen says why). */
  protected button(spec: DecksActionButton, look: DecksButtonLook): TemplateResult {
    const reason = spec.disabled ?? "";
    return html`<div class="ctl" style=${`--mc-label-shift:${glyphLabelShift(spec.glyph ?? undefined)}px`}>
      <mc-button
        kind=${look.kind}
        data-stop=${look.stop ?? spec.action}
        style=${look.size ? `--mc-button-size:${look.size}px` : ""}
        .label=${spec.label}
        .reason=${reason}
        ?disabled=${reason !== ""}
        ?pressable=${reason !== ""}
        ?selected=${look.selected ?? false}
        ?display=${look.display ?? false}
        ?hug=${look.hug ?? false}
        @mc-press=${(event: Event) => {
          event.stopPropagation();
          this.pressAction(spec.action);
        }}
      ></mc-button>
      ${spec.glyph ? html`<mc-glyph-hint .glyph=${spec.glyph}></mc-glyph-hint>` : nothing}
    </div>`;
  }

  /**
   * A row of filter chips of one list: each is a stop `<prefix>:<chip id>`. Keyed by the chip's id, so a list that reorders
   * or loses a chip between a press and its release leaves the pressed element on its own chip (and keeps the focus on it).
   */
  protected chips(list: "deck" | "pool", chips: readonly FilterChip[], prefix: string): TemplateResult {
    return html`${repeat(
      chips,
      (chip) => chip.id,
      (chip) =>
        html`<mc-filter-chip
          class="chip"
          data-key=${`chip:${chip.id}`}
          data-stop=${`${prefix}:${chip.id}`}
          hug
          size=${11}
          .label=${chip.label}
          .value=${chip.id}
          .tint=${chip.tint}
          .reason=${typeof chip.disabled === "string" ? chip.disabled : ""}
          ?selected=${chip.selected}
          ?disabled=${chip.disabled !== undefined && chip.disabled !== false}
          @mc-activate=${(event: Event) => {
            event.stopPropagation();
            this.emit({ type: "chip", list, id: chip.id });
          }}
        ></mc-filter-chip>`,
    )}`;
  }
}
