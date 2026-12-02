/**
 * Where the Aftermath's comic page sits in its stage, as plain numbers: the DOM stage (`comic-stage.ts`) turns them into a
 * `transform` on the page's `<img>`. The routed page has no canvas, so the Phaser reader's drawing (`ui/comic-reader.ts`) is
 * replaced by this: the same camera plans (`view/comic-pan.ts`), the same contain fit, with CSS animations where the reader
 * had tweens. Pure, so it is tested without a DOM.
 */
import {
  cinematicCameraPlan,
  containFit,
  cropForFrame,
  type CameraFrame,
  type PanDim,
} from "../../../view/comic-pan.js";
import type { ComicReaderStepView } from "../../../view/comic-reader-model.js";
import type { Rect } from "../../../view/layout.js";

/** The page picture placed in its window: the top-left of the picture in window pixels, and its zoom. */
export interface ImageTransform {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
}

export interface StageFraming {
  /** "camera": the picture fills the stage and may move; "contain": the panel alone, letterboxed, held still. */
  readonly mode: "camera" | "contain";
  /** The window the picture shows through, in stage pixels (the whole stage for the camera). */
  readonly window: Rect;
  readonly start: ImageTransform;
  /** Where the slow reveal ends; equal to `start` when the panel has nothing more to show. */
  readonly end: ImageTransform;
  readonly moves: boolean;
}

/**
 * The shortest stage (height over width) a beat's `show` region is drawn fit and centered in; shorter keeps the camera's
 * cover framing (the reader's own `SHOW_MIN_ASPECT`).
 */
const SHOW_MIN_ASPECT = 0.4;

const clamp = (lo: number, hi: number, v: number): number => Math.max(lo, Math.min(hi, v));

const transformOf = (frame: CameraFrame, size: PanDim, source: PanDim): ImageTransform => {
  const crop = cropForFrame(frame, size, source);
  return { x: -crop.cropX * frame.scale, y: -crop.cropY * frame.scale, scale: frame.scale };
};

export function stageFramingOf(
  step: ComicReaderStepView,
  size: PanDim,
  source: PanDim,
  reducedMotion: boolean,
): StageFraming {
  if (reducedMotion || (step.show && size.height >= size.width * SHOW_MIN_ASPECT)) {
    const panel = step.show ?? step.panel;
    const { scale, drawWidth, drawHeight } = containFit(panel, size);
    const cropX = clamp(0, Math.max(0, source.width - 1), panel.x);
    const cropY = clamp(0, Math.max(0, source.height - 1), panel.y);
    const at: ImageTransform = { x: -cropX * scale, y: -cropY * scale, scale };
    return {
      mode: "contain",
      window: {
        x: (size.width - drawWidth) / 2,
        y: (size.height - drawHeight) / 2,
        width: drawWidth,
        height: drawHeight,
      },
      start: at,
      end: at,
      moves: false,
    };
  }
  const plan = cinematicCameraPlan(
    step.panel,
    { width: step.page.width, height: step.page.height },
    size,
    step.pan ?? undefined,
  );
  return {
    mode: "camera",
    window: { x: 0, y: 0, width: size.width, height: size.height },
    start: transformOf(plan.start, size, source),
    end: transformOf(plan.end, size, source),
    moves: plan.axis !== "none",
  };
}

export const lerpTransform = (from: ImageTransform, to: ImageTransform, t: number): ImageTransform => {
  const k = clamp(0, 1, t);
  return {
    x: from.x + (to.x - from.x) * k,
    y: from.y + (to.y - from.y) * k,
    scale: from.scale + (to.scale - from.scale) * k,
  };
};

export const cssTransformOf = (at: ImageTransform): string => `translate(${at.x}px, ${at.y}px) scale(${at.scale})`;

/** A beat's identity for the camera: a new key starts a settle, the same key only lays out again. */
export const beatKeyOf = (step: ComicReaderStepView): string =>
  `${step.page.file}:${step.panel.x},${step.panel.y},${step.panel.w},${step.panel.h}`;
