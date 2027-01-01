/**
 * The music button (#191): a note in the top bar, just left of the Report button, on the screens that leave it a slot
 * (`ui/music-slot.ts`: the table and Title). A tap opens the music player (`scenes/music-player.ts`); a second tap
 * closes it.
 *
 * Each time a new song starts it says so. On a tablet or desktop the button opens out to its left into "Now playing"
 * and the song's title, holds, and folds back into the note. On a phone, where the bar has no room, a notification
 * slides down from the top instead. Neither takes a tap: a tap lands on what is under it, so the notification never
 * swallows a press meant for the table (the note itself opens the player). Reduced motion shows and hides them
 * without the movement.
 *
 * Like the Report button it runs for the whole session from Boot as chrome: kept just under the Report button, above
 * every screen and the music player, never covering a search field (`CHROME_SCENES`). The note itself is drawn by the
 * Lit chrome layer (`dom/chrome-layer.ts`), which calls `togglePlayer()`; this scene places it, anchors the player to
 * it and times the "Now playing" announcement, published for `mc-toast` in the chrome layer (`ui/toast-state.ts`).
 */
import Phaser from "phaser";
import { overlays } from "../services/overlays.js";
import type { Track } from "../audio/music-catalog.js";
import { font } from "../tokens.js";
import { askingStripOf, musicSlots, pillEdgeOf, setShownMusicButton, shownMusicButton } from "../ui/music-slot.js";
import { reportButtonSlot } from "../view/report-button.js";
import { languageSlotBeside } from "../view/language-button.js";
import { themeSlotBeside } from "../view/theme-button.js";
import { formFactorFor, type Rect } from "../view/layout.js";
import { lerp } from "../view/motion-math.js";
import {
  NOW_PLAYING_HOLD_MS,
  NOW_PLAYING_LATE_MS,
  NOW_PLAYING_OPEN_MS,
  clearOfAsking,
  nowPlayingBanner,
  nowPlayingPhonePill,
  nowPlayingPill,
  nowPlayingTitleOf,
} from "../view/music-player.js";
import { appSession } from "../session.js";
import { earnedAchievementIds, extras } from "../progression/progression.js";
import type { Extras } from "../progression/extras.js";
import { extrasNewsHeadline, newExtrasOf, openExtrasOf, packEntryIds } from "../view/extras-news.js";
import type { AchievementToastScene } from "./achievement-toast.js";
import { setChromeButton } from "../ui/chrome-state.js";
import { setToasts } from "../ui/toast-state.js";
import { chromeDrawnByDom } from "../ui/dom-chrome.js";
import { SCENES } from "./keys.js";

/** The scenes that sort themselves above the screens: this one, its player, the Report button and panel, and Music. */
const ABOVE_SCREENS: ReadonlySet<string> = new Set([
  SCENES.musicButton,
  SCENES.musicPlayer,
  SCENES.languageButton,
  SCENES.languagePopup,
  SCENES.themeButton,
  SCENES.reportButton,
  SCENES.reportIssue,
  SCENES.music,
  SCENES.powerSavingNotice,
  SCENES.achievementToast,
  SCENES.syncPrompt,
  SCENES.syncSetupNotice,
]);
/** How often it looks for something newly open in Extras. */
const EXTRAS_CHECK_MS = 1000;
/** The widest the pill opens out on a tablet or desktop, so it never runs the length of the bar. */
const PILL_MAX_WIDTH = 360;
const SOURCE = "now-playing";

interface Announcement {
  readonly track: Track;
  readonly at: number;
}

export class MusicButtonScene extends Phaser.Scene {
  #rect: Rect | null = null;
  /** The screen under draws this button itself in the DOM (`ui/dom-chrome.ts`): placed, but not drawn by the layer. */
  #dom = false;
  /** A song that started and has not been announced yet. */
  #pending: Announcement | null = null;
  /** The announcement on screen: its pieces, and how far it has opened (0 folded, 1 open). */
  #shown: { redraw: (p: number) => void } | null = null;
  #progress = 0;
  #tween: Phaser.Tweens.Tween | null = null;
  #holdTimer: Phaser.Time.TimerEvent | null = null;
  /** The key of the screen whose slot the button is drawn in, and its bar question as the notice was last drawn. */
  #slotKey: string | undefined;
  #asking: Rect | null = null;
  #unsubscribe: (() => void) | null = null;

