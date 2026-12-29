/**
 * A mat's inks, taken from the character's own picture: the hue it is most strongly painted in, at fixed lightness so
 * that white text reads on every mat, whatever the colour.
 */

/** Ground, the dark ink its printing uses, and the bright end of the picture's duotone. 0xRRGGBB. */
export interface MatColours {
  readonly ground: number;
  readonly ink: number;
  readonly light: number;
}

/** A hero's mat is bright; a villain's broods. */
export type MatMood = "bright" | "brooding";

/** Hue in degrees and saturation 0..1; null for a picture with no colour to speak of. */
export interface MatHue {
  readonly hue: number;
  readonly saturation: number;
}

const BINS = 36;
/** Under this share of colour a picture is read as gray: the mat takes a slate blue. */
const GRAY_UNDER = 0.03;

/** The strongest hue in RGBA pixels `width` across, the middle of the picture counting for more than its edges. */
export function dominantHue(pixels: Uint8ClampedArray, width: number): MatHue | null {
  const height = pixels.length / 4 / width;
  const bins = new Float64Array(BINS);
  const saturations = new Float64Array(BINS);
  let looked = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    const x = ((i / 4) % width) / width - 0.5;
    const y = Math.floor(i / 4 / width) / height - 0.45;
    const middle = Math.exp(-(x * x + y * y) * 5);
    const r = pixels[i]! / 255;
    const g = pixels[i + 1]! / 255;
    const b = pixels[i + 2]! / 255;
    const max = Math.max(r, g, b);
    const chroma = max - Math.min(r, g, b);
    looked += middle;
    if (chroma < 0.12) continue;
    let hue = max === r ? (g - b) / chroma : max === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4;
    hue = (hue * 60 + 360) % 360;
    const saturation = chroma / max;
    // Skin, leather and firelight are in every picture and are nobody's colour.
    const skin = hue > 12 && hue < 45 && saturation < 0.75 ? 0.25 : 1;
    const weight = middle * chroma * saturation * skin;
    const bin = Math.floor((hue / 360) * BINS) % BINS;
    bins[bin]! += weight;
    saturations[bin]! += weight * saturation;
  }
  let best = 0;
  let bestScore = 0;
  let total = 0;
  for (let bin = 0; bin < BINS; bin++) {
    total += bins[bin]!;
    const score = bins[(bin + BINS - 1) % BINS]! * 0.6 + bins[bin]! + bins[(bin + 1) % BINS]! * 0.6;
    if (score > bestScore) [best, bestScore] = [bin, score];
  }
  if (looked === 0 || total / looked < GRAY_UNDER) return null;
  return { hue: ((best + 0.5) / BINS) * 360, saturation: bins[best]! > 0 ? saturations[best]! / bins[best]! : 0.6 };
}

function hslToRgb(hue: number, saturation: number, lightness: number): [number, number, number] {
  const a = saturation * Math.min(lightness, 1 - lightness);
  const channel = (n: number): number => {
    const k = (n + hue / 30) % 12;
    return lightness - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [channel(0), channel(8), channel(4)];
}

export function luminanceOf(colour: number): number {
  const linear = (value: number): number => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return (
    0.2126 * linear(((colour >> 16) & 255) / 255) +
    0.7152 * linear(((colour >> 8) & 255) / 255) +
    0.0722 * linear((colour & 255) / 255)
  );
}

/** The colour of this hue that is as light to the eye as `luminance`, so a yellow mat is no paler than a blue one. */
function inkAt(hue: number, saturation: number, luminance: number): number {
  let low = 0;
  let high = 1;
  let colour = 0;
  for (let i = 0; i < 16; i++) {
    const lightness = (low + high) / 2;
    const [r, g, b] = hslToRgb((hue + 360) % 360, saturation, lightness);
    colour = (Math.round(r * 255) << 16) | (Math.round(g * 255) << 8) | Math.round(b * 255);
    if (luminanceOf(colour) < luminance) low = lightness;
    else high = lightness;
  }
  return colour;
}

/** The three inks of a hue at a saturation, at the lightness its mood prints at. */
export function inksOf(hue: number, saturation: number, mood: MatMood): MatColours {
  const bright = mood === "bright";
  return {
    ground: inkAt(hue, saturation, bright ? 0.082 : 0.048),
    // The printing leans toward the colder neighbour of the hue, which reads as shadow rather than as black.
    ink: inkAt(hue - 22, saturation * 0.85, 0.011),
    light: inkAt(hue + 6, saturation, bright ? 0.31 : 0.24),
  };
}

export function matColoursOf(found: MatHue | null, mood: MatMood): MatColours {
  if (!found) return inksOf(218, 0.2, mood);
  const own = Math.min(0.8, Math.max(0.55, found.saturation));
  return inksOf(found.hue, mood === "bright" ? own : own * 0.6, mood);
}
