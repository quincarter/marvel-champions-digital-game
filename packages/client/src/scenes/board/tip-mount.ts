/**
 * The board's own opportunistic-tip mount (guided mode G10e part 2, `docs/guided-mode.md` §4 G10e "Part 2
 * (display)"): the thin Phaser adapter that turns `view/tip-schedule.ts#advance`'s pacing decisions into a drawn
 * `McTipToast`. Unlike `BoardGuideMount` (the scripted-lesson rail/callout, only built for a guided tutorial run —
 * `appSession().guidedRun`), this mount is always built once a game exists: opportunistic tips are "the main use"
 * at the Full guide level in an ordinary, non-tutorial game (this box's own brief), not a tutorial-only feature.
 *
 * **Every Phaser widget here is rebuilt fresh on every draw, never held across redraws** — the same discipline
 * `scenes/board/guide-mount.ts`'s own header documents and for the identical reason: `BoardScene#draw` empties its
 * entire display list every redraw (`ui/destroy-children.ts`), so a `McTipToast` instance held as a field would
 * reference containers Phaser already destroyed out from under it the next time this module tried to update it.
 *
 * **Pacing lives in `view/tip-schedule.ts`, not here.** This module's own job is narrower: feed it observations,
 * remember which `Tip` (if any) is currently displayed, mark it seen the moment it's shown (`markTipSeen`, per the
 * brief: "mark a tip seen when it's shown"), auto-hide it the moment the player does anything else (the next fresh
 * store update, whatever it is), and never draw it while `blocked()` says an overlay or a lesson step already owns
 * the screen.
 *
 * **The tutorial's own suppressed ids** (`TUTORIAL_SUPPRESSED_TIP_IDS`): while a guided run is active, four
 * opportunistic-tip ids duplicate content the scripted lessons already teach on their own schedule — "Back to
 * Peter" covers hand size differing by form, "Acting on his turn" a boost card flipping during an enemy's activation,
 * "The villain phase" a Spider-Sense-style draw on being attacked, and "Minions & allies" an engaged minion. The brief also names
 * "flip", "paying" and "thwart" as lesson content, but no opportunistic tip exists for any of those today (`flip`,
 * `resource`/`cost` and `thwart` are basic-concept glossary ids, never emitted by `tipsFor`'s own glossary catch-all,
 * which only surfaces keywords/statuses — `guide-tips.ts`'s own `glossaryTips` calls `rulesGlossaryOf` without
 * `includeConcepts`) — there's nothing to suppress for those, so this list only names the four that actually fire.
 */
import { appSession } from "../../session.js";
import { guideHintText, guideKeyLabel, phoneGuideHintText } from "../../view/guide-hint.js";
import { inputDevice } from "../../platform/input-device.js";
import type { EngineDeps } from "@mc/engine";
import { gameDeps } from "../../content/game-deps.js";
import { markTipSeen, withLevel } from "../../guide/guide-prefs.js";
import { guidePrefs, setGuidePrefs } from "../../guide/guide-store.js";
import type { BoardLayout, Rect } from "../../view/layout.js";
import type { LessonObservation } from "../../view/lesson-model.js";
import type { Tip } from "../../view/guide-tips.js";
import { advance, initialTipScheduleState, type TipScheduleState } from "../../view/tip-schedule.js";
import { McTipToast, type McTipToastContent } from "../../ui/tip-toast.js";
import type { BoardScene } from "../board.js";

/** See this module's own header — the opportunistic-tip ids the scripted tutorial already covers. */
export const TUTORIAL_SUPPRESSED_TIP_IDS: readonly string[] = [
  "situation:handSizeDiffers",
  "situation:boostFlip",
  "situation:drawOnAttack",
  "situation:minionEngaged",
];

const NO_SUPPRESS: readonly string[] = [];

