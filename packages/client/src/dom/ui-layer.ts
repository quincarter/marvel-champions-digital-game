/**
 * The layer the Lit panels (`@mc/ui`) are drawn in: one element over the Phaser canvas, inside Phaser's own DOM
 * container (`dom: { createContainer: true }`, which sits exactly over the canvas), so a DOM element placed at a layout
 * `Rect` lands where Phaser would have drawn it: in `Scale.RESIZE` mode game coordinates are the canvas's CSS pixels.
 *
 * The design tokens are not set here: they are one stylesheet on the document root (`@mc/ui` `TokensStyles`, adopted once
 * by `adoptTokens`), every surface, accent and signal color once per channel (`--mc-text-*`, `--mc-fill-*`,
 * `--mc-line-*`), the fonts and the small-type sizes. This file only toggles `data-theme` and `data-desktop` on the root
 * as the dark mode toggle and the desktop breakpoint change, and `layerVariables` stays as the computed source the
 * stylesheet is tested against (`ui-layer.test.ts`).
 *
 * Nothing here draws a screen: a scene mounts its panel with `DomRegion` (`dom/dom-region.ts`).
 */
import type Phaser from "phaser";
import { accent, font, resourceHue, signal, status, surface, type Token } from "../tokens.js";
import { colorScheme, onColorSchemeChange, schemeColor, type ColorChannel } from "../view/color-scheme.js";
import { aspectStampOf } from "../view/aspect-stamp.js";
import { desktopTypeSize } from "../view/desktop-type.js";
import { installKeyboardAvoid } from "./keyboard-avoid.js";

/** The tokens the layer exposes, by the name a stylesheet reads (`--mc-fill-ink`, `--mc-text-paper`, ...). */
const COLORS: Readonly<Record<string, Token>> = {
  void: surface.void,
  ink: surface.ink,
  paper: surface.paper,
  parchment: surface.parchment,
  card: surface.card,
  red: accent.heroRed,
  "red-deep": accent.redDeep,
  cost: signal.cost,
  heal: signal.heal,
  caution: signal.caution,
  spent: signal.spent,
  "ink-on-hue": surface.inkOnHue,
  stunned: status.stunned,
  confused: status.confused,
  tough: status.tough,
  weakened: status.weakened,
  empowered: status.empowered,
  "resource-mental": resourceHue.mental,
  "resource-physical": resourceHue.physical,
  "resource-energy": resourceHue.energy,
  "resource-wild": resourceHue.wild,
};

const ASPECTS = ["aggression", "justice", "protection", "leadership", "pool", "basic"] as const;

const CHANNELS: readonly ColorChannel[] = ["text", "fill", "line"];

/** The small sizes that grow on desktop; a stylesheet writes `var(--mc-small-11)` where Phaser would ask for 11px. */
const SMALL_SIZES = [8, 9, 10, 11, 12] as const;

const css = (hex: number): string => `#${hex.toString(16).padStart(6, "0")}`;

/** Every custom property the layer sets, for a scheme and form factor. Plain data, so a test can read it. */
export function layerVariables(scheme: "light" | "dark", desktop: boolean): Readonly<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const [name, token] of Object.entries(COLORS))
    for (const channel of CHANNELS) out[`--mc-${channel}-${name}`] = css(schemeColor(token.hex, channel, scheme));
  // The aspect chips' printed frame colors and the word's ink on each: the same in both schemes, as Phaser draws them.
  for (const aspect of ASPECTS) {
    const stamp = aspectStampOf(aspect);
    out[`--mc-fill-${aspect}`] = css(stamp.fill);
    out[`--mc-text-on-${aspect}`] = css(stamp.ink);
  }
  out["--mc-font-display"] = `"${font.display}", sans-serif`;
  out["--mc-font-body"] = `"${font.body}", sans-serif`;
  out["--mc-font-icons"] = `"${font.icons}", "${font.display}", sans-serif`;
  out["--mc-font-mono"] = `"${font.mono}", monospace`;
  for (const size of SMALL_SIZES) out[`--mc-small-${size}`] = `${desktopTypeSize(size, desktop)}px`;
  return out;
}

let layer: HTMLElement | null = null;
let desktop = false;

function paint(): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const scheme = colorScheme();
  root.dataset.theme = scheme;
  root.toggleAttribute("data-desktop", desktop);
  if (layer) layer.dataset.scheme = scheme;
}

/** The panel layer over `game`'s canvas, made on first use. */
export function uiLayer(game: Phaser.Game): HTMLElement {
  if (layer?.isConnected) return layer;
  const host = (game as unknown as { domContainer?: HTMLElement | null }).domContainer ?? document.body;
  layer = document.createElement("div");
  layer.id = "mc-ui";
  // The panels measure where they sit in it (`mc-top-bar` keeps its title clear of the dark mode tab).
  layer.dataset.mcLayer = "";
  // The size container a component's `@container mc-screen (...)` rules ask, as #mc-outlet is (`index.html`). Its size
  // comes from `inset: 0` below, so size containment does not collapse it.
  layer.style.setProperty("container", "mc-screen / size");
  // Over the whole canvas and passing every press through, except on a panel (`DomRegion` turns its own back on).
  Object.assign(layer.style, { position: "absolute", inset: "0", pointerEvents: "none", overflow: "hidden" });
  // No browser context menu over a panel, as `main.ts` has none over the canvas: a right-click is a card's Inspect.
  layer.addEventListener("contextmenu", (event) => event.preventDefault());
  host.append(layer);
  // A field in a panel stays above the on-screen keyboard (`dom/keyboard-avoid.ts`).
  installKeyboardAvoid(layer);
  paint();
  return layer;
}

/** Called from `main.ts` alongside `setDesktopType`, so small text on the panels grows and shrinks with Phaser's. */
export function setUiLayerDesktop(value: boolean): void {
  if (desktop === value) return;
  desktop = value;
  paint();
}

onColorSchemeChange(() => paint());
