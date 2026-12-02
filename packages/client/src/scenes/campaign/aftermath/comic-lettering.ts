/**
 * The comic reader's own caption, SFX and speech bubbles for one beat, as DOM over the stage (the Phaser reader's
 * `drawStepContent`, `ui/comic-reader.ts`, which draws to a canvas a routed page does not show). The same placement rules:
 * the caption pinned to the stage's top-left, a line with its own spot lettered over the art on a wide stage with its tail on
 * its speaker, the rest stacked beside the panel, under it, or (no room) over its lower edge.
 */
import { accent, surface } from "../../../tokens.js";
import type { PagePoint } from "../../../campaign/story.js";
import { cappedTailTarget } from "../../../view/comic-bubble-tail.js";
import type { ComicReaderStepView } from "../../../view/comic-reader-model.js";
import type { Rect } from "../../../view/layout.js";

const MIN_WIDTH = 40;
/** Below this stage width (a phone) every line is stacked, none lettered over the art. */
const PLACED_MIN_WIDTH = 600;

const hex = (value: number): string => `#${value.toString(16).padStart(6, "0")}`;
const INK = hex(surface.ink.hex);
const CARD = hex(surface.card.hex);
const CAUTION = "var(--mc-fill-caution, #f2b01e)";
const HERO_RED = hex(accent.heroRed.hex);

const clamp = (lo: number, hi: number, v: number): number => Math.max(lo, Math.min(hi, v));

type Line = ComicReaderStepView["lines"][number];

const speakerOf = (line: Line): string | undefined =>
  line.speaker.kind === "hero" || line.speaker.kind === "npc" ? line.speaker.name : undefined;

function box(parent: HTMLElement, style: Partial<CSSStyleDeclaration>, tag = "div"): HTMLElement {
  const element = document.createElement(tag);
  Object.assign(element.style, { position: "absolute", boxSizing: "border-box" }, style);
  parent.append(element);
  return element;
}

function bubble(
  parent: HTMLElement,
  line: Line,
  style: Partial<CSSStyleDeclaration>,
  size: number,
  tail: "left" | "none",
): HTMLElement {
  const element = box(parent, {
    background: CARD,
    border: `3px solid ${INK}`,
    borderRadius: "16px",
    boxShadow: `5px 5px 0 ${INK}`,
    padding: "12px 16px",
    width: "fit-content",
    ...style,
  });
  element.dataset.bubble = "";
  const name = speakerOf(line);
  if (name) {
    const label = document.createElement("div");
    Object.assign(label.style, {
      color: HERO_RED,
      font: "700 11px var(--mc-font-body, sans-serif)",
      letterSpacing: "1.2px",
      textTransform: "uppercase",
      marginBottom: "4px",
    });
    label.textContent = name;
    element.append(label);
  }
  const body = document.createElement("div");
  Object.assign(body.style, {
    color: INK,
    font: `700 ${size}px/1.3 var(--mc-font-body, sans-serif)`,
    whiteSpace: "pre-wrap",
  });
  body.textContent = line.text;
  element.append(body);
  if (tail === "left") {
    const point = box(element, {
      left: "-9px",
      top: "14px",
      width: "12px",
      height: "12px",
      background: CARD,
      borderLeft: `3px solid ${INK}`,
      borderBottom: `3px solid ${INK}`,
      transform: "rotate(45deg)",
    });
    point.setAttribute("aria-hidden", "true");
  }
  return element;
}