export class BoardTipMount {
  readonly #scene: BoardScene;
  readonly #deps: () => EngineDeps;
  #state: TipScheduleState = initialTipScheduleState;
  #displayed: Tip | null = null;
  /** The last draw had a title row for a tip to wait folded on. */
  #folds = false;
  /** The tip the player opened from its folded line (`draw`'s `strip`). */
  #opened: Tip | null = null;
  /** This frame's toast, if one was drawn — kept only for a headless click-through's `debugRects` hook, mirroring
   * `BoardGuideMount`'s own `#lastPanel`/`#lastCallout`. */
  #lastToast: McTipToast | null = null;
  /** `blocked` as of the last `pollBlocked` call — see that method's own doc comment. Starts `true` so a tip
   * that happens to arm while the board is still mid-setup never fires a spurious redraw on its very first poll. */
  #lastBlocked = true;
  /** The keyboard/pad focus-region state (§3.10, §7 accessibility fix) — mirrors `BoardGuideMount`'s own fields
   * and reasoning: `McTipToast` is rebuilt fresh every draw and always starts unfocused, so the persistent index
   * lives here and is reapplied after every rebuild (`#applyRegionFocus`). */
  #regionActive = false;
  #regionFocusIndex = -1;
  /** True when the last draw read the input in use for its hint line, so a change of input changes the table. */
  hintRead = false;

  constructor(scene: BoardScene, deps: () => EngineDeps = gameDeps) {
    this.#scene = scene;
    this.#deps = deps;
  }

  /**
   * Feeds a fresh store observation in — call once per genuinely new command (`fresh` in `BoardScene#onState`,
   * never on an `inFlight`-only redelivery of the same version, which would otherwise auto-hide a tip the instant
   * it was shown). `blocked`/`guidedRun` are read fresh every call, since either can change without a new command
   * (an overlay opening is itself usually part of the very state this observation carries, but the villain-phase
   * walkthrough and a lesson step both close themselves with no dispatch — `pollBlocked` covers that half).
   */
  onObservation(observation: LessonObservation, blocked: boolean, guidedRun: boolean): void {
    // "Auto-hides when the player acts" (the brief): any later command at all clears whatever was showing, before
    // this call decides whether a new one should replace it.
    this.#displayed = null;

    const suppress = guidedRun ? TUTORIAL_SUPPRESSED_TIP_IDS : NO_SUPPRESS;
    const result = advance(this.#state, observation, this.#deps(), guidePrefs(), { blocked, suppress });
    this.#state = result.state;
    if (result.tip) {
      this.#displayed = result.tip;
    }
  }

  /** Its text is on screen, or about to be: not one that waits folded on a phone's title row. */
  get speaking(): boolean {
    return this.#displayed !== null && (this.#opened === this.#displayed || !this.#folds);
  }

  /** True while a tip is currently up, whether or not it's actually drawing this frame (`blocked` can hide it
   * without discarding it — see `draw`'s own doc comment). */
  get displayed(): Tip | null {
    return this.#displayed;
  }

  /** "Got it" / the top-right × — both simply dismiss (docs/guided-mode.md §4 G10e: "Got it and × to dismiss"). */
  dismiss(): void {
    if (this.#displayed) this.#markSeen(this.#displayed);
    this.#displayed = null;
  }

  #markSeen({ id }: Tip): void {
    if (!guidePrefs().seenTips.includes(id)) setGuidePrefs(markTipSeen(guidePrefs(), id));
  }

  /** "Turn tips off" (§4 G10e): a deliberate choice, so it saves — drops the guide level to Hints, the same
   * level a player who declines Full from the first-run chooser lands on. */
  turnOff(): void {
    setGuidePrefs(withLevel(guidePrefs(), "hints"));
    this.#displayed = null;
  }

  /**
   * Draws this frame's toast, or nothing — `blocked` (an overlay or a lesson step owns the screen right now) hides
   * it without discarding `#displayed`, so it reappears the moment the block lifts (`pollBlocked` below), the same
   * way `BoardGuideMount`'s own spotlight waits for `guideBannerClear()`.
   *
   * With a `strip` (a phone's table of loose cards) it waits there folded to one line, off every card, until opened.
   *
   * Placed off the board's own hand and play area this frame, so it stays clear of an open log or the mission card.
   */
  draw(
    viewport: Rect,
    smallScreen: boolean,
    zones: BoardLayout["zones"],
    blocked: boolean,
    strip: Rect | null = null,
  ): void {
    this.#lastToast = null;
    this.hintRead = false;
    this.#folds = strip !== null;
    if (!this.#displayed || blocked) return;
    this.hintRead = !this.#regionActive;
    const { settings } = appSession();
    const shown = this.#displayed;
    const folded = strip !== null && this.#opened !== shown;
    const content: McTipToastContent = {
      title: this.#displayed.title,
      body: this.#displayed.body,
      // The guide's own focus-region key hint (§3.10, §7 fix), same "only when nothing else needs the slot and
      // this surface isn't already focused" rule `BoardGuideMount#withFocusHint` uses — this toast has no
      // gate-escape nudge of its own to compete with, so the only guard here is `#regionActive`.
      hint: this.#regionActive ? null : (strip ? phoneGuideHintText : guideHintText)(inputDevice(), settings),
    };
    const toast = new McTipToast(this.#scene, {
      onGotIt: () => this.#act(() => this.dismiss()),
      onClose: () => this.#act(() => this.dismiss()),
      onTurnOff: () => this.#act(() => this.turnOff()),
    });
    if (folded)
      toast.updateFolded(shown.title, strip, this.#regionActive ? null : guideKeyLabel(inputDevice(), settings), () =>
        this.#act(() => {
          this.#opened = shown;
          // The opened tip's controls are others: a keyboard or pad starts at its first.
          this.#regionFocusIndex = this.#regionActive ? 0 : -1;
        }),
      );
    else toast.update(content, viewport, smallScreen, zones.hand, zones.playArea);
    this.#lastToast = toast;
    // Seen once its text is on screen: one held back, or left folded, until the player's next move may come up again.
    if (!folded) this.#markSeen(shown);
    if (this.#regionActive) this.#applyRegionFocus();
  }

