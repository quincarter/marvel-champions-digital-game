/**
 * The keys and the pad buttons of a replay's controls, in one place for the bar (`scenes/replay-transport.ts`) and for
 * the menu that holds what an upright phone's bar has no room for (`scenes/replay-menu.ts`): what each presses, and the
 * glyph that says so.
 */
import type { ControlSpecs } from "../dom/control-glyphs.js";
import { t } from "../i18n/translate.js";
import { padButtonGlyph, type GlyphSpec } from "../view/input-glyph-model.js";
import type { KeyboardHand } from "../view/input-shortcuts.js";
import { navIntentOf, type KeyEventLike } from "../view/keyboard-intent.js";
import { padLayoutUsableHere } from "../view/pad-mapping.js";
import type { TransportControl } from "../view/replay-transport-model.js";
import { SCENES } from "./keys.js";
import { PAUSE_SHEETS, ROOM_SHEETS } from "./scene-order.js";

/** The overlays that own the keyboard and the pad while they are up: the replay is not driven from under them. */
export const OWNS_INPUT: readonly string[] = [
  ...PAUSE_SHEETS,
  ...ROOM_SHEETS,
  SCENES.musicPlayer,
  SCENES.reportIssue,
  SCENES.languagePopup,
  SCENES.syncConflict,
  SCENES.pileView,
  SCENES.deckLeft,
  SCENES.schemeFan,
  SCENES.playSheet,
  SCENES.teamUpInfo,
  SCENES.evidence,
];

/** Standard-layout pad buttons, by what they do here. */
export const PAD = {
  play: 0,
  exit: 1,
  export: 2,
  speed: 3,
  back: 4,
  forward: 5,
  prevMoment: 6,
  nextMoment: 7,
  start: 8,
  end: 9,
  exportLog: 11,
  /** The menu, where it holds Export log. */
  menu: 11,
  /** Left stick click: moves a phone's bar between the bottom and the top. */
  move: 10,
  /** D-pad up: shares the replay as a link. */
  share: 12,
  /** D-pad down: looks around the table (#735). */
  inspect: 13,
  left: 14,
  right: 15,
} as const;

const PAD_OF: Readonly<Record<TransportControl, number>> = {
  play: PAD.play,
  back: PAD.back,
  forward: PAD.forward,
  prevMoment: PAD.prevMoment,
  nextMoment: PAD.nextMoment,
  start: PAD.start,
  end: PAD.end,
  speed: PAD.speed,
  export: PAD.export,
  exportLog: PAD.exportLog,
  exit: PAD.exit,
  move: PAD.move,
  share: PAD.share,
  inspect: PAD.inspect,
  live: PAD.end,
};

/** Each control's own key: the physical one, and what its glyph says. */
const KEYS: Readonly<Partial<Record<TransportControl, { readonly code: string; readonly label: string }>>> = {
  play: { code: "Space", label: "Space" },
  back: { code: "ArrowLeft", label: "←" },
  forward: { code: "ArrowRight", label: "→" },
  prevMoment: { code: "BracketLeft", label: "[" },
  nextMoment: { code: "BracketRight", label: "]" },
  start: { code: "Home", label: "Home" },
  end: { code: "End", label: "End" },
  speed: { code: "KeyS", label: "S" },
  export: { code: "KeyE", label: "E" },
  exit: { code: "Escape", label: "Esc" },
  move: { code: "KeyM", label: "M" },
  share: { code: "KeyL", label: "L" },
  inspect: { code: "ArrowDown", label: "↓" },
  live: { code: "End", label: "End" },
};

/** The control a key presses on the bar, or null. Shift with a sideways arrow jumps a moment, as [ and ] do. */
export function controlOfKey(event: Pick<KeyEventLike, "code" | "shiftKey">): TransportControl | null {
  if (event.shiftKey && event.code === "ArrowLeft") return "prevMoment";
  if (event.shiftKey && event.code === "ArrowRight") return "nextMoment";
  const found = Object.entries(KEYS).find(([, { code }]) => code === event.code);
  return (found?.[0] as TransportControl | undefined) ?? null;
}

/**
 * Whether a key opens the menu: O, but not while the villain phase is up and has its own use for it (Inspect, under the
 * right hand).
 */
