/**
 * The replay transport (issue #693): the bar over the Board's action bar zone while a saved game is watched back like a
 * video. Play / pause, step, previous and next round or phase, start and end, speed, a seek bar with round markers that
 * is dragged or tapped, the position, Export replay, Export log and Exit. A banner above it says when the replay was
 * made on another version, plays differently from some command on, or stops short.
 *
 * It decides nothing about the game: `ReplayHost` rebuilds each position (`replay/replay-host.ts`) and the Board draws
 * it. A step publishes that command's events, so the Board animates it as it was played; a seek publishes the table
 * at the new position and nothing to animate. Autoplay steps one command per interval and holds its clock while the
 * previous step is still in flight, the Board is still animating, or the villain-phase walkthrough is still telling the
 * phase (`BoardScene.replayIdle`).
 *
 * Input: Space plays and pauses, Left / Right step, Shift + them or [ ] jump a moment, Home / End, S speed, E export,
 * Escape leaves. On a pad: A play / pause, LB / RB step, LT / RT moment, Y speed, X export, R3 export log, View / Start
 * to the start / end, B leaves, and the d-pad or left stick scrubs (held, it repeats and speeds up). Presses fire through
 * `McButton` / `onTap`; the seek bar is a drag, which seeks on press and keeps seeking as the pointer moves.
 *
 * Inspect table (the d-pad's down, the down arrow, or its magnifier) pauses, hides the bar and hands the keyboard and
 * the pad to the table to look around it read-only (`replay/replay-inspect.ts`, #735). The bar's place then holds only
 * "Back to replay" (B, Escape, Start), which brings it back.
 *
 * On an upright phone's tables of loose cards (#659) the bar is a timeline over one row of buttons, and what it has no
 * room for is in the menu (`scenes/replay-menu.ts`): the title bar's menu button, O on a keyboard or R3 on a pad.
 */
import Phaser from "phaser";
import { deliverGameLog, deliverReplayFile } from "../replay/replay-files.js";
import type { ReplayHost, ReplayPositionState } from "../replay/replay-host.js";
import { activeReplay } from "../replay/replay-mode.js";
import { seatNoteFor } from "../view/room-seat-note.js";
import type { LiveState } from "../live/watch-events.js";
import {
  onReplayInspectChange,
  replayInspectChangedIn,
  replayInspecting,
  setReplayInspecting,
} from "../replay/replay-inspect.js";
import { onLanguageChange } from "../language-change.js";
import { t } from "../i18n/translate.js";
import { accent, signal, surface, typeRole } from "../tokens.js";
import { destroyChildren } from "../ui/destroy-children.js";
import { setReplayCovers } from "../view/replay-cover.js";
import { footSigns, livePillOf, type LivePill } from "../view/live-pill.js";
import { GlyphHints } from "../ui/glyph-hints.js";
import { fitTight, McButton } from "../ui/widgets.js";
import { textStyle, type WidgetKind } from "../ui/theme.js";
import { detectPlatform } from "../platform/platform.js";
import { deliverReplayLink, isAbort, shareFailureKey, shareLinkOf } from "../replay/replay-share.js";
import { REPLAY_BANNER_HEIGHT } from "../view/layout.js";
import { readBarOnTop, writeBarOnTop } from "../view/replay-bar-pref.js";
import type { Rect } from "../view/layout.js";
import {
  STOPPED,
  bannerOf,
  footMenuControls,
  fractionOf,
  nextMoment,
  nextSpeed,
  playFrom,
  positionAtX,
  previousMoment,
  roundAt,
  scrubSteps,
  seekMarkers,
  stepDelayMs,
  tickAutoPlay,
  transportLayout,
  type AutoPlay,
  type ReplaySpeed,
  type TransportControl,
  type TransportLayout,
} from "../view/replay-transport-model.js";
import type { BoardScene } from "./board.js";
import { currentKeyboardHand } from "./board/input.js";
import { drawLiveWord } from "./board/live-word.js";
import { ReplayButton, type IconId } from "./replay-buttons.js";
import { exitReplay } from "./replay-entry.js";
import { controlOfKey, controlSpecs, menuButtonSpecs, opensMenu, OWNS_INPUT, PAD, PadPresses } from "./replay-input.js";
import type { ReplayMenuData, ReplayMenuOverlay } from "./replay-menu.js";
import { onPasswordWait, watchPasswordWait } from "../platform/room-password.js";
import { roomPasswordDialog } from "./room-password.js";
import { SCENES } from "./keys.js";

const GLYPH_HEIGHT = 12;
/** Where the lines of the step's box stand while it says LIVE too, as shares of its height. */
const LIVE_LINES = { sign: 0.27, step: 0.62 } as const;

/** How the bar is drawn: "foot" on an upright phone's table of loose cards (#659), "classic" everywhere else. */
interface BarLook {
  /** The line along the edge the bar shares with the table. */
  readonly rule: { readonly height: number; readonly hex: number; readonly alpha: number };
  /** Rounded buttons, every one a `ReplayButton`; else the words are `McButton`s. */
  readonly rounded: boolean;
  readonly seek: { readonly hue: number; readonly thumb: number };
  /** The position's words, and which part of their box they stand against (0.5 its middle, 1 its right edge). */
  readonly label: { readonly type: typeof typeRole.rowTitle | typeof typeRole.menuButton; readonly against: 0.5 | 1 };
  /** "Back to replay" while the table is looked around. */
  readonly backWidth: (bar: Rect) => number;
}