  constructor() {
    super(SCENES.musicButton);
  }

  create(): void {
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.#unsubscribe?.();
      this.#unsubscribe = null;
      setShownMusicButton(null);
      setChromeButton("music", { rect: null, lit: false });
      setToasts(SOURCE, []);
    });
    this.#place(null);
    // Headless click-through hook only: where the button is drawn now, for the e2e specs.
    if (__MC_TEST_HOOKS__) {
      (window as unknown as { __mcMusicButtonDebug?: unknown }).__mcMusicButtonDebug = {
        rect: () => shownMusicButton(),
      };
      // Dev hook: `window.__mcNowPlaying()` shows the "Now playing" notice for a made-up song (screenshots use it with --eval).
      (window as unknown as Record<string, unknown>)["__mcNowPlaying"] = (): void =>
        this.#announce({ key: "music/title/main-title", url: "" });
    }
  }

  /**
   * Follows the slot every frame, as the Report button does, and stays above every screen (a few bring their own
   * overlay to the top), with the music player above the screens and under this, so the note stays tappable over its
   * own player.
   */
  /** Every Extras entry and picture this scene has seen open, for "New song earned". */
  readonly #known = new Set<string>();
  /** Every pack entry this scene has seen listed, so a pack that loads with pictures already earned says nothing. */
  readonly #listed = new Set<string>();
  #primed = false;
  #everything = false;
  #lastExtrasCheck = 0;

  override update(time: number): void {
    const manager = this.scene.manager;
    const screens = manager.getScenes(true).filter((scene) => !ABOVE_SCREENS.has(scene.scene.key));
    const top = screens.at(-1)?.scene.key;
    const playerUp = manager.isActive(SCENES.musicPlayer);
    if (top && playerUp && manager.getIndex(SCENES.musicPlayer) < manager.getIndex(top)) {
      manager.moveAbove(top, SCENES.musicPlayer);
    }
    const under = playerUp ? SCENES.musicPlayer : top;
    if (under && manager.getIndex(SCENES.musicButton) < manager.getIndex(under)) {
      manager.moveAbove(under, SCENES.musicButton);
    }
    // On a phone the banner would sit over the language dropdown's first row: it gives way while that is open.
    if (manager.isActive(SCENES.languagePopup)) {
      this.#pending = null;
      this.#dismiss(true);
    }
    if (!this.#unsubscribe) {
      const music = appSession().music;
      if (music) {
        this.#unsubscribe = music.onTrackStart((track) => {
          this.#pending = { track, at: this.time.now };
        });
      }
    }
    const running = manager
      .getScenes(true)
      .map((scene) => ({ key: scene.scene.key, visible: scene.sys.settings.visible }));
    const slot = reportButtonSlot(running, musicSlots());
    this.#place(slot?.rect ?? null);
    this.#slotKey = slot?.key;
    this.#dom = chromeDrawnByDom(slot?.key);
    // A question that comes or goes while the notice is up moves the notice.
    const asking = askingStripOf(this.#slotKey);
    const sides = ["x", "y", "width", "height"] as const;
    if (sides.some((side) => asking?.[side] !== this.#asking?.[side])) {
      this.#asking = asking;
      this.#shown?.redraw(this.#progress);
    }
    setChromeButton("music", {
      rect: this.#dom || !this.sys.settings.visible ? null : this.#rect,
      lit: playerUp,
    });

    const pending = this.#pending;
    if (pending && this.#rect) {
      this.#pending = null;
      // The player names the song itself, and a song that started long before the button showed is old news.
      if (!manager.isActive(SCENES.musicPlayer) && time - pending.at <= NOW_PLAYING_LATE_MS)
        this.#announce(pending.track);
    } else if (pending && time - pending.at > NOW_PLAYING_LATE_MS) {
      this.#pending = null;
    }

    // Not before progress has been read once: Boot can go on without it (#871), and a first look at the empty default
    // would take everything already open as new when the read lands.
    if (time - this.#lastExtrasCheck >= EXTRAS_CHECK_MS && earnedAchievementIds() !== null) {
      this.#lastExtrasCheck = time;
      this.extrasOpened(extras());
    }
  }

  /** Read by the debug snapshot (`ui/debug-dump.ts`) and the e2e specs. */
  debugState(): Record<string, unknown> {
    return {
      rect: this.#rect,
      announcing: this.#shown !== null,
      progress: this.#progress,
    };
  }

  /**
   * "New song earned" (#191): anything `current` has open in Extras that this scene had not seen yet gets a tink and
   * a notice, drawn by the achievement popup (several stack as "N extras in the vault"). Read every second from stored progress, and handed Game over's own reckoning (`scenes/game-over.ts`) so
   * the notice comes with the result rather than whenever storage catches up. The first look only learns what is
   * already open, and so does turning on Settings ▸ Unlocks' "Unlock everything" (hundreds of notices in one).
   */
  extrasOpened(current: Pick<Extras, "isOpen" | "openSlides" | "everything">): void {
    const open = openExtrasOf(current);
    const quiet = !this.#primed || (current.everything && !this.#everything);
    const arrived = new Set([...packEntryIds()].filter((id) => !this.#listed.has(id)));
    const fresh = quiet ? [] : newExtrasOf(this.#known, open, arrived);
    for (const id of arrived) this.#listed.add(id);
    for (const id of open.keys()) this.#known.add(id);
    this.#primed = true;
    this.#everything = current.everything;
    // Shown in the achievement popup (`scenes/achievement-toast.ts`), after any achievements, on its own beat.
    if (fresh.length === 0) return;
    const toast = this.scene.get(SCENES.achievementToast) as AchievementToastScene | null;
    toast?.announceExtras(
      fresh.map((item) => ({
        title: item.title,
        label: extrasNewsHeadline([item]).label,
        music: item.tab === "music",
      })),
    );
  }

  /** What a tap on the note does; pad and keyboard focus call it too (`scenes/focus-route.ts`). */
  togglePlayer(): void {
    if (this.scene.isActive(SCENES.musicPlayer)) {
      this.scene.stop(SCENES.musicPlayer);
      return;
    }
    this.#dismiss(true);
    overlays.openMusicPlayer();
  }

  #place(rect: Rect | null): void {
    const same =
      rect === this.#rect ||
      (rect !== null &&
        this.#rect !== null &&
        rect.x === this.#rect.x &&
        rect.y === this.#rect.y &&
        rect.width === this.#rect.width &&
        rect.height === this.#rect.height);
    if (same) return;
    this.#rect = rect;
    setShownMusicButton(rect);
    // The bar moved or went away: an announcement drawn against the old one would hang in the air.
    this.#dismiss(true);
  }

  /** "Now playing": the pill on a tablet or desktop, the notification on a phone. */
  #announce(track: Track): void {
    const icon = this.#rect;
    if (!icon) return;
    this.#dismiss(true);
    const { width, height } = this.scale.gameSize;
    const formFactor = formFactorFor(width, height);
    const phone = formFactor === "phone" || formFactor === "phoneLandscape";
    // A phone's notification slides down under the bar, which on the Title lands on the logo: there the Title's own
    // row keeps the pill, which opens out to the left of the icons on the same line.
    const asBanner = phone && !this.#dom;
    const name = nowPlayingTitleOf(track);
    const label = "NOW PLAYING";
    const toast = (
      box: Rect,
      progress: number,
      extra: { dy: number; alpha: number; oneLine: boolean; finalWidth: number },
    ): void =>
      setToasts(SOURCE, [
        {
          key: SOURCE,
          variant: "now-playing",
          box,
          alpha: extra.alpha,
          dx: 0,
          dy: extra.dy,
          phone: asBanner,
          progress,
          label,
          name,
          oneLine: extra.oneLine,
          finalWidth: extra.finalWidth,
        },
      ]);

    let publish: (p: number) => void;
    if (asBanner) {
      const strip = nowPlayingBanner(icon, width);
      publish = (p) => {
        const box = clearOfAsking(strip, askingStripOf(this.#slotKey));
        // Slides down from above the screen into place under the bar; under a question it only fades, not across it.
        toast(box, p, {
          dy: box === strip ? lerp(-(strip.y + strip.height + 8), 0, p) : 0,
          alpha: Math.min(1, p * 1.5),
          oneLine: false,
          finalWidth: strip.width,
        });
      };
    } else {
      const textWidth = Math.max(textWidthOf(label, 9, 800, 1.2), textWidthOf(name, 13, 800, 0));
      // The pill opens out to the left of the card language button (#337) and the dark mode toggle (#459), which stay
      // visible beside the note: its right edge is the toggle's left edge, so it grows from zero width there.
      const theme = themeSlotBeside(languageSlotBeside(icon));
      const edge: Rect = { x: (pillEdgeOf(icon) ?? theme.x) - 4, y: icon.y, width: 0, height: icon.height };
      const minX = Math.max(8, edge.x - PILL_MAX_WIDTH);
      // On a phone the row is full (the Title's eyebrow runs along its left): the pill opens under the icons instead.
      const pill = phone ? nowPlayingPhonePill(icon, width, textWidth) : nowPlayingPill(edge, textWidth, minX);
      const right = phone ? pill.x + pill.width : edge.x;
      publish = (p) => {
        // Opens out of the note to its left; the words come up once there is room for them.
        const w = lerp(0, pill.width, p);
        if (w < 4) {
          setToasts(SOURCE, []);
          return;
        }
        const { y } = clearOfAsking(pill, askingStripOf(this.#slotKey));
        toast({ x: right - w, y, width: w, height: pill.height }, p, {
          dy: 0,
          alpha: 1,
          oneLine: pill.height < 34,
          finalWidth: pill.width,
        });
      };
    }
    this.#shown = { redraw: publish };
    this.#animateTo(1, () => {
      this.#holdTimer = this.time.delayedCall(NOW_PLAYING_HOLD_MS, () => {
        this.#holdTimer = null;
        this.#animateTo(0, () => this.#dismiss(true));
      });
    });
  }

  #animateTo(target: number, done: () => void): void {
    const shown = this.#shown;
    if (!shown) return;
    this.#tween?.stop();
    this.#tween = null;
    if (appSession().settings.reducedMotion) {
      this.#progress = target;
      shown.redraw(target);
      done();
      return;
    }
    const state = { p: this.#progress };
    this.#tween = this.tweens.add({
      targets: state,
      p: target,
      duration: NOW_PLAYING_OPEN_MS * Math.abs(target - this.#progress),
      ease: target > this.#progress ? "Back.easeOut" : "Quad.easeIn",
      onUpdate: () => {
        this.#progress = state.p;
        shown.redraw(state.p);
      },
      onComplete: () => {
        this.#tween = null;
        this.#progress = target;
        shown.redraw(target);
        done();
      },
    });
  }

  /** Takes the announcement down: at once, or folded back first. */
  #dismiss(now: boolean): void {
    if (!this.#shown) return;
    this.#holdTimer?.remove();
    this.#holdTimer = null;
    if (!now) {
      this.#animateTo(0, () => this.#dismiss(true));
      return;
    }
    this.#tween?.stop();
    this.#tween = null;
    setToasts(SOURCE, []);
    this.#shown = null;
    this.#progress = 0;
  }
}

/** How wide `text` runs at `size` px and `weight` in the body font, with `tracking` px between letters. */
function textWidthOf(text: string, size: number, weight: number, tracking: number): number {
  const context = document.createElement("canvas").getContext("2d");
  if (!context) return text.length * size * 0.6;
  context.font = `${weight} ${size}px ${font.body}`;
  return context.measureText(text).width + tracking * text.length;
}
