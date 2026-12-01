/**
 * What the Title's helpers need of "the screen that launches things": which scenes are up, launching an overlay over it,
 * leaving it for another screen, whether it is still up, and when it ends. A Phaser scene is one (`hostOfScene`); a routed
 * Lit page is another (`PageScreenHost`, `mc-title-route`), with no scene behind it. The helpers (`resumeSave`,
 * `introReplay`, `openReportIssue`, the one-time prompts, the update banner) take either a scene or a host, so a screen that
 * is a scene keeps calling them as it always did.
 */
import type Phaser from "phaser";

export interface ScreenHost {
  /** The screen's key, handed to an overlay as `from`. */
  readonly key: string;
  /** Whether the screen is still up. */
  alive(): boolean;
  /** Whether the scene `key` is running. */
  isActive(key: string): boolean;
  /** The running scene `key`, or null. */
  getScene(key: string): Phaser.Scene | null;
  /** The keys of every running scene. */
  runningKeys(): readonly string[];
  /** Launches an overlay over the screen. */
  launch(key: string, data?: object): void;
  /** Stops a scene (an overlay still on its way). */
  stop(key: string): void;
  /** Leaves for another screen, with the fade a screen change has. */
  leave(key: string, data?: object): void;
  /** Takes the screen's own pointer input away (true) or gives it back (false). */
  holdInput(held: boolean): void;
  /** Runs `fn` once when the screen ends. */
  onEnd(fn: () => void): void;
  /** Runs `fn` once when the game emits `event`. */
  onceGame(event: string, fn: () => void): void;
}

/** How a scene leaves for another screen (`ui/transitions.ts#goToScreen`), set once at start so this file imports no scene code. */
type SceneLeaver = (scene: Phaser.Scene, key: string, data?: object) => unknown;
let leaveScene: SceneLeaver = (scene, key, data) => scene.scene.start(key, data);

export function setSceneLeaver(leaver: SceneLeaver): void {
  leaveScene = leaver;
}

export function hostOfScene(scene: Phaser.Scene): ScreenHost {
  return {
    key: scene.scene.key,
    alive: () => scene.sys.isActive(),
    isActive: (key) => scene.scene.isActive(key),
    getScene: (key) => scene.scene.manager.getScene(key) as Phaser.Scene | null,
    runningKeys: () => scene.scene.manager.getScenes(true).map((other) => other.sys.settings.key),
    launch: (key, data) => void (data === undefined ? scene.scene.launch(key) : scene.scene.launch(key, data)),
    stop: (key) => void scene.scene.manager.stop(key),
    leave: (key, data) => void leaveScene(scene, key, data),
    holdInput: (held) => {
      if (held || scene.sys.isActive()) scene.input.enabled = !held;
    },
    onEnd: (fn) => void scene.events.once("shutdown", fn),
    onceGame: (event, fn) => void scene.game.events.once(event, fn),
  };
}

/** What `visitScreenHost` needs of a page's visit (`router/route-visit.ts`). */
export interface VisitScope {
  readonly alive: boolean;
  add(dispose: () => void): void;
}

/**
 * `screen` for one visit to a routed page. The scene behind a routed page is reused by the next visit, so a host made from
 * it alone would let a press or a load finishing after the player left (a delete, a save, a freeze) leave or launch over
 * the next visit. This one is alive only while the visit is; once it ends, launching, leaving and holding input do nothing,
 * and `onEnd` runs with the visit's end.
 */
export function visitScreenHost(screen: ScreenHost, visit: VisitScope): ScreenHost {
  const alive = (): boolean => visit.alive && screen.alive();
  return {
    key: screen.key,
    alive,
    isActive: (key) => screen.isActive(key),
    getScene: (key) => screen.getScene(key),
    runningKeys: () => screen.runningKeys(),
    launch: (key, data) => {
      if (alive()) screen.launch(key, data);
    },
    stop: (key) => screen.stop(key),
    leave: (key, data) => {
      if (alive()) screen.leave(key, data);
    },
    holdInput: (held) => {
      if (visit.alive) screen.holdInput(held);
    },
    onEnd: (fn) => visit.add(fn),
    onceGame: (event, fn) =>
      screen.onceGame(event, () => {
        if (visit.alive) fn();
      }),
  };
}

/** A scene or a host, as a host. */
export function asHost(screen: Phaser.Scene | ScreenHost): ScreenHost {
  return "alive" in screen ? screen : hostOfScene(screen);
}