const LOOKS: Readonly<Record<"foot" | "classic", BarLook>> = {
  foot: {
    rule: { height: 2, hex: signal.caution.hex, alpha: 1 },
    rounded: true,
    seek: { hue: signal.caution.hex, thumb: signal.caution.hex },
    label: { type: typeRole.rowTitle, against: 1 },
    backWidth: () => 150,
  },
  classic: {
    rule: { height: 1, hex: surface.paperOnInk.hex, alpha: 0.35 },
    rounded: false,
    seek: { hue: accent.heroRed.hex, thumb: surface.paperOnInk.hex },
    label: { type: typeRole.menuButton, against: 0.5 },
    backWidth: (bar) => Math.min(150, Math.max(110, bar.width * 0.3)),
  },
};

export class ReplayTransportOverlay extends Phaser.Scene {
  #host: ReplayHost | null = null;
  #state: ReplayPositionState | null = null;
  /** The live game's state while one is followed (issue #876), null for an ordinary replay. */
  #live: LiveState | null = null;
  #auto: AutoPlay = STOPPED;
  #speed: ReplaySpeed = 1;
  #busy = 0;
  #drag: { readonly pointerId: number; position: number } | null = null;
  #track: Rect | null = null;
  #layout: TransportLayout | null = null;
  /** The strip over the bar as it is drawn now, for the tests. */
  #strip: Rect | null = null;
  #drawnKey = "";
  #flash: string | null = null;
  #hints!: GlyphHints;
  #buttons: McButton[] = [];
  #icons: ReplayButton[] = [];
  readonly #pads = new PadPresses();
  #scrub = { dir: 0 as -1 | 0 | 1, heldMs: 0, lastMs: -1 };
  /** A direction held while looking around ended (it was walking the table): it scrubs only once let go. */
  #scrubLocked = false;
  /** Inspect table was pressed while a step or seek was still in flight: the table is handed over once it lands. */
  #inspectPending = false;
  /** False once the scene is shutting down: a request that fails because the replay closed is then no error. */
  #alive = false;
  /** A phone's bar is at the top of the screen (`view/replay-bar-pref.ts`). */
  #barOnTop = false;
  #tip: Phaser.GameObjects.GameObject[] = [];
  /** The replay is being uploaded for a link. */
  #sharing = false;
  /** The link of this replay once it has been uploaded: Share never uploads twice. */
  #sharedUrl: string | null = null;

  constructor() {
    super(SCENES.replayTransport);
  }

  /** What is on the board for a report (`view/issue-report.ts` `playLineOf`): a live game followed, or a replay. */
  get viewing(): "live" | "replay" {
    return this.#live ? "live" : "replay";
  }

