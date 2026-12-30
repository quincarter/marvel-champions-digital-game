/**
 * `GlyphHints`: the key and button glyphs a scene shows beside its controls (`docs/controller-support.md`, decisions
 * 5 and 6). One per scene.
 *
 * A scene's redraw rebuilds every object, so the hints are registered while it draws (`reset()` first, then `button`,
 * `inline`, `hang`, `rightInRow`) and `bindInputHints` keeps them current without a redraw: a new input device swaps
 * the glyph's keys in place, and the mouse moving or resting only changes each glyph's openness (to nothing while the
 * mouse moves). Nothing runs per frame unless an open/close animation is under way (`ui/input-hints.ts`). No glyph
 * object is built while no keyboard or pad is in use; it is made when one first applies.
 *
 * Where a glyph goes (`view/glyph-placement.ts` has the rules and the tests): right beside its button's word, the pair
 * centered together, the word sliding over to make room; if the pair does not fit inside the button, the glyph hangs
 * just outside it, below or above, and is not drawn at all when that spot would cover another object (`obstacles`).
 * Nothing is ever resized, shortened or wrapped. Every glyph's height is its base times the hint size setting
 * (`Settings.glyphSize`, percent), so the placement above always works from the glyphs' real, scaled widths.
 */

import Phaser from "phaser";
import { surface, typeRole } from "../tokens.js";
import {
  CORNER_GLYPH,
  BAR_FOOT_GLYPH,
  cornerGlyphWidth,
  glyphBesideLabel,
  glyphHangingBelow,
  glyphHeightFor,
  glyphOnBarFoot,
  glyphOnCorner,
  glyphOnEdge,
  glyphOutsideButton,
  glyphRect,
  glyphRightInRow,
  hangIsClear,
  legendLayout,
  legendHeightFor,
  legendRect,
  legendSpotKeeper,
  legendSegments,
  LEGEND_GLYPH_HEIGHT,
  scaledGlyphHeight,
  specsSignature,
  type GlyphPoint,
} from "../view/glyph-placement.js";
import { glyphsForShortcut, type GlyphSpec } from "../view/input-glyph-model.js";
import { glyphSetOf } from "../view/input-mode.js";
import type { PadLayer, PickBumper, PickModifier } from "../view/pad-layer-bindings.js";
import type { ShortcutId } from "../view/input-shortcuts.js";
import type { Rect } from "../view/layout.js";
import { INPUT_GLYPH_RESIZED, McInputGlyph, type GlyphGround } from "./input-glyph.js";
import { bindInputHints, type InputHints, type InputHintsSnapshot } from "./input-hints.js";
import { textStyle } from "./theme.js";
import type { McButton } from "./widgets.js";

/** Above the table's own objects, below the overlays' scrims (those sit in other scenes). */
const HINT_DEPTH = 950;

export type GlyphSet = "keyboard" | "pad";

interface Placed extends GlyphPoint {
  /** How far the button's word slides to make room (0 when the glyph hangs outside). */
  readonly labelShift?: number;
}

/** What a hint with no shortcut of its own draws: the specs for the input set and hold layer now, or null for none. */
export type CustomSpecs = (
  set: GlyphSet,
  snapshot: InputHintsSnapshot,
  layer: PadLayer | null,
  /**
   * The pick modifier down now: the hold layer's trigger, else a bumper held for a direct pick
   * (`view/pick-assign.ts`).
   */
  pickHeld: PickModifier | null,
) => readonly GlyphSpec[] | null;

/** Whether a hanging glyph may go at `spot`: clear of the scene's obstacles and of every other glyph showing. */
type Free = (spot: Rect) => boolean;

