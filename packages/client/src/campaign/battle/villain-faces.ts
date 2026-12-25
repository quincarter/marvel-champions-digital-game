/**
 * Where each speaking villain's head is in the card's scan, for the story bubble's round portrait (#1681). Villain art
 * is rarely posed the same way twice, so it is read off each scan: by the shown stage's own code, else the card's first, else
 * the default.
 * Data beside the beats: a new campaign adds its villains here, never to the drawing code.
 */
import type { AnyCard } from "@mc/content";
import type { CardFace } from "../../art/art-source.js";
import { villainArtCodes, type BadgeFocus } from "../../view/badge-crop.js";

const DEFAULT_FACE: BadgeFocus = { x: 0.5, y: 0.3, zoom: 1.4 };

const VILLAIN_FACES: Readonly<Record<string, BadgeFocus>> = {
  "16058": { x: 0.52, y: 0.19, zoom: 2.7 },
  "16070": { x: 0.59, y: 0.21, zoom: 2.5 },
  "16080a": { x: 0.76, y: 0.22, zoom: 2.6 },
  "16081a": { x: 0.76, y: 0.22, zoom: 2.6 },
  "16088": { x: 0.65, y: 0.245, zoom: 3.2 },
  "16103": { x: 0.565, y: 0.168, zoom: 3.6 },
  "21071": { x: 0.33, y: 0.22, zoom: 2.3 },
  "21092": { x: 0.37, y: 0.24, zoom: 1.8 },
  "21095": { x: 0.5, y: 0.25, zoom: 1.8 },
  "21111": { x: 0.43, y: 0.25, zoom: 1.9 },
  "21136a": { x: 0.5, y: 0.27, zoom: 1.8 },
  "21137a": { x: 0.5, y: 0.27, zoom: 1.8 },
  "21160": { x: 0.51, y: 0.265, zoom: 2.3 },
  "21161": { x: 0.74, y: 0.31, zoom: 3 },
  "21162": { x: 0.58, y: 0.22, zoom: 2.4 },
  "21163": { x: 0.43, y: 0.27, zoom: 1.8 },
  "21164": { x: 0.34, y: 0.37, zoom: 2.7 },
  "39001a": { x: 0.55, y: 0.265, zoom: 2.4 },
  "39001b": { x: 0.55, y: 0.265, zoom: 2.4 },
  "39012a": { x: 0.52, y: 0.22, zoom: 2.5 },
  "39013a": { x: 0.52, y: 0.22, zoom: 2.5 },
  "39014a": { x: 0.52, y: 0.22, zoom: 2.5 },
  "39012b": { x: 0.5, y: 0.2, zoom: 2.4 },
  "39013b": { x: 0.5, y: 0.2, zoom: 2.4 },
  "39014b": { x: 0.5, y: 0.2, zoom: 2.4 },
  "39022": { x: 0.5, y: 0.25, zoom: 2.3 },
  "39023": { x: 0.5, y: 0.25, zoom: 2.3 },
  "39024": { x: 0.5, y: 0.25, zoom: 2.3 },
  "60065": { x: 0.35, y: 0.225, zoom: 2.6 },
  "60066": { x: 0.35, y: 0.225, zoom: 2.6 },
  "60067": { x: 0.35, y: 0.225, zoom: 2.6 },
  "60076": { x: 0.59, y: 0.275, zoom: 2.3 },
  "60077": { x: 0.59, y: 0.275, zoom: 2.3 },
  "60078": { x: 0.59, y: 0.275, zoom: 2.3 },
  "60086": { x: 0.57, y: 0.25, zoom: 2 },
  "60087": { x: 0.57, y: 0.25, zoom: 2 },
  "60088": { x: 0.57, y: 0.25, zoom: 2 },
  "60097": { x: 0.52, y: 0.2, zoom: 2.6 },
  "60098": { x: 0.52, y: 0.2, zoom: 2.6 },
  "60099": { x: 0.52, y: 0.2, zoom: 2.6 },
  "60110a": { x: 0.62, y: 0.25, zoom: 2.6 },
  "60111a": { x: 0.62, y: 0.25, zoom: 2.6 },
  "60110b": { x: 0.58, y: 0.24, zoom: 2.4 },
  "60111b": { x: 0.58, y: 0.24, zoom: 2.4 },
  "60159a": { x: 0.5, y: 0.19, zoom: 2.8 },
  "60160a": { x: 0.5, y: 0.19, zoom: 2.8 },
  "60159b": { x: 0.635, y: 0.2, zoom: 2.4 },
  "60160b": { x: 0.635, y: 0.2, zoom: 2.4 },
  "65012a": { x: 0.515, y: 0.215, zoom: 2.9 },
  "65012b": { x: 0.515, y: 0.215, zoom: 2.9 },
  "65013a": { x: 0.545, y: 0.18, zoom: 3 },
  "65013b": { x: 0.545, y: 0.18, zoom: 3 },
  "65014a": { x: 0.705, y: 0.2, zoom: 2.6 },
  "65014b": { x: 0.705, y: 0.2, zoom: 2.6 },
  "65015a": { x: 0.52, y: 0.27, zoom: 2.3 },
  "65015b": { x: 0.52, y: 0.27, zoom: 2.3 },
  "65016a": { x: 0.54, y: 0.17, zoom: 3.4 },
  "65016b": { x: 0.54, y: 0.17, zoom: 3.4 },
  "65017a": { x: 0.525, y: 0.22, zoom: 2.5 },
  "65017b": { x: 0.525, y: 0.22, zoom: 2.5 },
  "65037": { x: 0.5, y: 0.33, zoom: 1.9 },
  "65057": { x: 0.48, y: 0.24, zoom: 2.2 },
  "65058": { x: 0.48, y: 0.24, zoom: 2.2 },
  "65059": { x: 0.48, y: 0.24, zoom: 2.2 },
};

export function villainFaceOf(card: AnyCard, face: CardFace): BadgeFocus {
  const code = villainArtCodes(card, face).find((candidate) => candidate in VILLAIN_FACES);
  return code === undefined ? DEFAULT_FACE : VILLAIN_FACES[code]!;
}
