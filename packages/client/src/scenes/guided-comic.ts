/**
 * The guided comic read on a screen of its own: an ink header with SKIP, one beat at a time with dots under it, and
 * BACK and the main button under it. Keyboard, controller, tap, swipe-safe presses, language switches and
 * reduced motion are all here; a scene gives it the beats and lays out the screen (a one-off scenario's intro in
 * `scenario-intro.ts`, a campaign's story pages in `campaign-story.ts`).
 */
import Phaser from "phaser";
import { onLanguageChange } from "../language-change.js";
import { appSession } from "../session.js";
import { surface, typeRole } from "../tokens.js";
import type { ComicReaderTween } from "../ui/comic-reader.js";
import { destroyChildren } from "../ui/destroy-children.js";
import { GlyphHints } from "../ui/glyph-hints.js";
import { onTap } from "../ui/tap.js";
import { cssOf } from "../ui/theme.js";
import { fadeScreenIn } from "../ui/transitions.js";
import { McButton } from "../ui/widgets.js";
import { t } from "../i18n/translate.js";
import { nextComicBeat, prevComicBeat } from "../view/comic-reader-model.js";
import type { ComicBeat } from "../campaign/story.js";
import type { Rect } from "../view/layout.js";
import { bindExtraInput } from "./extra-input.js";
import { FocusRoute, type FocusStop } from "./focus-route.js";

/** Slower than a campaign page's 450 ms: one picture, so each move is a camera move and should read as one. */
const PAN_MS = 700;

export abstract class GuidedComicScene extends Phaser.Scene {
  protected current = 0;
  #panFrom: ComicBeat["panel"] | null = null;
  #panProgress = 1;
  #panTween: Phaser.Tweens.Tween | null = null;
  #buttons: McButton[] = [];
  #stops = new Map<string, FocusStop>();
  #route: FocusRoute | null = null;
  /** The Start glyph on SKIP, for a pad or keyboard. */
  #hints: GlyphHints | null = null;

  /** How many beats there are to read. */
  protected abstract beatCount(): number;
  /** False leaves at once: there is nothing to read this over. */
  protected abstract readable(): boolean;
  /** Read again in the current language. */
  protected abstract relettered(): void;
  protected abstract heading(): { readonly kicker: string; readonly title: string };
  protected abstract ctaLabel(isLast: boolean): string;
  /** The whole screen for the current beat: the subclass lays it out, with the controls `add*` draws. */
  protected abstract drawScreen(): void;
  /** SKIP, Escape, or the last beat's button. */
  protected abstract leave(): void;
  /** The crop the camera pans away from when it leaves a beat; null cuts straight to the next one. */
  protected panelOf(_beat: number): ComicBeat["panel"] | null {
    return null;
  }
  protected opened(): void {}

  protected resetReading(): void {
    this.current = 0;
    this.#panFrom = null;
    this.#panProgress = 1;
    this.#panTween = null;
    this.#route = null;
  }

  create(): void {
    if (!this.readable()) {
      this.leave();
      return;
    }
    this.cameras.main.setBackgroundColor(cssOf(surface.ink.hex));
    this.opened();
    this.scale.on("resize", this.redraw, this);
    this.#hints = new GlyphHints(this);
    const onArrow = (event: KeyboardEvent): void => {
      if (event.key === "ArrowRight") {
        event.preventDefault();
        this.#advance();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        this.#back();
      }
    };
    this.input.keyboard?.on("keydown", onArrow);
    // The D-pad pages as the arrows do.
    bindExtraInput(this, {
      intents: {
        right: () => {
          this.#advance();
        },
        left: () => {
          this.#back();
        },
      },
    });
    // A language switch (#390): SKIP, the heading and BACK read again in the new language.
    const unsubscribeLanguage = onLanguageChange(() => {
      if (!this.sys.isActive()) return;
      this.relettered();
      this.redraw();
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      unsubscribeLanguage();
      this.scale.off("resize", this.redraw, this);
      this.input.keyboard?.off("keydown", onArrow);
      this.#panTween?.stop();
      this.#hints?.dispose();
      this.#hints = null;
    });
    // `redraw` only draws a running scene, which this isn't until `create` returns.
    this.events.once(Phaser.Scenes.Events.CREATE, () => this.redraw());
    fadeScreenIn(this);
  }