interface Entry {
  readonly ids: readonly ShortcutId[];
  readonly custom: CustomSpecs | null;
  /** The screen's main button's, which keeps its place before another hanging glyph. */
  readonly main: boolean;
  readonly into: Phaser.GameObjects.Container | null;
  readonly ground: GlyphGround;
  /** The base height, before the hint size setting scales it. */
  readonly height: number;
  /** The most it may take, whatever the hint size: it is drawn smaller to fit. Null for no limit. */
  readonly within: { readonly width: number; readonly height: number } | null;
  /** The height that fits `within`, for the keys and hint size it was worked out for. */
  fitted: { readonly key: string; readonly height: number } | null;
  glyph: McInputGlyph | null;
  /** The point for the glyph at its current size (`height` is the scaled one), or null to draw nothing (no room, or it would cover something). */
  readonly place: (size: {
    width: number;
    full: number;
    openness: number;
    height: number;
    free: Free;
  }) => Placed | null;
  readonly word: Phaser.GameObjects.Text | null;
  /** Only while this holds for the input in use (a glyph must not promise what the key would not do). */
  readonly when: ((set: GlyphSet) => boolean) | null;
  /** Slides the button's word over, or back to 0. */
  readonly shift: ((dx: number) => void) | null;
  signature: string;
  /** The top of the button or anchor it belongs to; null when it was placed by hand. */
  readonly anchorTop: number | null;
}

/** What the legend strip is placed against (`GlyphHints.legend`). */
export interface LegendAround {
  readonly card: Rect;
  readonly keepClear: readonly Rect[];
}

export interface HintOptions {
  readonly ground?: GlyphGround;
  /** A word drawn after the glyph (the hand caption's "Zones"), shown and hidden with it. */
  readonly word?: Phaser.GameObjects.Text;
  readonly when?: (set: GlyphSet) => boolean;
}

/** The specs for several shortcuts side by side: each one's keys, skipping any with no glyph on this input. */
export function specsForShortcuts(
  ids: readonly ShortcutId[],
  snapshot: InputHintsSnapshot,
  layer: PadLayer | null = null,
): readonly GlyphSpec[] | null {
  const out: GlyphSpec[] = [];
  for (const id of ids) out.push(...(glyphsForShortcut(id, snapshot.state, snapshot.settings, layer) ?? []));
  return out.length > 0 ? out : null;
}