  create(): void {
    const host = activeReplay();
    if (!host) {
      this.scene.stop();
      return;
    }
    this.#host = host;
    this.#alive = true;
    this.#barOnTop = readBarOnTop();
    this.#tip = [];
    this.#sharing = false;
    this.#sharedUrl = null;
    this.#auto = STOPPED;
    this.#speed = 1;
    this.#busy = 0;
    this.#inspectPending = false;
    this.#drag = null;
    this.#drawnKey = "";
    this.#flash = null;
    this.#hints = new GlyphHints(this);
    // A pad button held as this opens (the A that chose "Watch replay") is not a press here.
    this.#pads.settle();
    const unPosition = host.onPosition((state) => {
      this.#state = state;
      this.#draw();
    });
    this.#live = null;
    const unLocked = onPasswordWait(() => this.#draw());
    const unLive = host.onLiveState((state) => {
      this.#live = state;
      if (this.#alive) this.#draw();
    });
    const onResize = (): void => this.#draw();
    this.scale.on("resize", onResize, this);
    const unLanguage = onLanguageChange(() => this.#draw());
    const unInspect = onReplayInspectChange((on) => {
      if (!on) this.#scrubLocked = true;
      this.#draw();
    });
    this.input.keyboard?.on("keydown", this.#onKey, this);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, this.#onMove, this);
    this.input.on(Phaser.Input.Events.POINTER_UP, this.#endDrag, this);
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.#endDrag, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.#alive = false;
      setReplayCovers([]);
      unPosition();
      unLive();
      unLocked();
      unLanguage();
      unInspect();
      this.scale.off("resize", onResize, this);
      this.input.keyboard?.off("keydown", this.#onKey, this);
      this.input.off(Phaser.Input.Events.POINTER_MOVE, this.#onMove, this);
      this.input.off(Phaser.Input.Events.POINTER_UP, this.#endDrag, this);
      this.input.off(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.#endDrag, this);
      this.#hints.dispose();
      this.#clear();
      this.#host = null;
      if (__MC_TEST_HOOKS__) delete (globalThis as { __mcReplayDebug?: unknown }).__mcReplayDebug;
    });
    if (__MC_TEST_HOOKS__) {
      (globalThis as { __mcReplayDebug?: unknown }).__mcReplayDebug = {
        state: () => ({
          position: this.#state?.position ?? 0,
          playing: this.#auto.playing,
          speed: this.#speed,
          inspecting: replayInspecting(),
        }),
        rect: (id: TransportControl | "seek" | "label" | "strip") =>
          id === "strip"
            ? this.#strip
            : id === "seek" || id === "label"
              ? (this.#layout?.[id] ?? null)
              : (this.#layout?.controls.get(id) ?? null),
        togglePlay: () => this.#togglePlay(),
        step: (forward: boolean) => (forward ? this.#stepForward() : this.#stepBack()),
        seek: (n: number) => this.#seek(n),
      };
    }
    this.#draw();
  }

  override update(_time: number, delta: number): void {
    const host = this.#host;
    const state = this.#state;
    if (!host || !state) return;
    const board = this.#board();
    if (this.#placementKey(board) !== this.#drawnKey) this.#draw();
    this.#pollPads(delta);
    this.#handOverWhenSettled();
    const wasPlaying = this.#auto.playing;
    const waiting = this.#busy > 0 || this.#drag !== null || !(board?.replayIdle() ?? true);
    const next = tickAutoPlay(this.#auto, delta, {
      speed: this.#speed,
      waiting,
      position: state.position,
      length: state.info.length,
    });
    this.#auto = next.state;
    if (next.step) this.#settle(this.#stepForward().then((moved) => !moved && this.#stop()));
    if (wasPlaying !== this.#auto.playing) this.#draw();
  }

  /** Hands the table the keyboard and the pad for Inspect table once no step, seek or drag is in flight. */
  #handOverWhenSettled(): void {
    if (!this.#inspectPending || this.#busy > 0 || this.#drag !== null) return;
    this.#inspectPending = false;
    setReplayInspecting(true, this.game.loop.frame);
  }

  /** Swallows what a request that outlived its replay throws; any other failure is logged, never unhandled. */
  #settle(job: Promise<unknown>): void {
    job.catch((cause: unknown) => {
      if (this.#alive && activeReplay() === this.#host) console.warn("replay", cause);
    });
  }

  /** The bar's rect and the title bar's, as the board has them now: what a redraw is keyed on. */
  #placementKey(board: BoardScene | null): string {
    const title = board?.replayTitleBar() ?? null;
    const foot = board?.replayOnFoot() ?? false;
    const bar = board?.replayBarRect((foot || title !== null) && this.#barOnTop) ?? null;
    const menu = foot ? (board?.replayMenuRect() ?? null) : null;
    const of = (rect: Rect | null): string => (rect ? `${rect.x},${rect.y},${rect.width},${rect.height}` : "-");
    // The menu's glyph goes while the villain phase has its key.
    const phase = foot && this.scene.isActive(SCENES.villainPhase);
    return `${of(bar)}|${of(title)}|${foot}|${of(menu)}|${this.#barOnTop}|${phase}`;
  }

  #board(): BoardScene | null {
    return this.scene.isActive(SCENES.board) ? (this.scene.get(SCENES.board) as BoardScene) : null;
  }

  // ---- what the controls do -------------------------------------------------------------------------------------

  #stop(): void {
    if (!this.#auto.playing) return;
    this.#auto = STOPPED;
    this.#draw();
  }

  #togglePlay(): void {
    // Play while Inspect table waits on a step is a change of mind: the bar stays.
    this.#inspectPending = false;
    const state = this.#state;
    if (!state) return;
    if (this.#auto.playing) {
      this.#stop();
      return;
    }
    if (playFrom(state.position, state.info.length).restart) this.#settle(this.#seek(0));
    // The first step comes at once, then one per interval.
    this.#auto = { playing: true, elapsedMs: stepDelayMs(this.#speed) };
    this.#draw();
  }

  async #run<T>(job: () => Promise<T>): Promise<T> {
    this.#busy += 1;
    try {
      return await job();
    } finally {
      this.#busy -= 1;
    }
  }

  async #stepForward(): Promise<boolean> {
    const host = this.#host;
    return host ? this.#run(() => host.step()) : false;
  }

  async #stepBack(): Promise<boolean> {
    const host = this.#host;
    if (!host) return false;
    return this.#run(() => host.stepBack());
  }

  async #seek(n: number): Promise<void> {
    const host = this.#host;
    if (host) await this.#run(() => host.seek(n));
  }

  #jumpMoment(direction: 1 | -1): void {
    const state = this.#state;
    if (!state) return;
    const { moments, length } = state.info;
    this.#settle(
      this.#seek(direction > 0 ? nextMoment(moments, state.position, length) : previousMoment(moments, state.position)),
    );
  }

  #cycleSpeed(): void {
    this.#speed = nextSpeed(this.#speed);
    this.#draw();
  }

  #say(text: string, ms = 4000): void {
    this.#flash = text;
    this.#draw();
    this.time.delayedCall(ms, () => {
      if (this.#flash !== text) return;
      this.#flash = null;
      this.#draw();
    });
  }

  async #export(kind: "replay" | "log"): Promise<void> {
    const host = this.#host;
    if (!host) return;
    try {
      if (kind === "replay") {
        const { bytes, name } = await host.exportFile();
        await deliverReplayFile(bytes, name);
      } else {
        const { text, name } = await host.exportLog();
        await deliverGameLog(text, name);
      }
    } catch (cause) {
      if (isAbort(cause)) return;
      console.warn("replay export failed", cause);
      this.#say(t("replay.exportFailed"));
    }
  }

  #exit(): void {
    this.#auto = STOPPED;
    exitReplay(this);
  }