/** A placed line: centered on its spot, kept inside the stage and below the caption, with a tail to its speaker. */
function placed(
  parent: HTMLElement,
  area: Rect,
  lit: Rect,
  minTop: number,
  step: ComicReaderStepView,
  line: Line,
): void {
  const placement = line.placement;
  if (!placement) return;
  const panel = step.panel;
  const scale = lit.width / Math.max(1, panel.w);
  const toStage = (point: PagePoint): PagePoint => ({
    x: lit.x + (point.x - panel.x) * scale,
    y: lit.y + (point.y - panel.y) * scale,
  });
  const width = Math.max(MIN_WIDTH, Math.min(260, lit.width * 0.3));
  const tails = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  Object.assign(tails.style, { position: "absolute", inset: "0", width: "100%", height: "100%", overflow: "visible" });
  parent.append(tails);
  const element = bubble(parent, line, { width: `${width}px`, maxWidth: `${width}px` }, 15, "none");
  const w = element.offsetWidth;
  const h = element.offsetHeight;
  const center = toStage(placement.bubble);
  const margin = 10;
  const x = clamp(area.x + margin, Math.max(area.x + margin, area.x + area.width - margin - w), center.x - w / 2);
  const y = clamp(
    Math.max(area.y + margin, minTop),
    Math.max(area.y + margin, minTop, area.y + area.height - margin - h),
    center.y - h / 2,
  );
  Object.assign(element.style, { left: `${x}px`, top: `${y}px` });
  if (line.speaker.kind === "narrator") return;
  // The tail points at the speaker but is capped, so a bubble set apart from them never spikes across the picture.
  const target = cappedTailTarget({ x, y, width: w, height: h }, toStage(placement.speaker));
  // A speaker inside or touching the bubble has no one to point at.
  if (target.x >= x && target.x <= x + w && target.y >= y && target.y <= y + h) return;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const horizontal = Math.abs(target.x - cx) / Math.max(1, w) > Math.abs(target.y - cy) / Math.max(1, h);
  const base = horizontal
    ? { x: target.x > cx ? x + w : x, y: clamp(y + 22, y + h - 22, target.y) }
    : { x: clamp(x + 22, x + w - 22, target.x), y: target.y > cy ? y + h : y };
  const spread = horizontal ? { x: 0, y: 10 } : { x: 10, y: 0 };
  const inward = horizontal ? { x: target.x > cx ? -6 : 6, y: 0 } : { x: 0, y: target.y > cy ? -6 : 6 };
  const points = [
    [base.x - spread.x + inward.x, base.y - spread.y + inward.y],
    [base.x + spread.x + inward.x, base.y + spread.y + inward.y],
    [target.x, target.y],
  ]
    .map((point) => point.join(","))
    .join(" ");
  const polygon = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
  polygon.setAttribute("points", points);
  polygon.setAttribute("fill", CARD);
  polygon.setAttribute("stroke", INK);
  polygon.setAttribute("stroke-width", "3");
  polygon.setAttribute("stroke-linejoin", "round");
  tails.append(polygon);
  // The tail sits under its bubble, which covers the tail's base.
  parent.append(element);
}

/** Draws the beat's lettering into `parent` (emptied by the caller), over `lit` inside the stage `area`. */
export function renderLettering(parent: HTMLElement, area: Rect, lit: Rect, step: ComicReaderStepView): void {
  let bubbleTop = area.y + 12;
  if (step.caption) {
    const caption = box(parent, {
      left: `${area.x + 12}px`,
      top: `${area.y + 12}px`,
      maxWidth: `${Math.max(MIN_WIDTH, Math.min(area.width - 24, 520))}px`,
      width: "fit-content",
      background: CAUTION,
      border: `3px solid ${hex(surface.inkOnHue.hex)}`,
      padding: "9px 12px",
      color: hex(surface.inkOnHue.hex),
      font: "italic 800 12px/1.4 var(--mc-font-body, sans-serif)",
      textTransform: "uppercase",
    });
    caption.dataset.caption = "";
    caption.textContent = step.caption;
    bubbleTop = area.y + 12 + caption.offsetHeight + 10;
  }
  if (step.sfx) {
    const sfx = box(parent, {
      right: `${area.width - (lit.x + lit.width) + 14}px`,
      top: `${lit.y + 14}px`,
      color: HERO_RED,
      font: "26px var(--mc-font-display, sans-serif)",
      transform: "rotate(-6deg)",
      whiteSpace: "nowrap",
    });
    sfx.dataset.sfx = "";
    sfx.textContent = step.sfx;
  }
  const placedHere = area.width >= PLACED_MIN_WIDTH;
  const loose = placedHere ? step.lines.filter((line) => !line.placement) : step.lines;
  if (placedHere) for (const line of step.lines) placed(parent, area, lit, bubbleTop, step, line);
  if (loose.length === 0) return;
  const belowRoom = area.y + area.height - (lit.y + lit.height) - 16;
  const rightRoom = area.x + area.width - (lit.x + lit.width) - 16;
  const stack = (style: Partial<CSSStyleDeclaration>, tail: "left" | "none", lines: readonly Line[]): void => {
    const column = box(parent, {
      display: "flex",
      flexDirection: "column",
      gap: "8px",
      alignItems: "flex-start",
      ...style,
    });
    for (const line of lines) {
      bubble(column, line, { position: "relative", maxWidth: "100%" }, 14, tail);
    }
  };
  if (rightRoom > 160) {
    const width = Math.max(MIN_WIDTH, Math.min(360, rightRoom));
    stack(
      { left: `${lit.x + lit.width + 12}px`, top: `${Math.max(bubbleTop, lit.y)}px`, width: `${width}px` },
      "left",
      loose,
    );
  } else if (belowRoom > 90) {
    stack(
      {
        left: `${lit.x + 10}px`,
        top: `${lit.y + lit.height + 10}px`,
        width: `${Math.max(MIN_WIDTH, lit.width - 20)}px`,
      },
      "none",
      loose,
    );
  } else {
    // No clear room beside or below (a full-bleed panel): over its lower edge, the reader's own last resort.
    stack(
      {
        right: `${area.width - (lit.x + lit.width) + 10}px`,
        bottom: `${area.height - (lit.y + lit.height) + 14}px`,
        width: `${Math.max(MIN_WIDTH, lit.width * 0.7)}px`,
        alignItems: "flex-end",
      },
      "none",
      loose,
    );
  }
}