export class GlyphHints {
  readonly #scene: Phaser.Scene;
  #entries: Entry[] = [];
  /** The entries whose glyph hangs outside its button, as of the last apply. */
  readonly #hung = new Set<Entry>();
  /** The first pass of an apply: other glyphs may still move or hide, so a hanging one looks only at the obstacles. */
  #settling = false;
  /** Glyphs drawn since the last apply still have to give way to one another, before the next frame is drawn. */
  #unsettled = false;
  #listeners: ((snapshot: InputHintsSnapshot) => void)[] = [];
  #snapshot: InputHintsSnapshot | null = null;
  readonly #binding: InputHints;
  #legend: LegendStrip | null = null;
  /** The pad's hold layer (LT / RT), null at rest. Kept across `reset()`: a redraw does not release a trigger. */
  #layer: PadLayer | null = null;
  /** The bumper held as a pick modifier, null at rest. */
  #bumper: PickBumper | null = null;
  #legendCard: {
    readonly rect: Rect;
    readonly viewport: Rect;
    readonly cancelMeans: "back" | "pause";
    readonly activateText: string;
    readonly around: (() => LegendAround) | null;
    /** `around`, asked once, the first time the strip is placed. */
    gathered: LegendAround | null;
  } | null = null;
  readonly #legendSpot = legendSpotKeeper();
  readonly #obstacles: () => readonly Rect[];
  /** Draws nothing while set: a screen whose own keys are held by another scene (a replay's board) must not promise them. */
  #muted = false;

  /** `obstacles`: the rects a hanging glyph must not cover (cards, piles, panels), read when it is placed. */
  constructor(scene: Phaser.Scene, obstacles: () => readonly Rect[] = () => []) {
    this.#scene = scene;
    this.#obstacles = obstacles;
    this.#binding = bindInputHints(scene, (snapshot) => {
      this.#snapshot = snapshot;
      this.#apply();
    });
  }

  /** Forget every registered hint: call just before the scene destroys its children for a redraw. */
  reset(): void {
    this.#entries = [];
    this.#hung.clear();
    this.#listeners = [];
    this.#legend = null;
  }

  /** A sheet now covers everything drawn so far: its hints are hidden, so no glyph of the table shows on the sheet. */
  coverDrawn(): void {
    for (const entry of this.#entries) this.#hide(entry);
    this.#entries = [];
  }

  /**
   * A trigger was pulled or let go. While one is held every base hint steps aside (the legend strip too) and only the
   * layer's own glyphs show, each on what its button now presses; on release the base hints return.
   */
  setLayer(layer: PadLayer | null): void {
    if (layer === this.#layer) return;
    this.#layer = layer;
    this.#binding.refresh();
  }

  /**
   * A bumper was held or let go as a pick modifier: the pick glyphs of its slots drop their bumper and show the bare
   * button.
   */
  setBumper(bumper: PickBumper | null): void {
    if (bumper === this.#bumper) return;
    this.#bumper = bumper;
    this.#binding.refresh();
  }

  get layer(): PadLayer | null {
    return this.#layer;
  }

  /** Shows no glyph and no legend while muted. */
  setMuted(muted: boolean): void {
    if (this.#muted === muted) return;
    this.#muted = muted;
    this.#binding.refresh();
  }

  /** Re-applies now (a setting, or something a `when` reads, changed). */
  refresh(): void {
    this.#binding.refresh();
  }

  dispose(): void {
    this.#binding.dispose();
  }

  /** How many hints are registered (tests and the performance check). */
  get count(): number {
    return this.#entries.length;
  }

  /**
   * Hears the input snapshot on every change, ahead of the glyphs, until the next `reset()`: for a label that
   * depends on the input in use. Called at once if a snapshot already exists.
   */
  onSnapshot(listener: (snapshot: InputHintsSnapshot) => void): void {
    this.#listeners.push(listener);
    if (this.#snapshot) listener(this.#snapshot);
  }

  /** A glyph beside `button`'s word (or hung outside it when the pair does not fit). */
  button(
    button: McButton,
    ids: readonly ShortcutId[],
    ground: GlyphGround = "ink",
    options: Pick<HintOptions, "when"> & {
      /**
       * Which shortcuts the glyph shows right now, read on every apply (null: none), when that changes with the screen's
       * state: a commit button shows A while A would press it and Start while only Start would.
       */
      readonly idsNow?: (set: GlyphSet) => readonly ShortcutId[] | null;
      /** Glyphs that are no shortcut of their own (a direct pick's RT + A, a digit): read on every apply, like `idsNow`. */
      readonly specs?: CustomSpecs;
      /** Where the pair does not fit, the glyph rides the button's top edge at its right end, not outside it. */
      readonly onEdge?: boolean;
    } = {},
  ): void {
    const rect = button.rect;
    const baseHeight = glyphHeightFor(rect.height);
    const idsNow = options.idsNow;
    this.#add(ids, ground, baseHeight, {
      anchorTop: rect.y,
      ...(options.specs
        ? { custom: options.specs }
        : idsNow
          ? {
              custom: (set: GlyphSet, snapshot: InputHintsSnapshot, layer: PadLayer | null) => {
                const now = idsNow(set);
                return now ? specsForShortcuts(now, snapshot, set === "pad" ? layer : null) : null;
              },
            }
          : {}),
      main: button.main,
      place: ({ width, full, openness, height, free }) => {
        const beside = glyphBesideLabel(rect, button.labelBox, full, width, openness);
        if (beside) return beside;
        if (options.onEdge) return glyphOnEdge(rect, button.labelBox, width, height);
        // Too narrow for the pair: hung just outside, below the button or above at the screen's edge, if clear.
        const view = this.#scene.scale.gameSize;
        const viewport = { x: 0, y: 0, width: view.width, height: view.height };
        // Asked about at its full width, so a glyph still opening is not shown and then taken away.
        return free(glyphRect(glyphOutsideButton(rect, full, height, viewport), full, height))
          ? glyphOutsideButton(rect, width, height, viewport)
          : null;
      },
      when: options.when ?? null,
      shift: (dx) => {
        if (button.container.active) button.nudgeLabel(dx);
      },
    });
  }

  /**
   * A glyph drawn from `custom` (no shortcut of its own: a trigger, a layer's button on a card) at `place`. `custom` is
   * asked on every apply with the input set and the hold layer, and decides when the glyph shows. A `word` shows with it.
   */
  custom(
    custom: CustomSpecs,
    height: number,
    place: Entry["place"],
    options: Pick<HintOptions, "ground" | "word"> & {
      /** Draw nothing when the glyph's rect would cover one of the scene's obstacles (as `button` and `hang` do). */
      readonly avoidObstacles?: boolean;
      /** Draws the glyph as part of this object, which it then moves and fades with (a spotlight's words). */
      readonly into?: Phaser.GameObjects.Container;
    } = {},
  ): void {
    const placed: Entry["place"] = options.avoidObstacles
      ? (size) => {
          const point = place(size);
          if (!point) return null;
          return hangIsClear(glyphRect(point, size.width, size.height), this.#obstacles()) ? point : null;
        }
      : place;
    this.#add([], options.ground ?? "ink", height, {
      place: placed,
      word: options.word ?? null,
      custom,
      ...(options.into ? { into: options.into } : {}),
    });
  }

  /**
   * A glyph on the top left corner of a phone's action button, which has no room beside its word. `wordsTop` is where
   * the button's words start.
   */
  corner(
    button: Rect,
    ids: readonly ShortcutId[],
    options: { readonly when?: HintOptions["when"]; readonly specs?: CustomSpecs; readonly wordsTop?: number } = {},
  ): void {
    this.#add(ids, "ink", CORNER_GLYPH.height, {
      place: ({ height }) => glyphOnCorner(button, height, options.wordsTop),
      within: { width: cornerGlyphWidth(button), height: CORNER_GLYPH.most },
      when: options.when ?? null,
      ...(options.specs ? { custom: options.specs } : {}),
      anchorTop: button.y,
    });
  }

  /** A glyph over the bottom edge of a phone's title bar, under the icon it is for. */
  barFoot(icon: Rect, barFoot: number, ids: readonly ShortcutId[], options: Pick<HintOptions, "when"> = {}): void {
    this.#add(ids, "paper", BAR_FOOT_GLYPH.height, {
      place: ({ width, height }) => glyphOnBarFoot(icon, barFoot, width, height),
      within: { width: icon.width + 6, height: BAR_FOOT_GLYPH.most },
      when: options.when ?? null,
      anchorTop: icon.y,
    });
  }

  /** A glyph at a fixed left edge, vertically centered on `y`: the hand caption's "[ ] Zones". */
  inline(x: number, y: number, ids: readonly ShortcutId[], height: number, options: HintOptions = {}): void {
    this.#add(ids, options.ground ?? "ink", height, {
      place: () => ({ x, y }),
      word: options.word ?? null,
      when: options.when ?? null,
    });
  }

  /** A glyph hanging just below `anchor`, its right edge on the anchor's (the chrome's MENU button), if clear. */
  hang(anchor: Rect, ids: readonly ShortcutId[], height: number, options: HintOptions = {}): void {
    this.#add(ids, options.ground ?? "paper", height, {
      place: ({ width, height }) => {
        const point = glyphHangingBelow(anchor, width, height);
        return hangIsClear(glyphRect(point, width, height), this.#obstacles()) ? point : null;
      },
      when: options.when ?? null,
      anchorTop: anchor.y,
    });
  }

  /** A glyph on the right edge of a panel's header row (the log's line in the title bar). */
  rightInRow(
    panel: Rect,
    top: number,
    row: number,
    padX: number,
    ids: readonly ShortcutId[],
    height: number,
    ground: GlyphGround = "paper",
  ): void {
    this.#add(ids, ground, height, { place: ({ width }) => glyphRightInRow(panel, top, row, width, padX) });
  }

  /**
   * Shows the legend strip beside `card` (where focus is), or hides it for `null`. `cancelMeans` is what Esc / B does
   * right now: "back" out of something, or "pause". An unchanged strip is only moved, never rebuilt.
   */
  legend(
    card: Rect | null,
    viewport: Rect,
    cancelMeans: "back" | "pause" = "back",
    activateText = "Select",
    /**
     * The card the strip stands over and what it must not lie on; none leaves it above (or under) `card`. Asked only
     * once a strip is shown, so a table played by mouse or finger gathers nothing.
     */
    around: (() => LegendAround) | null = null,
  ): void {
    this.#legendCard = card ? { rect: card, viewport, cancelMeans, activateText, around, gathered: null } : null;
    if (!card) {
      this.#legend?.destroy();
      this.#legend = null;
      return;
    }
    this.#syncLegend();
  }

  #add(
    ids: readonly ShortcutId[],
    ground: GlyphGround,
    height: number,
    parts: {
      readonly place: Entry["place"];
      readonly word?: Phaser.GameObjects.Text | null;
      readonly when?: Entry["when"];
      readonly shift?: Entry["shift"];
      readonly custom?: CustomSpecs;
      readonly main?: boolean;
      readonly into?: Phaser.GameObjects.Container;
      readonly anchorTop?: number;
      readonly within?: Entry["within"];
    },
  ): void {
    const word = parts.word ?? null;
    word?.setDepth(HINT_DEPTH).setVisible(false);
    const entry: Entry = {
      ids,
      into: parts.into ?? null,
      custom: parts.custom ?? null,
      main: parts.main ?? false,
      ground,
      height,
      within: parts.within ?? null,
      fitted: null,
      glyph: null,
      place: parts.place,
      word,
      when: parts.when ?? null,
      shift: parts.shift ?? null,
      signature: "",
      anchorTop: parts.anchorTop ?? null,
    };
    this.#entries.push(entry);
    if (!this.#snapshot) return;
    this.#applyEntry(entry, this.#snapshot);
    if (!this.#hung.has(entry) || this.#unsettled) return;
    this.#unsettled = true;
    this.#scene.events.once(Phaser.Scenes.Events.PRE_RENDER, () => {
      if (this.#unsettled && this.#snapshot) this.#place(this.#snapshot);
    });
  }

  #apply(): void {
    const snapshot = this.#snapshot;
    if (!snapshot) return;
    for (const listener of this.#listeners) listener(snapshot);
    this.#place(snapshot);
    this.#syncLegend();
  }

  #place(snapshot: InputHintsSnapshot): void {
    this.#unsettled = false;
    // Hanging glyphs give way to one another, so they are placed once it is settled which of the rest show and where.
    this.#hung.clear();
    this.#settling = true;
    for (const entry of this.#entries) this.#applyEntry(entry, snapshot);
    this.#settling = false;
    const hanging = [...this.#hung].sort((a, b) => Number(b.main) - Number(a.main));
    for (const entry of hanging) this.#hide(entry);
    for (const entry of hanging) this.#applyEntry(entry, snapshot);
  }

  #hide(entry: Entry): void {
    entry.glyph?.setVisible(false);
    entry.word?.setVisible(false);
    entry.shift?.(0);
  }

  #applyEntry(entry: Entry, snapshot: InputHintsSnapshot): void {
    // Destroyed by a redraw that did not go through `reset()`: drop it quietly.
    if (entry.glyph && !entry.glyph.active) return;
    if (this.#muted) {
      this.#hide(entry);
      return;
    }
    const set = glyphSetOf(snapshot.state, snapshot.settings.inputGlyphs, snapshot.settings.glyphSource);
    const specs =
      set !== null && (entry.when?.(set) ?? true)
        ? entry.custom
          ? entry.custom(set, snapshot, this.#layer, this.#layer ?? this.#bumper)
          : specsForShortcuts(entry.ids, snapshot, set === "pad" ? this.#layer : null)
        : null;
    // Owner rule: while the mouse moves the glyph goes all the way to nothing (it narrows and fades as it goes),
    // rather than resting as a tab. At openness 0 it is hidden from here, so McInputGlyph's own tab look never shows.
    if (!specs || snapshot.openness <= 0.01) {
      this.#hide(entry);
      return;
    }
    const signature = specsSignature(specs);
    const asked = this.#heightOf(entry, snapshot);
    const fitKey = `${asked}/${signature}`;
    let height = entry.fitted?.key === fitKey ? entry.fitted.height : asked;
    // Built only now that a keyboard or pad is in use.
    if (!entry.glyph) {
      entry.glyph = new McInputGlyph(this.#scene, 0, 0, specs, { height, ground: entry.ground });
      entry.glyph.setDepth(HINT_DEPTH).setVisible(false);
      entry.into?.add(entry.glyph);
      entry.signature = signature;
    }
    const glyph = entry.glyph;
    glyph.setGlyphHeight(height);
    if (signature !== entry.signature) {
      entry.signature = signature;
      glyph.setSpecs(specs);
    }
    if (entry.within && glyph.fullWidth > entry.within.width) {
      height = Math.floor((height * entry.within.width) / glyph.fullWidth);
      glyph.setGlyphHeight(height);
      entry.fitted = { key: fitKey, height };
    }
    glyph.setOpenness(snapshot.openness).setAlpha(snapshot.openness);
    entry.word?.setAlpha(snapshot.openness);
    const placed = entry.place({
      width: glyph.glyphWidth,
      full: glyph.fullWidth,
      openness: snapshot.openness,
      height,
      free: (spot) => {
        this.#hung.add(entry);
        if (!hangIsClear(spot, this.#obstacles())) return false;
        return (
          this.#settling ||
          hangIsClear(
            spot,
            this.#shownRects(
              this.#entries.filter((one) => one !== entry),
              snapshot,
            ),
          )
        );
      },
    });
    if (!placed) {
      this.#hide(entry);
      return;
    }
    if (glyph.x !== placed.x || glyph.y !== placed.y) glyph.setPosition(placed.x, placed.y);
    glyph.setVisible(true);
    entry.word?.setPosition(placed.x + glyph.fullWidth + 6, placed.y).setVisible(true);
    entry.shift?.(placed.labelShift ?? 0);
  }

  /** How tall a glyph is asked to be at the hint size in use. */
  #heightOf({ height, within }: Entry, { settings }: InputHintsSnapshot): number {
    return Math.min(scaledGlyphHeight(height, settings.glyphSize), within?.height ?? Infinity);
  }

  /** Where those of `entries` that show lie, at their full width. */
  #shownRects(entries: readonly Entry[], snapshot: InputHintsSnapshot): Rect[] {
    return entries.flatMap((one) => {
      const { glyph } = one;
      if (!glyph?.active || !glyph.visible) return [];
      // A hanging one opens to the left, its right edge on its button's.
      const x = this.#hung.has(one) ? glyph.x + glyph.glyphWidth - glyph.fullWidth : glyph.x;
      const tall = this.#heightOf(one, snapshot);
      return [glyphRect({ x, y: glyph.y }, glyph.fullWidth, tall)];
    });
  }

  #syncLegend(): void {
    const target = this.#legendCard;
    const snapshot = this.#snapshot;
    const set = snapshot
      ? glyphSetOf(snapshot.state, snapshot.settings.inputGlyphs, snapshot.settings.glyphSource)
      : null;
    // Under a held trigger the legend gives way (it would sit where the layer's glyphs go).
    if (!target || !snapshot || set === null || this.#muted || (set === "pad" && this.#layer !== null)) {
      this.#legend?.destroy();
      this.#legend = null;
      return;
    }
    const zoom = snapshot.settings.cardHoverScale !== "off";
    const segments = legendSegments(target.cancelMeans, zoom, target.activateText);
    const specs = segments.map((segment) => glyphsForShortcut(segment.id, snapshot.state, snapshot.settings));
    const scale = snapshot.settings.glyphSize;
    const signature = `${set}/${target.cancelMeans}/${target.activateText}/${zoom}/${scale}/${specs.map(specsSignature).join(";")}`;
    if (!this.#legend || this.#legend.signature !== signature || this.#legend.stale || !this.#legend.container.active) {
      this.#legend?.destroy();
      this.#legend = new LegendStrip(
        this.#scene,
        signature,
        segments.map((segment, index) => ({ text: segment.text, specs: specs[index] ?? null })),
        scale,
      );
    }
    // Narrowed to nothing while the mouse moves: nothing is looked for.
    if (snapshot.openness <= 0.01) return this.#legend.hide();
    target.gathered ??= target.around?.() ?? { card: target.rect, keepClear: [] };
    const { card, keepClear } = target.gathered;
    const at =
      keepClear.length > 0
        ? this.#legendSpot(card, this.#legend.size, target.viewport, [
            ...keepClear,
            ...this.#shownRects([...this.#hung], snapshot),
          ])
        : legendRect(card, this.#legend.size, target.viewport);
    if (at) this.#legend.place(at, snapshot.openness);
    else this.#legend.hide();
  }

  /** Where the legend strip is on screen, null with none (tests). */
  get legendAt(): Rect | null {
    const strip = this.#legend?.container;
    if (!strip?.active || !strip.visible) return null;
    return { x: strip.x, y: strip.y, ...this.#legend!.size };
  }

  /**
   * Drops the hints of what lies at `top` or under it, for something drawn over the screen from there down; a button's
   * hint above it (MENU) stays.
   */
  dropFrom(top: number): void {
    const kept: Entry[] = [];
    for (const entry of this.#entries) {
      if (entry.anchorTop !== null && entry.anchorTop < top) {
        kept.push(entry);
        continue;
      }
      this.#hide(entry);
      entry.glyph?.destroy();
      this.#hung.delete(entry);
    }
    this.#entries = kept;
  }
}