  #act(control: TransportControl): void {
    const state = this.#state;
    switch (control) {
      case "play":
        this.#togglePlay();
        break;
      case "back":
        this.#stop();
        this.#settle(this.#stepBack());
        break;
      case "forward":
        this.#stop();
        this.#settle(this.#stepForward());
        break;
      case "prevMoment":
        this.#stop();
        this.#jumpMoment(-1);
        break;
      case "nextMoment":
        this.#stop();
        this.#jumpMoment(1);
        break;
      case "start":
        this.#stop();
        this.#settle(this.#seek(0));
        break;
      case "end":
      case "live":
        // At the newest move End has nowhere to go, so it asks too: the key and the pad reach the button by it.
        if (watchPasswordWait() && (control === "live" || state?.position === state?.info.length)) {
          this.scene.launch(SCENES.roomServer, roomPasswordDialog("watch", watchPasswordWait())!);
          break;
        }
        this.#stop();
        if (state) this.#settle(this.#seek(state.info.length));
        break;
      case "speed":
        this.#cycleSpeed();
        break;
      case "export":
        this.#settle(this.#export("replay"));
        break;
      case "exportLog":
        this.#settle(this.#export("log"));
        break;
      case "exit":
        this.#exit();
        break;
      case "share":
        this.#settle(this.#share());
        break;
      case "inspect":
        // Paused first; a step or seek already on its way lands before the table is handed over, so nothing moves
        // under the reader (`update` hands it over once nothing is in flight).
        this.#stop();
        this.#inspectPending = true;
        this.#handOverWhenSettled();
        break;
      case "move":
        if (this.#layout?.kind !== "phone" && this.#layout?.kind !== "foot") break;
        this.#barOnTop = !this.#barOnTop;
        writeBarOnTop(this.#barOnTop);
        this.#draw();
        break;
    }
  }

  /**
   * Share link: uploads the replay, then hands the link to the system's share sheet where there is one, else copies it
   * and says so in the banner (`replay/replay-share.ts`).
   */
  async #share(): Promise<void> {
    const host = this.#host;
    if (!host || this.#sharing) return;
    // A second press only hands the cached link out again (the first may have been refused after the upload).
    if (this.#sharedUrl) {
      await this.#deliverLink(this.#sharedUrl);
      return;
    }
    this.#sharing = true;
    this.#draw();
    let url: string | null = null;
    try {
      const { bytes } = await host.exportFile();
      const shared = await shareLinkOf(bytes, detectPlatform() !== "web");
      if (!shared.ok) {
        this.#say(t(shareFailureKey(shared.failure)));
        return;
      }
      url = shared.url;
      this.#sharedUrl = url;
    } catch (cause) {
      if (isAbort(cause) || !this.#alive) return;
      console.warn("replay share failed", cause);
      this.#say(t("replay.link.offline"));
      return;
    } finally {
      this.#sharing = false;
      if (this.#alive) this.#draw();
    }
    if (url && this.#alive) await this.#deliverLink(url);
  }

  /** Hands a link out; a link nothing would take goes in the banner to read, and Share tries again with it. */
  async #deliverLink(url: string): Promise<void> {
    const delivered = await deliverReplayLink(url, t("replay.title"));
    if (!this.#alive) return;
    if (delivered === "copied") this.#say(t("replay.link.copied"));
    else if (delivered === "manual") this.#say(`${t("replay.link.manual")} ${url}`, 30_000);
  }

  /** The menu of a bar with no room for everything (`footMenuControls`); while the table is looked around, the app's own rows. */
  openMenu(): void {
    if (this.#blocked()) return;
    this.#stop();
    // The finger on the timeline lifts over the menu, which this never hears of.
    this.#drag = null;
    this.scene.launch(SCENES.replayMenu, {
      controls: () => {
        const state = this.#state;
        if (!state || replayInspecting()) return [];
        const atStart = state.position <= 0;
        const atEnd = state.position >= state.info.length;
        const available = (id: TransportControl): boolean => {
          if (id === "share") return !this.#sharing;
          if (id === "start" || id === "prevMoment") return !atStart;
          // The villain-phase walkthrough keeps the table covered: nothing to look around until it closes.
          if (id === "inspect") return !this.scene.isActive(SCENES.villainPhase);
          return id !== "nextMoment" || !atEnd;
        };
        return footMenuControls(this.#live !== null && !this.#live.over).map((id) => ({
          id,
          label: id === "share" && this.#sharing ? t("replay.link.sharing") : this.#nameOf(id),
          enabled: available(id),
        }));
      },
      act: (control) => this.#act(control),
      log: {
        open: () => this.#board()?.logShown() ?? false,
        toggle: () => this.#board()?.toggleLog(),
      },
    } satisfies ReplayMenuData);
  }

  /** An open menu shows what stands now, and goes when the bar it belongs to does (the phone was turned). */
  #syncMenu(foot: boolean): void {
    if (!this.scene.isActive(SCENES.replayMenu)) return;
    const menu = this.scene.get(SCENES.replayMenu) as ReplayMenuOverlay;
    if (foot) menu.refresh();
    else menu.dismiss();
  }

  /** The keys and the pad open the menu only where the bar leaves things to it. */
  #menuOffered(): boolean {
    return this.#layout?.kind === "foot";
  }

  // ---- input ----------------------------------------------------------------------------------------------------

  #blocked(): boolean {
    return OWNS_INPUT.some((key) => this.scene.isActive(key));
  }

