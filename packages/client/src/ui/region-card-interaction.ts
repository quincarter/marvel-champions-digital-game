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
import type { HoverCardIdRect } from "../view/card-hover.js";
import type { Rect } from "../view/layout.js";
import { HoverPreview, screenHoverArea } from "./card-hover-preview.js";

export interface RegionCardOptions {
  /** The face Inspect opens when the picture names no face (a hero's picture: `{ kind: "hero" }`). */
  readonly fallbackFace?: unknown;
  /** The scene's own modals: the popover does not show while it says true. */
  readonly blocked?: () => boolean;
  /** The covering scenes that sit under this one and so do not block its popover (`screenHoverArea`). */
  readonly beneath?: readonly string[];
  /** The popover's whole area rule, for a scene whose rule is not the shared one (it replaces `blocked` and `beneath`). */
  readonly area?: (pointer: Phaser.Input.Pointer) => Rect | null;
  /** Inspect, when the scene's own rule opens it (a card record it holds, a held pick); replaces the plain launch. */
  readonly onInspect?: (cardId: string, face: unknown) => void;
  /** Adds what the popover needs for a picture whose card no pool has (see `CardEvents.enrich`). */
  readonly enrich?: CardEvents["enrich"];
  /** The card record of a picture whose card is in no installed pool (see `CardEvents.recordOf`). */
  readonly recordOf?: CardEvents["recordOf"];
  /** The hovered pictures the popover shows, from what the events say is under the pointer (a different picture per slot). */
  readonly cardIds?: (hovered: ReadonlyMap<string, HoverCardIdRect>) => ReadonlyMap<string, HoverCardIdRect>;
}

export interface RegionCards {
  readonly cards: CardEvents;
  readonly hover: HoverPreview;
  /** Releases the events, the popover and (through the region's own teardown) the forwarding and hole. */
  destroy(): void;
}

export function bindRegionCards(scene: Phaser.Scene, region: DomRegion, options: RegionCardOptions): RegionCards {
  const cards = new CardEvents(region);
  if (options.enrich) cards.enrich = options.enrich;
  if (options.recordOf) cards.recordOf = options.recordOf;
  cards.onInspect =
    options.onInspect ??
    ((cardId, face) => scene.scene.launch(SCENES.inspect, { card: { cardId, face: face ?? options.fallbackFace } }));
  const hover = new HoverPreview(scene, {
    cardIds: () => (options.cardIds ? options.cardIds(cards.hovered()) : cards.hovered()),
    area:
      options.area ??
      ((pointer) =>
        screenHoverArea(scene, pointer, {
          ...(options.beneath ? { beneath: options.beneath } : {}),
          ...(options.blocked ? { blocked: options.blocked } : {}),
        })),
  });
  // The popover is drawn in the canvas, so its box is left out of the panel; the picture raises the events.
  region.forwardMouseMoves(() => hover.suppress());
  region.setHoles(() => {
    const popover = hover.shownRect;
    return popover ? [popover] : [];
  });
  return {
    cards,
    hover,
    destroy: () => {
      hover.destroy();
      cards.destroy();
    },
  };
}
