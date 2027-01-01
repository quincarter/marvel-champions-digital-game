/**
 * Wires a Phaser zone to the shared card gesture (`view/hold-gesture.ts`):
 * tap acts, press-and-hold or right-click inspects, and a sideways drag
 * scrolls when the caller says the zone sits in a scrollable row.
 *
 * One binder for the table's cards (`scenes/board/tap-target.ts`), the choice
 * sheet's option rows (`scenes/choice.ts`) and `McCardTile` (`ui/widgets.ts`),
 * which used to carry three copies of the same timer-and-flags code — and the
 * same phone bug in each.
 *
 * **A press outlives the zone it began on.** The board redraws whole on every
 * state change, every art arrival and every pixel the hand scrolls
 * (`HandScroll#scrollBy`), and a redraw destroys and recreates every zone —
 * under a finger that is still down. A gesture kept in the zone's own closure
 * therefore forgot itself mid-press: a hand scroll only kept going by
 * accident, and lifting the finger at the end of one tapped whichever card had
 * arrived under it. So the live press is kept per pointer, outside any zone,
 * and a zone that receives the rest of a press it never saw begin picks it up
 * from there: a drag carries on across whatever cards pass under it, and a
 * press is only ever a tap on a control with the same `key` it began on.
 */

import type Phaser from "phaser";
import { HoldGesture, INSPECT_HOLD_MS, type AimAxis } from "../view/hold-gesture.js";
import { noteHold } from "./hold-debug.js";
import { noteRowCaught, noteTapFired, registerTap, releaseIsVoid, tapId } from "./tap.js";

export interface HoldTargetHandlers {
  /** A release that was not a hold, a right-click, a drag or a cancelled touch. */
  onTap(): void;
  /** Absent when there is nothing to read; the press is then only ever a tap. */
  onInspect?: (() => void) | undefined;
  /**
   * Asked first when a press has been held (never for a right-click): true when it took the hold as a peek (the table's
   * long-press Peek, `view/long-press-peek.ts`), and `onInspect` is then not called. The release that ends it is still
   * never a tap.
   */
  onHoldPeek?: ((pointer: Phaser.Input.Pointer) => boolean) | undefined;
  /** When given, a horizontal drag starting here scrolls instead of tapping. */
  onDrag?: ((deltaX: number) => void) | undefined;
  /** The drag ended at this speed (px/ms, signed like `onDrag`'s delta) — what a flick coasts from. */
  onDragEnd?: ((velocityPxPerMs: number) => void) | undefined;
  /** Asked as a press begins: true when it stopped a gliding row (`RowDrag.onPress`), and so is no tap and no hold. */
  onPress?: (() => boolean) | undefined;
  /** When given, a press that leaves the card pulls an arrow out of it instead (`view/drag-aim.ts`). */
  aim?: AimStart | undefined;
  /**
   * What this control *is*, stable across redraws — a card's instance id.
   * Without one, a zone recreated mid-press cannot tell it is the same control
   * and the press's release is not a tap.
   */
  key?: string | undefined;
}

export interface AimStart {
  /** Which way starts it, for this kind of pointer; null for never. */
  axis(pointer: Phaser.Input.Pointer): AimAxis | null;
  /** The press has left the card. Whoever hears it follows the pointer from here; the press is no tap and no hold. */
  begin(pointer: Phaser.Input.Pointer): void;
}

interface LivePress {
  /** `Pointer#downTime` of the press this is, so a later press never inherits it. */
  readonly downTime: number;
  readonly key: string | undefined;
  readonly gesture: HoldGesture;
}

const livePresses = new WeakMap<Phaser.Input.Pointer, LivePress>();

