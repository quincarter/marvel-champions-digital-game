/**
 * A pop-up that asks one thing and offers a few buttons (the tutorial resume question, the one-time sync and win-rate
 * questions, the renderer notice): `mc-confirm-prompt` (`@mc/ui`) over the scene that asked, mounted by `OverlayScene`, so it
 * draws its own scrim and box in the DOM, over a routed page or a canvas screen alike. `ConfirmScene` is the yes/no case;
 * this is the general one: any number of buttons by key, either tone, and a scrim that answers nothing when `locked`.
 *
 * A subclass says what the box reads (`prompt`) and what a press (`pressed`) or a back-out (`dismissed`) does; `begin` mounts it.
 */
import "@mc/ui";
import type { PopupButton } from "@mc/ui";
import { OverlayScene } from "./overlay-scene.js";

export interface Prompt {
  readonly heading: string;
  readonly body: string;
  readonly buttons: readonly PopupButton[];
  /** The box's tone: paper (default) or ink. */
  readonly tone?: "paper" | "ink";
  /** The box's widest, px. */
  readonly width?: number;
  /** With the ink tone: the sentence as written and plain buttons (the one-time questions and notices). */
  readonly plain?: boolean;
  /** A small outlined mark beside the heading (the BETA tag). */
  readonly tag?: string;
  /** A tap on the scrim answers nothing (a question that must be answered, or a notice that closes by its button). */
  readonly locked?: boolean;
}

export interface PromptBegin {
  /** The scenes whose pointer input is off while this is up. */
  readonly silence: string | readonly string[];
  /** Start: pressed from anywhere (the tutorial's Resume). Without one Start does nothing. */
  readonly onPause?: () => void;
  /** True while something above owns the keyboard and pad (the sync screen the sync question opens). */
  readonly blocked?: () => boolean;
  /** The stop A presses with nothing focused (the renderer notice's OK). */
  readonly primary?: () => string | null;
}

export abstract class PromptScene extends OverlayScene<"mc-confirm-prompt"> {
  /** What the box says now. */
  protected abstract prompt(): Prompt;
  /** A button was pressed. */
  protected abstract pressed(key: string): void;
  /** Escape, the pad's B or (unless locked) a tap on the scrim. */
  protected abstract dismissed(): void;

  /** Mounts the box and draws it; call it from `create`. */
  protected begin(options: PromptBegin): void {
    this.openOverlay({
      tag: "mc-confirm-prompt",
      silence: options.silence,
      motion: true,
      redraw: () => this.#draw(),
      onPress: (key) => this.pressed(key),
      onDismiss: () => this.dismissed(),
      route: {
        onCancel: () => this.dismissed(),
        ...(options.onPause ? { onPause: options.onPause } : {}),
        ...(options.primary ? { primary: options.primary } : {}),
        ...(options.blocked ? { blocked: options.blocked } : {}),
      },
    });
    this.#draw();
  }

  /** Draws the box again (the words changed). */
  protected redrawPrompt(): void {
    this.#draw();
  }

  #draw(): void {
    if (!this.overlay) return;
    const prompt = this.prompt();
    this.present(
      (element) => {
        element.heading = prompt.heading;
        element.body = prompt.body;
        element.buttons = prompt.buttons;
        element.tone = prompt.tone ?? "paper";
        element.width = prompt.width ?? 560;
        element.locked = prompt.locked ?? false;
        element.plain = prompt.plain ?? false;
        element.tag = prompt.tag ?? "";
      },
      { order: prompt.buttons.map((button) => button.key) },
    );
  }
}
