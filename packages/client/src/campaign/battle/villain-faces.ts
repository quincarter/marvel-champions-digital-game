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
};

export function villainFaceOf(card: AnyCard, face: CardFace): BadgeFocus {
  const code = villainArtCodes(card, face).find((candidate) => candidate in VILLAIN_FACES);
  return code === undefined ? DEFAULT_FACE : VILLAIN_FACES[code]!;
}