export function opensMenu(event: KeyEventLike, hand: KeyboardHand, villainPhaseUp: boolean): boolean {
  if (event.code !== "KeyO") return false;
  // Named one by one: a real key event's fields are not its own, so a spread copies none. Its repeats count too.
  const { code, shiftKey, ctrlKey } = event;
  return !(villainPhaseUp && navIntentOf({ code, shiftKey, ctrlKey }, hand) !== null);
}

/** The menu's glyph on its button: none where the key or the pad's button would not open it. */
export const menuButtonSpecs =
  (villainPhaseUp: boolean): ControlSpecs =>
  (set, snapshot) => {
    // The villain phase has the whole pad.
    if (set === "pad") return villainPhaseUp ? null : padGlyph(PAD.menu, snapshot);
    const event = { code: "KeyO", shiftKey: false, ctrlKey: false };
    return opensMenu(event, snapshot.settings.keyboardHand ?? "left", villainPhaseUp) ? keyGlyph("O") : null;
  };

/** What the menu's focus route does with a key itself: move the ring, press what it is on, or close the menu. */
const ROUTE_KEEPS: ReadonlySet<string> = new Set([
  ...["up", "down", "left", "right", "next", "previous"],
  ...["activate", "cancel"],
]);

function routeKeeps(event: KeyEventLike, hand: KeyboardHand): boolean {
  const intent = navIntentOf(event, hand);
  return intent !== null && ROUTE_KEEPS.has(intent);
}

/** The control a key presses while the menu is open: as on the bar, less the keys that walk the menu itself. */
export const menuControlOfKey = (event: KeyEventLike, hand: KeyboardHand): TransportControl | null =>
  routeKeeps(event, hand) ? null : controlOfKey(event);

/** The d-pad walks the menu, A presses and B closes it: there those buttons have no row of their own. */
const MENU_KEEPS_PAD: ReadonlySet<number> = new Set([PAD.play, PAD.exit, PAD.share, PAD.inspect, PAD.left, PAD.right]);

/** The pad button that presses a control while the menu is open, or null. */
export const menuPadOf = (control: TransportControl): number | null =>
  MENU_KEEPS_PAD.has(PAD_OF[control]) ? null : PAD_OF[control];

/** One key's glyph. */
export const keyGlyph = (key: string): readonly GlyphSpec[] => [
  { kind: "key", label: key, name: t("replay.keyName", { key }) },
];

/** One pad button's glyph, for the pad in use. */
export function padGlyph(index: number, snapshot: Parameters<ControlSpecs>[1]): readonly GlyphSpec[] | null {
  const glyph = padButtonGlyph(index, snapshot.state, snapshot.settings);
  return glyph ? [glyph] : null;
}

/** A control's glyph on the bar. */
export const controlSpecs =
  (control: TransportControl): ControlSpecs =>
  (set, snapshot) => {
    if (set === "pad") return padGlyph(PAD_OF[control], snapshot);
    const key = KEYS[control];
    return key ? keyGlyph(key.label) : null;
  };

/** A control's glyph on its row of the menu: none where its key or button does something else there. */
export const menuSpecs =
  (control: TransportControl): ControlSpecs =>
  (set, snapshot) => {
    if (set === "pad") return menuPadOf(control) === null ? null : controlSpecs(control)(set, snapshot);
    const key = KEYS[control];
    if (!key) return null;
    const event = { code: key.code, shiftKey: false, ctrlKey: false };
    return routeKeeps(event, snapshot.settings.keyboardHand ?? "left") ? null : keyGlyph(key.label);
  };

export interface PadNow {
  readonly pad: Gamepad;
  readonly held: (button: number) => boolean;
  /** Down now, and not at the read before. */
  readonly pressed: (button: number) => boolean;
}

/** Reads the pads' buttons once a frame, and tells a press from a button still held. */
export class PadPresses {
  readonly #down = new Map<number, readonly boolean[]>();

  /** What is held now is no press: the button that opened a scene is still down as it starts. */
  settle(): void {
    this.#down.clear();
    this.read();
  }

  read(): readonly PadNow[] {
    const out: PadNow[] = [];
    for (const pad of globalThis.navigator?.getGamepads?.() ?? []) {
      if (!pad?.connected || !padLayoutUsableHere(pad.mapping)) continue;
      const was = this.#down.get(pad.index) ?? [];
      const now = pad.buttons.map((button) => button.pressed || button.value > 0.5);
      this.#down.set(pad.index, now);
      out.push({
        pad,
        held: (button) => now[button] === true,
        pressed: (button) => now[button] === true && was[button] !== true,
      });
    }
    return out;
  }
}
