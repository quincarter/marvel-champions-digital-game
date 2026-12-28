/**
 * The bridge from design tokens to Phaser drawing calls.
 *
 * Every widget goes through here, so the state matrix in Components.dc.html
 * section 03 is implemented once: rest / hover / selected / unavailable, solid
 * border = available, dashed = not yet real, 40% ink = illegal right now.
 * Hover swaps ground and ink and never moves or scales an element — that is a
 * stated rule of the system, and it is enforced by the fact that nothing here
 * returns a scale or an offset.
 */

import type Phaser from "phaser";
import { accent, border, font, ink, signal, surface, type TypeSpec } from "../tokens.js";
import type { FaceFont } from "../art/card-face.js";

/**
 * Bangers is a hand-lettered, slanted face — its rightmost glyphs (the tail of a
 * cursive "T", the lean on "Y"/"D"/"N"…) draw past the metrics-reported advance
 * width Phaser measures the text box from, so a right-aligned or tightly-fit
 * container clips them ("READY", "EXHAUSTED", "DISCOUNT" losing their last
 * glyph's right edge — found on the Rules overlay's Card list/Glossary tabs).
 * A few px of right padding gives the slant somewhere to draw without changing
 * the glyphs' own left-origin position (Phaser's text canvas only grows to the
 * right when `padding.left` is 0, so origin-0 callers never shift).
 */
const BANGERS_RIGHT_PADDING = 6;

/**
 * The states a control can be in.
 * `aimed` is a card of a looser table that can answer the open question: gold, as its designs draw it.
 */
export type WidgetState = "rest" | "hover" | "selected" | "aimed" | "unavailable";

/** What a control looks like in one state: two colors and a border. */
export interface Skin {
  readonly fill: number;
  readonly fillAlpha: number;
  readonly text: number;
  readonly textAlpha: number;
  readonly stroke: number;
  readonly strokeWidth: number;
  /** Drawn dashed when the slot isn't filled yet (an empty seat, a locked mode). */
  readonly dashed: boolean;
}

export type WidgetKind =
  /** The single forward action on the screen. One per screen, by rule. */
  | "primary"
  /** An ordinary control on paper. */
  | "secondary"
  /** A low-commitment alternative ("Skip"). */
  | "quiet"
  /** A control on the ink action bar. */
  | "onInk"
  /** A card, row or tile lifted off the paper. */
  | "card"
  /** A recessed strip: tab rails, seat rows. */
  | "rail";

const solid = (fill: number, text: number, stroke: number, strokeWidth: number): Skin => ({
  fill,
  fillAlpha: 1,
  text,
  textAlpha: ink.body,
  stroke,
  strokeWidth,
  dashed: false,
});

/**
 * The state matrix. `unavailable` never hides anything: it keeps the control in
 * place and drops its ink, because the board must not reflow while the player
 * is deciding ("dim, don't hide").
 */
