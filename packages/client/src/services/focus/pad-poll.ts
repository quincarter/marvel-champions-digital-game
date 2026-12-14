/**
 * Controller input for the pages the router renders: the page-side twin of `scenes/board/input.ts#bindGamepad`, built from the
 * same helpers so a pad behaves the same on a page as on a scene.
 *
 * It reads every connected pad from the browser on a timer that runs only while one is connected, and per pad:
 *  - uses only pads in the standard button order (`padLayoutUsableHere`), and says so once for any other;
 *  - holds everything while the Guide / Steam / PS button is down (a system chord is not the game's), noting the pad as the
 *    input in use (`notePadInput`) so the glyphs and the ring follow it;
 *  - turns a new button press into its intent after the Switch-layout swap (`usesNintendoSwap`, `physicalIndexOf`), and
 *    drops a press that began while something else owned the pad (`createPressGuard`);
 *  - walks the focus from the D-pad and the left stick with one repeater (`createPadRepeater`: deadzone, hysteresis, hold to
 *    repeat), a direction held when the page is released does not repeat;
 *  - scrolls from the right stick, on a standard pad only.
 */
import { notePadInput } from "../../platform/input-device.js";
import { appSession } from "../../session.js";
import { GAMEPAD_AXIS, GAMEPAD_BUTTON, gamepadIntentFor, type GamepadIntent } from "../../view/gamepad.js";
import { padIdentityOf, physicalIndexOf, resolvePadFamily, usesNintendoSwap } from "../../view/pad-family.js";
import { padButtonClaimedElsewhere } from "../../view/pad-claim.js";
import { padLayoutUsableHere, rightStickReadable } from "../../view/pad-mapping.js";
import { createPressGuard } from "../../view/pad-press-guard.js";
import { createPadRepeater, scrollDelta, stickDirection } from "../../view/pad-repeat.js";
import type { FocusDirection } from "../../view/spatial-nav.js";

/** How often a connected pad is read. */
export const PAD_POLL_MS = 16;

const DPAD: ReadonlyArray<readonly [number, FocusDirection]> = [
  [GAMEPAD_BUTTON.dpadUp, "up"],
  [GAMEPAD_BUTTON.dpadDown, "down"],
  [GAMEPAD_BUTTON.dpadLeft, "left"],
  [GAMEPAD_BUTTON.dpadRight, "right"],
];
const DPAD_INDICES: ReadonlySet<number> = new Set(DPAD.map(([index]) => index));

/** The slice of `window` the poll uses. */
export type PadWindow = Pick<
  Window,
  "addEventListener" | "removeEventListener" | "setInterval" | "clearInterval" | "navigator"
>;

/** Which pad pressed (its index) and which physical button (its raw index, before the Switch-layout swap). */
export interface PadPress {
  readonly pad: number;
  readonly button: number;
}

export interface PadPollOptions {
  /** True while something else owns the pad (a prompt over the page, the page blocked): nothing is fired, nothing repeats. */
  readonly held: () => boolean;
  /** A new press, with the pad and button it came from (none for a direction the repeater fires). */
  readonly onIntent: (intent: GamepadIntent, press?: PadPress) => void;
  /**
   * A button let go, as the intent its press was, with the pad and button (a held Inspect ends only on its own release).
   * Told even while the pad is held.
   */
  readonly onRelease?: (intent: GamepadIntent, press: PadPress) => void;
  /**
   * Pad pad was unplugged (or is no longer listed), or its system button is down: a gesture it began is dropped, since its
   * release may never be told.
   */
  readonly onPadInterrupted?: (pad: number) => void;
  /** LT or RT pressed (they are layers on the board and have no navigation intent). */
  readonly onTrigger?: (trigger: "lt" | "rt") => void;
  /** The right stick, as pixels to scroll (positive down) for the time since the last read. */
  readonly onStick?: (dx: number, dy: number, dtMs: number) => void;
  readonly now?: () => number;
}

interface PadLike {
  readonly id: string;
  readonly index: number;
  readonly connected: boolean;
  readonly mapping?: string;
  readonly buttons: readonly { readonly pressed: boolean }[];
  readonly axes: readonly number[];
}

/** Whether this pad's face buttons are read with the Switch layout's swap. */
function swapOf(identity: ReturnType<typeof padIdentityOf>): boolean {
  const settings = appSession().settings;
  return usesNintendoSwap(resolvePadFamily(settings.padGlyphFamily, identity), settings.nintendoLayout, identity);
}

