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
  "04058": { x: 0.33, y: 0.21, zoom: 2.3 },
  "04059": { x: 0.37, y: 0.21, zoom: 2.3 },
  "04060": { x: 0.36, y: 0.21, zoom: 2.3 },
  "04076": { x: 0.54, y: 0.235, zoom: 2.6 },
  "04077": { x: 0.6, y: 0.26, zoom: 2.6 },
  "04078": { x: 0.59, y: 0.26, zoom: 2.6 },
  "04093": { x: 0.485, y: 0.175, zoom: 2.6 },
  "04094": { x: 0.59, y: 0.17, zoom: 2.6 },
  "04095": { x: 0.55, y: 0.17, zoom: 2.6 },
  "04109": { x: 0.567, y: 0.345, zoom: 1.9 },
  "04110": { x: 0.54, y: 0.33, zoom: 1.9 },
  "04111": { x: 0.56, y: 0.33, zoom: 1.9 },
  "04125": { x: 0.4, y: 0.21, zoom: 2.4 },
  "04126": { x: 0.43, y: 0.16, zoom: 2.4 },
  "04127": { x: 0.43, y: 0.16, zoom: 2.4 },
  "27061": { x: 0.52, y: 0.262, zoom: 2.6 },
  "27062": { x: 0.47, y: 0.19, zoom: 2.6 },
  "27063": { x: 0.47, y: 0.19, zoom: 2.6 },
  "27073": { x: 0.28, y: 0.31, zoom: 2.3 },
  "27074": { x: 0.29, y: 0.26, zoom: 2.3 },
  "27075": { x: 0.29, y: 0.26, zoom: 2.3 },
  "27084": { x: 0.475, y: 0.3, zoom: 1.9 },
  "27085": { x: 0.46, y: 0.29, zoom: 1.9 },
  "27086": { x: 0.47, y: 0.29, zoom: 1.9 },
  "27094": { x: 0.317, y: 0.27, zoom: 3.2 },
  "27095": { x: 0.61, y: 0.33, zoom: 2.6 },
  "27096": { x: 0.33, y: 0.24, zoom: 3 },
  "27097": { x: 0.6, y: 0.26, zoom: 2.5 },
  "27098": { x: 0.65, y: 0.27, zoom: 3.2 },
  "27099": { x: 0.567, y: 0.275, zoom: 2.8 },
  "27113": { x: 0.65, y: 0.29, zoom: 3 },
  "27114": { x: 0.63, y: 0.32, zoom: 3 },
  "27115": { x: 0.64, y: 0.32, zoom: 3 },
  "32060": { x: 0.66, y: 0.25, zoom: 2.3 },
  "32084": { x: 0.41, y: 0.19, zoom: 2.5 },
  "32109": { x: 0.585, y: 0.19, zoom: 3.2 },
  "32121a": { x: 0.625, y: 0.165, zoom: 3.5 },
  "32121b": { x: 0.625, y: 0.165, zoom: 3.5 },
  "32122a": { x: 0.545, y: 0.255, zoom: 3.2 },
  "32122b": { x: 0.545, y: 0.255, zoom: 3.2 },
  "32123a": { x: 0.49, y: 0.35, zoom: 3 },
  "32123b": { x: 0.49, y: 0.35, zoom: 3 },
  "32124a": { x: 0.66, y: 0.215, zoom: 2.6 },
  "32124b": { x: 0.66, y: 0.215, zoom: 2.6 },
  "32138": { x: 0.51, y: 0.225, zoom: 3 },
  "40070a": { x: 0.61, y: 0.26, zoom: 2.5 },
  "40070b": { x: 0.61, y: 0.26, zoom: 2.5 },
  "40071a": { x: 0.535, y: 0.32, zoom: 3.4 },
  "40071b": { x: 0.535, y: 0.32, zoom: 3.4 },
  "40072a": { x: 0.47, y: 0.27, zoom: 3.4 },
  "40072b": { x: 0.47, y: 0.27, zoom: 3.4 },
  "40073a": { x: 0.66, y: 0.165, zoom: 3 },
  "40073b": { x: 0.66, y: 0.165, zoom: 3 },
  "40074a": { x: 0.33, y: 0.18, zoom: 3.4 },
  "40074b": { x: 0.33, y: 0.18, zoom: 3.4 },
  "40075a": { x: 0.46, y: 0.31, zoom: 3 },
  "40075b": { x: 0.46, y: 0.31, zoom: 3 },
  "40076a": { x: 0.72, y: 0.22, zoom: 2.7 },
  "40076b": { x: 0.72, y: 0.22, zoom: 2.7 },
  "40118": { x: 0.63, y: 0.23, zoom: 2.4 },
  "40136": { x: 0.75, y: 0.14, zoom: 3.8 },
  "40163": { x: 0.7, y: 0.185, zoom: 3.3 },
};

export function villainFaceOf(card: AnyCard, face: CardFace): BadgeFocus {
  const code = villainArtCodes(card, face).find((candidate) => candidate in VILLAIN_FACES);
  return code === undefined ? DEFAULT_FACE : VILLAIN_FACES[code]!;
}
