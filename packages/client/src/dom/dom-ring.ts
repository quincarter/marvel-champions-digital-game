/**
 * The keyboard and pad focus ring, drawn in the panel layer (`dom/ui-layer.ts`) for a screen whose content is a DOM
 * panel: a Phaser ring would be drawn under the panel. It looks like `McSelectionRing`'s focus ring: Hero Red, 3px,
 * `selectionRing.offset` outside the stop, a white edge under the red so it reads on a red button, and the faint red
 * glow outside that. A pulse (a prompt, not focus) fades as Phaser's does, unless motion is reduced.
 *
 * Pass `domFocusRing` as a `FocusRoute`'s `ring` (`scenes/focus-route.ts`).
 */
import type Phaser from "phaser";
import { selectionRing } from "../tokens.js";
import type { FocusRing } from "../scenes/focus-route.js";
import type { Rect } from "../view/layout.js";
import { uiLayer } from "./ui-layer.js";
import { composedContains, deepActiveElement } from "./element-stops.js";
import { isTextEntry } from "../view/keyboard-intent.js";
import { ringZIndex, sceneInputCovered, sceneLayerState } from "./dom-region.js";

const css = (hex: number): string => `#${hex.toString(16).padStart(6, "0")}`;

/** The ring's box and look for a stop at `rect`, as plain data a test can read. */
export function ringStyle(rect: Rect, color: number = selectionRing.color.hex): Readonly<Record<string, string>> {
  const { offset, width, focusEdgeExtra } = selectionRing;
  // Phaser strokes centered on the ring's outer rect; a CSS border sits inside the box, so the box is grown by half.
  const half = width / 2;
  const edge = focusEdgeExtra / 2;
  const glow = `rgba(${(color >> 16) & 0xff}, ${(color >> 8) & 0xff}, ${color & 0xff}, ${selectionRing.glowAlpha})`;
  return {
    left: `${rect.x - offset - half}px`,
    top: `${rect.y - offset - half}px`,
    width: `${rect.width + (offset + half) * 2}px`,
    height: `${rect.height + (offset + half) * 2}px`,
    border: `${width}px solid ${css(color)}`,
    boxShadow: `0 0 0 ${edge}px ${css(selectionRing.focusEdge)}, inset 0 0 0 ${edge}px ${css(selectionRing.focusEdge)}, 0 0 0 ${edge + 1.5}px ${glow}`,
  };
}

/** A pop-up's slide and fade (the Lit pop-up), which its focus ring moves and fades with. */
export const ringMotion = new WeakMap<Phaser.Scene, { readonly y: number; readonly alpha: number }>();

/**
 * The attribute the route ring puts on the control it frames while it has the browser's focus. The panel controls' native
 * `:focus-visible` outlines skip a control that has it (`:focus-visible:not([data-route-ring])`), so the route ring is the
 * one visible ring for that control. A control that has focus but is not the ring's target keeps its own outline: nothing is
 * hidden layer-wide, and real DOM focus is never moved by the ring (the route gives its target focus, `focusStopElement`).
 */
export const ROUTE_RING_ATTRIBUTE = "data-route-ring";

/** A ring that is fading out is not a ring: below this opacity it no longer claims a control's outline. */
const VISIBLE_OPACITY = 0.05;

const STATE_EVENTS = ["postupdate", "sleep", "pause", "wake", "resume"] as const;

class DomFocusRing implements FocusRing {
  /** Outer wrapper: the box, display and the camera-fade opacity (`#sync`). The pulse never runs on it. */
  readonly #element: HTMLDivElement;
  /** Inner ring: the border and glow, and the only element the pulse animates, so a running CSS animation can't
   *  override the wrapper's inline opacity while the camera fades. */
  readonly #ring: HTMLDivElement;
  readonly #color: number | undefined;
  readonly #scene: Phaser.Scene;
  readonly #passes: ReadonlySet<string> | undefined;
  /** Shown by the route (`show`), as against hidden with its scene (an overlay above, a sleeping scene). */
  #wanted = false;
  /** The control the route says this ring frames, the one it marks while it has focus, and whether it counted as drawn. */
  #target: Element | null = null;
  #marked: Element | null = null;
  #drawn = false;
  /** Focus moving inside or out of the target (a control that hands focus to its inner button) re-reads which part is marked. */
  readonly #refocus = (): void => this.#markTarget();