/** The small ink strip above the focused card: each item's glyph and its words. Rebuilt only when the keys change. */
class LegendStrip {
  readonly container: Phaser.GameObjects.Container;
  readonly size: { width: number; height: number };
  /** A glyph's picture landed after the strip was laid out, so it is built again. */
  stale = false;

  constructor(
    scene: Phaser.Scene,
    readonly signature: string,
    items: readonly { readonly text: string; readonly specs: readonly GlyphSpec[] | null }[],
    scale: number,
  ) {
    const style = textStyle(typeRole.label, surface.paper.hex);
    const stripHeight = legendHeightFor(scale);
    const glyphHeight = scaledGlyphHeight(LEGEND_GLYPH_HEIGHT, scale);
    const glyphs = items.map((item) =>
      item.specs ? new McInputGlyph(scene, 0, 0, item.specs, { height: glyphHeight, ground: "ink" }) : null,
    );
    for (const glyph of glyphs) glyph?.once(INPUT_GLYPH_RESIZED, () => (this.stale = true));
    const texts = items.map((item) => scene.add.text(0, 0, item.text, { ...style }).setOrigin(0, 0.5));
    const { slots, width } = legendLayout(
      items.map((_item, index) => ({ glyphWidth: glyphs[index]?.fullWidth ?? 0, textWidth: texts[index]!.width })),
    );
    this.size = { width, height: stripHeight };
    const bg = scene.add.graphics();
    bg.fillStyle(surface.ink.hex, 1).fillRect(0, 0, width, stripHeight);
    bg.lineStyle(1, surface.paper.hex, 0.5).strokeRect(0.5, 0.5, width - 1, stripHeight - 1);
    const mid = stripHeight / 2;
    slots.forEach((slot, index) => {
      glyphs[index]?.setPosition(slot.glyphX, mid);
      texts[index]!.setPosition(slot.textX, mid);
    });
    this.container = scene.add.container(0, 0, [bg, ...glyphs.filter((g) => g !== null), ...texts]);
    this.container.setDepth(HINT_DEPTH).setSize(width, stripHeight);
  }

  place(rect: Rect, openness: number): void {
    if (this.container.x !== rect.x || this.container.y !== rect.y) this.container.setPosition(rect.x, rect.y);
    // The strip fades with the glyphs while the mouse is moving, rather than collapsing to a tab.
    this.container.setAlpha(openness).setVisible(openness > 0.02);
  }

  /** No room for it: kept, unseen, until there is. */
  hide(): void {
    this.container.setVisible(false);
  }

  destroy(): void {
    if (this.container.active) this.container.destroy();
  }
}
