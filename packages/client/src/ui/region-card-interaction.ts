/**
 * The card interaction a panel region owns for its scene, in one call: the card events the panel's pictures raise
 * (`CardEvents`), the hover popover they feed (`HoverPreview`), mouse moves forwarded through the panel, the popover's
 * cut-out hole, and the Inspect launch. It returns one disposable, so a scene's shutdown is one line and the order
 * (events, then popover, then region wiring) lives here once.
 *
 *   this.#cardUi = bindRegionCards(this, region, { fallbackFace: { kind: "hero" }, blocked: () => this.#typing });
 *   // on shutdown: this.#cardUi.destroy();
 */
import type { DomRegion } from "../dom/dom-region.js";
import { CardEvents } from "../dom/card-events.js";
import { SCENES } from "../scenes/keys.js";
import { HoverPreview, screenHoverArea } from "./card-hover-preview.js";

export interface RegionCardOptions {
  /** The face Inspect opens when the picture names no face (a hero's picture: `{ kind: "hero" }`). Unused with `inspect`. */
  readonly fallbackFace?: unknown;
  /**
   * What a hold on a picture does: omitted, it launches the Inspect scene for the card; a function replaces that (a scene
   * that opens its own sheet or chooses the face); `null` means none (a screen whose tiles inspect through their own hold).
   */
  readonly inspect?: ((cardId: string, face: unknown) => void) | null;
  /** The scene's own modals: the popover does not show while it says true. */
  readonly blocked?: () => boolean;
  /** The covering scenes that sit under this one and so do not block its popover (`screenHoverArea`). */
  readonly beneath?: readonly string[];
}

export interface RegionCards {
  readonly cards: CardEvents;
  readonly hover: HoverPreview;
  /** Releases the forwarding and hole this registered, the popover and the events. Idempotent. */
  destroy(): void;
}

export function bindRegionCards(scene: Phaser.Scene, region: DomRegion, options: RegionCardOptions): RegionCards {
  const cards = new CardEvents(region);
  if (options.inspect === undefined) {
    cards.onInspect = (cardId, face) =>
      scene.scene.launch(SCENES.inspect, { card: { cardId, face: face ?? options.fallbackFace } });
  } else if (options.inspect !== null) {
    cards.onInspect = options.inspect;
  }
  const hover = new HoverPreview(scene, {
    cardIds: () => cards.hovered(),
    area: (pointer) =>
      screenHoverArea(scene, pointer, {
        ...(options.beneath ? { beneath: options.beneath } : {}),
        ...(options.blocked ? { blocked: options.blocked } : {}),
      }),
  });
  // The popover is drawn in the canvas, so its box is left out of the panel; the picture raises the events.
  const stopForwarding = region.forwardMouseMoves(() => hover.suppress());
  const clearHoles = region.setHoles(() => {
    const popover = hover.shownRect;
    return popover ? [popover] : [];
  });
  let destroyed = false;
  return {
    cards,
    hover,
    destroy: () => {
      if (destroyed) return;
      destroyed = true;
      // The region's own registrations first, so nothing calls into the popover once it is gone.
      stopForwarding();
      clearHoles();
      hover.destroy();
      cards.destroy();
    },
  };
}
