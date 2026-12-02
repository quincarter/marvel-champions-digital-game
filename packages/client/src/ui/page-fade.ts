/**
 * A routed page's screen fade, in the DOM: the same fade a Phaser screen has (`ui/transitions.ts`), as one overlay in the void
 * colour over the page. A screen fades in from the void (`fadeScreenIn`: linear over `motion.screenFadeMs`) and out to it
 * (`goToScreen`'s camera fade-out, whose own start the page mirrors with `out`), and holds on the void while its data arrives
 * (`holdScreenFor`, at most `motion.screenHoldMaxMs`). Reduced motion: no fade, the page is simply there and gone.
 */
import { appSession } from "../session.js";
import { motion, surface } from "../tokens.js";

const css = (hex: number): string => `#${hex.toString(16).padStart(6, "0")}`;

export class PageFade {
  readonly #overlay: HTMLDivElement;

  /** The overlay starts opaque: a page is on the void until it says it is ready (`in`). */
  constructor(host: HTMLElement) {
    this.#overlay = document.createElement("div");
    this.#overlay.className = "mc-page-fade";
    Object.assign(this.#overlay.style, {
      position: "absolute",
      inset: "0",
      background: css(surface.void.hex),
      opacity: "1",
      pointerEvents: "none",
      zIndex: "100",
    });
    host.append(this.#overlay);
  }

  get #reduced(): boolean {
    return appSession().settings.reducedMotion;
  }

  #to(opacity: number, ms: number, block: boolean, color?: string): void {
    if (color) this.#overlay.style.background = color;
    const instant = this.#reduced || ms <= 0;
    this.#overlay.style.transition = instant ? "none" : `opacity ${ms}ms linear`;
    this.#overlay.style.opacity = String(opacity);
    // Blocks the page presses only while it is on the way out: a screen held on the void is pressable, as a Phaser one is.
    this.#overlay.style.pointerEvents = block ? "auto" : "none";
  }

  /** Fades in from the void. */
  in(ms: number = motion.screenFadeMs): void {
    this.#to(0, ms, false, css(surface.void.hex));
  }

  /** Fades out to `rgb` (the camera fade's colour; the void by default), as a Phaser screen fades out. */
  out(ms: number = motion.screenFadeMs, rgb?: { r: number; g: number; b: number }): void {
    this.#to(1, ms, true, rgb ? `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})` : css(surface.void.hex));
  }

  /** The current opacity, 1 (on the void) to 0 (the page), for tests. */
  get opacity(): number {
    return Number(this.#overlay.style.opacity);
  }

  destroy(): void {
    this.#overlay.remove();
  }
}
