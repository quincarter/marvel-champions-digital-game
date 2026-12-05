/**
 * The generated card face in the DOM: what the hover popover shows for a card with no picture (a pack that ships none, a scan
 * that did not load). Drawn from the card's own record with the same layout and text scale as the Phaser drawing
 * (`ui/generated-card-face.ts`), from the same model (`view/generated-face-model.ts`): a header strip with the cost chip and the name, the
 * type line, the stat line in words (never color alone), traits, the rules text, and the resource pips along the foot.
 * No Phaser and no worker: text is the browser's own.
 */
import { signal, surface } from "../../tokens.js";
import { faceScaleOf, statLineOf, type GeneratedFaceModel } from "../../view/generated-face-model.js";
import {
  RESOURCE_GLYPH_FAMILY,
  iconFontReady,
  resourceFill,
  resourceGlyph,
  resourceInk,
} from "../../view/resource-glyphs.js";

const css = (hex: number): string => `#${hex.toString(16).padStart(6, "0")}`;
const INK = `var(--mc-text-ink, ${css(surface.ink.hex)})`;
const PAPER = `var(--mc-fill-paper, ${css(surface.paper.hex)})`;
const COST = `var(--mc-fill-cost, ${css(signal.cost.hex)})`;

function line(text: string, size: number, opacity: number, weight: number, lines: number): HTMLElement | null {
  if (text === "") return null;
  const el = document.createElement("div");
  el.textContent = text;
  Object.assign(el.style, {
    fontSize: `${size}px`,
    opacity: String(opacity),
    fontWeight: String(weight),
    lineHeight: "1.25",
    overflow: "hidden",
    display: "-webkit-box",
    webkitBoxOrient: "vertical",
    webkitLineClamp: String(lines),
    margin: `0 0 ${Math.round(2 * 1)}px`,
  });
  return el;
}

/** The face as an element `width` by `height` pixels. */
export function renderGeneratedFace(model: GeneratedFaceModel, width: number, height: number): HTMLElement {
  const s = faceScaleOf(width);
  const pad = Math.max(3, Math.round(5 * s));
  const headerH = Math.round(Math.max(18, 24 * s));
  const root = document.createElement("div");
  root.className = "mc-generated-face";
  Object.assign(root.style, {
    position: "relative",
    boxSizing: "border-box",
    width: `${width}px`,
    height: `${height}px`,
    background: PAPER,
    color: INK,
    border: `2px solid ${INK}`,
    overflow: "hidden",
    fontFamily: "var(--mc-font-body, sans-serif)",
  });

  const header = document.createElement("div");
  Object.assign(header.style, {
    display: "flex",
    alignItems: "center",
    height: `${headerH}px`,
    borderBottom: `2px solid ${INK}`,
    boxSizing: "content-box",
    overflow: "hidden",
  });
  if (model.cost !== null) {
    const chip = document.createElement("div");
    chip.textContent = String(model.cost);
    Object.assign(chip.style, {
      flex: "none",
      width: `${Math.round(headerH * 0.85)}px`,
      height: "100%",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      background: COST,
      color: PAPER,
      fontWeight: "800",
      fontSize: `${Math.round(14 * s)}px`,
    });
    header.append(chip);
  }
  const name = document.createElement("div");
  name.textContent = model.name;
  Object.assign(name.style, {
    padding: `0 ${pad}px`,
    fontWeight: "800",
    fontSize: `${Math.round(13 * s)}px`,
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  });
  header.append(name);
  root.append(header);

  const body = document.createElement("div");
  Object.assign(body.style, {
    padding: `${Math.round(3 * s)}px ${pad}px 0`,
    height: `calc(100% - ${headerH + 2}px)`,
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
  });
  for (const el of [
    line(model.typeLine, Math.round(9 * s), 0.8, 700, 1),
    line(statLineOf(model.stats), Math.round(9 * s), 1, 800, 2),
    line(model.traits.join(" · "), Math.round(8 * s), 0.75, 700, 1),
  ])
    if (el) body.append(el);

  const rules = document.createElement("div");
  rules.className = "mc-generated-face-rules";
  rules.textContent = model.rulesText;
  Object.assign(rules.style, {
    flex: "1 1 auto",
    minHeight: "0",
    overflow: "hidden",
    fontSize: `${Math.max(7, Math.round(8.5 * s))}px`,
    lineHeight: "1.6",
    opacity: "0.95",
    paddingTop: "2px",
    whiteSpace: "pre-wrap",
  });
  body.append(rules);

  if (model.resourceIcons.length > 0) {
    const pip = Math.round(Math.max(10, 13 * s));
    // The Champions resource icons, as on the canvas face (#1135); the letters only until the icon font has loaded.
    const useIcons = iconFontReady();
    const pips = document.createElement("div");
    Object.assign(pips.style, { flex: "none", display: "flex", gap: "3px", padding: `${pad}px 0` });
    for (const icon of model.resourceIcons.slice(0, 6)) {
      const el = document.createElement("div");
      el.textContent = resourceGlyph(icon, useIcons);
      Object.assign(el.style, {
        width: `${pip}px`,
        height: `${pip}px`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: `var(--mc-fill-resource-${icon}, ${css(resourceFill(icon))})`,
        color: css(resourceInk(icon)),
        outline: `1px solid ${css(surface.ink.hex)}`,
        outlineOffset: "-1px",
        fontWeight: "700",
        fontSize: `${useIcons ? pip : Math.round(8 * s)}px`,
        ...(useIcons ? { fontFamily: RESOURCE_GLYPH_FAMILY, fontWeight: "400" } : {}),
      });
      pips.append(el);
    }
    body.append(pips);
  }
  root.append(body);
  return root;
}
