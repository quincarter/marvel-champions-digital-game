import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { styleMap } from "lit/directives/style-map.js";
import "../controls/mc-icon-button/mc-icon-button.js";
import "../controls/mc-theme-tab/mc-theme-tab.js";
import { McChromeLayerStyles } from "./mc-chrome-layer.styles.js";
import "../mc-toast/mc-toast.js";
import type { ChromeToast } from "../mc-toast/mc-toast.types.js";
import type { ChromeBox, ChromeButtonInput, ChromeKey, McChromeLayerInput } from "./mc-chrome-layer.types.js";

const PICTURE = { language: "globe", music: "note", report: "bug" } as const;

const place = (box: ChromeBox) => ({
  left: `${box.x}px`,
  top: `${box.y}px`,
  width: `${box.width}px`,
  height: `${box.height}px`,
});

/**
 * # Chrome layer
 * The dark mode tab and the music, language and report buttons, mounted once above every screen's page: one element,
 * so no panel is cut away to let a canvas button show through. The client says which buttons are up and where
 * (`input`; a hidden one is null); a press raises `mc-pressed` with the button's key (`theme`, `language`, `music`,
 * `report`) as its action. Each button is a focus stop, `chrome:<key>`.
 *
 * @element mc-chrome-layer
 * @prop input - The buttons (`McChromeLayerInput`).
 * @fires mc-pressed - `PressDetail`, its `action` a `ChromeKey`.
 */
export class McChromeLayer extends LitElement {
  static override styles = McChromeLayerStyles;

  static override properties: PropertyDeclarations = {
    input: { attribute: false },
  };

  declare input: McChromeLayerInput | null;

  constructor() {
    super();
    this.input = null;
  }

  #button(key: Exclude<ChromeKey, "theme">, button: ChromeButtonInput | null) {
    if (!button) return nothing;
    const { slot } = button;
    return html`<mc-icon-button
      class=${this.input?.quiet ? "slot quiet" : "slot"}
      style=${styleMap({
        ...place(slot),
        "--icon-button-width": `${slot.width}px`,
        "--icon-button-size": `${slot.height}px`,
      })}
      .stop=${`chrome:${key}`}
      .action=${key}
      icon=${PICTURE[key]}
      name=${button.name}
      label=${button.label ?? ""}
      ?lit=${button.lit}
      .glyph=${button.glyph ?? null}
    ></mc-icon-button>`;
  }

  /** A toast: placed by its anchor, slid and faded by its frame; its content is its model's. */
  #toast(toast: ChromeToast) {
    const { box, anchor = "box", dx, dy, alpha } = toast;
    const where =
      anchor === "box"
        ? { ...place(box), transform: `translate(${dx}px, ${dy}px)` }
        : anchor === "top"
          ? {
              // From `box.y` down, as tall as its words, never past the box's height.
              left: `${box.x}px`,
              width: `${box.width}px`,
              top: `${box.y}px`,
              height: "auto",
              maxHeight: `${box.height}px`,
              transform: `translate(${dx}px, ${dy}px)`,
            }
          : anchor === "bottom"
            ? {
                left: `${box.x}px`,
                width: `${box.width}px`,
                bottom: `${toast.bottom ?? 0}px`,
                top: "auto",
                height: "auto",
              }
            : {
                left: "50%",
                bottom: `${toast.bottom ?? 0}px`,
                top: "auto",
                width: "auto",
                height: "auto",
                transform: `translate(calc(-50% + ${dx}px), ${dy}px)`,
              };
    const slid = anchor === "bottom" ? { ...where, transform: `translate(${dx}px, ${dy}px)` } : where;
    return html`<mc-toast
      variant=${toast.variant}
      .model=${toast}
      style=${styleMap({ ...slid, opacity: String(alpha) })}
    ></mc-toast>`;
  }

  override render() {
    const input = this.input;
    if (!input) return nothing;
    const theme = input.theme;
    // Alone at the top of the page, rather than set into a screen's row of buttons.
    const floating = !input.language && !input.music && !input.report;
    return html`${
      theme
        ? html`<mc-theme-tab
            class=${`slot${floating ? " floating" : ""}${input.quiet ? " quiet" : ""}`}
            style=${styleMap(place(theme.press))}
            .stop=${"chrome:theme"}
            .action=${"theme"}
            .tab=${theme.slot}
            .area=${theme.press}
            icon=${theme.icon}
            name=${theme.name}
            .glyph=${theme.glyph ?? null}
          ></mc-theme-tab>`
        : nothing
    }${this.#button("language", input.language)}${this.#button("music", input.music)}${this.#button("report", input.report)}${repeat(
      input.toasts,
      (toast) => toast.key,
      (toast) => this.#toast(toast),
    )}`;
  }
}
