/**
 * The one map from a resource type to how it is drawn as a glyph (issue #1135): the Champions icon font's picture
 * where the font can be used, a plain letter where it cannot (a screen reader's text, a test, a browser that has not
 * loaded the face). Hand pips, the deck-top strip, the no-scan card face, Inspect and the attachment removal cost all
 * read it, so a resource looks the same everywhere. The type is never carried by color alone: the glyph says which.
 */
import type { ResourceIconType } from "@mc/content";
import { t } from "../i18n/translate.js";
import { font, resourceHue, resourceHueInk, type TypeSpec } from "../tokens.js";

/** The font's letters (either case draws the same glyph; `fonts/champions-icons.css`). */
export const ICON_GLYPH = {
  physical: "p",
  mental: "m",
  energy: "e",
  wild: "w",
  hero: "g",
} as const;

/** The plain letters, used where the icon font cannot be. */
export const RESOURCE_LETTER: Readonly<Record<ResourceIconType, string>> = {
  physical: "P",
  mental: "M",
  energy: "E",
  wild: "W",
};

/** The icon font's family name, for CSS (`font-family`) and Phaser alike. */
export const RESOURCE_GLYPH_FAMILY = font.icons;

let iconsLoaded = false;

/**
 * Whether the icon face is loaded and drawable now. False outside a browser. Once true it stays true (a loaded face
 * stays loaded), as `documentFontReady` does. `document.fonts.check` also returns true when the family is not
 * registered at all, which is fine here: the face is declared in `fonts/champions-icons.css`.
 */
export function iconFontReady(): boolean {
  if (iconsLoaded) return true;
  try {
    iconsLoaded = typeof document !== "undefined" && document.fonts.check(`12px "${font.icons}"`);
  } catch {
    iconsLoaded = false;
  }
  return iconsLoaded;
}

/** Test hook: forget that the face loaded. */
export function resetIconFontReady(): void {
  iconsLoaded = false;
}

const RESOURCE_NAME = {
  energy: "deckBuilder.icon.energy",
  mental: "deckBuilder.icon.mental",
  physical: "deckBuilder.icon.physical",
  wild: "deckBuilder.icon.wild",
} as const;

/** A resource's name as a word of its own ("Energy"), in the app's language. */
export const resourceName = (type: ResourceIconType): string => t(RESOURCE_NAME[type]);

/** The text for one resource: the icon font's letter when `useIcons`, else the plain letter. */
export function resourceGlyph(type: ResourceIconType, useIcons: boolean = iconFontReady()): string {
  return useIcons ? ICON_GLYPH[type] : RESOURCE_LETTER[type];
}

/** `base` set in the icon font when `useIcons` (never upper-cased, bold or letter-spaced: one weight, one glyph centred), else unchanged. */
export function resourceGlyphSpec(base: TypeSpec, useIcons: boolean = iconFontReady()): TypeSpec {
  return useIcons ? { ...base, family: font.icons, weight: 400, uppercase: false, letterSpacing: 0 } : base;
}

/**
 * The pip ground for a resource type, as the card prints it: mental blue, physical red, energy yellow, wild green
 * (`tokens.ts#resourceHue`). One map for the canvas pips, the DOM faces and the Lit pips (`--mc-fill-resource-*`).
 */
export function resourceFill(type: ResourceIconType): number {
  return resourceHue[type].hex;
}

/** The glyph color on `resourceFill(type)`: paper, except ink on the yellow. */
export function resourceInk(type: ResourceIconType): number {
  return resourceHueInk[type].hex;
}