  #advance(): void {
    if (this.current >= this.beatCount() - 1) {
      this.leave();
      return;
    }
    const from = this.panelOf(this.current);
    this.current = nextComicBeat(this.current, this.beatCount());
    this.#pan(from);
  }

  #back(): void {
    if (this.current === 0) return;
    const from = this.panelOf(this.current);
    this.current = prevComicBeat(this.current);
    this.#pan(from);
  }

  /** Pans the camera from `from` to the current beat's crop; instant under reduced motion. */
  #pan(from: ComicBeat["panel"] | null): void {
    this.#panTween?.stop();
    this.#panTween = null;
    if (!from || appSession().settings.reducedMotion) {
      this.#panFrom = null;
      this.#panProgress = 1;
      this.redraw();
      return;
    }
    this.#panFrom = from;
    this.#panProgress = 0;
    const state = { t: 0 };
    this.#panTween = this.tweens.add({
      targets: state,
      t: 1,
      duration: PAN_MS,
      ease: "Sine.easeInOut",
      onUpdate: () => {
        this.#panProgress = state.t;
        this.redraw();
      },
      onComplete: () => {
        this.#panFrom = null;
        this.#panTween = null;
        this.redraw();
      },
    });
    this.redraw();
  }

  /** The camera's move to the current beat, while one is under way. */
  protected panning(): ComicReaderTween | undefined {
    return this.#panFrom !== null && this.#panProgress < 1
      ? { fromPanel: this.#panFrom, progress: this.#panProgress }
      : undefined;
  }

  protected redraw(): void {
    if (!this.sys.isActive() || !this.readable()) return;
    for (const button of this.#buttons) button.destroy();
    this.#buttons = [];
    this.#stops = new Map();
    destroyChildren(this);
    this.#hints?.reset();

    this.drawScreen();

    this.#route =
      this.#route ??
      new FocusRoute(this, {
        onCancel: () => this.leave(),
        // Start / Menu and View skip the comic, as B does; A with nothing focused turns the page.
        onPause: () => this.leave(),
        onView: () => this.leave(),
        primary: () => "next",
      });
    this.#route.set(this.#stops.has("back") ? ["back", "next", "skip"] : ["next", "skip"], this.#stops);
  }

  protected addSkip(rect: Rect): void {
    const skip = new McButton(this, {
      kind: "onInk",
      label: t("scenario.skip"),
      type: typeRole.label,
      rect,
      onClick: () => this.leave(),
    });
    this.#buttons.push(skip);
    this.#hints?.button(skip, ["pause"], "ink");
    this.#stops.set("skip", { rect, activate: () => this.leave() });
  }

  /** The main button: the next beat, or on the last one the way out. */
  protected addCta(rect: Rect): void {
    this.#buttons.push(
      new McButton(this, {
        kind: "primary",
        label: this.ctaLabel(this.current >= this.beatCount() - 1),
        type: typeRole.barTitle,
        rect,
        onClick: () => this.#advance(),
      }),
    );
    this.#stops.set("next", { rect, activate: () => this.#advance() });
  }

  /** BACK, from the second beat on. */
  protected addBack(rect: Rect): void {
    if (this.current === 0) return;
    this.#buttons.push(
      new McButton(this, {
        kind: "onInk",
        label: t("scenario.backCaps"),
        type: typeRole.label,
        rect,
        onClick: () => this.#back(),
      }),
    );
    this.#stops.set("back", { rect, activate: () => this.#back() });
  }

  /**
   * Tapping the picture, down to `bottom`, advances too, under the buttons so it never steals their clicks: a tap,
   * never the lift that ends a swipe.
   */
  protected addPageTap(bottom: number, id: string): void {
    const tapZone = this.add.zone(0, 0, this.scale.gameSize.width, bottom).setOrigin(0, 0).setInteractive();
    onTap(tapZone, () => this.#advance(), id);
    this.children.sendToBack(tapZone);
  }

  protected drawDots(centerX: number, y: number): void {
    const total = this.beatCount();
    if (total <= 1) return;
    const size = 8;
    const gap = 10;
    let x = centerX - (total * size + (total - 1) * gap) / 2 + size / 2;
    for (let index = 0; index < total; index += 1) {
      this.add.circle(x, y, size / 2, surface.paper.hex, index === this.current ? 1 : 0.3);
      x += size + gap;
    }
  }
}