export function skin(kind: WidgetKind, state: WidgetState): Skin {
  switch (kind) {
    case "primary":
      switch (state) {
        case "hover":
          return solid(accent.redDeep.hex, surface.paper.hex, accent.redDeep.hex, border.object);
        case "unavailable":
          return {
            ...solid(surface.paper.hex, surface.ink.hex, surface.ink.hex, border.object),
            textAlpha: ink.disabled,
          };
        default:
          return solid(accent.heroRed.hex, surface.paper.hex, accent.heroRed.hex, border.object);
      }
    case "secondary":
      switch (state) {
        case "hover":
          // Ground and ink swap; nothing moves.
          return solid(surface.ink.hex, surface.paper.hex, surface.ink.hex, border.control);
        case "selected":
          return solid(surface.ink.hex, surface.paper.hex, surface.ink.hex, border.control);
        case "unavailable":
          return {
            ...solid(surface.paper.hex, surface.ink.hex, surface.ink.hex, border.control),
            textAlpha: ink.disabled,
          };
        default:
          return solid(surface.paper.hex, surface.ink.hex, surface.ink.hex, border.control);
      }
    case "quiet":
      switch (state) {
        case "hover":
          return {
            ...solid(surface.parchment.hex, surface.ink.hex, surface.ink.hex, border.detail),
            textAlpha: ink.body,
          };
        case "unavailable":
          return {
            ...solid(surface.paper.hex, surface.ink.hex, surface.ink.hex, border.detail),
            textAlpha: ink.disabled,
            dashed: true,
          };
        default:
          return {
            ...solid(surface.paper.hex, surface.ink.hex, surface.ink.hex, border.detail),
            textAlpha: ink.secondary,
          };
      }
    case "onInk":
      switch (state) {
        case "hover":
          // Ability buttons invert to red to preview the target-select mode.
          return solid(accent.heroRed.hex, surface.paper.hex, accent.heroRed.hex, border.control);
        case "selected":
          return solid(accent.heroRed.hex, surface.paper.hex, accent.heroRed.hex, border.control);
        case "unavailable":
          return {
            ...solid(surface.ink.hex, surface.paper.hex, surface.paper.hex, border.control),
            textAlpha: ink.disabled,
          };
        default:
          return {
            ...solid(surface.ink.hex, surface.paper.hex, surface.paper.hex, border.control),
            textAlpha: ink.body,
          };
      }
    case "card":
      switch (state) {
        case "aimed":
          return solid(surface.card.hex, surface.ink.hex, signal.caution.hex, border.object);
        case "hover":
          return solid(surface.card.hex, surface.ink.hex, accent.heroRed.hex, border.object);
        case "selected":
          return solid(surface.card.hex, surface.ink.hex, accent.heroRed.hex, border.object);
        case "unavailable":
          // Present but illegal this instant: 38% ink, still exactly in place.
          return {
            ...solid(surface.card.hex, surface.ink.hex, surface.ink.hex, border.object),
            fillAlpha: ink.illegal,
            textAlpha: ink.illegal,
          };
        default:
          return solid(surface.card.hex, surface.ink.hex, surface.ink.hex, border.object);
      }
    case "rail":
      if (state === "selected")
        // Active tab = ink fill, not an underline.
        return solid(surface.ink.hex, surface.paper.hex, surface.ink.hex, border.detail);
      if (state === "unavailable")
        // A tab locked for the tutorial (guided mode G8 part 2, `docs/guided-mode.md` §3.11): "stay visible,
        // dashed" — the same locked-slot mark every other kind's own `unavailable` uses.
        return {
          ...solid(surface.parchment.hex, surface.ink.hex, surface.ink.hex, border.detail),
          textAlpha: ink.disabled,
          dashed: true,
        };
      return { ...solid(surface.parchment.hex, surface.ink.hex, surface.ink.hex, border.detail), textAlpha: ink.label };
  }
}

/**
 * How a button is drawn: square in the design's border model; on a table of loose cards leaning and free-standing, or
 * flat, a rounded block with no rim, in its top bar.
 */
export type ButtonLook = "square" | "leaning" | "flat";

/** What a flat button and the log's pill lie on: a light wash, seen on the opaque bar and over a picture alike. */
export const FLAT_WASH = { rest: 0.11, off: 0.05, lit: 0.26 } as const;

/** A leaning button's colors. Its ground shows behind it, so nothing here swaps with the color scheme. */
export function leaningSkin(kind: "primary" | "onInk", state: WidgetState): Skin & { readonly strokeAlpha: number } {
  const lit = state === "hover" || state === "selected";
  if (state === "unavailable" || (kind === "onInk" && !lit))
    return {
      ...solid(surface.inkOnHue.hex, surface.paperOnInk.hex, surface.paperOnInk.hex, border.control),
      fillAlpha: 0.94,
      textAlpha: state === "unavailable" ? ink.disabled : ink.body,
      strokeAlpha: 0.28,
    };
  const fill = kind === "primary" && lit ? accent.redDeep.hex : accent.heroRed.hex;
  return { ...solid(fill, surface.paperOnInk.hex, surface.inkOnHue.hex, border.control), strokeAlpha: 1 };
}