  /**
   * Call every frame (`BoardScene#update`, mirroring `BoardGuideMount#pollBanner`'s own reasoning): the villain-
   * phase walkthrough and a lesson step's own callout can both clear on their own client-side timer with no new
   * store dispatch, so a tip that was held back while `blocked` was true needs a redraw the moment it turns false
   * to actually reappear, not wait for the next unrelated redraw. A no-op unless a tip is actually waiting to be
   * shown, requesting a redraw only on the falling edge — never every frame — the same cheap-poll shape
   * `BoardGuideMount#pollBanner` already uses.
   */
  pollBlocked(blocked: boolean): void {
    if (this.#displayed !== null && this.#lastBlocked && !blocked) this.#scene.requestGuideRedraw();
    this.#lastBlocked = blocked;
  }

  /** Escape while a tip is drawn: closes its open term tooltip first, else dismisses it like "Got it". Returns false
   * (Escape falls through to the board's usual Pause handling) when no tip is on screen. */
  /** Whether Escape would act here (a tip toast is up), without doing it. */
  escapeActs(): boolean {
    return this.#lastToast !== null;
  }

  handleEscape(): boolean {
    if (!this.#lastToast) return false;
    this.#lastToast.handleEscape();
    this.#scene.requestGuideRedraw();
    return true;
  }

  /** Headless click-through hook only: this frame's toast rects, or `null` when nothing drew. */
  debugRects(): { readonly focusables: readonly Rect[]; readonly tooltipLink: Rect | null } | null {
    return this.#lastToast?.debugRects() ?? null;
  }

  /** True while this frame's toast has at least one keyboard-focusable control — mirrors
   * `BoardGuideMount#focusAvailable`'s own doc comment, same reasoning. */
  focusAvailable(): boolean {
    return (this.#lastToast?.debugRects().focusables.length ?? 0) > 0;
  }

  /** "G"/pad-X moving focus *into* the toast (§3.10, §7 fix). Returns whether there was anything to focus. */
  enterFocus(): boolean {
    if (!this.focusAvailable()) return false;
    this.#regionActive = true;
    this.#regionFocusIndex = 0;
    this.#applyRegionFocus();
    return true;
  }

  /** "G"/pad-X moving focus back out to the board, or the board's own self-heal once the toast disappears. */
  exitFocus(): void {
    this.#regionActive = false;
    this.#regionFocusIndex = -1;
    this.#lastToast?.blur();
  }

  /** Tab/Shift+Tab or an arrow key, while the toast owns focus — a no-op otherwise. */
  moveFocus(direction: 1 | -1): void {
    if (!this.#regionActive) return;
    const count = this.#lastToast?.debugRects().focusables.length ?? 0;
    if (count === 0) return;
    const from = this.#regionFocusIndex < 0 ? 0 : this.#regionFocusIndex;
    this.#regionFocusIndex = (((from + direction) % count) + count) % count;
    this.#applyRegionFocus();
  }

  /** Enter/A, while the toast owns focus — activates whichever control focus is currently on. */
  activateFocused(): void {
    if (!this.#regionActive) return;
    this.#lastToast?.activateFocused();
  }

  #applyRegionFocus(): void {
    this.#lastToast?.focusAt(this.#regionFocusIndex);
  }

  #act(fn: () => void): void {
    fn();
    this.#scene.requestGuideRedraw();
  }
}
