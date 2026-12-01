/**
 * The "Achievement unlocked" popup (docs/achievements.md, "Unlock popup"): a gold trophy badge pops in over whatever
 * screen is up, a bar opens out of it with the achievement's name and what it earned, holds, and folds away, with the
 * achievement sound. Two or more at once stack into one counted popup; a tap opens it into a list of them all, with
 * Collapse (back to the popup) and Dismiss. What opens in Extras (`scenes/music-button.ts` finds it) comes in the same
 * popup on its own beat, after the achievements', with the Extras sting (the owner, 2026-10-20;
 * `view/achievement-toast.ts`).
 *
 * It looks for newly earned achievements once a second, from what the last `refreshUnlocks()` read (Game over and
 * the Title refresh as a game ends), and remembers what it announced (`platform/achievements-seen.ts`). The first look
 * on a device with nothing stored only records what is already earned.
 *
 * Settings ▸ More ▸ Achievements sets how long it stays up (or turns it off) and where it shows; picking either shows
 * a sample; Off silences achievements only, never the Extras news. It runs for the whole session from Boot. A single
 * popup takes no input, so a tap lands on whatever it covers (`CHROME_SCENES`); a stack takes a tap on itself only,
 * and its open list holds every other screen's input until it closes.
 *
 * The scene draws nothing: it keeps the timing, the queue and the input holds, and publishes the popup, the panel's
 * move and the open list (`ui/toast-state.ts`) for `mc-toast` in the chrome layer.
 */
import Phaser from "phaser";
import type { AchievementToast as AchievementModel, ChromeToast } from "@mc/ui";
import { typeRole } from "../tokens.js";
import { t } from "../i18n/translate.js";
import { artLanguageNow } from "../art/art-source.js";
import { achievementTextIn } from "../progression/achievements-es.js";
import { cardNamesReady, loadCardNames } from "../view/card-names.js";
import { cardTextReady, loadCardText } from "../view/card-text.js";
import { setToasts } from "../ui/toast-state.js";
import { appSession } from "../session.js";
import { achievementPopupHoldMs, achievementPopupScale } from "../settings.js";
import { achievementDefNow, earnedAchievementIds, onProgressRead, refreshUnlocks } from "../progression/progression.js";
import { wakeLoop } from "../router/loop-wake.js";
import { backfillProgress } from "../progression/stats-backfill.js";
import { onGuidePrefsChange } from "../guide/guide-store.js";
import { achievementsSeen, rememberAchievementsSeen } from "../platform/achievements-seen.js";
import {
  achievementToastRect,
  achievementToastsOf,
  extrasToastsOf,
  newAchievementsOf,
  toastKeepsLoopAwake,
  toastListLayout,
  TOAST_OPEN_MS,
  TOAST_POP_MS,
  type ExtrasToastSource,
  type ToastListLayout,
  sampleAchievementToast,
  toastFrameAt,
  toastShapeAt,
  type AchievementToast,
} from "../view/achievement-toast.js";
import { formFactorFor, type Rect } from "../view/layout.js";
import { lerp } from "../view/motion-math.js";
import { bindExtraInput } from "./extra-input.js";
import { CHROME_SCENES, SCENES } from "./keys.js";

/** How often it looks for something newly earned. */
const CHECK_MS = 1000;
/**
 * How long news waits for more before it shows: achievements and Extras are found by two scenes a second apart, and a
 * game's result opens both at once, so they gather into their two popups rather than trickling in.
 */
const GATHER_MS = 1200;
const SOURCE = "achievement-toast";

interface Showing {
  readonly toast: AchievementToast;
  readonly rect: Rect;
  readonly totalMs: number;
  startedAt: number;
  /** The sizes and offsets the popup's words are set at, with the Settings scale already applied. */
  readonly words: Pick<
    AchievementModel,
    "slim" | "labelSize" | "titleSize" | "textX" | "headingY" | "titleY" | "rightX"
  >;
  /** Where the popup's animation has got to, and whether it shows (an open list hides it). */
  frame: { badgeScale: number; open: number; alpha: number };
  visible: boolean;
}