/**
 * The color to draw a shape (an icon's triangle, a bar, a dot) in when its text color is `color`. A button's skin gives
 * paper or ink as the *text* color, and text keeps paper bright in dark mode; a filled shape goes through `fillStyle`,
 * which turns paper into the charcoal ground and so left a paper icon on an ink button dark on dark (the replay
 * transport's arrows, #1067). `paperOnInk` and `inkMark` are the same two colors to the eye that no scheme swaps wrongly:
 * paper stays bright on ink or red, ink turns cream on a charcoal ground.
 */
export function markColor(color: number): number {
  if (color === surface.paper.hex) return surface.paperOnInk.hex;
  if (color === surface.ink.hex) return surface.inkMark.hex;
  return color;
}

/**
 * Text resolution. Phaser 4 has no game-level text resolution, so it is set per
 * text object — which means it belongs here, where every text object in the app
 * is created, rather than being repeated in each scene.
 */
let textResolution = 1;

export function setTextResolution(value: number): void {
  textResolution = value;
}

/** The resolution every text object is created at right now — for anything that rasterizes text itself (`art/card-face.ts`). */
export const currentTextResolution = (): number => textResolution;

/**
 * A `TypeSpec`'s font stack as a CSS `font-family` value, shared by every
 * text object Phaser draws and by the one DOM element in the app
 * (`McTextInput`'s rexUI `InputText`), so a seed field's digits render in the
 * same mono face as the rest of the app's specs and tokens.
 */
export function fontFamilyOf(spec: TypeSpec): string {
  return `"${spec.family}", ${spec.family === font.mono ? "monospace" : "sans-serif"}`;
}

/** A `TypeSpec` as a Phaser text style. */
export function textStyle(spec: TypeSpec, color: number, alpha = 1): Phaser.Types.GameObjects.Text.TextStyle {
  return {
    fontFamily: fontFamilyOf(spec),
    fontSize: `${spec.size}px`,
    fontStyle: spec.weight === 400 ? "normal" : `${spec.weight}`,
    color: cssOf(color, alpha),
    resolution: textResolution,
    // In the style rather than a `setLetterSpacing` after: every setter on a `Text` re-rasterizes its canvas.
    ...(spec.letterSpacing ? { letterSpacing: spec.letterSpacing } : {}),
    ...(spec.family === font.display ? { padding: { right: BANGERS_RIGHT_PADDING } } : {}),
  };
}

/**
 * A `TypeSpec` as `art/card-face.ts` paints it: the same family, weight, letter spacing and Bangers padding
 * `textStyle` would give a Phaser `Text`, as plain data a worker can take.
 */
export function faceFontOf(spec: TypeSpec): FaceFont {
  return {
    family: fontFamilyOf(spec),
    size: spec.size,
    weight: spec.weight,
    letterSpacing: spec.letterSpacing,
    padRight: spec.family === font.display ? BANGERS_RIGHT_PADDING : 0,
    uppercase: spec.uppercase,
  };
}

/** A Phaser color number as a CSS string, optionally with alpha. */
export function cssOf(color: number, alpha = 1): string {
  const hex = `#${color.toString(16).padStart(6, "0")}`;
  if (alpha >= 1) return hex;
  const r = (color >> 16) & 0xff;
  const g = (color >> 8) & 0xff;
  const b = color & 0xff;
  return `rgba(${r},${g},${b},${alpha})`;
}

/** Uppercases per the type spec, so a label is never shouted by accident. */
export const caseOf = (spec: TypeSpec, text: string): string => (spec.uppercase ? text.toUpperCase() : text);