  constructor(scene: Phaser.Scene, color: number | undefined, passes?: ReadonlySet<string>) {
    this.#color = color;
    this.#passes = passes;
    this.#scene = scene;
    this.#element = document.createElement("div");
    this.#element.className = "mc-focus-ring";
    Object.assign(this.#element.style, {
      position: "absolute",
      pointerEvents: "none",
      boxSizing: "border-box",
      zIndex: "10",
      display: "none",
    });
    this.#ring = document.createElement("div");
    Object.assign(this.#ring.style, { position: "absolute", inset: "0", boxSizing: "border-box" });
    this.#element.append(this.#ring);
    uiLayer(scene.game).append(this.#element);
    // It shows, hides and fades with its scene, as the scene's panel does (`dom/dom-region.ts`), and goes with it.
    for (const event of STATE_EVENTS) scene.events.on(event, this.#sync, this);
    scene.events.once("shutdown", this.destroy, this);
    scene.events.once("destroy", this.destroy, this);
  }

  #sync(): void {
    const { shown, opacity } = sceneLayerState(this.#scene, this.#passes);
    // A panel left drawn under a pop-up (a dimmed overlay) takes no input, so its ring must not show through the pop-up.
    const covered = sceneInputCovered(this.#scene, this.#passes);
    const visible = this.#wanted && shown && !covered;
    this.#element.style.display = visible ? "block" : "none";
    const moving = ringMotion.get(this.#scene);
    const effective = opacity * (moving?.alpha ?? 1);
    // Marks and unmarks only where the ring starts or stops counting (a fade to nothing included), not every frame.
    const drawn = visible && effective > VISIBLE_OPACITY;
    if (drawn !== this.#drawn) {
      this.#drawn = drawn;
      this.#markTarget();
    }
    this.#element.style.opacity = String(effective);
    this.#element.style.transform = moving && moving.y !== 0 ? `translateY(${moving.y}px)` : "";
    // Over its own scene's panel and under the panel of a scene drawn above (`panelZIndex`).
    const scenes = this.#scene.game.scene.scenes.map((other) => ({ key: other.sys.settings.key }));
    this.#element.style.zIndex = String(ringZIndex(scenes, this.#scene.sys.settings.key));
  }

  get graphics(): { readonly visible: boolean } {
    return { visible: this.#element.isConnected && this.#element.style.display !== "none" };
  }

  /** The control this ring frames, if it is the one with focus (and not a text field); null otherwise. */
  #markTarget(): void {
    let next: Element | null = null;
    if (this.#drawn && this.#target) {
      const active = deepActiveElement();
      if (active && composedContains(this.#target, active) && !isTextEntry(active)) next = active;
    }
    this.#setMark(next);
  }

  #setMark(next: Element | null): void {
    if (next === this.#marked) return;
    this.#marked?.removeAttribute(ROUTE_RING_ATTRIBUTE);
    this.#marked = next;
    next?.setAttribute(ROUTE_RING_ATTRIBUTE, "");
  }

  /** Follows the target's own focus events (they cross shadow roots) while it is the ring's control. */
  #setTarget(target: Element | null): void {
    if (target === this.#target) return;
    for (const type of ["focusin", "focusout"]) this.#target?.removeEventListener(type, this.#refocus);
    this.#target = target;
    for (const type of ["focusin", "focusout"]) target?.addEventListener(type, this.#refocus);
  }

  show(rect: Rect, mode: "static" | "pulse", reducedMotion: boolean, target: Element | null = null): void {
    this.#wanted = true;
    this.#setTarget(target);
    const { left, top, width, height, ...look } = ringStyle(rect, this.#color);
    Object.assign(this.#element.style, { left, top, width, height });
    Object.assign(this.#ring.style, look);
    this.#sync();
    this.#markTarget();
    this.#ring.style.animation =
      mode === "pulse" && !reducedMotion
        ? `mc-ring-pulse ${selectionRing.pulseMs}ms ease-in-out infinite alternate`
        : "none";
  }

  hide(): void {
    this.#wanted = false;
    this.#element.style.display = "none";
    this.#drawn = false;
    this.#setMark(null);
    this.#setTarget(null);
  }

  destroy(): void {
    for (const event of STATE_EVENTS) this.#scene.events.off(event, this.#sync, this);
    this.#scene.events.off("shutdown", this.destroy, this);
    this.#scene.events.off("destroy", this.destroy, this);
    this.#drawn = false;
    this.#setMark(null);
    this.#setTarget(null);
    this.#element.remove();
  }
}

let keyframesAdded = false;

/**
 * A `FocusRoute` `ring` for a screen whose stops are on a DOM panel. `passes`: the scenes the ring stays shown under
 * (`DomRegion`'s `shownUnder`).
 */
export function domFocusRing(scene: Phaser.Scene, color: number | undefined, passes?: ReadonlySet<string>): FocusRing {
  if (!keyframesAdded) {
    keyframesAdded = true;
    const style = document.createElement("style");
    style.textContent = "@keyframes mc-ring-pulse { from { opacity: 1; } to { opacity: 0.45; } }";
    document.head.append(style);
  }
  return new DomFocusRing(scene, color, passes);
}