/** Starts reading pads on `win`; returns the way to stop. Nothing runs while no pad is connected. */
export function pollPad(win: PadWindow, options: PadPollOptions): () => void {
  const now = options.now ?? (() => performance.now());
  const ignored = new Set<string>();
  const guard = createPressGuard();
  const repeater = createPadRepeater();
  const leftSticks = new Map<number, FocusDirection | null>();
  /** Buttons that were down at the last read, per pad. */
  const downBefore = new Map<number, Set<number>>();
  let frame = 0;
  let last = now();
  let timer: number | null = null;

  const usable = (pad: PadLike): boolean => {
    if (padLayoutUsableHere(pad.mapping)) return true;
    if (!ignored.has(pad.id)) {
      ignored.add(pad.id);
      console.info(`Gamepad "${pad.id}" reports mapping "${pad.mapping}", not "standard"; ignoring it.`);
    }
    return false;
  };
  const pads = (): PadLike[] =>
    [...(win.navigator.getGamepads?.() ?? [])].filter((pad): pad is Gamepad => !!pad?.connected);

  const poll = (): void => {
    frame++;
    const at = now();
    const delta = Math.max(0, at - last);
    last = at;
    const held = options.held();
    let direction: FocusDirection | null = null;
    let lean: FocusDirection | null = null;
    let scroll: { dx: number; dy: number } | null = null;
    const liveDown: number[] = [];
    const seen = new Set<number>();
    for (const pad of pads()) {
      if (!usable(pad)) continue;
      seen.add(pad.index);
      const identity = padIdentityOf(pad.id);
      const down = new Set<number>();
      pad.buttons.forEach((button, index) => {
        if (button.pressed) down.add(index);
      });
      // A button already down when the pad is first seen began before the page: it is not a press (as Phaser seeds its Button).
      const before = downBefore.get(pad.index) ?? down;
      downBefore.set(pad.index, down);
      for (const index of down) liveDown.push(index);
      // A system chord (Guide / Steam / PS) in progress: nothing it presses belongs to the page.
      // Its releases are not the page's either, so a gesture the pad began is dropped here rather than left waiting for one.
      if (down.has(GAMEPAD_BUTTON.home)) {
        notePadInput(identity);
        options.onPadInterrupted?.(pad.index);
        continue;
      }
      let touched = false;
      for (const [index, dir] of DPAD) {
        if (down.has(index)) {
          direction ??= dir;
          touched = true;
        }
      }
      const stick = stickDirection(
        pad.axes[GAMEPAD_AXIS.leftX] ?? 0,
        pad.axes[GAMEPAD_AXIS.leftY] ?? 0,
        leftSticks.get(pad.index) ?? null,
      );
      leftSticks.set(pad.index, stick);
      if (stick !== null) {
        lean ??= stick;
        touched = true;
      }
      // An unmapped pad's right-stick slots may hold some other axis: only a standard pad scrolls.
      const scrolled = rightStickReadable(pad.mapping)
        ? scrollDelta(pad.axes[GAMEPAD_AXIS.rightX] ?? 0, pad.axes[GAMEPAD_AXIS.rightY] ?? 0, delta)
        : null;
      if (scrolled !== null) {
        scroll ??= scrolled;
        touched = true;
      }
      for (const index of down) {
        if (before.has(index)) continue;
        // A new press: the pad is the input in use, whether or not the page takes it.
        notePadInput(identity);
        // The D-pad is the repeater's, so a press is not delivered twice.
        if (DPAD_INDICES.has(index)) continue;
        // Read again for each press: an earlier press in this read may have opened something that owns the pad now.
        if (held || !guard.allows(frame, index) || options.held()) continue;
        if (index === GAMEPAD_BUTTON.l2 || index === GAMEPAD_BUTTON.r2) {
          options.onTrigger?.(index === GAMEPAD_BUTTON.l2 ? "lt" : "rt");
          continue;
        }
        const meaning = physicalIndexOf(index, swapOf(identity));
        // A button a scene has claimed (the ready check toast's answers) is that scene's: no page is a scene, so any claim holds it.
        if (padButtonClaimedElsewhere("", meaning)) continue;
        const intent = gamepadIntentFor(meaning);
        if (intent) options.onIntent(intent, { pad: pad.index, button: index });
      }
      for (const index of before) {
        if (down.has(index) || DPAD_INDICES.has(index) || !options.onRelease) continue;
        const intent = gamepadIntentFor(physicalIndexOf(index, swapOf(identity)));
        if (intent) options.onRelease(intent, { pad: pad.index, button: index });
      }
      if (touched) notePadInput(identity);
    }
    // A pad the browser no longer lists, before (or without) its disconnect event: its held buttons will never be released.
    for (const index of [...downBefore.keys()]) {
      if (seen.has(index)) continue;
      downBefore.delete(index);
      leftSticks.delete(index);
      options.onPadInterrupted?.(index);
    }
    if (held) guard.noteHeld(frame, liveDown);
    const fire = repeater.update(direction ?? lean, at, !held);
    if (fire && !options.held()) options.onIntent(fire);
    if (scroll && !held) options.onStick?.(scroll.dx, scroll.dy, delta);
  };

  const start = (): void => {
    if (timer === null) {
      last = now();
      timer = win.setInterval(poll, PAD_POLL_MS);
    }
  };
  const stop = (): void => {
    if (timer !== null) win.clearInterval(timer);
    timer = null;
    downBefore.clear();
    leftSticks.clear();
  };
  // One pad leaving must not end the others' reads: forget only the departed pad's history (so a replacement at the same
  // index is seeded fresh, as a pad first seen), and stop the timer only when no pad is left.
  const departed = (event?: Event): void => {
    const gone = (event as GamepadEvent | undefined)?.gamepad?.index;
    if (gone !== undefined) {
      downBefore.delete(gone);
      leftSticks.delete(gone);
      options.onPadInterrupted?.(gone);
    }
    const remaining = pads().filter((pad) => pad.index !== gone);
    const present = new Set(remaining.map((pad) => pad.index));
    for (const index of [...downBefore.keys()]) {
      if (present.has(index)) continue;
      downBefore.delete(index);
      options.onPadInterrupted?.(index);
    }
    for (const index of [...leftSticks.keys()]) if (!present.has(index)) leftSticks.delete(index);
    if (remaining.length === 0) stop();
  };
  win.addEventListener("gamepadconnected", start);
  win.addEventListener("gamepaddisconnected", departed);
  if (pads().length > 0) start();
  return () => {
    win.removeEventListener("gamepadconnected", start);
    win.removeEventListener("gamepaddisconnected", departed);
    stop();
  };
}
