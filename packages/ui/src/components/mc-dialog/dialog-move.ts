/**
 * Moving a `movable` dialog's box: by a drag on its title bar (mouse, pen or touch) and by the arrows on its handle. The
 * box's place is its top left corner in the host's own pixels, always wholly inside the host; CSS clamps the same place
 * again (`mc-dialog.styles.ts`), so a smaller window never leaves the box off screen.
 */
import { layoutScale } from "../../shared/layout-scale.js";
import type { DialogPlace } from "./mc-dialog.types.js";

/** How far one arrow press moves the box. */
export const MOVE_STEP = 24;

export type MoveDirection = "up" | "down" | "left" | "right";

interface Size {
  readonly width: number;
  readonly height: number;
}

export function clampPlace(place: DialogPlace, box: Size, bounds: Size): DialogPlace {
  const inside = (at: number, size: number, room: number): number => Math.round(Math.max(0, Math.min(at, room - size)));
  return { x: inside(place.x, box.width, bounds.width), y: inside(place.y, box.height, bounds.height) };
}

/** One arrow press from `from`; null when the box is already against that edge. */
export function steppedPlace(from: DialogPlace, direction: MoveDirection, box: Size, bounds: Size): DialogPlace | null {
  const dx = direction === "left" ? -MOVE_STEP : direction === "right" ? MOVE_STEP : 0;
  const dy = direction === "up" ? -MOVE_STEP : direction === "down" ? MOVE_STEP : 0;
  const to = clampPlace({ x: from.x + dx, y: from.y + dy }, box, bounds);
  return to.x === from.x && to.y === from.y ? null : to;
}

const sizeOf = (element: HTMLElement): Size => ({ width: element.offsetWidth, height: element.offsetHeight });

export class DialogMove {
  #drag: { id: number; x0: number; y0: number; from: DialogPlace } | null = null;

  constructor(
    private readonly host: HTMLElement,
    private readonly box: () => HTMLElement | null,
    private readonly moveTo: (place: DialogPlace) => void,
  ) {}

  down = (event: PointerEvent): void => {
    const box = this.box();
    if (!box || this.#drag || (event.pointerType === "mouse" && event.button !== 0)) return;
    // A button on the bar (Close, Pop out) is a press of its own; the handle is the one that drags.
    for (const node of event.composedPath()) {
      if (node === event.currentTarget) break;
      if (node instanceof HTMLElement && /^(button|mc-popup-button)$/.test(node.localName)) {
        if (!node.classList.contains("move")) return;
      }
    }
    this.#drag = {
      id: event.pointerId,
      x0: event.clientX,
      y0: event.clientY,
      from: { x: box.offsetLeft, y: box.offsetTop },
    };
    (event.currentTarget as Element).setPointerCapture?.(event.pointerId);
    event.preventDefault();
  };

  move = (event: PointerEvent): void => {
    const drag = this.#drag;
    const box = this.box();
    if (!drag || !box || event.pointerId !== drag.id) return;
    const scale = layoutScale(box);
    const to = {
      x: drag.from.x + (event.clientX - drag.x0) / scale.x,
      y: drag.from.y + (event.clientY - drag.y0) / scale.y,
    };
    this.moveTo(clampPlace(to, sizeOf(box), sizeOf(this.host)));
  };

  up = (event: PointerEvent): void => {
    if (event.pointerId === this.#drag?.id) this.#drag = null;
  };

  /** Lets go of a drag under way (the dialog left the page: its pointerup will never come). */
  cancel(): void {
    this.#drag = null;
  }

  /** One arrow press while the handle has the arrows (it keeps them at an edge too). False when nothing moved. */
  step(direction: MoveDirection): boolean {
    const box = this.box();
    if (!box) return false;
    const to = steppedPlace({ x: box.offsetLeft, y: box.offsetTop }, direction, sizeOf(box), sizeOf(this.host));
    if (to) this.moveTo(to);
    return to !== null;
  }
}
