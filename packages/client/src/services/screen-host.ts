/**
 * What the Title's helpers need of "the screen that launches things": which scenes are up, launching an overlay over it,
 * leaving it for another screen, whether it is still up, and when it ends. A Phaser scene is one (`hostOfScene`); a routed
 * Lit page is another (`visitScreenHost`, one per visit to the page, over the scene behind it). The helpers (`resumeSave`,
 * `introReplay`, `openReportIssue`, the one-time prompts, the update banner) take either a scene or a host, so a screen that
 * is a scene keeps calling them as it always did.
 *
 * A host stops only the overlays it launched itself (`stopOwn`): a scene behind a routed page is shared by every visit to
 * it, so a stop by key alone would let an old visit's cleanup close the overlay the next visit just opened.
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
  /** Launches an overlay over the screen; this host owns it until it closes or another host launches it. */
  launch(key: string, data?: object): void;
  /**
   * Stops the overlay `key` (up, or still on its way) when this host launched it and no other host has launched it since.
   * An overlay someone else opened is left alone. Works in an `onEnd` teardown too, for an overlay still on its way.
   */
  stopOwn(key: string): void;
  /** Leaves for another screen, with the fade a screen change has. */
  leave(key: string, data?: object): void;
  /** Takes the screen's own pointer input away (true) or gives it back (false). */
  holdInput(held: boolean): void;
  /** Runs `fn` once when the screen ends. */
  onEnd(fn: () => void): void;
  /**
   * Runs `fn` once when the game emits `event` while the screen is up. The listener is removed when the screen ends (it
   * never fires for a screen that has gone); the returned function removes it sooner.
   */
  onceGame(event: string, fn: () => void): () => void;
}

/**
 * Who launched each overlay last, by key. An entry is made per launch, so a shutdown hook of an earlier launch never clears
 * a later one's; `owner` is the host that may stop it (a visit host takes over the entry of the scene host it launched
 * through).
 */
interface Ownership {
  owner: object;
}
const owners = new Map<string, Ownership>();

/** Tests only: forgets every launch. */
export function resetOverlayOwnersForTests(): void {
  owners.clear();
}

/** How a scene leaves for another screen (`ui/transitions.ts#goToScreen`), set once at start so this file imports no scene code. */
type SceneLeaver = (scene: Phaser.Scene, key: string, data?: object) => unknown;
let leaveScene: SceneLeaver = (scene, key, data) => scene.scene.start(key, data);

export function setSceneLeaver(leaver: SceneLeaver): void {
  leaveScene = leaver;
}

export function hostOfScene(scene: Phaser.Scene): ScreenHost {
  const manager = scene.scene.manager;
  const host: ScreenHost = {
    key: scene.scene.key,
    alive: () => scene.sys.isActive(),
    isActive: (key) => scene.scene.isActive(key),
    getScene: (key) => manager.getScene(key) as Phaser.Scene | null,
    runningKeys: () => manager.getScenes(true).map((other) => other.sys.settings.key),
    launch: (key, data) => {
      if (data === undefined) scene.scene.launch(key);
      else scene.scene.launch(key, data);
      const entry: Ownership = { owner: host };
      owners.set(key, entry);
      // The overlay closing ends the claim, so a later launch by anyone else is not this host's to stop. (An overlay whose
      // code is still loading has no scene yet; its claim then lasts until another host launches it or this one stops it.)
      (manager.getScene(key) as Phaser.Scene | null)?.events?.once?.("shutdown", () => {
        if (owners.get(key) === entry) owners.delete(key);
      });
    },
    stopOwn: (key) => {
      if (owners.get(key)?.owner !== host) return;
      owners.delete(key);
      manager.stop(key);
    },
    leave: (key, data) => void leaveScene(scene, key, data),
    holdInput: (held) => {
      if (held || scene.sys.isActive()) scene.input.enabled = !held;
    },
    onEnd: (fn) => void scene.events.once("shutdown", fn),
    onceGame: (event, fn) => {
      const events = scene.game.events;
      const off = (): void => {
        events.off(event, fn);
        scene.events.off("shutdown", off);
      };
      events.once(event, fn);
      scene.events.once("shutdown", off);
      return off;
    },
  };
  return host;
}

/** What `visitScreenHost` needs of a page's visit (`router/route-visit.ts`). */
export interface VisitScope {
  readonly alive: boolean;
  /** Runs `dispose` when the visit ends; the returned function unregisters it. */
  add(dispose: () => void): () => void;
}

/**
 * `screen` for one visit to a routed page. The scene behind a routed page is reused by the next visit, so a host made from
 * it alone would let a press or a load finishing after the player left (a delete, a save, a freeze) leave or launch over
 * the next visit. This one is alive only while the visit is; once it ends, launching, leaving and holding input do nothing,
 * `onEnd` runs with the visit's end, a game event it waits for is no longer listened to, and it gives up its claim on the
 * overlays it launched, so it can never stop one the next visit opened. Overlays it launched are not closed at the end (a
 * screen change has never closed them); a teardown stops one with `stopOwn`.
 */
export function visitScreenHost(screen: ScreenHost, visit: VisitScope): ScreenHost {
  const alive = (): boolean => visit.alive && screen.alive();
  const host: ScreenHost = {
    key: screen.key,
    alive,
    isActive: (key) => screen.isActive(key),
    getScene: (key) => screen.getScene(key),
    runningKeys: () => screen.runningKeys(),
    launch: (key, data) => {
      if (!alive()) return;
      screen.launch(key, data);
      // The scene host made the claim; this visit takes it over, so the scene host (shared with the next visit) cannot stop it.
      const entry = owners.get(key);
      if (entry) entry.owner = host;
      else owners.set(key, { owner: host });
    },
    stopOwn: (key) => {
      const entry = owners.get(key);
      if (entry?.owner !== host) return;
      // Handed back to the scene host for the one call that stops it.
      entry.owner = screen;
      screen.stopOwn(key);
      if (owners.get(key) === entry) owners.delete(key);
    },
    leave: (key, data) => {
      if (alive()) screen.leave(key, data);
    },
    holdInput: (held) => {
      if (visit.alive) screen.holdInput(held);
    },
    onEnd: (fn) => void visit.add(fn),
    onceGame: (event, fn) => {
      if (!visit.alive) return () => {};
      let unregister = (): void => {};
      const off = screen.onceGame(event, () => {
        unregister();
        if (visit.alive) fn();
      });
      unregister = visit.add(off);
      return () => {
        unregister();
        off();
      };
    },
  };
  // Registered first, so it runs last: an `onEnd` teardown can still stop an overlay of this visit's.
  visit.add(() => {
    for (const [key, entry] of [...owners]) if (entry.owner === host) owners.delete(key);
  });
  return host;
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