export function bindHoldTarget(scene: Phaser.Scene, zone: Phaser.GameObjects.Zone, handlers: HoldTargetHandlers): void {
  const { onInspect, onHoldPeek, onDrag, onDragEnd, onPress, aim, key } = handlers;

  /** The press that began on this very zone, which it always has a claim on. */
  let own: HoldGesture | null = null;

  /** The press in progress on `pointer`, when this zone has a claim on it. */
  const claim = (pointer: Phaser.Input.Pointer): HoldGesture | null => {
    const press = livePresses.get(pointer);
    if (!press || press.downTime !== pointer.downTime) return null;
    // An undecided press belongs to the control it began on. One that has
    // already become a drag or a hold belongs to that, wherever it ends.
    if (press.gesture.undecided && press.gesture !== own && (key === undefined || press.key !== key)) return null;
    return press.gesture;
  };

  zone.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
    // Another button while an arrow follows this one is no press on the card (the board lets go of the arrow).
    const before = livePresses.get(pointer);
    if (before?.gesture.aiming && before.downTime === pointer.downTime) return;
    const aims = pointer.wasTouch || pointer.leftButtonDown() ? (aim?.axis(pointer) ?? null) : null;
    const gesture = new HoldGesture({ canInspect: onInspect !== undefined, canDrag: onDrag !== undefined, aims });
    own = gesture;
    livePresses.set(pointer, { downTime: pointer.downTime, key, gesture });
    const began = gesture.down(pointer.x, pointer.y, pointer.rightButtonDown());
    noteHold(`phaser down (${began}${key ? `, ${key}` : ""})`);
    // A finger that swipes out and back to where it began was not a tap, in a row or not.
    if (onDrag || aims || pointer.wasTouch)
      followDrag(scene, pointer, gesture, onDrag ?? (() => {}), onDragEnd, () => {
        noteTapFired(scene, pointer);
        aim?.begin(pointer);
      });
    if (began === "inspect") onInspect?.();
    else if (onPress?.()) return gesture.caught();
    if (began !== "arm") return;
    // Deliberately not cancelled on `pointerout` — on a touch screen that fires
    // for a thumb rolling a few pixels past a card's edge — nor when this zone
    // is destroyed by a redraw. Whether the press is still a hold is decided
    // when the timer fires, from where the pointer is then.
    const { downTime } = pointer;
    scene.time.delayedCall(INSPECT_HOLD_MS, () => {
      const stillDown = pointer.isDown && pointer.downTime === downTime;
      const held = gesture.holdElapsed(pointer.x, pointer.y, stillDown);
      noteHold(`hold timer: down=${stillDown} inspect=${held} at ${Math.round(pointer.x)},${Math.round(pointer.y)}`);
      if (held && !onHoldPeek?.(pointer)) onInspect?.();
    });
  });
  zone.on("pointerup", (pointer: Phaser.Input.Pointer) => {
    const gesture = claim(pointer);
    livePresses.delete(pointer);
    noteHold(`phaser up (${gesture ? "claimed" : "not this zone's"})`);
    if (!gesture) return;
    // This zone judged the press (a tap, a hold, a drag): the scene's tap router must not judge it again.
    noteTapFired(scene, pointer);
    if (gesture.up(pointer.wasCanceled, pointer.x, pointer.y)) handlers.onTap();
  });

  // A press no zone judged still lands, through the scene's tap router (`ui/tap.ts`): by this card's id, whichever zone
  // saw it. A press right after a redraw does reach the new zone (`ui/fresh-zones.ts`), so what is left is a card drawn
  // during the very event that pressed or released it, and one with no `key` that was redrawn mid-press. A zone that did
  // see the press began it, so its gesture says what it was (a drag, a hold). One that no zone saw never armed the hold
  // timer, so it is a tap only if it was shorter than a hold.
  const bounds = zone.getBounds();
  registerTap(
    scene,
    zone,
    () => (key !== undefined ? `hold:${key}` : tapId("hold", bounds)),
    (pointer) => {
      // A cancelled touch comes through as a release here too.
      if (releaseIsVoid(scene, pointer)) return;
      const press = livePresses.get(pointer);
      if (press && press.downTime === pointer.downTime && press.key === key) {
        livePresses.delete(pointer);
        if (press.gesture.up(pointer.wasCanceled, pointer.x, pointer.y)) handlers.onTap();
        return;
      }
      // A right-click no zone saw go down is still Inspect, never a tap.
      if (pointer.button === 2) {
        onInspect?.();
        return;
      }
      if (pointer.upTime - pointer.downTime < INSPECT_HOLD_MS) handlers.onTap();
    },
  );
}