/** An opened stack's list: where it grows from and to, and the screens whose input it holds. */
interface OpenList {
  phase: "opening" | "open" | "closing";
  /** The popup the panel grows out of and shrinks back into. */
  readonly from: Rect;
  readonly layout: ToastListLayout;
  readonly held: readonly { readonly scene: Phaser.Scene; readonly pointer: boolean; readonly keyboard: boolean }[];
  /** How far the panel has grown from the popup (0) to the list (1), while it moves. */
  motion: number | null;
  tween: Phaser.Tweens.Tween | null;
}

/** How long the list takes to grow out of the popup, and to shrink back. */
const LIST_OPEN_MS = 220;
const LIST_CLOSE_MS = 180;

export class AchievementToastScene extends Phaser.Scene {
  #queue: AchievementToast[] = [];
  #showing: Showing | null = null;
  #list: OpenList | null = null;
  /** News gathered for the next popups, and when the last of it came. */
  #gathered: { achievements: string[]; extras: ExtrasToastSource[]; at: number } | null = null;
  #lastCheck = Number.NEGATIVE_INFINITY;
  /** Gathered news waiting on its language's card names before it is queued. */
  #loading = 0;
  /** Every toast shown this session, newest last: read by the e2e specs. */
  #shownCount = 0;

  constructor() {
    super(SCENES.achievementToast);
  }

