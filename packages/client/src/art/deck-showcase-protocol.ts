/**
 * Messages between `deck-showcase-client.ts` (main thread) and `workers/deck-showcase.worker.ts`, kept apart from the
 * client so the worker's bundle carries none of the main thread's code (#1556).
 */
import type { FontSource } from "./card-face-protocol.js";
import type { ShowcaseSpec } from "../view/deck-showcase-model.js";

export type ShowcaseRequest =
  /** Paint the picture and answer its JPEG; `keep` holds the canvas for a later `png`. */
  | {
      readonly kind: "paint";
      readonly id: number;
      readonly spec: ShowcaseSpec;
      readonly fonts: readonly FontSource[];
      readonly keep: boolean;
    }
  /** Encode the kept canvas as the clipboard's PNG. */
  | { readonly kind: "png"; readonly id: number };

export type ShowcaseReply =
  | { readonly id: number; readonly kind: "jpeg" | "png"; readonly blob: Blob | null }
  /** The worker couldn't paint (no `OffscreenCanvas` 2D, an error): the main thread makes the picture instead. */
  | { readonly id: number; readonly kind: "failed" };

/** The JPEG's quality: the card text stays sharp, the file a fraction of the PNG's. */
export const SHOWCASE_JPEG_QUALITY = 0.9;