/**
 * A drag-only surface under a scrollable row's controls: a sideways drag that starts anywhere on it (a gap between
 * cards, the band above or below them, the caption) scrolls the row, and a press on it is never a tap. Drawn before
 * the row's controls, so a press on a card or an arrow still goes to that control. The press is recorded like any
 * card's, so a drag that ends over a card is that drag's, never the card's tap, and with `voidsCaught` one that
 * stopped the gliding row releases as no press (`releaseIsVoid`), so a tap zone sharing the surface does not answer it.
 */
export function bindDragSurface(
  scene: Phaser.Scene,
  zone: Phaser.GameObjects.Zone,
  drag: { onDrag(deltaX: number): void; onDragEnd(velocityPxPerMs: number): void; onPress?(): boolean },
  /** The surface is itself one button (facedown cards): a press that only stopped the gliding row is no tap on it. */
  voidsCaught = false,
): void {
  zone.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
    const gesture = new HoldGesture({ canInspect: false, canDrag: true });
    livePresses.set(pointer, { downTime: pointer.downTime, key: undefined, gesture });
    gesture.down(pointer.x, pointer.y, pointer.rightButtonDown());
    if (drag.onPress?.() && voidsCaught) {
      gesture.caught();
      noteRowCaught(pointer);
    }
    // Once it is a drag, the scene's tap router must not read its release as a tap on a control the surface is under
    // (a chevron's own tap, after a mouse drag that started and ended on it).
    const onDrag = (deltaX: number): void => {
      noteTapFired(scene, pointer);
      drag.onDrag(deltaX);
    };
    followDrag(scene, pointer, gesture, onDrag, drag.onDragEnd);
  });
}

/**
 * Follows one press's drag from the scene, not from the zone it began on.
 *
 * A zone only hears `pointermove` while the pointer is over it. Fed from the zones, a hand scroll stopped dead the
 * moment a thumb drifted a few pixels above or below the row, or out past the last card, and picked up again — with
 * a lurch — when it wandered back: swiping left, right and left again on a phone read as the row locking up. The
 * scene hears every move wherever it lands, so the row follows the finger for the whole press, and the listeners go
 * away with the release (or with the scene: `InputPlugin` drops every listener on shutdown).
 */
function followDrag(
  scene: Phaser.Scene,
  pointer: Phaser.Input.Pointer,
  gesture: HoldGesture,
  onDrag: (deltaX: number) => void,
  onDragEnd: ((velocityPxPerMs: number) => void) | undefined,
  onAim?: () => void,
): void {
  const { downTime } = pointer;
  const stop = (): void => {
    scene.input.off("pointermove", move);
    scene.input.off("pointerup", end);
    scene.input.off("pointerupoutside", end);
  };
  const move = (moved: Phaser.Input.Pointer): void => {
    if (moved !== pointer) return;
    // A later press on the same pointer is someone else's; this one ended somewhere nobody told us about.
    if (pointer.downTime !== downTime || !pointer.isDown) return stop();
    if (gesture.aimStarts(pointer.x, pointer.y)) {
      stop();
      return onAim?.();
    }
    const delta = gesture.dragDelta(pointer.x, scene.time.now, pointer.y);
    if (delta) onDrag(delta);
  };
  const end = (released: Phaser.Input.Pointer): void => {
    if (released !== pointer) return;
    stop();
    // The zone's own `pointerup` has already run by now (Phaser tells game objects before the scene); the gesture
    // remembers having been a drag past its own `up` for exactly this question.
    const velocity = gesture.releaseVelocity(scene.time.now);
    if (velocity !== 0) onDragEnd?.(velocity);
  };
  scene.input.on("pointermove", move);
  scene.input.on("pointerup", end);
  scene.input.on("pointerupoutside", end);
}