  create(): void {
    this.scale.on(Phaser.Scale.Events.RESIZE, this.#onResize, this);
    // A How to Play lesson finished changes no save, so its achievement is read again here.
    const unsubscribe = onGuidePrefsChange(() => void refreshUnlocks().catch(() => false));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, unsubscribe);
    // The look for news runs in `update()`: a fresh read of the saves wakes a sleeping loop (`router/loop-sleep.ts`) so
    // it is seen within a second, as it is with the loop running, rather than at the loop's next heartbeat.
    const offRead = onProgressRead(() => wakeLoop());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, offRead);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.#onResize, this);
      setToasts(SOURCE, []);
    });
    this.input.keyboard?.on("keydown-ESC", () => {
      if (this.#list) this.collapse();
    });
    // B closes the open list as Escape does, and A / Start dismisses it (the list's two buttons are Collapse and Dismiss,
    // and a pad has no pointer to press them with). A closed popup has nothing to answer, so the pad leaves it alone.
    bindExtraInput(this, {
      blocked: () => this.#list === null,
      intents: {
        cancel: () => this.collapse(),
        activate: () => {
          if (this.listOpen) this.dismiss();
        },
        pause: () => {
          if (this.listOpen) this.dismiss();
        },
      },
    });
  }

  /** An opened list is up, opening or closing: every other screen's keys and buttons are held meanwhile (`conflictPromptOwnsInput`). */
  /** Moves in `update()` while it shows or queues a popup: the loop must run (`router/loop-rest.ts`). */
  get keepsLoopAwake(): boolean {
    return toastKeepsLoopAwake({
      showing: this.#showing !== null,
      queued: this.#queue.length,
      gathering: this.#gathered !== null,
      loading: this.#loading,
    });
  }

  get listHeld(): boolean {
    return this.#list !== null;
  }

  /** The opened list of achievements is up: it owns B / Esc, so the Board holds its own input meanwhile. */
  get listOpen(): boolean {
    return this.#list?.phase === "open";
  }

  /** Read by the debug snapshot (`ui/debug-dump.ts`) and the e2e specs. */
  debugState(): Record<string, unknown> {
    return {
      showing: this.#showing?.toast ?? null,
      rect: this.#showing?.rect ?? null,
      queued: this.#queue.length,
      shown: this.#shownCount,
      place: appSession().settings.achievementPopupPlace,
      expanded: this.#list?.phase === "open",
      collapseRect: this.#list?.phase === "open" ? this.#list.layout.collapse : null,
      dismissRect: this.#list?.phase === "open" ? this.#list.layout.dismiss : null,
    };
  }

  /** Settings' sample: shown at once in place of whatever is up, so a new time or position is seen right away. */
  preview(): void {
    const ms = achievementPopupHoldMs(appSession().settings.achievementPopupTime);
    this.#closeList();
    this.#clear();
    this.#queue = [];
    if (ms === 0) return;
    this.#start(sampleAchievementToast(ms / 1000));
  }

  /** Gathers these newly earned achievement ids for the next popup, unless the popup is turned off. */
  announce(ids: readonly string[]): void {
    if (ids.length === 0 || achievementPopupHoldMs(appSession().settings.achievementPopupTime) === 0) return;
    this.#gather().achievements.push(...ids);
  }

  /** Gathers what just opened in Extras for the popup after the achievements' (`scenes/music-button.ts`). */
  announceExtras(items: readonly ExtrasToastSource[]): void {
    if (items.length === 0) return;
    this.#gather().extras.push(...items);
  }

  #gather(): { achievements: string[]; extras: ExtrasToastSource[]; at: number } {
    this.#gathered ??= { achievements: [], extras: [], at: 0 };
    this.#gathered.at = this.time.now;
    return this.#gathered;
  }

  /** Achievements first, stacked when several, then Extras on their own beat. */
  #flush(): void {
    const gathered = this.#gathered;
    this.#gathered = null;
    if (!gathered) return;
    const lang = artLanguageNow();
    const push = (): void => {
      const sources = gathered.achievements.flatMap((id) => {
        const def = achievementDefNow(id);
        return def ? [{ ...def, ...achievementTextIn(def, lang) }] : [];
      });
      this.#queue.push(...achievementToastsOf(sources), ...extrasToastsOf(gathered.extras));
    };
    // Proper names inside an achievement come from the language's card tables: wait for them rather than show English.
    if (cardNamesReady(lang) && cardTextReady(lang)) push();
    else {
      // The loop stays up while the names load, and is woken when the popup is queued (`router/loop-sleep.ts`).
      this.#loading++;
      const done = (): void => {
        this.#loading--;
        push();
        wakeLoop();
      };
      void Promise.all([loadCardNames(lang), loadCardText(lang)]).then(done, done);
    }
  }

  override update(time: number): void {
    if (time - this.#lastCheck >= CHECK_MS) {
      this.#lastCheck = time;
      this.#check();
    }
    if (this.#gathered && time - this.#gathered.at >= GATHER_MS) this.#flush();
    // An open list holds the popup where it is until it closes.
    if (this.#list) return;
    const showing = this.#showing;
    if (showing) {
      const frame = toastFrameAt(time - showing.startedAt, showing.totalMs, appSession().settings.reducedMotion);
      if (frame.done) this.#clear();
      else {
        showing.frame = frame;
        this.#publish();
      }
    }
    if (!this.#showing && this.#queue.length > 0) this.#start(this.#queue.shift()!);
  }

  #check(): void {
    // Older games being filled in (#529) earn quietly: what they unlock is announced together when it ends.
    if (backfillProgress().running) return;
    const earned = earnedAchievementIds();
    if (earned === null) return;
    const seen = achievementsSeen();
    const { fresh, remember } = newAchievementsOf(seen, earned);
    if (seen !== null && fresh.length === 0) return;
    rememberAchievementsSeen(remember);
    this.announce(fresh);
  }

  /** Shows `toast`; `resumeFrom` keeps a redrawn popup's place in its animation (a resize). */
  #start(toast: AchievementToast, resumeFrom?: { readonly startedAt: number; readonly totalMs: number }): void {
    const settings = appSession().settings;
    const totalMs = resumeFrom?.totalMs ?? (achievementPopupHoldMs(settings.achievementPopupTime) || 5000);
    const { width, height } = this.scale.gameSize;
    const formFactor = formFactorFor(width, height);
    const phone = formFactor === "phone" || formFactor === "phoneLandscape";
    const scale = achievementPopupScale(settings.achievementPopupSize);
    const rect = achievementToastRect(settings.achievementPopupPlace, width, height, phone, scale);
    const slim = settings.achievementPopupPlace === "titleBar";
    // Every offset and size below is the medium popup's, times the Settings scale.
    const k = (n: number): number => Math.round(n * scale);
    const still = settings.reducedMotion ? 1 : 0;
    this.#showing = {
      toast,
      rect,
      totalMs,
      startedAt: resumeFrom?.startedAt ?? this.time.now,
      words: {
        slim,
        labelSize: Math.max(8, k(typeRole.label.size)),
        titleSize: k(slim ? 15 : phone ? 16 : 18),
        textX: rect.x + rect.height + k(12),
        headingY: rect.y + k(slim ? 7 : 14),
        titleY: rect.y + k(slim ? 20 : 30),
        rightX: rect.x + rect.width - k(14),
      },
      frame: { badgeScale: still, open: still, alpha: still },
      visible: true,
    };
    this.#publish();
    if (resumeFrom) return;
    this.#shownCount += 1;
    appSession().music?.playEffect(toast.kind === "extra" ? "extras-unlocked" : "achievement-unlocked");
  }

  /** What the popup, and the panel or list of an opened stack, look like now. */
  #publish(): void {
    const out: ChromeToast[] = [];
    const showing = this.#showing;
    const list = this.#list;
    if (showing?.visible) out.push(this.#popupOf(showing));
    if (showing && list) {
      const { width, height } = this.scale.gameSize;
      const whole = { x: 0, y: 0, width, height };
      const base = { box: whole, alpha: 1, dx: 0, dy: 0 } as const;
      if (list.phase === "open") {
        const { layout } = list;
        const kind = showing.toast.kind;
        out.push({
          ...base,
          key: `${SOURCE}:list`,
          variant: "achievement-list",
          panel: layout.panel,
          heading: { box: layout.heading, text: showing.toast.heading },
          rows: layout.rows.map((box, i) => ({
            box,
            title: showing.toast.items[i]!.title,
            detail: showing.toast.items[i]!.detail,
          })),
          more: layout.moreRow
            ? {
                box: layout.moreRow,
                text: t(kind === "extra" ? "toast.moreExtras" : "toast.moreTrophies", { count: layout.more }),
              }
            : null,
          collapse: { box: layout.collapse, label: t("toast.collapse") },
          dismiss: { box: layout.dismiss, label: t("toast.dismiss") },
        });
      } else if (list.motion !== null) {
        const t = list.motion;
        const a = list.from;
        const b = list.layout.panel;
        out.push({
          ...base,
          key: `${SOURCE}:motion`,
          variant: "achievement-motion",
          panel: {
            x: lerp(a.x, b.x, t),
            y: lerp(a.y, b.y, t),
            width: lerp(a.width, b.width, t),
            height: lerp(a.height, b.height, t),
          },
          dim: t,
        });
      }
    }
    setToasts(SOURCE, out, (_key, action) => {
      if (action === "expand") this.expand();
      else if (action === "scrim" || action === "collapse") this.collapse();
      else if (action === "dismiss") this.dismiss();
    });
  }

  #popupOf(showing: Showing): AchievementModel {
    const { toast, rect, frame, words } = showing;
    const { bar, badge } = toastShapeAt(rect, frame.open);
    const radius = badge.r * frame.badgeScale;
    // The game's monogram, sized to sit inside the trophy's bowl (`trophyBowlOf`).
    const bowl = trophyBowlOf(rect.height / 2);
    // Bangers' capitals stand about three quarters of the font size; shrunk when the bowl is narrower than the letters.
    const size = Math.min(Math.max(8, Math.floor(bowl.height / 0.75)), Math.max(6, Math.floor(bowl.width / 1.1)));
    return {
      key: `${SOURCE}:popup`,
      variant: "achievement",
      box: rect,
      alpha: frame.alpha,
      dx: 0,
      dy: 0,
      // A stack opens on a tap anywhere on it; a single popup takes no input at all.
      tap: toast.items.length > 0 ? "expand" : null,
      bar,
      badge,
      badgeKind: toast.badge,
      badgeScale: frame.badgeScale,
      open: frame.open,
      heading: toast.heading,
      title: toast.title,
      reward: toast.reward,
      monogram: { cx: badge.cx, cy: badge.cy + trophyBowlOf(radius).dy, size },
      ...words,
    };
  }

  #clear(): void {
    if (!this.#showing) return;
    this.#showing = null;
    setToasts(SOURCE, []);
  }

  /** A popup up when the screen changes size is redrawn for the new size, keeping its place in the animation. */
  #onResize(): void {
    const showing = this.#showing;
    if (!showing) return;
    const open = this.#list !== null;
    this.#closeList();
    const { toast, startedAt, totalMs } = showing;
    this.#clear();
    this.#start(toast, { startedAt, totalMs });
    if (open) this.expand();
  }

  /**
   * Opens the stack on screen into its list: every line, Collapse and Dismiss, in place of the popup. The popup's clock
   * stops, and every screen under it stops taking input (as the music player does) until the list closes. The panel
   * grows out of the popup and shrinks back into it (reduced motion: no movement). The list's size and place never
   * follow the popup's own Settings.
   */
  expand(): void {
    const showing = this.#showing;
    if (!showing || showing.toast.items.length === 0 || this.#list) return;
    const held = this.scene.manager
      .getScenes(true)
      .filter((scene) => scene !== this && !CHROME_SCENES.has(scene.scene.key) && scene.input)
      .map((scene) => ({ scene, pointer: scene.input.enabled, keyboard: scene.input.keyboard?.enabled === true }));
    for (const { scene, pointer, keyboard } of held) {
      if (pointer) scene.input.enabled = false;
      if (keyboard && scene.input.keyboard) scene.input.keyboard.enabled = false;
    }
    showing.visible = false;
    const { width, height } = this.scale.gameSize;
    const formFactor = formFactorFor(width, height);
    const phone = formFactor === "phone" || formFactor === "phoneLandscape";
    const layout = toastListLayout(showing.toast.items.length, width, height, phone);
    const list: OpenList = {
      phase: "opening",
      from: showing.rect,
      layout,
      held,
      motion: null,
      tween: null,
    };
    this.#list = list;
    this.#animatePanel(list, 0, 1, LIST_OPEN_MS, "Cubic.easeOut", () => {
      if (this.#list === list) {
        list.phase = "open";
        list.motion = null;
        this.#publish();
      }
    });
  }

  /** Closes the list back into the popup, which then holds open for its full time again. */
  collapse(): void {
    this.#closeAnimated("collapse");
  }

  /** Closes the list and the popup with it; the next one queued, if any, follows. */
  dismiss(): void {
    this.#closeAnimated("dismiss");
  }

  #closeAnimated(how: "collapse" | "dismiss"): void {
    const list = this.#list;
    if (!list || list.phase !== "open") return;
    // The contents go at once; the panel shrinks back into the popup.
    list.phase = "closing";
    this.#animatePanel(list, 1, 0, LIST_CLOSE_MS, "Cubic.easeIn", () => {
      if (this.#list !== list) return;
      this.#closeList();
      const showing = this.#showing;
      if (!showing) return;
      if (how === "dismiss") {
        this.#clear();
        return;
      }
      showing.visible = true;
      // Fully open, at the start of its hold.
      showing.startedAt = this.time.now - (appSession().settings.reducedMotion ? 0 : TOAST_POP_MS + TOAST_OPEN_MS);
      this.#publish();
    });
  }

  /**
   * The panel moving between the popup (`t` 0) and the open list (`t` 1), with the screen dimming in step; `done` runs
   * at the end. Reduced motion skips straight to the end.
   */
  #animatePanel(list: OpenList, from: number, to: number, ms: number, ease: string, done: () => void): void {
    if (appSession().settings.reducedMotion) {
      done();
      return;
    }
    list.motion = from;
    this.#publish();
    const state = { t: from };
    list.tween = this.tweens.add({
      targets: state,
      t: to,
      duration: ms,
      ease,
      onUpdate: () => {
        list.motion = state.t;
        this.#publish();
      },
      onComplete: () => {
        list.tween = null;
        list.motion = null;
        done();
      },
    });
  }

  /** Takes the list down at once (no animation) and gives the screens under it their input back. */
  #closeList(): void {
    const list = this.#list;
    if (!list) return;
    this.#list = null;
    list.tween?.stop();
    for (const { scene, pointer, keyboard } of list.held) {
      if (!scene.sys.isActive()) continue;
      if (pointer) scene.input.enabled = true;
      if (keyboard && scene.input.keyboard) scene.input.keyboard.enabled = true;
    }
    this.#publish();
  }
}

/**
 * The trophy's bowl inside a badge of radius `r`: the space the monogram sits in, as a width, a height and its centre's
 * offset below the badge's centre (negative: above it). The whole trophy keeps inside the badge's ring.
 */
function trophyBowlOf(r: number): { readonly width: number; readonly height: number; readonly dy: number } {
  return { width: 0.64 * r, height: 0.3 * r, dy: -0.21 * r };
}