  /** The villain-phase walkthrough takes Escape (it skips) and Enter before the transport does. */
  #walkthroughOwns(code: string): boolean {
    return this.scene.isActive(SCENES.villainPhase) && (code === "Escape" || code === "Enter");
  }

  /**
   * While the table is being looked around the keys and the pad are the Board's; and in the frame that ended it, the
   * press that ended it (Escape, B) is the Board's too, not also a press here.
   */
  #lookingAround(): boolean {
    return replayInspecting() || replayInspectChangedIn(this.game.loop.frame);
  }

  #onKey(event: KeyboardEvent): void {
    if (this.#lookingAround()) return;
    if (this.#blocked() || this.#walkthroughOwns(event.code) || event.ctrlKey || event.metaKey || event.altKey) return;
    if (this.#menuOffered() && opensMenu(event, currentKeyboardHand(), this.scene.isActive(SCENES.villainPhase))) {
      event.preventDefault();
      if (!event.repeat) this.openMenu();
      return;
    }
    const control = controlOfKey(event);
    // The villain-phase walkthrough keeps the table covered: nothing to look around until it closes.
    if (control === "inspect" && this.scene.isActive(SCENES.villainPhase)) return;
    if (!control) return;
    event.preventDefault();
    if (event.repeat && control !== "back" && control !== "forward") return;
    this.#act(control);
  }

  #pollPads(delta: number): void {
    const blocked = this.#blocked();
    let dir: -1 | 0 | 1 = 0;
    for (const { pad, held, pressed: edge } of this.#pads.read()) {
      // While the villain walkthrough is up the pad is its own (A / B, X, Y, the bumpers and triggers for the defend's
      // picks, View, Start and the d-pad all do something there): nothing here fires until it closes.
      if (blocked || this.scene.isActive(SCENES.villainPhase) || this.#lookingAround()) continue;
      if (edge(PAD.inspect)) {
        this.#act("inspect");
        continue;
      }
      if (edge(PAD.menu) && this.#menuOffered()) {
        this.openMenu();
        continue;
      }
      if (edge(PAD.play)) this.#act("play");
      if (edge(PAD.exit)) this.#act("exit");
      if (edge(PAD.move)) this.#act("move");
      if (edge(PAD.share)) this.#act("share");
      if (edge(PAD.export)) this.#act("export");
      if (edge(PAD.exportLog)) this.#act("exportLog");
      if (edge(PAD.speed)) this.#act("speed");
      if (edge(PAD.back)) this.#act("back");
      if (edge(PAD.forward)) this.#act("forward");
      if (edge(PAD.prevMoment)) this.#act("prevMoment");
      if (edge(PAD.nextMoment)) this.#act("nextMoment");
      if (edge(PAD.start)) this.#act("start");
      if (edge(PAD.end)) this.#act("end");
      const stick = pad.axes[0] ?? 0;
      if (held(PAD.left) || stick < -0.5) dir = -1;
      else if (held(PAD.right) || stick > 0.5) dir = 1;
    }
    if (dir === 0 && !this.#lookingAround()) this.#scrubLocked = false;
    this.#scrubBy(this.#scrubLocked ? 0 : dir, delta);
  }

  /** The d-pad / left stick: held, it moves the position a step at a time and then faster, never a page. */
  #scrubBy(dir: -1 | 0 | 1, delta: number): void {
    const state = this.#state;
    if (dir === 0 || !state) {
      this.#scrub = { dir: 0, heldMs: 0, lastMs: -1 };
      return;
    }
    if (dir !== this.#scrub.dir) this.#scrub = { dir, heldMs: 0, lastMs: -1 };
    else this.#scrub.heldMs += delta;
    const steps = scrubSteps(this.#scrub.heldMs, this.#scrub.lastMs);
    if (steps === 0) return;
    this.#scrub.lastMs = this.#scrub.heldMs;
    this.#stop();
    const target = Math.max(0, Math.min(state.info.length, state.position + dir * steps));
    if (target !== state.position) this.#settle(this.#seek(target));
  }

  #beginDrag(pointer: Phaser.Input.Pointer): void {
    const track = this.#track;
    const state = this.#state;
    if (!track || !state) return;
    this.#stop();
    this.#drag = { pointerId: pointer.id, position: state.position };
    this.#dragTo(pointer.x);
  }

  #onMove(pointer: Phaser.Input.Pointer): void {
    if (this.#drag && pointer.id === this.#drag.pointerId) this.#dragTo(pointer.x);
  }

  #dragTo(x: number): void {
    const track = this.#track;
    const state = this.#state;
    const drag = this.#drag;
    if (!track || !state || !drag) return;
    const position = positionAtX(x, track.x, track.width, state.info.length);
    if (position === drag.position && position === state.position) return;
    drag.position = position;
    this.#settle(this.#seek(position));
    this.#draw();
  }

  #endDrag(pointer: Phaser.Input.Pointer): void {
    if (!this.#drag || pointer.id !== this.#drag.pointerId) return;
    this.#drag = null;
    this.#draw();
  }

  // ---- drawing --------------------------------------------------------------------------------------------------

  #clear(): void {
    for (const button of this.#buttons) button.destroy();
    for (const icon of this.#icons) icon.destroy();
    this.#buttons = [];
    this.#icons = [];
  }

  /** A glyph on the control: along its bottom edge for an icon, over its top edge for a word (which fills the middle). */
  #hint(control: TransportControl, rect: Rect, onTop = false): void {
    this.#hints.custom(
      controlSpecs(control),
      GLYPH_HEIGHT,
      ({ width, height }) => ({
        x: rect.x + (rect.width - width) / 2,
        y: onTop ? rect.y : rect.y + rect.height - height / 2 - 1,
      }),
      { ground: "ink" },
    );
  }

  #draw(): void {
    const host = this.#host;
    const state = this.#state;
    this.#clear();
    destroyChildren(this);
    this.#hints.reset();
    const board = this.#board();
    this.#tip = [];
    this.#strip = null;
    const titleBar = board?.replayTitleBar() ?? null;
    const foot = board?.replayOnFoot() ?? false;
    const onTop = (foot || titleBar !== null) && this.#barOnTop;
    // The board keeps room for a bar on top, so its tab rail and table start below it.
    board?.setReplayBarTop(onTop);
    const bar = board?.replayBarRect(onTop) ?? null;
    this.#drawnKey = this.#placementKey(board);
    // A late redraw, after the replay has closed, has no replay to cover for.
    setReplayCovers(host && state && bar ? [bar] : []);
    this.#syncMenu(foot);
    if (!host || !state || !bar) return;
    const { info } = state;
    const look = LOOKS[foot ? "foot" : "classic"];
    // Elsewhere the title bar's log line says it.
    const pill = foot ? livePillOf(this.#live, watchPasswordWait() !== null) : null;
    if (replayInspecting()) {
      this.#layout = null;
      this.#track = null;
      this.#drawLookingAround(bar, onTop, look, pill);
      return;
    }
    const layout = transportLayout(bar, {
      titleBar,
      onTop,
      foot,
      ...(onTop ? { bannerHeight: REPLAY_BANNER_HEIGHT } : {}),
      ...(this.#live && !this.#live.over ? { live: true } : {}),
    });
    this.#layout = layout;
    this.#track = layout.track;

    // The bar's own ground, and a rule along the edge it shares with the table.
    const ground = this.add.graphics();
    ground.fillStyle(surface.ink.hex, 1).fillRect(bar.x, bar.y, bar.width, bar.height);
    const { rule } = look;
    ground
      .fillStyle(rule.hex, rule.alpha)
      .fillRect(bar.x, onTop ? bar.y + bar.height - rule.height : bar.y, bar.width, rule.height);
    // On a phone the title bar's own words end where play and the steps begin.
    if (layout.titleCover) {
      const cover = layout.titleCover;
      ground.fillStyle(surface.ink.hex, 1).fillRect(cover.x, cover.y, cover.width, cover.height);
      this.#swallow(cover);
    }
    // A bar on top keeps the room under it for its banner (the layout reserves it): ink there too.
    const whole: Rect = onTop ? { ...bar, height: bar.height + layout.banner.height } : bar;
    if (onTop) ground.fillStyle(surface.ink.hex, 1).fillRect(whole.x, whole.y, whole.width, whole.height);
    // Nothing under the bar is tapped through its ink, its gaps or its banner.
    this.#swallow(whole);

    const signs = footSigns(pill, this.#bannerMessage(layout, info));
    const strip = signs.strip ? this.#drawBanner(layout, signs.strip, onTop) : null;
    this.#strip = strip;
    const top = Math.min(whole.y, strip?.y ?? whole.y);
    const bottom = Math.max(whole.y + whole.height, strip ? strip.y + strip.height : 0);
    setReplayCovers([{ ...whole, y: top, height: bottom - top }, ...(layout.titleCover ? [layout.titleCover] : [])]);
    this.#drawSeek(layout, state, look);

    const shown = this.#drag?.position ?? state.position;
    const round = roundAt(info.moments, shown, 1);
    const label = t(foot ? "replay.stepOf" : layout.shortLabel ? "replay.positionShort" : "replay.position", {
      round,
      at: shown,
      total: info.length,
    });
    const { type, against } = look.label;
    // LIVE takes the upper line of the step's box, and the step the lower.
    const lines = signs.label ? LIVE_LINES : null;
    if (signs.label && lines) {
      const sign = drawLiveWord(this, signs.label, 0, layout.label.y + layout.label.height * lines.sign);
      const word = sign.at(-1)!;
      const shift = layout.label.x + layout.label.width - (word.x + word.width);
      for (const part of sign) part.x += shift;
    }
    const text = this.add
      .text(
        layout.label.x + layout.label.width * against,
        layout.label.y + layout.label.height * (lines?.step ?? 0.5),
        label,
        textStyle({ ...type, size: layout.shortLabel ? 13 : 15 }, surface.paperOnInk.hex),
      )
      .setOrigin(against, 0.5);
    fitTight(text, layout.label.width, layout.shortLabel ? 13 : 15);

    const playing = this.#auto.playing;
    const atStart = state.position <= 0;
    const atEnd = state.position >= info.length;
    const icon = (control: TransportControl, glyph: IconId, enabled: boolean, kind: WidgetKind = "onInk"): void => {
      const rect = layout.controls.get(control);
      if (!rect) return;
      this.#icons.push(
        new ReplayButton(this, {
          rect,
          kind,
          face: { icon: glyph },
          enabled,
          rounded: look.rounded,
          id: control,
          activate: () => this.#act(control),
          onTip: (over) => this.#showTip(over ? rect : null, this.#nameOf(control)),
        }),
      );
      this.#hint(control, rect);
    };
    icon("start", "start", !atStart);
    icon("prevMoment", "prevMoment", !atStart);
    icon("back", "back", !atStart);
    icon("play", playing ? "pause" : "play", info.length > 0, "primary");
    icon("forward", "forward", !atEnd);
    icon("nextMoment", "nextMoment", !atEnd);
    icon("end", "end", !atEnd);
    icon("move", onTop ? "down" : "up", true);
    icon("inspect", "inspect", true);

    this.#drawWords(layout, state, look);
    const menu = foot ? (board?.replayMenuRect() ?? null) : null;
    if (menu) this.#menuHint(menu);
  }

  /** The worded buttons a layout has a place for: the speed, sharing and the exports, a live game's way back, and Exit. */
  #drawWords(layout: TransportLayout, state: ReplayPositionState, look: BarLook): void {
    const live = this.#liveFace(state);
    const narrow = layout.kind !== "row" || layout.shortLabel;
    const words: readonly {
      readonly id: TransportControl;
      readonly label: string;
      readonly kind?: WidgetKind;
      readonly enabled?: boolean;
      readonly wrap?: boolean;
      /** Its word alone does not say what it does. */
      readonly tip?: boolean;
    }[] = [
      { id: "speed", label: `${this.#speed}×`, tip: true },
      {
        id: "share",
        label: t(this.#sharing ? "replay.link.sharing" : "replay.share"),
        enabled: !this.#sharing,
        wrap: true,
      },
      { id: "exportLog", label: t("replay.exportLog"), wrap: true },
      { id: "live", label: live.label, kind: live.lit ? "primary" : "onInk", enabled: live.lit, wrap: true, tip: true },
      { id: "export", label: t(narrow ? "replay.exportShort" : "replay.export"), wrap: true },
      { id: "exit", label: t("replay.exit") },
    ];
    for (const { id, label, kind = "onInk", enabled = true, wrap = false, tip = false } of words) {
      const rect = layout.controls.get(id);
      if (!rect) continue;
      const activate = (): void => this.#act(id);
      const onTip = (over: boolean): void => this.#showTip(over ? rect : null, this.#nameOf(id));
      if (look.rounded) {
        const face = { word: label };
        this.#icons.push(
          new ReplayButton(this, { rect, kind, face, enabled, rounded: true, id, activate, ...(tip ? { onTip } : {}) }),
        );
      } else {
        const type = { ...typeRole.label, size: 12 };
        this.#buttons.push(
          new McButton(this, {
            ...{ kind, label, type, rect, wrap, enabled },
            onClick: activate,
            ...(tip ? { onHover: onTip } : {}),
          }),
        );
      }
      this.#hint(id, rect, true);
    }
  }

  /**
   * The key or the pad button that opens the menu, in the lower corner of the title bar's menu button: beside its icon, and
   * clear of the table, whose cards and words begin right under the bar.
   */
  #menuHint(rect: Rect): void {
    this.#hints.custom(
      menuButtonSpecs(this.scene.isActive(SCENES.villainPhase)),
      GLYPH_HEIGHT,
      ({ width, height }) => ({ x: rect.x + rect.width + 4 - width, y: rect.y + rect.height + 5 - height / 2 }),
      { ground: "ink" },
    );
  }

  /**
   * Looking around the table (#735): the bar's controls are gone, and its place holds only "Back to replay" and a line
   * saying the table is only being looked at. The table above takes the keyboard and the pad.
   */
  #drawLookingAround(bar: Rect, onTop: boolean, look: BarLook, pill: LivePill | null): void {
    const ground = this.add.graphics();
    ground.fillStyle(surface.ink.hex, 1).fillRect(bar.x, bar.y, bar.width, bar.height);
    ground
      .fillStyle(surface.paperOnInk.hex, 0.35)
      .fillRect(bar.x, onTop ? bar.y + bar.height - 1 : bar.y, bar.width, 1);
    this.#swallow(bar);
    const height = Math.min(40, bar.height - 12);
    const width = look.backWidth(bar);
    const rect: Rect = { x: bar.x + 8, y: bar.y + Math.floor((bar.height - height) / 2), width, height };
    this.#buttons.push(
      new McButton(this, {
        kind: "primary",
        label: t("replay.backToReplay"),
        type: { ...typeRole.label, size: 13 },
        rect,
        wrap: true,
        onClick: () => setReplayInspecting(false, this.game.loop.frame),
      }),
    );
    // B, Escape and Start take it back too (the Board's own back and Start, `BoardScene#actOnIntent`); B is drawn.
    this.#hints.custom(
      controlSpecs("exit"),
      GLYPH_HEIGHT,
      ({ width: w }) => ({ x: rect.x + (rect.width - w) / 2, y: rect.y }),
      { ground: "ink" },
    );
    const textX = rect.x + rect.width + 12;
    const note = this.add
      .text(
        textX,
        bar.y + bar.height / 2,
        t("replay.lookingAround"),
        textStyle({ ...typeRole.rowTitle, size: 13 }, surface.paperOnInk.hex),
      )
      .setOrigin(0, 0.5)
      .setWordWrapWidth(Math.max(40, bar.x + bar.width - 8 - textX), true);
    if (note.height > bar.height - 4) note.setFontSize(11);
    if (!pill) return;
    const word = drawLiveWord(this, pill, textX, 0);
    const lineHeight = Math.ceil(word.at(-1)!.height) + 4;
    const top = bar.y + (bar.height - lineHeight - note.height) / 2;
    for (const part of word) part.y = top + lineHeight / 2;
    note.setY(top + lineHeight + note.height / 2);
  }

  /**
   * A live game's way back to the newest move (#876): lit while the viewer is behind it, greyed while they are at it.
   * Words (and the bar's own seek position), so nothing rests on colour. While the game's server waits for its password
   * nothing new comes, so it asks for that instead.
   */
  #liveFace(state: ReplayPositionState): { readonly lit: boolean; readonly label: string } {
    const locked = watchPasswordWait() !== null;
    return {
      lit: locked || state.position < state.info.length,
      label: t(locked ? "watch.passwordButton" : "watch.liveButton"),
    };
  }

  /** What an icon control is called: its tooltip on a desktop, where a pointer hovers. */
  #nameOf(control: TransportControl): string {
    switch (control) {
      case "play":
        return t(this.#auto.playing ? "replay.pause" : "replay.play");
      case "back":
        return t("replay.stepBack");
      case "forward":
        return t("replay.stepForward");
      case "prevMoment":
        return t("replay.prevMoment");
      case "nextMoment":
        return t("replay.nextMoment");
      case "start":
        return t("replay.toStart");
      case "end":
        return t("replay.toEnd");
      case "speed":
        return t("replay.speed", { speed: this.#speed });
      case "move":
        return t(this.#barOnTop ? "replay.moveBarBottom" : "replay.moveBarTop");
      case "share":
        return t("replay.share");
      case "export":
        return t("replay.export");
      case "exportLog":
        return t("replay.exportLog");
      case "live":
        return t(watchPasswordWait() ? "room.enterPassword" : "watch.goLiveTip");
      case "exit":
        return t("replay.exit");
      case "inspect":
        return t("replay.inspect");
    }
  }

  /** A small label by `rect` (above it, or below near the top of the screen); null takes it away. */
  #showTip(rect: Rect | null, text: string): void {
    for (const object of this.#tip) object.destroy();
    this.#tip = [];
    if (!rect) return;
    const label = this.add
      .text(0, 0, text, textStyle({ ...typeRole.rowTitle, size: 12 }, surface.ink.hex))
      .setOrigin(0.5, 0.5);
    const width = Math.min(label.width + 16, this.scale.gameSize.width - 8);
    const height = label.height + 8;
    const below = rect.y < 40;
    const x = Math.max(4, Math.min(this.scale.gameSize.width - width - 4, rect.x + rect.width / 2 - width / 2));
    const y = below ? rect.y + rect.height + 4 : rect.y - height - 4;
    const box = this.add.graphics();
    box.fillStyle(surface.paper.hex, 1).fillRect(x, y, width, height);
    box.lineStyle(1, surface.ink.hex, 1).strokeRect(x, y, width, height);
    box.setDepth(1000);
    label.setPosition(x + width / 2, y + height / 2).setDepth(1001);
    this.#tip = [box, label];
  }

  /** A zone over `rect` that takes every press, so the table under it gets none. */
  #swallow(rect: Rect): void {
    this.add.zone(rect.x, rect.y, rect.width, rect.height).setOrigin(0, 0).setInteractive();
  }

  /** What the strip over the bar says of the replay itself, or null. */
  #bannerMessage(layout: TransportLayout, info: ReplayPositionState["info"]): string | null {
    // The other layouts say it on their own Share button.
    if (this.#sharing && layout.kind === "foot") return t("replay.link.sharing");
    if (this.#flash) return this.#flash;
    const banner = bannerOf(info);
    if (!banner) return seatNoteFor(this.#host);
    const key =
      banner.kind === "failure"
        ? "replay.banner.failure"
        : banner.kind === "diverged"
          ? "replay.banner.diverged"
          : banner.kind === "divergedSetup"
            ? "replay.banner.divergedSetup"
            : "replay.banner.otherBuild";
    return t(key, { n: banner.n });
  }

  #drawBanner(layout: TransportLayout, message: string, onTop: boolean): Rect {
    const rect = layout.banner;
    // Two lines on a narrow screen, so the strip is as tall as it needs to be, growing upward from the bar.
    const wide = rect.width >= 640;
    // The foot bar's strip is only as tall as its words: one line fits the room kept above the bar, so the hand is only
    // covered by a message under it.
    const base = onTop || wide || layout.kind === "foot" ? rect.height : rect.height * 2 - 2;
    const label = this.add
      .text(rect.x + 8, 0, message, textStyle({ ...typeRole.rowTitle, size: 12 }, surface.inkOnHue.hex))
      .setOrigin(0, 0.5)
      .setWordWrapWidth(rect.width - 16, true);
    // The link's own message runs to three lines on a phone; the strip grows to hold whatever it says.
    if (wide && !this.#flash) fitTight(label, rect.width - 16, 12);
    const height = Math.max(base, Math.ceil(label.height) + 8);
    const strip: Rect = { x: rect.x, y: onTop ? rect.y : rect.y + rect.height - height, width: rect.width, height };
    const g = this.add.graphics();
    g.fillStyle(0xf2b01e, 1).fillRect(strip.x, strip.y, strip.width, strip.height);
    // The strip's ground goes under its words, which were made first only to measure them.
    this.children.moveTo(g, this.children.getIndex(label));
    label.setY(strip.y + strip.height / 2);
    this.#swallow(strip);
    return strip;
  }

  #drawSeek(layout: TransportLayout, state: ReplayPositionState, look: BarLook): void {
    const { info } = state;
    const track = layout.track;
    const shown = this.#drag?.position ?? state.position;
    const fraction = fractionOf(shown, info.length);
    const g = this.add.graphics();
    g.fillStyle(surface.paperOnInk.hex, 0.28).fillRect(track.x, track.y, track.width, track.height);
    const { hue, thumb } = look.seek;
    g.fillStyle(hue, 1).fillRect(track.x, track.y, Math.round(track.width * fraction), track.height);
    const midY = track.y + track.height / 2;
    for (const marker of seekMarkers(info.moments, info.length)) {
      const x = Math.round(track.x + track.width * marker.fraction);
      const half = marker.major ? track.height / 2 + 6 : track.height / 2 + 2;
      g.fillStyle(surface.paperOnInk.hex, marker.major ? 0.95 : 0.55).fillRect(x - 1, midY - half, 2, half * 2);
    }
    const thumbX = Math.round(track.x + track.width * fraction);
    g.fillStyle(thumb, 1).fillCircle(thumbX, midY, 9);
    g.lineStyle(3, hue, 1).strokeCircle(thumbX, midY, 9);
    const zone = this.add
      .zone(layout.seek.x, layout.seek.y, layout.seek.width, layout.seek.height)
      .setOrigin(0, 0)
      .setInteractive({ useHandCursor: true });
    zone.on("pointerdown", (pointer: Phaser.Input.Pointer) => this.#beginDrag(pointer));
    zone.on("pointerover", () => this.#showTip(this.#drag ? null : layout.seek, t("replay.seekBar")));
    zone.on("pointerout", () => this.#showTip(null, ""));
  }
}
