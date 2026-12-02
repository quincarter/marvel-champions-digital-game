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
  /**
   * Takes the screen's own pointer input away (true) or gives this holder's hold back (false). Holds are leases on the
   * scene, one per `holder` (the host itself unless given): the input comes back only once every holder has let go, so a
   * release by one visit (an async `finally`, a teardown) never gives input back while another visit of the same scene
   * still holds it.
   */
  holdInput(held: boolean, holder?: object): void;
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

/** Who holds each scene's input (`holdInput`): it is enabled only while nobody does. */
const inputHolds = new WeakMap<Phaser.Scene, Set<object>>();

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
      const overlay = manager.getScene(key) as Phaser.Scene | null;
      const events = overlay?.events;
      const release = (): void => {
        if (owners.get(key) === entry) owners.delete(key);
      };
      const sys = overlay?.sys;
      // Launching a scene that is running, paused or asleep restarts it: Phaser's queued start shuts the old run down first
      // (`SceneManager.start`), and that shutdown is not this launch's overlay closing. Watch for the close after the restart.
      if (sys && (sys.isActive?.() || sys.isPaused?.() || sys.isSleeping?.()))
        events?.once?.("start", () => events.once("shutdown", release));
      else events?.once?.("shutdown", release);
    },
    stopOwn: (key) => {
      if (owners.get(key)?.owner !== host) return;
      owners.delete(key);
      manager.stop(key);
    },
    leave: (key, data) => void leaveScene(scene, key, data),
    holdInput: (held, holder = host) => {
      let holders = inputHolds.get(scene);
      if (!holders) inputHolds.set(scene, (holders = new Set()));
      // A release by a holder that holds nothing (a second release, a visit that never held) changes nothing.
      if (held) holders.add(holder);
      else if (!holders.delete(holder)) return;
      // A scene that has shut down keeps its input as it was: its input plugin may be gone.
      if (held || scene.sys.isActive()) scene.input.enabled = holders.size === 0;
    },
    onEnd: (fn) => void scene.events.once("shutdown", fn),
    onceGame: (event, fn) => {
      const events = scene.game.events;
      // The event firing drops the shutdown listener too, so a scene that hears many leaves none behind.
      const fire = (): void => {
        scene.events.off("shutdown", off);
        fn();
      };
      const off = (): void => {
        events.off(event, fire);
        scene.events.off("shutdown", off);
      };
      events.once(event, fire);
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
 * the next visit. This one is alive only while the visit is; once it ends, launching, leaving and holding input do nothing (giving input back still works),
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
    holdInput: (held, holder = host) => {
      // The hold is this visit's lease on the shared scene. A release always goes through (an `onEnd` teardown gives input
      // back after the visit has ended), but it only ends this visit's lease: a newer visit's hold keeps the input held.
      if (visit.alive || !held) screen.holdInput(held, holder);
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
  // Registered first, so it runs last: an `onEnd` teardown can still stop an overlay of this visit's. A hold the visit
  // never gave back ends with it, so the scene's next visit is not left without input.
  visit.add(() => {
    for (const [key, entry] of [...owners]) if (entry.owner === host) owners.delete(key);
    host.holdInput(false);
  });
  return host;
}

/** A scene or a host, as a host. */
export function asHost(screen: Phaser.Scene | ScreenHost): ScreenHost {
  return "alive" in screen ? screen : hostOfScene(screen);
}
