/**
 * The two yes/no pop-ups, End turn (`end-turn-confirm.ts`) and Unlock this by hand (`unlock-confirm.ts`), are
 * `mc-confirm-prompt` (`@mc/ui`) over the scene that asked: an `OverlayScene` whose element draws the box, the title, the
 * sentence and the buttons. A subclass says what they read (`content`) and what answering does (`answer`); this adds the
 * one thing the two share beyond the overlay itself, the words and glyphs of the two buttons.
 *
 * Start is "forward" on End turn and ends the turn from anywhere (`startConfirms`); it is not `primary`, since that would
 * let A with nothing focused skip the confirm.
 */
import "@mc/ui";
import type { ControlGlyphs as ControlGlyphMap, PopupButton } from "@mc/ui";
import type { ControlGlyphs } from "../../dom/control-glyphs.js";
import { hit } from "../../tokens.js";
import { glyphsFitOverTable } from "../../view/glyph-placement.js";
import { glyphsForShortcut } from "../../view/input-glyph-model.js";
import { formFactorFor } from "../../view/layout.js";
import { looseTableUnder } from "./loose-table.js";
import { anyPadButtonHeld, PressGuard } from "../press-guard.js";
import { OverlayScene } from "./overlay-scene.js";

export interface ConfirmContent {
  readonly heading: string;
  readonly body: string;
  readonly cancelLabel: string;
  /** The confirming button's words; null when there is nothing to confirm (only the way back is offered). */
  readonly confirmLabel: string | null;
  /** A second way to say yes, between the two (Unlock's "Whole campaign", issue #1336); absent for a plain yes/no. */
  readonly altLabel?: string;
}

export abstract class ConfirmScene extends OverlayScene<"mc-confirm-prompt"> {
  /** What the box says now. */
  protected abstract content(): ConfirmContent;
  /** The player answered: `true` for the confirming button. */
  protected abstract answer(confirmed: boolean): void;
  /** The player pressed the second way to say yes (`ConfirmContent.altLabel`). */
  protected answerAlt(): void {}
  /** Whether Start answers yes from anywhere (End turn). */
  protected startConfirms = false;
  /**
   * For a question that comes up on its own while the player is busy: a press begun in its first half second is not taken,
   * however late it lifts, and backing out (B, Escape, a press beside the box) leaves it unanswered (`dismissed`). Only its buttons answer.
   */
  protected buttonsOnly = false;
  /** Whether the confirming button wears a glyph (End turn: A on it, Start otherwise). */
  protected confirmGlyph = false;

  /** The player backed out without a button, which says no unless the question is `buttonsOnly`. */
  protected dismissed(): void {
    if (this.buttonsOnly) this.close();
    else this.answer(false);
  }

  /** Mounts the box over `fromKey`'s scene and starts routing; call it from `create`. */
  protected begin(fromKey: string): void {
    const guard = this.buttonsOnly ? this.#guard() : null;
    const early = (): boolean => guard !== null && !guard.armed;
    this.openOverlay({
      tag: "mc-confirm-prompt",
      silence: fromKey,
      motion: true,
      glyphs: true,
      redraw: () => this.#draw(),
      onPress: (key) => {
        if (early()) return;
        if (key === "ok") this.answer(true);
        else if (key === "alt") this.answerAlt();
        else if (key === "cancel") this.answer(false);
      },
      onDismiss: () => {
        if (!early()) this.dismissed();
      },
      route: {
        ...(guard ? { blocked: early } : {}),
        // End turn's glyph is A while it has the ring and Start otherwise: the ring moved, so read it again.
        onFocusChange: () => this.#draw(),
        onCancel: () => this.dismissed(),
        ...(this.startConfirms ? { onPause: () => this.answer(true) } : {}),
      },
    });
    this.#draw();
  }

  /** Armed once the box has been up for half a second with no button or finger down. */
  #guard(): PressGuard {
    let down = false;
    const listening = new AbortController();
    const hear = (kind: string, now: boolean): void =>
      window.addEventListener(kind, () => void (down = now), { capture: true, signal: listening.signal });
    hear("pointerdown", true);
    hear("pointerup", false);
    hear("pointercancel", false);
    this.events.once("shutdown", () => listening.abort());
    return new PressGuard(this, 500, () => down || anyPadButtonHeld());
  }

  #glyphsOf(glyphs: ControlGlyphs, confirmLabel: string | null): ControlGlyphMap {
    const { width, height } = this.scale.gameSize;
    // Glyphs are for desktop, tablet landscape and an upright tablet with loose cards (`glyphsFitOverTable`):
    // elsewhere the buttons are plain, as on every other screen.
    const fits = glyphsFitOverTable(formFactorFor(width, height), looseTableUnder(this));
    glyphs.reset();
    const out: Record<string, NonNullable<ReturnType<ControlGlyphs["glyph"]>>> = {};
    // B is not the "no" button of a `buttonsOnly` question.
    const cancelGlyph =
      fits && !this.buttonsOnly
        ? glyphs.glyph("cancel", ["cancel"], confirmLabel ? "paper" : "ink", hit.primary)
        : undefined;
    if (cancelGlyph) out.cancel = cancelGlyph;
    if (confirmLabel && this.confirmGlyph && fits) {
      const focused = this.route?.focused === "ok";
      const okGlyph = glyphs.glyph("ok", focused ? ["activate"] : [], "ink", hit.primary, "inside", (set, snap) =>
        focused
          ? glyphsForShortcut("activate", snap.state, snap.settings)
          : set === "pad" && this.startConfirms
            ? glyphsForShortcut("confirm", snap.state, snap.settings)
            : null,
      );
      if (okGlyph) out.ok = okGlyph;
    }
    glyphs.settled();
    return out as ControlGlyphMap;
  }

  #draw(): void {
    const glyphs = this.glyphs;
    if (!this.overlay || !glyphs) return;
    const { heading, body, cancelLabel, confirmLabel, altLabel } = this.content();
    const alt = confirmLabel && altLabel ? altLabel : null;
    const buttons: PopupButton[] = [
      { key: "cancel", label: cancelLabel, kind: confirmLabel ? "secondary" : "primary" },
      ...(alt ? [{ key: "alt", label: alt, kind: "secondary" as const }] : []),
      ...(confirmLabel ? [{ key: "ok", label: confirmLabel, kind: "primary" as const }] : []),
    ];
    this.present(
      (element) => {
        element.heading = heading;
        element.body = body;
        element.buttons = buttons;
        element.glyphs = this.#glyphsOf(glyphs, confirmLabel);
      },
      { order: confirmLabel ? ["cancel", ...(alt ? ["alt"] : []), "ok"] : ["cancel"], then: () => this.afterDraw() },
    );
  }

  /** The route has its stops (a debug hook reads them). */
  protected afterDraw(): void {}
}
