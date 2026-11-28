/**
 * The base of the two yes/no pop-ups, End turn (`end-turn-confirm.ts`) and Unlock this by hand (`unlock-confirm.ts`): a
 * scene that mounts `mc-confirm-prompt` (`@mc/ui`) as an overlay over the scene that asked, switches that scene's input
 * off while it is up, and keeps the press shield, the focus route and the answer. The element draws the box, the title,
 * the sentence and the buttons; a subclass says what they read (`content`) and what answering does (`answer`).
 *
 * Start is "forward" on End turn and ends the turn from anywhere (`startConfirms`); it is not `primary`, since that would
 * let A with nothing focused skip the confirm.
 */
import Phaser from "phaser";
import "@mc/ui";
import type { ControlGlyphs as ControlGlyphMap, PopupButton } from "@mc/ui";
import { ControlGlyphs } from "../dom/control-glyphs.js";
import { domFocusRing } from "../dom/dom-ring.js";
import { ElementPopup } from "../dom/element-popup.js";
import { settleElements } from "../dom/element-settle.js";
import { bindStopFocus, collectStops, focusStopsOf } from "../dom/element-stops.js";
import { hit } from "../tokens.js";
import { glyphsFitFormFactor } from "../view/glyph-placement.js";
import { glyphsForShortcut } from "../view/input-glyph-model.js";
import { formFactorFor, type Rect } from "../view/layout.js";
import { FocusRoute } from "./focus-route.js";

export interface ConfirmContent {
  readonly heading: string;
  readonly body: string;
  readonly cancelLabel: string;
  /** The confirming button's words; null when there is nothing to confirm (only the way back is offered). */
  readonly confirmLabel: string | null;
}

export abstract class ConfirmPromptScene extends Phaser.Scene {
  protected popup!: ElementPopup<"mc-confirm-prompt">;
  protected route: FocusRoute | null = null;
  #glyphs!: ControlGlyphs;
  #unbind: (() => void) | null = null;
  #drawn = 0;

  /** What the box says now. */
  protected abstract content(): ConfirmContent;
  /** The player answered: `true` for the confirming button. */
  protected abstract answer(confirmed: boolean): void;
  /** Whether Start answers yes from anywhere (End turn). */
  protected startConfirms = false;
  /** Whether the confirming button wears a glyph (End turn: A on it, Start otherwise). */
  protected confirmGlyph = false;

  /** Mounts the box over `fromKey`'s scene and starts routing; call it from `create`. */
  protected begin(fromKey: string): void {
    const from = this.scene.get(fromKey);
    if (from) from.input.enabled = false;
    const { width, height } = this.scale.gameSize;
    // Swallows every press that lands on no control of the box's own.
    this.add.zone(0, 0, width, height).setOrigin(0, 0).setInteractive();
    this.popup = new ElementPopup(this, "mc-confirm-prompt", {
      onActivate: (key) => {
        if (key === "ok") this.answer(true);
        else if (key === "cancel") this.answer(false);
      },
      onDismiss: () => this.answer(false),
    });
    this.#unbind = bindStopFocus(this.popup.element, (key) => this.route?.focusKey(key));
    this.#glyphs = new ControlGlyphs(this, () => this.#draw());
    this.route = new FocusRoute(this, {
      blocked: () => this.popup.leaving,
      ring: domFocusRing,
      // End turn's glyph is A while it has the ring and Start otherwise: the ring moved, so read it again.
      onFocusChange: () => this.#draw(),
      onCancel: () => this.answer(false),
      ...(this.startConfirms ? { onPause: () => this.answer(true) } : {}),
    });
    const onResize = (): void => this.#draw();
    this.scale.on("resize", onResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.#glyphs.dispose();
      this.#unbind?.();
      this.scale.off("resize", onResize, this);
      if (from) from.input.enabled = true;
    });
    this.#draw();
  }

  #draw(): void {
    if (!this.popup) return;
    const { heading, body, cancelLabel, confirmLabel } = this.content();
    const { width, height } = this.scale.gameSize;
    // Glyphs are for desktop and tablet landscape (`glyphsFitFormFactor`): a phone or a portrait tablet with a keyboard
    // or a pad gets plain buttons, as every other screen does.
    const fits = glyphsFitFormFactor(formFactorFor(width, height));
    this.#glyphs.reset();
    const glyphs: Record<string, NonNullable<ReturnType<ControlGlyphs["glyph"]>>> = {};
    const cancelGlyph = fits
      ? this.#glyphs.glyph("cancel", ["cancel"], confirmLabel ? "paper" : "ink", hit.primary)
      : undefined;
    if (cancelGlyph) glyphs.cancel = cancelGlyph;
    if (confirmLabel && this.confirmGlyph && fits) {
      const focused = this.route?.focused === "ok";
      const okGlyph = this.#glyphs.glyph("ok", focused ? ["activate"] : [], "ink", hit.primary, "inside", (set, snap) =>
        focused
          ? glyphsForShortcut("activate", snap.state, snap.settings)
          : set === "pad" && this.startConfirms
            ? glyphsForShortcut("confirm", snap.state, snap.settings)
            : null,
      );
      if (okGlyph) glyphs.ok = okGlyph;
    }
    this.#glyphs.settled();
    const buttons: PopupButton[] = [
      { key: "cancel", label: cancelLabel, kind: confirmLabel ? "secondary" : "primary" },
      ...(confirmLabel ? [{ key: "ok", label: confirmLabel, kind: "primary" as const }] : []),
    ];
    const element = this.popup.element;
    element.heading = heading;
    element.body = body;
    element.buttons = buttons;
    element.glyphs = glyphs as ControlGlyphMap;
    this.popup.fit();
    const draw = ++this.#drawn;
    void settleElements(element).then(() => {
      if (draw !== this.#drawn || !this.sys.isActive()) return;
      const stops = focusStopsOf(element, (target) => this.popup.region.rectOf(target));
      this.route?.set(confirmLabel ? ["cancel", "ok"] : ["cancel"], stops);
      this.afterDraw();
    });
  }

  /** The route has its stops (a debug hook reads them). */
  protected afterDraw(): void {}

  /** A button's box in game coordinates, or null while it is not drawn (the dev click-through hooks read it). */
  protected rectOfStop(key: string): Rect | null {
    const stop = collectStops(this.popup.element).find((entry) => entry.key === key);
    return stop ? this.popup.region.rectOf(stop.element) : null;
  }
}
